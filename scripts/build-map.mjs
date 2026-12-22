// ─────────────────────────────────────────────
// scripts/build-map.mjs
// 지도 데이터 가공 스크립트 (게임 실행 때가 아니라, 데이터가 바뀔 때만 한 번 돌림)
//
// 하는 일:
//   1) admdongkor 읍면동 경계 원본(약 35MB)을 읽는다
//   2) 경계선을 단순하게 다듬는다 (브라우저에서 가볍게 보이도록)
//   3) 읍면동 → 시군구 → 시도로 합쳐서 topojson 파일 하나로 저장한다
//   4) 읍면동 · 시군구 · 시도 계층 표(어느 동이 어느 시군구 · 시도에 속하는지)를 저장한다
//
// 실행 방법:
//   (1) 원본 받기: 아래 주소의 파일을 data-raw/ 폴더에 저장
//       https://raw.githubusercontent.com/vuski/admdongkor/master/ver20261001/HangJeongDong_ver20261001.geojson
//   (2) npm run build:map
//
// 데이터 출처 (CC BY 4.0, 출처 표시 필수):
//   통계청 통계지리정보서비스(SGIS) 행정동 경계(공공누리 제1유형)를 vuski/admdongkor가 가공
// ─────────────────────────────────────────────

// mapshaper: 지도 경계 단순화 · 합치기 도구 (무료)
import mapshaper from 'mapshaper';
// 파일 읽기/쓰기 도구 (Node.js 기본 기능)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

// 데이터 버전 (admdongkor 폴더 이름의 날짜). 새 버전이 나오면 여기만 바꾸면 됨
const VERSION = '20261001';
// 원본 파일 위치
const INPUT = `data-raw/HangJeongDong_ver${VERSION}.geojson`;
// 결과: 시군구 · 시도 경계 (topojson)
const OUT_TOPO = 'engine/data/korea-admin.topo.json';
// 결과: 읍면동 · 시군구 · 시도 계층 표
const OUT_HIERARCHY = 'engine/data/korea-hierarchy.json';
// 결과: 읍면동 경계 (topojson, 확대 시에만 불러옴)
const OUT_DONG = 'engine/data/korea-dong.topo.json';
// 단순화 정도: 원래 점의 몇 %만 남길지 (작을수록 가볍고 거칠어짐)
const SIMPLIFY = '4%';
// 읍면동 단순화 정도 (크게 확대해서 보므로 조금 더 정밀하게)
const SIMPLIFY_DONG = '6%';

// 원본이 없으면 안내하고 끝내기
if (!existsSync(INPUT)) {
  console.error(`원본 파일이 없습니다: ${INPUT}`); // 오류 안내
  console.error('스크립트 맨 위 "실행 방법"의 주소에서 받아 data-raw/ 폴더에 넣어 주세요.'); // 해결 방법 안내
  process.exit(1); // 실패로 종료
}

// 1) 경계 가공: mapshaper 명령을 한 줄로 이어서 실행
await mapshaper.runCommands([
  `-i ${INPUT} name=dong`, // 읍면동 원본 읽기 (레이어 이름: dong)
  `-simplify ${SIMPLIFY} keep-shapes`, // 경계 단순화 (작은 섬도 사라지지 않게 keep-shapes)
  '-dissolve sgg copy-fields=sggnm,sido,sidonm name=sigungu + target=dong', // 같은 시군구 코드끼리 합쳐 시군구 레이어 만들기
  '-dissolve sido copy-fields=sidonm name=sido + target=dong', // 같은 시도 코드끼리 합쳐 시도 레이어 만들기
  `-o ${OUT_TOPO} format=topojson target=sigungu,sido quantization=100000`, // 시군구 · 시도만 topojson으로 저장 (경계선 공유 구조)
].join(' ')); // 명령들을 공백으로 이어 붙이기

// 1-2) 읍면동 경계 (5단계: 크게 확대했을 때만 따로 불러옴 → 처음 화면 로딩에 영향 없음)
await mapshaper.runCommands([
  `-i ${INPUT} name=dong`, // 읍면동 원본 읽기
  `-simplify ${SIMPLIFY_DONG} keep-shapes`, // 시군구보다 조금 더 정밀하게 단순화
  '-each "code=adm_cd2, sgg=sgg, name=adm_nm.split(\' \').pop()"', // 필요한 속성만 새로 만들기 (코드 · 소속 시군구 · 동 이름)
  '-filter-fields code,sgg,name', // 나머지 속성은 버려서 파일 크기 줄이기
  `-o ${OUT_DONG} format=topojson quantization=100000`, // topojson으로 저장
].join(' ')); // 명령들을 공백으로 이어 붙이기

// 2) 계층 표 만들기: 원본의 속성만 읽어서 정리
const raw = JSON.parse(readFileSync(INPUT, 'utf8')); // 원본 GeoJSON 읽기
const sido = {}; // 시도 코드 → 이름
const sigungu = {}; // 시군구 코드 → { 이름, 시도 코드 }
const dong = {}; // 읍면동 코드 → { 이름, 시군구 코드 }
for (const f of raw.features) {
  const p = f.properties; // 속성 꺼내기
  sido[p.sido] = p.sidonm; // 시도 등록
  sigungu[p.sgg] = { name: p.sggnm, sido: p.sido }; // 시군구 등록
  dong[p.adm_cd2] = { name: p.adm_nm.split(' ').pop(), sigungu: p.sgg }; // 읍면동 등록 (전체 이름에서 마지막 단어만)
}
const hierarchy = { version: VERSION, sido, sigungu, dong }; // 계층 표 묶기
writeFileSync(OUT_HIERARCHY, JSON.stringify(hierarchy)); // 파일로 저장

// 결과 요약 출력
console.log(`시도 ${Object.keys(sido).length}개 · 시군구 ${Object.keys(sigungu).length}개 · 읍면동 ${Object.keys(dong).length}개`); // 개수
console.log(`저장: ${OUT_TOPO}, ${OUT_DONG}, ${OUT_HIERARCHY}`); // 저장 위치
