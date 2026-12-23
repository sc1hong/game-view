// ─────────────────────────────────────────────
// core/briefing.ts
// 아침 브리핑 고르기 (G-56 ① · G-50 · V-48): 턴을 넘긴 뒤 크게 바뀐 곳 최대 3곳
//   후보 = 내 지역 + 이웃 + 이번 턴 사건이 난 곳 + 사건 영향이 큰 곳
//   의미 있는 변화만 (G-50): 원인이 있으면 ±2 이상, 원인 없는 흐름은 ±3 이상 — 내 지역은 조금 우선
//   원인 = 그 지역 불만 원인의 첫 기록(연대기) → 없으면 그곳 사건 → 없으면 '여론 흐름'
//   그리기(지도 날기 · 카드)는 view/briefing.ts
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Sim, SimContext } from './sim-types';

// 브리핑 한 칸
export interface BriefStep {
  unit: string; // 시군구
  name: string; // 짧은 이름
  before: number; // 턴 전 여론
  after: number; // 턴 뒤 여론
  delta: number; // 변화
  cause: string; // 원인 한 줄
  home: boolean; // 내 지역인가
}

// 의미 있는 변화 문턱 (여론 %p): 원인이 있을 때 · 없을 때 (그냥 흐름)
const MEANINGFUL = 2, DRIFT = 3;

// 브리핑 고르기 (before = 턴을 넘기기 전 시군구별 여론)
export function pickBriefing(sim: Sim, ctx: SimContext, before: Record<string, number>, max = 3): BriefStep[] {
  const home = sim.progress.player.homeUnits; // 내 지역
  const cands = new Set([...home, ...home.flatMap((u) => ctx.unitNeighbors(u)), ...sim.decisions.map((d) => d.unit).filter((u): u is string => !!u), ...ctx.unitIds.filter((u) => sim.opinion[u].impact >= 60)]); // 후보
  const steps: BriefStep[] = [];
  for (const u of cands) {
    if (before[u] === undefined) continue; // 비교할 값이 없음
    const after = Math.round(sim.opinion[u].poll), b = Math.round(before[u]); // 전 · 후
    const delta = after - b; // 변화
    const causeEntry = sim.chronicle.find((e) => e.id === sim.opinion[u].causes[0]); // 불만 원인 첫 기록
    const ev = sim.decisions.find((d) => d.unit === u); // 그곳 사건
    const cause = causeEntry ? causeEntry.text.replace(/^[^가-힣「]+/, '') : ev ? ev.title : '여론 흐름'; // 원인 한 줄
    if (Math.abs(delta) < (causeEntry || ev ? MEANINGFUL : DRIFT)) continue; // 의미 없는 흔들림은 빼기
    steps.push({ unit: u, name: ctx.unitName(u).split(' ').pop()!, before: b, after, delta, cause, home: home.includes(u) }); // 한 칸
  }
  return steps.sort((a, b) => Math.abs(b.delta) + (b.home ? 2 : 0) - (Math.abs(a.delta) + (a.home ? 2 : 0))).slice(0, max); // 큰 순 (내 지역 +2 가산) 최대 3곳
}
