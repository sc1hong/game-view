// ─────────────────────────────────────────────
// core/trade.ts
// 세계 무역 (5단계): 무역 국가 한국 — 해외 사건이 산업도시 민심과 나라 경제로 번진다
//   교역국 관계 · 수출 품목 지수가 매 턴 조금씩 흔들리고, 가끔 충격 사건이 온다 (외부 충격 패턴)
//   품목은 지역 유형 태그(반도체 · 자동차 …)와 연결 → 그 태그가 붙은 시군구 민심이 움직임
// ※ 숫자 · 사건 목록은 임시. 통합 기획안 v0.1의 세계 무역 패널 아이디어를 단순화한 것
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext } from './sim-types';
import { record } from './chronicle';
import { shiftTruth } from './opinion';

// 수출 품목 (태그 = 연결된 지역 유형)
export const TRADE_ITEMS = [
  { id: 'chip', name: '반도체', tag: '반도체' }, // 반도체
  { id: 'car', name: '자동차', tag: '자동차' }, // 자동차
  { id: 'ship', name: '조선', tag: '조선' }, // 조선
  { id: 'petro', name: '석유화학', tag: '석유화학' }, // 석유화학
  { id: 'steel', name: '철강', tag: '철강' }, // 철강
];

// 교역국
export const PARTNERS = ['중국', '미국', '일본', 'EU', '아세안', '중동'];

// 무역 상태
export interface TradeState {
  items: Record<string, number>; // 품목 ID → 수출 지수 (100 = 기준)
  trend: Record<string, number>; // 품목 ID → 지난 턴 대비 변화
  partners: Record<string, number>; // 교역국 → 관계 (0~100)
}

// 충격 사건 틀 (item: 영향 품목, delta: 지수 변화, partner: 관계 변화 국가)
const SHOCKS = [
  { text: '미국, 한국산 반도체에 관세 검토', item: 'chip', delta: -12, partner: '미국', rel: -6 },
  { text: '중국 조선소 저가 수주 공세', item: 'ship', delta: -10, partner: '중국', rel: -3 },
  { text: 'EU 전기차 보조금 확대', item: 'car', delta: 8, partner: 'EU', rel: 4 },
  { text: '중동 정세 불안, 유가 급등', item: 'petro', delta: -9, partner: '중동', rel: -5 },
  { text: '일본, 소재 수출 절차 강화', item: 'chip', delta: -8, partner: '일본', rel: -8 },
  { text: '아세안 인프라 붐, 철강 수요 급증', item: 'steel', delta: 9, partner: '아세안', rel: 5 },
  { text: 'AI 서버 수요 폭증', item: 'chip', delta: 14, partner: '미국', rel: 2 },
  { text: '글로벌 해운 운임 폭락', item: 'ship', delta: 6, partner: 'EU', rel: 0 },
];

// 숫자를 범위 안으로 자르는 도구
const clampTo = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

// 처음 무역 상태
export function initTrade(): TradeState {
  return {
    items: Object.fromEntries(TRADE_ITEMS.map((i) => [i.id, 100])), // 모든 품목 100에서 시작
    trend: Object.fromEntries(TRADE_ITEMS.map((i) => [i.id, 0])), // 변화 없음
    partners: { 중국: 55, 미국: 70, 일본: 50, EU: 65, 아세안: 60, 중동: 55 }, // 처음 관계 (임시)
  };
}

// 한 턴 무역 흐름. 반환: 알림 문장
export function stepTrade(sim: Sim, ctx: SimContext, random: () => number): string[] {
  const t = sim.trade; // 무역 상태
  const out: string[] = []; // 알림
  const before = { ...t.items }; // 지난 값 기억 (변화량 계산용)
  for (const i of TRADE_ITEMS) t.items[i.id] = clampTo(t.items[i.id] + (random() - 0.5) * 6 + (100 - t.items[i.id]) * 0.05, 40, 180); // 조금씩 흔들리고, 100 쪽으로 천천히 돌아옴

  // 충격 사건 (턴마다 25%)
  if (random() < 0.25) {
    const s = SHOCKS[Math.floor(random() * SHOCKS.length)]; // 사건 하나
    const item = TRADE_ITEMS.find((i) => i.id === s.item)!; // 영향 품목
    t.items[s.item] = clampTo(t.items[s.item] + s.delta, 40, 180); // 지수 변화
    t.partners[s.partner] = clampTo(t.partners[s.partner] + s.rel, 0, 100); // 관계 변화
    const entry = record(sim.chronicle, { turn: sim.nation.turn, kind: 'trade', causes: [], text: `🌏 ${s.text} → ${item.name} ${s.delta > 0 ? '호황' : '타격'}` }); // 연대기
    const hit = ctx.unitIds.filter((u) => ctx.tagsOf(u).includes(item.tag)); // 그 산업이 있는 시군구
    hit.forEach((u) => {
      shiftTruth(sim.opinion[u], s.delta * 0.5, s.delta < 0 ? entry.id : undefined); // 산업도시 민심이 같이 움직임 (나빠지면 원인 기록)
      sim.opinion[u].impact = Math.max(sim.opinion[u].impact, 50); // 사건 영향 표시
    });
    sim.nation.stats.economy = clampTo(sim.nation.stats.economy + Math.sign(s.delta) * 2, 0, 100); // 나라 경제도 조금
    out.push(`🌏 ${s.text} (${item.name} 산업도시 ${hit.length}곳 영향)`); // 알림
  }
  for (const i of TRADE_ITEMS) t.trend[i.id] = Math.round(t.items[i.id] - before[i.id]); // 변화량 기록
  return out; // 알림 반환
}
