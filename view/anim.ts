// ─────────────────────────────────────────────
// view/anim.ts
// 창 연출 (평가 round 1 · A2): 모든 창(시작 · 올해의 과제 · 신문 · 결산 · 노선 고르기 등)이
//   열릴 때 0.24초 페이드 + 살짝 커지기, 닫힐 때 0.2초 페이드 + 살짝 작아지기
//   열기: 화면에 .modal-back이 붙으면 저절로 'enter' (창마다 코드를 고치지 않아도 됨)
//   닫기: back.remove() 대신 closeBack(back)
// ─────────────────────────────────────────────

// 닫는 연출 시간 (style.css의 back-out · modal-out과 같게)
const CLOSE_MS = 200;

// 창 닫기: 연출이 끝난 뒤 지우기 (그동안 클릭은 막음)
export function closeBack(el: Element | null | undefined): void {
  if (!el || el.classList.contains('closing')) return; // 없거나 이미 닫는 중
  el.classList.add('closing'); // 닫는 연출 시작 (style.css)
  setTimeout(() => el.remove(), CLOSE_MS); // 끝나면 지우기
}

// 여는 연출: 새 창이 붙으면 'enter'를 잠깐 붙임 (창 안을 다시 그려도 연출이 반복되지 않게 잠깐만)
new MutationObserver((list) => {
  for (const m of list) m.addedNodes.forEach((n) => {
    if (n instanceof HTMLElement && n.classList.contains('modal-back')) {
      n.classList.add('enter'); // 여는 연출
      setTimeout(() => n.classList.remove('enter'), 320); // 끝나면 떼기
    }
  });
}).observe(document.body, { childList: true }); // body에 바로 붙는 창만 보면 됨
