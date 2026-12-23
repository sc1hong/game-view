// ─────────────────────────────────────────────
// core/catalog.ts
// 사건 틀 (G-41): docs/research/event-catalog.md 1장 구의원 단계 E-01 ~ E-12 (가상 사건)
//   E-13 ~ E-56 (국회의원 · 대통령 · 외신 · 예산 · 북한 · 지방소멸)은 core/catalog-more.ts
//   사건 하나 = 기사(제목 · 설명) + 대응 2~3개(구의원 수단) + 무대응. 기조 대응 1개는 issues.ts가 덧붙임
//   대응의 fx = "예상값"(화면에 숫자로 보여 줌, V-41). 실제 결과는 숨은 변수 때문에 조금 달라질 수 있음
// ※ 숫자는 임시. 가중치는 게임 진행 가지에서 설계 예정
// ─────────────────────────────────────────────

// 구의원의 대응 수단 (G-41 ④)
export type Means = '구의회 발언' | '조례 발의' | '현장 방문' | '구청에 요구' | '—'
  | '국회 발언' | '법안 발의' | '표결' | '협상' | '대통령 지시' | '예산 편성'; // 국회의원 · 대통령 단계 수단 (자리가 생기면 사용)

// 필요한 타입 가져오기
import type { ShockKind, ForeignKind } from './shocks';
import type { NewsSpec } from './newsfill'; // 기사 칸 재료 (P-32)
import { NATION_EVENTS } from './nation'; // 전국 · 국외 사건 E-123 ~ 131 (P-33)
import { EVENT_NEWS } from './event-news'; // 사건 기사 문장 116개 (P-35, docs/research/event-news.md에서 생성)
import { MORE_EVENTS } from './catalog-more';
import { LOCAL_EVENTS } from './catalog-local';

// 대응 효과 (예상값)
export interface Effect {
  support?: number; // 그 지역 지지 변화
  funds?: number; // 정치 자금 변화 (만 원, 비용은 음수)
  org?: number; // 조직력 변화
  press?: number; // 언론 평판 변화 (지금은 나라 지지율에 조금 반영)
  fuel?: number; // 숨은 불만 변화 (화면에는 "민원"으로 표시)
}

// 대응 하나
export interface Response {
  id: string; // 대응 ID
  means: Means; // 수단
  label: string; // 대응 이름
  fx: Effect; // 예상 효과
  fits?: string[]; // 이 대응과 맞는 기조 ID (고르면 신념 ↑)
  clashes?: string[]; // 이 대응과 어긋나는 기조 ID (고르면 신념 ↓)
  later?: { text: string; support: number; after: number }; // 늦게 오는 결과 (after턴 뒤, 숨은 씨앗)
}

// 사건 틀 하나
export interface EventTemplate {
  id: string; // E-01 등
  kind: '📰' | '🌐' | '⚠' | '📨' | '🏛' | '👤'; // 신문 · 외신 · 사건 · 민원 · AI 정부 안건 · 인물
  title: string; // 제목 ({place} = 동네 이름이 들어갈 자리)
  desc: string; // 설명
  tags: string[]; // 잘 어울리는 지역 유형 (없으면 어디든)
  responses: Response[]; // 대응 2~3개
  none: Effect; // 무대응 효과
  stage?: 1 | 2 | 3; // 자리: 1 구의원(기본) · 2 국회의원 · 3 대통령 — 지금은 1만 등장
  shock?: ShockKind; // 전국 충격 (외신 ① 층): 모든 지역이 동시에 맞음, 크기는 충격 가중치
  foreign?: ForeignKind; // 지역 외신 (외신 ② 층): 내 지역 해외 민감도가 1 이상일 때만 등장
  after?: string; // 이 사건 틀을 먼저 겪어야 나옴 (예: E-43 공모 결과는 E-42 뒤)
  only?: boolean; // 태그가 맞는 곳(내 지역 · 이웃)에서만 등장
  calendar?: boolean; // 정기 사건 (달력이 정한 때에만, 무작위로는 안 나옴) — 연말 필수 과제
  object?: string; // 기조 대응 문장 틀의 {대상} (예: 소각장 증설) — 없으면 META 표, 그래도 없으면 '이번 안건'
  axes?: number[]; // 딜레마 축 번호 (design-v0.2 4-1) — 기조 축과 겹치면 '정면' 대응 (효과 1.0 · 신념 +2), 아니면 '우회' (0.6 · +1)
  subtype?: '농촌' | '어촌' | '섬' | '산촌'; // 농어촌 하위 유형 (맞으면 무게 × 1.5, 다르면 안 나옴)
  when?: When; // 상황 조건 (맞을 때만 등장)
  variants?: Record<string, string>; // 태그별 변형 제목 (내 지역 태그 중 먼저 맞는 것)
  national?: string; // 전국 · 국외 사건 이름 (예: 지진 — core/nation.ts의 나라 상태 주사위만 띄움, 배지 '전국 · 지진')
  news?: NewsSpec; // 기사 칸 재료 (P-32: {금액} 범위 · {시설} 종류 · {인물} 소속 · 인용) — 제목 · 설명의 {동} {시설} {금액} {인원} {인물} {이웃구} 칸을 채움
}

// 상황 조건 (event-variety.md 3장 'when' 어휘)
export interface When {
  supportBelow?: number; // 내 지지율이 이보다 낮을 때
  supportAbove?: number; // 내 지지율이 이보다 높을 때
  fundsBelow?: number; // 정치 자금이 이보다 적을 때 (만 원)
  project?: boolean; // 진행 중인 내 사업이 있을 때
  lowBudget?: boolean; // 지역 재정이 낮거나 전국 충격 직후
  season?: 'spring' | 'summer' | 'winter'; // 계절 (봄 = 1 · 2분기, 여름 = 3분기, 겨울 = 4 · 1분기)
  quarter?: number; // 특정 분기
  aideAmbition?: boolean; // 충성 낮은 측근이 있을 때 (숨김)
}

// 구의원 단계 사건 12개
const BASE: EventTemplate[] = [
  { id: 'E-01', kind: '📨', tags: ['수도권 과밀', '원도심'], title: '{동} 소각장 하루 300톤 증설 검토… "또 우리냐"', desc: '{구}가 기존 소각장이 있는 {동}을 증설 1순위 후보로 올렸다. 증설비 {금액} 중 일부는 시가 낸다. 주민 {인원}이 서명지를 들고 구의원 사무실을 찾았다.', news: { money: [300, 1500], speaker: '입주자대표회장', quote: "{인물}는 '20년을 참았는데 또 우리 동네냐'고 말했다." },
    responses: [
      { id: 'a', means: '현장 방문', label: '주민 편에 서서 반대', fx: { support: 5, fuel: -5 }, fits: ['green', 'welfare'], clashes: ['growth'], later: { text: '소각장 후보지가 옆 동으로 옮겨 가 그 동 주민들이 반발한다.', support: -3, after: 3 } },
      { id: 'b', means: '구청에 요구', label: '주민 편의시설 조건 협상', fx: { support: 1, funds: -300 }, fits: ['balance', 'dereg'] },
      { id: 'c', means: '조례 발의', label: '후보지 공모제 조례', fx: { support: 2, org: -2 }, fits: ['balance'] },
    ], none: { support: -3, fuel: 8 } },
  { id: 'E-02', kind: '⚠', tags: ['원도심'], title: '{place} 재개발 구역 세입자 · 상인 농성', desc: '이주 보상이 부족하다며 세입자와 상인들이 공사장 앞에서 농성 중이다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '조합 편: 사업 속도 우선', fx: { support: -2, funds: 400 }, fits: ['growth', 'dereg'], clashes: ['welfare', 'labor'], later: { text: '재개발 뒤 집값이 올라 원주민이 떠나고 골목이 비었다.', support: -4, after: 5 } },
      { id: 'b', means: '조례 발의', label: '세입자 대책 조례 발의', fx: { support: 4, org: -2 }, fits: ['welfare', 'labor'], clashes: ['dereg'] },
      { id: 'c', means: '현장 방문', label: '중재 협의체 제안', fx: { support: 2, funds: -200 }, fits: ['balance'] },
    ], none: { support: -2, fuel: 10 } },
  { id: 'E-03', kind: '📨', tags: ['신도시', '수도권 과밀'], title: '{동} 특수학교 설명회, 찬반 고성 오가', desc: '특수학교 부지로 {동} 옛 초등학교 터가 거론되자 주민 설명회가 고성 속에 끝났다. 장애인 부모회는 "왕복 3시간 통학을 끝내 달라"고, 일부 주민은 집값을 이유로 반대한다.', news: { money: [150, 300], speaker: '장애인 부모회 대표', quote: "{인물}는 '우리 아이도 동네 학교에 다니고 싶다'고 말했다." },
    responses: [
      { id: 'a', means: '구의회 발언', label: '설립 찬성 공개 표명', fx: { support: -4, press: 4 }, fits: ['welfare'] },
      { id: 'b', means: '구청에 요구', label: '주민 편의시설 함께 짓기', fx: { support: 1, funds: -400 }, fits: ['balance', 'growth'] },
      { id: 'c', means: '구청에 요구', label: '부지 재검토 요청', fx: { support: 3, press: -3 }, clashes: ['welfare'], later: { text: '"반대하면 바뀐다"는 학습 효과로 다음 시설에도 반대 집회가 열렸다.', support: -2, after: 4 } },
    ], none: { support: -1, fuel: 6 } },
  { id: 'E-04', kind: '📨', tags: ['원도심', '신도시'], title: '{place} 어린이보호구역 단속 카메라 vs 상인 주차 민원', desc: '학부모는 카메라 설치를, 상인들은 주차 단속 완화를 요구한다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '단속 카메라 설치', fx: { support: 1, funds: -200 }, fits: ['security', 'welfare'], clashes: ['dereg'] },
      { id: 'b', means: '조례 발의', label: '시간제 단속 절충안', fx: { support: 2, org: -1 }, fits: ['balance'] },
      { id: 'c', means: '구의회 발언', label: '설치 보류', fx: { support: 2 }, fits: ['dereg'], later: { text: '보류했던 보호구역에서 아이가 다칠 뻔한 사고가 나 책임론이 일었다.', support: -6, after: 4 } },
    ], none: { support: -1, fuel: 4 } },
  { id: 'E-05', kind: '📰', tags: ['원도심', '신도시'], title: '{place}에 대형 할인점 입점 계획 — 전통시장 반발', desc: '지역 신문 1면. 일자리와 편의를 말하는 쪽과 시장 상인회가 맞선다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '입점 찬성 (일자리 · 편의)', fx: { support: 1, funds: 300 }, fits: ['growth', 'dereg'], clashes: ['labor'], later: { text: '전통시장 공실이 늘었다는 기사가 났다.', support: -3, after: 4 } },
      { id: 'b', means: '조례 발의', label: '영업 제한 조건 조례', fx: { support: 2 }, fits: ['labor', 'welfare'], clashes: ['dereg'] },
      { id: 'c', means: '구청에 요구', label: '시장 현대화 예산 요구', fx: { support: 3, funds: -300 }, fits: ['balance'] },
    ], none: { support: -1, fuel: 5 } },
  { id: 'E-06', kind: '📨', tags: ['수도권 과밀', '신도시'], title: '{place} 구유지 공원에 아파트를 짓자는 민간 제안', desc: '주택이 모자란다는 쪽과 마지막 녹지를 지키자는 쪽이 갈렸다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '찬성 (주택 공급)', fx: { support: 2, funds: 300 }, fits: ['growth', 'dereg'], clashes: ['green'], later: { text: '새 아파트 단지에 학교가 모자라 학부모 민원이 쏟아졌다.', support: -4, after: 5 } },
      { id: 'b', means: '조례 발의', label: '일부 개발 + 공원 유지', fx: { support: 1, org: -1 }, fits: ['balance'] },
      { id: 'c', means: '현장 방문', label: '반대 (녹지 보존)', fx: { support: 1, press: 2 }, fits: ['green'], clashes: ['growth'] },
    ], none: { support: -1, fuel: 4 } },
  { id: 'E-07', kind: '🏛', tags: [], title: '구청 안건: 대형 축제 예산 vs 노인 돌봄 예산', desc: '구 예산 심사. 같은 돈을 축제에 쓸지 돌봄에 쓸지 정해야 한다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '축제 (상권 · 홍보)', fx: { support: 3 }, fits: ['growth'], later: { text: '축제가 끝나자 "예산 낭비" 기사가 났다.', support: -3, after: 2 } },
      { id: 'b', means: '구의회 발언', label: '돌봄', fx: { support: 2, org: 1 }, fits: ['welfare'] },
      { id: 'c', means: '구의회 발언', label: '반반 나누기', fx: { support: 1 }, fits: ['balance'] },
    ], none: { support: 0 } },
  { id: 'E-08', kind: '📨', tags: ['반도체', '자동차', '조선', '농어촌 소멸위험'], title: '{place} 외국인 노동자 기숙사 건립에 주민 불안', desc: '공장은 인력이 급하고, 인근 주민은 낯선 이웃이 불안하다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '건립 지원', fx: { support: -2, funds: 200 }, fits: ['growth', 'labor'] },
      { id: 'b', means: '현장 방문', label: '지역 교류 프로그램 조건', fx: { support: 1, funds: -200 }, fits: ['welfare', 'exchange'] },
      { id: 'c', means: '구의회 발언', label: '이전 요구', fx: { support: 3, press: -2 }, clashes: ['labor', 'growth'], later: { text: '인력난에 공장 한 곳이 다른 지역으로 옮겨 갔다.', support: -3, after: 4 } },
    ], none: { support: -1, fuel: 5 } },
  { id: 'E-09', kind: '📨', tags: ['농어촌 소멸위험'], title: '{place} 작은 학교 통폐합 계획', desc: '학생이 줄어든 학교를 합치자는 교육청 계획에 마을이 술렁인다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '통폐합 수용 (교육의 질)', fx: { support: -3 }, fits: ['dereg'], clashes: ['balance'], later: { text: '학교가 사라진 마을에서 젊은 가족이 떠났다.', support: -3, after: 5 } },
      { id: 'b', means: '현장 방문', label: '존치 운동', fx: { support: 4, funds: -200 }, fits: ['balance', 'welfare'] },
      { id: 'c', means: '조례 발의', label: '마을 공동체 학교 전환', fx: { support: 2, org: -2 }, fits: ['balance'] },
    ], none: { support: -2, fuel: 6 } },
  { id: 'E-10', kind: '📨', tags: ['신도시', '원도심'], title: '버스 노선 개편으로 {place} 배차 감소', desc: '효율을 위한 노선 개편으로 몇몇 동의 버스가 줄었다. 노인들이 특히 불편하다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '개편 수용', fx: { support: -2 }, fits: ['dereg'] },
      { id: 'b', means: '구청에 요구', label: '마을버스 예산 요구', fx: { support: 3, funds: -300 }, fits: ['balance', 'welfare'] },
      { id: 'c', means: '현장 방문', label: '노선 복원 요구', fx: { support: 2, org: -1 }, fits: ['welfare'] },
    ], none: { support: -2, fuel: 6 } },
  { id: 'E-11', kind: '👤', tags: [], title: '측근: "이 민원은 우리 지지층 동네니 먼저 처리하시죠"', desc: '조직통 측근이 민원 순서를 바꾸자고 한다. 편파라는 소문이 날 수도 있다.',
    responses: [
      { id: 'a', means: '—', label: '따른다', fx: { support: 2, org: 3 }, later: { text: '"구의원이 지지층 민원만 챙긴다"는 소문이 돌았다.', support: -3, after: 3 } },
      { id: 'b', means: '—', label: '순서대로 처리', fx: { support: 1, org: -1 } },
      { id: 'c', means: '—', label: '측근을 다그친다', fx: { org: -4, press: 1 } },
    ], none: { support: 0 } },
  { id: 'E-12', kind: '📰', tags: [], title: '지역 신문: 동료 구의원 해외 연수가 "사실상 관광"', desc: '다른 의원들의 연수 의혹이 터졌다. 의회 전체가 눈치를 본다.',
    responses: [
      { id: 'a', means: '조례 발의', label: '연수 제도 폐지 제안', fx: { support: 3, org: -4, press: 3 } },
      { id: 'b', means: '—', label: '침묵', fx: { press: -1 } },
      { id: 'c', means: '구의회 발언', label: '동료 감싸기', fx: { org: 4, press: -3 }, later: { text: '감싸 줬던 연수에 내 이름도 거론됐다.', support: -4, after: 4 } },
    ], none: { press: -1 } },
];

// 전체 사건 틀 (E-01 ~ E-56)
// 기존 사건의 {대상} · 축 (event-variety.md 2장 표 · event-catalog.md 1 ~ 5장 축 칸)
const META: Record<string, [string, number[]]> = {
  'E-01': ['소각장 증설', [1, 5]], 'E-02': ['재개발 농성', [4, 10]], 'E-03': ['특수학교 설립', [10, 1]], 'E-04': ['스쿨존 단속', [10, 11]],
  'E-05': ['대형마트 입점', [8, 6]], 'E-06': ['공원 부지 아파트', [3, 4]], 'E-07': ['축제 · 돌봄 예산', [9, 11]], 'E-08': ['외국인 노동자 기숙사', [10, 6]],
  'E-09': ['작은 학교 통폐합', [5, 2]], 'E-10': ['버스 노선 개편', [5, 9]], 'E-11': ['민원 순서', [12, 5]], 'E-12': ['의원 연수', [12]],
  'E-25': ['보복 관세', [8, 7]], 'E-26': ['북한 도발', [7]], 'E-31': ['원자재 수출 통제', [8, 11]], 'E-32': ['운하 물류 차질', [8]],
  'E-33': ['외국인 자금 이탈', [8, 11]], 'E-34': ['에너지 산지 정세', [12]], 'E-35': ['보호무역 관세', [8]], 'E-36': ['북한 이상 징후', [7, 12]],
  'E-37': ['관광객 급증', [8, 4]], 'E-38': ['이웃 나라 재난 지원', [7]], 'E-39': ['유가 급등', [11, 8]], 'E-40': ['금리 급등', [11, 9]],
  'E-41': ['감염병 유입', [12, 5]], 'E-42': ['국비 공모', [2, 11]], 'E-43': ['공모 결과', [11, 5]], 'E-45': ['대기업 유치', [3, 1, 2]],
  'E-46': ['공장 철수', [6, 11]], 'E-48': ['접경 군사 충돌', [7, 12]], 'E-51': ['탈북민 정착', [7, 10]], 'E-52': ['분만 병원 폐업', [5, 9]],
  'E-53': ["'소멸' 보도", [2, 12]], 'E-54': ['소멸대응기금', [2, 11]], 'E-55': ['귀농인 갈등', [10, 4]], 'E-56': ['빈집 정비', [5, 3]],
  'C-01': ['내년 예산안', [5, 11]], 'E-13': ['연금 개혁안', [9, 11]], 'E-15': ['조선소 파업', [6, 10]], 'E-17': ['석탄발전 폐쇄', [6, 3]],
};

// 전체 사건 틀 (E-01 ~ E-122 + 정기 C-01) — 기존 사건에는 META의 대상 · 축을 붙임
export const CATALOG: EventTemplate[] = [...BASE, ...MORE_EVENTS, ...LOCAL_EVENTS, ...NATION_EVENTS]
  .map((t) => (META[t.id] && !t.object ? { ...t, object: META[t.id][0], axes: META[t.id][1] } : t))
  .map((t) => (EVENT_NEWS[t.id] ? { ...t, ...EVENT_NEWS[t.id], variants: undefined } : t)); // 기사 문장 덮어쓰기 (P-35: 제목 · 설명 · 기사 칸, 옛 태그별 변형 제목은 새 제목으로 대신)
