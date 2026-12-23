// ─────────────────────────────────────────────
// core/nation.ts
// 전국 · 국외 사건 E-123 ~ 131 + 나라 상태 3개 (P-33 · event-catalog.md 4-7, 평가 round 3 우선순위 ↑)
//   나라 상태(숨은 변수): 경기(전국 충격 뒤 ↓ · 천천히 회복) · 안보 긴장(교전 · 북한 사건 뒤 ↑ · 시간이 지나면 ↓) · 재난 위험(계절: 봄 산불 · 여름 호우 · 겨울 한파 · 가축 전염병)
//   → 사건 확률을 정해 뜬금없지 않게 이어짐. 빈도: 임기(16턴)당 3 ~ 4건, 같은 묶음 연속 금지, 최소 3턴 간격
//   구의원은 '우리 구에 떨어진 모습'만 결재 (지역 태그별 제목 = variants), 신문 2면 '나라 상황' 띠에 세 상태를 한 줄로
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim } from './sim-types';
import type { EventTemplate, Response } from './catalog';
import { quarterOf } from './calendar';

// 대응 한 줄 만들기 (r = 짧게 쓰는 도구)
const r = (id: string, means: Response['means'], label: string, fx: Response['fx'], fits: string[] = [], clashes: string[] = []): Response => ({ id, means, label, fx, fits, clashes });

// 전국 · 국외 사건 9개 (무작위 사건 주사위에는 안 들어감 — nationRoll이 띄움)
export const NATION_EVENTS: EventTemplate[] = [
  { id: 'E-123', kind: '⚠', national: '지진', tags: [], object: '내진 점검', axes: [5, 11], title: '동남권 규모 5.4 지진… {구} 대피소 점검 요구', desc: '새벽 동남권에서 규모 5.4 지진이 나 건물 균열 신고가 잇따랐다. {구}에서도 "대피소가 어딘지 모른다"는 문의가 하루 {인원} 넘게 들어왔고, 구청은 노후 건물 점검 예산이 없다고 한다.',
    variants: { 원전: '규모 5.4 지진… {구} 원전 안전 점검 결과 공개 요구', 원도심: '규모 5.4 지진… {동} 노후 건물 균열 신고 잇따라' }, news: { money: [5, 40], speaker: '{동} 주민', quote: "{인물}는 '흔들릴 때 어디로 가야 할지 아무도 몰랐다'고 말했다." },
    responses: [r('a', '구청에 요구', '내진 점검 예산 요구', { support: 2, funds: -200 }, ['security', 'welfare']), r('b', '현장 방문', '대피소 · 비상 연락망 정비', { support: 2, org: -1 }, ['security'])], none: { support: -2, fuel: 5 } },
  { id: 'E-124', kind: '⚠', national: '산불', tags: [], object: '산불 대응', axes: [5, 3], title: '동해안 산불 3천 ha… {구} 소방 인력 · 성금 지원 논의', desc: '강풍을 탄 동해안 산불이 사흘째 번져 숲 3천 ha와 마을 40여 가구가 탔다. {구}에서는 소방 인력 파견과 구민 성금 {금액} 모금이 거론되지만, 우리 구 산불 대비도 허술하다는 지적이 나온다.',
    variants: { 산촌: '{동} 뒷산까지 번진 산불… 주민 대피 · 복구비 {액}', 관광: '산불에 {구} 관광객 발길 뚝… 숙박 예약 취소 잇따라' }, news: { money: [1, 10], speaker: '{동} 의용소방대장', quote: "{인물}는 '우리 동네 산도 마른 장작이나 같다'고 말했다." },
    responses: [r('a', '현장 방문', '피해 지역 지원 · 성금', { support: 2, press: 1, funds: -100 }, ['welfare', 'balance']), r('b', '구청에 요구', '우리 구 산불 대비 점검', { support: 1, org: 1 }, ['security', 'green'])], none: { support: -1, press: -1 } },
  { id: 'E-125', kind: '⚠', national: '가축 전염병', tags: [], object: '가축 전염병', axes: [9, 11], title: '가축 전염병 확산… {구} 계란 · 돼지고기 값 30% 올라', desc: '전국으로 번진 가축 전염병에 이동 제한과 살처분이 이어지며 계란 · 돼지고기 값이 한 달 새 30% 올랐다. {구} 시장 상인들은 손님이 줄었다고, 주민들은 장바구니가 무겁다고 호소한다.',
    variants: { '농어촌 소멸위험': '{동} 농가까지 번진 가축 전염병… 방역 초소 · 보상 요구' }, news: { speaker: '{동} 시장 상인회장', quote: "{인물}는 '계란 한 판 값에 손님이 돌아선다'고 말했다." },
    responses: [r('a', '구청에 요구', '방역 인력 · 농가 보상 요구', { support: 2, funds: -150 }, ['welfare', 'balance']), r('b', '조례 발의', '지역 직거래 장터 · 물가 대책', { support: 2, org: -1 }, ['labor', 'welfare'])], none: { support: -2, fuel: 4 } },
  { id: 'E-126', kind: '⚠', national: '통신 장애', tags: [], object: '결제 마비 피해', axes: [11, 5], title: '데이터센터 화재로 간편결제 10시간 마비… {구} 상인 피해', desc: '한 데이터센터 화재로 메신저와 간편결제가 10시간 멈췄다. {구} 소상공인들은 하루 매출을 날렸다며 피해 접수를 요구하고, 노인회는 "현금 창구를 없애면 안 된다"고 말한다.',
    variants: { 원도심: '결제 10시간 마비… {동} 시장 상인 "하루 장사 날렸다"' }, news: { speaker: '{동} 상인회장', quote: "{인물}는 '카드도 앱도 안 되니 손님이 그냥 돌아갔다'고 말했다." },
    responses: [r('a', '구청에 요구', '소상공인 피해 접수 창구', { support: 2, funds: -100 }, ['labor', 'balance']), r('b', '조례 발의', '현금 · 대면 창구 유지 조례', { support: 2, press: 1, org: -1 }, ['welfare'])], none: { support: -1, fuel: 3 } },
  { id: 'E-127', kind: '🌐', national: '국지 교전', tags: [], object: '비상 대피', axes: [7, 5], title: '서해 국지 교전… {구} "대피소 위치도 모른다" 민원 폭주', desc: '서해 섬 인근에서 국지 교전이 벌어져 섬 주민이 대피하고 주가 · 환율이 크게 흔들렸다. {구}에는 대피소 위치를 묻는 전화가 하루 {인원} 넘게 걸려 왔고, 구청 비상 연락망은 3년째 손을 안 댔다.',
    variants: { 접경: '서해 교전에 {구} 접경 마을 대피… 주민 "또 짐 싼다"', 섬: '교전에 {동} 섬 주민 대피… 임시 거처 · 생계 지원 요구', 국제도시: '서해 교전 여파… {구} 외국 기업 투자 문의 끊겨' }, news: { speaker: '{동} 통장', quote: "{인물}는 '대피 방송이 나와도 어디로 가라는 말이 없었다'고 말했다." },
    responses: [r('a', '구청에 요구', '대피소 · 비상 체계 점검', { support: 2, funds: -150 }, ['security']), r('b', '현장 방문', '피란민 · 섬 주민 지원', { support: 1, org: -1, press: 1 }, ['welfare', 'exchange'])], none: { support: -2, fuel: 5 } },
  { id: 'E-128', kind: '🏛', national: '파병', tags: [], object: '파병 장병 가족', axes: [7, 8], title: '평화유지군 추가 파병 동의안 상정… {구} 장병 가족 "연락이라도"', desc: '정부가 해외 평화유지군 300명 추가 파병 동의안을 국회에 냈다. 파병은 국가가 정하지만, {구}에 사는 장병 가족 모임은 상담 창구를, 지역 시민단체는 찬반 토론회를 요구한다.',
    variants: { 군사기지: '추가 파병안 상정… {구} 부대 장병 가족 지원 요구' }, news: { speaker: '장병 가족 모임 대표', quote: "{인물}는 '아이가 어디 있는지라도 알고 싶다'고 말했다." },
    responses: [r('a', '조례 발의', '장병 가족 지원 조례', { support: 2, funds: -100 }, ['security', 'welfare']), r('b', '구의회 발언', '지역 찬반 토론회 열기', { support: 1, press: 1 }, ['balance', 'exchange'])], none: { press: -1 } },
  { id: 'E-129', kind: '🌐', national: '교민 철수', tags: [], object: '교민 가족 지원', axes: [8, 5], title: '해외 분쟁 지역 교민 철수… {구} 가족 "연락 끊겼다"', desc: '분쟁이 격해진 해외 지역에서 정부가 교민 철수 작전을 시작했다. {구}에도 현지 공장 · 지사에 가족이 있는 주민 {인원}이 구청에 연락처를 물어 왔고, 귀국 뒤 머물 곳이 없다는 하소연도 나온다.',
    variants: { 국제도시: '교민 철수 작전… {구} 기업 주재원 가족 상담 몰려' }, news: { speaker: '교민 가족', quote: "{인물}는 '이틀째 남편 전화가 안 된다'고 말했다." },
    responses: [r('a', '구청에 요구', '가족 상담 창구 · 외교부 연결', { support: 2, org: -1 }, ['exchange', 'welfare']), r('b', '구청에 요구', '귀국 교민 임시 거처 지원', { support: 1, funds: -150, press: 1 }, ['welfare'])], none: { support: -1 } },
  { id: 'E-130', kind: '📰', national: '국제 대회', tags: [], object: '경기장 유치', axes: [8, 11], title: '국제 스포츠 대회 유치전… {구} 경기장 분담금 {액} 요청', desc: '정부와 시가 국제 스포츠 대회 유치에 나서며 경기장 후보지로 {구}를 거론하고 분담금 {금액}을 요청했다. 상인회는 관광객 특수를 기대하지만, 시민단체는 "대회 뒤 남는 건 빈 경기장"이라고 반대한다.',
    variants: { 관광: '국제 대회 유치전… {구} 숙박업계 "특수 기대"' }, news: { money: [20, 150], facility: '경기장 부지', speaker: '시민단체 사무국장', quote: "{인물}는 '다른 도시 빈 경기장 유지비를 보라'고 말했다." },
    responses: [r('a', '구의회 발언', '유치 지지 · 예산 분담', { support: 2, funds: -200 }, ['growth', 'hub'], ['fiscal']), r('b', '구청에 요구', '기존 시설 활용 조건', { support: 1, org: 1 }, ['fiscal', 'balance']), r('c', '구의회 발언', '유치 반대', { support: -1, press: 2 }, ['fiscal', 'green'], ['growth'])], none: { support: 0 } },
  { id: 'E-131', kind: '🌐', national: '사이버 공격', tags: [], object: '전산 마비', axes: [7, 5], title: '사이버 공격에 병원 · 구청 전산 마비… {구} 민원 창구 멈춰', desc: '대규모 사이버 공격으로 전국 병원과 공공기관 전산이 이틀째 멈췄다. {구}청 민원 창구도 서류 발급이 끊겼고, 구급대는 이송 병원을 전화로 찾고 있다.',
    news: { money: [3, 20], speaker: '{구}청 민원실 직원', quote: "{인물}는 '손으로 접수증을 쓰는 건 20년 만'이라고 말했다." },
    responses: [r('a', '구청에 요구', '구청 전산 백업 · 점검 예산', { support: 2, funds: -150 }, ['security', 'fiscal']), r('b', '현장 방문', '주민 안내 체계 · 현장 지원', { support: 2, org: -1 }, ['welfare'])], none: { support: -2, fuel: 3 } },
];

// 사건 묶음 (같은 묶음 연속 금지)
const GROUP: Record<string, string> = { 'E-123': '재난', 'E-124': '재난', 'E-125': '재난', 'E-126': '기술', 'E-131': '기술', 'E-127': '안보', 'E-128': '안보', 'E-129': '안보', 'E-130': '행사' };

// 나라 상태 (sim.nstate)
export interface NationState { economy: number; security: number; disaster: number; lastGroup?: string; lastTurn?: number }

// 한 턴 지날 때 나라 상태 갱신 (shocked = 이번 턴 전국 충격 · tense = 이번 턴 안보 사건)
export function updateNation(sim: Sim, nextTurn: number, shocked: boolean, tense: boolean): NationState {
  const n = (sim.nstate ??= { economy: 50, security: 30, disaster: 40 }); // 처음 값
  n.economy = Math.round(n.economy + (50 - n.economy) * 0.15 - (shocked ? 15 : 0)); // 경기: 충격 뒤 ↓, 천천히 50으로
  n.security = Math.round(n.security + (30 - n.security) * 0.2 + (tense ? 25 : 0)); // 안보 긴장: 사건 뒤 ↑, 30으로 가라앉음
  n.disaster = [0, 45, 60, 75, 50][quarterOf(nextTurn)]; // 재난 위험: 계절 (1분기 한파 · 2분기 봄 산불 · 3분기 여름 호우 · 4분기 겨울)
  return n; // 상태
}

// 이번 턴 전국 · 국외 사건을 띄울지 (반환: 띄울 사건 ID, 없으면 null)
export function nationRoll(sim: Sim, nextTurn: number, random: () => number): string | null {
  const n = sim.nstate!; // 나라 상태
  if (nextTurn - (n.lastTurn ?? -99) < 3) return null; // 최소 3턴 간격
  if (random() > 0.24) return null; // 기본 확률 (임기당 3 ~ 4건)
  const q = quarterOf(nextTurn); // 분기
  const w: Record<string, number> = { // 사건별 무게 (나라 상태가 정함)
    'E-123': 2, 'E-124': q === 1 || q === 2 ? n.disaster / 10 : 0.5, 'E-125': q === 4 || q === 1 ? n.disaster / 12 : 0.3, 'E-126': 3,
    'E-127': n.security / 9, 'E-128': n.security / 14, 'E-129': n.security / 12, 'E-130': n.economy / 12, 'E-131': n.security / 11,
  };
  const pool = Object.entries(w).filter(([id, v]) => v > 0 && GROUP[id] !== n.lastGroup && !(sim.catalogSeen?.[id] !== undefined && nextTurn - sim.catalogSeen[id] < 12)); // 같은 묶음 연속 금지 · 같은 사건 12턴 쿨다운
  const total = pool.reduce((s, [, v]) => s + v, 0); // 무게 합
  let x = random() * total; // 주사위
  for (const [id, v] of pool) { x -= v; if (x <= 0) { n.lastGroup = GROUP[id]; n.lastTurn = nextTurn; return id; } } // 고르기
  return null; // 없음
}

// 신문 2면 '나라 상황' 띠 한 줄
export function nationLine(sim: Sim): string | null {
  const n = sim.nstate; if (!n) return null; // 옛 세이브
  const lv = (v: number, words: [string, string, string]) => (v < 35 ? words[0] : v < 60 ? words[1] : words[2]); // 3단계 말
  return `나라 상황 — 경기 ${lv(n.economy, ['나쁨', '보통', '좋음'])} · 안보 긴장 ${lv(n.security, ['낮음', '보통', '높음'])} · 재난 위험 ${lv(n.disaster, ['낮음', '보통', '높음'])}`; // 한 줄
}
