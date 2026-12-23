// ─────────────────────────────────────────────
// engine/transit.ts
// 교통 데이터 (scripts/build-transit.mjs 결과)
//   기본 노선도: engine/data/transit.json (역 1,127 · 노선 54) — OpenStreetMap(ODbL) + 한국철도공사 역 위치
//   버스정류장: bus-density.json (시군구 · 읍면동별 수 + 면적) · bus-stops.json (확대용 점, 크게 확대할 때만 불러옴)
//   하는 일: ① 시군구별 역 수 · 정류장 밀도 (core 규칙용) ② 가까운 노선 찾기 (지하철역 설치)
//           ③ 기본 노선도 + 내 판의 변경분을 합쳐 지도용 GeoJSON 만들기 ④ 노선도 내보내기 (GeoJSON → QGIS에서 SHP로 저장 가능)
// ─────────────────────────────────────────────

// 필요한 타입 · 데이터 가져오기
import type { FeatureCollection, Feature, LineString, Point } from 'geojson';
import type { TransitStation, TransitLine, TransitEdit } from '../core/transit';
import transitData from './data/transit.json';
import busData from './data/bus-density.json';

// 기본 노선도
const BASE = transitData as unknown as { source: string; stations: (TransitStation & { dong: string | null })[]; lines: TransitLine[] };
// 버스정류장 수 · 면적
const BUS = busData as unknown as { source: string; bySgg: Record<string, number>; byDong: Record<string, number>; area: Record<string, number>; dongArea: Record<string, number> };

// 출처 (지도 아래 표시)
export const TRANSIT_ATTRIBUTION = '노선 · 역: <a href="https://www.openstreetmap.org/copyright" target="_blank">© OpenStreetMap contributors</a> (ODbL) · 한국철도공사 역 위치 · 버스정류장: 국토교통부 (공공데이터포털)';

// 역 ID → 역
const stationById = new Map(BASE.stations.map((s) => [s.id, s]));
// 시군구 → 역 수
const countByUnit = new Map<string, { metro: number; rail: number }>();
for (const s of BASE.stations) {
  const c = countByUnit.get(s.unit) ?? { metro: 0, rail: 0 }; // 지금까지 수
  if (s.kinds.includes('metro')) c.metro++; // 도시 · 광역철도역
  if (s.kinds.includes('rail')) c.rail++; // 기차역
  countByUnit.set(s.unit, c); // 저장
}

// 시군구 안 실제 역 수
export const stationsIn = (unit: string) => countByUnit.get(unit) ?? { metro: 0, rail: 0 };
// 버스정류장 수 (시군구)
export const busStopsIn = (unit: string) => BUS.bySgg[unit] ?? 0;
// 버스정류장 밀도 (곳/km², 데이터가 없는 시군구는 null — 버스정보시스템이 연계 안 된 곳)
export const busDensity = (unit: string) => (BUS.bySgg[unit] && BUS.area[unit] ? Math.round((BUS.bySgg[unit] / BUS.area[unit]) * 10) / 10 : null);
// 시군구를 지나는 노선 이름들 (지역 현황 · 선택 상자용)
export function linesIn(unit: string, edit?: TransitEdit): string[] {
  const ids = new Set([...BASE.stations, ...(edit?.stations ?? [])].filter((s) => s.unit === unit).flatMap((s) => s.lines)); // 노선 ID
  return [...BASE.lines, ...(edit?.lines ?? [])].filter((l) => ids.has(l.id)).map((l) => l.short && /^\d+$/.test(l.short) ? `${l.short}호선` : l.name); // 짧은 이름
}

// 두 점 사이 거리 (km, 근사)
const km = (a: [number, number], b: [number, number]) => { const k = Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180); return Math.hypot((a[0] - b[0]) * k, a[1] - b[1]) * 111.32; };

// 가까운 노선 찾기 (지하철역 설치용): 도시 · 광역철도 노선마다 가장 가까운 역 → 가까운 순 n개 (maxKm 안)
export function nearestLines(at: [number, number], edit: TransitEdit | undefined, n = 3, maxKm = 15): { line: TransitLine; station: TransitStation; km: number }[] {
  const all = allStations(edit).filter((s) => s.kinds.includes('metro')); // 도시 · 광역철도역 (내가 지은 역 포함)
  const best = new Map<string, { station: TransitStation; km: number }>(); // 노선 → 가장 가까운 역
  for (const s of all) {
    const d = km(at, [s.lon, s.lat]); // 거리
    if (d > maxKm) continue; // 너무 멂
    for (const l of s.lines) { const b = best.get(l); if (!b || d < b.km) best.set(l, { station: s, km: d }); } // 노선마다 최단
  }
  const lines = new Map([...BASE.lines, ...(edit?.lines ?? [])].map((l) => [l.id, l])); // 노선 ID → 노선
  return [...best.entries()].map(([id, b]) => ({ line: lines.get(id)!, ...b })).filter((x) => x.line && x.line.kind === 'metro').sort((a, b) => a.km - b.km).slice(0, n); // 가까운 순
}

// 역 전체 (기본 + 내가 놓은 역)
function allStations(edit?: TransitEdit): (TransitStation & { status?: 'build' | 'done' })[] {
  return [...BASE.stations, ...(edit?.stations ?? [])]; // 합치기
}

// 지도용 노선 GeoJSON (기본 노선 = 역 순서대로 이은 선, 내 변경분 = 구간마다 선, 공사 중은 status 'build')
export function transitLinesGeo(edit?: TransitEdit): FeatureCollection<LineString, { id: string; name: string; kind: string; color: string; status: string; mine: boolean }> {
  const pos = new Map(allStations(edit).map((s) => [s.id, [s.lon, s.lat] as [number, number]])); // 역 위치
  const feats: Feature<LineString, { id: string; name: string; kind: string; color: string; status: string; mine: boolean }>[] = BASE.lines.map((l) => ({
    type: 'Feature', properties: { id: l.id, name: l.name, kind: l.kind, color: l.color, status: 'done', mine: false }, // 기본 노선
    geometry: { type: 'LineString', coordinates: l.stations.map((id) => pos.get(id)!).filter(Boolean) }, // 역 순서대로
  }));
  const lineOf = new Map([...BASE.lines, ...(edit?.lines ?? [])].map((l) => [l.id, l])); // 노선 찾기
  for (const k of edit?.links ?? []) { // 이은 구간
    const a = pos.get(k.from), b = pos.get(k.to); // 두 끝
    const l = lineOf.get(k.line); // 노선
    if (a && b && l) feats.push({ type: 'Feature', properties: { id: `${k.line}:${k.to}`, name: l.name, kind: 'metro', color: l.color, status: k.status, mine: true }, geometry: { type: 'LineString', coordinates: [a, b] } }); // 내 구간
  }
  for (const l of edit?.lines ?? []) if (l.stations.length >= 2) feats.push({ type: 'Feature', properties: { id: l.id, name: l.name, kind: 'metro', color: l.color, status: 'done', mine: true }, geometry: { type: 'LineString', coordinates: l.stations.map((id) => pos.get(id)!).filter(Boolean) } }); // 내가 만든 노선 (역 2개 이상)
  return { type: 'FeatureCollection', features: feats }; // 결과
}

// 지도용 역 GeoJSON
export function transitStationsGeo(edit?: TransitEdit): FeatureCollection<Point, { id: string; name: string; rail: boolean; metro: boolean; status: string; mine: boolean; lines: number }> {
  return {
    type: 'FeatureCollection',
    features: allStations(edit).map((s) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [s.lon, s.lat] }, // 위치
      properties: { id: s.id, name: s.name, rail: s.kinds.includes('rail'), metro: s.kinds.includes('metro'), status: s.status ?? 'done', mine: !!s.status, lines: s.lines.length }, // 종류 · 상태 · 환승 노선 수
    })),
  };
}

// 노선도 내보내기 (기본 + 내 변경분을 한 파일로, QGIS 등에서 열어 SHP로 저장 가능)
export function exportTransit(edit?: TransitEdit): FeatureCollection {
  const lines = transitLinesGeo(edit), stations = transitStationsGeo(edit); // 선 · 점
  return { type: 'FeatureCollection', features: [...lines.features, ...stations.features] } as FeatureCollection; // 합치기
}

// 확대용 버스정류장 점 (처음 부를 때만 약 4MB를 받음)
let busCache: Promise<FeatureCollection<Point>> | null = null;
export function loadBusStops(): Promise<FeatureCollection<Point>> {
  busCache ??= import('./data/bus-stops.json').then((mod) => {
    const data = (mod.default ?? mod) as unknown as Record<string, [number, number][]>; // 시군구 → 점들
    return { type: 'FeatureCollection', features: Object.values(data).flat().map((c) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: c } })) } as FeatureCollection<Point>; // GeoJSON
  });
  return busCache; // 같은 약속을 다시 씀
}

// 역 이름 (ID → 이름)
export const stationName = (id: string) => stationById.get(id)?.name ?? id;
