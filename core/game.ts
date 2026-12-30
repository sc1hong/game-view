// ─────────────────────────────────────────────
// core/game.ts
// 게임 규칙: 시작 상태 만들기, 정책 실행 → 지표 계산 → 사건 처리
// 지도 · 화면 코드는 하나도 없다 (이웃 지역 목록은 밖에서 받아온다)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { GameState, LocalHidden, Policy, Stats, StatKey, TurnResult } from './types';
// 정책 목록과 통합 규칙 가져오기
import { POLICIES, DIPLOMACY_RULE } from './policies';

// 숫자를 0 ~ 100 사이로 자르는 도구
const clamp = (v: number) => Math.max(0, Math.min(100, v));

// 한국어 조사 고르기: 마지막 글자에 받침이 있으면 withJong, 없으면 withoutJong
// 예: josa('경기도', '이', '가') → '경기도가', josa('서울특별시', '와', '과')는 받침 없음 → '서울특별시와'
function josa(word: string, withJong: string, withoutJong: string): string {
  const code = word.charCodeAt(word.length - 1) - 0xac00; // 마지막 글자를 한글 번호로 바꾸기
  const hasJong = code >= 0 && code <= 11171 && code % 28 !== 0; // 한글이고 받침이 있는지 확인
  return word + (hasJong ? withJong : withoutJong); // 단어 + 알맞은 조사
}

// 지역 숨은 변수 기본값 (나중에 지역 특성 데이터로 지역마다 다르게 채울 예정)
const DEFAULT_LOCAL: LocalHidden = { cohesion: 50, threshold: 60, damage: 0, compensation: 50 };

// 게임 시작 상태 만들기
// name = 나라 이름, capital = 수도 지역 ID, regions = 처음 가진 지역 전체(시도), units = 시군구 코드 목록
export function createGame(name: string, capital: string, regions: string[], units: string[] = []): GameState {
  return {
    turn: 1, // 1턴부터 시작
    name, // 나라 이름
    capital, // 수도
    owned: [...regions], // 처음엔 모든 지역을 가지고 시작 (복사해서 저장)
    stats: { economy: 50, happiness: 50, environment: 60, support: 50 }, // 시작 지표
    local: Object.fromEntries(units.map((u) => [u, { ...DEFAULT_LOCAL }])), // 시군구마다 숨은 변수 기본값
  };
}

// ID로 정책 찾기
export function findPolicy(id: string): Policy | undefined {
  return POLICIES.find((p) => p.id === id); // 목록에서 ID가 같은 정책 반환
}

// 정책 하나를 실행해서 다음 턴 상태를 계산
// policyId: 고른 정책 ID (null이면 아무 결정 없이 턴만 넘김 = "다음 턴" 버튼)
// neighbors: 지금 영토와 붙어 있는 지역 ID 목록 (engine이 계산해서 넘겨줌)
// random: 0~1 난수 함수 (테스트할 때 고정값을 넣을 수 있게 밖에서 받음)
export function applyPolicy(
  state: GameState, // 현재 상태
  policyId: string | null, // 고른 정책 ID (없으면 null)
  neighbors: string[], // 이웃 지역 목록
  random: () => number = Math.random, // 난수 함수 (기본값: 브라우저 난수)
): TurnResult {
  const policy = policyId === null ? null : findPolicy(policyId); // 정책 찾기 (턴 넘기기면 null)
  if (policyId !== null && !policy) throw new Error(`없는 정책: ${policyId}`); // 없는 정책이면 오류

  const stats: Stats = { ...state.stats }; // 지표 복사 (원본은 건드리지 않음)
  let owned = [...state.owned]; // 영토 목록 복사
  const events: string[] = []; // 이번 턴 기록
  const gained: string[] = []; // 얻은 지역
  const lost: string[] = []; // 잃은 지역

  // 1) 정책 효과를 지표에 더하기 (턴 넘기기면 건너뜀)
  if (policy) {
    for (const key of Object.keys(policy.effects) as StatKey[]) {
      stats[key] = clamp(stats[key] + (policy.effects[key] ?? 0)); // 더한 뒤 0~100으로 자르기
    }
    events.push(`「${policy.name}」 정책을 실행했다.`); // 기록 남기기
  } else {
    events.push('특별한 결정 없이 한 분기가 지났다.'); // 턴 넘기기 기록
  }

  // 2) 외교 통합 정책이면 이웃 지역 통합 시도
  if (policy?.expandsTerritory) {
    const ok = stats.economy >= DIPLOMACY_RULE.minEconomy && stats.support >= DIPLOMACY_RULE.minSupport; // 성공 조건 확인
    if (ok && neighbors.length > 0) {
      const target = neighbors[Math.floor(random() * neighbors.length)]; // 이웃 중 하나 무작위 선택
      owned.push(target); // 영토에 추가
      gained.push(target); // 얻은 목록에 기록
      stats.happiness = clamp(stats.happiness - 6); // 통합 직후 혼란으로 만족도 감소
      events.push(`${josa(target, '과', '와')} 재통합에 성공했다! 국경이 넓어졌다.`); // 기록
    } else if (neighbors.length === 0) {
      events.push('협상할 독립 지역이 없다.'); // 독립한 이웃이 없음
    } else {
      stats.support = clamp(stats.support - 5); // 실패하면 지지율 감소
      events.push('통합 협상이 실패했다. (경제 · 지지율 부족)'); // 기록
    }
  }

  // 3) 매 턴 자동으로 일어나는 변화
  if (stats.environment < 30) {
    stats.happiness = clamp(stats.happiness - 4); // 환경이 나쁘면 생활 만족도 감소
    events.push('오염이 심해져 국민 생활이 나빠졌다.'); // 기록
  }
  if (stats.economy < 30) {
    stats.support = clamp(stats.support - 4); // 경제가 나쁘면 지지율 감소
    events.push('경기 침체로 정부 지지율이 떨어졌다.'); // 기록
  }

  // 4) 분리 독립: 만족도가 너무 낮으면 수도를 뺀 지역 하나가 떨어져 나감
  const leavable = owned.filter((id) => id !== state.capital); // 수도는 독립 대상에서 제외
  if (stats.happiness < 25 && leavable.length > 0) {
    const leaving = leavable[Math.floor(random() * leavable.length)]; // 무작위로 한 지역 선택
    owned = owned.filter((id) => id !== leaving); // 영토에서 빼기
    lost.push(leaving); // 잃은 목록에 기록
    events.push(`${josa(leaving, '이', '가')} 분리 독립을 선언했다! 국경이 줄어들었다.`); // 기록
  }

  // 5) 새 상태 만들어서 돌려주기
  return {
    state: { ...state, turn: state.turn + 1, owned, stats }, // 턴 +1
    events, // 기록
    gained, // 얻은 지역
    lost, // 잃은 지역
  };
}
