// ─────────────────────────────────────────────
// view/minimap.ts
// 기사 화면(V-44)의 작은 지도 상자: 사건이 난 시군구를 먹칠하고, 맞닿은 시군구는 옅게 그린 SVG
// 실제 경계 데이터(admdongkor 시군구)를 그대로 써서 공간정보 게임다움을 살림
// 지도 라이브러리 없이 경도 · 위도를 단순 투영(경도 × cos 위도)해서 그린다 (작은 범위라 충분)
// ─────────────────────────────────────────────

// GeoJSON 타입
import type { Feature, Geometry, Position } from 'geojson';

// 도형 → 고리(외곽선) 목록
function rings(g: Geometry): Position[][] {
  if (g.type === 'Polygon') return g.coordinates; // 폴리곤
  if (g.type === 'MultiPolygon') return g.coordinates.flat(); // 멀티폴리곤 → 고리들
  return []; // 그 밖의 도형은 무시
}

// 작은 지도 SVG 만들기 (target = 사건 시군구, around = 맞닿은 시군구들)
export function minimapSvg(target: Feature, around: Feature[], w = 300, h = 150): string {
  const all = [target, ...around]; // 그릴 도형 전체
  const pts = all.flatMap((f) => rings(f.geometry).flat()); // 모든 점
  if (!pts.length) return ''; // 그릴 게 없음
  const lat0 = pts.reduce((a, p) => a + p[1], 0) / pts.length; // 평균 위도
  const k = Math.cos((lat0 * Math.PI) / 180); // 경도 줄이는 비율 (위도가 높을수록 경도 1도가 짧음)
  // 범위: 사건 시군구를 중심으로 이웃이 조금 보이게 (사건 시군구 범위 × 2.2)
  const tp = rings(target.geometry).flat(); // 사건 시군구 점들
  const tx = tp.map((p) => p[0] * k), ty = tp.map((p) => p[1]); // 투영
  const cx = (Math.min(...tx) + Math.max(...tx)) / 2, cy = (Math.min(...ty) + Math.max(...ty)) / 2; // 가운데
  const span = Math.max(Math.max(...tx) - Math.min(...tx), (Math.max(...ty) - Math.min(...ty)) * (w / h)) * 1.9 + 0.02; // 보여줄 폭 (사건 시군구의 약 2배 → 이웃이 보이게)
  const s = w / span; // 배율
  const P = (p: Position) => `${((p[0] * k - cx) * s + w / 2).toFixed(1)},${((cy - p[1]) * s + h / 2).toFixed(1)}`; // 경위도 → 화면
  const path = (f: Feature) => rings(f.geometry).map((r) => `M${r.map(P).join('L')}Z`).join(''); // 도형 → path
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
    <rect width="${w}" height="${h}" fill="#F7F5F0"/>
    ${around.map((f) => `<path d="${path(f)}" fill="#ECE8E0" stroke="#B9B2A5" stroke-width="0.8"/>`).join('')}
    <path d="${path(target)}" fill="#2B2A27" stroke="#2B2A27" stroke-width="1.2"/>
  </svg>`; // 이웃(옅게) + 사건 시군구(먹칠)
}

// 여론 색 6단계 (지도 '여론' 모드와 같은 중립 먹 단색, view/map.ts RAMP_COLORS.opinion)
const OPINION_STEPS: [number, string][] = [[66, '#4B463E'], [58, '#6E675C'], [50, '#938B7E'], [42, '#B8B1A5'], [35, '#D8D3CA'], [0, '#EFECE6']];
// 여론 값 → 색
export const opinionColor = (v: number) => OPINION_STEPS.find(([t]) => v >= t)![1];

// 여러 시군구를 값으로 칠한 작은 지도 (연말 결산 1월 ↔ 12월 비교, V-54)
// fill = 시군구 ID → 색, marks = 번호를 붙일 시군구 [ID, 번호], home = 금 테두리로 그릴 내 지역
export function choroSvg(features: Feature[], fill: (id: string) => string, marks: [string, number][] = [], home: string[] = [], w = 420, h = 260): string {
  const pts = features.flatMap((f) => rings(f.geometry).flat()); // 모든 점
  if (!pts.length) return ''; // 그릴 게 없음
  const lat0 = pts.reduce((a, p) => a + p[1], 0) / pts.length; // 평균 위도
  const k = Math.cos((lat0 * Math.PI) / 180); // 경도 줄이는 비율
  const xs = pts.map((p) => p[0] * k), ys = pts.map((p) => p[1]); // 투영
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); // 범위
  const s = Math.min((w - 16) / (x1 - x0), (h - 16) / (y1 - y0)); // 배율 (여백 8px)
  const P = (p: Position) => `${((p[0] * k - (x0 + x1) / 2) * s + w / 2).toFixed(1)},${(((y0 + y1) / 2 - p[1]) * s + h / 2).toFixed(1)}`; // 경위도 → 화면
  const path = (f: Feature) => rings(f.geometry).map((r) => `M${r.map(P).join('L')}Z`).join(''); // 도형 → path
  const id = (f: Feature) => String((f.properties as { id?: string } | null)?.id ?? ''); // 시군구 ID
  const center = (f: Feature) => { const q = rings(f.geometry).flat(); const cx = q.reduce((a, p) => a + p[0], 0) / q.length, cy = q.reduce((a, p) => a + p[1], 0) / q.length; return P([cx, cy]).split(',').map(Number); }; // 대략 가운데
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet">
    <rect width="${w}" height="${h}" fill="#F7F5F0"/>
    ${features.map((f) => `<path d="${path(f)}" fill="${fill(id(f))}" stroke="#FFFFFF" stroke-width="0.8"/>`).join('')}
    ${features.filter((f) => home.includes(id(f))).map((f) => `<path d="${path(f)}" fill="none" stroke="#FFFFFF" stroke-width="6"/><path d="${path(f)}" fill="none" stroke="#B08A2E" stroke-width="2.6"/>`).join('')}
    ${marks.map(([u, n]) => { const f = features.find((x) => id(x) === u); if (!f) return ''; const [cx, cy] = center(f); return `<circle cx="${cx}" cy="${cy}" r="10" fill="#2B2A27"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${n}</text>`; }).join('')}
  </svg>`; // 칠한 시군구 + 내 지역 금 테두리 + 번호
}
