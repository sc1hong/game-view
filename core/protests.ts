// ─────────────────────────────────────────────
// core/protests.ts
// 시위 라우팅 · 원인별 선택지 (평가 round 2 ★1 · P-31, docs/research/event-variety.md 7장)
//   결재로 올리는 시위: 내 지역 / 이웃인데 내 지역으로 번질 조짐 / 원인에 내 결정이 들어 있음(거리 무관, "내 결정이 부른 시위")
//   그 밖의 먼 시위 → 결재 아님, 신문 3면 '다른 지역'에 한 꼭지로 묶음 ("이번 분기 전국 시위 N건 — …")
//   시위 결재는 분기당 최대 1건, 같은 원인 묶음은 8턴 쿨다운
//   선택지 = 원인(연료를 키운 결정 · 사건의 첫 딜레마 축) 9묶음 × 3개 + 기조 대응 + 무대응. 구의원에게 '강경 대응'은 없음(경찰력 없음)
// ※ 숫자는 임시 (기존 시위 안건 크기에 맞춤)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Decision, DecisionOption, Sim, SimContext } from './sim-types';
import { makeSlots, fillSlots } from './newsfill'; // 기사 칸 채우기 (P-32)
import { respondText, STANCE_AXES, findStance } from './stances';
import { fillJosa } from './josa';

// 원인 묶음
export type CauseGroup = 'nimby' | 'redevelop' | 'jobs' | 'region' | 'pollution' | 'security' | 'prices' | 'minority' | 'graft' | 'plain';

// 축 → 원인 묶음 (event-variety.md 7-2)
export function groupOfAxis(axis: number | undefined): CauseGroup {
  if (axis === 1) return 'nimby'; if (axis === 4) return 'redevelop'; if (axis === 6) return 'jobs'; // 님비 · 재개발 · 일자리
  if (axis === 2 || axis === 5 || axis === 9) return 'region'; if (axis === 3) return 'pollution'; if (axis === 7) return 'security'; // 지방 소외 · 통폐합 · 환경 · 안보
  if (axis === 8 || axis === 11) return 'prices'; if (axis === 10) return 'minority'; if (axis === 12) return 'graft'; // 물가 · 충격 · 다수 vs 소수 · 비리
  return 'plain'; // 원인을 못 찾음
}

// 묶음별 제목 틀 · 선택지 3개 (협의형 · 요구 · 건의형 · 원칙형) — 대표 축 (기조 정면 판정용)
const GROUPS: Record<CauseGroup, { title: string; axis: number; opts: [string, string, string] }> = {
  nimby: { title: '{동} 주민 {인원}명, {대상} 반대 집회', axis: 1, opts: ['주민 설명회 · 보상 재협상 요구', '입지 재검토를 구청에 요구', '원안 필요성 설득 (현장 방문)'] },
  redevelop: { title: '{동} {대상} 세입자 · 상인, 구청 앞 천막 농성', axis: 4, opts: ['세입자 · 상인 대책 협의 주선', '사업 일시 중단 요구', '법 절차대로 진행 지지'] },
  jobs: { title: '{대상} 협력업체 노동자들, 고용 대책 요구 집회', axis: 6, opts: ['노사 · 구청 고용 협의체', '대체 기업 유치 약속', '회사 결정 존중'] },
  region: { title: '{동} 주민들, {대상} 반대 서명 {인원}명', axis: 5, opts: ['존치 · 대안 서비스 요구', '이웃 동과 공동 운영 제안', '통합 효과 설득'] },
  pollution: { title: "{대상}에 {동} 주민 '창문도 못 연다'", axis: 3, opts: ['측정 공개 · 조사 요구', '기업 · 주민 저감 협약 중재', '일자리 우선 입장'] },
  security: { title: '{동} 주민들, {대상} 피해 대책 촉구', axis: 7, opts: ['주민 안전 대책 요구', '보상 · 규제 완화 건의', '안보 필요성 설득'] },
  prices: { title: "{대상}에 {동} 상인 · 주민 '못 버틴다'", axis: 11, opts: ['취약층 생계 지원 요구', '지역 상품권 · 공공요금 동결 건의', '국가 대책 기다리기'] },
  minority: { title: '{동} {대상} 두고 찬반 집회 맞불', axis: 10, opts: ['양측 대화 자리 마련', '소수 권리 보장 입장 표명', '다수 주민 의견 수용'] },
  graft: { title: "'{대상} 비리 밝혀라' {동} 주민 집회", axis: 12, opts: ['진상 공개 요구', '감사 청구', '거리두기'] },
  plain: { title: '{동} 주민 시위 — 쌓인 불만이 터졌다', axis: 0, opts: ['주민 대화에 나선다', '구청에 대책 요구', '지켜보며 설득'] },
};

// 시위 하나 판정 결과
export interface ProtestRoute {
  kind: 'mine' | 'spill' | 'caused' | 'far'; // 내 지역 · 번질 조짐 · 내 결정이 부름 · 먼 곳
  group: CauseGroup; // 원인 묶음
  object: string; // 원인 대상 (예: 소각장 증설)
}

// 시위를 어디로 보낼지 (start = 시작 지역, joined = 같이 나선 지역, causes = 원인 기록들)
export function routeProtest(sim: Sim, ctx: SimContext, start: string, joined: string[], causes: string[]): ProtestRoute {
  const home = sim.progress.player.homeUnits; // 내 지역
  const axisOf = sim.causeAxes ?? {}; // 기록 → 축 (issues.ts가 남김)
  const first = causes.find((c) => axisOf[c]); // 축을 아는 첫 원인
  const group = groupOfAxis(first ? axisOf[first][0] : undefined); // 원인 묶음
  const object = (first && sim.causeObjects?.[first]) || '쌓인 불만'; // 원인 대상
  const mineCause = causes.some((c) => sim.chronicle.find((e) => e.id === c)?.kind === 'decision'); // 원인에 내 결정이 있나
  if (joined.some((u) => home.includes(u))) return { kind: 'mine', group, object }; // 내 지역
  const nextToHome = joined.some((u) => ctx.unitNeighbors(u).some((n) => home.includes(n))); // 번진 곳 바로 옆이 내 지역
  if (ctx.unitNeighbors(start).some((n) => home.includes(n)) && nextToHome) return { kind: 'spill', group, object }; // 이웃 · 번질 조짐
  if (mineCause) return { kind: 'caused', group, object }; // 내 결정이 부른 시위
  return { kind: 'far', group, object }; // 먼 곳
}

// 시위 결재를 올려도 되나 (분기당 1건 · 같은 원인 8턴 쿨다운)
export function protestAllowed(sim: Sim, group: CauseGroup): boolean {
  if (sim.decisions.some((d) => d.kind === 'protest')) return false; // 이번 분기 이미 1건
  const last = sim.protestSeen?.[group] ?? -99; // 같은 원인 마지막 턴
  return sim.nation.turn - last >= 8; // 8턴 쿨다운
}

// 원인별 시위 안건 만들기 (route = 판정, dongName = 시작 지역의 동 이름)
export function buildProtestDecision(sim: Sim, ctx: SimContext, id: string, start: string, joined: string[], route: ProtestRoute, dongName: string, random: () => number): Decision {
  const g = GROUPS[route.group]; // 원인 묶음
  const dong = ctx.dongsOf(start).find((x) => x.name === dongName); // 동 {id, name}
  const slots = makeSlots(sim, ctx, start, dong, { speaker: `${dongName} 주민대책위원장` }, random); // 기사 칸 (인원 = 동 인구 × 불만 비율)
  let title = fillJosa(fillSlots(g.title.replace('{인원}명', '{인원}').replace('{인원}', slots.인원), slots), '대상', route.object); // 제목 (조사 자동)
  const where = ctx.unitName(start).split(' ').pop()!; // 시작 지역 이름
  if (route.kind === 'spill') title = `${where} 시위, 우리 구로 번질 조짐 — ${title}`; // 이웃 · 번질 조짐
  if (route.kind === 'caused') title = `내 결정이 부른 시위 — ${title}`; // 내 결정이 원인
  sim.protestSeen = { ...(sim.protestSeen ?? {}), [route.group]: sim.nation.turn }; // 쿨다운 기록
  const fx = [{ support: 2, funds: -200, fuel: -10 }, { support: 3, org: -1 }, { support: -2, press: 1 }]; // 협의형 · 요구형 · 원칙형 (임시)
  const options: DecisionOption[] = g.opts.map((label, i) => ({ id: ['a', 'b', 'c'][i], label, means: ['현장 방문', '구청에 요구', '구의회 발언'][i], hint: ['시간 · 자금이 들지만 불만이 풀림', '지지는 오르지만 구청 · 기업과 껄끄러워짐', '원칙을 지키지만 지지가 빠짐'][i], fx: fx[i] })); // 원인별 선택지 3개
  const stance = findStance(sim.stance); // 내 기조
  if (stance) { const head = (STANCE_AXES[sim.stance] ?? []).includes(g.axis); options.push({ id: 'stance', label: respondText(sim.stance, '📨', route.object), means: '조례 발의', hint: `${stance.name} 기조 · ${head ? '정면' : '우회 (기조 관점)'}`, fx: { support: head ? 3 : 2, org: 1, funds: -100 }, stance: 'fit', belief: head ? 2 : 1 }); } // 기조 대응
  options.push({ id: 'none', label: '무대응', means: '—', hint: '불만이 남아 다시 커질 수 있다', fx: { fuel: 5 } }); // 무대응
  return {
    id, kind: 'protest', unit: start, origin: id, title, options, severity: 1,
    desc: `📍 ${dongName} · ${dongName} 주민 ${slots.인원}이 ${route.object}에 항의하며 구청 앞에 모였다.${joined.length > 1 ? ` 집회는 ${joined.map((u) => ctx.unitName(u).split(' ').pop()).slice(0, 3).join(' · ')} 등 ${joined.length}개 시군구로 번졌다.` : ''}`,
    quote: `${slots.인물}는 '${route.object} 얘기를 한 번도 제대로 들은 적이 없다'고 말했다.`,
    tips: [], data: { units: joined.join(','), group: route.group }, // 시위에 나선 지역 · 원인 묶음
  };
}
