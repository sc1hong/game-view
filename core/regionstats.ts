// ─────────────────────────────────────────────
// core/regionstats.ts
// 내 지역 통계 (V-46 지역 현황 · G-45): 인구 · 집단 · 일자리 · 집값 · 교통 · 교육 · 의료 · 재정
// ※ 임시 시뮬레이션 값: KOSIS · SGIS 초기값을 붙이기 전까지 지역 태그로 그럴듯한 시작값을 만들고,
//   매 턴 조금씩 움직이며 사업 완공 · 무역 충격 · 내 결정의 영향을 받는다. 실제 통계가 아님
// ─────────────────────────────────────────────

// 지역 통계 한 묶음
export interface RegionStats {
  pop: number; // 인구 (명)
  youth: number; // 청년 비율 (%)
  old: number; // 노년 비율 (%)
  jobs: number; // 사업체 수 (곳)
  price: number; // 집값 (만 원 / 평)
  bus: number; // 버스 노선 수
  school: number; // 학교 수
  hospital: number; // 병원 수
  budget: number; // 구 재정 여유 (억 원)
}

// 문자열 → 0~1 사이 고정 난수 (같은 지역은 늘 같은 시작값이 나오게)
function seeded(text: string): () => number {
  let h = 2166136261; // 해시 시작값
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); // 글자마다 섞기
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; // 다음 난수
}

// 지역 태그로 시작값 만들기 (임시)
export function initRegionStats(unit: string, tags: string[]): RegionStats {
  const r = seeded(unit); // 이 지역 고정 난수
  const has = (t: string) => tags.includes(t); // 태그가 있는지
  const rural = has('농어촌 소멸위험'); // 농어촌
  const dense = has('수도권 과밀') || has('광역시 중심'); // 도시
  const pop = Math.round((rural ? 25000 + r() * 30000 : dense ? 250000 + r() * 350000 : 90000 + r() * 200000) / 10) * 10; // 인구
  return {
    pop, // 인구
    youth: Math.round((rural ? 12 : has('신도시') ? 30 : 22) + r() * 6), // 청년 비율
    old: Math.round((rural ? 38 : has('신도시') ? 12 : 18) + r() * 8), // 노년 비율
    jobs: Math.round(pop / (rural ? 14 : 9) + (tags.some((t) => ['반도체', '자동차', '조선', '석유화학', '철강'].includes(t)) ? 1500 : 0)), // 사업체 수
    price: Math.round((rural ? 400 : dense ? 2600 : 1100) + r() * (dense ? 2400 : 700)), // 집값
    bus: Math.round((rural ? 6 : 18) + r() * 20), // 버스 노선
    school: Math.round(pop / 6000 + 2), // 학교
    hospital: Math.round(pop / 9000 + 1), // 병원
    budget: Math.round((2 + r() * 4) * 10) / 10, // 재정 여유
  };
}

// 한 턴 흐름 (support = 이번 턴 지역 진짜 민심 변화, projectsDone = 이번 턴 이 지역 완공 사업 수, tradeHit = 산업 충격 크기)
export function stepRegionStats(s: RegionStats, support: number, projectsDone: number, tradeHit: number, random: () => number): RegionStats {
  const n = { ...s }; // 복사
  n.pop = Math.round(n.pop * (1 + (support * 0.0008) + (random() - 0.52) * 0.004)); // 민심이 나쁘면 조금씩 빠져나감
  n.jobs = Math.max(0, Math.round(n.jobs + projectsDone * 12 + tradeHit * 6 + (random() - 0.5) * 10)); // 사업 완공 · 무역 충격
  n.price = Math.round(n.price * (1 + 0.004 + projectsDone * 0.01 + (random() - 0.5) * 0.006)); // 집값: 조금씩 오르고 완공 시 더
  n.youth = Math.round((n.youth + (support > 0 ? 0.1 : -0.15) + (random() - 0.5) * 0.2) * 10) / 10; // 청년 비율
  n.old = Math.round((n.old + 0.15 + (random() - 0.5) * 0.1) * 10) / 10; // 고령화는 천천히 계속
  n.budget = Math.round((n.budget + (random() - 0.55) * 0.3) * 10) / 10; // 재정 여유
  return n; // 새 값
}
