// ─────────────────────────────────────────────
// core/shocks.ts
// 외신 2층 (event-catalog.md 4-1) 의 숫자 표
//   ① 전국 충격 가중치 (region-dilemmas.md 8장, G-52): 모든 지역이 동시에 맞되, 산업 구성에 따라 −2 ~ +1
//   ② 해외 이슈 민감도 (region-dilemmas.md 9장, G-51): 지역 외신이 그 지역에 얼마나 '내 일'인지 0 ~ 3
// ※ 숫자는 문서의 시작값 그대로. 게임 진행 가지에서 조정 예정
// ─────────────────────────────────────────────

// 전국 충격 종류
export type ShockKind = 'oil' | 'rate' | 'fx' | 'supply' | 'finance' | 'epidemic';
// 지역 외신 종류
export type ForeignKind = 'nk' | 'alliance' | 'trade' | 'shipping' | 'money' | 'reputation' | 'disaster' | 'energy';

// 줄임말 → 실제 태그 (문서 표의 '농어 · 산업 · 발전' 등)
const GROUP: Record<string, string[]> = {
  농어: ['농어촌 소멸위험'], // 농어촌
  산업: ['반도체', '자동차', '조선', '석유화학', '철강'], // 산업도시 전체
  발전: ['원전', '석탄발전'], // 발전소
  신도: ['신도시'], 과밀: ['수도권 과밀'], 광역: ['광역시 중심'], 원도: ['원도심'], // 도시 유형
  항만: ['항만'], 관광: ['관광'], 국제: ['국제도시'], 군사: ['군사기지'], 접경: ['접경'], // 그 밖
  석화: ['석유화학'], 반도: ['반도체'], 수출: ['반도체', '자동차', '조선', '철강'], // 세부 산업
};

// 지역 태그가 줄임말 묶음에 들어가는지
const inGroup = (tags: string[], g: string) => (GROUP[g] ?? [g]).some((t) => tags.includes(t));

// ① 전국 충격 가중치: 충격 → [줄임말, 값] 목록 (목록에 없는 지역 = −1 기본 체감)
const SHOCK_TABLE: Record<ShockKind, [string, number][]> = {
  oil: [['농어', -2], ['항만', -2], ['석화', -2], ['과밀', -1]], // 유가 급등
  rate: [['신도', -2], ['과밀', -1], ['산업', -1], ['광역', -1]], // 금리 급등
  fx: [['농어', -2], ['수출', 1], ['관광', 1], ['국제', 0]], // 환율 급등 (원화 약세)
  supply: [['산업', -2], ['항만', -2]], // 공급망 차단 (원자재 통제 · 운하) — 반도체 장기 +1은 지연 항(나중)
  finance: [['국제', -2], ['광역', -2], ['신도', -2]], // 금융위기 전염
  epidemic: [['관광', -2], ['과밀', -2], ['원도', -1], ['농어', -1]], // 감염병
};

// 충격 가중치 (−2 ~ +1): 크게 맞는 태그가 하나라도 있으면 가장 아픈 값, 기회만 있으면 그 값, 없으면 −1
export function shockWeight(kind: ShockKind, tags: string[]): number {
  const hits = SHOCK_TABLE[kind].filter(([g]) => inGroup(tags, g)).map(([, v]) => v); // 해당하는 값들
  if (!hits.length) return -1; // 기본 체감 (물가 · 심리)
  const worst = Math.min(...hits); // 가장 아픈 값
  return worst < 0 ? worst : Math.max(...hits); // 아픈 게 있으면 그것, 아니면 기회(+) 또는 0
}

// ② 해외 이슈 민감도: 종류 → 3 · 2 · 1 단계별 줄임말
const FOREIGN_TABLE: Record<ForeignKind, [string[], string[], string[]]> = {
  nk: [['접경'], ['군사', '과밀', '국제'], ['관광']], // 북한 · 군사 긴장
  alliance: [['군사'], ['접경'], ['국제']], // 동맹 · 훈련 · 기지
  trade: [['산업', '항만'], ['국제'], ['농어']], // 무역 분쟁 · 관세
  shipping: [['항만'], ['산업'], ['농어']], // 해운 · 항로 차질
  money: [['국제', '산업'], ['광역', '과밀'], ['신도']], // 환율 · 금융
  reputation: [['국제', '관광'], ['광역'], ['원도']], // 국제 회의 · 평판 · 한류
  disaster: [['국제', '항만'], [], []], // 해외 재난 · 인도 지원 (그 밖은 1 = 전국)
  energy: [['발전', '석화'], ['농어', '항만'], []], // 에너지 산지 정세 (그 밖은 1 = 전국)
};

// 해외 이슈 민감도 (0 ~ 3)
export function sensitivity(kind: ForeignKind, tags: string[]): number {
  const [s3, s2, s1] = FOREIGN_TABLE[kind]; // 단계별 묶음
  if (s3.some((g) => inGroup(tags, g))) return 3; // 매우 민감
  if (s2.some((g) => inGroup(tags, g))) return 2; // 민감
  if (s1.some((g) => inGroup(tags, g))) return 1; // 조금
  return kind === 'disaster' || kind === 'energy' ? 1 : 0; // '전국'이 1인 종류
}

// 화면 표시용 이름
export const SHOCK_NAME: Record<ShockKind, string> = { oil: '유가 급등', rate: '금리 급등', fx: '환율 급등', supply: '공급망 차단', finance: '금융위기 전염', epidemic: '감염병' };
export const FOREIGN_NAME: Record<ForeignKind, string> = { nk: '북한 · 군사 긴장', alliance: '동맹 · 기지', trade: '무역 분쟁', shipping: '해운 · 항로', money: '환율 · 금융', reputation: '국제 평판 · 한류', disaster: '해외 재난', energy: '에너지 정세' };
