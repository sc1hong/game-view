// ─────────────────────────────────────────────
// view/modals.ts
// 화면 위에 뜨는 창 두 개
//   ① 연대기 (되짚기, V-17 · 설계 원칙 8): 모든 기록을 시간순으로. 기록을 누르면 그 사건의 "씨앗부터 지금까지" 연결을 강조
//   ② 신문: 이번 턴 큰 기사 + 하단 작은 기사(전조 힌트, 설계 원칙 7)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { ChronicleEntry } from '../core/chronicle';
import { traceBack } from '../core/chronicle';
import type { NewsItem, Decision } from '../core/sim-types';
import { fxChips } from './chips';
import { openActualTree } from './tree';
import { shortLabel } from '../core/calendar';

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
        <span class="chr-turn">${shortLabel(e.turn)}</span>
        <span class="chr-kind k-${e.kind}">${KIND_LABEL[e.kind]}</span>
        <span class="chr-text">${e.text}</span>
        ${e.unit ? `<button class="chr-go" data-unit="${e.unit}" title="지도에서 보기">📍</button>` : ''}
      </li>`).join(''); // 최신이 위
    const chainText = focus && chain.size > 1 ? `<p class="chr-help">🔗 <b>강조된 줄</b>이 이 사건까지 이어진 씨앗들입니다 (아래가 먼저). <button class="trace tree-open">🌳 나무로 보기</button></p>` : '<p class="chr-help">기록을 누르면 그 사건이 어디서 시작됐는지 거슬러 올라가 보여 줍니다.</p>'; // 도움말 (+ 나비효과 나무 V-47)
    body.innerHTML = `${chainText}<ul class="chr-list">${rows}</ul>`; // 내용 채우기
    body.querySelectorAll<HTMLElement>('.chr').forEach((li) => li.addEventListener('click', () => draw(li.dataset.id!))); // 기록 누르면 되짚기
    body.querySelector('.tree-open')?.addEventListener('click', () => openActualTree(list, focus!)); // 실제로 간 길을 나무로
    body.querySelectorAll<HTMLElement>('.chr-go').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); document.querySelector('.modal-back')?.remove(); onLocate(b.dataset.unit!); })); // 📍 누르면 지도 이동
  };
  draw(focusId); // 처음 그리기
}

// ③ 기사 크게 보기 (V-44): 지도의 사건 '!'를 누르면 가상 지역 신문 「가람일보」 전면이 열리고, 거기서 바로 대응을 고른다
//    결정은 어느 화면에서 고르든 하나 (결재 안건과 같은 안건, 고르면 잠김). 신문사 이름은 가상
export interface ArticleData {
  decision: Decision; // 사건 (결재 안건)
  place: string; // 사건 지역 이름 (예: 경기도 파주시)
  dateText: string; // 날짜 줄 (예: 2026년 · 1년차)
  spread: number; // 예상 오차 폭
  briefs: NewsItem[]; // 하단 단신 (다음 사건 전조)
  mapSvg: string; // 작은 지도 (사건 시군구를 먹칠한 실제 경계 SVG)
}
export function openArticle(a: ArticleData, onChoose: (optionId: string) => void, onLocate: (unit: string) => void): void {
  const d = a.decision; // 사건
  const choices = d.options.map((o, i) => `
    <button class="choice${d.locked === o.id ? ' picked' : ''}" data-opt="${o.id}" ${d.locked ? 'disabled' : ''}>
      <span class="no">${o.id === 'none' ? '–' : i + 1}</span>
      <span class="txt"><b>${o.label}</b>${o.means && o.means !== '—' ? `<span class="means">${o.means}</span>` : ''}<span class="fx">${fxChips(o.fx, a.spread) || `<span class="c">${o.hint}</span>`}</span></span>
      ${d.locked === o.id ? '<span class="stamp">결정</span>' : ''}
    </button>`).join(''); // 대응 선택지 (결정 패널과 같은 모양)
  const quotes = d.tips.map((t) => `<p>“${t.text}” ${t.who.split(' · ')[0]} 측근은 이렇게 말했다.</p>`).join(''); // 측근 발언을 기사 인용처럼
  const briefs = a.briefs.slice(0, 3).map((b) => `<div class="${b.unit ? 'locatable' : ''}" ${b.unit ? `data-unit="${b.unit}"` : ''}><b>단신</b>${b.headline}</div>`).join('') || '<div><b>단신</b>특이사항 없음</div>'; // 단신 = 전조
  const body = openModal('', `
    <article class="news">
      <header class="mast"><h1>가람일보</h1><div class="line"><span>${a.dateText}</span><span>지역 종합 · 가상 신문</span><span>${d.icon ?? ''} ${a.place}</span></div></header>
      <div class="kicker">${a.place} · ${d.severity && d.severity > 1 ? '커진 사건' : '오늘의 현안'}</div>
      <h2>${d.title}</h2>
      <div class="sub">${d.desc}</div>
      <div class="cols">
        <figure>${SCENE_BIG}<figcaption>보도 그림 (판화풍 그림 자리)</figcaption></figure>
        <div class="text"><p>${a.place}에서 ${d.desc}</p>${a.mapSvg ? `<div class="minimap">${a.mapSvg}<div>■ ${a.place.split(" ").pop()} · ${d.title.slice(0, 20)}</div></div>` : ""}${quotes}<p>구의회 안팎에서는 이번 일이 다음 선거까지 이어질 것이라는 말이 나온다. 결정은 이제 구의원의 몫이다.</p></div>
      </div>
      <div class="respond${d.locked ? ' done' : ''}"><div class="lab">구의원의<br>대응</div><div class="choices">${choices}</div></div>
      <div class="briefs">${briefs}</div>
    </article>`); // 제호 · 날짜 · 제목 · 그림 · 본문 2단 · 대응 · 단신
  body.closest('.modal')!.classList.add('news-modal'); // 신문용 창 모양 (style.css)
  body.querySelectorAll<HTMLButtonElement>('.choice:not([disabled])').forEach((btn) => btn.addEventListener('click', () => {
    btn.classList.add('picked'); // 고른 선택지 표시
    btn.insertAdjacentHTML('beforeend', '<span class="stamp">결정</span>'); // 인주 도장 찍기
    body.querySelector('.respond')!.classList.add('done'); // 나머지 흐리게 (잠김)
    onChoose(btn.dataset.opt!); // 고르기 (결재 안건과 같은 처리, 잠김)
    setTimeout(() => document.querySelector('.modal-back')?.remove(), 1200); // 도장을 잠깐 보여 준 뒤 닫기
  }));
  body.querySelectorAll<HTMLElement>('.briefs [data-unit]').forEach((b) => b.addEventListener('click', () => { document.querySelector('.modal-back')?.remove(); onLocate(b.dataset.unit!); })); // 단신 → 그 지역으로
}

// 기사용 큰 장면 그림 (먹 + 인주 한 점, 판화풍 자리)
const SCENE_BIG = `<svg viewBox="0 0 330 200"><rect width="330" height="200" fill="#EDE6D8"/><circle cx="270" cy="46" r="20" fill="#C8402F"/>
  <rect x="18" y="60" width="40" height="140" fill="#2B2A27"/><rect x="66" y="36" width="46" height="164" fill="#2B2A27"/><rect x="120" y="80" width="34" height="120" fill="#2B2A27"/>
  <path d="M166 200v-56l24-20 24 20v56zM222 200v-46l20-16 20 16v46z" fill="#6B665D"/><path d="M270 200v-80h6v80zm8-76h46v24h-46z" fill="#2B2A27"/></svg>`;

// ② 신문 열기
export function openNews(turn: number, news: NewsItem[], onLocate: (unit: string) => void): void {
  const big = news.filter((n) => !n.small); // 큰 기사
  const small = news.filter((n) => n.small); // 작은 기사 (전조)
  const body = openModal(`📰 ${shortLabel(turn)} 신문`, `
    <div class="paper">
      ${big.length ? big.map((n, i) => `<h3 class="${i === 0 ? 'lead' : ''} serif">${n.headline}</h3>`).join('') : '<h3 class="serif">조용한 분기</h3>'}
      <div class="paper-small"><b>단신</b>${small.length ? small.map((n) => `<p class="${n.unit ? 'locatable' : ''}" ${n.unit ? `data-unit="${n.unit}"` : ''}>· ${n.headline}</p>`).join('') : '<p>· 특이사항 없음</p>'}</div>
    </div>`); // 큰 기사 + 하단 단신
  body.querySelectorAll<HTMLElement>('[data-unit]').forEach((p) => p.addEventListener('click', () => { document.querySelector('.modal-back')?.remove(); onLocate(p.dataset.unit!); })); // 단신 누르면 지도 이동
}
