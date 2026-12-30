// ─────────────────────────────────────────────
// core/facilities.ts
// 님비 · 핌피 (4단계): docs/research/ideas-nimby-north-korea.md 1-3장
//   시설 카드(필요도 · 이익 범위 · 피해 범위 · 기간) → 위치 선택 → 입지 결정 방식 5가지 → 지역 반응 → 사업 진행
//   원리: 이익은 넓게 퍼지고 피해는 좁게 몰린다. 안 지으면 수요가 쌓여 대란(지연된 청구서)
//   지역 숨은 변수(core/types.ts LocalHidden): 결속도 · 반대 문턱값 · 피해 누적 · 보상 수용도
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Decision, Sim, SimContext } from './sim-types';
import type { Project } from './progress';
import { record } from './chronicle';
import { shiftTruth } from './opinion';
import type { StationPlan } from './transit';
import { metroCount, stationGain, gainWord, startStation, finishStation } from './transit';

// 시설 카드 하나
export interface Facility {
  id: string; // 시설 ID
  name: string; // 이름
  icon: string; // 카드 그림 자리 (이모지, 나중에 그림으로 교체)
  need: string; // 해결하는 수요 (Sim.needs의 키)
  benefit: '전국' | '광역' | '시군구'; // 이익 범위
  harm: 0 | 1; // 피해 범위: 0 = 그 시군구만, 1 = 맞닿은 시군구까지
  nimby: boolean; // true = 기피 시설(님비), false = 유치 경쟁 시설(핌피)
  turns: number; // 건설 기간 (턴)
  desc: string; // 카드 설명
}

// 시설 카드 목록 (새 시설은 여기에 추가)
export const FACILITIES: Facility[] = [
  { id: 'incinerator', name: '광역 소각장', icon: '🔥', need: 'waste', benefit: '광역', harm: 1, nimby: true, turns: 8, desc: '쓰레기 대란을 막는다. 주변은 냄새와 땅값을 걱정한다.' },
  { id: 'powerline', name: '송전선로', icon: '🗼', need: 'power', benefit: '전국', harm: 1, nimby: true, turns: 10, desc: '전기는 도시가 쓰고, 철탑은 시골에 선다.' },
  { id: 'airport', name: '신공항', icon: '✈', need: 'transport', benefit: '광역', harm: 1, nimby: false, turns: 20, desc: '서로 유치하려 한다. 소음 피해 지역은 반대.' },
  { id: 'subway', name: '지하철역', icon: '🚇', need: 'transport', benefit: '시군구', harm: 0, nimby: false, turns: 12, desc: '들어오는 동네는 집값이 오른다. 빠진 동네는 서운하다.' },
  { id: 'datacenter', name: '데이터센터', icon: '🖥', need: 'power', benefit: '전국', harm: 0, nimby: true, turns: 6, desc: '산업에는 꼭 필요하다. 전자파 · 열 걱정에 반대가 생긴다.' },
  { id: 'nursing', name: '공공 요양병원', icon: '🏥', need: 'care', benefit: '시군구', harm: 0, nimby: false, turns: 8, desc: '고령 지역의 숙원. 땅값 걱정하는 곳도 있다.' },
];

// 수요 이름 (화면 표시용)
export const NEED_LABELS: Record<string, string> = {
  waste: '쓰레기 처리', // 소각장
  power: '전력', // 송전선로 · 데이터센터
  transport: '교통', // 공항 · 지하철
  care: '돌봄', // 요양병원
};

// 입지 결정 방식 5가지 (선택지)
const METHODS = [
  { id: 'force', label: '정부 지정 강행', hint: '빠르다. 반발이 남는다' }, // 강행
  { id: 'vote', label: '공모 + 주민투표', hint: '정당하다. 느리고 실패할 수 있다' }, // 공모
  { id: 'comp', label: '보상 패키지', hint: '유치 가능성 ↑. 다른 지역도 달라고 한다' }, // 보상
  { id: 'split', label: '여러 곳에 분산', hint: '피해가 나뉜다. 비용 · 기간 ↑' }, // 분산
  { id: 'give', label: '포기', hint: '민심은 지킨다. 수요는 쌓인다' }, // 포기
];

// 숫자를 0 ~ 100 사이로 자르는 도구
const clamp = (v: number) => Math.max(0, Math.min(100, v));

// 시설 찾기
export const findFacility = (id: string) => FACILITIES.find((f) => f.id === id);

// 피해 지역 목록 (설치 시군구 + 피해 범위가 1이면 맞닿은 시군구)
export function harmUnits(f: Facility, unit: string, ctx: SimContext): string[] {
  return f.harm === 0 ? [unit] : [unit, ...ctx.unitNeighbors(unit)]; // 피해 범위
}

// 반대 강도 (0~100, 숨김): 결속도 · 피해 누적 · 민심 · 강행 이력이 클수록 높음
function opposition(sim: Sim, unit: string): number {
  const l = sim.nation.local[unit]; // 지역 숨은 변수
  const o = sim.opinion[unit]; // 지역 민심
  return clamp((l?.cohesion ?? 50) * 0.4 + (l?.damage ?? 0) * 12 + (100 - (o?.truth ?? 50)) * 0.3 + sim.forced * 5); // 반대 강도 계산
}

// 위치를 고르면 → 입지 결정 방식을 묻는 결재 안건 만들기
// station = 지하철역이면 어느 노선을 이을지 (노선도가 바뀜, core/transit.ts)
export function startSiting(sim: Sim, ctx: SimContext, facilityId: string, unit: string, at?: [number, number], station?: StationPlan): Decision | null {
  const f = findFacility(facilityId); // 시설
  if (!f) return null; // 없는 시설
  const entry = record(sim.chronicle, { turn: sim.nation.turn, kind: 'facility', unit, causes: [], text: `${f.name} 후보지로 ${ctx.unitName(unit)}이(가) 거론됐다.` }); // 연대기
  const d: Decision = {
    id: entry.id, kind: 'siting', unit, origin: entry.id, // 결재 안건 (ID = 시설 기록 ID, G-54)
    title: `${f.icon} ${f.name} 입지: ${ctx.unitName(unit)}`,
    desc: `${f.desc} 이익 범위: ${f.benefit} · 피해 범위: ${f.harm ? '이웃 시군구까지' : '해당 시군구'} · 기간 ${f.turns}턴${station ? ` · ${gainWord(metroCount(sim, ctx, unit))} · ${station.line ? '기존 노선 연장' : '새 노선'}` : ''}`,
    options: f.nimby ? METHODS : METHODS.filter((m) => m.id !== 'split'), // 유치 시설은 분산 없음
    tips: [
      { who: '박서연 · 정책통', text: f.nimby ? '주민 동의 없이 밀어붙이면 다음 시설은 더 어려워져요.' : '유치에 실패한 동네 마음도 챙기셔야 합니다.' }, // 엇갈리는 조언 1
      { who: '최강민 · 조직통', text: f.nimby ? '시간 끌면 반대 조직만 커집니다.' : '이건 우리 지역 공적이에요. 확실히 가져오시죠.' }, // 엇갈리는 조언 2
    ],
    data: { facility: f.id, ...(at ? { at: at.map((v) => v.toFixed(5)).join(',') } : {}), ...(station ? { station: JSON.stringify(station) } : {}) }, // 시설 ID + 놓은 자리 ("경도,위도") + 지하철 노선 계획
  };
  sim.decisions.unshift(d); // 맨 앞에 넣기 (바로 결정하도록)
  sim.sitedFacilities.push(f.id); // 이번 턴 이 시설은 한 번만
  return d; // 만든 안건 반환
}

// 입지 결정 방식 처리. 반환: 알림 문장
export function resolveSiting(sim: Sim, ctx: SimContext, d: Decision, method: string, random: () => number): string[] {
  const f = findFacility(d.data?.facility ?? ''); // 시설
  const unit = d.unit; // 위치
  if (!f || !unit) return []; // 정보가 없으면 무시
  const turn = sim.nation.turn; // 지금 턴
  const where = ctx.unitName(unit); // 지역 이름
  const label = d.options.find((o) => o.id === method)?.label ?? method; // 방식 이름
  const entry = record(sim.chronicle, { turn, kind: 'facility', unit, causes: [d.origin], text: `${f.name} 입지 → 「${label}」 (${where})` }); // 결정 기록
  (sim.causeAxes ??= {})[entry.id] = [1]; (sim.causeObjects ??= {})[entry.id] = f.name; // 시설 입지 = 님비 축 (시위 원인 판정용)
  const harm = harmUnits(f, unit, ctx); // 피해 지역
  const opp = f.nimby ? opposition(sim, unit) : 15; // 반대 강도 (유치 시설은 낮음)
  const threshold = sim.nation.local[unit]?.threshold ?? 60; // 반대 문턱값
  let extraTurns = 0; // 추가 기간
  let ok = true; // 사업이 시작되는지

  if (method === 'give') {
    shiftTruth(sim.opinion[unit], +1); // 포기: 지역 민심은 조금 오름
    return [`${f.name} 계획을 접었다. ${NEED_LABELS[f.need]} 수요는 계속 쌓인다.`]; // 사업 없음
  }
  if (method === 'force') {
    sim.forced += 1; // 강행 이력 +1 (다음 시설이 더 어려워짐)
    for (const u of harm) {
      shiftTruth(sim.opinion[u], -opp / 10, entry.id); // 피해 지역 민심 하락 (원인 기록)
      sim.opinion[u].fuel = clamp(sim.opinion[u].fuel + opp * 0.3); // 반발이 불만으로 쌓임
    }
    if (opp > 55) { extraTurns = 4; record(sim.chronicle, { turn, kind: 'event', unit, causes: [entry.id], text: `${where} 주민들이 ${f.name} 공사 중지 소송을 냈다.` }); } // 반대가 크면 소송으로 지연
  }
  if (method === 'vote') {
    ok = opp < threshold + random() * 20 - 10; // 반대가 문턱을 넘지 않아야 통과 (운 포함)
    if (!ok) return [`${where} 주민투표에서 ${f.name} 유치가 부결됐다.`]; // 실패
    shiftTruth(sim.opinion[unit], +2); // 정당성: 민심 조금 오름
  }
  if (method === 'comp') {
    const accept = sim.nation.local[unit]?.compensation ?? 50; // 보상 수용도 (숨은 변수)
    ok = opp - accept * 0.6 < threshold + 10; // 보상이 반대를 누르면 통과
    sim.nation.stats.economy = clamp(sim.nation.stats.economy - 2); // 재정 부담
    const others = ctx.unitIds.filter((u) => u !== unit).sort(() => random() - 0.5).slice(0, 2); // 다른 지역 2곳
    others.forEach((u) => { sim.opinion[u].fuel = clamp(sim.opinion[u].fuel + 8); sim.opinion[u].causes = [entry.id, ...sim.opinion[u].causes].slice(0, 4); }); // "우리도 달라" 불만
    if (!ok) return [`보상안에도 ${where} 주민들이 거부했다. 다른 지역에서는 "우리도 달라"는 목소리가 나온다.`]; // 실패
  }
  if (method === 'split') {
    extraTurns = 4; // 분산: 기간 증가
    harm.slice(0, 3).forEach((u) => shiftTruth(sim.opinion[u], -opp / 25, entry.id)); // 피해를 나눠서 조금씩
  }

  // 핌피: 유치 지역은 기뻐하고, 놓친 이웃은 서운해함
  if (!f.nimby) {
    shiftTruth(sim.opinion[unit], +5); // 유치 지역 민심 상승
    ctx.unitNeighbors(unit).forEach((u) => shiftTruth(sim.opinion[u], -2, entry.id)); // 놓친 이웃은 하락
  }

  // 사업 시작: 진행 패널에 추가
  const project: Project = {
    id: `PJ-${entry.id}`, name: `${f.name} (${where.split(' ').pop()})`, unit, // 사업 이름 = 시설 + 시군구
    progress: 0, turnsLeft: f.turns + extraTurns, risk: opp > 50, facility: f.id, // 기간 · 위험 신호
    ...(d.data?.at ? { at: d.data.at.split(',').map(Number) as [number, number] } : {}), // 놓은 자리
    ...(d.data?.siteMult ? { siteMult: Number(d.data.siteMult) } : {}), // 입지 효과 배율 (입지 분석)
  };
  sim.progress.projects.push(project); // 진행 중 사업에 추가
  if (d.data?.station) startStation(sim, JSON.parse(d.data.station) as StationPlan, unit, project.id); // 지하철역: 노선도에 공사 중 역 · 구간 (점선)
  return [`${f.icon} ${f.name} 사업 시작 (${where}, ${project.turnsLeft}턴)`]; // 알림
}

// 시설 완공 효과: 수요 해소 + 이익 범위 민심 상승 + 피해 누적
export function completeFacility(sim: Sim, ctx: SimContext, p: Project): string[] {
  const f = findFacility(p.facility ?? ''); // 시설
  if (!f) return []; // 시설 사업이 아니면 무시
  sim.needs[f.need] = Math.max(0, (sim.needs[f.need] ?? 0) - 60); // 수요 크게 해소
  const sido = ctx.sidoOf(p.unit); // 설치 시도
  const before = f.id === 'subway' ? metroCount(sim, ctx, p.unit) : 0; // 지하철역: 완공 전 그 시군구 역 수
  const st = f.id === 'subway' ? finishStation(sim, p.id) : undefined; // 노선도: 공사 중 → 완공 (실선)
  if (f.id === 'subway') { // 지하철역: 역이 없는 동네일수록 효과 큼 · 이웃도 조금 · 집값 ↑ → 원주민 불만
    shiftTruth(sim.opinion[p.unit], +stationGain(before) * (p.siteMult ?? 1)); // 그 시군구 (입지 배율)
    ctx.unitNeighbors(p.unit).forEach((u) => shiftTruth(sim.opinion[u], +1)); // 이웃 (역세권이 번짐)
    sim.opinion[p.unit].fuel = clamp(sim.opinion[p.unit].fuel + 3); // 집값 ↑ → 세입자 · 원주민 불만 (성공의 비용)
  } else {
    const benefitUnits = f.benefit === '전국' ? ctx.unitIds : f.benefit === '광역' ? ctx.unitIds.filter((u) => ctx.sidoOf(u) === sido) : [p.unit]; // 이익 범위
    const gain = f.benefit === '전국' ? 1 : f.benefit === '광역' ? 3 : 6; // 넓게 퍼질수록 1인당 이익은 작음
    benefitUnits.forEach((u) => shiftTruth(sim.opinion[u], +gain * (u === p.unit ? p.siteMult ?? 1 : 1))); // 이익 지역 민심 상승 (설치 시군구는 입지 배율)
  }
  if (f.nimby && sim.nation.local[p.unit]) sim.nation.local[p.unit].damage += 1; // 기피 시설: 피해 누적 +1 ("또 우리냐")
  (sim.built ??= []).push({ facility: f.id, unit: p.unit, at: p.at, turn: sim.nation.turn }); // 완공 시설 → 지도에 계속 남음
  record(sim.chronicle, { turn: sim.nation.turn, kind: 'facility', unit: p.unit, causes: [], text: `${f.name} 완공 (${ctx.unitName(p.unit)}). ${NEED_LABELS[f.need]} 수요가 줄었다.` }); // 연대기
  return [`🏁 ${f.name} 완공! (${ctx.unitName(p.unit)})${st ? ` — 「${st.name}」역 개통, 노선도에 반영 (${gainWord(before)})` : ''}`]; // 알림
}

// 매 턴 수요가 쌓임. 100이 넘으면 대란 (지연된 청구서)
export function accumulateNeeds(sim: Sim, ctx: SimContext): string[] {
  const out: string[] = []; // 알림
  for (const key of Object.keys(NEED_LABELS)) {
    sim.needs[key] = (sim.needs[key] ?? 0) + 4; // 턴마다 +4
    if (sim.needs[key] >= 100) {
      const causes = sim.chronicle.filter((e) => e.kind === 'facility' && e.text.includes('「포기」')).slice(-3).map((e) => e.id); // 원인: 최근 포기 결정들
      record(sim.chronicle, { turn: sim.nation.turn, kind: 'event', causes, big: true, text: `${NEED_LABELS[key]} 대란: 시설이 부족해 전국에서 불편이 터졌다.` }); // 연대기
      ctx.unitIds.forEach((u) => shiftTruth(sim.opinion[u], -2)); // 전국 민심 하락
      sim.nation.stats.support = clamp(sim.nation.stats.support - 4); // 정부 지지율 하락
      sim.needs[key] = 70; // 대란 뒤 임시 조치로 조금 내려감
      out.push(`🚨 ${NEED_LABELS[key]} 대란!`); // 알림
    }
  }
  return out; // 알림 반환
}
