// ─────────────────────────────────────────────
// engine/world.ts
// 공간 처리: 경계 데이터 읽기, 이웃 지역 찾기, 영토 합치기, 이름표 위치 계산
// 화면에 그리는 코드는 없다 → 데이터만 계산해서 view에 넘겨준다
// 지도 데이터를 바꾸고 싶으면 (시군구, 다른 출처 등) 이 파일만 고치면 된다
// ─────────────────────────────────────────────

// topojson 도구: topology = GeoJSON → 경계선 공유 구조로 변환
import { topology } from 'topojson-server';
// topojson 도구: merge = 지역 합치기, neighbors = 붙어 있는 지역 찾기
import { merge, neighbors } from 'topojson-client';
// topojson 데이터의 타입
import type { GeometryCollection, Polygon as TopoPolygon, MultiPolygon as TopoMultiPolygon } from 'topojson-specification';
// GeoJSON(지도 도형 표준 형식)의 타입
import type { Feature, FeatureCollection, MultiPolygon, Geometry, Position } from 'geojson';
// 대한민국 17개 시도 경계 (통계청 2013 경계, southkorea-maps 공개 자료)
import koreaData from './data/korea-provinces.json';

// 각 지역(시도)이 가진 속성
export interface RegionProps {
  id: string; // 지역 ID (시도 한국어 이름을 그대로 사용, 예: 서울특별시)
  name: string; // 화면에 보일 이름
}

// 지도 위 이름표 하나 (위치 + 글자)
export interface RegionLabel {
  id: string; // 지역 ID
  text: string; // 표시할 글자 (짧은 이름)
  lngLat: [number, number]; // 경도, 위도
  minor: boolean; // true면 작은 지역 (멀리서 볼 때는 이름표 숨김)
}

// 작은 지역(광역시 · 세종): 멀리서 보면 이름표가 겹치므로 숨김 대상 (서울은 수도라 항상 표시)
const MINOR_REGIONS = new Set(['부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시', '울산광역시', '세종특별자치시']);

// engine이 밖에 제공하는 기능 목록
// view와 core는 이 목록만 알면 된다 → 안쪽 구현은 마음대로 바꿔도 됨
export interface World {
  countryName: string; // 나라 이름
  capital: string; // 수도 지역 ID
  ids: string[]; // 모든 지역 ID
  regions: FeatureCollection<Geometry, RegionProps>; // 모든 지역 도형
  labels: RegionLabel[]; // 지역 이름표 목록
  center: [number, number]; // 처음 지도를 볼 중심 위치
  neighborsOf(owned: string[]): string[]; // 내 영토와 붙어 있는(아직 내 것이 아닌) 지역 ID
  territoryShape(owned: string[]): Feature<MultiPolygon>; // 내 영토를 한 덩어리로 합친 도형
}

// 화면에 보일 짧은 이름 (예: 서울특별시 → 서울)
const SHORT_NAMES: Record<string, string> = {
  서울특별시: '서울', 부산광역시: '부산', 대구광역시: '대구', 인천광역시: '인천', // 특별시 · 광역시
  광주광역시: '광주', 대전광역시: '대전', 울산광역시: '울산', 세종특별자치시: '세종', // 광역시 · 특별자치시
  경기도: '경기', 강원도: '강원', 충청북도: '충북', 충청남도: '충남', // 도
  전라북도: '전북', 전라남도: '전남', 경상북도: '경북', 경상남도: '경남', 제주특별자치도: '제주', // 도
};

// 자동 계산한 이름표 위치가 다른 이름과 겹치는 곳만 직접 지정 (경기도는 가운데에 서울이 있음)
const LABEL_OVERRIDES: Record<string, [number, number]> = {
  경기도: [127.35, 37.75], // 서울 동북쪽
};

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
function labelPoint(geom: Geometry): [number, number] {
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
  const raw = koreaData as unknown as FeatureCollection<Geometry, { name: string }>; // JSON을 GeoJSON 타입으로 취급
  const ids = raw.features.map((f) => f.properties.name); // 시도 이름을 ID로 사용
  const indexOf = new Map(ids.map((id, i) => [id, i])); // ID → 배열 번호 찾기용 표

  const topo = topology({ regions: raw }); // GeoJSON → topojson (맞닿은 경계선을 공유하는 구조)
  const geoms = (topo.objects.regions as GeometryCollection).geometries; // 지역별 도형 배열
  const adjacency = neighbors(geoms); // 지역별 "붙어 있는 지역 번호" 목록

  // 각 지역에 id · name 속성 붙이기
  const regions: FeatureCollection<Geometry, RegionProps> = {
    type: 'FeatureCollection', // GeoJSON 형식 표시
    features: raw.features.map((f, i) => ({
      ...f, // 원래 도형 그대로
      properties: { id: ids[i], name: ids[i] }, // 속성만 새로 지정
    })),
  };

  // 이름표 목록 만들기
  const labels: RegionLabel[] = raw.features.map((f, i) => ({
    id: ids[i], // 지역 ID
    text: SHORT_NAMES[ids[i]] ?? ids[i], // 짧은 이름 (없으면 원래 이름)
    lngLat: LABEL_OVERRIDES[ids[i]] ?? labelPoint(f.geometry), // 직접 지정한 위치 또는 자동 계산
    minor: MINOR_REGIONS.has(ids[i]), // 작은 지역 여부
  }));

  return {
    countryName: '대한민국', // 나라 이름
    capital: '서울특별시', // 수도
    ids, // 모든 지역 ID
    regions, // 모든 지역 도형
    labels, // 이름표
    center: [127.8, 36.2], // 남한 중심 근처

    neighborsOf(owned) {
      const mine = new Set(owned); // 내 영토 (빠르게 찾기 위해 Set 사용)
      const result = new Set<string>(); // 이웃 결과 (중복 제거용 Set)
      for (const id of owned) {
        const i = indexOf.get(id); // 지역 번호 찾기
        if (i === undefined) continue; // 모르는 ID면 건너뛰기
        for (const n of adjacency[i]) {
          const nid = ids[n]; // 이웃 지역 ID
          if (!mine.has(nid)) result.add(nid); // 아직 내 것이 아니면 후보에 추가
        }
      }
      return [...result]; // 배열로 바꿔서 반환
    },

    territoryShape(owned) {
      const parts = owned
        .map((id) => indexOf.get(id)) // ID → 번호
        .filter((i): i is number => i !== undefined) // 못 찾은 것 제외
        .map((i) => geoms[i]); // 번호 → 도형
      const shape = merge(topo, parts as Array<TopoPolygon | TopoMultiPolygon>); // 여러 지역을 하나로 합침 (사이 경계선이 사라짐)
      return { type: 'Feature', geometry: shape, properties: {} }; // GeoJSON Feature로 감싸서 반환
    },
  };
}
