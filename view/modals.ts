// ─────────────────────────────────────────────
// view/modals.ts
// 화면 위에 뜨는 창 두 개
//   ① 연대기 (되짚기, V-17 · 설계 원칙 8): 모든 기록을 시간순으로. 기록을 누르면 그 사건의 "씨앗부터 지금까지" 연결을 강조
//   ② 신문: 이번 턴 큰 기사 + 하단 작은 기사(전조 힌트, 설계 원칙 7)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)
import type { Review } from '../core/review'; // 검토 카드 내용 (G-60)
import { reviewBody, markSeen, wasSeen } from './review'; // 검토 카드 그리기 (V-58)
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
  back.addEventListener('click', (e) => { if (e.target === back) closeBack(back); }); // 바깥을 누르면 닫기
  back.querySelector('.modal-close')!.addEventListener('click', () => closeBack(back)); // ✕ 누르면 닫기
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
    body.querySelectorAll<HTMLElement>('.chr-go').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); closeBack(document.querySelector('.modal-back')); onLocate(b.dataset.unit!); })); // 📍 누르면 지도 이동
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
  review?: (optId: string) => Review; // 검토 카드 내용 (G-60 · V-58, 본문 오른쪽 320px)
}
export function openArticle(a: ArticleData, onChoose: (optionId: string) => void, onLocate: (unit: string) => void): void {
  const d = a.decision; // 사건
  let cur = d.locked ?? d.options[0].id; // 검토 카드에서 보는 선택지 (결재했으면 고른 것)
  const tabsHtml = () => d.options.map((o, i) => `<button class="${o.id === cur ? 'on' : ''} ${wasSeen(d.id, o.id) && o.id !== cur ? 'seen' : ''}" data-opt="${o.id}" ${d.locked && d.locked !== o.id ? 'disabled' : ''} title="${o.label}">${o.id === 'none' ? '–' : i + 1} ${o.label}<em>봄</em></button>`).join(''); // 선택지 탭
  const revHtml = () => { const o = d.options.find((x) => x.id === cur)!; return a.review ? reviewBody(a.review(cur), fxChips(o.fx, a.spread)) : `<div class="fx">${fxChips(o.fx, a.spread)}</div>`; }; // 검토 본문
  const quotes = d.tips.map((t) => `<p>“${t.text}” ${t.who.split(' · ')[0]} 측근은 이렇게 말했다.</p>`).join(''); // 측근 발언을 기사 인용처럼
  const briefs = a.briefs.slice(0, 3).map((b) => `<div class="${b.unit ? 'locatable' : ''}" ${b.unit ? `data-unit="${b.unit}"` : ''}><b>단신</b>${b.headline}</div>`).join('') || '<div><b>단신</b>특이사항 없음</div>'; // 단신 = 전조
  const body = openModal('', `
    <article class="news">
      <header class="mast"><h1>가람일보</h1><div class="line"><span>${a.dateText}</span><span>지역 종합 · 가상 신문</span><span>${d.icon ?? ''} ${a.place}</span></div></header>
      <div class="kicker">${a.place} · ${d.severity && d.severity > 1 ? '커진 사건' : '오늘의 현안'}</div>
      <h2>${d.title}</h2>
      <div class="sub">${d.badge ? `<span class="req-chip">${d.badge}</span> ` : ''}${d.required ? '<span class="req-chip">연말 필수 과제</span> ' : ''}${d.desc.replace(/^📍.+? · /, '')}</div>
      <div class="cols">
        <figure>${SCENE_BIG}<figcaption>보도 그림 (판화풍 그림 자리)</figcaption></figure>
        <aside class="news-review${d.locked ? ' signed' : ''}"><div class="rv-head"><b>대응 검토</b><span>${d.locked ? '결재함' : '결재 전엔 잠기지 않음'}</span></div><div class="rv-tabs">${tabsHtml()}</div><div class="rv-body">${revHtml()}</div><div class="rv-foot"><span></span><button class="btn-sign" ${d.locked ? 'disabled' : ''}>${d.locked ? '결재함' : '이걸로 결재'}</button></div>${d.locked ? '<span class="stamp">결정</span>' : ''}</aside>
        <div class="text"><p>${d.desc.replace(/^📍.+? · /, '').replace(/^\[[^\]]*\]\s*/, '')}</p>${d.quote ? `<p>${d.quote}</p>` : ''}${a.mapSvg ? `<div class="minimap">${a.mapSvg}<div>■ ${a.place.split(" ").pop()} · ${d.title.slice(0, 20)}</div></div>` : ""}${quotes}</div>
      </div>
      <div class="briefs">${briefs}</div>
    </article>`); // 제호 · 날짜 · 제목 · 그림 · 본문 2단 · 대응 · 단신
  body.closest('.modal')!.classList.add('news-modal'); // 신문용 창 모양 (style.css)
  const nr = body.querySelector<HTMLElement>('.news-review')!; // 검토 카드
  if (!d.locked) markSeen(d.id, cur); // 처음 탭도 본 것으로
  const bindTabs = () => nr.querySelectorAll<HTMLButtonElement>('.rv-tabs button:not([disabled])').forEach((t) => t.addEventListener('click', () => {
    if (d.locked) return; // 결재했으면 못 바꿈
    cur = t.dataset.opt!; markSeen(d.id, cur); // 살펴보기 (잠기지 않음)
    nr.querySelector('.rv-tabs')!.innerHTML = tabsHtml(); nr.querySelector('.rv-body')!.innerHTML = revHtml(); bindTabs(); // 탭 · 본문 다시 그리기
  }));
  bindTabs(); // 탭 연결
  nr.querySelector<HTMLButtonElement>('.btn-sign:not([disabled])')?.addEventListener('click', (e) => {
    (e.currentTarget as HTMLButtonElement).disabled = true; // 두 번 못 누르게
    nr.classList.add('signed'); // 나머지 탭 흐리게 (잠김)
    nr.insertAdjacentHTML('beforeend', '<span class="stamp">결정</span>'); // 인주 도장 찍기
    onChoose(cur); // 결재 (결정 패널과 같은 처리, 잠김)
    setTimeout(() => closeBack(document.querySelector('.modal-back')), 1200); // 도장을 잠깐 보여 준 뒤 닫기
  });

  body.querySelectorAll<HTMLElement>('.briefs [data-unit]').forEach((b) => b.addEventListener('click', () => { closeBack(document.querySelector('.modal-back')); onLocate(b.dataset.unit!); })); // 단신 → 그 지역으로
}

// 기사용 큰 장면 그림 (먹 + 인주 한 점, 판화풍 자리)
const SCENE_BIG = `<svg viewBox="0 0 330 200"><rect width="330" height="200" fill="#EDE6D8"/><circle cx="270" cy="46" r="20" fill="#C8402F"/>
  <rect x="18" y="60" width="40" height="140" fill="#2B2A27"/><rect x="66" y="36" width="46" height="164" fill="#2B2A27"/><rect x="120" y="80" width="34" height="120" fill="#2B2A27"/>
  <path d="M166 200v-56l24-20 24 20v56zM222 200v-46l20-16 20 16v46z" fill="#6B665D"/><path d="M270 200v-80h6v80zm8-76h46v24h-46z" fill="#2B2A27"/></svg>`;

// ② 신문은 view/paper.ts (신문 4면, G-58)
