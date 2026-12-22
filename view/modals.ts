// ─────────────────────────────────────────────
// view/modals.ts
// 화면 위에 뜨는 창 두 개
//   ① 연대기 (되짚기, V-17 · 설계 원칙 8): 모든 기록을 시간순으로. 기록을 누르면 그 사건의 "씨앗부터 지금까지" 연결을 강조
//   ② 신문: 이번 턴 큰 기사 + 하단 작은 기사(전조 힌트, 설계 원칙 7)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { ChronicleEntry } from '../core/chronicle';
import { traceBack } from '../core/chronicle';
import type { NewsItem } from '../core/sim-types';

// 창 껍데기 열기 (title = 제목, body = 내용 HTML) → 내용 상자 반환
function openModal(title: string, body: string): HTMLElement {
  document.querySelector('.modal-back')?.remove(); // 이미 열린 창이 있으면 닫기
  const back = document.createElement('div'); // 어두운 배경
  back.className = 'modal-back'; // 꾸미기는 style.css에서
  back.innerHTML = `<div class="modal"><div class="modal-head serif">${title}<button class="modal-close" title="닫기">✕</button></div><div class="modal-body">${body}</div></div>`; // 창
  document.body.appendChild(back); // 화면에 붙이기
  back.addEventListener('click', (e) => { if (e.target === back) back.remove(); }); // 바깥을 누르면 닫기
  back.querySelector('.modal-close')!.addEventListener('click', () => back.remove()); // ✕ 누르면 닫기
  return back.querySelector('.modal-body') as HTMLElement; // 내용 상자
}

// 종류별 표시 글자
const KIND_LABEL: Record<string, string> = { policy: '정책', decision: '결정', event: '사건', seed: '청구서', trade: '무역', facility: '시설' };

// ① 연대기 열기 (focusId = 처음부터 강조할 기록, onLocate = 지역 이동)
export function openChronicle(list: ChronicleEntry[], focusId: string | null, onLocate: (unit: string) => void): void {
  const body = openModal('📜 연대기 · 되짚기', ''); // 창 열기
  const draw = (focus: string | null) => {
    const chain = new Set(focus ? traceBack(list, focus).map((e) => e.id) : []); // 강조할 연결 (씨앗 → 지금)
    const rows = [...list].reverse().map((e) => `
      <li class="chr ${e.big ? 'big' : ''} ${chain.has(e.id) ? 'chain' : ''} ${e.id === focus ? 'focus' : ''}" data-id="${e.id}">
        <span class="chr-turn">${e.turn}년차</span>
        <span class="chr-kind k-${e.kind}">${KIND_LABEL[e.kind]}</span>
        <span class="chr-text">${e.text}</span>
        ${e.unit ? `<button class="chr-go" data-unit="${e.unit}" title="지도에서 보기">📍</button>` : ''}
      </li>`).join(''); // 최신이 위
    const chainText = focus && chain.size > 1 ? `<p class="chr-help">🔗 <b>강조된 줄</b>이 이 사건까지 이어진 씨앗들입니다 (아래가 먼저).</p>` : '<p class="chr-help">기록을 누르면 그 사건이 어디서 시작됐는지 거슬러 올라가 보여 줍니다.</p>'; // 도움말
    body.innerHTML = `${chainText}<ul class="chr-list">${rows}</ul>`; // 내용 채우기
    body.querySelectorAll<HTMLElement>('.chr').forEach((li) => li.addEventListener('click', () => draw(li.dataset.id!))); // 기록 누르면 되짚기
    body.querySelectorAll<HTMLElement>('.chr-go').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); document.querySelector('.modal-back')?.remove(); onLocate(b.dataset.unit!); })); // 📍 누르면 지도 이동
  };
  draw(focusId); // 처음 그리기
}

// ② 신문 열기
export function openNews(turn: number, news: NewsItem[], onLocate: (unit: string) => void): void {
  const big = news.filter((n) => !n.small); // 큰 기사
  const small = news.filter((n) => n.small); // 작은 기사 (전조)
  const body = openModal(`📰 ${turn}년차 신문`, `
    <div class="paper">
      ${big.length ? big.map((n, i) => `<h3 class="${i === 0 ? 'lead' : ''} serif">${n.headline}</h3>`).join('') : '<h3 class="serif">조용한 한 해</h3>'}
      <div class="paper-small"><b>단신</b>${small.length ? small.map((n) => `<p class="${n.unit ? 'locatable' : ''}" ${n.unit ? `data-unit="${n.unit}"` : ''}>· ${n.headline}</p>`).join('') : '<p>· 특이사항 없음</p>'}</div>
    </div>`); // 큰 기사 + 하단 단신
  body.querySelectorAll<HTMLElement>('[data-unit]').forEach((p) => p.addEventListener('click', () => { document.querySelector('.modal-back')?.remove(); onLocate(p.dataset.unit!); })); // 단신 누르면 지도 이동
}
