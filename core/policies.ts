// ─────────────────────────────────────────────
// core/policies.ts
// 정책 카드 목록 (숫자만 바꾸면 게임 밸런스가 바뀜)
// 새 정책을 추가하려면 아래 배열에 하나 더 넣으면 된다
// ─────────────────────────────────────────────

// 정책 타입 가져오기
import type { Policy } from './types';

// 정책 카드 목록
export const POLICIES: Policy[] = [
  {
    id: 'industry', // 정책 ID
    name: '산업 개발', // 카드 이름
    description: '공장을 늘려 경제를 키운다. 대신 환경이 나빠진다.', // 카드 설명
    effects: { economy: +10, environment: -8, happiness: +2 }, // 경제↑ 환경↓ 만족↑(조금)
  },
  {
    id: 'welfare', // 정책 ID
    name: '복지 확대', // 카드 이름
    description: '국민 생활을 지원한다. 나라 살림(경제)은 부담된다.', // 카드 설명
    effects: { happiness: +10, support: +4, economy: -6 }, // 만족↑ 지지↑ 경제↓
  },
  {
    id: 'green', // 정책 ID
    name: '환경 보호', // 카드 이름
    description: '숲과 강을 지킨다. 개발이 늦어진다.', // 카드 설명
    effects: { environment: +10, economy: -4, happiness: +1 }, // 환경↑ 경제↓ 만족↑(조금)
  },
  {
    id: 'security', // 정책 ID
    name: '통제 강화', // 카드 이름
    description: '질서를 강하게 잡는다. 지지율은 오르지만 국민은 답답해한다.', // 카드 설명
    effects: { support: +8, happiness: -5 }, // 지지↑ 만족↓
  },
  {
    id: 'diplomacy', // 정책 ID
    name: '재통합 협상', // 카드 이름
    description: '독립해 나간 이웃 지역에 재통합을 제안한다. 경제 60 · 지지율 50 이상이면 성공.', // 카드 설명
    effects: { economy: -3 }, // 협상 비용으로 경제 조금 감소
    expandsTerritory: true, // 영토 확장 시도 정책 표시
  },
];

// 정책이 지역 유형(태그)마다 다르게 먹히는 정도 (X-02 지역 딜레마: 한 결정에 이기는 지역 · 지는 지역이 생김)
// 값 = 그 태그가 붙은 시군구의 진짜 민심 변화량. 태그가 없는 지역은 GENERAL 값만 적용
// ※ 임시 숫자: 정치 이슈 가지의 region-dilemmas.md가 나오면 교체
export const TAG_EFFECTS: Record<string, Record<string, number>> = {
  industry: { GENERAL: 1, 반도체: 6, 자동차: 5, 조선: 5, 석유화학: 4, 철강: 4, 항만: 3, 관광: -4, '농어촌 소멸위험': -2, 신도시: 2 }, // 산업 개발
  welfare: { GENERAL: 2, '농어촌 소멸위험': 5, 원도심: 4, '광역시 중심': 2, '수도권 과밀': -1, 신도시: -1 }, // 복지 확대 (세금 부담 느끼는 곳은 감소)
  green: { GENERAL: 1, 관광: 5, 신도시: 2, 석탄발전: -7, 석유화학: -5, 철강: -5, 자동차: -2 }, // 환경 보호
  security: { GENERAL: -1, 접경: 4, 군사기지: 3, 원도심: -3, '수도권 과밀': -2 }, // 통제 강화 (겉 여론은 오르지만 진짜 민심은 대체로 하락)
  diplomacy: { GENERAL: 0, 접경: 3, 항만: 2, 군사기지: -1 }, // 재통합 협상 · 남북 교류
  balance: { GENERAL: 0, '농어촌 소멸위험': 5, 혁신도시: 4, 원도심: 2, '수도권 과밀': -3 }, // 지역균형 (기조 의제)
  labor: { GENERAL: 1, 자동차: 3, 조선: 3, 철강: 3, 원도심: 2, 신도시: -1 }, // 노동 (기조 의제)
  dereg: { GENERAL: 1, 신도시: 3, '수도권 과밀': 2, 반도체: 2, 원도심: -2, '농어촌 소멸위험': -1 }, // 규제 완화 (기조 의제)
  fiscal: { GENERAL: 0, '수도권 과밀': 2, '광역시 중심': 1, '농어촌 소멸위험': -3, 원도심: -2 }, // 재정 건전 (지원 축소 지역은 반발)
  hub: { GENERAL: 0, '수도권 과밀': 2, '광역시 중심': 3, 반도체: 2, '농어촌 소멸위험': -4 }, // 거점 성장 (빨대 효과로 주변은 반발)
};

// 통제 강화 카드가 올리는 통제 강도 (억압의 역설: 여론조사는 부풀고 숨은 불만은 쌓임)
export const REPRESSION_PER_SECURITY = 12;

// 정책 ID → 이름 (없으면 null)
export const findPolicyName = (id: string | null) => (id ? POLICIES.find((p) => p.id === id)?.name ?? null : null);

// 통합 협상 성공 조건 (나중에 조정하기 쉽게 따로 뺌)
export const DIPLOMACY_RULE = {
  minEconomy: 60, // 필요한 최소 경제
  minSupport: 50, // 필요한 최소 지지율
};
