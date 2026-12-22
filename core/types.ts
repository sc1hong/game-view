// ─────────────────────────────────────────────
// core/types.ts
// 게임에서 쓰는 데이터의 "모양"(타입)을 정의하는 파일
// core는 지도 · 화면을 전혀 모른다 → 나중에 게임엔진으로 옮겨도 그대로 쓸 수 있다
// ─────────────────────────────────────────────

// 나라 상태를 나타내는 지표들 (모두 0 ~ 100 사이 숫자)
export interface Stats {
  economy: number; // 경제
  happiness: number; // 국민 생활 만족도
  environment: number; // 환경
  support: number; // 정부 지지율
}

// 지표 이름만 모은 타입 ("economy" | "happiness" | ...)
export type StatKey = keyof Stats;

// 게임 전체 상태
export interface GameState {
  turn: number; // 현재 턴 (1턴 = 1년)
  name: string; // 나라 이름 (화면 제목용, 예: 대한민국)
  capital: string; // 수도 지역 ID (수도는 분리 독립하지 않음)
  owned: string[]; // 내가 가진 지역 ID 목록
  stats: Stats; // 현재 지표
}

// 정책 카드 하나
export interface Policy {
  id: string; // 정책 구분용 ID
  name: string; // 화면에 보일 이름
  description: string; // 설명
  effects: Partial<Stats>; // 지표 변화량 (예: { economy: +10 })
  expandsTerritory?: boolean; // true면 이웃 지역 통합을 시도하는 정책
}

// 정책 실행 결과
export interface TurnResult {
  state: GameState; // 바뀐 게임 상태
  events: string[]; // 이번 턴에 일어난 일 (화면 기록용 문장)
  gained: string[]; // 이번 턴에 새로 얻은 지역 ID
  lost: string[]; // 이번 턴에 잃은 지역 ID
}
