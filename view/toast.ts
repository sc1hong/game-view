// ─────────────────────────────────────────────
// view/toast.ts
// 알림: 지도 오른쪽 위에 잠깐 떴다가 사라지는 작은 쪽지
// onClick을 주면 누를 수 있는 알림이 된다 (예: 민원 알림 → 진행 서랍의 민원으로 이동)
// ─────────────────────────────────────────────

// 알림 하나 띄우기 (text = 내용, ms = 떠 있는 시간, onClick = 눌렀을 때 실행할 함수)
export function showToast(container: HTMLElement, text: string, ms = 4000, onClick?: () => void): void {
  const el = document.createElement('div'); // 쪽지 상자 만들기
  el.className = onClick ? 'toast clickable' : 'toast'; // 누를 수 있으면 표시 (style.css)
  el.textContent = text; // 내용 넣기
  if (onClick) el.addEventListener('click', () => { onClick(); el.remove(); }); // 누르면 실행하고 사라짐
  container.prepend(el); // 맨 위에 붙이기 (최신이 위)
  while (container.children.length > 5) container.lastElementChild?.remove(); // 최대 5개까지만 (오래된 것부터 지움)
  setTimeout(() => el.classList.add('hide'), ms); // 시간이 지나면 흐려지게
  setTimeout(() => el.remove(), ms + 500); // 흐려진 뒤 지우기
}
