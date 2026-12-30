// ─────────────────────────────────────────────
// view/topbar.ts
// 위 띠: 내 지역 이름 + 내 지표 3~4개 + 날짜 + 턴 관문 버튼 (시안 V-34 순서)
// 버튼 = 분기 버튼 / 연말 버튼 (G-57): 결재 안건이 남으면 잠김 ("결재 N건 남음")
// 숫자가 바뀌면 올라가는(내려가는) 숫자 + 색 깜빡임 (평가 round 1 · A7: 오름 = 먹 진하게 + 굵게, 내림 = 회색 — 금은 내 것 표식에만)
// 1막(구의원 ~)은 내 지표, 2막(대통령)은 국가 지표로 바뀔 자리
// ─────────────────────────────────────────────

// 위 띠에 보여줄 지표 하나
export interface TopStat {
  label: string; // 이름 (예: 지지율)
  value: string; // 보여줄 값 (예: 52%)
  note?: string; // 작은 글 (예: 목표 50%)
}

// 턴 관문 버튼 상태 (core/calendar.ts Gate에서 필요한 것만)
export interface TurnButton {
  label: string; // 버튼 글
  hint: string; // 마우스를 올리면 보이는 설명
  ready: boolean; // 켜졌나
  year: boolean; // 연말 버튼인가
}

// 지난번에 보여 준 값 (바뀌었는지 비교용)
const prev = new Map<string, string>();
// 숫자 연출 시간 (밀리초)
const COUNT_MS = 650;

// 값 글 → 숫자 · 붙은 글 (예: "4,000만" → 4000, "만")
const parse = (v: string) => ({ n: Number(v.replace(/[^\d.-]/g, '')), unit: v.replace(/[\d,.\-]/g, '') });
// 숫자 → 값 글 (천 단위 쉼표 + 붙은 글)
const format = (n: number, unit: string) => `${Math.round(n).toLocaleString()}${unit}`;

// 위 띠 그리기 (place = 내 지역 이름, button = 턴 관문 버튼, onNextTurn = 버튼을 눌렀을 때)
export function renderTopbar(container: HTMLElement, place: string, stats: TopStat[], dateText: string, button: TurnButton, onNextTurn: () => void): void {
  const changes: { label: string; from: number; to: number; unit: string }[] = []; // 바뀐 숫자들
  const items = stats.map((s) => {
    const old = prev.get(s.label); // 지난 값
    prev.set(s.label, s.value); // 이번 값 기억
    const note = s.note ? `<small class="top-note">${s.note}</small>` : ''; // 목표선 등
    if (old === undefined || old === s.value) return `<span class="top-stat">${s.label} <b>${s.value}</b>${note}</span>`; // 처음이거나 그대로
    const a = parse(old), b = parse(s.value); // 지난 · 이번 숫자
    if (!Number.isFinite(a.n) || !Number.isFinite(b.n) || a.unit !== b.unit) return `<span class="top-stat">${s.label} <b>${s.value}</b>${note}</span>`; // 숫자가 아니면 연출 없이
    changes.push({ label: s.label, from: a.n, to: b.n, unit: b.unit }); // 연출할 숫자
    return `<span class="top-stat">${s.label} <b class="chg ${b.n > a.n ? 'up' : 'down'}" data-label="${s.label}">${old}</b>${note}</span>`; // 지난 값에서 시작
  }).join(''); // 지표들
  container.innerHTML = `
    <span class="top-place serif">${place}</span>
    <div class="top-stats">${items}</div>
    <div class="top-date">${dateText}</div>
    <button class="next-turn ${button.ready ? '' : 'locked'} ${button.year ? 'year' : ''}" title="${button.hint}" aria-disabled="${!button.ready}">${button.label}</button>
  `; // 지역 이름 | 지표 | 날짜 | 버튼
  container.querySelector('.next-turn')!.addEventListener('click', onNextTurn); // 버튼 연결
  // 바뀐 숫자: 지난 값 → 이번 값으로 올라가거나 내려가는 숫자
  for (const c of changes) {
    const el = container.querySelector<HTMLElement>(`b.chg[data-label="${c.label}"]`); // 그 숫자 칸
    if (!el) continue; // 없음
    const t0 = performance.now(); // 시작 시각
    const step = (t: number) => {
      if (!el.isConnected) return; // 그사이 다시 그려졌으면 멈춤
      const k = Math.min(1, (t - t0) / COUNT_MS); // 진행 0~1
      const e = 1 - (1 - k) ** 3; // 끝에서 천천히
      el.textContent = format(c.from + (c.to - c.from) * e, c.unit); // 중간 값
      if (k < 1) requestAnimationFrame(step); // 다음 장면
    };
    requestAnimationFrame(step); // 시작
  }
}
