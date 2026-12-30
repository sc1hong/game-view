// ─────────────────────────────────────────────
// view/ramp.ts
// 지도 색 단계 (G-56 ④ "색은 5단계로 끊기"): 연속 색은 차이가 안 보여서, 지도 모드 안에서는 5단계로 끊는다
//   여론 · 진짜 민심 · 사건 영향 모두 같은 중립 먹 단색 5칸 (C안: 정당색 · 의미색과 겹치지 않게)
//   지도(map.ts) · 범례(menu.ts) · 작은 지도(minimap.ts)가 이 한 곳을 같이 씀
//   ※ 청년 · 고령 5단계(G-53)도 '인구 구조' 모드가 생기면 같은 칸 수로 (기본 화면에는 칠하지 않음)
// ─────────────────────────────────────────────

// 먹 단색 5칸 (옅음 → 짙음)
export const INK5 = ['#EFECE6', '#CFC9BE', '#A39C90', '#766F64', '#4B463E'];

// 모드별 문턱 (칸이 바뀌는 값 4개)
export const STEPS = {
  opinion: [40, 47, 53, 60], // 여론: 40 미만 · 40~47 · 47~53(접전) · 53~60 · 60 이상
  heat: [10, 30, 50, 70], // 사건 영향: 거의 없음 · 조금 · 보통 · 큼 · 매우 큼
  transit: [1, 3, 10, 20], // 교통: 버스정류장 밀도 (곳/km²) — 농촌 · 읍 · 중소도시 · 도시 · 대도시 중심
  youth: [0.4, 1, 2, 3], // 인구 구조: 청년 ÷ 고령 (G-53 5단계: 고위험 · 위험 · 주의 · 보통 · 활력)
  density: [100, 500, 2000, 10000], // 인구 밀도 (명/km²)
} as const;

// 값 → 칸 번호 (0 ~ 4)
export const stepOf = (v: number, cuts: readonly number[]) => cuts.filter((c) => v >= c).length;
// 값 → 색
export const inkOf = (v: number, cuts: readonly number[]) => INK5[stepOf(v, cuts)];

// MapLibre 색 규칙 (feature-state 'v' → 5칸 색). fallback = 값이 없을 때 쓸 값
export function stepExpression(cuts: readonly number[], fallback: number): unknown {
  return ['step', ['coalesce', ['feature-state', 'v'], fallback], INK5[0], ...cuts.flatMap((c, i) => [c, INK5[i + 1]])]; // ['step', 값, 색0, 문턱1, 색1, …]
}

