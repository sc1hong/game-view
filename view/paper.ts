// ─────────────────────────────────────────────
// view/paper.ts
// 신문 4면 화면 (G-58 · V-53): 면 탭 1 ~ 4, 신문 지면처럼
//   결정 필요 기사 = 맨 위 + 인주 '결재' 도장 (빨간 띠 대신, 주홍은 도장에만 쓰는 규칙 안)
//   결재 기사를 누르면 기사 크게 보기(V-44)로, 그 밖 기사는 지도 위치로 이동
//   지면 나누기 규칙은 core/paper.ts
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)
import type { PaperPage, Section } from '../core/paper';

// 마지막으로 본 면 (다시 열면 그 면, 단 결정 필요 기사가 있으면 그 면부터)
let lastPage: Section = 1;

// 신문 열기 (dateText = 날짜 줄, onDecision = 결재 기사 → 기사 크게 보기, onLocate = 지도 이동)
export function openPaper(pages: PaperPage[], dateText: string, onDecision: (id: string) => void, onLocate: (unit: string) => void): void {
  document.querySelector('.modal-back')?.remove(); // 열린 창 닫기
  const back = document.createElement('div'); // 어두운 배경
  back.className = 'modal-back'; // 꾸미기는 style.css
  document.body.appendChild(back); // 화면에 붙이기
  const close = () => closeBack(back); // 닫기
  back.addEventListener('click', (e) => { if (e.target === back) close(); }); // 바깥 누르면 닫기
  let now: Section = pages.find((p) => p.pending)?.no ?? lastPage; // 처음 보일 면 (결정 필요가 있는 면 우선)

  const draw = () => {
    lastPage = now; // 기억
    const page = pages.find((p) => p.no === now)!; // 지금 면
    const items = page.items.map((it, i) => `
      <article class="pp-item ${it.pending ? 'pending' : ''} ${it.small ? 'small' : ''} ${i === 0 && !it.small ? 'lead' : ''} ${it.decisionId || it.unit ? 'go' : ''}" data-i="${i}">
        ${it.badge ? `<span class="pp-badge ${it.badgeTone ?? 'muted'}">${it.badge}</span>` : ''}
        <h3 class="serif">${it.headline}</h3>
        ${it.desc && !it.small ? `<p>${it.desc}</p>` : ''}
        ${it.done ? `<small class="pp-done">결정함 — 「${it.done}」</small>` : ''}
        ${it.pending ? '<span class="pp-stamp">결재</span>' : ''}
      </article>`).join(''); // 기사들
    back.innerHTML = `
      <div class="modal paper-modal">
        <div class="modal-head"><b class="serif">가람일보</b><small class="pp-date">${dateText}</small><button class="modal-close" title="닫기">✕</button></div>
        <nav class="pp-tabs">${pages.map((p) => `<button class="pp-tab ${p.no === now ? 'on' : ''}" data-no="${p.no}">${p.no}면 ${p.icon} ${p.name}${p.pending ? ` <span class="pp-need">결재 ${p.pending}</span>` : p.items.length ? ` <small>${p.items.length}</small>` : ''}</button>`).join('')}</nav>
        <div class="modal-body pp-body">${items || '<p class="muted pp-empty">이 면에는 오늘 실린 기사가 없습니다.</p>'}</div>
      </div>`; // 머리 · 면 탭 · 기사
    back.querySelector('.modal-close')!.addEventListener('click', close); // ✕
    back.querySelectorAll<HTMLElement>('.pp-tab').forEach((b) => b.addEventListener('click', () => { now = Number(b.dataset.no) as Section; draw(); })); // 면 바꾸기
    back.querySelectorAll<HTMLElement>('.pp-item.go').forEach((el) => el.addEventListener('click', () => {
      const it = page.items[Number(el.dataset.i)]; // 누른 기사
      close(); // 신문 닫기
      if (it.decisionId) onDecision(it.decisionId); // 결재 기사 → 기사 크게 보기
      else if (it.unit) onLocate(it.unit); // 그 밖 → 지도 이동
    }));
  };
  draw(); // 처음 그리기
}
