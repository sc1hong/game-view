# 웹 프로토타입 코드 설명

> 작성: sjlee · v0.1 2026-12-15 / v0.2 2026-12-22

## 0. 버전 기록

| 버전 | 날짜 | 내용 |
|---|---|---|
| v0.1 | 2026-12-15 | 세계지도 · 나라 단위 · 정책 카드 5장 |
| v0.2 | 2026-12-22 | **한국 17개 시도**로 교체, 주변국(동아시아) 배경 표시, **위성 지도 전환**, 한국어 이름표, 분리 독립 / 재통합 규칙 |

## 1. 무엇을 하는 프로토타입인가 (v0.2)

1. **대한민국 17개 시도 전체**를 가진 지도자로 시작한다. 수도는 서울.
2. 오른쪽에서 **정책 카드**를 고르면 1턴(1년)이 지나고 지표가 바뀐다.
3. 바뀐 결과가 **지도에 보인다.**
   - 내 영토 색 = 생활 만족도 (빨강 0 → 노랑 50 → 초록 100)
   - 생활 만족도 25 미만 → 수도를 뺀 시도 하나가 **분리 독립** (국경이 줄어듦)
   - **재통합 협상** 성공 (경제 60 · 지지율 50 이상) → 독립했던 이웃 시도가 돌아옴
   - 연보라색 지역 = 지금 재통합을 시도할 수 있는 독립 지역
4. 주변국(북한 · 중국 · 일본 · 러시아 · 몽골 · 대만)은 회색 배경으로 보이기만 한다 (게임 대상 아님).
5. 지도 오른쪽 위 버튼으로 **민무늬 ↔ 위성 지도** 전환.
6. 멀리서 볼 때는 광역시 이름표를 숨기고, 확대하면 보인다.

## 2. 실행 방법

```bash
npm install
```

```bash
npm run dev
```

터미널에 나온 주소(보통 `http://localhost:5173`)를 브라우저에서 연다.

## 3. 파일 구조와 역할

```
game-view/
├── index.html              첫 화면 틀 (지도 자리 + 패널 자리)
├── package.json            사용하는 라이브러리 목록, 실행 명령
├── tsconfig.json           TypeScript 설정
├── core/                   게임 규칙 (지도 · 화면을 모름)
│   ├── types.ts            데이터 모양 정의 (지표, 상태, 정책)
│   ├── policies.ts         정책 카드 목록 · 숫자 (밸런스 조정은 여기)
│   └── game.ts             정책 실행 → 지표 계산 → 독립/재통합 처리
├── engine/                 공간 처리 (그리지 않고 계산만)
│   ├── world.ts            한국 시도: 경계 읽기, 이웃 찾기, 영토 합치기, 이름표 위치
│   ├── context.ts          주변국 배경: 동아시아 나라만 골라내기, 한국어 이름
│   └── data/
│       └── korea-provinces.json   시도 경계 (통계청 2013, southkorea-maps)
└── view/                   화면
    ├── main.ts             시작점: core · engine · view 연결, 위성 지도 버튼
    ├── map.ts              지도 그리기 (MapLibre), 배경 지도 전환, 이름표
    ├── panel.ts            지표 막대 · 카드 · 기록
    └── style.css           화면 꾸미기
```

## 4. 데이터 흐름

```
[카드 클릭] view/panel.ts
     ↓ 정책 ID
[연결]      view/main.ts ──→ engine.neighborsOf()  "독립한 이웃이 누구?"
     ↓ 상태 + 정책 ID + 이웃 목록
[계산]      core/game.ts applyPolicy()  → 새 상태 + 사건 기록 + 얻은/잃은 지역
     ↓
[공간]      engine.territoryShape()  → 내 영토를 한 덩어리 도형으로 합침
     ↓
[그리기]    view/map.ts setTerritory() / setCandidates()  +  view/panel.ts
```

## 5. 바꾸기 쉽게 만든 부분

| 바꾸고 싶은 것 | 고칠 곳 | 다른 곳 |
|---|---|---|
| 정책 추가 · 숫자 조정 | `core/policies.ts` | 그대로 |
| 경계 데이터 교체 (시군구, admdongkor 등) | `engine/world.ts` + `engine/data/` | 그대로 (`World` 기능 목록만 유지) |
| 보여줄 주변국 · 이름표 위치 | `engine/context.ts`의 `NEIGHBORS` 표 | 그대로 |
| 위성 지도 → 브이월드 등 | `view/map.ts`의 `SATELLITE` 설정 | 그대로 |
| 2D → 3D, 다른 지도 라이브러리, 게임엔진 | `view/map.ts` | 그대로 (`MapView` 기능 목록만 유지) |
| 게임엔진으로 이식 | `core/`를 그대로 옮기거나 같은 규칙으로 번역 | |

핵심 약속 두 개:
- **`World`** (engine/world.ts): `countryName`, `capital`, `ids`, `regions`, `labels`, `center`, `neighborsOf()`, `territoryShape()`
- **`MapView`** (view/map.ts): `setContext()`, `setRegions()`, `setLabels()`, `setTerritory()`, `setCandidates()`, `setBasemap()`, `onRegionClick()`

## 6. 사용한 무료 도구 · 데이터

| 이름 | 용도 | 라이선스 |
|---|---|---|
| MapLibre GL JS | 지도 그리기 | BSD-3 (무료) |
| southkorea-maps (통계청 2013 경계) | 한국 17개 시도 경계 | 통계청 공개 자료 기반 |
| world-atlas | Natural Earth 주변국 국경 (50m 축척) | ISC / 데이터는 공공 도메인 |
| Sentinel-2 cloudless 2020 (EOX) | 위성 지도 (해상도 10m, 키 불필요) | CC BY-NC-SA 4.0 (**비상업용**, 출처 표시 필수) |
| topojson-server / topojson-client | 이웃 찾기 · 영토 합치기 | ISC (무료) |
| Vite | 개발 서버 | MIT (무료) |
| TypeScript | 언어 | Apache-2.0 (무료) |

## 7. 위성 지도(정사영상) 메모

- 위성 지도는 직접 긁어오는 게 아니라 **타일 서비스 주소**를 MapLibre에 알려주면 화면에 보이는 부분만 알아서 불러온다.
- 지금: **EOX Sentinel-2** (10m, 전국 단위로 보기 좋음, 키 불필요, 비상업용).
- 나중: **브이월드 (국토교통부)** 항공영상 — 수십 cm 해상도(건물까지 보임). 무료지만 회원가입 후 **API 키** 발급 필요 → `view/map.ts`의 `SATELLITE`만 바꾸면 됨.
- 상업화할 경우 위성 지도 라이선스를 다시 확인해야 함.

## 8. 한계 (다음에 할 것)

- 경계 데이터가 2013년 기준 (강원 · 전북 특별자치도 명칭 변경 전) → admdongkor 등 최신 데이터로 교체 (`docs/research/references.md` 참고)
- 국민 생활이 숫자 하나, 모든 시도가 같은 반응 → 지역별 인구 · 소득 · 반응 차이 (재미 방향 A)
- 분리 독립이 조건만 맞으면 매 턴 일어남 → 밸런스 조정 필요
- 사건(재난, 선거 등) 없음 → 사건 카드 추가 (재미 방향 C)
- 지형 변화 표현 없음
