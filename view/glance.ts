// ─────────────────────────────────────────────
// view/glance.ts
// 왼쪽 패널 '내 지역 한눈에' (V-61): 상시 결정 패널을 빼고 세 칸으로
//   ① 올해의 과제 — 고른 정책 · 남은 분기 · 연말 목표(지지율 50%)까지
//   ② 지역 핵심 — 지지율 · 불만 · 조직력 · 자금, 지난 분기보다 오른 것은 굵게(중립색, 초록 · 빨강 금지)
//   ③ 이번 분기 할 일 — 결재 안건 목록. 누르면 검토 카드(결재 창)가 패널 오른쪽에 열림, 📍 = 지도에서 위치
// ─────────────────────────────────────────────

// 한눈에 보기 내용 (main이 sim에서 모아 넘김)
export interface Glance {
  plan: { year: number; agendas: string[]; left: number; facility?: string } | null; // 올해의 과제 (아직 안 열렸으면 null)
  goal: { now: number; target: number }; // 연말 목표 (지지율)
  kpis: { name: string; value: string; delta: number; unit?: string; title?: string }[]; // 지역 핵심 지표
  todos: { label: string; title: string; sub: string; done: boolean; unit?: string; required?: boolean }[]; // 할 일 (결재 안건 순서 그대로)
}

// 칸 그리기 (onOpen = 할 일 누름 → 검토 카드, onLocate = 📍 → 지도 이동)
export function renderGlance(container: HTMLElement, g: Glance, onOpen: (i: number) => void, onLocate: (unit: string) => void): void {
  const pct = Math.max(0, Math.min(100, Math.round((g.goal.now / g.goal.target) * 100))); // 목표까지 진행률
  const plan = g.plan
    ? `<div class="gl-sec"><h4>올해의 과제 <small>${g.plan.year}년차</small></h4>
        <div class="gl-plan">${g.plan.agendas.length ? g.plan.agendas.map((a) => `<span>${a}</span>`).join('') : '<span class="muted">정책 없음</span>'}${g.plan.facility ? `<span>${g.plan.facility}</span>` : ''}</div>
        <div class="gl-row"><span>연말 목표 지지율 ${g.goal.target}%</span><span>지금 ${g.goal.now}%${g.plan.left ? ` · 남은 분기 ${g.plan.left}` : ''}</span></div>
        <div class="gl-bar"><i style="width:${pct}%"></i></div></div>`
    : ''; // 올해의 과제 (과제가 열리기 전엔 없음)
  const sign = (d: number) => (d > 0 ? `▲${d}` : d < 0 ? `▼${-d}` : '—'); // 변화 글
  const kpis = !g.kpis.length ? '' : `<div class="gl-sec"><h4>지역 핵심 <small>지난 분기 대비</small></h4>${g.kpis.map((k) => `<div class="gl-kpi" ${k.title ? `title="${k.title}"` : ''}><span>${k.name}</span><b>${k.value}</b><span class="rd ${k.delta > 0 ? 'up' : ''}">${sign(k.delta)}${k.delta && k.unit ? k.unit : ''}</span></div>`).join('')}</div>`; // 지표
  const open = g.todos.filter((t) => !t.done).length; // 남은 할 일
  const PIN = '<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 15s5-5 5-8.5A5 5 0 003 6.5C3 10 8 15 8 15z"/><circle cx="8" cy="6.5" r="1.8"/></svg>'; // 위치 아이콘
  const todos = `<div class="gl-sec gl-todos"><h4>이번 분기 할 일 ${open ? `<span class="cnt">${open}</span>` : ''}</h4>
    ${g.todos.length ? g.todos.map((t, i) => `<button class="todo ${t.done ? 'done' : ''}" data-i="${i}"><span class="ti">${t.label}</span><span class="tt"><b>${t.title}</b><span>${t.required ? '연말 필수 · ' : ''}${t.sub}</span></span>${t.unit ? `<span class="loc" data-unit="${t.unit}" title="지도에서 위치 보기">${PIN}</span>` : ''}</button>`).join('') : '<p class="muted gl-empty">결재할 안건이 없습니다. 다음 분기 ▶</p>'}</div>`; // 할 일 목록
  container.innerHTML = plan + kpis + todos; // 세 칸
  container.querySelectorAll<HTMLElement>('.todo').forEach((b) => b.addEventListener('click', () => onOpen(Number(b.dataset.i)))); // 할 일 → 검토 카드
  container.querySelectorAll<HTMLElement>('.todo .loc').forEach((l) => l.addEventListener('click', (e) => { e.stopPropagation(); onLocate(l.dataset.unit!); })); // 📍 → 지도
}
