// ─────────────────────────────────────────────
// core/yearend.ts
// 연말 결산 (G-57 · V-54): 4분기를 마치면 성적표 · 올해의 지도 변화 · 측근 한마디
//   성적표 = 학교 생활기록부 형식 (과목별 수 · 우 · 미 · 양 · 가)
//   연간 목표 달성 → 정치 자본(자금 · 조직) · 당 신임 · 측근 신뢰 ↑ / 미달 → 신임 ↓ / 2년 연속 미달 → 공천 위험
//   목표치는 턴 버튼을 막지 않고 여기서만 평가 (운이 섞여 갇히지 않게)
// ※ 과목 · 기준 숫자는 임시 (게임 진행 가지에서 조정)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext } from './sim-types';
import { record } from './chronicle';
import { yearOf, START_YEAR } from './calendar';
import { planAgendas } from './yearplan';

// 생활기록부 등급
export type Grade = '수' | '우' | '미' | '양' | '가';

// 한 해 시작 때 찍어 두는 사진 (비교용)
export interface YearStart {
  turn: number; // 그 해 첫 턴
  poll: Record<string, number>; // 시군구별 여론조사 (1월 지도)
  support: number; // 내 지역 지지율
  fuel: number; // 내 지역 숨은 불만 평균
  org: number; // 조직력
  belief: number; // 신념
}

// 연말 성적표
export interface YearReport {
  year: number; // N년차
  calendarYear: number; // 서기 연도
  subjects: { name: string; grade: Grade; note: string }[]; // 과목들
  goal: { text: string; met: boolean }; // 연간 목표
  trust: { before: number; after: number }; // 당 신임
  streak: number; // 연속 미달 횟수
  risk: boolean; // 공천 위험
  rewards: string[]; // 보상 · 대가 글
  before: Record<string, number>; // 1월 지도 (시군구 → 여론조사)
  after: Record<string, number>; // 12월 지도
  changes: { unit: string; name: string; before: number; after: number }[]; // 크게 바뀐 곳 최대 3곳 (내 지역 · 이웃)
  aides: { name: string; role: string; text: string }[]; // 측근 한마디
  shown?: boolean; // 화면에 이미 보여 줬나
}

// 연간 목표 (임시): 내 지역 지지율 50% 이상
// 연말 목표 지지율 (G-63: 해마다 올라감 — 1년차 50 · 2년차 52 · 3 ~ 4년차 55, 무작위로는 못 채우게)
export const goalOf = (year: number) => [50, 52, 55, 55][Math.min(3, Math.max(0, year - 1))];

// 숫자를 0 ~ 100 사이로 자르는 도구
const clamp = (v: number) => Math.max(0, Math.min(100, v));
// 내 지역 평균 (여론조사 · 불만)
const homeAvg = (sim: Sim, key: 'poll' | 'fuel') => { const h = sim.progress.player.homeUnits; return Math.round(h.reduce((s, u) => s + sim.opinion[u][key], 0) / h.length); };
// 값 → 등급 (기준 4개: 수 · 우 · 미 · 양 문턱)
const grade = (v: number, [a, b, c, d]: number[]): Grade => (v >= a ? '수' : v >= b ? '우' : v >= c ? '미' : v >= d ? '양' : '가');
// 부호 붙이기
const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');

// 한 해 시작 사진 찍기 (게임 시작 · 매년 1분기 시작)
export function startYear(sim: Sim, ctx: SimContext): void {
  const p = sim.progress.player; // 내 캐릭터
  sim.yearStart = { turn: sim.nation.turn, poll: Object.fromEntries(ctx.unitIds.map((u) => [u, Math.round(sim.opinion[u].poll)])), support: homeAvg(sim, 'poll'), fuel: homeAvg(sim, 'fuel'), org: p.organization, belief: p.belief }; // 사진
}

// 연말 결산: 성적표 만들기 + 보상 · 대가 적용 + 다음 해 사진. (turn = 방금 끝난 4분기 턴)
export function closeYear(sim: Sim, ctx: SimContext, turn: number): YearReport {
  const p = sim.progress.player; // 내 캐릭터
  const ys = sim.yearStart ?? { turn: turn - 3, poll: {}, support: homeAvg(sim, 'poll'), fuel: homeAvg(sim, 'fuel'), org: p.organization, belief: p.belief }; // 사진이 없으면(옛 세이브) 지금 값
  const support = homeAvg(sim, 'poll'); // 지금 지지율
  const GOAL = goalOf(yearOf(turn)); // 올해 목표선
  const fuelDrop = ys.fuel - homeAvg(sim, 'fuel'); // 불만이 줄어든 만큼 (+면 좋음)
  const home = p.homeUnits; // 내 지역
  const built = sim.chronicle.filter((e) => e.turn >= ys.turn && e.turn <= turn && e.text.includes('완공') && (!e.unit || home.includes(e.unit))).length; // 올해 내 지역 완공 수
  const dOrg = p.organization - ys.org, dBelief = p.belief - ys.belief; // 조직 · 신념 변화
  const done = sim.yearPlan?.year === yearOf(turn) ? planAgendas(sim.yearPlan).length + (sim.yearPlan.placed ? 1 : 0) : 0; // 올해의 과제 이행 수
  // 과목 5개
  const subjects = [
    { name: '지지율', grade: grade(support, [60, 55, 50, 45]), note: `${ys.support}% → ${support}% (목표 ${GOAL}%)` },
    { name: '민원 관리', grade: grade(fuelDrop, [10, 4, -3, -10]), note: fuelDrop >= 0 ? `숨은 불만이 ${fuelDrop}만큼 줄었음` : `숨은 불만이 ${-fuelDrop}만큼 늘었음` },
    { name: '사업 · 공약', grade: (built >= 2 ? '수' : built === 1 ? '우' : '미') as Grade, note: built ? `내 지역 완공 ${built}건` : '올해 완공된 사업 없음' },
    { name: '조직', grade: grade(dOrg, [5, 1, -2, -6]), note: `조직력 ${sign(dOrg)}` },
    { name: '신념', grade: grade(dBelief, [6, 2, -2, -6]), note: `신념 ${sign(dBelief)} (기조와 맞는 결정이 쌓이면 오름)` },
    { name: '과제 이행', grade: (done >= 3 ? '수' : done === 2 ? '우' : done === 1 ? '미' : '양') as Grade, note: done ? `올해의 과제 ${done}건 이행 (정책 ${planAgendas(sim.yearPlan).length} · 시설 ${sim.yearPlan?.placed ? 1 : 0})` : '올해의 과제를 정하지 않았음' },
  ];
  // 연간 목표 · 보상
  const met = support >= GOAL; // 달성
  const before = sim.trust ?? 50; // 당 신임 (시작 50)
  const rewards: string[] = []; // 보상 · 대가
  if (met) {
    sim.trust = clamp(before + 10); sim.missStreak = 0; // 신임 ↑ · 연속 미달 초기화
    p.funds += 500; p.organization = clamp(p.organization + 3); // 정치 자본 (자금 · 조직)
    sim.progress.aides.forEach((a) => (a.loyalty = clamp(a.loyalty + 3))); // 측근 신뢰 ↑
    rewards.push('당 신임 +10', '정치 자금 +500만', '조직력 +3', '측근 충성 +3');
  } else {
    sim.trust = clamp(before - 10); sim.missStreak = (sim.missStreak ?? 0) + 1; // 신임 ↓ · 연속 미달 +1
    sim.progress.aides.forEach((a) => (a.loyalty = clamp(a.loyalty - 2))); // 측근이 흔들림
    rewards.push('당 신임 −10', '측근 충성 −2');
  }
  if (done) { sim.trust = clamp((sim.trust ?? before) + done * 2); rewards.push(`과제 이행 ${done}건 → 당 신임 +${done * 2}`); } // 채택 과제 → 당 신임
  const risk = (sim.missStreak ?? 0) >= 2; // 2년 연속 미달 = 공천 위험
  if (risk) rewards.push('⚠ 2년 연속 목표 미달 — 다음 공천이 위험하다');
  const year = yearOf(turn); // N년차
  record(sim.chronicle, { turn, kind: 'event', causes: [], text: `${year}년차 결산: 지지율 ${support}% (목표 ${GOAL}%) — ${met ? '목표 달성' : '목표 미달'}${risk ? ' · 공천 위험' : ''}`, big: risk }); // 연대기
  // 올해의 지도 변화: 내 지역 · 이웃 중 크게 바뀐 곳 최대 3곳
  const after = Object.fromEntries(ctx.unitIds.map((u) => [u, Math.round(sim.opinion[u].poll)])); // 12월 지도
  const near = [...new Set([...home, ...home.flatMap((u) => ctx.unitNeighbors(u))])]; // 내 지역 + 이웃
  const changes = near.map((u) => ({ unit: u, name: ctx.unitName(u).split(' ').pop()!, before: ys.poll[u] ?? after[u], after: after[u] }))
    .filter((c) => c.after !== c.before).sort((a, b) => Math.abs(b.after - b.before) - Math.abs(a.after - a.before)).slice(0, 3); // 변화 큰 순 3곳
  // 측근 한마디 (가장 잘한 과목 · 가장 못한 과목을 짚음)
  const order: Grade[] = ['수', '우', '미', '양', '가']; // 등급 순서
  const best = [...subjects].sort((a, b) => order.indexOf(a.grade) - order.indexOf(b.grade))[0]; // 가장 잘한 과목
  const worst = [...subjects].sort((a, b) => order.indexOf(b.grade) - order.indexOf(a.grade))[0]; // 가장 못한 과목
  const aides = sim.progress.aides.slice(0, 2).map((a, i) => ({ name: a.name, role: a.role,
    text: i === 0 ? `${best.name}은 ${best.grade}입니다. 내년에도 이 흐름을 지키시죠.` // 첫 측근 = 칭찬
      : order.indexOf(worst.grade) >= 2 ? `${worst.name}이 ${worst.grade}예요. ${met ? '목표는 넘겼지만' : '이대로면'} 내년엔 여기부터 손봐야 합니다.` : '올해는 크게 흠잡을 데가 없습니다. 방심만 하지 마시죠.' })); // 둘째 측근 = 쓴소리
  const report: YearReport = { year, calendarYear: START_YEAR + year - 1, subjects, goal: { text: `내 지역 지지율 ${GOAL}% 이상`, met }, trust: { before, after: sim.trust! }, streak: sim.missStreak ?? 0, risk, rewards, before: ys.poll, after, changes, aides }; // 성적표
  sim.yearReport = report; // 화면이 보여 줄 수 있게 보관
  return report; // 반환
}
