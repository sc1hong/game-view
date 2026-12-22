# 참고자료 2차 조사: 시각 레퍼런스 게임 + 재미 연구

> 작성: sjlee (Claude 보조) · 2026-12-22 · 상태: 2차 조사
> 1차 조사(메커니즘 · 데이터)는 [references.md](references.md). 이 문서는 두 가지에 집중한다.
> - **Part 1. 시각 레퍼런스** — 스팀 · itch.io 등에서 "비슷한 느낌"의 게임을 모아, 지도 · 국경 · 지형 · 인구를 **화면에 어떻게 그리는지** 본다.
> - **Part 2. 재미 연구** — 논문 · 강연에서 "사람들이 이런 게임의 어디에 흥미를 느끼는지"를 찾아 **재미 요소 설계 원칙**으로 바꾼다.
>
> 우선순위: ★★★ 꼭 스크린샷/영상 보기 / ★★ 기능 만들 때 / ★ 참고만
> 팁: 스팀 상점 페이지의 스크린샷 · 트레일러, 유튜브 "게임명 gameplay"로 화면을 직접 보는 걸 추천.

---

# Part 1. 시각 레퍼런스 게임

## 1-0. 먼저 볼 것 TOP 8

| 순위 | 게임 | 플랫폼 | 이 화면을 볼 것 | 우리 게임에 가져올 시각 아이디어 |
|---|---|---|---|---|
| 1 | [Gerrymap](https://gideonkennedy.itch.io/gerrymap) | itch.io | **실제 지도 + 인구조사 + 선거 결과**로 선거구를 직접 그림. 레트로 · 고대비 · 색약 배려 | 우리와 가장 가까운 "실제 공간 데이터 + 정치" 게임. 단순한 색 몇 개로 실제 지도를 게임처럼 보이게 하는 법 |
| 2 | [WorldBox](https://store.steampowered.com/app/1206560/) | Steam | 왕국 국경이 **늘어나고 줄고 사라지는** 모습이 실시간으로 보임. 단순한 픽셀 아트 | 국경 변화 애니메이션. 경계가 "번지듯" 움직이는 표현 |
| 3 | [Dorfromantik](https://store.steampowered.com/app/1455840/) · [Islanders](https://en.wikipedia.org/wiki/Islanders_(video_game)) | Steam | 파스텔톤 **디오라마(미니어처) 지도**, 육각 타일로 숲 · 마을 · 강이 이어짐 | 3D 전환(2단계) 시 목표 화풍 후보. 시군구 하나를 확대하면 작은 디오라마로 보이는 연출 |
| 4 | [Fantasy Map Simulator](https://store.steampowered.com/app/3035500/) | Steam (2024 얼리액세스) | **손그림 고지도** 스타일 지도 위에서 나라 · 정치를 시뮬. "지도 자체가 주인공" | 지도를 "종이 지도"처럼 그리는 화풍 후보 (한국 고지도 · 대동여지도 느낌으로 변형 가능) |
| 5 | [NIMBY Rails](https://store.steampowered.com/app/1134710/) | Steam | **OpenStreetMap 실제 지도** 위에 철도를 놓음. 지도 레이어 위 얇은 선 · 점 | 실제 지도 위에 게임 요소를 "얹는" UI. 우리 MapLibre 구조와 거의 같음 |
| 6 | [Terra Nil](https://store.steampowered.com/app/1593030/) | Steam | 회색 황무지가 **초록으로 번지는** 변화. 전/후 대비가 극적 | 토지피복 변화(개발 ↔ 보전)를 "색이 번지는" 연출로 |
| 7 | [Mini Motorways](https://store.steampowered.com/app/1127500/) · Mini Metro | Steam | 실제 도시 지형을 **선 · 점 · 단색 면**으로만 표현 | v0.1 디자인 개선 방향: 정보는 최소 도형, 색은 의미 있는 것만 |
| 8 | [Suzerain](https://en.wikipedia.org/wiki/Suzerain_(video_game)) | Steam | 정치 선택 화면: 인물 초상 + 문서 · 신문 · 메모 UI | 정책 카드를 "결재 서류 · 신문 1면"처럼. 숫자 대신 **문서와 인물**로 |

## 1-1. 유형별 시각 레퍼런스

### A. 국경 · 영토 변화 표현

| 우선 | 게임 | 시각 포인트 | 적용 아이디어 |
|---|---|---|---|
| ★★★ | [WorldBox](https://store.steampowered.com/app/1206560/) | 국경선이 실시간으로 늘고 줄고, 나라가 사라지면 색이 빠짐 | 행정구역 통합 · 분리 시 경계선 페이드 |
| ★★ | [Polity Painter](https://store.steampowered.com/app/4614650/) (2026) | 미니멀한 지도에 국경을 **붓으로 칠하는** 듯한 도구 | 국경이 바뀔 때 "붓으로 칠해지는" 애니메이션 |
| ★★ | [Hegemony](https://store.steampowered.com/app/5199940) (2027 예정) | 3,126개 주(province) · **지도 모드 20종 이상**(정치 · 지형 · 경제 · 종교 · 문화 · 자원) | 지도 모드 목록의 기준. 우리는 5~6개로 시작 |
| ★★ | Victoria 3 · Europa Universalis (Paradox) | 지도 모드 전환, 확대하면 지형 · 축소하면 단색 정치 지도 (줌에 따라 표현이 바뀜) | **줌 레벨별 표현**: 전국 = 시도 색, 확대 = 시군구 · 지형 |
| ★ | [Doodle Empires](https://paletantan.itch.io/doodle-empires) (itch.io) | 낙서 같은 손그림 국경 | 가볍고 친근한 화풍 후보 |

### B. 지형 · 토지 변화 표현

| 우선 | 게임 | 시각 포인트 | 적용 아이디어 |
|---|---|---|---|
| ★★★ | [Terra Nil](https://store.steampowered.com/app/1593030/) | 타일 단위로 생태계가 번짐, 전/후 대비 | 개발 정책 = 회색 번짐, 보전 = 초록 번짐 |
| ★★ | Timberborn · From Dust | 물 · 지형이 물리적으로 바뀜 (댐 → 수몰, 가뭄 → 마름) | 댐 · 간척 정책 시 해안선 · 수면 변화 (3D 지형 2단계) |
| ★★ | [Imagine Earth](https://store.steampowered.com/app/280720/) | 행성 전체가 오염 · 해수면 상승으로 바뀜 | 수십 턴 뒤 해안 시군구 일부가 잠기는 장기 결과 |
| ★ | [Ostriv](https://store.steampowered.com/app/773790/Ostriv/) | 격자 없이 **지형을 따라 자연스럽게** 자라는 마을 | 도시화가 도로 · 강을 따라 퍼지는 표현 |
| ★ | Civilization VII | 시대가 바뀌면 지도도 바뀜(Age Transition), [지도 설계 철학](https://civilization.2k.com/civ-vii/from-the-devs/map-generation/) ("지도는 객관적이지 않다, 목적은 재미") | 10턴마다 "시대 전환" 연출로 지도 전체 변화를 한 번에 보여주기 |

### C. 국민 · 생활 표현

| 우선 | 게임 | 시각 포인트 | 적용 아이디어 |
|---|---|---|---|
| ★★★ | [Workers & Resources: Soviet Republic](https://store.steampowered.com/app/784150/) | 시민 한 명 한 명의 교육 · 직업 · 충성도 · 범죄가 보임 | 시군구 클릭 → 주민 구성(나이 · 직업) 막대 |
| ★★ | Cities: Skylines | 정보 뷰 히트맵 + 시민 SNS 한 줄 | 시민 한 줄 피드 + 히트맵 모드 |
| ★★ | Songs of Syx | 1만 명 넘는 인구가 각자 일정대로 움직이는 **개미떼 같은 군중** | 인구 이동을 작은 점들이 흘러가는 애니메이션으로 |
| ★ | Tropico 6 | 정치 지도 대신 **섬과 거리 수준**에서 국민 생활을 보여줌 | 시군구 확대 시 "거리 수준" 화면 (장기 목표) |

### D. 정치 선택 · 결정 화면 (UI)

| 우선 | 게임 | 시각 포인트 | 적용 아이디어 |
|---|---|---|---|
| ★★★ | Suzerain | 인물 초상 · 문서 · 신문 레이아웃 | 정책 카드 = 결재 서류, 결과 = 신문 1면 |
| ★★ | [Yes, Your Grace](https://www.pcgamer.com/yes-your-grace-review) | 왕좌에서 **청원자가 한 명씩** 찾아옴. 레트로 픽셀 | 매 턴 시군구 대표가 한 명씩 "요청"하러 오는 장면 |
| ★★ | Papers, Please 계열 ([Not Tonight](https://nodal.gg/game/not-tonight-2-1600370) 등) | 책상 위 서류 비교, 제한된 색 · 폰트 | "대통령 책상" UI 컨셉 |
| ★★ | [Beecarbonize](https://store.steampowered.com/app/2486750/Beecarbonize) | 기후를 적으로 한 **카드 전략**. 카드가 육각 칸에 배치됨 | 카드 + 지표 대시보드를 한 화면에 깔끔하게 배치하는 법 |
| ★ | [Rogue State Revolution](https://store.steampowered.com/app/1145340) | 장관 임명, 장관이 너무 인기 있으면 선거에서 교체당함. 절차적 지도로 매판 다름 | 장관 카드 UI, "매판 다른 시작 조건" |
| ★ | [Half-Earth Socialism](https://frnsys.itch.io/half-earth-socialism) ([소스 공개](https://github.com/frnsys/half_earth)) | 실제 기후 모델(HECTOR) 기반, 지구본 + 카드 + 의회 지지율. **웹 기반 · 오픈소스** | 실제 모델을 단순하게 보여주는 UI. 코드가 공개돼 있어 구조 참고 가능 |

### E. 실제 국가를 다루는 지정학 시뮬 (참고만, 복잡도 반면교사)

| 게임 | 메모 |
|---|---|
| [Geo-Political Simulator 5](https://store.steampowered.com/app/3107770/) / 2026 Edition | 나라당 데이터 600개 이상. **너무 복잡하면 어떻게 되는지** 보는 반면교사 |
| [Realpolitiks 3](https://store.steampowered.com/app/2298690/) (2025) | 현대 국가 선택, 국내 · 외교 정치 |
| [Game the Vote 2024](https://store.steampowered.com/app/3326220/) | 미국 지도를 미니게임으로 "차지". 코믹 화풍 → 무거운 주제를 가볍게 푸는 예 |
| [The Election](https://nikugames.itch.io/the-election) · [A Dandy Election](https://dancingdots.itch.io/a-dandy-election) (itch.io) | 짧은 웹 선거 게임. 작은 범위의 프로토타입 참고 |

> **더 찾아볼 곳**: itch.io 태그 [political](https://itch.io/games/tag-political) · [map](https://itch.io/games/platform-web/tag-map) · [gerrymander](https://itch.io/games/tag-gerrymander), 스팀 태그 "Political Sim"([SteamDB](https://steamdb.info/tag/26921)). 한국 배경 정치 시뮬 게임은 검색으로 찾지 못함 → **빈자리 = 우리 게임의 차별점**.

## 1-2. 시각 방향 후보 정리

| 후보 | 느낌 | 참고 | 장점 | 단점 |
|---|---|---|---|---|
| ① 미니멀 데이터 지도 | 단색 면 + 선 + 점 | Mini Motorways, Gerrymap, NYT 지도 | 지금 MapLibre 구조로 바로 가능, 정보가 잘 읽힘 | 밋밋하면 "통계 사이트" 같아짐 |
| ② 고지도 · 손그림 | 종이 질감, 붓 국경 | Fantasy Map Simulator, Polity Painter | 개성 강함, 한국 고지도 느낌으로 차별화 | 실제 데이터와 섞을 때 작업량 많음 |
| ③ 디오라마 | 파스텔 3D 미니어처 | Dorfromantik, Islanders, Townscaper | 지형 · 생활 변화가 "귀엽게" 체감됨 | 3D 필요 → 2단계 이후 |

**제안**: 지금은 ①로 시작하고 색 · 애니메이션(번지는 국경, 색이 퍼지는 토지)에 집중. 시군구를 확대했을 때만 ③ 느낌을 보여주는 건 3D 단계에서 시험.

---

# Part 2. 재미 연구 (어디에 흥미를 느끼는가)

## 2-0. 핵심 결론 7줄

1. 재미의 뿌리는 **자율성 · 유능감 · 관계감**을 느끼게 하는 것 (자기결정이론).
2. 좋은 게임 = **흥미로운 결정의 연속**. 흥미로운 결정은 "미래를 상상하게 만드는" 결정.
3. 선택이 의미 있게 느껴지려면 **도덕적 · 사회적 · 결과적** 성격이 있어야 함.
4. 재미에는 **불확실성**이 필요. 단, 근거 없는 운이 아니라 숨은 정보 · 예상 · 복잡성에서 오는 불확실성.
5. 시뮬레이션은 정교함보다 **플레이어가 스스로 이야기를 읽어 내게(apophenia)** 만드는 게 중요.
6. 사람은 **지연 · 피드백을 잘 못 읽는다** → "늦게 오는 결과(B)"는 그대로 두면 짜증, **보여주면** 재미.
7. 교육용이라고 더 재밌는 건 아님 → "가르치려 들지 말고" 게임으로서 먼저 재밌어야 함.

## 2-1. 연구 · 강연별 정리

| 우선 | 자료 | 핵심 내용 | 우리 게임에 주는 재미 설계 원칙 |
|---|---|---|---|
| ★★★ | [Ryan · Rigby · Przybylski (2006) 〈The Motivational Pull of Video Games〉](https://link.springer.com/content/pdf/10.1007%2Fs11031-006-9051-8.pdf) — Motivation and Emotion | 게임이 끌어당기는 힘은 **자율성(내가 고름) · 유능감(내가 잘함) · 관계감**에서 옴. 4개 연구로 검증 | 자율성: 정답이 여러 개인 선택. 유능감: "내 정책 덕분에 ○○군 인구가 늘었다"를 **눈에 보이게**. 관계감: 이름 있는 주민 · 군수 캐릭터 |
| ★★★ | [Sid Meier — GDC 2012 〈Interesting Decisions〉](https://www.gamedeveloper.com/design/gdc-2012-sid-meier-on-how-to-see-games-as-sets-of-interesting-decisions) · [GDC Vault](https://gdcvault.com/play/1015756/Interesting) | 흥미로운 결정의 유형: **트레이드오프, 단기 vs 장기, 상황에 따라 답이 다름, 개인화**. 결정 후 충분한 피드백 | 카드마다 최소 하나는 **단기 이익 ↔ 장기 비용** 구조 (방향 B). 같은 카드도 지역 상황에 따라 답이 달라야 함 (방향 A) |
| ★★★ | [Iten · Steinemann · Opwis (2018) 〈Choosing to Help Monsters〉](https://researchr.org/publication/ItenSO18) — CHI 2018 | 선택이 의미 있으려면 **도덕적 · 사회적 · 결과적** 성격. 의미 있는 선택은 "감상(appreciation)"을 높임 | 정책 카드 체크리스트: ① 누가 손해 보나(도덕) ② 누구와의 관계가 바뀌나(사회) ③ 지도에 무엇이 남나(결과). 셋 중 둘 이상 없으면 카드에서 뺌 |
| ★★★ | [Tynan Sylvester 〈The Simulation Dream〉](https://www.gamedeveloper.com/design/the-simulation-dream) (RimWorld 개발자) | 시뮬레이션의 핵심은 **apophenia**(무작위에서도 의미 · 의도를 읽어 내는 인간의 경향). 정교한 모델보다 **플레이어 머릿속에 이야기가 생기는** 게 중요 | 복잡한 경제 모델 대신 **읽히는 인과**: "○○군 공장 폐쇄 → 청년 이사 → 옆 군 집값↑". 이걸 시민 한 줄 피드 · 이동 화살표로 보여주면 플레이어가 이야기를 만듦 |
| ★★★ | [Sterman (1989) 〈Misperceptions of Feedback in Dynamic Decision Making〉](https://econpapers.repec.org/RePEc:inm:ormnsc:v:35:y:1989:i:3:p:321-339) — Management Science (맥주 게임) | 사람은 **지연 · 피드백 · 비선형**을 제대로 고려하지 못함. 자기 결정이 만든 결과를 **외부 탓**으로 돌림 | 방향 B의 경고 + 기회. 지연 효과를 숨기기만 하면 "운 나쁨"으로 느낌 → **나비효과 타임라인**으로 "5턴 전 그 선택 때문"을 되짚어 보여줘야 깨달음의 재미가 생김 |
| ★★ | [Costikyan 〈Uncertainty in Games〉](https://mitpressbookstore.mit.edu/book/9780262527538) (MIT Press) | 재미에는 불확실성이 필수. 종류: **숨은 정보, 분석 복잡성, 서사적 기대**, 수행 불확실성 등 | 효과 방향을 숨기고 크기만 보여주기(숨은 정보), 다음 사건 예고(서사적 기대). 순수 랜덤 사건은 최소화 |
| ★★ | [MDA 프레임워크 (Hunicke · LeBlanc · Zubek 2004)](https://users.cs.northwestern.edu/~hunicke/MDA.pdf) | 메커닉 → 다이내믹 → 미학(감정). 재미 8종: 감각 · 판타지 · 서사 · 도전 · 친교 · 발견 · 표현 · 자기만족 | 우리 게임의 목표 미학을 먼저 정하기 추천: **발견**(지도에서 변화 발견) + **서사**(지역 이야기) + **도전**(균형 잡기) |
| ★★ | [Nicole Lazzaro 〈4 Keys to Fun〉](https://aiga.org/inspiration/talks/nicole-lazzaro-games-and-the-four-keys-to-fun-using-emotions-to-create-engaging) | 수백 명 표정 분석 → Hard(도전) · Easy(탐험 · 호기심) · Serious(의미 · 실제 가치) · People(사회) 재미 | 우리 게임은 **Serious Fun**(내가 사는 한국이 바뀜) + **Easy Fun**(지도 구경 · 내 동네 찾기)이 강점. 첫 화면에서 "내 고향 찾기"를 넣으면 바로 흥미 |
| ★★ | [Quantic Foundry 게이머 동기 모델](https://quanticfoundry.com/) (200만 명+ 설문) | 동기 12종 중 **Strategy**(신중한 판단), Completion, Discovery, Story 등. 전략형 대표작: Crusader Kings II, Stellaris | 우리 타깃은 Strategy + Discovery + Story 동기. 반대로 "액션 · 파괴" 동기는 신경 안 써도 됨 |
| ★★ | [Bogost 〈Persuasive Games〉 — 절차적 수사](https://en.wikipedia.org/wiki/Procedural_rhetoric) | 게임은 **규칙(과정) 자체로 주장**을 함. 말이 아니라 시스템이 메시지 | 우리 규칙이 곧 메시지가 됨 → "수도권 집중 정책이 항상 이득"처럼 한쪽으로 치우친 규칙이 되지 않게 주의. 반대로 의도적으로 "지방소멸"을 체험시키는 것도 가능 |
| ★★ | [Wouters 외 (2013) 시리어스 게임 메타분석](https://doi.org/10.1037/a0031311) — J. of Educational Psychology | 시리어스 게임은 학습 효과는 더 높지만 **더 재밌다는 근거는 없음** | "교육용"을 앞세우지 말 것. Daybreak 디자이너들도 "교육용 같지 않게"를 목표로 함 |
| ★★ | [PeaceMaker 연구](https://journals.sagepub.com/doi/10.1177/0894439312453979) (Gonzalez 외 2013) | 분쟁 당사자 역할을 해 보면 **관점 이해(perspective taking)**와 지식이 늘어남 | 지역 갈등(수도권 vs 지방, 도시 vs 농촌)을 양쪽 시점으로 겪게 하는 장치 — "이번 턴은 ○○도지사 입장" |
| ★ | [Neys · Jansz (2010) 〈Political Internet Games〉](https://repub.eur.nl/pub/20828) | 정치 게임 플레이어 80명: 이슈에 대한 **지식 · 의견이 바뀜** | 플레이 후 "내 생각이 바뀌었나?" 질문을 엔딩에 넣는 아이디어 |
| ★ | [Bowman 외 (2012) 〈Toward Visualization for Games〉](https://ieeexplore.ieee.org/document/6165280) — IEEE TVCG | 게임 속 정보 시각화의 **디자인 공간과 패턴** 정리 | 지표 대시보드 · 지도 모드 설계 시 패턴 체크리스트로 사용 |
| ★ | 게임 지도 지도학 연구: [Horbiński 〈Cartography in Video Games〉](https://researchgate.net/profile/Tymoteusz-Horbinski-2/publication/359617536_View_of_Cartography_in_Video_Games_Literature_Review_and_Examples_of_Specifc_Solutions/links/641984aea1b72772e414f8d5/View-of-Cartography-in-Video-Games-Literature-Review-and-Examples-of-Specifc-Solutions.pdf) · [Thorn (2018) 〈How to Play With Maps〉](https://geography.wisc.edu/cartography/projects/StudentTheses/Thorn_2018_HowToPlayWithMaps.pdf) · [KN 저널 (2025)](https://link.springer.com/article/10.1007/s42489-025-00200-5) | 게임 지도는 실제 지도와 달리 **상호작용 · 몰입 · 불완전성(일부러 숨김)**을 가짐 | 지도를 처음부터 다 보여주지 말고 **안개 걷히듯** 정보가 열리는 연출 (예: 조사 정책을 써야 그 지역 민심이 보임) |

> 한국어 연구: 한국게임학회 논문지에 시뮬레이션 게임 몰입 요인 연구(감정이입 · 관심도가 몰입에 영향)가 있으나 정치 · 지도 게임을 직접 다룬 연구는 찾지 못함. [koreascience.kr](https://koreascience.kr/)에서 "시뮬레이션 게임 몰입" 검색으로 추가 조사 가능.

## 2-2. 재미 설계 체크리스트 (연구 → 실천)

카드 · 기능을 만들 때 아래 질문에 답해 본다.

| # | 질문 | 근거 |
|---|---|---|
| 1 | 이 선택에 **정답이 하나**인가? → 그렇다면 고치기 | Sid Meier, Reigns |
| 2 | 단기 이익과 장기 비용이 **둘 다** 있는가? | Sid Meier |
| 3 | 누가 손해 보는지, 누구와의 관계가 바뀌는지, 지도에 뭐가 남는지 보이는가? | Iten 외 (2018) |
| 4 | 결과를 플레이어가 **"내 덕 / 내 탓"**으로 읽을 수 있는가? (외부 탓으로 느끼지 않게) | Sterman, 자기결정이론(유능감) |
| 5 | 플레이어가 결과를 보고 **자기만의 이야기**를 말할 수 있는가? | Sylvester (apophenia) |
| 6 | 불확실성이 **숨은 정보 · 예고**에서 오는가, 순수 랜덤인가? | Costikyan |
| 7 | 한쪽 정답을 **규칙으로 강요**하고 있지 않은가? | Bogost |
| 8 | "가르치는" 느낌이 나는가? → 게임 재미 먼저 | Wouters 외 (2013) |

## 2-3. 1차 조사의 재미 방향 A/B/C와 연결

| 방향 | 연구가 말해 주는 것 | 꼭 넣을 장치 |
|---|---|---|
| A 지역마다 다른 반응 | 관점 이해(PeaceMaker), 상황에 따라 답이 다른 결정(Meier), 발견의 재미(MDA · Lazzaro Easy Fun) | 지역별 반응을 지도 모드로 **발견**하게, "내 고향 찾기" |
| B 늦게 오는 결과 | 사람은 지연을 못 읽음(Sterman) → 그냥 두면 불공정하게 느낌 | **나비효과 타임라인**(되짚기)이 B의 필수 짝꿍 |
| C 사건 중심 선택 | 의미 있는 선택 = 도덕 · 사회 · 결과(Iten), 서사적 기대(Costikyan) | 이름 있는 요청자, 다음 사건 예고 |

**정리**: 연구들을 합치면 "B(늦게 오는 결과)는 단독으로 쓰면 위험, A의 지도 표현 + 되짚기 화면과 같이 쓰면 가장 강력한 재미"라는 결론. 1차 조사의 제안(A 뼈대 + C 입력 + B 반전)과 같은 방향.
