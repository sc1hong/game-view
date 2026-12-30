// ─────────────────────────────────────────────
// core/yearplan.ts
// 올해의 과제 (sjlee 2026-12-23 + V-57 · G-40, 허브 종합 round 1)
//   매년 1분기 화면 가운데 창에서 정함 — 1년차는 첫 결재 뒤 측근이 띄움 (1턴 시작에 바로 띄우지 않음)
//   큰 목표는 고정: 1 ~ 3년차 '공천 준비' · 4년차 '출마 · 공천 · 선거'
//   의제 후보: 1년차 3장(주 기조 2 + 지역 특성 1) 중 최대 2개 · 2년차부터 5장 중 최대 3개 · '다른 후보 보기' 해마다 1회
//   올해 꼭 설치할 시설 1개 (또는 안 고름) → 그 해 안에 지도에서 위치를 정함
//   고른 카드는 사라지고(다음 해 후보에서 빠짐), 의제 효과는 그 해 4분기에 나눠서(의제마다 분기 0.5배)
//   신념 = 주 기조 +2 · 보조 기조 +1 · 반대(짝) 기조 −4 · 그 밖 0 / 채택 과제 → 연말 성적표 '과제 이행' → 당 신임
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim } from './sim-types';
import { findAgenda, findStance, rivalOf, STANCES } from './stances';
import { record } from './chronicle';
import { quarterOf, yearOf } from './calendar';

// 올해의 과제
export interface YearPlan {
  year: number; // N년차
  agendas?: string[]; // 올해의 정책 (의제 ID 여러 개)
  agenda?: string | null; // (옛 세이브) 의제 하나
  quartersLeft: number; // 효과가 남은 분기 수 (4 → 0)
  facility: string | null; // 올해 설치할 시설 ID
  placed: boolean; // 시설 위치를 정했나 (입지 안건을 띄웠나)
}

// 의제 효과: 분기마다 원래 효과의 몇 배 (의제마다)
export const PLAN_SCALE = 0.5;

// 의제 ↔ 내 기조 관계
export type Relation = 'main' | 'second' | 'rival' | 'other';
// 관계 → 신념 변화
export const BELIEF_BY_RELATION: Record<Relation, number> = { main: 2, second: 1, rival: -4, other: 0 };
// 관계 → 화면 표시
export const RELATION_LABEL: Record<Relation, string> = { main: '주 기조 ✓', second: '보조 기조 ✓', rival: '반대 기조 ✗', other: '다른 기조' };

// 올해의 큰 목표 (고정)
export const bigGoal = (year: number) => (year >= 4 ? '출마 · 공천 · 선거' : '공천 준비 — 지지율 · 당 신임 쌓기');
// 해마다 후보 수 · 고를 수 있는 수
export const planLimits = (year: number) => (year <= 1 ? { cards: 3, pick: 2 } : { cards: 5, pick: 3 });
// 올해 정책 목록 (옛 세이브 호환)
export const planAgendas = (p?: YearPlan): string[] => (p?.agendas ?? (p?.agenda ? [p.agenda] : []));

// 의제가 어느 기조 것인지
export const stanceOfAgenda = (agendaId: string) => STANCES.find((s) => s.agendas.some((a) => a.id === agendaId));

// 의제 ↔ 내 기조 관계
export function relationOf(sim: Sim, agendaId: string): Relation {
  const s = stanceOfAgenda(agendaId)?.id; // 의제의 기조
  if (s === sim.stance) return 'main'; // 주 기조
  if (s && s === sim.stance2) return 'second'; // 보조 기조
  if (s && s === rivalOf(sim.stance)) return 'rival'; // 짝(반대) 기조
  return 'other'; // 그 밖
}

// 올해 과제를 정해야 하나 (1분기이고, 올해 것을 아직 안 정함)
export const needsPlan = (sim: Sim) => quarterOf(sim.nation.turn) === 1 && sim.yearPlan?.year !== yearOf(sim.nation.turn);

// 올해 후보 카드 나눠 주기 (homeTags = 내 지역 태그 → '지역 특성' 카드)
//   1년차 3장 = 주 기조 2 + 지역 특성 1 / 2년차부터 5장 = 주 기조 2 + 지역 특성 1 + 나머지(75% 주 · 15% 보조 · 10% 그 밖)
export function dealPlanCards(sim: Sim, random: () => number, homeTags: string[] = []): void {
  sim.hand = []; // 지난 후보는 버림
  const played = new Set(sim.playedAgendas ?? []); // 이미 고른 의제 (고른 카드는 사라짐)
  const fresh = (list: { id: string }[]) => list.filter((a) => !played.has(a.id) && !sim.hand.some((c) => c.agenda === a.id)); // 안 고른 · 안 든 것
  const mine = () => fresh(findStance(sim.stance)?.agendas ?? []); // 주 기조 의제
  const second = () => fresh(sim.stance2 ? findStance(sim.stance2)?.agendas ?? [] : []); // 보조 기조 의제
  const regional = () => fresh(STANCES.filter((s) => s.id !== sim.stance && s.likes.some((t) => homeTags.includes(t))).flatMap((s) => s.agendas)); // 지역 특성 (내 지역 태그를 좋아하는 다른 기조)
  const others = () => fresh(STANCES.filter((s) => s.id !== sim.stance && s.id !== sim.stance2).flatMap((s) => s.agendas)); // 그 밖
  const any = () => fresh(STANCES.flatMap((s) => s.agendas)); // 아무거나 (비었을 때)
  const take = (list: { id: string }[]) => { const pool = list.length ? list : any(); if (pool.length) sim.hand.push({ agenda: pool[Math.floor(random() * pool.length)].id, age: 0 }); }; // 한 장
  const n = planLimits(yearOf(sim.nation.turn)).cards; // 후보 수
  take(mine()); take(mine()); take(regional().length ? regional() : others()); // 주 기조 2 + 지역 특성 1
  while (sim.hand.length < n && any().length) { const r = random(); take(r < 0.75 ? mine() : r < 0.9 && second().length ? second() : others()); } // 나머지
}

// '다른 후보 보기' (해마다 1회): 후보를 다시 나눔. 반환: 다시 나눴나
export function rerollPlanCards(sim: Sim, random: () => number, homeTags: string[]): boolean {
  const year = yearOf(sim.nation.turn); // N년차
  if (sim.rerollYear === year) return false; // 올해 이미 씀
  sim.rerollYear = year; // 썼음
  dealPlanCards(sim, random, homeTags); // 다시 나눔
  return true;
}

// 올해 과제 정하기 (agendaIds = 고른 의제들, facilityId = 고른 시설, 안 고르면 빈 배열 · null). 반환: 알림
export function decidePlan(sim: Sim, agendaIds: string[], facilityId: string | null): string[] {
  const year = yearOf(sim.nation.turn); // N년차
  const turn = sim.nation.turn; // 지금 턴
  const p = sim.progress.player; // 내 캐릭터
  const out: string[] = []; // 알림
  const chosen: string[] = []; // 확정된 의제
  for (const id of agendaIds.slice(0, planLimits(year).pick)) { // 고를 수 있는 수까지
    const a = findAgenda(id); // 의제
    if (!a || !sim.hand.some((c) => c.agenda === a.id)) continue; // 후보에 없는 것
    if (p.funds < a.cost) { out.push(`자금이 부족해 「${a.name}」은 올해 과제로 못 정했다.`); continue; } // 자금 부족
    p.funds -= a.cost; // 비용
    const rel = relationOf(sim, a.id); // 기조 관계
    p.belief = Math.max(0, Math.min(100, p.belief + BELIEF_BY_RELATION[rel])); // 신념 (주 +2 · 보조 +1 · 반대 −4)
    chosen.push(a.id); // 확정
    (sim.playedAgendas ??= []).push(a.id); // 고른 카드는 사라짐 (다음 해 후보에서 빠짐)
    record(sim.chronicle, { turn, kind: 'policy', causes: [], text: `${year}년차 올해의 정책: 「${a.name}」 (${RELATION_LABEL[rel]})` }); // 연대기
    out.push(`📌 올해의 정책 「${a.name}」${BELIEF_BY_RELATION[rel] ? ` · 신념 ${BELIEF_BY_RELATION[rel] > 0 ? '+' : '−'}${Math.abs(BELIEF_BY_RELATION[rel])}` : ''}`); // 알림
  }
  if (chosen.length) sim.pendingNews.push(`올해의 정책 ${chosen.length}건 — 네 분기에 걸쳐 효과`); // 아침 신문
  sim.hand = []; // 고른 카드는 사라지고, 나머지 후보도 버림
  sim.yearPlan = { year, agendas: chosen, quartersLeft: chosen.length ? 4 : 0, facility: facilityId, placed: false }; // 올해 과제
  if (facilityId) out.push('올해 설치할 시설을 정했다 — 지도에서 위치를 누르세요.'); // 시설 안내
  if (!chosen.length && !facilityId) out.push('올해는 과제 없이 간다.'); // 안 고름
  return out; // 알림
}
