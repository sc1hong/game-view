// ─────────────────────────────────────────────
// core/stances.ts
// 정책 기조 (G-42) · 출신 (시작 화면) · 기조 의제 (G-41 ⑦: 내가 먼저 꺼내는 의제, 턴당 1개)
//   기조 = "나는 어떤 정치인인가". 사건마다 내 기조 색깔의 대응 1개가 추가되고,
//   기조와 맞는 선택은 신념 ↑, 어긋난 선택은 신념 ↓ (철새 낙인)
// ※ 기조 이름 · 의제 · 숫자는 임시 (정치 이슈 가지와 조율 중). 실존 정당 · 이념 라벨은 쓰지 않음
// ─────────────────────────────────────────────

// 정책 기조 하나
export interface Stance {
  id: string; // 기조 ID
  name: string; // 이름
  desc: string; // 한 줄 설명
  respond: string; // 사건마다 추가되는 기조 대응의 이름 (예: "기업 투자 연계안")
  likes: string[]; // 좋아하는 지역 유형 태그 (출마 지역 궁합)
  agendas: Agenda[]; // 내가 먼저 꺼낼 수 있는 의제 (턴당 1개)
}

// 기조 의제 하나 (손패의 의제 카드)
export interface Agenda {
  id: string; // 의제 ID
  name: string; // 이름
  desc: string; // 설명
  icon: string; // 카드 그림 자리
  policy: string; // 나라 지표에 줄 효과 (core/policies.ts의 정책 ID)
  profile: string; // 지역별 효과 표 (core/policies.ts TAG_EFFECTS의 키)
  cost: number; // 정치 자금 비용 (만 원)
}

// 출신 하나 (시작 화면)
export interface Origin {
  id: string; // 출신 ID
  name: string; // 이름
  desc: string; // 설명
  organization: number; // 시작 조직력
  funds: number; // 시작 자금 (만 원)
  belief: number; // 시작 신념
}

// 정책 기조 5쌍 10개 (sjlee 확정 2026-12-22): 산업개발 ↔ 환경보전 / 안보 강경 ↔ 남북 교류 / 규제 완화 ↔ 노동 / 복지 ↔ 재정 건전 / 지역균형 ↔ 거점 성장
// 쌍이 있어야 어느 기조도 "늘 옳은 편"이 되지 않음 (R-01). 자세한 내용: docs/research/policy-stances.md
export const STANCE_PAIRS: [string, string][] = [['growth', 'green'], ['security', 'exchange'], ['dereg', 'labor'], ['welfare', 'fiscal'], ['balance', 'hub']];

export const STANCES: Stance[] = [
  { id: 'growth', name: '산업개발', desc: '일자리와 성장이 먼저다', respond: '기업 투자 연계안 제시', likes: ['반도체', '자동차', '조선', '석유화학', '철강', '신도시'],
    agendas: [
      { id: 'ag-zone', name: '기업 유치 특구 건의', desc: '구에 기업 유치 특구를 만들자고 건의한다', icon: '🏭', policy: 'industry', profile: 'industry', cost: 300 },
      { id: 'ag-road', name: '공단 진입로 확장 요구', desc: '물류 길을 넓혀 공장을 부른다', icon: '🛣', policy: 'industry', profile: 'industry', cost: 200 },
    ] },
  { id: 'green', name: '환경보전', desc: '숲과 강은 다음 세대 것이다', respond: '환경 영향 조사 요구', likes: ['관광', '신도시'],
    agendas: [
      { id: 'ag-park', name: '도시숲 조례 발의', desc: '빈 땅을 숲으로 묶는 조례를 낸다', icon: '🌳', policy: 'green', profile: 'green', cost: 150 },
      { id: 'ag-air', name: '미세먼지 대책 촉구', desc: '배출 시설 점검을 구청에 요구한다', icon: '🌫', policy: 'green', profile: 'green', cost: 100 },
    ] },
  { id: 'security', name: '안보 강경', desc: '안전과 질서가 기본이다', respond: '안전 · 질서 대책 요구', likes: ['접경', '군사기지'],
    agendas: [
      { id: 'ag-cctv', name: '골목 CCTV 확대', desc: '방범 카메라를 늘리자고 요구한다', icon: '📹', policy: 'security', profile: 'security', cost: 200 },
      { id: 'ag-civil', name: '민방위 훈련 강화', desc: '대피 시설 점검과 훈련을 늘린다', icon: '🚨', policy: 'security', profile: 'security', cost: 100 },
    ] },
  { id: 'exchange', name: '남북 교류', desc: '긴장보다 교류가 길이다', respond: '교류 · 대화 창구 제안', likes: ['접경', '항만'],
    agendas: [
      { id: 'ag-peace', name: '접경 평화축제 제안', desc: '접경 지역 교류 축제를 제안한다', icon: '🕊', policy: 'diplomacy', profile: 'diplomacy', cost: 200 },
      { id: 'ag-sister', name: '교류 협력 조례 발의', desc: '지자체 교류 협력의 근거를 만든다', icon: '🤝', policy: 'diplomacy', profile: 'diplomacy', cost: 100 },
    ] },
  { id: 'balance', name: '지역균형', desc: '수도권만 나라가 아니다', respond: '지역 균형 예산 요구', likes: ['농어촌 소멸위험', '혁신도시', '원도심'],
    agendas: [
      { id: 'ag-move', name: '공공기관 이전 촉구', desc: '공공기관을 지방으로 옮기자고 한다', icon: '🏛', policy: 'welfare', profile: 'balance', cost: 200 },
      { id: 'ag-bus', name: '마을버스 예산 증액', desc: '외곽 동네 교통을 살린다', icon: '🚌', policy: 'welfare', profile: 'balance', cost: 150 },
    ] },
  { id: 'welfare', name: '복지', desc: '아무도 뒤처지지 않게', respond: '취약층 지원 대책 제시', likes: ['원도심', '농어촌 소멸위험'],
    agendas: [
      { id: 'ag-care', name: '돌봄 센터 확충', desc: '아이 · 노인 돌봄 시설을 늘린다', icon: '🤲', policy: 'welfare', profile: 'welfare', cost: 300 },
      { id: 'ag-meal', name: '경로당 급식 지원', desc: '경로당 점심 예산을 요구한다', icon: '🍚', policy: 'welfare', profile: 'welfare', cost: 150 },
    ] },
  { id: 'labor', name: '노동', desc: '일하는 사람이 대접받아야', respond: '노사 · 상인 협의체 구성', likes: ['자동차', '조선', '철강', '원도심'],
    agendas: [
      { id: 'ag-wage', name: '생활임금 조례 발의', desc: '구청 노동자 생활임금을 정한다', icon: '💼', policy: 'welfare', profile: 'labor', cost: 150 },
      { id: 'ag-rest', name: '이동노동자 쉼터 설치', desc: '배달 · 대리기사 쉼터를 만든다', icon: '🛵', policy: 'welfare', profile: 'labor', cost: 200 },
    ] },
  { id: 'dereg', name: '규제 완화', desc: '규제를 풀면 길이 열린다', respond: '규제 풀어 민간 해법 유도', likes: ['신도시', '수도권 과밀', '반도체'],
    agendas: [
      { id: 'ag-permit', name: '인허가 기간 단축', desc: '건축 · 영업 인허가를 빠르게 한다', icon: '📋', policy: 'industry', profile: 'dereg', cost: 100 },
      { id: 'ag-store', name: '영업시간 규제 완화', desc: '상점 영업시간 제한을 푼다', icon: '🏪', policy: 'industry', profile: 'dereg', cost: 100 },
    ] },
  { id: 'fiscal', name: '재정 건전', desc: '빚은 다음 세대가 갚는다', respond: '예산 절감 · 공동 처리안 제시', likes: ['수도권 과밀', '광역시 중심'],
    agendas: [
      { id: 'ag-audit', name: '구 예산 구조 점검', desc: '새는 예산을 찾아 줄이자고 한다', icon: '🧾', policy: 'green', profile: 'fiscal', cost: 0 },
      { id: 'ag-debt', name: '구 부채 관리 조례', desc: '빚을 늘리지 못하게 묶는다', icon: '📉', policy: 'green', profile: 'fiscal', cost: 100 },
    ] },
  { id: 'hub', name: '거점 성장', desc: '한 곳을 확실히 키워야 산다', respond: '거점 한 곳 집중 투자안', likes: ['수도권 과밀', '광역시 중심', '반도체'],
    agendas: [
      { id: 'ag-metro', name: '광역 교통망 연결 촉구', desc: '거점 도시와 빠르게 잇는 길을 요구한다', icon: '🚄', policy: 'industry', profile: 'hub', cost: 200 },
      { id: 'ag-merge', name: '광역 통합 논의 제안', desc: '이웃 시군과 묶어 키우자고 한다', icon: '🧩', policy: 'industry', profile: 'hub', cost: 100 },
    ] },
];

// 짝 기조 찾기 (예: growth → green) — 반대 기조 대응을 고르면 신념이 떨어짐
export const rivalOf = (id: string) => STANCE_PAIRS.flatMap(([a, b]) => (a === id ? [b] : b === id ? [a] : []))[0] ?? null;

// 출신 4개 (시작 화면)
export const ORIGINS: Origin[] = [
  { id: 'council', name: '구의원', desc: '이미 한 번 당선된 동네 정치인. 조직이 조금 있다', organization: 35, funds: 4000, belief: 50 },
  { id: 'aide', name: '보좌관', desc: '국회의원 밑에서 일을 배웠다. 인맥이 넓고 자금은 적다', organization: 45, funds: 2500, belief: 45 },
  { id: 'recruit', name: '영입 인재', desc: '전문가로 영입됐다. 자금은 있지만 조직이 없다', organization: 15, funds: 7000, belief: 50 },
  { id: 'activist', name: '시민운동가', desc: '현장에서 싸워 왔다. 신념이 강하고 돈이 없다', organization: 30, funds: 1500, belief: 70 },
];

// ID로 찾기
export const findStance = (id: string) => STANCES.find((s) => s.id === id);
import { fillJosa } from './josa'; // 받침에 맞는 조사 (평가 round 2)

// 기조 대응 문장 틀 (평가 round 1 · C4, event-variety.md 2장): 기조 10 × 사건 종류 5 = 50문장, {대상} = 사건의 대상 명사
//   같은 기조라도 안건마다 다른 문구가 됨. 👤 인물 사건에는 기조 대응이 없음
export type RespondKind = '📨' | '⚠' | '🏛' | '📰' | '🌐';
export const RESPOND_BY: Record<string, Record<RespondKind, string>> = {
  growth: { '📨': '{대상}, 민간 투자로 풀자', '⚠': '{대상}: 안전 투자 후 빠른 정상화', '🏛': '{대상}: 일자리 효과 큰 쪽으로', '📰': '{대상}을 기업 유치 기회로', '🌐': '{대상}: 수출 기업 긴급 지원' },
  green: { '📨': '{대상}: 환경 영향부터 조사', '⚠': '{대상}: 오염 · 안전 기준 강화', '🏛': '{대상}에 녹지 · 생태 조건 달기', '📰': '{대상}, 환경 비용 공개 요구', '🌐': '{대상}을 친환경 전환 계기로' },
  security: { '📨': '{대상}: 안전 · 질서 대책 먼저', '⚠': '{대상}: 비상 대응 체계 정비', '🏛': '{대상}: 안전 · 치안 영향 검토', '📰': '{대상}, 위험 요인 전면 점검', '🌐': '{대상}: 위기 대비 태세 강화' },
  exchange: { '📨': '{대상}: 당사자 대화 테이블', '⚠': '{대상}: 이웃 지역과 공동 대응', '🏛': '{대상}을 협력 사업으로 묶기', '📰': '{대상}, 열린 설명회로 풀기', '🌐': '{대상}: 대화 창구 먼저 열기' },
  balance: { '📨': '{대상}: 소외 지역 몫 먼저', '⚠': '{대상}: 외곽 · 취약 지역 우선 복구', '🏛': '{대상}에 지역 균형 기준 넣기', '📰': '{대상}, 지방 차별 문제 제기', '🌐': '{대상}: 피해 큰 지방 집중 지원' },
  welfare: { '📨': '{대상}: 취약층 피해부터 막기', '⚠': '{대상}: 피해 가구 생계 · 치료 지원', '🏛': '{대상}: 돌봄 · 지원 예산 확보', '📰': '{대상}, 약자 관점 대책 요구', '🌐': '{대상}: 서민 물가 · 생계 지원' },
  labor: { '📨': '{대상}: 노동자 · 상인 협의체', '⚠': '{대상}: 현장 노동자 안전 대책', '🏛': '{대상}에 고용 영향 평가 넣기', '📰': '{대상}, 일자리 지키기 요구', '🌐': '{대상}: 고용 유지 지원' },
  dereg: { '📨': '{대상}: 규제 풀어 민간이 해결', '⚠': '{대상}: 절차 줄여 신속 복구', '🏛': '{대상}: 인허가 기간 단축', '📰': '{대상}, 낡은 규제 정비 제안', '🌐': '{대상}: 기업 부담 규제 한시 유예' },
  fiscal: { '📨': '{대상}: 기존 예산 안에서 해결', '⚠': '{대상}: 필요한 만큼만 · 사후 정산', '🏛': '{대상}: 비용 대비 효과 검증', '📰': '{대상}, 예산 낭비 점검', '🌐': '{대상}: 재정 아끼며 단계 대응' },
  hub: { '📨': '{대상}: 거점에 모아 효율적으로', '⚠': '{대상}: 핵심 시설부터 복구', '🏛': '{대상}: 거점 집중 투자안', '📰': '{대상}, 광역 연계로 풀기', '🌐': '{대상}: 거점 산업 경쟁력 강화' },
};
// 기조의 딜레마 축 (policy-stances.md 2장) — 사건 축과 겹치면 '정면' 대응
export const STANCE_AXES: Record<string, number[]> = { growth: [3, 6], green: [3], security: [7], exchange: [7], dereg: [8, 5], labor: [6, 10], welfare: [5, 9], fiscal: [11, 5], balance: [2], hub: [2, 5] };
// 문장 틀 → 실제 문구 (variant = 같은 문구가 임기 중 2번을 넘었을 때 쓰는 변형: 앞뒤를 바꿔 "핵심 (대상)")
export function respondText(stanceId: string, kind: RespondKind, object: string, variant = false): string {
  const tpl = RESPOND_BY[stanceId]?.[kind] ?? '{대상}: 기조대로 대응'; // 문장 틀
  if (!variant) return fillJosa(tpl, '대상', object); // 기본 문구 (받침에 맞는 조사)
  const core = tpl.replace(/^\{대상\}(을|를|에|:|,)?\s*/, ''); // 대상 뒤 핵심
  return `${core} (${object})`; // 변형 문구
}
export const findOrigin = (id: string) => ORIGINS.find((o) => o.id === id);
export const findAgenda = (id: string) => STANCES.flatMap((s) => s.agendas).find((a) => a.id === id);
