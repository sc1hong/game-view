// ─────────────────────────────────────────────
// view/topbar.ts
// 위 띠: 내 지역 이름 + 내 지표 3~4개 + 날짜 + 다음 턴 버튼 (시안 V-34 순서)
// 1막(구의원 ~)은 내 지표, 2막(대통령)은 국가 지표로 바뀔 자리
// ─────────────────────────────────────────────

// 위 띠에 보여줄 지표 하나
export interface TopStat {
  label: string; // 이름 (예: 지지율)
  value: string; // 보여줄 값 (예: 52%)
}

// 위 띠 그리기 (place = 내 지역 이름, onNextTurn = 다음 턴 버튼을 눌렀을 때)
export function renderTopbar(container: HTMLElement, place: string, stats: TopStat[], dateText: string, onNextTurn: () => void): void {
  const items = stats.map((s) => `<span class="top-stat">${s.label} <b>${s.value}</b></span>`).join(''); // 지표들
  container.innerHTML = `
    <span class="top-place serif">${place}</span>
    <div class="top-stats">${items}</div>
    <div class="top-date">${dateText}</div>
    <button class="next-turn">다음 턴 ▶</button>
  `; // 지역 이름 | 지표 | 날짜 | 버튼
  container.querySelector('.next-turn')!.addEventListener('click', onNextTurn); // 버튼 연결
}
