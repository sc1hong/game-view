// ─────────────────────────────────────────────
// engine/siting.ts
// 입지 분석 자료 모으기 (G-66 · V-60): 읍면동마다 보이는 자료 → core/siting.ts SiteInput
//   인구 · 청년 · 고령 = 행안부 주민등록 (engine/data/pop.json) · 면적 · 버스정류장 수 = 국토교통부 (bus-density.json)
//   가장 가까운 역 = OSM · 한국철도공사 역 위치 (transit.json + 내 판에서 새로 지은 역)
//   API 키 없이 받는 공개 자료만 — 키가 생기면(2026-12-24) 공시지가 · 용도지역 층을 여기에 출처별로 추가
// ─────────────────────────────────────────────

// 필요한 자료 · 타입 가져오기
import busData from './data/bus-density.json';
import { dongPopOf } from './pop';
import type { SiteInput } from '../core/siting';

// 버스 · 면적 표
const BUS = busData as unknown as { byDong: Record<string, number>; dongArea: Record<string, number> };

// 두 점 사이 거리 (km, 근사)
function km(a: [number, number], b: [number, number]): number {
  const dx = (a[0] - b[0]) * 111 * Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180); // 경도 차 → km
  const dy = (a[1] - b[1]) * 111; // 위도 차 → km
  return Math.sqrt(dx * dx + dy * dy); // 거리
}

// 출처 (입지 분석 창 아래 표시)
export const SITE_ATTRIBUTION = '입지 분석: 인구 행정안전부 주민등록(2026-11) · 버스정류장 국토교통부 · 역 OSM(ODbL) · 한국철도공사 · 땅값은 인구 밀도로 대신한 임시 값';

// 후보지 자료 만들기 (dongs = 읍면동 {id, name, unit, at}, stations = 역 위치들)
export function siteInputs(dongs: { id: string; name: string; unit: string; at: [number, number] }[], stations: [number, number][]): SiteInput[] {
  return dongs.map((d) => {
    const [pop, youth, old] = dongPopOf(d.id); // 인구
    const stationKm = stations.length ? Math.min(...stations.map((s) => km(d.at, s))) : 9; // 가장 가까운 역
    return { ...d, pop, youth, old, area: BUS.dongArea[d.id] ?? 1, bus: BUS.byDong[d.id] ?? 0, stationKm }; // 후보지
  }).filter((s) => s.pop > 0); // 사람이 사는 동만
}
