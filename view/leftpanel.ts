// ─────────────────────────────────────────────
// view/leftpanel.ts
// 왼쪽 패널: ① 내 캐릭터 카드 (초상 · 이름 · 자리 · 지지율 막대 · 신념)
//            ② 결재 안건 = 사건 → 대응 선택 (G-41)
//               - 이번 턴 안건 1~3개를 위쪽 번호 탭으로 넘김 (● 결정함 / ○ 아직)
//               - 대응마다 수단 · 이름 · 예상 효과 숫자(범위 포함, V-41 · G-43) · 기조 표시
//               - 누르면 살펴보기(검토 카드, 잠기지 않음 · G-60 · V-58) → [이걸로 결재]를 눌러야 "결정" 도장 + 잠김 (되돌리기 없음). 결과는 다음 턴 아침 신문
//               - 안건이 없으면 머리만 남기고 접힘 (V-42)
// ※ 초상 · 장면 그림은 단순 실루엣. sjlee 디자인(V-33 · V-37)이 나오면 교체
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Player } from '../core/progress';
import type { Decision } from '../core/sim-types';
import { fxChips } from './chips';
import { traceOf } from '../core/traces'; // 선택지마다 지도 흔적 1종 (G-56 ③ · V-52)
import { ICON } from './icons'; // 선 아이콘 (V-56)
import type { Review } from '../core/review'; // 검토 카드 내용 (G-60)
import { reviewBody, markSeen, wasSeen } from './review'; // 검토 카드 그리기 (V-58)

// 흔적 꼬리표: 종류 → 선 아이콘 + 글자 (민심 색은 기본값이라 꼬리표 없음, V-56)
const TRACE_TAG: Record<string, [string, string]> = { spread: ['spread', '민원 번짐'], move: ['move', '이사'], banner: ['banner', '현수막'], build: ['build', '건물 생김'], land: ['landchg', '땅 바뀜'] };

// 결재 패널 보기 방식 (단계적 공개): simple = 1 ~ 2턴 (대응 2개 + 무대응 · 숫자 칩 2개), traces = 흔적 꼬리표를 보일지
export interface DecisionView { simple: boolean; traces: boolean; review?: (d: Decision, optId: string) => Review } // review = 검토 카드 내용 (있으면 살펴보기 → 결재 2단계)

// 살펴보는 중인 선택지 (안건 ID → 선택지 ID, 다시 그려도 유지)
const reviewing: Record<string, string> = {};

// 단순 실루엣 초상 (SVG, 먹색)
const PORTRAIT = '<svg width="32" height="32" viewBox="0 0 30 30"><circle cx="15" cy="11" r="6" fill="currentColor"/><path d="M3 30c1-8 6-11 12-11s11 3 12 11z" fill="currentColor"/></svg>';

// 장면 그림 자리: 아파트 실루엣 + 주홍 해 한 점 (판화풍 그림이 나오면 사건 종류별로 교체)
const SCENE = `<svg viewBox="0 0 160 60" class="scene-svg"><circle cx="132" cy="16" r="8" fill="var(--inju)"/>
  <rect x="8" y="18" width="18" height="42" fill="var(--meok)"/><rect x="30" y="10" width="20" height="50" fill="var(--meok)"/>
  <rect x="54" y="24" width="16" height="36" fill="var(--meok)"/><path d="M76 60V40l10-8 10 8v20zM100 60V44l8-6 8 6v16z" fill="var(--meok2)"/></svg>`;

// 내 캐릭터 카드 그리기 (support = 내 지지율, stanceName = 내 기조)
export function renderCharacter(container: HTMLElement, player: Player, support: number, stanceName: string): void {
  container.innerHTML = `
    <div class="portrait" title="초상 자리 (디자인 예정)">${PORTRAIT}</div>
    <div class="char-info">
      <b class="serif">${player.name}</b>
      <small>${player.title}</small>
      <span class="gold-bar" title="내 지지율 ${support}%"><i style="width:${support}%"></i></span>
      <span class="char-support">지지율 ${support}% · 기조 ${stanceName} · 신념 ${player.belief}</span>
    </div>
  `; // 초상 + 이름 · 자리 · 지지율 막대 · 기조 · 신념
}

// 지금 보고 있는 안건 번호 (다시 그려도 유지)
let viewIdx = 0;
// 사용자가 직접 접었는지 (안건이 있으면 기본은 펼침)
let userCollapsed = false;
// 결재 창이 열려 있나 (V-61: 평소엔 닫힘, '이번 분기 할 일'을 누르면 패널 오른쪽에 뜸)
let panelOpen = false;

// 할 일 i번 안건으로 결재 창 열기
export function openDecisionAt(i: number): void { viewIdx = i; userCollapsed = false; panelOpen = true; }
// 결재 창 닫기
export function closeDecision(): void { panelOpen = false; }
// 결재 창이 열려 있나
export const isDecisionOpen = () => panelOpen;

// 결재 안건 그리기
// decisions = 이번 턴 안건, spreadOf = 안건 지역의 예상 오차 폭, onChoose = 대응 고르기, onTrace = 배경 보기
// onHover = 선택지에 마우스를 올렸을 때 (지도 미리보기, 없으면 null로 끔)
// onTree = 나비효과 나무 보기 (V-47)
export function renderDecision(container: HTMLElement, decisions: Decision[], spreadOf: (d: Decision) => number, onChoose: (decisionId: string, optionId: string) => void, onTrace: (entryId: string) => void, onHover: (d: Decision | null, optionId: string | null) => void = () => {}, onTree: (d: Decision) => void = () => {}, view: DecisionView = { simple: false, traces: true }): void {
  const open = decisions.filter((d) => !d.locked).length; // 아직 안 고른 안건 수
  if (viewIdx >= decisions.length) viewIdx = Math.max(0, decisions.length - 1); // 번호가 넘치면 마지막으로
  const d = decisions[viewIdx] ?? null; // 지금 보는 안건
  const collapsed = !d || userCollapsed; // 안건이 없거나 사용자가 접었으면 접힘
  container.classList.toggle('collapsed', collapsed); // 접힘 상태 반영
  container.classList.toggle('open', panelOpen && !!d); // 결재 창 열림 (V-61)

  // 안건 번호 탭 (● 결정함 / ○ 아직)
  const tabs = decisions.length > 1
    ? `<div class="dtabs">${decisions.map((x, i) => `<button class="dtab ${i === viewIdx ? 'on' : ''} ${x.locked ? 'done' : ''}" data-i="${i}" title="${x.title}">${x.locked ? '●' : '○'} ${i + 1}</button>`).join('')}</div>`
    : ''; // 안건이 하나면 탭 없음

  // 대응 선택지 (잠긴 안건은 고른 것만 강조, 나머지는 흐리게)
  const opts = d
    ? (view.simple && d.kind === 'issue' ? d.options.filter((o) => o.id === 'none' || d.options.filter((x) => x.id !== 'none' && x.id !== 'stance').indexOf(o) >= 0 && d.options.filter((x) => x.id !== 'none' && x.id !== 'stance').indexOf(o) < 2) : d.options).map((o, i) => {
        const picked = d.locked === o.id ? ' picked' : !d.locked && reviewing[d.id] === o.id ? ' reviewing' : ''; // 고른 대응 · 살펴보는 대응
        const fx = fxChips(o.fx, spreadOf(d), [], view.simple ? 2 : 3); // 숫자 칩 (얻는 것 = 테두리 / 대가 = 채움, 범위 + 오차 막대) — 최대 3개, 1 ~ 2턴은 2개
        const st = o.stance === 'fit' ? '<span class="st fit" title="내 기조와 맞음 → 신념 ↑, 지지 ×1.2">기조 ✓</span>' : o.stance === 'fit2' ? '<span class="st fit" title="보조 기조와 맞음 → 지지 ×1.1">보조 ✓</span>' : o.stance === 'clash' ? '<span class="st clash" title="내 기조와 어긋남 → 신념 ↓, 지지 ×0.8">기조 ✗</span>' : ''; // 기조 표시
        const tr = traceOf(d, o); // 이 대응이 지도에 남길 흔적
        return `<button class="choice${picked}" data-opt="${o.id}" ${d.locked ? 'disabled' : ''}>
          <span class="no">${o.id === 'none' ? '–' : i + 1}</span>
          <span class="txt"><b>${o.label}</b>${o.means && o.means !== '—' ? `<span class="means">${o.means}</span>` : ''}${st}${view.traces && TRACE_TAG[tr.kind] ? `<span class="trace-chip t-${tr.kind}" title="지도 흔적: ${tr.label}">${ICON[TRACE_TAG[tr.kind][0]]}<span class="tl">${TRACE_TAG[tr.kind][1]}</span></span>` : ''}
            <span class="fx">${fx || `<span class="c">${o.hint}</span>`}</span></span>
          ${d.locked === o.id ? '<span class="stamp">결정</span>' : !d.locked && wasSeen(d.id, o.id) && reviewing[d.id] !== o.id ? '<em class="seen-mark">봄</em>' : ''}
        </button>`; // 대응 한 줄 (고른 것에는 인주 도장)
      }).join('')
    : '';

  // 검토 카드 (살펴보는 선택지가 있고 아직 결재 전일 때)
  const rOpt = d && !d.locked && view.review ? d.options.find((o) => o.id === reviewing[d.id]) : undefined; // 살펴보는 선택지
  const revBlock = d && rOpt && view.review
    ? `<div class="review-in">${reviewBody(view.review(d, rOpt.id), '')}<div class="rv-foot"><span>결재 전엔 잠기지 않음 · 다른 대응도 눌러 비교</span><button class="btn-sign">이걸로 결재</button></div></div>`
    : d && !d.locked && view.review ? '<p class="rv-hint">대응을 누르면 장단을 살펴볼 수 있습니다 (결재 전엔 잠기지 않음)</p>' : ''; // 검토 카드 · 안내

  // 안건 내용
  const body = !d
    ? '<p class="decision-desc">이번 분기 결재할 안건이 없습니다. <b>다음 분기 ▶</b></p>'
    : `${tabs}${SCENE}
       <span class="kind-chip">${d.icon ?? '📋'} ${d.severity && d.severity > 1 ? '<span class="inju">커진 사건</span>' : ''}</span>
       ${d.badge ? `<span class="req-chip">${d.badge}</span>` : ''}${d.required ? '<span class="req-chip" title="이 안건을 결정해야 연말로 넘어갈 수 있다 · 무대응도 기록에 남는다">연말 필수 과제</span>' : ''}<b class="serif decision-title">${d.title}</b>
       <p class="decision-desc">${d.desc}</p>
       <div class="tips">${d.tips.map((t, i) => `<div class="tip"><span class="tip-face ${i ? 'b' : ''}">${t.who.slice(0, 1)}</span><p><b>${t.who}</b>${t.text}${i === 0 ? '<br><button class="foresee" title="측근이 몇 수 앞까지 읽어 준다 (V-47)">앞을 내다보기 ›</button>' : ''}</p></div>`).join('')}</div>
       <div class="choices${d.locked ? ' done' : ''}">${opts}</div>
       ${revBlock}
       <button class="trace" title="이 안건이 생긴 배경을 연대기에서 본다">📜 배경 보기</button>`;

  container.innerHTML = `
    <button class="decision-head"><span class="kind">결재 안건</span>${decisions.length ? `<span class="due">${open ? `${open}건 남음` : '모두 결정'}</span>` : '<span class="due muted">없음</span>'}<span class="fold" title="닫기">✕</span></button>
    <div class="decision-body">${body}</div>
  `; // 먹색 머리 띠 + 내용

  // 머리 → 접기 / 펼치기
  container.querySelector('.decision-head')!.addEventListener('click', () => { panelOpen = false; onHover(null, null); container.classList.remove('open'); container.dispatchEvent(new Event('redraw')); }); // 머리 ✕ → 결재 창 닫기 (V-61)
  if (!d) return; // 안건이 없으면 끝
  // 탭 → 다른 안건 보기
  container.querySelectorAll<HTMLElement>('.dtab').forEach((b) => b.addEventListener('click', () => { viewIdx = Number(b.dataset.i); renderDecision(container, decisions, spreadOf, onChoose, onTrace, onHover, onTree); }));
  // 선택지에 마우스를 올리면 지도 미리보기 (V-43: 오를 곳 ▲ · 내릴 곳 ▼), 벗어나면 끔
  container.querySelectorAll<HTMLButtonElement>('.choice:not([disabled])').forEach((btn) => {
    btn.addEventListener('mouseenter', () => onHover(d, btn.dataset.opt!)); // 미리보기 켜기
    btn.addEventListener('mouseleave', () => (reviewing[d.id] ? onHover(d, reviewing[d.id]) : onHover(null, null))); // 미리보기 끄기 (살펴보는 중이면 그 선택지로)
  });
  // 대응 고르기 (잠긴 안건은 버튼이 꺼져 있음)
  const redraw = () => renderDecision(container, decisions, spreadOf, onChoose, onTrace, onHover, onTree, view); // 다시 그리기
  const sign = (optId: string) => { // 결재 (잠김)
    onHover(null, null); // 미리보기 끄기
    delete reviewing[d.id]; // 살펴보기 끝
    const next = decisions.findIndex((x, i) => i !== viewIdx && !x.locked); // 다음에 볼 안 고른 안건
    onChoose(d.id, optId); // 고르기 (main이 다시 그림)
    setTimeout(() => { if (next >= 0) viewIdx = next; else panelOpen = false; container.dispatchEvent(new Event('redraw')); }, 1400); // 도장을 1.4초 보여 준 뒤 다음 안건으로 (없으면 닫기)
  };
  container.querySelectorAll<HTMLButtonElement>('.choice:not([disabled])').forEach((btn) => btn.addEventListener('click', () => {
    const opt = btn.dataset.opt!; // 누른 선택지
    if (!view.review) { sign(opt); return; } // 검토 카드가 없으면 예전처럼 바로 결재
    reviewing[d.id] = opt; markSeen(d.id, opt); // 살펴보기 (잠기지 않음)
    redraw(); onHover(d, opt); // 다시 그리고 지도 미리보기 유지
    container.querySelector('.review-in')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // 검토 카드 보이게
  }));
  container.querySelector('.btn-sign')?.addEventListener('click', () => sign(reviewing[d.id])); // [이걸로 결재]

  container.querySelector('.trace')!.addEventListener('click', () => onTrace(d.origin)); // 되짚기
  container.querySelector('.foresee')?.addEventListener('click', () => onTree(d)); // 앞을 내다보기 (V-47)
}

// 새 턴이 되면 첫 안건부터 보이게
export function resetDecisionView(): void {
  viewIdx = 0; // 첫 안건
  userCollapsed = false; // 펼침
  panelOpen = false; // 새 분기엔 닫힌 채로 (할 일 목록에서 연다)
}

// 아직 안 고른 첫 안건으로 (턴 관문 버튼이 잠겨 있을 때 눌렀을 때, G-57)
export function focusPendingDecision(decisions: Decision[]): void {
  const i = decisions.findIndex((x) => !x.locked); // 안 고른 첫 안건
  if (i >= 0) viewIdx = i; // 그쪽으로
  userCollapsed = false; // 펼침
  panelOpen = i >= 0; // 결재 창 열기 (V-61)
}
