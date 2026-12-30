// ─────────────────────────────────────────────
// core/sample.ts
// ※ 임시 데이터: 레이아웃 뼈대(2단계)를 채워 보기 위한 가짜 내용
//   사건 엔진(3단계) · 사업 규칙 · 목표 규칙이 생기면 이 파일은 지우고 실제 계산으로 바꾼다
//   인물은 모두 가상 인물
// ─────────────────────────────────────────────

// 진행 패널 데이터 타입
import type { Progress } from './progress';

// 처음 시작할 때의 임시 진행 데이터
export const SAMPLE_PROGRESS: Progress = {
  player: {
    name: '한도윤', // 가상 인물 이름
    title: '종로구 구의원 (임시)', // 지금 자리
    homeUnits: ['11110'], // 내 영역: 서울특별시 종로구 (선거구 데이터가 생기기 전 임시)
    organization: 32, // 조직력
    belief: 50, // 신념 (시작 화면의 출신으로 덮어씀)
    funds: 4800, // 정치 자금 (만 원)
  },
  goals: [
    { title: '구의장 되기', kind: '큰 목표', progress: 0.3, note: '다음 관문까지 약 6턴 (대략)' }, // 큰 목표 1개
    { title: '당원 모집', kind: '측근 제안', progress: 0.1, note: '최강민(조직통)의 제안' }, // 측근 제안
    { title: '주차장 조례 통과', kind: '측근 제안', progress: 0.5, note: '박서연(정책통)의 제안' }, // 측근 제안
    { title: '골목 상권 살리기', kind: '지역 요청', progress: 0, note: '종로 상인회 요청' }, // 지역 요청
  ],
  projects: [
    { id: 'PJ-S01', name: '공영주차장 신설', unit: '11110', progress: 0.6, turnsLeft: 3, risk: false }, // 종로구
    { id: 'PJ-S02', name: '역세권 청년주택', unit: '11140', progress: 0.25, turnsLeft: 8, risk: true }, // 중구 (반대 기류 있음)
    { id: 'PJ-S03', name: '산업단지 조성 (예산 지분)', unit: '41480', progress: 0.1, turnsLeft: 14, risk: false }, // 경기 파주시
  ],
  agendas: [
    { title: '구 예산안 심사', dueIn: 2, unit: '11110' }, // 종로구
    { title: '주차장 조례 개정안 표결', dueIn: 4, unit: '11110' }, // 종로구
  ],
  aides: [
    { name: '박서연', role: '정책통', loyalty: 72, level: 3, ability: 70, tip: '환경을 먼저 챙기면 젊은 층 지지가 오를 거예요.', unit: '11110' }, // 측근 1
    { name: '최강민', role: '조직통', loyalty: 45, level: 2, ability: 55, tip: '지금은 일자리예요. 산업 쪽으로 가시죠.', unit: '11140' }, // 측근 2 (의견이 엇갈림)
  ],
  complaints: [
    { text: '공사장 소음 민원 (종로구)', unit: '11110' }, // 민원 1
    { text: '버스 노선 축소 반대 (중구)', unit: '11140' }, // 민원 2
  ],
};
