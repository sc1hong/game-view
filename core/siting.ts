// ─────────────────────────────────────────────
// core/siting.ts
// 입지 분석 = 가중 중첩분석 (G-62 ② · G-66 · V-60): 읍면동마다 점수 0 ~ 100
//   기본 가중치 (V-60): 인구 0.35 · 교통 접근 0.25 · 기존 시설과의 거리 0.15 · 땅값(−) 0.15 · 님비 반경 안 거주(−) 0.10
//   시설별로 덮어씀: 요양병원 = 고령 인구 · 지하철역 = 기존 역과 멀수록 + · 기피시설(소각장 등) = 사람이 적은 곳이 좋음(님비 −0.35)
//   땅값은 아직 공시지가가 없어 '인구 밀도'로 대신한 **임시 값** (2026-12-24 키 발급 뒤 공시지가 층으로 교체)
//   추천이 늘 최선은 아님 (G-62 ③): 실제 효과 = 점수 × (1 + 숨은 보정), 숨은 보정 −40 ~ +20% = 결속도 · 불만 연료 · 동마다 다른 숨은 값
//   규칙(core)만 — 자료 모으기는 view/main.ts(engine 자료), 그리기는 view/siting.ts
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Sim } from './sim-types';
import type { Facility } from './facilities';

// 후보지 하나 (읍면동) — 보이는 자료만
export interface SiteInput {
  id: string; // 읍면동 코드
  name: string; // 이름
  unit: string; // 소속 시군구
  at: [number, number]; // 가운데 자리 (경도, 위도)
  pop: number; // 인구 (행안부 주민등록)
  youth: number; // 청년 20 ~ 39
  old: number; // 고령 65+
  area: number; // 면적 km²
  bus: number; // 버스정류장 수 (국토교통부)
  stationKm: number; // 가장 가까운 철도 · 지하철역까지 km (OSM · 철도공사)
}

// 점수 하나
export interface SiteScore {
  id: string; // 읍면동 코드
  score: number; // 0 ~ 100
  parts: { key: string; label: string; w: number; v: number }[]; // 항목별 (가중치 · 정규화 값 0 ~ 1)
  reasons: string[]; // 이유 3줄 (점수 분해 큰 것부터)
}

// 시설별 가중치 (합 1, 음수 = 낮을수록 좋음)
function weightsOf(f: Facility): { pop: number; transit: number; gap: number; land: number; nimby: number } {
  if (f.nimby) return { pop: 0.15, transit: 0.15, gap: 0.2, land: 0.15, nimby: 0.35 }; // 기피시설: 사람이 적고 싼 곳 + 수요(운반 거리)도 조금
  if (f.id === 'subway') return { pop: 0.35, transit: 0.1, gap: 0.3, land: 0.15, nimby: 0.1 }; // 지하철역: 역이 먼 곳일수록 +
  return { pop: 0.35, transit: 0.25, gap: 0.15, land: 0.15, nimby: 0.1 }; // 기본 (V-60)
}

// 정규화 (최소 ~ 최대 → 0 ~ 1)
const norm = (xs: number[]) => { const lo = Math.min(...xs), hi = Math.max(...xs); return xs.map((x) => (hi > lo ? (x - lo) / (hi - lo) : 0.5)); };

// 점수 매기기 (sites = 후보지들)
export function siteScores(f: Facility, sites: SiteInput[]): SiteScore[] {
  if (!sites.length) return []; // 후보 없음
  const w = weightsOf(f); // 가중치
  const demand = sites.map((s) => (f.id === 'nursing' ? s.old : s.pop)); // 수요 인구 (요양병원 = 고령)
  const dens = sites.map((s) => s.pop / Math.max(0.05, s.area)); // 인구 밀도 (땅값 임시 값 · 님비 반경 안 거주)
  const nPop = norm(demand), nTr = norm(sites.map((s) => s.bus / Math.max(0.05, s.area))), nGap = norm(sites.map((s) => Math.min(5, s.stationKm))), nLand = norm(dens.map((d) => Math.log10(d + 1))); // 항목 정규화
  return sites.map((s, i) => {
    const parts = [
      { key: 'pop', label: f.id === 'nursing' ? `고령 인구 ${s.old.toLocaleString()}명` : `인구 ${s.pop.toLocaleString()}명`, w: f.nimby ? w.pop : w.pop, v: nPop[i] }, // 수요
      { key: 'transit', label: `버스정류장 ${s.bus}곳`, w: w.transit, v: nTr[i] }, // 교통 접근
      { key: 'gap', label: f.id === 'subway' ? `가장 가까운 역 ${s.stationKm.toFixed(1)}km` : `기존 역 · 시설과 ${s.stationKm.toFixed(1)}km`, w: w.gap, v: nGap[i] }, // 빈 곳일수록 +
      { key: 'land', label: `땅값(임시: 밀도 ${Math.round(dens[i]).toLocaleString()}명/km²)`, w: w.land, v: 1 - nLand[i] }, // 땅값 − (싼 곳 +)
      { key: 'nimby', label: f.nimby ? `반경 안 거주 적음` : `님비 반발 작음`, w: w.nimby, v: f.nimby ? 1 - nLand[i] : 1 - nLand[i] * 0.5 }, // 님비 −
    ]; // 항목
    const score = Math.round(parts.reduce((t, p) => t + p.w * p.v, 0) * 100); // 가중 합
    const reasons = [...parts].sort((a, b) => b.w * b.v - a.w * a.v).slice(0, 3).map((p) => `${p.label} (+${Math.round(p.w * p.v * 100)})`); // 점수 분해 큰 것 3개
    return { id: s.id, score, parts, reasons }; // 점수
  }).sort((a, b) => b.score - a.score); // 높은 순
}

// 숨은 보정 (−0.4 ~ +0.2): 동 코드마다 다른 숨은 값 + 그 시군구 불만 연료 — 추천 ①이 실제로는 ②보다 못한 경우가 생기게 (G-62 ③)
export function hiddenOf(sim: Sim, dongId: string, unit: string): number {
  const h = [...(dongId + sim.seed)].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 11) % 1000 / 1000; // 0 ~ 1 (판마다 다름)
  const fuel = sim.opinion[unit]?.fuel ?? 30; // 불만 연료
  return Math.max(-0.4, Math.min(0.2, -0.4 + h * 0.6 - (fuel - 30) / 250)); // 보정
}
