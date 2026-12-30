// ─────────────────────────────────────────────
// core/catalog-more.ts
// 사건 틀 E-13 ~ E-56 (docs/research/event-catalog.md 2 ~ 5장, 모두 가상)
//   stage 1 (구의원 · 지금 등장): 외신 · 전국 충격의 '동네판', 예산(공모 · 기업 유치), 북한(구의원판), 지방소멸
//   stage 2 · 3 (국회의원 · 대통령): 데이터만 미리 — 자리 오르기가 생기면 등장
//   shock = 전국 충격 (모든 지역이 동시에 맞음, core/shocks.ts 가중치) · foreign = 지역 외신 (민감도 1 이상만)
//   only = 태그가 맞는 곳(내 지역 · 이웃)에서만 등장 (조선소 파업이 서울 한복판에 뜨지 않게)
//   희생자가 있는 사건: 대응은 진상 규명 · 책임 · 재발 방지 · 피해자 지원의 방식과 속도만 고름 (희화화 · 미화 금지)
// ※ 숫자는 임시 (1장 E-01 ~ E-12와 같은 크기로 맞춤)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기 (타입만 → 순환 참조 없음)
import type { EventTemplate } from './catalog';

export const MORE_EVENTS: EventTemplate[] = [
  // ── 정기 사건 (G-46 ① 달력 · G-57 연말 필수 과제) ──
  // 승진 · 엔딩 (G-59): C-02 출마 결정 · C-03 공천 탈락 뒤 · C-04 선거 전 돌발 · C-05 주민소환 (core/career.ts가 띄우고 결과를 반영)
  { id: 'C-02', kind: '🏛', calendar: true, tags: [], object: '다음 선거 출마', axes: [12], title: '{구} 지방선거 D-270… 재선이냐 시의원이냐 국회의원이냐', desc: '임기 마지막 해. 같은 날 치르는 지방선거에서 구의원 재선이냐 시의원이냐, 아니면 총선에 국회의원으로 뛰어드느냐. 자리가 클수록 상대 후보가 강하다.',
    responses: [
      { id: 'a', means: '—', label: '구의원 재선 (당선선 낮음)', fx: { org: 1 } },
      { id: 'b', means: '—', label: '시의원 도전 (Lv2)', fx: { org: -1, press: 1 } },
      { id: 'c', means: '—', label: '국회의원 도전 (당선선 높음)', fx: { org: -2, press: 2 } },
    ], none: { org: -1 } },
  { id: 'C-03', kind: '👤', calendar: true, tags: [], object: '공천 탈락', axes: [12], title: '{구} 공천 탈락… 무소속 출마냐 불출마냐', desc: '당 공천관리위원회가 {구} 공천자로 다른 사람을 발표했다. 지지자들은 무소속 출마를 권하지만, 당 쪽은 "해당 행위"라며 경고한다.',
    responses: [
      { id: 'a', means: '—', label: '무소속 출마 (득표 −10%p)', fx: { org: -3 } },
      { id: 'b', means: '—', label: '불출마 — 야인으로 다음을 기약', fx: { org: 2 } },
    ], none: { org: -2 } },
  { id: 'C-04', kind: '📰', calendar: true, tags: [], object: '선거 전 의혹', axes: [12], title: '토론회 사흘 앞… 상대 진영 "측근 업체 특혜" 의혹 제기', desc: '선거를 한 분기 앞두고 상대 후보 측이 내 측근과 {동} 공사 업체의 관계를 문제 삼았다. 내 쪽은 "근거 없는 흠집 내기"라고, 상대 측은 "계약서를 공개하라"고 맞선다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '근거 자료로 정면 해명', fx: { press: 2, org: -1 } },
      { id: 'b', means: '현장 방문', label: '맞불 — 상대 약점 공개', fx: { press: -1, org: 2 } },
      { id: 'c', means: '—', label: '침착하게 공약으로만', fx: { press: 1 } },
    ], none: { press: -2 } },
  { id: 'C-05', kind: '⚠', calendar: true, tags: [], object: '주민소환', axes: [12], title: '{구} 주민소환 서명 {인원}… 청구 요건 넘었다', desc: '주민소환 추진위원회가 낸 서명이 청구 요건을 넘어 소환 투표가 열리게 됐다. 추진위는 "약속을 하나도 안 지켰다"고, 내 사무실은 "정치적 공세"라고 맞선다.',
    responses: [
      { id: 'a', means: '현장 방문', label: '공개 사과 · 쇄신안', fx: { org: -1, press: 2 } },
      { id: 'b', means: '구의회 발언', label: '정면 돌파', fx: { org: 2, press: -2 } },
      { id: 'c', means: '—', label: '사퇴', fx: {} },
    ], none: { press: -2 } },
  { id: 'C-01', kind: '🏛', calendar: true, tags: [], title: '{동} 복합청사 {액}… 상인회 "주차장 80면 사라진다"', desc: '{구}가 낸 내년 예산안이 본회의 표결을 앞둔 가운데, 최대 쟁점은 {동} 복합청사 신축비 {금액}이다. 구청은 "흩어진 행정복지센터를 합치면 연 4억 원을 아낀다"는 입장이지만, 상인회는 공사 2년간 손님이 끊긴다며 맞선다.', news: { money: [80, 250], speaker: '상인회장', quote: "{인물}는 '청사보다 주차장이 먼저'라고 말했다." },
    responses: [
      { id: 'a', means: '구의회 발언', label: '원안 찬성', fx: { org: 2, press: 1 }, fits: ['fiscal'] },
      { id: 'b', means: '조례 발의', label: '수정안: 우리 동네 사업 증액', fx: { support: 3, press: -1 }, fits: ['balance', 'welfare'], clashes: ['fiscal'], later: { text: '"구의원들 예산 나눠 먹기" 기사에 내 수정안이 실렸다.', support: -2, after: 3 } },
      { id: 'c', means: '구의회 발언', label: '반대 (낭비 사업 지적)', fx: { support: 1, org: -3, press: 2 }, fits: ['fiscal'] },
    ], none: { support: -2, press: -2 } },

  // ── 2장 국회의원 단계 (stage 2) ──
  { id: 'E-13', kind: '🏛', stage: 2, tags: [], title: 'AI 정부 법안: 연금 보험료 인상 · 지급 시기 조정', desc: '기금이 바닥난다는 경고 속에 정부가 보험료 인상안을 냈다. 노년층과 청년층의 셈법이 다르다.',
    responses: [
      { id: 'a', means: '표결', label: '찬성 (재정 안정)', fx: { support: -3, press: 2 }, fits: ['fiscal'], clashes: ['welfare'] },
      { id: 'b', means: '표결', label: '반대 (부담 반대)', fx: { support: 3 }, fits: ['welfare'], clashes: ['fiscal'], later: { text: '"연금 기금 고갈 시점 앞당겨져" 기사가 났다.', support: -4, after: 4 } },
      { id: 'c', means: '법안 발의', label: '수정안 (청년 부담 완화)', fx: { support: 1, org: -2 }, fits: ['balance'] },
    ], none: { press: -2 } },
  { id: 'E-14', kind: '🏛', stage: 2, tags: ['수도권 과밀', '신도시'], title: 'AI 정부 법안: 다주택 세금 강화', desc: '수도권 집값을 잡겠다는 법안. 지역마다 득실의 부호가 다르다.',
    responses: [
      { id: 'a', means: '표결', label: '찬성', fx: { support: -2, press: 2 }, fits: ['welfare', 'balance'], clashes: ['dereg'] },
      { id: 'b', means: '표결', label: '반대', fx: { support: 2, press: -1 }, fits: ['dereg'], clashes: ['welfare'] },
      { id: 'c', means: '법안 발의', label: '수도권만 적용 수정안', fx: { support: 1, org: -1 }, fits: ['balance', 'hub'] },
    ], none: { support: -1 } },
  { id: 'E-15', kind: '⚠', stage: 2, only: true, tags: ['조선', '항만'], title: '{place} 조선소 하청 노조 파업 — 원청과 협상 결렬', desc: '수출 납기가 다가오는데 하청 노동자들이 도크를 멈췄다.',
    responses: [
      { id: 'a', means: '현장 방문', label: '노조 지지', fx: { support: 2, funds: -200 }, fits: ['labor'], clashes: ['dereg'], later: { text: '원청이 다음 선박 물량을 다른 조선소로 돌렸다.', support: -3, after: 4 } },
      { id: 'b', means: '국회 발언', label: '회사 · 수출 우선', fx: { support: -2, funds: 400 }, fits: ['growth', 'dereg'], clashes: ['labor'] },
      { id: 'c', means: '법안 발의', label: '하청 교섭 중재 법안', fx: { support: 2, org: -2 }, fits: ['balance', 'labor'] },
    ], none: { support: -2, fuel: 8 } },
  { id: 'E-16', kind: '📰', stage: 2, tags: ['반도체', '수도권 과밀'], title: '반도체 공장 신설 후보지 경쟁 — {place} vs 이웃 지역', desc: '수만 개 일자리가 걸린 유치전. 물 · 전력 · 송전탑 문제가 뒤따른다.',
    responses: [
      { id: 'a', means: '국회 발언', label: '유치전 총력 (예산 · 규제 완화)', fx: { support: 4, funds: -400 }, fits: ['growth', 'dereg'], clashes: ['green'], later: { text: '공장 전력을 위한 송전탑 노선이 마을을 지난다는 소식에 반대 집회가 열렸다.', support: -4, after: 4 } },
      { id: 'b', means: '협상', label: '이웃과 공동 유치', fx: { support: 2, org: -1 }, fits: ['balance'] },
      { id: 'c', means: '국회 발언', label: '환경 조건 걸기', fx: { support: -1, press: 3 }, fits: ['green'], clashes: ['growth'] },
    ], none: { support: -2 } },
  { id: 'E-17', kind: '🏛', stage: 2, tags: ['석탄발전'], title: 'AI 정부 안건: 석탄발전 단계적 폐쇄 일정', desc: '결정 하나가 발전소 지역 · 수도권 · 산업도시에 서로 다른 사건으로 번진다.',
    responses: [
      { id: 'a', means: '표결', label: '찬성', fx: { support: -2, press: 3 }, fits: ['green'], clashes: ['growth'] },
      { id: 'b', means: '법안 발의', label: '지역 전환 지원 조건', fx: { support: 2, funds: -200 }, fits: ['balance', 'labor'] },
      { id: 'c', means: '국회 발언', label: '연기 요구', fx: { support: 2, press: -2 }, fits: ['growth'], clashes: ['green'] },
    ], none: { support: -1 } },
  { id: 'E-18', kind: '👤', stage: 2, tags: [], title: '당 공천 심사 — 내 사단원 한 명 탈락 위기', desc: '오래 함께한 사단원이 공천에서 밀릴 처지다. 당 지도부는 물갈이를 원한다.',
    responses: [
      { id: 'a', means: '—', label: '당에 맞서 공천 요구', fx: { org: 3, press: -1 }, later: { text: '당 지도부와의 갈등이 계파 싸움 기사로 번졌다.', support: -2, after: 3 } },
      { id: 'b', means: '—', label: '다른 자리로 보상 약속', fx: { org: 1, funds: -300 } },
      { id: 'c', means: '—', label: '포기', fx: { org: -5 } },
    ], none: { org: -3 } },
  { id: 'E-19', kind: '📰', stage: 2, tags: [], title: '측근 관련 금품 의혹 보도 (증거 불분명)', desc: '측근이 업체에서 돈을 받았다는 보도. 아직 사실인지는 모른다.',
    responses: [
      { id: 'a', means: '—', label: '즉시 공개 · 조사 의뢰', fx: { support: -2, press: 3, org: -2 } },
      { id: 'b', means: '—', label: '해명 · 법적 대응', fx: { support: -1, funds: -300 } },
      { id: 'c', means: '—', label: '침묵 · 덮기', fx: { support: 1 }, later: { text: '덮었던 금품 의혹의 증거가 터졌다. 은폐까지 더해져 피해가 커졌다.', support: -8, after: 4 } },
    ], none: { press: -2 } },
  { id: 'E-20', kind: '⚠', stage: 2, tags: ['원도심'], title: '{place} 인근 노후 시설 붕괴 — 희생자 발생', desc: '오래된 시설이 무너져 희생자가 났다. 유가족은 진상 규명을 요구한다.',
    responses: [
      { id: 'a', means: '법안 발의', label: '독립 진상 조사 + 피해자 지원 법안', fx: { support: 2, org: -2, press: 3 }, fits: ['welfare'] },
      { id: 'b', means: '국회 발언', label: '관계 기관 책임 추궁 우선', fx: { support: 1, press: 1 } },
      { id: 'c', means: '예산 편성', label: '전국 노후 시설 점검 예산', fx: { support: 1, funds: -300, press: 2 }, fits: ['security', 'fiscal'] },
    ], none: { support: -4, fuel: 10, press: -3 } },
  { id: 'E-21', kind: '🏛', stage: 2, tags: ['농어촌 소멸위험', '수도권 과밀'], title: '선거구 획정안: {place} 지역구가 쪼개지거나 합쳐진다', desc: '인구 기준에 맞춰 선거구를 다시 긋는다. 지방 의석은 줄어든다.',
    responses: [
      { id: 'a', means: '표결', label: '수용', fx: { support: -2, press: 1 } },
      { id: 'b', means: '국회 발언', label: '지역 대표성 내세워 반대', fx: { support: 3, press: -1 }, fits: ['balance'] },
      { id: 'c', means: '협상', label: '다른 의원과 거래', fx: { support: 1, org: -2 } },
    ], none: { support: -1 } },
  { id: 'E-22', kind: '📨', stage: 2, only: true, tags: ['접경', '군사기지'], title: '{place} 주민: 군사 규제로 재산권 제한 — 완화 요구', desc: '수십 년 묶인 땅. 주민은 개발을, 군은 안보를 말한다.',
    responses: [
      { id: 'a', means: '법안 발의', label: '규제 완화 법안', fx: { support: 4, press: -1 }, fits: ['dereg', 'exchange'], clashes: ['security'] },
      { id: 'b', means: '예산 편성', label: '보상 확대', fx: { support: 2, funds: -300 }, fits: ['welfare', 'balance'] },
      { id: 'c', means: '국회 발언', label: '안보 우선 유지', fx: { support: -2, press: 1 }, fits: ['security'], clashes: ['dereg'], later: { text: '젊은 가족이 떠나며 접경 마을의 학교가 문을 닫았다.', support: -3, after: 5 } },
    ], none: { support: -1, fuel: 5 } },

  // ── 3장 대통령 단계 (stage 3) ──
  { id: 'E-23', kind: '⚠', stage: 3, tags: ['수도권 과밀'], title: '수도권 쓰레기 대란 — 매립지 포화 임박, 대체 부지 공모 0곳', desc: '어느 지역도 받겠다고 나서지 않는다. 쓰레기는 매일 나온다.',
    responses: [
      { id: 'a', means: '대통령 지시', label: '특별법 강행 (부지 지정)', fx: { support: -2, press: -1 }, fits: ['hub'], later: { text: '지정된 지역에서 대규모 반대 시위가 시작됐다.', support: -5, after: 2 } },
      { id: 'b', means: '예산 편성', label: '특별지원금 + 주민투표 경쟁', fx: { support: 2, funds: -500 }, fits: ['balance'] },
      { id: 'c', means: '대통령 지시', label: '지역 자체 처리 의무화', fx: { support: 0, press: 2 }, fits: ['fiscal', 'green'] },
    ], none: { support: -3, fuel: 10 } },
  { id: 'E-24', kind: '📰', stage: 3, tags: ['원전', '석탄발전'], title: '여름 전력 수급 경보 — 송전망 부족', desc: '공장과 도시는 전기를 더 원하는데, 송전선은 누구의 땅을 지나야 한다.',
    responses: [
      { id: 'a', means: '법안 발의', label: '송전망 특별법', fx: { support: 1, press: 1 }, fits: ['growth', 'hub'], later: { text: '송전탑 노선 마을에서 장기 농성이 시작됐다.', support: -4, after: 3 } },
      { id: 'b', means: '대통령 지시', label: '원전 가동 확대', fx: { support: 1, press: -1 }, fits: ['growth'], clashes: ['green'] },
      { id: 'c', means: '대통령 지시', label: '수요 감축 · 요금 인상', fx: { support: -3, press: 2 }, fits: ['green', 'fiscal'] },
    ], none: { support: -2, fuel: 6 } },
  { id: 'E-27', kind: '⚠', stage: 3, tags: ['농어촌 소멸위험', '원도심'], title: '대규모 태풍 · 수해 — 여러 시군구 피해', desc: '하룻밤 사이 여러 지역이 물에 잠겼다. 이재민 지원과 복구가 급하다.',
    responses: [
      { id: 'a', means: '대통령 지시', label: '특별재난지역 즉시 선포 + 추경', fx: { support: 3, funds: -500 }, fits: ['welfare'] },
      { id: 'b', means: '대통령 지시', label: '피해 조사 후 단계 지원', fx: { support: -1, press: -1 }, fits: ['fiscal'] },
      { id: 'c', means: '예산 편성', label: '장기 방재 투자', fx: { support: 1, funds: -300, press: 2 }, fits: ['security', 'balance'] },
    ], none: { support: -5, fuel: 12 } },
  { id: 'E-28', kind: '👤', stage: 3, tags: [], title: '여당 일부, 연임 개헌 제안', desc: '지지율이 높을 때 개헌하자는 목소리. 권력 연장이라는 비판도 크다.',
    responses: [
      { id: 'a', means: '—', label: '국회 강행', fx: { support: -2, org: 3 }, later: { text: '개헌 강행에 대한 숨은 불만이 거리로 터져 나왔다.', support: -6, after: 3 } },
      { id: 'b', means: '—', label: '국민투표 정면 승부', fx: { support: 0, press: 1 } },
      { id: 'c', means: '—', label: '거절', fx: { org: -3, press: 3 } },
    ], none: { org: -1 } },
  { id: 'E-29', kind: '🏛', stage: 3, tags: ['혁신도시', '광역시 중심'], title: '공공기관 2차 지방 이전 계획', desc: '수도권 과밀을 풀겠다는 계획. 가족이 따라가지 않으면 \'나홀로 이주\'가 된다.',
    responses: [
      { id: 'a', means: '대통령 지시', label: '대규모 이전', fx: { support: 2, press: -1 }, fits: ['balance'], clashes: ['hub'] },
      { id: 'b', means: '예산 편성', label: '일부 이전 + 가족 정착 지원', fx: { support: 2, funds: -400 }, fits: ['balance', 'welfare'] },
      { id: 'c', means: '대통령 지시', label: '보류', fx: { support: -2 }, fits: ['hub'], clashes: ['balance'] },
    ], none: { support: -1 } },
  { id: 'E-30', kind: '📰', stage: 3, tags: ['광역시 중심', '농어촌 소멸위험'], title: '광역 통합 논의 확산 — 다른 시도들도 통합 요청', desc: '통합하면 커지지만, 작은 지역은 흡수될까 걱정한다.',
    responses: [
      { id: 'a', means: '법안 발의', label: '통합 지원 특별법', fx: { support: 1, funds: -300 }, fits: ['hub'] },
      { id: 'b', means: '대통령 지시', label: '시범 지역만', fx: { support: 1 }, fits: ['balance'] },
      { id: 'c', means: '대통령 지시', label: '신중론', fx: { support: 0, press: 1 }, fits: ['fiscal'] },
    ], none: { support: 0 } },
  { id: 'E-44', kind: '👤', stage: 2, tags: [], title: '단체장이 확보한 교부세 — 누가 먼저 홍보하나', desc: '구청장이 따낸 예산을 지역 의원이 자기 성과로 알리려 한다는 말이 돈다.',
    responses: [
      { id: 'a', means: '—', label: '공을 나눠 함께 발표', fx: { support: 1, org: 2 } },
      { id: 'b', means: '—', label: '먼저 크게 홍보', fx: { support: 3, org: -2 }, later: { text: '구청장 쪽이 다음 사업 협조를 미루기 시작했다.', support: -2, after: 3 } },
      { id: 'c', means: '—', label: '침묵', fx: { press: 1 } },
    ], none: { support: 0 } },
  { id: 'E-47', kind: '🏛', stage: 2, tags: [], title: '국회 예산 심의 — 지역구 예산 끼워 넣기 기회', desc: '심사 막바지, 지역 사업을 몰래 끼워 넣을 수 있는 \'쪽지 예산\' 기회가 왔다.',
    responses: [
      { id: 'a', means: '예산 편성', label: '지역 사업 끼워 넣기', fx: { support: 4, press: -2 }, fits: ['balance'], clashes: ['fiscal'], later: { text: '"쪽지 예산 나눠 먹기" 기사에 내 이름이 올랐다.', support: -3, after: 3 } },
      { id: 'b', means: '협상', label: '상임위원장과 거래', fx: { support: 2, org: -2 } },
      { id: 'c', means: '표결', label: '원칙대로 심의', fx: { support: -2, press: 3 }, fits: ['fiscal'] },
    ], none: { support: -1 } },
  { id: 'E-49', kind: '🏛', stage: 2, tags: ['접경', '관광'], title: '남북 정상회담 · 군사 긴장 완화 합의 제안', desc: '관여 카드. 기대가 큰 만큼, 깨지면 실망도 크다.',
    responses: [
      { id: 'a', means: '국회 발언', label: '지지 결의', fx: { support: 2, press: 1 }, fits: ['exchange'], clashes: ['security'] },
      { id: 'b', means: '국회 발언', label: '조건부 (검증 · 동맹 협의)', fx: { support: 1 }, fits: ['balance'] },
      { id: 'c', means: '국회 발언', label: '반대', fx: { support: -1, press: -1 }, fits: ['security'], clashes: ['exchange'] },
    ], none: { support: 0 } },
  { id: 'E-50', kind: '⚠', stage: 2, after: 'E-49', tags: ['접경'], title: '합의 뒤 세운 교류 상징 시설, 북측이 일방 파괴', desc: '몇 턴 전의 기대가 클수록 실망도 크다.',
    responses: [
      { id: 'a', means: '국회 발언', label: '강경 대응 (훈련 재개 · 제재)', fx: { support: 2, press: -1 }, fits: ['security'], clashes: ['exchange'], later: { text: '접경 긴장이 길어져 관광객 발길이 끊겼다.', support: -3, after: 3 } },
      { id: 'b', means: '국회 발언', label: '절제 · 대화 채널 유지', fx: { support: -2, press: 1 }, fits: ['exchange'] },
      { id: 'c', means: '표결', label: '합의 효력 일부 정지', fx: { support: 1 }, fits: ['balance'] },
    ], none: { support: -2, fuel: 5 } },

  // ── 4장 외신 · 전국 충격의 동네판 (stage 1) ──
  { id: 'E-25', kind: '🌐', foreign: 'trade', tags: ['반도체', '자동차', '철강', '항만'], title: '외신: 주요 교역국, 한국 품목에 보복 관세 — {place} 공장 주문 감소', desc: '수출 물량이 줄며 협력업체들이 잔업을 끊었다. 상인들도 매출이 줄었다고 한다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '협력업체 긴급 운영자금 요구', fx: { support: 3, funds: -300 }, fits: ['growth', 'labor'] },
      { id: 'b', means: '조례 발의', label: '지역 상품 판로 지원 조례', fx: { support: 2, org: -1 }, fits: ['balance'] },
      { id: 'c', means: '구의회 발언', label: '정부에 강경 맞대응 촉구', fx: { support: 2, press: -1 }, fits: ['security'], later: { text: '맞대응 뒤 관세가 더 올라 주문이 또 줄었다.', support: -3, after: 3 } },
    ], none: { support: -2, fuel: 6 } },
  { id: 'E-26', kind: '🌐', foreign: 'nk', tags: ['접경', '군사기지'], title: '외신: 북한 미사일 발사 · 접경 긴장 — {place} 주민 불안', desc: '아이 둔 부모들이 대피소 위치를 묻는 전화가 늘었다. 상인들은 손님이 끊길까 걱정한다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '대피시설 점검 · 안내 강화', fx: { support: 3, funds: -200 }, fits: ['security'] },
      { id: 'b', means: '구의회 발언', label: '긴장 완화 · 대화 촉구 결의', fx: { support: 1, press: 2 }, fits: ['exchange'], clashes: ['security'] },
      { id: 'c', means: '현장 방문', label: '상인 · 주민 간담회', fx: { support: 2, org: 1 }, fits: ['balance'] },
    ], none: { support: -1, fuel: 5 } },
  { id: 'E-31', kind: '🌐', shock: 'supply', tags: [], title: '외신: 원자재 수출국 갑자기 수출 통제 — {place}에도 품귀', desc: '값싼 단일 수입처에 기대던 원료가 끊겼다. 화물차 · 공장 · 농가가 동시에 발을 구른다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '구 차원 긴급 물량 확보', fx: { support: 3, funds: -300 }, fits: ['security'] },
      { id: 'b', means: '구의회 발언', label: '국산화 · 대체 공급 지원 촉구', fx: { support: 1, press: 2 }, fits: ['growth', 'hub'] },
      { id: 'c', means: '조례 발의', label: '필수 물자 비축 조례', fx: { support: 1, org: -1 }, fits: ['fiscal', 'balance'] },
    ], none: { support: -2, fuel: 6 } },
  { id: 'E-32', kind: '🌐', shock: 'supply', tags: ['항만'], title: '외신: 주요 해상 운하 통행 차질 — 물류비 급등', desc: '배가 먼 길을 돌아가며 운임이 뛰었다. 수출 공장과 항만 일감이 흔들린다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '중소 수출업체 운임 지원 요구', fx: { support: 2, funds: -300 }, fits: ['growth'] },
      { id: 'b', means: '구의회 발언', label: '항로 다변화 지원 촉구', fx: { support: 1, press: 1 }, fits: ['hub'] },
      { id: 'c', means: '현장 방문', label: '항만 · 물류 노동자 간담회', fx: { support: 2, org: 1 }, fits: ['labor'] },
    ], none: { support: -1, fuel: 5 } },
  { id: 'E-33', kind: '🌐', shock: 'finance', tags: [], title: '외신: 이웃 나라 금융위기 — 외국인 자금 이탈', desc: '환율이 출렁이고 대출 문턱이 높아졌다. 동네 자영업자들이 은행 창구에서 돌아섰다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '소상공인 긴급 보증 요구', fx: { support: 3, funds: -300 }, fits: ['welfare', 'labor'] },
      { id: 'b', means: '구의회 발언', label: '구 재정 긴축 · 사업 순연', fx: { support: -1, press: 2 }, fits: ['fiscal'], clashes: ['welfare'] },
      { id: 'c', means: '현장 방문', label: '금융 상담 창구 운영', fx: { support: 2, org: -1 }, fits: ['balance'] },
    ], none: { support: -2, fuel: 6 } },
  { id: 'E-34', kind: '🌐', foreign: 'energy', tags: ['석유화학', '원전', '석탄발전'], title: '외신: 먼 나라 시위가 정권 붕괴로 — 에너지 산지로 번지는 중', desc: '아직 남의 일 같지만, 에너지 값이 오르면 우리 동네 난방비와 공장 원료비가 오른다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '취약 가구 난방비 대비 예산', fx: { support: 2, funds: -200 }, fits: ['welfare'] },
      { id: 'b', means: '구의회 발언', label: '에너지 절약 캠페인', fx: { support: 0, press: 2 }, fits: ['green'] },
      { id: 'c', means: '—', label: '관망', fx: { support: 0 } },
    ], none: { fuel: 3 } },
  { id: 'E-35', kind: '🌐', foreign: 'trade', tags: ['자동차', '반도체', '철강'], title: '외신: 교역국 선거에서 보호무역파 승리', desc: '현지에 공장을 지으라는 압박. 국내 공장 일자리가 줄어들 수 있다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '국내 공장 유지 촉구 결의', fx: { support: 3, press: -1 }, fits: ['labor', 'balance'] },
      { id: 'b', means: '구청에 요구', label: '협력업체 신시장 개척 지원', fx: { support: 2, funds: -300 }, fits: ['growth'] },
      { id: 'c', means: '현장 방문', label: '노사 간담회', fx: { support: 1, org: 1 }, fits: ['labor'] },
    ], none: { support: -1, fuel: 4 } },
  { id: 'E-36', kind: '🌐', foreign: 'nk', tags: ['접경'], title: '외신: 북한 내부 이상 징후 — 정보 엇갈림', desc: '확인되지 않은 소문이 돌며 접경 마을 분위기가 뒤숭숭하다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '비상 연락망 · 대피 훈련 점검', fx: { support: 2, funds: -100 }, fits: ['security'] },
      { id: 'b', means: '구의회 발언', label: '차분한 대응 당부', fx: { support: 1, press: 1 }, fits: ['exchange', 'balance'] },
      { id: 'c', means: '—', label: '조용히 관망', fx: { support: 0 } },
    ], none: { fuel: 3 } },
  { id: 'E-37', kind: '🌐', foreign: 'reputation', tags: ['관광', '국제도시', '원도심'], title: '외신: 한국 드라마 · 음식 열풍 — {place}에 관광객 급증', desc: '골목마다 관광객이 붐빈다. 가게는 웃지만, 임대료가 올라 오래된 가게와 주민이 떠난다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '관광 편의시설 투자', fx: { support: 2, funds: 300 }, fits: ['growth', 'hub'], later: { text: '임대료가 뛰어 30년 된 가게들이 골목을 떠났다.', support: -3, after: 4 } },
      { id: 'b', means: '조례 발의', label: '임대료 상생 협약 조례', fx: { support: 2, org: -1 }, fits: ['welfare', 'balance'] },
      { id: 'c', means: '조례 발의', label: '과잉 관광 규제 (주거지 보호)', fx: { support: 1, funds: -100 }, fits: ['green'], clashes: ['dereg'] },
    ], none: { support: -1, fuel: 4 } },
  { id: 'E-38', kind: '🌐', foreign: 'disaster', tags: ['항만', '국제도시'], title: '외신: 이웃 나라 대지진 — 지원 요청', desc: '큰 피해가 났다는 소식. 우리 구에도 모금 · 물품 지원 요청이 왔다. 여론은 엇갈린다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '구 차원 구호 물품 지원', fx: { support: 0, funds: -200, press: 3 }, fits: ['exchange', 'welfare'] },
      { id: 'b', means: '구의회 발언', label: '주민 모금 연결 (상징적 지원)', fx: { support: 1, press: 1 } },
      { id: 'c', means: '—', label: '지원 보류', fx: { support: 1, press: -2 }, fits: ['fiscal'] },
    ], none: { press: -1 } },
  { id: 'E-39', kind: '🌐', shock: 'oil', tags: [], title: '외신: 국제 유가 급등 — {place} 난방비 · 기름값 민원', desc: '산유 지역 분쟁으로 기름값이 뛰었다. 난방 · 어선 · 농기계 · 출퇴근 비용이 한꺼번에 오른다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '취약층 · 농어가 연료비 지원', fx: { support: 3, funds: -300 }, fits: ['welfare'] },
      { id: 'b', means: '구청에 요구', label: '대중교통 · 마을버스 지원', fx: { support: 2, funds: -200 }, fits: ['green', 'balance'] },
      { id: 'c', means: '구의회 발언', label: '정부에 유류세 인하 촉구', fx: { support: 2, press: -1 }, fits: ['dereg'], clashes: ['fiscal'] },
    ], none: { support: -2, fuel: 7 } },
  { id: 'E-40', kind: '🌐', shock: 'rate', tags: [], title: '외신: 세계 금리 급등 — {place} 대출 이자 부담', desc: '신축 아파트 대출을 받은 젊은 가구와 하청 업체들이 이자에 허덕인다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '청년 · 신혼 이자 지원', fx: { support: 3, funds: -300 }, fits: ['welfare'] },
      { id: 'b', means: '구의회 발언', label: '부동산 규제 완화 촉구', fx: { support: 1, press: -1 }, fits: ['dereg'], clashes: ['welfare'] },
      { id: 'c', means: '구의회 발언', label: '구 재정 건전 유지', fx: { support: -1, press: 2 }, fits: ['fiscal'] },
    ], none: { support: -2, fuel: 6 } },
  { id: 'E-41', kind: '🌐', shock: 'epidemic', tags: [], title: '외신: 신종 감염병 해외 확산 — 국내 유입 우려', desc: '아직 국내 환자는 적지만 불안이 번진다. 상인들은 손님이 끊길까, 노인들은 병원이 멀까 걱정한다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '선제 방역 · 선별진료소 설치', fx: { support: 2, funds: -300, press: 1 }, fits: ['security', 'welfare'] },
      { id: 'b', means: '구청에 요구', label: '상인 피해 지원 준비', fx: { support: 2, funds: -200 }, fits: ['labor', 'balance'] },
      { id: 'c', means: '구의회 발언', label: '정보 공개 · 자율 중심', fx: { support: 1, press: 2 }, fits: ['dereg'] },
    ], none: { support: -2, fuel: 6 } },

  // ── 4-3 북한 (구의원판, stage 1) ──
  { id: 'E-48', kind: '⚠', only: true, tags: ['접경', '군사기지'], title: '접경 군사 충돌 — {place} 주민 피란', desc: '교전 소식에 주민들이 대피했다. 피해 조사와 피란민 지원이 급하다.',
    responses: [
      { id: 'a', means: '현장 방문', label: '주민 대피 · 피란민 쉼터 운영', fx: { support: 3, funds: -300, org: -1 }, fits: ['welfare', 'security'] },
      { id: 'b', means: '조례 발의', label: '피해 보상 조례', fx: { support: 2, funds: -200 }, fits: ['balance'] },
      { id: 'c', means: '구청에 요구', label: '대피시설 확충 요구', fx: { support: 2, funds: -200 }, fits: ['security'] },
    ], none: { support: -4, fuel: 10 } },
  { id: 'E-51', kind: '👤', tags: ['접경'], title: '탈북민 정착 지원 시설, {place}에 배치 검토', desc: '정착을 돕는 시설이 우리 구로 온다. 반기는 쪽과 걱정하는 쪽이 갈렸다. 고령 이산가족의 사연도 함께 전해졌다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '정착 지원 시설 유치', fx: { support: -1, press: 3 }, fits: ['exchange', 'welfare'] },
      { id: 'b', means: '현장 방문', label: '주민 설명회 후 결정', fx: { support: 1, org: -1 }, fits: ['balance'] },
      { id: 'c', means: '구청에 요구', label: '다른 구로', fx: { support: 2, press: -2 }, clashes: ['exchange'] },
    ], none: { support: 0, fuel: 3 } },

  // ── 4-4 지방소멸 (stage 1) ──
  { id: 'E-52', kind: '📰', only: true, tags: ['농어촌 소멸위험'], title: '{place} 마지막 분만 병원 · 소아과 폐업 예고', desc: '아이를 낳으려면 한 시간을 달려야 한다. 젊은 부부들이 이사를 고민한다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '공공 운영 전환', fx: { support: 4, funds: -500 }, fits: ['welfare', 'balance'] },
      { id: 'b', means: '구청에 요구', label: '이웃 시군과 공동 운영', fx: { support: 2, funds: -200, org: -1 }, fits: ['balance'] },
      { id: 'c', means: '조례 발의', label: '원정 진료 교통 지원', fx: { support: 1, funds: -100 }, fits: ['fiscal'], later: { text: '아이를 둔 가족 몇 집이 도시로 이사했다.', support: -3, after: 4 } },
    ], none: { support: -3, fuel: 8 } },
  { id: 'E-53', kind: '📰', only: true, tags: ['농어촌 소멸위험'], title: '"소멸 고위험" 기사 — {place}이 전국 하위권으로 보도', desc: '주민들은 자존심이 상했고, 군청은 국비를 따낼 기회로 본다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '위기를 근거로 국비 · 기금 요구', fx: { support: 1, funds: 400 }, fits: ['balance'], later: { text: '"소멸 지역" 낙인이 굳어 귀촌 문의가 줄었다.', support: -2, after: 4 } },
      { id: 'b', means: '구의회 발언', label: '지역 매력 홍보로 반박', fx: { support: 2, press: 1 }, fits: ['growth'] },
      { id: 'c', means: '—', label: '침묵', fx: { support: 0 } },
    ], none: { support: -1 } },
  { id: 'E-54', kind: '🏛', only: true, tags: ['농어촌 소멸위험'], title: '지방소멸대응기금 배분 — {place} 어디에 쓸까', desc: '기금이 내려왔다. 눈에 띄는 큰 시설이냐, 체감되는 작은 사업들이냐.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '큰 시설 하나 (체육관 · 문화센터)', fx: { support: 3, press: 1 }, fits: ['hub', 'growth'], later: { text: '새 문화센터가 운영비만 먹는 빈 건물이 됐다는 기사가 났다.', support: -3, after: 5 } },
      { id: 'b', means: '조례 발의', label: '작은 생활 사업 여러 개 (돌봄 · 교통)', fx: { support: 2, org: 1 }, fits: ['welfare', 'balance'] },
      { id: 'c', means: '구청에 요구', label: '이웃 시군과 광역 사업', fx: { support: 1, org: -1 }, fits: ['balance'] },
    ], none: { support: -1 } },
  { id: 'E-55', kind: '📨', only: true, tags: ['농어촌 소멸위험', '관광'], title: '{place} 귀농귀촌인 vs 원주민 갈등', desc: '마을 발전기금 · 마을 규칙 · 농로 사용을 두고 새 이웃과 오랜 주민이 맞섰다.',
    responses: [
      { id: 'a', means: '조례 발의', label: '귀농인 정착 지원 조례', fx: { support: 1, org: -1 }, fits: ['balance', 'welfare'] },
      { id: 'b', means: '—', label: '마을 자치 존중 (개입 최소)', fx: { support: 1 }, fits: ['dereg'], later: { text: '정착하던 귀농 가족들이 다시 도시로 떠났다.', support: -2, after: 4 } },
      { id: 'c', means: '현장 방문', label: '중재 협의체', fx: { support: 2, funds: -100 }, fits: ['balance'] },
    ], none: { support: -1, fuel: 4 } },
  { id: 'E-56', kind: '📨', only: true, tags: ['농어촌 소멸위험', '원도심'], title: '{place} 빈집 증가 — 붕괴 위험 민원 vs 소유주 철거 거부', desc: '무너질 듯한 빈집 옆에 사는 주민들이 불안을 호소한다. 소유주는 철거를 거부한다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '강제 철거 · 정비', fx: { support: 2, funds: -200 }, fits: ['security'] },
      { id: 'b', means: '조례 발의', label: '빈집 은행 (청년 · 귀농인 임대)', fx: { support: 2, org: -1 }, fits: ['balance', 'welfare'] },
      { id: 'c', means: '구청에 요구', label: '보상 후 공공 활용', fx: { support: 3, funds: -400 }, fits: ['welfare'] },
    ], none: { support: -1, fuel: 5 } },

  // ── 5장 예산 사건 (구 단위, stage 1) ──
  { id: 'E-42', kind: '📰', tags: [], title: '국비 공모 공고 — 정부 기조에 맞춘 "스마트 · 탄소중립" 사업', desc: '정부가 자기 기조에 맞는 사업을 공모한다. 맞춰 포장하면 붙기 쉽지만, 내 기조와는 멀어질 수 있다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '정부 기조에 맞춰 포장', fx: { support: 2, funds: 300 }, fits: ['dereg', 'growth'], clashes: ['balance', 'fiscal'] },
      { id: 'b', means: '구청에 요구', label: '내 기조대로 신청', fx: { support: 1, press: 1 } },
      { id: 'c', means: '구청에 요구', label: '이웃 구와 공동 신청', fx: { support: 1, funds: 150, org: -1 }, fits: ['balance'] },
    ], none: { support: 0 } },
  { id: 'E-43', kind: '📰', after: 'E-42', tags: [], title: '공모 결과 발표 — {place} 선정, 그런데 지방비 매칭이…', desc: '국비가 내려오지만 구비도 같이 넣어야 한다. 다른 예산이 줄어든다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '크게 홍보', fx: { support: 3, press: 1 }, later: { text: '매칭 예산 때문에 돌봄 사업이 줄었다는 민원이 왔다.', support: -2, after: 3 } },
      { id: 'b', means: '구청에 요구', label: '사업 속도전', fx: { support: 2, funds: -200 }, fits: ['growth'] },
      { id: 'c', means: '현장 방문', label: '지역 협의체 구성', fx: { support: 1, org: 2 }, fits: ['balance'] },
    ], none: { support: 0 } },
  { id: 'E-45', kind: '📰', tags: ['반도체', '자동차', '혁신도시', '신도시'], title: '대기업 공장 · 연구소 {place} 유치 제안 — 조건은 감면 · 부지 · 전력', desc: '내 예산 없이 일자리와 세수가 들어온다. 대신 조건이 많고, 언젠가 떠날 수도 있다.',
    responses: [
      { id: 'a', means: '구의회 발언', label: '조건 모두 수용', fx: { support: 4, funds: 300 }, fits: ['growth', 'dereg'], clashes: ['green'], later: { text: '공장 용수 · 전력 공사로 인근 마을과 갈등이 생겼다.', support: -3, after: 4 } },
      { id: 'b', means: '구청에 요구', label: '협상 (지역 고용 · 협력업체 조건)', fx: { support: 2, org: -1 }, fits: ['labor', 'balance'] },
      { id: 'c', means: '구의회 발언', label: '거절', fx: { support: -2, press: 2 }, fits: ['green'], clashes: ['growth'] },
    ], none: { support: -1 } },
  { id: 'E-46', kind: '⚠', after: 'E-45', tags: ['반도체', '자동차', '조선'], title: '유치했던 공장, {place}에서 철수 · 이전 발표', desc: '감면 기간이 끝나자 본사가 공장을 옮기기로 했다. 협력업체들이 줄줄이 흔들린다.',
    responses: [
      { id: 'a', means: '구청에 요구', label: '대체 기업 유치 · 공장 매각 지원', fx: { support: 2, funds: -300 }, fits: ['growth'] },
      { id: 'b', means: '구청에 요구', label: '고용위기지역 지정 요청', fx: { support: 3, press: 1 }, fits: ['labor', 'welfare'] },
      { id: 'c', means: '구의회 발언', label: '감면 · 보조금 환수 압박', fx: { support: 2, funds: 200, press: -1 }, fits: ['fiscal'] },
    ], none: { support: -4, fuel: 10 } },
];
