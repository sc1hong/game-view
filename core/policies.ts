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

// 통합 협상 성공 조건 (나중에 조정하기 쉽게 따로 뺌)
export const DIPLOMACY_RULE = {
  minEconomy: 60, // 필요한 최소 경제
  minSupport: 50, // 필요한 최소 지지율
};
