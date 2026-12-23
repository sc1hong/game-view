// ─────────────────────────────────────────────
// core/yearplan.ts
// 올해의 과제 (sjlee 2026-12-23): 매년 1분기에 화면 가운데 창에서 정한다 — 지도 아래 손패 대신
//   ① 올해 꼭 할 정책 (의제 카드 후보 3장 중 1장, 또는 안 고름)
//   ② 올해 꼭 설치할 시설 (시설 카드 중 1개, 또는 안 고름) → 그 해 안에 지도에서 위치를 정함
//   고른 카드는 사라지고, 안 고른 후보는 버림 (다음 해에 새 후보 3장)
//   의제 효과는 그 해 4분기에 나눠서 나타남 (분기마다 0.5배 → 1년 합계 2배: 1년에 1장뿐이라 한 장이 무거움)
//   신념은 기조와의 관계로: 주 기조 +2 · 보조 기조 +1 · 반대(짝) 기조 −4 · 그 밖 0 (결재 선택지의 기조 ✓/✗와 같은 결)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim } from './sim-types';
import { findAgenda, findStance, rivalOf, STANCES } from './stances';
import { record } from './chronicle';
import { quarterOf, yearOf } from './calendar';

// 올해의 과제
export interface YearPlan {
  year: number; // N년차
  agenda: string | null; // 올해 정책 (의제 ID)
  quartersLeft: number; // 효과가 남은 분기 수 (4 → 0)
  facility: string | null; // 올해 설치할 시설 ID
  placed: boolean; // 시설 위치를 정했나 (입지 안건을 띄웠나)
}

// 의제 효과: 분기마다 원래 효과의 몇 배
export const PLAN_SCALE = 0.5;
// 후보 카드 수
export const PLAN_CARDS = 3;

// 의제 ↔ 내 기조 관계
export type Relation = 'main' | 'second' | 'rival' | 'other';
// 관계 → 신념 변화
export const BELIEF_BY_RELATION: Record<Relation, number> = { main: 2, second: 1, rival: -4, other: 0 };
// 관계 → 화면 표시
export const RELATION_LABEL: Record<Relation, string> = { main: '주 기조 ✓', second: '보조 기조 ✓', rival: '반대 기조 ✗', other: '다른 기조' };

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

// 올해 후보 카드 3장 나눠 주기 (첫 장은 주 기조, 나머지는 75% 주 기조 · 15% 보조 기조 · 10% 그 밖, 겹치지 않게)
export function dealPlanCards(sim: Sim, random: () => number): void {
  sim.hand = []; // 지난 후보는 버림
  const played = new Set(sim.playedAgendas ?? []); // 이미 고른 의제 (고른 카드는 사라짐 — 다시 안 나옴)
  const fresh = (list: { id: string }[]) => list.filter((a) => !played.has(a.id)); // 안 고른 것만
  const mine = fresh(findStance(sim.stance)?.agendas ?? []); // 주 기조 의제
  const second = fresh(sim.stance2 ? findStance(sim.stance2)?.agendas ?? [] : []); // 보조 기조 의제
  const others = fresh(STANCES.filter((s) => s.id !== sim.stance && s.id !== sim.stance2).flatMap((s) => s.agendas)); // 그 밖
  for (let i = 0; i < PLAN_CARDS; i++) {
    const held = new Set(sim.hand.map((c) => c.agenda)); // 이미 든 카드
    const r = random(); // 0 ~ 1
    const src = (i === 0 || r < 0.75 ? mine : r < 0.9 && second.length ? second : others).filter((a) => !held.has(a.id)); // 뽑을 곳 (첫 장은 늘 주 기조)
    const from = src.length ? src : [...mine, ...second, ...others].filter((a) => !held.has(a.id)); // 비었으면 전체에서
    if (from.length) sim.hand.push({ agenda: from[Math.floor(random() * from.length)].id, age: 0 }); // 1장
  }
}

// 올해 과제 정하기 (agendaId · facilityId = null이면 안 고름). 반환: 알림
export function decidePlan(sim: Sim, agendaId: string | null, facilityId: string | null): string[] {
  const year = yearOf(sim.nation.turn); // N년차
  const turn = sim.nation.turn; // 지금 턴
  const p = sim.progress.player; // 내 캐릭터
  const out: string[] = []; // 알림
  let agenda: string | null = null; // 확정된 의제
  const a = agendaId ? findAgenda(agendaId) : null; // 고른 의제
  if (a && sim.hand.some((c) => c.agenda === a.id)) {
    if (p.funds < a.cost) out.push(`자금이 부족해 「${a.name}」은 올해 과제로 못 정했다.`); // 자금 부족
    else {
      p.funds -= a.cost; // 비용
      const rel = relationOf(sim, a.id); // 기조 관계
      p.belief = Math.max(0, Math.min(100, p.belief + BELIEF_BY_RELATION[rel])); // 신념 (주 +2 · 보조 +1 · 반대 −4)
      agenda = a.id; // 확정
      (sim.playedAgendas ??= []).push(a.id); // 고른 카드는 사라짐 (다음 해 후보에서 빠짐)
      record(sim.chronicle, { turn, kind: 'policy', causes: [], text: `${year}년차 올해의 정책: 「${a.name}」 (${RELATION_LABEL[rel]})` }); // 연대기
      sim.pendingNews.push(`올해의 정책: 「${a.name}」 — 네 분기에 걸쳐 효과`); // 아침 신문
      out.push(`📌 올해의 정책 「${a.name}」${BELIEF_BY_RELATION[rel] ? ` · 신념 ${BELIEF_BY_RELATION[rel] > 0 ? '+' : '−'}${Math.abs(BELIEF_BY_RELATION[rel])}` : ''}`); // 알림
    }
  }
  sim.hand = []; // 고른 카드는 사라지고, 나머지 후보도 버림
  sim.yearPlan = { year, agenda, quartersLeft: agenda ? 4 : 0, facility: facilityId, placed: false }; // 올해 과제
  if (facilityId) out.push('올해 설치할 시설을 정했다 — 지도에서 위치를 누르세요.'); // 시설 안내
  if (!agenda && !facilityId) out.push('올해는 과제 없이 간다.'); // 안 고름
  return out; // 알림
}
