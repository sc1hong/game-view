# 참고자료 조사 (아이디어 창출용)

> 작성: sjlee (Claude 보조) · 2026-12-22 · 상태: 1차 조사
> 목적: 특정 게임을 베끼는 게 아니라 **메커니즘 · 표현 방식**을 뽑아서 우리 게임(한국 배경 공간정보 정치 시뮬)에 쓸 아이디어를 얻는다.
> 우선순위: ★★★ 바로 참고 / ★★ 기능 설계할 때 / ★ 시간 나면
> 2차 조사(시각 레퍼런스 게임 + 재미 연구): [visual-and-fun.md](visual-and-fun.md)
> 3차 조사(근현대 정치사 사건 패턴): [history-events.md](history-events.md)
> 아이디어(님비 · 핌피 + 북한): [ideas-nimby-north-korea.md](ideas-nimby-north-korea.md)
> **아이디어 목록(세 갈래)은 [../ideas/](../ideas/README.md)에서 관리**
> 사건 소재 목록(38개): [event-catalog.md](event-catalog.md)
> 정책 기조 5쌍 10개: [policy-stances.md](policy-stances.md)
> 지역 딜레마 득실표(144칸): [region-dilemmas.md](region-dilemmas.md)
> 지방소멸 규칙: [local-extinction.md](local-extinction.md)
> 사건별 기사 문장 데이터(116개): [event-news.md](event-news.md)

---

## 0. 한눈에 보기 (TOP 7)

| 순위 | 참고자료 | 한 줄 요약 | 우리 게임에 주는 것 | 재미 방향 |
|---|---|---|---|---|
| 1 | Democracy 4 | 정책 슬라이더 → 집단별 만족도 망(네트워크) | 정책 → 지표 → **유권자 집단** 구조의 교과서 | A, B |
| 2 | Victoria 3 (이익집단 · 지도 모드) | 인구(Pop)가 모여 이익집단이 되고, 지도에서 어디서 강한지 보임 | **지역별 집단 분포를 지도 색으로** | A |
| 3 | Reigns | 좌/우 스와이프 + 4개 축, 어느 축이든 0이나 100이면 끝 | **딜레마 카드 UI**와 "균형 잡기"의 긴장감 | C |
| 4 | Frostpunk 2 (의회 100석) | 파벌이 의석을 나눠 갖고 법안 표결 | **시도 대표 표결**로 정책 통과시키기 | A, C |
| 5 | Fate of the World | 카드형 정책 + 수십 년 뒤 결과 | **늦게 오는 결과(나비효과)** 설계 | B |
| 6 | KBS 〈지방소멸〉 인터랙티브 | 시군구 · 읍면동 소멸지수 지도, 인구 카토그램 | **한국 지도로 "생활 변화"를 보여주는 방법** | A, B |
| 7 | Parable of the Polygons | 개인의 작은 선호가 모여 분리(이사)가 생김 | **인구 이동 규칙**을 간단하게 만드는 방법 | A, B |

---

## 1. 비슷한 게임

### 1-1. 정치 · 정책 시뮬레이션 (정책 → 지표 → 여론, 유권자 집단)

| 우선 | 게임 | 무엇을 참고할지 (메커니즘 · 표현) | 우리 게임에 어떻게 적용할지 |
|---|---|---|---|
| ★★★ | [Democracy 4](https://en.wikipedia.org/wiki/Democracy_(video_game)) | 정책마다 강도 슬라이더. 정책 · 지표 · 유권자 집단이 화살표로 연결된 **영향 그물망** 화면. 유권자 한 명이 여러 집단(청년 + 통근자 + 자본가 …)에 **동시에 속함**. 효과가 바로 오지 않고 서서히 반영됨 ([개발자 블로그](https://www.positech.co.uk/cliffsblog/category/game-design/page/5)) | v0.1의 "카드 → 지표 4개" 사이에 **집단층**을 넣는다. 예: 청년 · 노년 · 농민 · 자영업 · 수도권 직장인. 각 시군구는 집단 비율이 달라서 같은 정책에도 반응이 다름 → 방향 A의 뼈대. 영향 그물망 화면은 "왜 이렇게 됐지?" 설명용으로 차용 |
| ★★ | [Suzerain](https://en.wikipedia.org/wiki/Suzerain_(video_game)) | 서사형 정치 RPG. 숫자보다 **이름 있는 인물**(장관, 가족, 야당 대표)이 선택을 요구 → 정답 없는 딜레마. 개인 · 사회 · 국제 층위가 서로 얽힘 | 정책 카드에 **요청한 사람**을 붙인다 (예: "○○군수: 공항 유치해 주세요"). 숫자 선택이 사람 선택이 되면 고민이 생김 → 방향 C |
| ★★ | [Frostpunk 2](https://www.gamedeveloper.com/design/frostpunk-2-s-developers-didn-t-want-it-to-be-a-jackass-simulator-) | 의회 100석을 파벌이 인구 비례로 나눔. 법안은 51표 필요, 표를 얻으려면 다른 파벌에게 **약속(거래)**. 파벌은 "가치 축"(전통↔진보 등) 위에 놓임 | 정책을 바로 쓰는 게 아니라 **국회(시도별 의석) 표결**을 통과해야 함. 표가 모자라면 "△△도에 예산 약속" 같은 거래 → 지역 갈등이 자연스럽게 생김 |
| ★ | [The Political Machine](https://en.wikipedia.org/wiki/The_Political_Machine) | 선거운동을 **주(state) 단위 지도**에서 함. 지역마다 관심 이슈가 다르고 방문 · 광고로 지지율을 옮김 | 몇 턴마다 오는 **선거 = 중간 평가**. 시도/시군구 지도가 득표로 칠해지는 장면은 우리 게임의 클라이맥스 화면 후보 |
| ★ | Tropico 시리즈 | 파벌(종교 · 군부 · 환경 …)과 선거, 공약을 지키지 않으면 지지 하락 | "공약" 시스템 → 지키면 신뢰↑, 못 지키면 다음 선거에서 청구서 (방향 B와 연결) |

### 1-2. 지도 기반 그랜드 스트래티지 (국경 변화 표현)

| 우선 | 게임 | 무엇을 참고할지 | 우리 게임에 어떻게 적용할지 |
|---|---|---|---|
| ★★★ | [Victoria 3 — Dev Diary #6 이익집단](https://forum.paradoxplaza.com/forum/developer-diary/victoria-3-dev-diary-6-interest-groups.1481423/) · [#74 UX 개선](https://www.paradoxinteractive.com/games/victoria-3/news/dev-diary-74-ux-improvements) | 인구 집단(Pop) → 직업 · 재산 · 문해력에 따라 이익집단 소속. **지도 모드**로 특정 집단이 어디서 강한지 색칠 | **지도 모드 토글** 버튼: [지지율] [인구] [소득] [토지피복] [집단별 분포]. 같은 지도를 여러 렌즈로 보는 게 공간정보 게임의 핵심 표현 |
| ★★ | Europa Universalis · Crusader Kings (Paradox 계열) | 국경선이 바뀌는 순간 색이 번지듯 바뀜. 분쟁 지역은 빗금, 자치 정도는 색 농도 | 한국 배경의 "국경 변화" = **행정구역 통합 · 분리 · 특별자치도 · 메가시티**. 통합되는 시군구는 경계선이 사라지는 애니메이션, 분리 요구 지역은 빗금으로 |
| ★ | [Twilight Struggle (보드게임)](https://boardgamegeek.com/boardgame/12333/twilight-struggle) | 지역마다 **영향력 숫자**를 쌓고, 일정 이상이면 "지배". 카드 하나에 내 쪽 효과와 상대 쪽 사건이 같이 있음 | 시군구마다 "정부 신뢰도"를 쌓는 표현. **카드 한 장에 득과 실이 같이** 붙는 딜레마 설계 참고 |

### 1-3. 도시 건설 · 국토 개발 (지형 · 생활 변화 표현)

| 우선 | 게임 | 무엇을 참고할지 | 우리 게임에 어떻게 적용할지 |
|---|---|---|---|
| ★★★ | Cities: Skylines | **정보 뷰**(오염 · 교통 · 땅값 히트맵), 시민 SNS 한 줄(Chirper)로 민심 표현 | 지도 모드 + **시민 한 줄 반응 피드**("버스가 끊겨서 읍내 못 가요 — 영양군 70대"). 숫자 하나뿐인 "생활 만족도"를 목소리로 바꿈 |
| ★★ | [Terra Nil](https://store.steampowered.com/app/1593030/Terra_Nil/) | 황무지 → 숲 · 습지로 **타일 색이 퍼지며** 바뀌는 변화의 쾌감 | 토지피복(농지 · 숲 · 시가지) 변화를 격자/타일 색으로 천천히 번지게. 개발 정책 = 회색이 번짐, 보전 = 초록이 번짐 |
| ★★ | [Imagine Earth](https://store.steampowered.com/app/280720/) | 성장 vs 환경, 해수면 상승이 **지형 자체를 바꿈** | 장기 결과로 해안 시군구 일부가 잠기는 표현 (기획 초안 6-5 아이디어와 연결) |
| ★ | [Mini Metro](https://www.gamedeveloper.com/audio/postmortem-dinosaur-polo-club-s-i-mini-metro-i-) | 극단적 미니멀 디자인, 정보는 선과 점만으로 | **디자인 방향**: 지도 위 정보를 최소한의 도형 · 색으로. 지금 v0.1 디자인 개선 참고 |
| ★ | Frostpunk (1편) | 법률서 + 온도라는 하나의 압박 | 매 턴 하나의 압박(예: 인구 감소)을 화면 상단에 크게 → 고민할 이유 제공 |

### 1-4. 선택형 내러티브 · 카드 스와이프 통치 (딜레마 설계)

| 우선 | 게임 | 무엇을 참고할지 | 우리 게임에 어떻게 적용할지 |
|---|---|---|---|
| ★★★ | Reigns — [GDC 2017 강연](https://gdcvault.com/play/1024278/The-Casual-(but-Regal)-Swipe) · [Emily Short 리뷰](https://emshort.blog/2016/08/20/reigns/) | 좌/우 두 선택 + 4개 축(교회 · 군대 · 백성 · 재정). **어느 축이든 바닥나거나 넘치면 끝** → "높을수록 좋다"가 아니어서 정답이 없음. 카드를 고르기 전에 영향받을 축에 **점만 표시**(크기만 보여주고 방향은 숨김) | v0.1 문제("정답이 뻔함")의 직접 해결책. ① 지표가 **너무 높아도 문제** (예: 경제 과열 → 집값 폭등) ② 효과 방향을 숨기고 크기만 미리 보여주기 ③ 앞 카드 선택에 따라 다음 카드가 바뀌는 **카드 연쇄** |
| ★★ | Papers, Please · Beholder | 생계(가족) vs 원칙 사이의 작은 선택이 쌓임 | 플레이어 자신의 "정치 생명"(지지율)과 지역 주민 이익이 부딪히는 카드 |
| ★ | Crisis in the Kremlin (1991) | 실제 역사 사건(체르노빌, 지진)이 끼어드는 통치 시뮬 | "실제 역사 시나리오 모드"(기획 초안 6-4) 참고 |

### 1-5. 교육용 · 시리어스 게임, 보드게임

| 우선 | 게임 | 무엇을 참고할지 | 우리 게임에 어떻게 적용할지 |
|---|---|---|---|
| ★★★ | [Fate of the World](https://en.wikipedia.org/wiki/Fate_of_the_World) | 실제 기후 모델(옥스퍼드) 기반. 100여 개 정책 카드, 결과가 **수십 년에 걸쳐** 나타남. 1,000여 개 사건(가뭄 · 기근 · 반발) | 방향 B의 핵심 참고. 정책 효과를 "즉시분 + 지연분"으로 나눠 설계. 지연분은 몇 턴 뒤 **사건 카드**로 돌아옴 |
| ★★ | [Daybreak](https://daybreakgame.org/) (Pandemic 디자이너 Matt Leacock) | 협력형 기후 보드게임. 지역(국가)마다 사정이 달라 **모두 기여해야** 이김. "교육용 같지 않게, 시스템적 해법" | 시도마다 목표 · 사정이 다르고, 한 지역만 잘해서는 전국 지표가 안 오르는 구조 |
| ★ | Pandemic (보드게임) | 위기가 **지도 위에서 이웃으로 번짐** (감염 큐브) | 인구 유출 · 상권 붕괴가 이웃 시군구로 번지는 표현 |

---

## 2. 게임이 아닌 참고자료

| 우선 | 자료 | 무엇을 참고할지 | 우리 게임에 어떻게 적용할지 |
|---|---|---|---|
| ★★★ | [KBS 〈지방소멸〉 인터랙티브](https://www.journalist.or.kr/news/article.html?no=56709) · [소스코드(GitHub)](https://github.com/hyeda1103/somyeol-kbs) | 읍면동 빈집률 · 소멸지수 지도, **인구 카토그램**(인구에 따라 면적 왜곡), 연도 슬라이더, 시군구 229곳 100년 뒤 인구 | 한국 지도 표현의 거의 완성형 예시. ① 카토그램 모드 = "사람이 빠져나간 지역은 지도에서 쪼그라듦" ② 연도 슬라이더 = **턴 되감기 / 나비효과 타임라인** |
| ★★★ | [Parable of the Polygons](https://ncase.me/polygons/) (Nicky Case) | 각자 "이웃 중 나와 같은 사람이 1/3 이상이면 좋다"는 약한 선호만으로 **전체가 분리됨**. 몇 줄 규칙 + 직접 조작 | 인구 이동 규칙을 복잡한 모델 대신 **간단한 선호 규칙**으로: "일자리 · 집값 · 병원 점수가 낮으면 이웃 시군구로 이사". 작은 정책이 큰 이동을 만드는 걸 보여줌 (A + B) |
| ★★ | [En-ROADS](https://www.climateinteractive.org/en-roads/) (MIT · Climate Interactive) | 정책 슬라이더 30여 개를 움직이면 **즉시** 2100년 그래프가 바뀜. 정책 입안자용인데 누구나 이해 가능 | "이 정책을 쓰면 10턴 뒤 예상" 미리보기 그래프. 단, 게임에선 불확실성(범위)으로 보여줘서 정답이 뻔하지 않게 |
| ★★ | [NYT 투표구 단위 선거 지도](https://github.com/nytimes/presidential-precinct-map-2024) | 아주 작은 단위로 쪼개면 "빨강 vs 파랑"이 아니라 **섞인 모자이크**가 보임 | 시도 단위로는 단색이어도 시군구로 확대하면 갈라진 민심이 보이도록. **확대할수록 더 세밀한 진실**이 보이는 연출 |
| ★ | [PolicyEngine](https://policyengine.org/) | 세금 · 복지 정책을 바꾸면 가구 유형별 득실을 계산 | "정책 → 집단별 득실" 계산을 실제 정책 모델처럼 보이게 하는 UI 참고 |
| ★ | [Shorthand — 인터랙티브 지도 사례 10선](https://shorthand.com/the-craft/10-examples-interactive-maps/) | 스크롤하면 지도가 확대 · 강조되는 스크롤리텔링 | 튜토리얼 · 턴 결과 화면을 "기사처럼" 스크롤로 보여주기 |

---

## 3. 아이디어를 계속 얻을 수 있는 곳

| 종류 | 곳 | 무엇을 볼지 |
|---|---|---|
| 강연 | [GDC Vault](https://gdcvault.com/) · [NDC (넥슨 개발자 컨퍼런스)](https://ndc.nexon.com/) | "Reigns", "Frostpunk", "systemic design" 검색. NDC는 한국어 |
| 개발 블로그 | [Positech (Democracy 개발자) 블로그](https://www.positech.co.uk/cliffsblog/) · [Paradox 개발일지](https://forum.paradoxplaza.com/forum/forums/victoria-3-developer-diaries.1135/) | 정치 시뮬 수치 설계, 지도 UX 개선 과정이 솔직하게 나옴 |
| 디자인 매체 | [Game Developer (구 Gamasutra)](https://www.gamedeveloper.com/) · [Emily Short 블로그](https://emshort.blog/) | 포스트모템 · 서사 설계 |
| 인터랙티브 설명 | [Explorable Explanations](https://explorabl.es/) | 시스템을 직접 만져 보며 이해시키는 작은 작품 모음 → 우리 튜토리얼 · 시스템 표현에 직결 |
| 시리어스 게임 | [Games for Change](https://www.gamesforchange.org/) | 사회 · 정책 주제 게임 사례와 수상작 |
| 논문 | [DiGRA 디지털 라이브러리](https://dl.digra.org/) · [Simulation & Gaming 저널](https://journals.sagepub.com/home/sag) | "political simulation game", "procedural rhetoric" 검색 |
| 커뮤니티 | r/gamedesign · r/4Xgaming · [BoardGameGeek 디자인 포럼](https://boardgamegeek.com/forum/26/bgg/design-theory) | 비슷한 아이디어에 대한 반응, 피드백 받기 |
| 게임잼 | [itch.io 잼 목록](https://itch.io/jams) (GMTK Game Jam, Ludum Dare, Global Game Jam) | "politics", "map" 태그 잼 작품 → 짧은 프로토타입 아이디어 다수. 우리도 아이디어 1개를 48시간 잼처럼 빠르게 시험해 볼 수 있음 |

---

## 4. 한국 배경용 무료 데이터

| 우선 | 데이터 | 내용 | 라이선스 · 조건 | 비고 |
|---|---|---|---|---|
| ★★★ | [admdongkor (vuski)](https://github.com/vuski/admdongkor) | **시도 · 시군구 · 읍면동 경계 GeoJSON**, 1975~2026 연도별 | 데이터 CC BY 4.0, 코드 MIT. 원자료 SGIS(공공누리 제1유형) → **SGIS와 저장소 출처 둘 다 표시** | 첫 후보. 연도별 경계가 있어서 **실제 행정구역 통합 · 분리 역사**를 시나리오로 쓸 수 있음 |
| ★★ | [southkorea-maps](https://github.com/southkorea/southkorea-maps) | 시도 · 시군구 · 읍면동 (KOSTAT 2011~2013), 국회의원 선거구(19 · 20대) | KOSTAT 판: 자유 이용 / **GADM 판: 비상업 전용 · 재배포 금지 → 쓰지 않기** / 선거구(POPONG): CC BY 4.0 | 오래됨(2018년 이후 갱신 없음). 선거구 경계가 필요할 때만 |
| ★★★ | [SGIS 통계지리정보서비스](https://sgis.mods.go.kr/) | 경계 API, 인구 · 가구 · 사업체 통계, **격자 통계** | 무료, 출처(SGIS · 국가데이터처) 표시, 변조 금지 | 시군구별 인구 · 연령 구조 → 집단 비율 만들기 |
| ★★★ | [KOSIS 국가통계포털](https://kosis.kr/) · [OpenAPI](https://kosis.kr/openapi/) | 주민등록인구, 인구이동, **지역소득(GRDP)**, 고령화율 등 | 무료 인증키, 출처 표시 의무, 상업 이용 가능 | 지역소득은 시도 단위가 기본, 시군구는 시도별 발표라 **항목마다 확인 필요** |
| ★★ | [환경공간정보서비스 — 토지피복지도](https://egis.me.go.kr/) · [공공데이터포털 통계](https://www.data.go.kr/data/15164500/fileData.do) | 대 · 중 · 세분류 토지피복(시가지 · 농지 · 산림 · 습지 …) 지도와 지역별 면적 | 무료, **공공누리 제1유형(출처표시)** | 지형 변화(숲→도시)의 시작 상태 |
| ★★ | [VWorld 공간정보 오픈플랫폼](https://www.vworld.kr/) | 용도지역 · 지구도, 수치표고모형(DEM), 건물, 배경지도 API | 무료 API 키 신청. 데이터별 조건 따로 확인 | 3D 지형(2단계) · 개발 가능 지역 판단용 |
| ★ | [중앙선관위 선거통계시스템](http://info.nec.go.kr/) | 역대 선거 시군구 · 읍면동 득표 | 공공 데이터 (이용 조건 **확인 필요**) | 시작 시점의 지역별 지지 성향 초기값 |
| ★ | Natural Earth (현재 사용 중) | 세계 국경 | 퍼블릭 도메인 | 한국 주변 배경(바다 · 이웃 나라)용으로만 유지 |

> **라이선스 원칙**: 공공누리 제1유형 · CC BY는 출처만 표시하면 상업 이용까지 가능. GADM은 비상업 · 재배포 금지라 저장소에 넣지 않는다. 게임 화면 하단 또는 크레딧에 출처 목록을 모아 표시하자.

---

## 5. 재미 방향 A / B / C별 핵심 참고자료

| 방향 | 가장 도움 되는 참고자료 | 뽑아낼 핵심 메커니즘 | 지도 표현 |
|---|---|---|---|
| **A. 지역마다 다른 반응** | Democracy 4 · Victoria 3 · Frostpunk 2 · NYT 선거 지도 | 시군구마다 **집단 구성비**가 달라서 같은 정책에 반응이 갈림. 시도 의석으로 표결 | 지도 모드 토글, 확대할수록 세밀하게 갈라지는 민심 |
| **B. 늦게 오는 결과** | Fate of the World · Democracy 4(서서히 반영) · Parable of the Polygons · KBS 〈지방소멸〉 | 효과 = 즉시분 + 지연분. 지연분이 몇 턴 뒤 사건으로 돌아옴. 작은 규칙이 쌓여 큰 이동 | 연도 슬라이더로 되감기, 카토그램이 점점 쪼그라듦 |
| **C. 사건 중심 선택** | Reigns · Suzerain · Twilight Struggle | 두 선택지 + "너무 높아도 끝나는" 축, 이름 있는 요청자, 득실이 같이 붙은 카드 | 사건이 일어난 시군구를 지도에서 깜빡이며 강조 |

**제안 (결정은 sjlee)**: A를 **뼈대**로 하고(지도 게임이라 지역 차이가 바로 눈에 보임), C를 **입력 방식**(매 턴 사건 카드), B를 **반전 장치**(몇 턴 뒤 청구서)로 섞는 조합이 세 가지를 다 살리기 쉬움. 첫 프로토타입은 A만 넣어도 v0.1과 차이가 확실히 날 것.

---

## 6. 조사 중 새로 떠오른 아이디어 후보

| # | 아이디어 | 출처(영감) | 방향 | 구현 난이도 |
|---|---|---|---|---|
| 1 | **한국식 "국경 변화" = 행정구역 개편**: 시군 통합, 특별자치도, 메가시티, 수도 이전. admdongkor 연도별 경계로 실제 사례(예: 통합 창원시, 세종시 신설)를 시나리오로 | admdongkor · EU 계열 지도 | A, C | 중 |
| 2 | **"너무 높아도 문제"인 지표**: 경제 과열 → 집값 폭등 → 청년 유출. 지표마다 적정 구간이 있음 | Reigns | C | 하 |
| 3 | **국회 표결**: 시도별 의석이 인구 비례. 정책을 통과시키려면 지역 예산 약속(거래) | Frostpunk 2 | A | 중 |
| 4 | **청구서 카드**: 지금 받은 혜택이 N턴 뒤 비용 사건으로 돌아옴 ("5년 전 유치한 공장 폐쇄 — ○○군 실업 급증") | Fate of the World · Tropico 공약 | B | 하 |
| 5 | **인구 카토그램 모드**: 사람이 빠져나간 지역은 지도에서 작아지고, 몰린 곳은 부풀어 오름 | KBS 〈지방소멸〉 | A, B | 중~상 |
| 6 | **간단한 이사 규칙 + 이동 화살표**: "점수가 낮으면 이웃 시군구로 이사" 한 줄 규칙으로 인구 흐름 생성 | Parable of the Polygons | A, B | 중 |
| 7 | **시민 한 줄 피드**: 지역 · 나이 · 직업이 붙은 짧은 반응 문장으로 "생활 변화" 체감 (기획 초안 6-2 "시민 한 명의 시점"의 가벼운 버전) | Cities: Skylines Chirper | A | 하 |
| 8 | **효과 미리보기는 크기만, 방향은 숨김**: 어떤 지표가 움직일지만 점으로 표시 → 정답이 뻔하지 않음 | Reigns | C | 하 |
| 9 | **선거 = 중간 평가 화면**: 몇 턴마다 시군구 득표 지도가 칠해지는 클라이맥스 | The Political Machine · NYT | A | 중 |

**다음 단계 제안**: 1차 시도로 "#2 적정 구간 지표 + #4 청구서 카드 + 시군구 집단 구성비(A)"를 작은 프로토타입(시도 17개 단위)으로 만들어 보고, 재미가 있으면 시군구로 쪼갠다. 데이터는 admdongkor 시도 경계 + KOSIS 인구 · 고령화율부터.
