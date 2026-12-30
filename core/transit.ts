// ─────────────────────────────────────────────
// core/transit.ts
// 교통망 (sjlee 2026-12-23): 처음엔 실제 노선도 그대로 → 내가 역 · 노선을 설치하면 그 판의 노선도가 바뀐다
//   기본 노선도(실제 데이터)는 engine/data/transit.json — 바뀌지 않음 (새 데이터가 나오면 그 파일만 교체)
//   내 판의 변경분(놓은 역 · 이은 구간 · 새 노선)만 sim.transit에 저장 → 세이브에 같이 들어감 (G-54)
//   규칙: 지하철역 완공 효과는 그 시군구에 이미 있는 역 수에 따라 (역이 없는 동네일수록 큼), 이웃도 조금 ↑,
//         대신 집값 ↑ → 원주민 불만(연료) ↑ (성공의 비용, R-02)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Sim, SimContext } from './sim-types';

// 역 하나
export interface TransitStation {
  id: string; // 역 ID (기본 ST-0001 · 내가 놓은 역 ST-P01)
  name: string; // 역 이름
  lon: number; // 경도
  lat: number; // 위도
  unit: string; // 시군구 코드
  kinds: ('metro' | 'rail')[]; // 도시 · 광역철도 / 일반 · 고속철도
  lines: string[]; // 지나는 노선 ID
}

// 노선 하나 (역 순서)
export interface TransitLine {
  id: string; // 노선 ID (기본 LN-001 · 내가 만든 노선 LN-P01)
  name: string; // 이름
  short: string; // 짧은 이름 (예: 2)
  kind: 'metro' | 'rail'; // 종류
  color: string; // 노선 색
  stations: string[]; // 역 순서
}

// 내 판의 변경분
export interface TransitEdit {
  stations: (TransitStation & { status: 'build' | 'done'; project?: string })[]; // 내가 놓은 역 (공사 중 · 완공)
  links: { line: string; from: string; to: string; status: 'build' | 'done'; project?: string }[]; // 이은 구간 (기존 역 → 새 역)
  lines: TransitLine[]; // 내가 새로 만든 노선
}

// 빈 변경분
export const emptyEdit = (): TransitEdit => ({ stations: [], links: [], lines: [] });

// 지하철역 설치 계획 (입지 안건에 붙여 둠)
export interface StationPlan {
  line: string | null; // 연장할 노선 ID (null = 새 노선)
  from: string | null; // 이어 붙일 기존 역 ID
  name: string; // 새 역 이름
  at: [number, number]; // 위치
}

// 그 시군구의 도시철도역 수 (기본 + 내가 지어 완공한 역)
export function metroCount(sim: Sim, ctx: SimContext, unit: string): number {
  const mine = (sim.transit?.stations ?? []).filter((s) => s.unit === unit && s.status === 'done').length; // 내가 지은 역
  return ctx.stationsIn(unit).metro + mine; // 합계
}

// 지하철역 완공 효과 크기 (그 시군구 지지 +): 역이 없는 동네일수록 큼
export const stationGain = (count: number) => (count === 0 ? 8 : count <= 2 ? 5 : count <= 5 ? 3 : 1);
// 효과 크기를 말로
export const gainWord = (count: number) => (count === 0 ? '역이 없는 동네 — 효과 큼' : count <= 2 ? `이미 역 ${count}개 — 효과 보통` : `이미 역 ${count}개 — 효과 작음`);

// 지하철역 공사 시작: 공사 중 역 + 공사 중 구간을 변경분에 추가 (project = 사업 ID). 반환: 새 역 ID
export function startStation(sim: Sim, plan: StationPlan, unit: string, project: string): string {
  const t = (sim.transit ??= emptyEdit()); // 변경분
  const id = `ST-P${String(t.stations.length + 1).padStart(2, '0')}`; // 새 역 ID
  let line = plan.line; // 연장할 노선
  if (!line) { // 새 노선 만들기
    line = `LN-P${String(t.lines.length + 1).padStart(2, '0')}`; // 새 노선 ID
    t.lines.push({ id: line, name: `${plan.name}선 (신설)`, short: '신', kind: 'metro', color: '#B08A2E', stations: [] }); // 금색 = 내가 만든 노선
  }
  t.stations.push({ id, name: plan.name, lon: plan.at[0], lat: plan.at[1], unit, kinds: ['metro'], lines: [line], status: 'build', project }); // 공사 중 역
  const own = t.lines.find((l) => l.id === line); // 내가 만든 노선이면 역 순서에 추가
  if (own) own.stations.push(id); // 순서
  if (plan.from) t.links.push({ line, from: plan.from, to: id, status: 'build', project }); // 기존 역 → 새 역 구간
  return id; // 새 역
}

// 공사가 끝나면 역 · 구간 완공 (project = 사업 ID). 반환: 완공된 역
export function finishStation(sim: Sim, project: string): TransitEdit['stations'][number] | undefined {
  const t = sim.transit; // 변경분
  if (!t) return undefined; // 없음
  t.links.filter((l) => l.project === project).forEach((l) => (l.status = 'done')); // 구간 완공
  const st = t.stations.find((s) => s.project === project); // 역
  if (st) st.status = 'done'; // 역 완공
  return st; // 반환
}

