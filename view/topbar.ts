// ─────────────────────────────────────────────
// view/topbar.ts
// 위 띠: 내 지역 이름 + 내 지표 3~4개 + 날짜 + 턴 관문 버튼 (시안 V-34 순서)
// 버튼 = 분기 버튼 / 연말 버튼 (G-57): 결재 안건이 남으면 잠김 ("결재 N건 남음")
// 1막(구의원 ~)은 내 지표, 2막(대통령)은 국가 지표로 바뀔 자리
// ─────────────────────────────────────────────

// 위 띠에 보여줄 지표 하나
export interface TopStat {
  label: string; // 이름 (예: 지지율)
  value: string; // 보여줄 값 (예: 52%)
}

// 턴 관문 버튼 상태 (core/calendar.ts Gate에서 필요한 것만)
export interface TurnButton {
  label: string; // 버튼 글
  hint: string; // 마우스를 올리면 보이는 설명
  ready: boolean; // 켜졌나
  year: boolean; // 연말 버튼인가
}

// 위 띠 그리기 (place = 내 지역 이름, button = 턴 관문 버튼, onNextTurn = 버튼을 눌렀을 때)
export function renderTopbar(container: HTMLElement, place: string, stats: TopStat[], dateText: string, button: TurnButton, onNextTurn: () => void): void {
  const items = stats.map((s) => `<span class="top-stat">${s.label} <b>${s.value}</b></span>`).join(''); // 지표들
  container.innerHTML = `
    <span class="top-place serif">${place}</span>
    <div class="top-stats">${items}</div>
    <div class="top-date">${dateText}</div>
    <button class="next-turn ${button.ready ? '' : 'locked'} ${button.year ? 'year' : ''}" title="${button.hint}" aria-disabled="${!button.ready}">${button.label}</button>
  `; // 지역 이름 | 지표 | 날짜 | 버튼
  container.querySelector('.next-turn')!.addEventListener('click', onNextTurn); // 버튼 연결
}
