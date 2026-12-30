// ─────────────────────────────────────────────
// core/rng.ts
// 시드 난수 (G-54): 같은 시드로 시작하면 같은 판이 나온다 → 재현 · 공유 · 저장 후 이어하기
// mulberry32: 짧고 빠른 32비트 난수. 상태(state)가 숫자 하나라 저장하기 쉽다
// ─────────────────────────────────────────────

// 다음 난수 (0 이상 1 미만)와 바뀐 상태를 돌려준다
export function mulberry32(state: number): { value: number; state: number } {
  let t = (state + 0x6d2b79f5) | 0; // 상태를 한 칸 앞으로
  const next = t; // 다음 상태
  t = Math.imul(t ^ (t >>> 15), t | 1); // 섞기 1
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61); // 섞기 2
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next }; // 0~1 값 + 새 상태
}

// 새 시드 만들기 (사람이 읽고 공유하기 쉬운 6자리 숫자)
export function newSeed(): number {
  return 100000 + Math.floor(Math.random() * 900000); // 100000 ~ 999999
}
