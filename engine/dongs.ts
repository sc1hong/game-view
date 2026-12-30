// ─────────────────────────────────────────────
// engine/dongs.ts
// 읍면동 경계 (5단계): 크게 확대했을 때만 따로 불러온다 (약 1MB → 처음 화면을 느리게 하지 않게)
// 데이터: 통계청 SGIS 행정동 경계(공공누리 제1유형) → vuski/admdongkor 가공(CC BY 4.0) → scripts/build-map.mjs
// ─────────────────────────────────────────────

// topojson 도구: topojson → GeoJSON 변환
import { feature } from 'topojson-client';
// topojson 데이터의 타입
import type { Topology, GeometryCollection } from 'topojson-specification';
// GeoJSON 타입
import type { FeatureCollection, Geometry } from 'geojson';
// 이름표 위치 계산 도구 (world.ts와 같은 방식)
import { labelPoint } from './world';

// 읍면동 하나의 속성
export interface DongProps {
  id: string; // 읍면동 코드 (adm_cd2, 10자리)
  name: string; // 읍면동 이름 (예: 사직동)
  sgg: string; // 소속 시군구 코드
}

// 불러온 읍면동 데이터 묶음
export interface DongLayer {
  dongs: FeatureCollection<Geometry, DongProps>; // 읍면동 도형
  labelOf(id: string): [number, number] | undefined; // 읍면동 이름표 위치
}

// 한 번 불러오면 다시 받지 않도록 기억해 둘 자리
let cache: Promise<DongLayer> | null = null;

// 읍면동 데이터 불러오기 (처음 부를 때만 실제로 파일을 받음)
export function loadDongs(): Promise<DongLayer> {
  cache ??= import('./data/korea-dong.topo.json').then((mod) => {
    const topo = (mod.default ?? mod) as unknown as Topology; // JSON을 topojson 타입으로 취급
    const obj = topo.objects.dong as GeometryCollection<{ code: string; sgg: string; name: string }>; // 읍면동 레이어
    const fc = feature(topo, obj) as FeatureCollection<Geometry, { code: string; sgg: string; name: string }>; // topojson → GeoJSON
    const dongs: FeatureCollection<Geometry, DongProps> = {
      type: 'FeatureCollection', // GeoJSON 형식 표시
      features: fc.features.map((f) => ({ ...f, properties: { id: f.properties.code, name: f.properties.name, sgg: f.properties.sgg } })), // 속성 이름 정리
    };
    const labels = new Map(dongs.features.map((f) => [f.properties.id, labelPoint(f.geometry)])); // 코드 → 이름표 위치
    return { dongs, labelOf: (id: string) => labels.get(id) }; // 데이터 묶음 반환
  });
  return cache; // 불러오는 중이거나 이미 불러온 결과
}
