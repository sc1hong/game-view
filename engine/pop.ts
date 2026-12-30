// ─────────────────────────────────────────────
// engine/pop.ts
// 인구 (scripts/build-pop.mjs 결과 engine/data/pop.json)
//   원본: 행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수 (공공데이터포털, 이용허락범위 제한 없음, 2026-11-30)
//   시군구 · 읍면동마다 [총인구, 청년 20 ~ 39세, 고령 65세 이상]
//   청년 · 고령 비율 (G-53): 청년 ÷ 고령 — 활력 ≥ 3 · 보통 2 ~ 3 · 주의 1 ~ 2 · 위험 0.4 ~ 1 · 고위험 < 0.4 ('소멸'이라는 말은 화면에서 안 씀)
// ─────────────────────────────────────────────

// 필요한 데이터 가져오기
import popData from './data/pop.json';
import busData from './data/bus-density.json';

// 인구 표
const POP = popData as unknown as { source: string; dong: Record<string, [number, number, number]>; sgg: Record<string, [number, number, number]> };
// 면적 (버스 밀도 파일에 같이 들어 있음, km²)
const AREA = (busData as unknown as { area: Record<string, number>; dongArea: Record<string, number> });

// 출처 (지도 아래 표시)
export const POP_ATTRIBUTION = '인구: 행정안전부 주민등록 인구 (공공데이터포털, 2026-11)';

// 시군구 인구 [총, 청년, 고령]
export const popOf = (unit: string) => POP.sgg[unit] ?? [0, 0, 0];
// 읍면동 인구 [총, 청년, 고령]
export const dongPopOf = (dong: string) => POP.dong[dong] ?? [0, 0, 0];
// 청년 · 고령 비율 (고령이 없으면 null)
export const youthRatio = (unit: string) => { const [, y, o] = popOf(unit); return o ? Math.round((y / o) * 100) / 100 : null; };
// 인구 밀도 (명/km²)
export const popDensity = (unit: string) => (AREA.area[unit] ? Math.round(popOf(unit)[0] / AREA.area[unit]) : null);
// 청년 · 고령 5단계 이름 (G-53, 중립 문장용)
export const ratioStage = (r: number | null) => (r === null ? '정보 없음' : r >= 3 ? '활력' : r >= 2 ? '보통' : r >= 1 ? '주의' : r >= 0.4 ? '위험' : '고위험');
