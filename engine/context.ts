// ─────────────────────────────────────────────
// engine/context.ts
// 주변국(동아시아) 배경 데이터: 게임 대상은 아니고 지도에 "보이기만" 하는 나라들
// 보여줄 나라를 바꾸려면 아래 NEIGHBORS 표만 고치면 된다
// ─────────────────────────────────────────────

// topojson 도구: feature = topojson → GeoJSON 변환
import { feature } from 'topojson-client';
// topojson 데이터의 타입
import type { Topology, GeometryCollection } from 'topojson-specification';
// GeoJSON 타입
import type { FeatureCollection, Geometry } from 'geojson';
// Natural Earth 세계 국경 (1:5천만 축척, 공공 도메인 데이터)
import worldData from 'world-atlas/countries-50m.json';

// 주변국 속성
export interface ContextProps {
  id: string; // 나라 영어 이름 (데이터에 적힌 이름)
  name: string; // 한국어 이름
}

// 주변국 이름표
export interface ContextLabel {
  id: string; // 나라 ID
  text: string; // 표시할 한국어 이름
  lngLat: [number, number]; // 이름표 위치 (경도, 위도)
}

// 주변국 배경 데이터 묶음
export interface ContextMap {
  countries: FeatureCollection<Geometry, ContextProps>; // 주변국 도형 (북한 제외)
  north: FeatureCollection<Geometry, ContextProps>; // 북한 도형 (별도 레이어: 나중에 정보 안개 · 특구 · 국경 변화 표현용)
  labels: ContextLabel[]; // 주변국 이름표 (북한 포함)
}

// 북한은 회색 배경이 아니라 따로 다룬다 (데이터 속 영어 이름)
const NORTH_ID = 'North Korea';

// 보여줄 주변국: 데이터 속 영어 이름 → 한국어 이름, 이름표 위치
// (남한은 engine/world.ts의 시도 데이터로 그리므로 여기서는 빼놓음)
const NEIGHBORS: Record<string, { name: string; label: [number, number] }> = {
  'North Korea': { name: '북한', label: [126.8, 40.1] }, // 북한
  China: { name: '중국', label: [121.5, 41.8] }, // 중국 (랴오닝 쪽, 한국 중심 화면에서 보이는 위치)
  Japan: { name: '일본', label: [136.0, 36.0] }, // 일본 (혼슈)
  Russia: { name: '러시아', label: [134.5, 45.5] }, // 러시아 (연해주)
  Mongolia: { name: '몽골', label: [105.0, 46.5] }, // 몽골
  Taiwan: { name: '대만', label: [121.0, 23.7] }, // 대만
};

// 세계 데이터에서 주변국만 골라 배경 데이터를 만든다
export function createContext(): ContextMap {
  const topo = worldData as unknown as Topology; // JSON을 topojson 타입으로 취급
  const all = feature(topo, topo.objects.countries as GeometryCollection) as FeatureCollection<Geometry, { name: string }>; // 세계 전체 → GeoJSON

  const picked = all.features
    .filter((f) => f.properties.name in NEIGHBORS) // 주변국 표에 있는 나라만 남기기
    .map((f) => ({
      ...f, // 원래 도형 그대로
      properties: { id: f.properties.name, name: NEIGHBORS[f.properties.name].name }, // 한국어 이름 붙이기
    }));

  // 북한 / 나머지 주변국 나누기
  const countries: FeatureCollection<Geometry, ContextProps> = { type: 'FeatureCollection', features: picked.filter((f) => f.properties.id !== NORTH_ID) }; // 북한 제외
  const north: FeatureCollection<Geometry, ContextProps> = { type: 'FeatureCollection', features: picked.filter((f) => f.properties.id === NORTH_ID) }; // 북한만

  const labels: ContextLabel[] = Object.entries(NEIGHBORS).map(([id, n]) => ({
    id, // 나라 ID
    text: n.name, // 한국어 이름
    lngLat: n.label, // 이름표 위치
  }));

  return { countries, north, labels }; // 배경 데이터 반환
}
