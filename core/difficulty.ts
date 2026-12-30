// ─────────────────────────────────────────────
// core/difficulty.ts
// 시작 난이도 (G-44): 별 1~5 + 이유 3줄
//   ① 지역 상황: 소멸위험 · 재정 여유 · 기피 시설(민원 연료)
//   ② 현직 · 경쟁 구도: 현직(정부 · 여당) 지지 기반 · 수도권 경쟁
//   ③ 기조 × 지역 궁합: 내 기조가 좋아하는 태그 / 짝 기조가 좋아하는 태그 (policy-stances.md 4장 유리 · 불리 태그)
//   + 출신: 조직이 없는 출신은 조금 어려움
// 어려울수록 공적 배율 ↑ (어려운 길로 성장하면 보상)
// ※ 임시 규칙: 현직 · 경쟁 인물이 생기기 전이라 현직 강세는 지역마다 고정된 값으로 대신함
// ─────────────────────────────────────────────

// 필요한 도구 가져오기
import { findStance, rivalOf } from './stances';
import { initRegionStats } from './regionstats';

// 난이도 결과
export interface Difficulty {
  stars: number; // 별 1~5 (클수록 어려움)
  reasons: string[]; // 이유 3줄 (지역 상황 · 경쟁 구도 · 기조 궁합)
  merit: number; // 공적 배율 (별 3 = 1.0, 별 하나당 ±0.15)
}

// 지역마다 고정된 0~1 값 (같은 지역은 늘 같은 값)
function fixed(unit: string, salt: string): number {
  let h = 2166136261; // 해시 시작값
  for (const ch of unit + salt) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); // 섞기
  return ((h >>> 0) % 1000) / 1000; // 0~1
}

// 난이도 계산 (unit = 시군구 코드, tags = 지역 유형, origin = 출신, stance · stance2 = 기조)
export function difficultyOf(unit: string, tags: string[], origin: string, stance: string, stance2: string | null): Difficulty {
  let score = 2.2; // 기본 (분포가 별 3 근처에 모이도록 맞춘 값)
  const has = (t: string) => tags.includes(t); // 태그가 있는지

  // ① 지역 상황
  const budget = initRegionStats(unit, tags).budget; // 재정 여유 (임시 시뮬레이션 시작값)
  const hazards = tags.filter((t) => ['원전', '석탄발전', '석유화학'].includes(t)).length; // 기피 시설 = 민원 연료
  let r1: string; // 이유 1
  if (has('농어촌 소멸위험')) { score += 1; r1 = '소멸위험 지역 — 사람이 빠져나가고 재정이 빠듯함'; }
  else if (has('신도시')) { score -= 0.5; r1 = '신도시 — 젊은 가구가 들어오는 중 (기회)'; }
  else if (hazards) { score += 0.5; r1 = '기피 시설이 이미 있음 — "또 우리냐" 민원이 쌓여 있음'; }
  else { r1 = budget < 3 ? '재정 여유가 적음 — 사업을 벌이기 어려움' : '지역 사정은 무난함'; if (budget < 3) score += 0.5; }

  // ② 현직 · 경쟁 구도
  const incumbent = fixed(unit, 'inc'); // 현직 지지 기반 (0~1, 임시)
  let r2: string; // 이유 2
  if (incumbent > 0.66) { score += 1; r2 = '현직 지지 기반이 탄탄함 — 자리를 뺏기 어려움'; }
  else if (incumbent < 0.33) { score -= 0.5; r2 = '현직에 실망한 민심 — 새 얼굴에 기회'; }
  else { r2 = '현직과 비등한 경쟁 구도'; }
  if (has('수도권 과밀') || has('광역시 중심')) { score += 0.5; r2 += ' · 도시라 경쟁자가 많음'; }

  // ③ 기조 × 지역 궁합
  const s1 = findStance(stance); // 주 기조
  const s2 = stance2 ? findStance(stance2) : undefined; // 보조 기조
  const rival = findStance(rivalOf(stance) ?? ''); // 짝 기조
  const fit = (s1?.likes.filter((t) => has(t)).length ?? 0) + (s2?.likes.filter((t) => has(t)).length ?? 0) * 0.5; // 내 기조가 좋아하는 태그 수
  const clash = rival?.likes.filter((t) => has(t)).length ?? 0; // 짝 기조가 좋아하는 태그 수 (이 지역은 반대쪽을 원함)
  let r3: string; // 이유 3
  if (fit >= 1.5) { score -= 1; r3 = `${s1?.name} 기조와 궁합이 좋음 (${s1?.likes.filter((t) => has(t)).join(' · ') || s2?.name})`; }
  else if (clash >= 1) { score += 1; r3 = `이 지역은 ${rival?.name} 쪽을 원함 — ${s1?.name} 기조와 엇갈림`; }
  else if (fit > 0) { score -= 0.5; r3 = `${s1?.name} 기조와 조금 맞음`; }
  else { r3 = `${s1?.name} 기조와 특별히 맞지도 어긋나지도 않음`; }

  // 출신 보정
  if (origin === 'recruit') score += 0.5; // 영입 인재: 조직이 없음
  if (origin === 'council') score -= 0.5; // 구의원: 이미 기반이 있음

  const stars = Math.max(1, Math.min(5, Math.round(score))); // 별 1~5
  return { stars, reasons: [r1, r2, r3], merit: Math.round((1 + (stars - 3) * 0.15) * 100) / 100 }; // 결과
}
