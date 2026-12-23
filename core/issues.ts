// ─────────────────────────────────────────────
// core/issues.ts
// 사건 → 대응 선택 (G-41) + 정책 기조 (G-42)
//   - 한 턴에 사건 1~3개를 사건 틀(core/catalog.ts)에서 골라 내 지역 근처에 띄운다
//   - 사건마다 대응 2~3개 + 내 기조 대응 1개 + 무대응. 고르면 잠김 (되돌리기 없음)
//   - 결과는 다음 턴 아침 신문 (pendingNews). 화면의 숫자는 "예상값", 실제는 숨은 변수로 조금 달라짐
//   - 안 고르면 다음 턴에 더 커져서 다시 옴 (골든타임). 무대응에도 결과
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Decision, DecisionOption, Sim, SimContext } from './sim-types';
import { makeSlots, fillSlots } from './newsfill'; // 기사 칸 채우기 (P-32)
import type { Effect, EventTemplate } from './catalog';
import { CATALOG } from './catalog';
import { shockWeight, sensitivity, SHOCK_NAME, FOREIGN_NAME } from './shocks';
import { findStance, rivalOf, respondText, STANCE_AXES, type RespondKind } from './stances';
import type { When } from './catalog';
import { averagePoll } from './opinion';
import { quarterOf } from './calendar';
import { record } from './chronicle';
import { recordPredictions } from './predict';
import { fillJosa } from './josa';
import { applyCareerChoice } from './career';
import { shiftTruth } from './opinion';

// 숫자를 0 ~ 100 사이로 자르는 도구
const clamp = (v: number) => Math.max(0, Math.min(100, v));

// 정보 해상도에 따른 오차 폭 (G-43): 내 구역 ±10% · 그 밖 ±30% (사단원 지역 ±15%는 사단이 생기면)
export const spreadFor = (isHome: boolean) => (isHome ? 0.1 : 0.3);

// 예상값 → 실제값 (G-43: 실제 = 득실표 × (보이는 + 숨은) 계수 + 불씨. 지금은 오차 폭 안에서 무작위로 대신)
function actual(v: number | undefined, spread: number, random: () => number): number {
  if (!v) return 0; // 값이 없으면 0
  return Math.round(v * (1 - spread + random() * spread * 2)); // 예상의 (1 − 폭) ~ (1 + 폭)
}

// 효과를 숫자 글로 (예: "지지 +3 (+2~+4) · 자금 −300만") — 화면 표시와 신문에 같이 씀
// spread를 주면 예상 범위도 함께 (자금 · 민원처럼 확실한 값은 범위 없음)
export function effectText(fx: Effect | undefined, spread = 0): string {
  if (!fx) return ''; // 효과 없음
  const parts: string[] = []; // 조각 모으기
  const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0'); // 부호 붙이기 (빼기는 긴 기호)
  const range = (n: number) => { // 범위 글: (+2~+4)
    if (!spread) return ''; // 범위 없이
    const a = Math.round(n * (1 - spread)), b = Math.round(n * (1 + spread)); // 아래 · 위
    return a === b ? '' : ` (${sign(Math.min(a, b))}~${sign(Math.max(a, b))})`; // 같으면 생략
  };
  if (fx.support) parts.push(`지지 ${sign(fx.support)}${range(fx.support)}`); // 지지
  if (fx.funds) parts.push(`자금 ${sign(fx.funds)}만`); // 자금 (확실)
  if (fx.org) parts.push(`조직 ${sign(fx.org)}${range(fx.org)}`); // 조직력
  if (fx.press) parts.push(`언론 ${sign(fx.press)}${range(fx.press)}`); // 언론
  if (fx.fuel) parts.push(`민원 ${sign(fx.fuel)}`); // 숨은 불만 → 화면에는 "민원"
  return parts.join(' · '); // 가운뎃점으로 잇기
}

// 효과 적용 (unit = 사건 지역). 반환: 실제로 적용된 효과
function applyEffect(sim: Sim, unit: string, fx: Effect, random: () => number, causeId: string): Effect {
  const p = sim.progress.player; // 내 캐릭터
  const spread = spreadFor(p.homeUnits.includes(unit)); // 오차 폭 (내 구역이면 작게)
  const real: Effect = { support: actual(fx.support, spread, random), funds: fx.funds ?? 0, org: actual(fx.org, spread, random), press: actual(fx.press, spread, random), fuel: fx.fuel ?? 0 }; // 비용(자금)은 확실, 나머지는 흔들림
  if (real.support) {
    sim.track.mineNow += p.homeUnits.includes(unit) ? real.support : real.support / 2; // 내 지역에 준 내 몫 (V-46 내 기여분)
    shiftTruth(sim.opinion[unit], real.support, causeId); // 사건 지역 민심
    p.homeUnits.filter((u) => u !== unit).forEach((u) => shiftTruth(sim.opinion[u], real.support! / 2, causeId)); // 내 지역이 따로 있으면 절반만
  }
  p.funds = Math.max(0, p.funds + (real.funds ?? 0)); // 자금
  p.organization = clamp(p.organization + (real.org ?? 0)); // 조직력
  if (real.press) sim.nation.stats.support = clamp(sim.nation.stats.support + real.press * 0.3); // 언론 평판 → 전국 여론에 조금
  if (real.fuel) sim.opinion[unit].fuel = clamp(sim.opinion[unit].fuel + real.fuel); // 숨은 불만
  return real; // 실제 효과 반환
}

// 지금 내 자리 (1 구의원 · 2 국회의원 · 3 대통령) — 자리 오르기가 생기기 전까지 1
const PLAYER_STAGE = 1;
// 전국 충격 사이 최소 간격 (턴) — 문서: 1년에 1~2번 이하
const SHOCK_GAP = 4;

// 내 지역 + 맞닿은 지역
const nearUnits = (sim: Sim, ctx: SimContext) => { const home = sim.progress.player.homeUnits; return [...new Set([...home, ...home.flatMap((u) => ctx.unitNeighbors(u))])]; };
// 지역 외신 민감도 (내 지역 · 이웃 중 가장 큰 값, 0 ~ 3)
const nearSensitivity = (t: EventTemplate, sim: Sim, ctx: SimContext) => (t.foreign ? Math.max(...nearUnits(sim, ctx).map((u) => sensitivity(t.foreign!, ctx.tagsOf(u)))) : 0);

// 사건이 일어날 시군구 고르기: 내 지역 + 이웃 중에서, 사건 틀 태그와 맞는 곳 우선
//   지역 외신은 민감도가 가장 큰 곳, 전국 충격은 내 지역 (모든 지역이 맞지만 내 책상에 오는 건 내 지역 일)
function pickPlace(t: EventTemplate, sim: Sim, ctx: SimContext, random: () => number): string {
  const home = sim.progress.player.homeUnits; // 내 지역
  const near = nearUnits(sim, ctx); // 내 지역 + 맞닿은 지역
  if (t.shock) return home[0]; // 전국 충격
  if (t.when?.project) { const p = sim.progress.projects.find((x) => near.includes(x.unit)); if (p) return p.unit; } // 내 공사 현장 민원 = 사업 위치
  if (t.foreign) { const best = Math.max(...near.map((u) => sensitivity(t.foreign!, ctx.tagsOf(u)))); const top = near.filter((u) => sensitivity(t.foreign!, ctx.tagsOf(u)) === best); return top[Math.floor(random() * top.length)]; } // 지역 외신: 가장 민감한 곳
  const fit = near.filter((u) => t.tags.some((tag) => ctx.tagsOf(u).includes(tag))); // 태그가 맞는 곳
  const pool = fit.length ? fit : home; // 맞는 곳이 없으면 내 지역
  return pool[Math.floor(random() * pool.length)]; // 무작위로 하나
}

// 사건 틀 → 결재 안건 만들기
function buildIssue(t: EventTemplate, sim: Sim, ctx: SimContext, random: () => number): Decision {
  const unit = pickPlace(t, sim, ctx, random); // 장소
  const place = ctx.unitName(unit).split(' ').pop()!; // 짧은 지역 이름 (예: 종로구)
  const variant = t.variants ? Object.entries(t.variants).find(([tag]) => ctx.tagsOf(unit).includes(tag))?.[1] : undefined; // 태그별 변형 제목 (재난형 상황 사건)
  const rough = fillJosa(variant ?? t.title, 'place', place); // 동을 고르기 전 제목 (제목에 동 이름이 있으면 그 동으로)
  const w = t.shock ? shockWeight(t.shock, ctx.tagsOf(unit)) : 0; // 전국 충격 가중치 (−2 ~ +1)
  const sens = t.foreign ? sensitivity(t.foreign, ctx.tagsOf(unit)) : 0; // 지역 외신 민감도 (0 ~ 3)
  const scale = t.shock ? (w <= -2 ? 1.5 : w < 0 ? 1 : 0.5) : t.foreign ? sens / 2 : 1; // 무대응 대가 크기 (크게 맞는 곳일수록 큼)
  const none: Effect = { ...t.none, ...(t.none.fuel ? { fuel: Math.round(t.none.fuel * scale) } : {}), ...(t.none.support ? { support: Math.round(t.none.support * scale) } : {}) }; // 무대응 효과 (크기 반영)
  const badge = t.national ? `[전국 · ${t.national}] ` : t.shock ? `[전국 충격 · ${SHOCK_NAME[t.shock]} · 우리 지역 ${w <= -2 ? '크게 맞음' : w < 0 ? '보통' : w > 0 ? '오히려 기회' : '영향 적음'}] ` : t.foreign ? `[지역 외신 · ${FOREIGN_NAME[t.foreign]} · 민감도 ${'●'.repeat(sens)}${'○'.repeat(3 - sens)}] ` : ''; // 외신 2층 표시
  const dongs = ctx.dongsOf(unit); // 그 시군구의 읍면동
  const dong = dongs.find((x) => { const base = x.name.replace(/[동읍면]$/, '').replace(/[0-9·.]+$/, ''); return base.length >= 2 && rough.includes(base); }) ?? (dongs.length ? dongs[Math.floor(random() * dongs.length)] : undefined); // 이슈 지점 (제목에 동 이름이 있으면 그 동, 아니면 시드 난수 · 평가 round 2)
  const slots = makeSlots(sim, ctx, unit, dong, t.news ?? {}, random); // 기사 칸 값 (P-32: {동} {시설} {금액} {인원} {인물} {이웃구})
  const title = fillSlots(rough, slots); // 제목 완성 (칸 + 받침에 맞는 조사)
  const quote = t.news?.quote ? fillSlots(t.news.quote, { ...slots, 인물: fillSlots(slots.인물, slots) }) : undefined; // 인용 (소속 안 {동}도 채움)
  const entry = record(sim.chronicle, { turn: sim.nation.turn, kind: 'event', unit, causes: [...sim.opinion[unit].causes.slice(0, 2)], text: `${t.kind} ${title}${dong ? ` (${dong.name})` : ''}` }); // 연대기 (지역의 불만 원인과 연결)
  (sim.causeAxes ??= {})[entry.id] = t.axes ?? []; (sim.causeObjects ??= {})[entry.id] = t.object ?? ''; // 이 사건의 축 · 대상 (시위 원인 판정용, P-31)
  const stance = findStance(sim.stance); // 내 기조
  const rival = rivalOf(sim.stance); // 짝 기조
  const fitTag = (fits?: string[], clashes?: string[]): DecisionOption['stance'] =>
    fits?.includes(sim.stance) || clashes?.includes(rival ?? '') ? 'fit' // 주 기조와 맞음
      : clashes?.includes(sim.stance) || fits?.includes(rival ?? '') ? 'clash' // 주 기조와 어긋남 (짝 기조 쪽)
      : sim.stance2 && fits?.includes(sim.stance2) ? 'fit2' : undefined; // 보조 기조와 맞음
  // 기조 보정 (G-43): 주 기조 ×1.2 · 보조 기조 ×1.1 · 짝 기조 ×0.8 → 지지 예상값에 미리 반영 (화면 숫자와 실제 계산이 같게)
  const STANCE_MULT = { fit: 1.2, fit2: 1.1, clash: 0.8 } as const;
  const tuned = (fx: Effect, st: DecisionOption['stance']): Effect => (st && fx.support ? { ...fx, support: Math.round(fx.support * STANCE_MULT[st]) } : fx); // 지지만 보정
  const options: DecisionOption[] = [
    ...t.responses.map((r) => { const st = fitTag(r.fits, r.clashes); return { id: r.id, label: r.label, means: r.means, hint: r.means, fx: tuned(r.fx, st), stance: st }; }), // 사건 틀의 대응들 (기조 보정 반영)
    ...(stance && t.kind !== '👤' ? [stanceOption(sim, t, stance.name, tuned)] : []), // 내 기조 대응 (기조 × 사건 종류 문장 틀 + {대상}, 정면 / 우회 — 👤 인물 사건엔 없음)
    { id: 'none', label: '무대응', means: '—', hint: '아무것도 하지 않는다', fx: none }, // 무대응 (결과 있음, 충격 · 민감도만큼 크기 조정)
  ];
  const a1 = sim.progress.aides[0]; // 측근 1
  const a2 = sim.progress.aides[1]; // 측근 2
  return {
    id: entry.id, kind: 'issue', icon: t.kind, title, desc: (dong ? `📍 ${dong.name} · ` : '') + fillSlots(t.desc, slots), badge: badge.trim().replace(/^\[|\]$/g, '') || undefined, quote, unit, origin: entry.id, options, severity: 1, catalogId: t.id, required: t.calendar || undefined, // 안건 (정기 사건 = 필수 과제)
    tips: [
      ...(a1 ? [{ who: `${a1.name} · ${a1.role}`, text: `「${t.responses[1]?.label ?? t.responses[0].label}」 쪽이 뒤탈이 적습니다.` }] : []), // 엇갈리는 조언 1
      ...(a2 ? [{ who: `${a2.name} · ${a2.role}`, text: `「${t.responses[0].label}」로 확실히 하시죠. 우리 표가 거기 있어요.` }] : []), // 엇갈리는 조언 2
    ],
    data: { units: unit, ...(dong ? { dong: dong.id } : {}) }, // 사건 지역 (+ 동)
  };
}

// 기조 대응 선택지 (평가 round 1 · C4 · G-42 · G-43): 문구 = 기조 × 사건 종류 문장 틀 + {대상}
//   사건 축에 기조 축이 있으면 '정면'(효과 1.0 · 신념 +2), 없으면 '우회'(0.6 · 신념 +1, "기조 관점" 표시)
//   같은 문구가 임기 중 2번을 넘으면 변형 문장 · 정면 / 우회 배율은 기조 보정(×1.2) 뒤에 한 번 더 곱함
function stanceOption(sim: Sim, t: EventTemplate, stanceName: string, tuned: (fx: Effect, st: DecisionOption['stance']) => Effect): DecisionOption {
  const object = t.object ?? '이번 안건'; // {대상}
  const kind = t.kind as RespondKind; // 사건 종류
  const base = respondText(sim.stance, kind, object); // 기본 문구
  const count = (sim.phraseCount ??= {}); // 문구 횟수
  const label = (count[base] ?? 0) >= 2 ? respondText(sim.stance, kind, object, true) : base; // 2번 넘게 나왔으면 변형
  count[base] = (count[base] ?? 0) + 1; // 횟수 +1
  const head = (t.axes ?? []).some((a) => (STANCE_AXES[sim.stance] ?? []).includes(a)); // 정면인가
  const fx = tuned({ support: 3, org: 1, funds: -100 }, 'fit'); // 기조 보정 (×1.2)
  const scaled: Effect = { ...fx, support: Math.round((fx.support ?? 0) * (head ? 1 : 0.6)) }; // 정면 1.0 · 우회 0.6
  return { id: 'stance', label, means: '조례 발의', hint: `${stanceName} 기조 · ${head ? '정면' : '우회 (기조 관점)'}`, fx: scaled, stance: 'fit', belief: head ? 2 : 1 }; // 선택지
}

// 상황 조건이 맞나 (event-variety.md 3장 when 어휘)
function whenOk(w: When, sim: Sim): boolean {
  const p = sim.progress.player; // 내 캐릭터
  const support = averagePoll(sim.opinion, p.homeUnits); // 내 지지율
  const q = quarterOf(sim.nation.turn); // 분기
  if (w.supportBelow !== undefined && !(support < w.supportBelow)) return false; // 지지율 낮음
  if (w.supportAbove !== undefined && !(support > w.supportAbove)) return false; // 지지율 높음
  if (w.fundsBelow !== undefined && !(p.funds < w.fundsBelow)) return false; // 자금 부족
  if (w.project && !sim.progress.projects.length) return false; // 진행 사업 있음
  if (w.lowBudget && !((sim.track.stats.at(-1)?.budget ?? 9) < 3 || sim.nation.turn - (sim.lastShock ?? -99) <= 2)) return false; // 지역 재정 낮음 · 전국 충격 직후
  if (w.season === 'spring' && !(q === 1 || q === 2)) return false; // 봄
  if (w.season === 'summer' && q !== 3) return false; // 여름
  if (w.season === 'winter' && !(q === 4 || q === 1)) return false; // 겨울
  if (w.quarter !== undefined && q !== w.quarter) return false; // 특정 분기
  if (w.aideAmbition && !sim.progress.aides.some((a) => a.loyalty < 50)) return false; // 충성 낮은 측근
  return true; // 모두 맞음
}

// 사건 틀이 이번 턴에 나올 수 있는 무게 (0 = 못 나옴) — 평가 round 1 · P-30 뽑기 규칙 (G-38)
//   태그 맞음: 내 지역 3 · 이웃만 1.5 · 태그는 있는데 안 맞음 0 · 공통(태그 없음) 0.5 · 하위 유형 맞음 × 1.5
//   상황 사건: 조건 충족 2 (아니면 0) · 쿨다운: 본 사건 10턴 0 · 그 뒤 6턴 × 0.5 (이어지는 after 사건은 예외)
//   직전 턴과 같은 축 × 0.4 · 지역 외신 = 민감도 × 0.7 · 전국 충격 = 4턴 간격 0.6
function weightOf(t: EventTemplate, sim: Sim, ctx: SimContext, lastAxes: Set<number>): number {
  if (t.calendar) return 0; // 정기 사건은 달력이 띄움 (spawnTemplate)
  if (t.national) return 0; // 전국 · 국외 사건은 나라 상태 주사위가 띄움 (core/nation.ts)
  if ((t.stage ?? 1) !== PLAYER_STAGE) return 0; // 지금 자리의 사건만
  if (t.after && !(sim.catalogDone ?? []).includes(t.after)) return 0; // 앞 사건을 먼저 겪어야 함
  const since = sim.nation.turn - (sim.catalogSeen?.[t.id] ?? -99); // 마지막으로 뜬 뒤 지난 턴
  if (!t.after && since < 10) return 0; // 쿨다운 10턴
  const cool = !t.after && since < 16 ? 0.5 : 1; // 그 뒤 6턴은 절반
  if (t.when && !whenOk(t.when, sim)) return 0; // 상황 조건
  const home = sim.progress.player.homeUnits; // 내 지역
  const near = nearUnits(sim, ctx).filter((u) => !home.includes(u)); // 이웃만
  let w: number; // 무게
  if (t.foreign) w = nearSensitivity(t, sim, ctx) * 0.7; // 지역 외신: 민감도만큼 (0이면 남의 나라 일)
  else if (t.shock) w = sim.nation.turn - (sim.lastShock ?? -99) >= SHOCK_GAP ? 0.6 : 0; // 전국 충격: 간격을 두고 드물게
  else if (t.tags.length) {
    const fits = (u: string) => t.tags.some((tag) => ctx.tagsOf(u).includes(tag)) && (!t.subtype || ctx.subtypeOf(u) === t.subtype); // 태그 (+ 하위 유형) 맞음
    const homeFit = home.some(fits), nearFit = near.some(fits); // 내 지역 · 이웃
    if (!homeFit && !nearFit) return 0; // 태그가 있는 사건은 그 지역 유형에서만
    w = homeFit ? 3 : 1.5; // 내 지역 3 · 이웃만 1.5
    if (t.subtype) w *= 1.5; // 하위 유형까지 맞음
  } else w = t.when ? 2 : 0.5; // 상황 사건 2 · 공통 사건 0.5
  if (t.after) w = Math.max(w, 3); // 이어지는 사건은 곧 나오게
  if ((t.axes ?? []).some((a) => lastAxes.has(a))) w *= 0.4; // 직전 턴과 같은 축
  return w * cool; // 쿨다운 반영
}

// 전국 충격: 모든 시군구가 동시에 맞음 — 가중치(−2 ~ +1)만큼 숨은 불만(연료)이 쌓이거나 줄어듦 (region-dilemmas.md 8장)
function applyShock(sim: Sim, ctx: SimContext, d: Decision, kind: NonNullable<EventTemplate['shock']>): string {
  sim.lastShock = sim.nation.turn; // 간격 기록
  let hit = 0; // 크게 맞은 지역 수
  for (const u of ctx.unitIds) {
    const w = shockWeight(kind, ctx.tagsOf(u)); // 이 지역 가중치
    if (w <= -2) hit++; // 크게 맞음
    sim.opinion[u].fuel = clamp(sim.opinion[u].fuel - w * 3); // −2 → 연료 +6 · −1 → +3 · +1 → −3
    if (w < 0 && !sim.opinion[u].causes.includes(d.origin)) sim.opinion[u].causes.unshift(d.origin); // 불만 원인에 충격 기록 (되짚기)
  }
  return `🌐 전국 충격 「${SHOCK_NAME[kind]}」 — 전국 ${ctx.unitIds.length}곳 중 ${hit}곳이 크게 맞았다`; // 알림
}

// 이번 턴 사건 띄우기 (count개, 이미 떠 있는 사건 틀은 피함, 무게대로 뽑기). 반환: 알림 문장
export function spawnIssues(sim: Sim, ctx: SimContext, random: () => number, count: number): string[] {
  const active = new Set(sim.decisions.map((d) => d.catalogId).filter(Boolean)); // 이미 떠 있는 사건 틀
  const lastAxes = new Set(sim.lastAxes ?? []); // 직전 턴 축
  let pool = CATALOG.filter((t) => !active.has(t.id)).map((t) => ({ t, w: weightOf(t, sim, ctx, lastAxes) })).filter((x) => x.w > 0); // 나올 수 있는 사건 틀 (없으면 억지로 안 띄움 = 조용한 턴)
  const axesNow: number[] = []; // 이번 턴 축
  const out: string[] = []; // 알림
  for (let i = 0; i < count && pool.length; i++) {
    const total = pool.reduce((s, x) => s + x.w, 0); // 무게 합
    let r = random() * total; // 뽑기
    const pick = pool.find((x) => (r -= x.w) < 0) ?? pool[pool.length - 1]; // 무게대로 하나
    pool = pool.filter((x) => x !== pick && !(pick.t.shock && x.t.shock) && x.t.kind !== pick.t.kind); // 뽑은 것 빼기 (전국 충격 · 같은 종류는 한 턴에 하나)
    (sim.catalogSeen ??= {})[pick.t.id] = sim.nation.turn; // 쿨다운 기록
    axesNow.push(...(pick.t.axes ?? [])); // 이번 턴 축
    const d = buildIssue(pick.t, sim, ctx, random); // 안건 만들기
    sim.decisions.push(d); // 결재 안건에 추가
    if (pick.t.shock) out.push(applyShock(sim, ctx, d, pick.t.shock)); // 전국 충격은 모든 지역에
    out.push(`${d.icon} ${d.title}`); // 알림
  }
  sim.lastAxes = axesNow; // 다음 턴 '같은 축 연속' 판정용
  return out; // 알림
}

// 정해진 사건 틀 하나 띄우기 (달력 정기 사건용, 이미 떠 있으면 무시). 반환: 알림
export function spawnTemplate(sim: Sim, ctx: SimContext, random: () => number, id: string): string[] {
  const t = CATALOG.find((x) => x.id === id); // 사건 틀
  if (!t || sim.decisions.some((d) => d.catalogId === id)) return []; // 없거나 이미 있음
  const d = buildIssue(t, sim, ctx, random); // 안건 만들기
  sim.decisions.unshift(d); // 맨 앞에 (필수 과제)
  return [`${d.icon} ${d.title}`]; // 알림
}

// 대응 고르기 (잠김). 반환: 바로 띄울 짧은 알림 (자세한 결과는 다음 턴 아침 신문)
export function resolveIssue(sim: Sim, ctx: SimContext, d: Decision, optionId: string, random: () => number): string[] {
  const opt = d.options.find((o) => o.id === optionId); // 고른 대응
  if (!opt || d.locked) return []; // 없거나 이미 잠겼으면 무시
  d.locked = optionId; // 잠금 (되돌리기 없음)
  if (d.catalogId && optionId !== 'none') (sim.catalogDone ??= []).push(d.catalogId); // 겪은 사건 틀 (이어지는 사건 조건)
  if (d.catalogId && /^C-0[2-5]$/.test(d.catalogId)) applyCareerChoice(sim, d.catalogId, optionId, random); // 출마 · 공천 · 선거 · 소환 (G-59)
  const unit = d.unit!; // 사건 지역
  const turn = sim.nation.turn; // 지금 턴
  const entry = record(sim.chronicle, { turn, kind: 'decision', unit, causes: [d.origin], text: `${d.title} → 「${opt.label}」` }); // 결정 기록
  if (sim.causeAxes?.[d.origin]) { sim.causeAxes[entry.id] = sim.causeAxes[d.origin]; (sim.causeObjects ??= {})[entry.id] = sim.causeObjects?.[d.origin] ?? ''; } // 결정도 같은 축 · 대상
  const scale = d.severity && d.severity > 1 ? 1.5 : 1; // 커진 사건은 결과도 큼
  const fx: Effect = Object.fromEntries(Object.entries(opt.fx ?? {}).map(([k, v]) => [k, k === 'funds' ? v : Math.round((v as number) * scale)])); // 크기 반영 (비용은 그대로)
  const real = applyEffect(sim, unit, fx, random, entry.id); // 효과 적용 (실제값)
  recordPredictions(sim, d, opt, real.support ?? 0, random); // 측근 예측 vs 실제 기록 (V-47 '지난 길 돌아보기')
  const p = sim.progress.player; // 내 캐릭터
  if (opt.belief !== undefined) p.belief = clamp(p.belief + opt.belief); // 기조 대응: 정면 +2 · 우회 +1
  else if (opt.stance === 'fit') p.belief = clamp(p.belief + 3); // 주 기조와 맞음 → 신념 ↑
  else if (opt.stance === 'fit2') p.belief = clamp(p.belief + 1); // 보조 기조와 맞음 → 신념 조금 ↑
  else if (opt.stance === 'clash') p.belief = clamp(p.belief - 4); // 어긋남 → 신념 ↓ (철새)
  // 늦게 오는 결과 (사건 틀에 적힌 것) → 숨은 씨앗
  const tmpl = CATALOG.find((t) => t.id === d.catalogId); // 사건 틀
  const later = tmpl?.responses.find((r) => r.id === optionId)?.later; // 늦게 오는 결과
  if (later) sim.seeds.push({ id: `S-${entry.id}-later`, kind: 'shoddy', due: turn + later.after + Math.floor(random() * 2), unit, origin: entry.id, power: -later.support, text: later.text }); // 씨앗 심기 (power = 민심 하락량)
  // 다음 턴 아침 신문에 실을 결과 (예상과 실제를 같이)
  sim.pendingNews.push(`어제 결정: ${d.title.slice(0, 24)}… → 「${opt.label}」 · ${effectText(real) || '변화 없음'}${opt.fx?.support && real.support !== opt.fx.support ? ` (예상 지지 ${opt.fx.support > 0 ? '+' : ''}${opt.fx.support})` : ''}`);
  return [`결정: 「${opt.label}」 — 결과는 다음 턴 아침 신문에`]; // 짧은 알림
}

// 턴이 끝날 때: 안 고른 사건은 무대응 결과를 받고, 더 커져서 다시 옴 (세 번째에는 방치로 끝)
export function carryOverIssues(sim: Sim, ctx: SimContext, random: () => number): string[] {
  const out: string[] = []; // 알림
  for (const d of sim.decisions.filter((x) => x.kind === 'issue' && !x.locked)) {
    const none = d.options.find((o) => o.id === 'none')?.fx ?? {}; // 무대응 효과
    applyEffect(sim, d.unit!, none, random, d.origin); // 무대응 결과 적용
    d.severity = (d.severity ?? 1) + 1; // 크기 +1
    if (d.severity >= 3) {
      record(sim.chronicle, { turn: sim.nation.turn, kind: 'event', unit: d.unit, causes: [d.origin], text: `방치된 사건: ${d.title}`, big: true }); // 연대기
      sim.decisions = sim.decisions.filter((x) => x.id !== d.id); // 세 번째 턴에는 사라짐 (상처만 남음)
      out.push(`⏳ 방치: ${d.title}`); // 알림
      continue; // 다음 사건
    }
    d.title = `[커짐] ${d.title.replace(/^\[커짐\] /, '')}`; // 제목에 표시
    d.desc = `지난 턴에 손을 쓰지 않아 일이 커졌다. ${d.desc.replace(/^지난 턴에 손을 쓰지 않아 일이 커졌다\. /, '')}`; // 설명에 표시
    out.push(`⏳ 골든타임을 놓쳤다: ${ctx.unitName(d.unit!).split(' ').pop()} 사건이 커졌다`); // 알림
  }
  return out; // 알림 반환
}
