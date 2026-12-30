// ─────────────────────────────────────────────
// core/paper.ts
// 신문 4면 (G-58 · V-53): 이슈의 범위를 지면으로 구분 — "지역 · 전국 · 다른 지역 이슈가 헷갈린다"(sjlee)
//   1면 🏠 우리 동네: 결정이 필요한 사건(결재 안건) 맨 위 + 인주 '결재' 도장, 어제 결정 결과, 우리 동네 단신
//   2면 🗺 전국 (문서의 🇰🇷 국기는 Windows에서 KR 글자로 보여 바꿈): 전국 충격 · 나라 소식 — "우리 지역 영향: 큼 / 작음 / 오히려 기회"
//   3면 📍 다른 지역: 지역명 배지, 대부분 참고용 — 이웃이면 "번져 올 수 있음" (전조 힌트)
//   4면 🌐 국제: 지역 외신 · 무역 — 우리 지역이 민감한 태그면 '관련'
//   지면 나누기는 core(규칙), 그리기는 view/paper.ts
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext, NewsItem } from './sim-types';
import { nationLine } from './nation'; // 나라 상황 한 줄 (P-33)
import { CATALOG } from './catalog';
import { shockWeight, sensitivity } from './shocks';
import { TRADE_ITEMS } from './trade';

// 지면 번호
export type Section = 1 | 2 | 3 | 4;

// 기사 하나
export interface PaperItem {
  headline: string; // 제목
  desc?: string; // 본문 한두 줄
  unit?: string; // 관련 시군구 (누르면 지도 이동)
  decisionId?: string; // 결재 안건 ID (누르면 기사 크게 보기)
  pending?: boolean; // 결정 필요 (인주 '결재' 도장)
  done?: string; // 이미 결정함 (고른 대응 이름)
  badge?: string; // 배지 글 (지역명 · 영향 크기 · 관련)
  badgeTone?: 'home' | 'hot' | 'muted'; // 배지 색: 내 지역(금) · 크게 맞음/관련(인주) · 참고(회색)
  small?: boolean; // 단신 (작게)
}

// 지면 하나
export interface PaperPage {
  no: Section; // 면 번호
  icon: string; // 기호
  name: string; // 이름
  items: PaperItem[]; // 기사들
  pending: number; // 이 면의 결정 필요 기사 수
}

// 내 지역 + 이웃
const nearOf = (sim: Sim, ctx: SimContext) => { const h = sim.progress.player.homeUnits; return { home: h, near: [...new Set(h.flatMap((u) => ctx.unitNeighbors(u)))].filter((u) => !h.includes(u)) }; };
// 짧은 지역 이름 (예: 종로구)
const short = (ctx: SimContext, u: string) => ctx.unitName(u).split(' ').pop()!;

// 알림 문장 → 지면 번호 (신문을 만들 때 한 번 정해 둠, events.ts makeNews)
export function sectionOf(msg: string, sim: Sim, ctx: SimContext): Section {
  if (/^🌐 전국 충격/.test(msg)) return 2; // 전국 충격
  if (/^(🌐|🌏)/.test(msg)) return 4; // 외신 · 무역
  if (/^(어제 결정|어제 의제|📋 \d+년차 결산|🔔)/.test(msg)) return 1; // 내 일
  const { home, near } = nearOf(sim, ctx); // 내 지역 · 이웃
  if (home.some((u) => msg.includes(short(ctx, u)))) return 1; // 우리 동네 이름이 나옴
  if ([...near, ...ctx.unitIds].some((u) => !home.includes(u) && msg.includes(short(ctx, u)))) return 3; // 다른 지역 이름이 나옴
  return 2; // 그 밖 = 전국 소식
}

// 오늘 아침 신문 4면 만들기 (결재 안건 + 지난 턴 끝에 만든 기사)
export function buildPaper(sim: Sim, ctx: SimContext): PaperPage[] {
  const { home, near } = nearOf(sim, ctx); // 내 지역 · 이웃
  const homeTags = [...new Set(home.flatMap((u) => ctx.tagsOf(u)))]; // 내 지역 태그
  const pages: Record<Section, PaperItem[]> = { 1: [], 2: [], 3: [], 4: [] }; // 면별 기사
  const titles = new Set(sim.decisions.map((d) => d.title)); // 결재 안건 제목 (같은 소식 두 번 싣지 않기)
  // ① 결재 안건 → 1 · 2 · 4면
  for (const d of sim.decisions) {
    const t = CATALOG.find((x) => x.id === d.catalogId); // 사건 틀
    const chosen = d.locked ? d.options.find((o) => o.id === d.locked)?.label : undefined; // 고른 대응
    const base: PaperItem = { headline: d.title, desc: d.desc.replace(/^📍.+? · /, '').replace(/^\[[^\]]*\]\s*/, '') + (d.quote ? ` ${d.quote}` : ''), unit: d.unit, decisionId: d.id, pending: !d.locked, done: chosen }; // 공통 (설명 앞 [배지]는 떼고 배지로)
    if (t?.shock) { // 전국 충격 → 2면
      const w = shockWeight(t.shock, homeTags); // 우리 지역 가중치
      pages[2].push({ ...base, badge: `우리 지역 영향: ${w <= -2 ? '큼' : w < 0 ? '작음' : w > 0 ? '오히려 기회' : '거의 없음'}`, badgeTone: w <= -2 ? 'hot' : 'muted' });
    } else if (t?.foreign) { // 지역 외신 → 4면
      const s = sensitivity(t.foreign, homeTags); // 내 지역 민감도
      pages[4].push({ ...base, badge: s > 0 ? `관련 ${'●'.repeat(s)}${'○'.repeat(3 - s)}` : '참고', badgeTone: s >= 2 ? 'hot' : 'muted' });
    } else { // 그 밖 = 우리 동네 → 1면
      const mine = !d.unit || home.includes(d.unit); // 내 지역 사건인가 (이웃이면 지역명)
      pages[1].push({ ...base, badge: d.unit ? short(ctx, d.unit) : '우리 구', badgeTone: mine ? 'home' : 'muted' });
    }
  }
  // ② 지난 턴 끝에 만든 기사 → 지면대로
  for (const n of sim.news as NewsItem[]) {
    if (titles.has(n.headline) || [...titles].some((t) => n.headline.endsWith(t))) continue; // 결재 안건과 같은 소식은 건너뜀
    if (n.small && n.unit) { // 단신 (불만이 쌓인 곳 = 전조)
      if (home.includes(n.unit)) pages[1].push({ headline: n.headline, unit: n.unit, small: true, badge: short(ctx, n.unit), badgeTone: 'home' }); // 우리 동네 단신
      else pages[3].push({ headline: n.headline, unit: n.unit, small: true, badge: near.includes(n.unit) ? `${short(ctx, n.unit)} · 이웃 — 번져 올 수 있음` : short(ctx, n.unit), badgeTone: near.includes(n.unit) ? 'hot' : 'muted' }); // 다른 지역 (이웃이면 경고)
      continue;
    }
    const sec = n.section ?? sectionOf(n.headline, sim, ctx); // 지면 (옛 세이브는 다시 판정)
    const related = sec === 4 && homeTags.some((t) => n.headline.includes(t)); // 국제 기사가 내 지역 태그를 언급하면 '관련'
    pages[sec].push({ headline: n.headline, unit: n.unit, small: n.small, ...(related ? { badge: '관련', badgeTone: 'hot' as const } : {}) }); // 실기
  }
  // ③ 매 분기 고정 단신 (사건이 없는 분기에도 전국 · 국제 면이 비지 않게)
  const hot = ctx.unitIds.filter((u) => sim.opinion[u].fuel > 50).length; // 불만이 크게 쌓인 시군구 수
  const nl = nationLine(sim); if (nl) pages[2].push({ headline: nl, small: true, badge: '나라 상황', badgeTone: 'muted' }); // 나라 상황 띠 (P-33: 경기 · 안보 긴장 · 재난 위험)
  pages[2].push({ headline: `정부 지지율 ${Math.round(sim.nation.stats.support)}% — 전국 ${ctx.unitIds.length}곳 중 ${hot}곳에서 불만 고조`, small: true }); // 나라 형편
  const mover = [...TRADE_ITEMS].sort((a, b) => Math.abs(sim.trade.trend[b.id] ?? 0) - Math.abs(sim.trade.trend[a.id] ?? 0))[0]; // 가장 크게 움직인 수출 품목
  const tr = Math.round(sim.trade.trend[mover.id] ?? 0); // 변화
  pages[4].push({ headline: `세계 무역: ${mover.name} 수출 지수 ${Math.round(sim.trade.items[mover.id])} (${tr > 0 ? '+' : tr < 0 ? '−' : '±'}${Math.abs(tr)})`, small: true, ...(homeTags.includes(mover.tag) ? { badge: '관련', badgeTone: 'hot' as const } : {}) }); // 무역 단신 (내 지역 산업이면 '관련')

  // 결정 필요 기사를 맨 위로
  const order = (a: PaperItem, b: PaperItem) => Number(!!b.pending) - Number(!!a.pending) || Number(!!a.small) - Number(!!b.small); // 결정 필요 → 큰 기사 → 단신
  const META: [Section, string, string][] = [[1, '🏠', '우리 동네'], [2, '🗺', '전국'], [3, '📍', '다른 지역'], [4, '🌐', '국제']]; // 면 이름
  return META.map(([no, icon, name]) => { const items = pages[no].sort(order); return { no, icon, name, items, pending: items.filter((i) => i.pending).length }; }); // 4면
}
