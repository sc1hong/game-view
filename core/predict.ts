// ─────────────────────────────────────────────
// core/predict.ts
// 측근 예측 기록 (V-47 · G-49 · G-43): 대응을 고를 때마다 두 측근이 각자 "지지가 얼마나 오를지" 예측 → 실제 결과와 함께 남김
//   능력 = 정확도: 능력이 낮을수록 예측이 흔들리고 오차 폭이 넓음
//   충성 = 정직함: 충성 50 미만 측근은 자기가 민 대응이 골라지면 숫자를 부풀림 — 고를 때는 티가 안 나고 '지난 길 돌아보기'에서만 드러남
//   적중 = 예측과 실제의 차이가 오차 폭 안이면 맞음, 최근 5번 중 몇 번 (나무 말풍선 아래 "지난 예측 적중 3/5")
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Decision, DecisionOption, Sim } from './sim-types';
import type { Aide } from './progress';

// 예측 기록 하나
export interface Prediction {
  id: string; // 안건 ID
  turn: number; // 고른 턴
  title: string; // 안건 제목
  choice: string; // 고른 대응
  preds: { aide: string; value: number; err: number }[]; // 측근별 예측 (지지 변화) · 오차 폭
  actual: number; // 실제 지지 변화
}

// 기록을 몇 개까지 남길지
const KEEP = 12;

// 오차 폭 (능력이 낮을수록 넓음): 능력 70 → 1, 50 → 2, 25 → 3
export const errOf = (a: Aide) => Math.max(1, Math.round((100 - (a.ability ?? 50)) / 25));
// 능력 점 4칸 (●●○○)
export const abilityDots = (a: Aide) => { const n = Math.max(1, Math.min(4, Math.round((a.ability ?? 50) / 25))); return '●'.repeat(n) + '○'.repeat(4 - n); };

// 측근별 예측 남기기 (d = 안건, opt = 고른 대응, actual = 실제 지지 변화)
export function recordPredictions(sim: Sim, d: Decision, opt: DecisionOption, actual: number, random: () => number): void {
  const base = opt.fx?.support ?? 0; // 화면에 보인 예상값
  const aides = sim.progress.aides.slice(0, 2); // 조언한 측근 둘 (issues.ts 조언과 같은 순서)
  const preds = aides.map((a, i) => {
    const pushed = i === 0 ? d.options[1] : d.options[0]; // 이 측근이 민 대응 (측근 1 = 두 번째 · 측근 2 = 첫 번째)
    const bias = a.loyalty < 50 && pushed?.id === opt.id ? Math.ceil((50 - a.loyalty) / 10) + 1 : 0; // 정직함이 낮으면 자기 대응을 부풀림
    const noise = Math.round((random() - 0.5) * 2 * ((100 - (a.ability ?? 50)) / 30)); // 정확도가 낮으면 흔들림
    return { aide: a.name, value: base + bias + noise, err: errOf(a) }; // 예측
  });
  sim.predictions = [{ id: d.id, turn: sim.nation.turn, title: d.title, choice: opt.label, preds, actual }, ...(sim.predictions ?? [])].slice(0, KEEP); // 최근 것부터
}

// 측근 적중 (최근 5번): { hits, total }
export function hitsOf(sim: Sim, name: string): { hits: number; total: number } {
  const mine = (sim.predictions ?? []).map((p) => ({ p, e: p.preds.find((x) => x.aide === name) })).filter((x) => x.e).slice(0, 5); // 그 측근의 최근 예측
  return { hits: mine.filter(({ p, e }) => Math.abs(e!.value - p.actual) <= e!.err).length, total: mine.length }; // 오차 폭 안이면 맞음
}
