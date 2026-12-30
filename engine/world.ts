// ─────────────────────────────────────────────
// engine/world.ts
// 공간 처리: 시도 · 시군구 경계 읽기, 이웃 지역 찾기, 영토 합치기, 이름표 위치 계산
// 화면에 그리는 코드는 없다 → 데이터만 계산해서 view에 넘겨준다
//
// 단위 정리:
//   - 시도   = 게임 규칙 단위 (분리 독립 · 재통합은 지금은 시도 단위)
//   - 시군구 = 지도에 보이고 클릭하는 단위 (클릭하면 소속 시도도 함께 선택)
//   - 읍면동 = 계층 표에만 있음 (engine/hierarchy.ts, 나중에 확대 시 표시)
//
// 데이터: 통계청 SGIS 행정동 경계(공공누리 제1유형) → vuski/admdongkor 가공(CC BY 4.0)
//         → scripts/build-map.mjs로 단순화 · 합산
// ─────────────────────────────────────────────

// topojson 도구: feature = topojson → GeoJSON, merge = 합치기, neighbors = 이웃 찾기
import { feature, merge, neighbors } from 'topojson-client';
// topojson 데이터의 타입
import type { Topology, GeometryCollection, Polygon as TopoPolygon, MultiPolygon as TopoMultiPolygon } from 'topojson-specification';
// GeoJSON(지도 도형 표준 형식)의 타입
import type { Feature, FeatureCollection, MultiPolygon, Geometry, Position } from 'geojson';
// 시군구 · 시도 경계 (scripts/build-map.mjs가 만든 파일)
import adminData from './data/korea-admin.topo.json';
// 행정구역 계층 (읍면동 → 시군구 → 시도)
import { createHierarchy, type Hierarchy } from './hierarchy';
// 지역 유형 태그 (임시 목록)
import { tagsFor, subtypeFor, type Tag, type Subtype } from './tags';

// 시도(게임 규칙 단위)의 속성
export interface RegionProps {
  id: string; // 시도 ID (시도 이름, 예: 서울특별시)
  name: string; // 화면에 보일 이름
}

// 시군구(지도 클릭 단위)의 속성
export interface UnitProps {
  id: string; // 시군구 코드 (예: 11110). 이름은 겹칠 수 있어서(중구 등) 코드로 구분
  name: string; // 시군구 이름 (예: 종로구)
  fullName: string; // 시도 + 시군구 (예: 서울특별시 종로구)
  sido: string; // 소속 시도 ID (시도 이름)
  border: boolean; // 접경 지역 여부 (북한과 맞닿은 지역)
  tags: Tag[]; // 지역 유형 태그 (X-02, 임시 목록)
  subtype: Subtype | null; // 농어촌 하위 유형 (섬 · 어촌 · 산촌 · 농촌, 농어촌이 아니면 null)
}

// 지도 위 이름표 하나 (위치 + 글자)
export interface RegionLabel {
  id: string; // 지역 ID
  text: string; // 표시할 글자 (짧은 이름)
  lngLat: [number, number]; // 경도, 위도
  minor: boolean; // true면 작은 지역 (멀리서 볼 때는 이름표 숨김)
}

// engine이 밖에 제공하는 기능 목록
// view와 core는 이 목록만 알면 된다 → 안쪽 구현은 마음대로 바꿔도 됨
export interface World {
  countryName: string; // 나라 이름
  capital: string; // 수도 지역 ID
  ids: string[]; // 모든 시도 ID
  unitIds: string[]; // 모든 시군구 코드
  regions: FeatureCollection<Geometry, RegionProps>; // 시도 도형
  units: FeatureCollection<Geometry, UnitProps>; // 시군구 도형
  labels: RegionLabel[]; // 시도 이름표
  unitLabels: RegionLabel[]; // 시군구 이름표 (확대했을 때만 보임)
  center: [number, number]; // 처음 지도를 볼 중심 위치
  hierarchy: Hierarchy; // 읍면동 → 시군구 → 시도 계층
  unit(id: string): UnitProps | undefined; // 시군구 코드 → 속성
  unitNeighbors(id: string): string[]; // 시군구 코드 → 맞닿은 시군구 코드 목록 (시위 확산 · 님비 피해 범위용)
  neighborsOf(owned: string[]): string[]; // 내 영토와 붙어 있는(아직 내 것이 아닌) 시도 ID
  territoryShape(owned: string[]): Feature<MultiPolygon>; // 내 영토(시도들)를 한 덩어리로 합친 도형
}

// 화면에 보일 짧은 시도 이름
const SHORT_NAMES: Record<string, string> = {
  서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', // 특별시 · 광역시
  대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', // 광역시 · 특별자치시
  전남광주통합특별시: '전남광주', // 2026 통합특별시
  경기도: '경기', 강원특별자치도: '강원', 충청북도: '충북', 충청남도: '충남', // 도
  전북특별자치도: '전북', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주', // 도
};

// 작은 시도(광역시 · 세종): 멀리서 보면 이름표가 겹치므로 숨김 대상 (서울은 수도라 항상 표시)
const MINOR_REGIONS = new Set(['부산광역시', '대구광역시', '인천광역시', '대전광역시', '울산광역시', '세종특별자치시']);

// 자동 계산한 이름표 위치가 다른 이름과 겹치는 곳만 직접 지정 (경기도는 가운데에 서울이 있음)
const LABEL_OVERRIDES: Record<string, [number, number]> = {
  경기도: [127.35, 37.75], // 서울 동북쪽
};

// 접경 지역 = 「접경지역 지원 특별법」 지정 17개 시군 (근거: docs/research/region-dilemmas.md 4장)
//   DMZ · NLL 인접 10곳 + 대통령령 5곳(고양 · 양주 · 동두천 · 포천 · 춘천) + 2024년 추가 2곳(가평 · 속초)
//   고양시는 데이터에서 구 3개로 나뉘어 있어 시군구 단위로는 19곳
// 키 = "시도 이름 시군구 이름"
const BORDER_UNITS = new Set([
  '인천광역시 강화군', '인천광역시 옹진군', // 인천 (DMZ · NLL 인접)
  '경기도 김포시', '경기도 파주시', '경기도 연천군', // 경기 (DMZ 인접)
  '강원특별자치도 철원군', '강원특별자치도 화천군', '강원특별자치도 양구군', '강원특별자치도 인제군', '강원특별자치도 고성군', // 강원 (DMZ 인접)
  '경기도 고양시덕양구', '경기도 고양시일산동구', '경기도 고양시일산서구', '경기도 양주시', '경기도 동두천시', '경기도 포천시', '강원특별자치도 춘천시', // 대통령령 5곳 (고양은 구 3개)
  '경기도 가평군', '강원특별자치도 속초시', // 2024년 추가 2곳
]);

// 고리(ring) 하나의 넓이와 무게중심 계산 (신발끈 공식)
function ringCentroid(ring: Position[]): { area: number; x: number; y: number } {
  let a = 0, cx = 0, cy = 0; // 넓이, 중심 x, 중심 y 누적값
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i]; // 현재 점
    const [x2, y2] = ring[i + 1]; // 다음 점
    const f = x1 * y2 - x2 * y1; // 두 점이 만드는 삼각형 넓이의 2배
    a += f; // 넓이 누적
    cx += (x1 + x2) * f; // x 중심 누적
    cy += (y1 + y2) * f; // y 중심 누적
  }
  a /= 2; // 실제 넓이 (부호 포함)
  return { area: Math.abs(a), x: cx / (6 * a), y: cy / (6 * a) }; // 넓이와 중심 반환
}

// 지역 도형에서 이름표 위치 구하기 (가장 큰 덩어리의 무게중심)
export function labelPoint(geom: Geometry): [number, number] {
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : []; // 폴리곤 목록으로 통일
  let best = { area: -1, x: 0, y: 0 }; // 가장 큰 덩어리 기록
  for (const p of polys) {
    const c = ringCentroid(p[0]); // 바깥 테두리만 사용
    if (c.area > best.area) best = c; // 더 크면 교체
  }
  return [best.x, best.y]; // 경도, 위도
}

// 한국 데이터를 읽어서 World 기능을 만든다
export function createWorld(): World {
  const topo = adminData as unknown as Topology; // JSON을 topojson 타입으로 취급
  const hierarchy = createHierarchy(); // 계층 표 준비

  // ── 시도 (게임 규칙 단위) ──
  const sidoObj = topo.objects.sido as GeometryCollection<{ sido: string; sidonm: string }>; // 시도 레이어
  const sidoGeoms = sidoObj.geometries; // 시도별 도형
  const ids = sidoGeoms.map((g) => (g.properties as { sidonm: string }).sidonm); // 시도 이름을 ID로 사용
  const indexOf = new Map(ids.map((id, i) => [id, i])); // ID → 배열 번호 찾기용 표
  const adjacency = neighbors(sidoGeoms); // 시도별 "붙어 있는 시도 번호" 목록
  const sidoFc = feature(topo, sidoObj) as FeatureCollection<Geometry, { sidonm: string }>; // topojson → GeoJSON

  const regions: FeatureCollection<Geometry, RegionProps> = {
    type: 'FeatureCollection', // GeoJSON 형식 표시
    features: sidoFc.features.map((f, i) => ({ ...f, properties: { id: ids[i], name: ids[i] } })), // id · name 붙이기
  };
  const labels: RegionLabel[] = sidoFc.features.map((f, i) => ({
    id: ids[i], // 시도 ID
    text: SHORT_NAMES[ids[i]] ?? ids[i], // 짧은 이름 (없으면 원래 이름)
    lngLat: LABEL_OVERRIDES[ids[i]] ?? labelPoint(f.geometry), // 직접 지정한 위치 또는 자동 계산
    minor: MINOR_REGIONS.has(ids[i]), // 작은 시도 여부
  }));

  // ── 시군구 (지도 클릭 단위) ──
  const sggObj = topo.objects.sigungu as GeometryCollection<{ sgg: string; sggnm: string; sidonm: string }>; // 시군구 레이어
  const sggFc = feature(topo, sggObj) as FeatureCollection<Geometry, { sgg: string; sggnm: string; sidonm: string }>; // topojson → GeoJSON
  const units: FeatureCollection<Geometry, UnitProps> = {
    type: 'FeatureCollection', // GeoJSON 형식 표시
    features: sggFc.features.map((f) => {
      const p = f.properties; // 원래 속성
      const fullName = `${p.sidonm} ${p.sggnm}`; // 시도 + 시군구 이름
      const border = BORDER_UNITS.has(fullName); // 접경 여부
      const tags = tagsFor(fullName, p.sidonm, p.sggnm, border); // 지역 유형 태그
      const subtype = subtypeFor(p.sidonm, p.sggnm, tags); // 농어촌 하위 유형
      return { ...f, properties: { id: p.sgg, name: p.sggnm, fullName, sido: p.sidonm, border, tags, subtype } }; // 새 속성 (농어촌 하위 유형 포함)
    }),
  };
  const unitById = new Map(units.features.map((f) => [f.properties.id, f.properties])); // 코드 → 속성 찾기용 표
  const sggIds = sggObj.geometries.map((g) => (g.properties as { sgg: string }).sgg); // 시군구 코드 (topojson 순서)
  const sggAdj = neighbors(sggObj.geometries); // 시군구별 맞닿은 시군구 번호
  const unitNeighborMap = new Map(sggIds.map((id, i) => [id, sggAdj[i].map((j) => sggIds[j])])); // 코드 → 이웃 코드 목록
  const unitLabels: RegionLabel[] = units.features.map((f) => ({
    id: f.properties.id, // 시군구 코드
    text: f.properties.name.replace(/^(.+시)(.+구)$/, '$2'), // "수원시장안구" → "장안구" (일반구는 구 이름만)
    lngLat: labelPoint(f.geometry), // 자동 계산 위치
    minor: true, // 시군구 이름표는 확대했을 때만
  }));

  return {
    countryName: '대한민국', // 나라 이름
    capital: '서울특별시', // 수도
    ids, // 모든 시도 ID
    unitIds: units.features.map((f) => f.properties.id), // 모든 시군구 코드
    regions, // 시도 도형
    units, // 시군구 도형
    labels, // 시도 이름표
    unitLabels, // 시군구 이름표
    center: [127.8, 36.2], // 남한 중심 근처
    hierarchy, // 계층
    unit: (id) => unitById.get(id), // 시군구 속성 찾기
    unitNeighbors: (id) => unitNeighborMap.get(id) ?? [], // 맞닿은 시군구 찾기

    neighborsOf(owned) {
      const mine = new Set(owned); // 내 영토 (빠르게 찾기 위해 Set 사용)
      const result = new Set<string>(); // 이웃 결과 (중복 제거용 Set)
      for (const id of owned) {
        const i = indexOf.get(id); // 시도 번호 찾기
        if (i === undefined) continue; // 모르는 ID면 건너뛰기
        for (const n of adjacency[i]) {
          const nid = ids[n]; // 이웃 시도 ID
          if (!mine.has(nid)) result.add(nid); // 아직 내 것이 아니면 후보에 추가
        }
      }
      return [...result]; // 배열로 바꿔서 반환
    },

    territoryShape(owned) {
      const parts = owned
        .map((id) => indexOf.get(id)) // ID → 번호
        .filter((i): i is number => i !== undefined) // 못 찾은 것 제외
        .map((i) => sidoGeoms[i]); // 번호 → 도형
      const shape = merge(topo, parts as Array<TopoPolygon | TopoMultiPolygon>); // 여러 시도를 하나로 합침 (사이 경계선이 사라짐)
      return { type: 'Feature', geometry: shape, properties: {} }; // GeoJSON Feature로 감싸서 반환
    },
  };
}
