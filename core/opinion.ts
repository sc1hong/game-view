// ─────────────────────────────────────────────
// core/opinion.ts
// 시군구별 민심 (3단계): 보이는 여론조사 ≠ 숨은 진짜 민심 (Kuran 선호 위장 모델)
//   - truth (진짜 민심): 정부 · 여당을 실제로 얼마나 지지하는지. 플레이어에게 숨김 (조사한 곳만 보임)
//   - poll  (여론조사): 화면에 보이는 값. 오차가 있고, 통제(억압)가 강할수록 실제보다 높게 나옴
//   - fuel  (연료 = 숨은 불만): 쌓이면 작은 불씨에도 시위가 터짐 (연료 + 불씨 패턴)
//   - causes: 이 지역 연료를 키운 최근 기록 ID (터진 뒤 되짚기용)
// ─────────────────────────────────────────────

// 시군구 하나의 민심
export interface UnitOpinion {
  truth: number; // 진짜 민심 (0~100, 숨김)
  poll: number; // 여론조사 (0~100, 보임)
  fuel: number; // 숨은 불만 (0~100, 숨김)
  surveyed: boolean; // 진짜 민심을 조사했는지 (조사한 곳만 "진짜 민심" 지도에 보임)
  causes: string[]; // 연료를 키운 최근 기록 ID (최대 4개)
  impact: number; // 최근 사건 영향 (지도 "사건 영향" 모드용, 매 턴 줄어듦)
}

// 숫자를 0 ~ 100 사이로 자르는 도구
const clamp = (v: number) => Math.max(0, Math.min(100, v));

// 처음 민심 만들기 (지역마다 조금씩 다르게)
export function initOpinion(unitIds: string[], random: () => number): Record<string, UnitOpinion> {
  const out: Record<string, UnitOpinion> = {}; // 결과
  for (const id of unitIds) {
    const truth = clamp(38 + random() * 24); // 38~62 사이에서 무작위
    out[id] = { truth, poll: clamp(truth + (random() - 0.5) * 8), fuel: 8 + random() * 30, surveyed: false, causes: [], impact: 0 }; // 초기값
  }
  return out; // 결과 반환
}

// 한 지역 진짜 민심 바꾸기 (내려가면 그만큼 연료도 쌓이고, 원인 기록을 남김)
export function shiftTruth(o: UnitOpinion, delta: number, causeId?: string): void {
  if (delta > 0) delta *= Math.min(1, ((100 - o.truth) / 60) ** 1.2); // 체감 수확 (G-63 ②): 40% 위로는 오를수록 덜 오름 — 50%에서 ×0.8, 70%에서 ×0.43
  o.truth = clamp(o.truth + delta); // 진짜 민심 변화
  if (delta < 0) {
    o.fuel = clamp(o.fuel + -delta * 0.8); // 나빠진 만큼 불만이 쌓임
    if (causeId) o.causes = [causeId, ...o.causes.filter((c) => c !== causeId)].slice(0, 4); // 원인 기록 (최근 4개)
  }
}

// 한 턴이 지날 때 민심 흐름 (repression = 통제 강도 0~100)
export function driftOpinion(all: Record<string, UnitOpinion>, repression: number, random: () => number): void {
  for (const o of Object.values(all)) {
    if (o.truth < 50) o.fuel = clamp(o.fuel + (50 - o.truth) / 8); // 지지가 낮은 곳은 불만이 계속 쌓임
    if (o.truth > 58) o.fuel = clamp(o.fuel - 1.5); // 지지가 높으면 불만이 조금씩 풀림
    o.fuel = clamp(o.fuel + repression / 40); // 통제가 강하면 말 못한 불만이 쌓임 (억압의 역설)
    const shown = o.truth + repression * 0.25 + (random() - 0.5) * 6; // 여론조사에 나오는 값: 통제만큼 부풀려지고 오차가 섞임
    o.poll = clamp(o.poll * 0.5 + shown * 0.5); // 여론조사는 천천히 따라감 (반쯤만 반영)
    o.impact = Math.max(0, o.impact * 0.6 - 1); // 사건 영향은 점점 줄어듦
  }
}

// 여러 지역 여론조사 평균 (내 지지율 등)
export function averagePoll(all: Record<string, UnitOpinion>, ids: string[]): number {
  const vals = ids.map((id) => all[id]?.poll).filter((v): v is number => v !== undefined); // 있는 값만
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0; // 평균 (없으면 0)
}
