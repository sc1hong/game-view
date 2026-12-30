// ─────────────────────────────────────────────
// view/tree.ts
// 앞을 내다보기 · 나비효과 나무 (V-47 · G-49), 기사 화면과 같은 문법의 전면 창
//   - 예상한 길 (고르기 전): 지금 선택 → 1수(실선 · 숫자 칩) → 2수(점선 · 범위만) → 3수(흐림) → '???' 종이 안개
//     측근이 강조하는 가지 = 색 없이 굵은 먹 연결선 + 노드 이름 배지, 아래에 두 측근 말풍선 나란히
//   - 실제로 간 길 (터진 뒤): 연대기 되짚기 고리를 씨앗부터 세로로
//   - 측근 세 속성 (V-47 시안 2-main-c.html): 경험 = 단 깊이(그 너머 안개) · 능력 = 2수 칩 오차 막대 길이 ·
//     충성(정직) 낮음 = 숫자는 보통처럼 + 지나치게 확신하는 말투 — 부풀림은 '지난 길 돌아보기' 탭에서만 드러남
//   - 탭 2개: [앞을 내다보기] [지난 길 돌아보기] (예측 점 → 실제 네모, 눈금 −5 ~ +5)
// 나무 데이터: core/forecast.ts (G-49 설계 전 임시 예시)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)
import type { Decision } from '../core/sim-types';
import type { ChronicleEntry } from '../core/chronicle';
import { traceBack } from '../core/chronicle';
import { buildForecast } from '../core/forecast';
import type { Reading } from '../core/forecast';
import { shortLabel } from '../core/calendar';
import type { Prediction } from '../core/predict';

// 나무 창에 보여 줄 측근 정보 (main.ts가 sim에서 모아 줌)
export interface TreeAide {
  name: string; // 이름
  role: string; // 성향 (정책통 등)
  level: number; // 경험 레벨 (단)
  dots: string; // 능력 점 (●●○○)
  hits: number; // 최근 적중
  total: number; // 최근 예측 수
  honest: boolean; // 충성 50 이상 (정직)
}
// 부호 붙이기
const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

// 전면 창 열기 (머리 = 먹 띠). 반환: 내용 상자
function openTreeModal(title: string, sub: string, body: string): HTMLElement {
  document.querySelector('.modal-back')?.remove(); // 열린 창 닫기
  const back = document.createElement('div'); // 어두운 배경
  back.className = 'modal-back'; // 꾸미기는 style.css
  back.innerHTML = `<div class="modal tree-modal"><div class="modal-head"><span><b class="serif">${title}</b><span class="tsub">${sub}</span></span><button class="modal-close" title="닫기 (Esc)">✕</button></div><div class="modal-body">${body}</div></div>`; // 창
  document.body.appendChild(back); // 화면에 붙이기
  const close = () => { closeBack(back); document.removeEventListener('keydown', esc); }; // 닫기
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; // Esc로 닫기
  document.addEventListener('keydown', esc); // Esc 연결
  back.addEventListener('click', (e) => { if (e.target === back) close(); }); // 바깥 누르면 닫기
  back.querySelector('.modal-close')!.addEventListener('click', close); // ✕
  return back.querySelector('.modal-body') as HTMLElement; // 내용 상자
}

// ① 예상한 길: 결재 안건 → 선택지별 가지 (SVG)
// depth = 측근이 읽어 주는 깊이, tips = 측근 조언 (말풍선 두 개)
export function openForecastTree(d: Decision, reading: Reading, aideInfo: TreeAide[] = [], past: Prediction[] = [], turn = 1): void {
  const depth = reading.depth; // 깊이 (측근 경험 레벨)
  const aideNames = d.tips.map((t) => t.who.split(' · ')[0]); // 측근 이름
  const nodes = buildForecast(d, reading, aideNames); // 나무 데이터 (core)
  const X = [14, 214, 462, 700, 900], NW = [172, 214, 206, 170], H = 58, ROW = 82; // 단계별 x · 노드 폭 · 높이 · 줄 간격
  // 줄 배치: 선택지마다 2수 가지 수만큼 줄을 차지하고, 지금 · 1수 노드는 그 가운데
  const ys: Record<string, number> = {}; // 노드 ID → y
  let row = 0; // 지금 줄
  for (const root of nodes.filter((n) => n.step === 0)) {
    const kids2 = nodes.filter((n) => n.step === 2 && n.parent === `${root.id}a`); // 이 선택지의 2수들
    const rows = Math.max(1, kids2.length); // 차지할 줄 수
    kids2.forEach((k, i) => { ys[k.id] = 16 + (row + i) * ROW; nodes.filter((n) => n.parent === k.id).forEach((c) => (ys[c.id] = ys[k.id])); }); // 2수 · 3수 줄
    ys[root.id] = ys[`${root.id}a`] = 16 + (row + (rows - 1) / 2) * ROW; // 지금 · 1수는 가운데
    row += rows; // 다음 선택지
  }
  const W = 1160, HT = 16 + row * ROW; // 그림 크기
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n])); // ID → 노드
  let svg = `<defs><radialGradient id="fog"><stop offset="0" stop-color="#FBF8F2" stop-opacity="0"/><stop offset=".55" stop-color="#E9E3D7" stop-opacity=".9"/><stop offset="1" stop-color="#FBF8F2" stop-opacity="0"/></radialGradient><filter id="blur"><feGaussianBlur stdDeviation="6"/></filter></defs>`; // 안개 무늬
  // 연결선 (노드 아래에 먼저)
  for (const n of nodes) {
    if (!n.parent) continue; // 뿌리는 선 없음
    const p = byId[n.parent]; // 부모
    const x1 = X[p.step] + NW[p.step], y1 = ys[p.id] + H / 2, x2 = X[n.step], y2 = ys[n.id] + H / 2, mx = (x1 + x2) / 2; // 곡선 좌표
    svg += `<path class="t-link l${n.step} ${n.hot && p.hot ? 'hot' : ''}" d="M${x1} ${y1} C${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}"/>`; // 곡선
  }
  // 마지막 단계 → 그 너머로 흐려지는 선
  const lastStep = depth >= 3 ? 3 : 2; // 보이는 마지막 단계
  nodes.filter((n) => n.step === lastStep).forEach((n) => (svg += `<path class="t-link l3" d="M${X[lastStep] + NW[lastStep]} ${ys[n.id] + H / 2} L${X[4] + 40} ${ys[n.id] + H / 2}"/>`));
  // 노드
  for (const n of nodes) {
    const w = NW[n.step]; // 폭
    const title = n.title.length > 14 ? `${n.title.slice(0, 14)}…` : n.title; // 긴 제목 자르기
    svg += `<g class="t-node ${n.step === 0 ? 'now' : `n${n.step}`}" transform="translate(${X[n.step]},${ys[n.id]})"><rect width="${w}" height="${H}" rx="8"/><title>${n.title}</title>
      <text x="12" y="${n.chips.length ? 24 : 35}">${title}</text>${n.chips.map((c, k) => `<text class="chip ${c.gain ? 'g' : ''}" x="${12 + k * 96}" y="44">${c.text}</text>`).join('')}${n.step === 2 && n.chips.length ? `<g class="t-err"><line x1="12" x2="${12 + Math.round(18 * reading.blur)}" y1="51" y2="51"/><line x1="12" x2="12" y1="48" y2="54"/><line x1="${12 + Math.round(18 * reading.blur)}" x2="${12 + Math.round(18 * reading.blur)}" y1="48" y2="54"/></g>` : ''}</g>`; // 상자 + 제목 + 칩 (2수 = 오차 막대: 능력이 낮을수록 김)
    const who = n.step === 0 && n.hot ? aideInfo.find((a) => a.name.startsWith(n.hot!)) : undefined; // 이 가지를 민 측근
    if (who) svg += `<text class="t-hit" x="${X[0] + 4}" y="${ys[n.id] + H + 14}">${who.name.slice(0, 1)} · 적중 ${who.total ? `${who.hits}/${who.total}` : '—'}</text>`; // 뿌리 노드 아래 적중
    if (n.hot && n.step < 3) svg += `<g class="t-badge" transform="translate(${X[n.step] + w - 4},${ys[n.id] + 4})"><circle r="11"/><text y="4">${n.hot}</text></g>`; // 측근 이름 배지
  }
  // 그 너머: 종이 안개 ???
  svg += `<rect x="${X[4]}" y="0" width="${W - X[4]}" height="${HT}" fill="url(#fog)"/><g filter="url(#blur)" opacity=".8"><ellipse cx="1040" cy="${HT * 0.3}" rx="110" ry="80" fill="#E4DDCF"/><ellipse cx="1020" cy="${HT * 0.72}" rx="120" ry="90" fill="#E4DDCF"/></g>
    <text class="t-fog" x="975" y="${HT / 2}">???</text><text x="935" y="${HT / 2 + 34}" class="t-fog-note">조사 · 측근이 늘면 더 멀리 보입니다</text>`;
  const aides = d.tips.map((t, i) => {
    const a = aideInfo.find((x) => t.who.startsWith(x.name)); // 측근 정보
    const pushed = (i === 0 ? d.options[1] : d.options[0])?.label ?? ''; // 이 측근이 민 대응
    const say = !a ? t.text // 정보 없음 → 원래 조언
      : !a.honest ? `틀림없습니다. 「${pushed}」면 확실히 됩니다. 걱정하실 건 아무것도 없습니다.` // 정직 낮음 = 지나친 확신
      : a.level < 3 ? `제 눈엔 「${pushed}」 쪽이 나아 보입니다만, 그다음은 저도 잘 모르겠습니다. 더 멀리는 안 보입니다.` // 경험 낮음 = 짧게 봄
      : `「${pushed}」 쪽이 뒤탈이 적습니다. 두세 수 뒤까지 보면 그렇습니다.`; // 노련함
    const foot = a ? `<small class="tip-foot">경험 <b>${a.level}단</b> · 능력 ${a.dots} · 지난 예측 적중 <b>${a.total ? `${a.hits}/${a.total}` : '아직 없음'}</b></small>` : ''; // 아래 줄
    return `<div class="tip"><span class="tip-face ${i ? 'b' : ''}">${t.who.slice(0, 1)}</span><div><p><b>${t.who}</b>${say}</p>${foot}</div></div>`; // 말풍선
  }).join(''); // 측근 말풍선 두 개
  // 지난 길 돌아보기: 측근별 예측 점 → 실제 네모 (부풀림은 여기서만 드러남)
  const X5 = (val: number) => 20 + (Math.max(-5, Math.min(5, val)) + 5) * 26; // −5 ~ +5 눈금 → x
  const pastRows = past.slice(0, 6).map((p) => {
    const ticks = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((k) => `<line x1="${X5(k)}" x2="${X5(k)}" y1="${k === 0 ? 4 : 20}" y2="${k === 0 ? 36 : 26}" class="ps-tick"/>`).join(''); // 눈금
    const marks = p.preds.map((e, i) => { const y = 12 + i * 10; return `<line class="ps-err" x1="${X5(e.value - e.err)}" x2="${X5(e.value + e.err)}" y1="${y}" y2="${y}"/><path class="ps-arrow" d="M${X5(e.value)} ${y} Q${(X5(e.value) + X5(p.actual)) / 2} ${y - 8} ${X5(p.actual)} 30"/><circle class="ps-dot ${i ? 'hollow' : ''}" cx="${X5(e.value)}" cy="${y}" r="4"/>`; }).join(''); // 측근 예측 점 + 오차 막대 + 예측 → 실제 점선
    const right = p.preds.map((e) => { const hit = Math.abs(e.value - p.actual) <= e.err; return `<div>${e.aide.slice(0, 1)} <b>${sign(e.value)}</b> → 실제 <b>${sign(p.actual)}</b> <small>(${hit ? '맞음' : `차이 ${sign(p.actual - e.value)}`})</small></div>`; }).join(''); // 오른쪽 글
    return `<div class="ps-row"><div class="ps-title"><b class="serif">${turn - p.turn ? `${turn - p.turn}턴 전` : '이번 턴'} · ${p.title.length > 18 ? p.title.slice(0, 18) + '…' : p.title}</b><small>「${p.choice}」 · 지지</small></div><svg class="ps-svg" viewBox="0 0 320 40">${ticks}<line x1="20" x2="300" y1="23" y2="23" class="ps-base"/>${marks}<rect class="ps-actual" x="${X5(p.actual) - 4}" y="26" width="8" height="8"/></svg><div class="ps-right">${right}</div></div>`; // 한 줄
  }).join('');
  const names = aideInfo.slice(0, 2).map((a) => a.name); // 범례 이름
  const body = openTreeModal('측근의 나무', `${d.title} · 멀리 갈수록 흐려집니다`, `
    <div class="tree-tabs"><button class="tt on" data-tab="ahead">앞을 내다보기</button><button class="tt" data-tab="past">지난 길 돌아보기</button></div>
    <div class="tree-pane" data-pane="ahead">
    <div class="cols-h"><span>지금 선택</span><span>1수 · 숫자</span><span>2수 · 범위만</span><span>${depth >= 3 ? '3수 · 흐림' : '3수 · (측근이 아직 못 봄)'}</span><span>그 너머</span></div>
    <svg class="tv" viewBox="0 0 ${W} ${HT}">${svg}</svg>
    <div class="tree-aides">${aides}</div>
    </div>
    <div class="tree-pane" data-pane="past" hidden>
      <div class="ps-legend"><span><i class="ps-dot-k"></i>${names[0] ?? '측근 1'} 예측</span><span><i class="ps-dot-k hollow"></i>${names[1] ?? '측근 2'} 예측</span><span><i class="ps-sq-k"></i>실제</span><span class="muted">화살표 = 예측 → 실제 · 눈금 −5 ~ +5 · 가로 막대 = 오차 폭</span></div>
      ${pastRows || '<p class="muted ps-empty">아직 지난 결정이 없습니다. 대응을 고르면 측근들의 예측과 실제 결과가 여기에 쌓입니다.</p>'}
    </div>`); // 탭 2개: 앞을 내다보기 · 지난 길 돌아보기
  body.querySelectorAll<HTMLButtonElement>('.tt').forEach((b) => b.addEventListener('click', () => { // 탭 바꾸기
    body.querySelectorAll('.tt').forEach((x) => x.classList.toggle('on', x === b)); // 켜진 탭
    body.querySelectorAll<HTMLElement>('.tree-pane').forEach((p) => (p.hidden = p.dataset.pane !== b.dataset.tab)); // 내용
  }));
}

// ② 실제로 간 길: 연대기 기록 하나의 원인 고리를 씨앗부터 세로 나무로
export function openActualTree(list: ChronicleEntry[], focusId: string): void {
  const chain = traceBack(list, focusId); // 씨앗 → 지금 (시간순)
  const nodes = chain.map((e, i) => `${i ? '<div class="edge v"></div>' : ''}<div class="node actual ${e.id === focusId ? 'focus' : ''} ${e.big ? 'big' : ''}"><small>${shortLabel(e.turn)}</small>${e.text}</div>`).join(''); // 위에서 아래로
  openTreeModal('실제로 간 길', '위가 씨앗, 아래가 지금 · 예상한 길과 비교해 보세요', `<div class="tree-v">${nodes || '<p class="muted">이어진 기록이 없습니다.</p>'}</div>`); // 세로 고리
}
