// ─────────────────────────────────────────────
// core/sim-types.ts
// 시뮬레이션 전체 상태(Sim)와 사건 · 결정 · 씨앗의 데이터 모양
// 여러 규칙 파일(events · facilities · trade · sim)이 함께 쓰므로 한 곳에 모았다
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { GameState } from './types';
import type { NationState } from './nation'; // 나라 상태 (P-33)
import type { Progress } from './progress';
import type { UnitOpinion } from './opinion';
import type { ChronicleEntry } from './chronicle';
import type { TradeState } from './trade';
import type { Effect } from './catalog';
import type { RegionStats } from './regionstats';
import type { YearStart, YearReport } from './yearend';
import type { YearPlan } from './yearplan';
import type { TransitEdit } from './transit';
import type { Prediction } from './predict';
import type { Career } from './career';
import type { Feature } from './unlocks';

// 결정 패널의 선택지 하나
export interface DecisionOption {
  id: string; // 선택지 ID
  label: string; // 버튼 글자 (예: 공청회 연다)
  hint: string; // 짧은 설명
  means?: string; // 대응 수단 (구의회 발언 · 조례 발의 · 현장 방문 · 구청에 요구)
  fx?: Effect; // 예상 효과 (화면에 숫자로 보여 줌, V-41). 실제 결과는 숨은 변수로 조금 달라질 수 있음
  stance?: 'fit' | 'fit2' | 'clash'; // 주 기조와 맞음(신념 ↑) / 보조 기조와 맞음 / 어긋남(신념 ↓)
  belief?: number; // 고르면 신념 변화 (있으면 기조 ✓/✗ 규칙 대신 이 값 — 기조 대응 정면 +2 · 우회 +1)
}

// 결재 안건 (결정 패널에 뜨는 것)
export interface Decision {
  id: string; // 안건 ID
  kind: 'issue' | 'protest' | 'accident' | 'shortcut' | 'siting' | 'crisis'; // 종류 (issue = 사건 틀에서 조립한 사건, G-41)
  title: string; // 제목
  desc: string; // 설명 2~3줄
  unit?: string; // 관련 시군구 코드
  options: DecisionOption[]; // 선택지 2~5개
  tips: { who: string; text: string }[]; // 측근 팁 (엇갈리는 의견)
  badge?: string; // 외신 · 전국 충격 배지 글 (본문과 따로, 평가 round 3)
  quote?: string; // 기사 인용 한 문장 (가상 인물, P-32 — 신문 · 기사 보기에만)
  origin: string; // 이 안건을 만든 연대기 기록 ID (되짚기 연결)
  data?: Record<string, string>; // 추가 정보 (시설 ID, 사업 ID 등)
  icon?: string; // 사건 종류 기호 (📰 신문 · 🌐 외신 · ⚠ 사건 · 📨 민원 · 🏛 AI 안건 · 👤 인물)
  locked?: string; // 고른 대응 ID (고르면 잠김: 되돌리기 · 중복 클릭 없음, G-41 ③)
  severity?: number; // 크기 (안 고르고 넘기면 다음 턴에 +1 = 골든타임, G-41 ⑥)
  catalogId?: string; // 사건 틀 ID (E-01 등)
  required?: boolean; // 연말 필수 과제 (예산 심의 표결 등, G-57)
}

// 숨은 씨앗 (지연된 청구서): 몇 턴 뒤 터지는 것. 플레이어에게 보이지 않음
export interface Seed {
  id: string; // 씨앗 ID
  kind: 'coverup' | 'corruption' | 'shoddy'; // 은폐 발각 / 비리 폭로 / 부실 사고
  due: number; // 터지는 턴
  unit?: string; // 관련 시군구 코드
  origin: string; // 씨앗을 심은 연대기 기록 ID
  text: string; // 터질 때 나올 내용
  power: number; // 터질 때 크기 (민심 하락량)
}

// 신문 기사 하나 (전조는 작은 기사로만 보여 줌: 설계 원칙 7)
export interface NewsItem {
  headline: string; // 기사 제목
  small: boolean; // true면 하단 작은 기사 (전조 힌트)
  unit?: string; // 관련 시군구 코드
  section?: 1 | 2 | 3 | 4; // 신문 지면 (G-58: 1 우리 동네 · 2 전국 · 3 다른 지역 · 4 국제, 옛 세이브에는 없음)
}

// 시뮬레이션 전체 상태
export interface Sim {
  nation: GameState; // 나라 상태 (AI 정부가 운영)
  progress: Progress; // 내 캐릭터 · 목표 · 사업 · 측근
  opinion: Record<string, UnitOpinion>; // 시군구별 민심
  decisions: Decision[]; // 결재 대기 중인 안건
  seeds: Seed[]; // 숨은 씨앗
  chronicle: ChronicleEntry[]; // 연대기
  news: NewsItem[]; // 이번 턴 신문
  repression: number; // 통제 강도 (0~100)
  forced: number; // 시설 강행 이력 (쌓이면 다음 시설이 더 어려움)
  needs: Record<string, number>; // 시설 수요 (0~100, 100이 넘으면 대란)
  trade: TradeState; // 세계 무역
  sitedFacilities: string[]; // 이번 턴에 이미 배치를 시도한 시설 (한 턴에 같은 시설 한 번)
  stance: string; // 내 주 기조 (G-42)
  stance2: string | null; // 내 보조 기조 (없으면 null)
  origin: string; // 내 출신 (시작 화면)
  pendingNews: string[]; // 다음 턴 아침 신문에 실릴 이번 턴 결정 결과 (G-41: 결과는 다음 턴 아침 신문)
  hand: HandCard[]; // 올해의 과제 후보 의제 카드 (매년 1분기 3장, 고르면 사라짐)
  yearPlan?: YearPlan; // 올해의 과제 (정책 · 시설, core/yearplan.ts)
  playedAgendas?: string[]; // 지난 해들에 올해의 정책으로 고른 의제 (다시 후보에 안 나옴)
  rerollYear?: number; // '다른 후보 보기'를 쓴 해 (해마다 1회)
  unlocked?: Feature[]; // 단계적 공개로 열린 요소 (없으면 옛 세이브 = 다 열림, core/unlocks.ts)
  transit?: TransitEdit; // 내 판의 노선도 변경분 (놓은 역 · 이은 구간 · 새 노선, core/transit.ts)
  predictions?: Prediction[]; // 측근 예측 vs 실제 (최근 12개, core/predict.ts)
  catalogSeen?: Record<string, number>; // 사건 틀 → 마지막으로 뜬 턴 (쿨다운: 10턴 0 · 그 뒤 6턴 × 0.5)
  lastAxes?: number[]; // 직전 턴에 뜬 사건들의 축 (같은 축 연속 × 0.4)
  phraseCount?: Record<string, number>; // 기조 대응 문구 → 나온 횟수 (2번을 넘으면 변형 문장)
  career?: Career; // 출마 · 공천 · 선거 · 중도 실패 · 엔딩 (core/career.ts)
  causeAxes?: Record<string, number[]>; // 연대기 기록 → 딜레마 축 (시위 원인 묶음 판정, core/protests.ts)
  causeObjects?: Record<string, string>; // 연대기 기록 → 원인 대상 (예: 소각장 증설)
  protestSeen?: Record<string, number>; // 시위 원인 묶음 → 마지막으로 결재에 올린 턴 (8턴 쿨다운)
  shortcutSeen?: Record<string, number>; // 사업 ID → 공기 단축 제안을 받은 턴 (사업마다 한 번 · 1년에 한 번)
  extraNews?: NewsItem[]; // 다음 신문에 실을 기사 (먼 지역 시위 묶음 → 3면)
  mapHistory?: { label: string; poll: Record<string, number> }[]; // 해마다 찍은 여론 지도 (엔딩 4년 지도)
  track: HomeTrack; // 내 지역 기록 (V-46 지역 현황: 6턴 꺾은선 · 내 기여분)
  seed: number; // 이 판의 시드 (G-54: 같은 시드 + 같은 선택 = 같은 판)
  rngState: number; // 시드 난수의 지금 상태 (저장하면 이어서 같은 난수가 나옴)
  setup: SimSetup; // 시작 화면에서 고른 것 (세이브 슬롯 표시 · 다시 하기용)
  catalogDone?: string[]; // 대응을 고른 사건 틀 ID (이어지는 사건 E-43 · E-46 · E-50 조건, 옛 세이브에는 없음)
  lastShock?: number; // 마지막 전국 충격이 난 턴 (자주 나지 않게)
  nstate?: NationState; // 나라 상태 3개: 경기 · 안보 긴장 · 재난 위험 (숨은 변수, core/nation.ts)
  trust?: number; // 당 신임 0~100 (시작 50, 연말 결산으로 오르내림, G-57)
  missStreak?: number; // 연간 목표 연속 미달 횟수 (2 이상 = 공천 위험)
  yearStart?: YearStart; // 올해 1분기 시작 사진 (연말 비교용)
  yearReport?: YearReport | null; // 가장 최근 연말 성적표
  built?: { facility: string; unit: string; at?: [number, number]; turn: number }[]; // 완공된 시설 (지도에 아이콘으로 계속 남음, G-56 '몇 년 = 아이콘')
}

// 내 지역 기록: 턴마다 한 칸씩 (배열 끝 = 가장 최근)
export interface HomeTrack {
  poll: number[]; // 여론조사 평균
  truth: number[]; // 진짜 민심 평균 (조사 안 했어도 기록은 함, 화면에서는 조사한 경우만 보임)
  impact: number[]; // 사건 영향 평균
  mine: number[]; // 그 턴 내 결정이 내 지역 지지에 준 몫 (G-30: "내 덕 / 다른 원인" 분리)
  mineNow: number; // 이번 턴에 지금까지 쌓인 내 몫 (턴이 끝나면 mine에 옮김)
  unit: string; // 기록 중인 내 지역 (바뀌면 기록을 새로 시작)
  stats: RegionStats[]; // 지역 통계 (임시 시뮬레이션 값, V-46)
  spent: number[]; // 그 턴 내가 쓴 자금 (만 원, 재정 줄의 내 기여)
  fundsAtStart: number; // 이번 턴 시작 때 자금 (쓴 돈 계산용)
}

// 손패의 의제 카드 한 장
export interface HandCard {
  agenda: string; // 의제 ID (core/stances.ts)
  age: number; // 손에 들고 있던 턴 수 (오래될수록 효과 감소)
}

// 시작 화면에서 고르는 것 (지역 · 출신 · 기조)
export interface SimSetup {
  home: string; // 내 지역 시군구 코드
  origin: string; // 출신 ID
  stance: string; // 주 기조 ID
  stance2: string | null; // 보조 기조 ID (선택 안 함 = null)
  stars?: number; // 시작 난이도 별 1~5 (G-44, 옛 세이브에는 없음)
  merit?: number; // 공적 배율 (어려울수록 ↑, 없으면 1)
}

// engine이 core에 알려주는 공간 정보 (core는 지도를 모르므로 이 함수들로만 물어봄)
export interface SimContext {
  countryName: string; // 나라 이름
  capital: string; // 수도 시도 ID
  sidoIds: string[]; // 모든 시도 ID
  unitIds: string[]; // 모든 시군구 코드
  sidoOf(unit: string): string; // 시군구 → 소속 시도
  unitName(unit: string): string; // 시군구 → 이름 (예: 경기도 파주시)
  unitNeighbors(unit: string): string[]; // 시군구 → 맞닿은 시군구
  tagsOf(unit: string): string[]; // 시군구 → 지역 유형 태그
  stationsIn(unit: string): { metro: number; rail: number }; // 시군구 안 실제 역 수 (도시 · 광역철도 / 기차역, engine/transit.ts)
  subtypeOf(unit: string): string | null; // 농어촌 하위 유형 (섬 · 어촌 · 산촌 · 농촌, engine/tags.ts)
  dongsOf(unit: string): { id: string; name: string }[]; // 시군구 → 읍면동 (이슈 지점을 동 단위로, engine/hierarchy.ts)
  dongPop?(dong: string): number; // 읍면동 인구 (기사 {인원} 칸, engine/pop.ts — 없으면 임시값)
  localFacts?(unit: string): string[]; // 지역 현황 숫자 문장 (검토 카드 근거, G-60 — 예: "우리 구 인구 48.2만 명")
  busDensity(unit: string): number | null; // 버스정류장 밀도 (곳/km², 데이터가 없으면 null)
  neighborsOf(owned: string[]): string[]; // 영토(시도) → 붙어 있는 독립 시도
}
