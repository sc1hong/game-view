// ─────────────────────────────────────────────
// view/progresspanel.ts
// 진행 서랍 (V-42: 평소엔 숨김, 메뉴 '진'을 누르면 오른쪽에서 밀려 나와 지도 위에 겹침)
// 칸: 민원 / 목표 / 진행 중 사업 / 안건 · 법안 / 측근 · 사단 / 시설 수요 / 세계 무역 / 나라 상황
// 위치가 있는 항목을 누르면 지도가 그 위치로 이동한다 (onLocate)
// 승진하면 이 목록에 항목이 늘어나는 구조 (V-28)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Progress } from '../core/progress';
import type { GameState, StatKey } from '../core/types';
import type { TradeState } from '../core/trade';
import { TRADE_ITEMS, PARTNERS } from '../core/trade';
import { NEED_LABELS } from '../core/facilities';

// 나라 지표 이름 (AI 정부가 운영하는 나라 상황)
const STAT_LABELS: Record<StatKey, string> = {
  economy: '경제', // 경제
  happiness: '생활 만족도', // 국민 생활
  environment: '환경', // 환경
  support: '정부 지지율 (여론조사)', // 정부 지지율
};

// 진행 패널에 보여줄 내용 묶음
export interface ProgressPanelData {
  progress: Progress; // 목표 · 사업 · 안건 · 측근 · 민원
  state: GameState; // 나라 상황
  needs: Record<string, number>; // 시설 수요 (4단계)
  trade: TradeState; // 세계 무역 (5단계)
  unitName: (code: string) => string; // 시군구 코드 → 짧은 이름
  stars?: number; // 시작 난이도 별 (G-44)
  merit?: number; // 공적 배율
}

// 어떤 칸이 펼쳐져 있는지 기억 (다시 그려도 유지되게 바깥에 보관 + 브라우저에 저장)
const STORE_KEY = 'gv.openSections'; // 브라우저 저장 이름
const openSections = new Set<string>(loadOpen()); // 펼쳐진 칸 목록
let focusId: string | null = null; // 다음에 그릴 때 화면에 보이도록 스크롤할 칸

// 저장된 펼침 상태 읽기 (실패하거나 없으면 기본값)
function loadOpen(): string[] {
  try { const v = localStorage.getItem(STORE_KEY); if (v) return JSON.parse(v); } catch { /* 저장소를 못 쓰는 환경이면 무시 */ }
  return ['goals', 'projects', 'complaints']; // 기본: 목표 · 사업 · 민원 펼침
}
// 펼침 상태 저장 (실패해도 무시)
function saveOpen(): void {
  try { localStorage.setItem(STORE_KEY, JSON.stringify([...openSections])); } catch { /* 무시 */ }
}

// 특정 칸을 펼치고 다음에 그릴 때 그 칸으로 스크롤 (예: 민원 알림을 눌렀을 때)
export function focusSection(id: string): void {
  openSections.add(id); // 펼침
  focusId = id; // 스크롤 예약
  saveOpen(); // 저장
}

// 진행 정도 막대 HTML (v = 0~1, color = 막대 색 이름)
const bar = (v: number, color = 'jok') => `<span class="pbar"><span class="${color}" style="width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%"></span></span>`;

// 접이식 칸 하나 HTML (id = 칸 구분, title = 제목, count = 개수, body = 내용)
function section(id: string, title: string, count: number | null, body: string): string {
  const open = openSections.has(id) ? ' open' : ''; // 펼침 상태
  const badge = count === null ? '' : ` <span class="count">${count}</span>`; // 개수 표시
  return `<details data-sec="${id}"${open}><summary class="serif">${title}${badge}</summary>${body}</details>`; // HTML 접이식 상자
}

// 변화량을 화살표로 (+3 → ▲3)
const trendText = (t: number) => (t > 0 ? `<span class="up">▲${t}</span>` : t < 0 ? `<span class="down">▼${-t}</span>` : '<span class="muted">–</span>');

// 진행 패널 그리기 (onLocate = 시군구로 이동, onLocateTag = 그 산업 지역 보기)
export function renderProgressPanel(container: HTMLElement, d: ProgressPanelData, onLocate: (unit: string) => void, onLocateTag: (tag: string) => void, onClose: () => void): void {
  const { progress: p, state, unitName } = d; // 내용 꺼내기
  const loc = (unit?: string) => (unit ? ` data-unit="${unit}"` : ''); // 위치가 있으면 누를 수 있게 표시

  // ① 목표 (큰 목표 · 측근 제안 · 지역 요청)
  const goals = p.goals.map((g) => `<li><span class="kind">${g.kind}</span> ${g.title} ${bar(g.progress, 'gold')}<small>${g.note}</small></li>`).join('');

  // ② 진행 중 사업 (진행 막대 + 남은 턴 + 위험 신호)
  const projects = p.projects.map((pr) => `<li class="locatable"${loc(pr.unit)}><span class="row"><span>${pr.name}${pr.risk ? ' <span class="risk" title="반대 기류 · 위험 신호">⚠</span>' : ''}</span><span class="muted">${pr.turnsLeft}턴</span></span>${bar(pr.progress)}<small>${unitName(pr.unit)}</small></li>`).join('');

  // ③ 안건 · 법안
  const agendas = p.agendas.map((a) => `<li class="${a.unit ? 'locatable' : ''}"${loc(a.unit)}>${a.title}<small>${a.dueIn === 0 ? '이번 턴 표결' : `${a.dueIn}턴 뒤 표결`}</small></li>`).join('');

  // ④ 측근 · 사단
  const aides = p.aides.map((a) => `<li class="${a.unit ? 'locatable' : ''}"${loc(a.unit)}>${a.name} <span class="kind">${a.role}</span><small>경험 Lv.${a.level ?? 1} · 능력 ${a.ability ?? 50} · 충성 ${a.loyalty}</small></li>`).join('');

  // ⑤ 시설 수요 (4단계: 100이 넘으면 대란)
  const needs = Object.entries(NEED_LABELS).map(([k, label]) => {
    const v = d.needs[k] ?? 0; // 수요 값
    return `<li><span class="row"><span>${label}</span><span class="${v >= 80 ? 'down' : 'muted'}">${v >= 80 ? '⚠ ' : ''}${Math.round(v)}</span></span>${bar(v / 100, v >= 80 ? 'inju' : 'jok')}</li>`; // 수요 막대
  }).join('');

  // ⑥ 세계 무역 (5단계: 품목 지수 + 교역국 관계)
  const items = TRADE_ITEMS.map((i) => `<li class="locatable" data-tag="${i.tag}"><span class="row"><span>${i.name}</span><span>${Math.round(d.trade.items[i.id])} ${trendText(d.trade.trend[i.id])}</span></span>${bar(d.trade.items[i.id] / 180)}</li>`).join(''); // 품목 (누르면 산업 지역 보기)
  const partners = PARTNERS.map((pt) => `<span class="partner" title="관계 ${d.trade.partners[pt]}">${pt} ${bar(d.trade.partners[pt] / 100, 'cheong')}</span>`).join(''); // 교역국 관계

  // ⑦ 나라 상황 (AI 정부)
  const nation = (Object.keys(STAT_LABELS) as StatKey[]).map((k) => `<li><span class="kind">${STAT_LABELS[k]}</span> ${bar(state.stats[k] / 100, 'meok')}<small>${state.stats[k]}</small></li>`).join('') + `<li><small>영토 ${state.owned.length}개 시도</small></li>`;

  // ⑧ 민원 (V-42: 아래 구석 카드 대신 서랍 안의 한 칸)
  const complaints = p.complaints.map((c) => `<li class="locatable complaint"${loc(c.unit)}><span class="inju">민원</span> ${c.text}</li>`).join('');

  container.innerHTML = `
    <div class="drawer-head serif">진행 <button class="drawer-close" title="닫기 (Esc)">✕</button></div>
    ${d.stars ? `<div class="progress-diff">시작 난이도 <span class="diff-stars s${d.stars}">${'★'.repeat(d.stars)}${'☆'.repeat(5 - d.stars)}</span> <small class="muted">공적 ×${(d.merit ?? 1).toFixed(2)}</small></div>` : ''}
    <div class="progress-list">
      ${section('goals', '목표', p.goals.length, `<ul>${goals}</ul>`)}
      ${section('projects', '진행 중 사업', p.projects.length, `<ul>${projects || '<li><small>없음 · 시설 카드로 시작할 수 있어요</small></li>'}</ul>`)}
      ${section('agendas', '안건 · 법안', p.agendas.length, `<ul>${agendas || '<li><small>없음</small></li>'}</ul>`)}
      ${section('aides', '측근 · 사단', p.aides.length, `<ul>${aides}</ul>`)}
      ${section('needs', '시설 수요', null, `<ul>${needs}</ul>`)}
      ${section('trade', '세계 무역', null, `<ul>${items}</ul><div class="partners">${partners}</div>`)}
      ${section('nation', '나라 상황 (AI 정부)', null, `<ul>${nation}</ul>`)}
      ${section('complaints', '민원', p.complaints.length, `<ul class="complaints">${complaints || '<li><small>없음</small></li>'}</ul>`)}
    </div>
  `; // 머리 + 목록

  // 칸을 열고 닫을 때 상태 기억
  container.querySelectorAll<HTMLDetailsElement>('details').forEach((el) => {
    el.addEventListener('toggle', () => { (el.open ? openSections.add(el.dataset.sec!) : openSections.delete(el.dataset.sec!)); saveOpen(); }); // 열림/닫힘 기록 + 저장
  });
  // 예약된 칸으로 스크롤 (민원 알림 등)
  if (focusId) { container.querySelector(`[data-sec="${focusId}"]`)?.scrollIntoView({ block: 'start' }); focusId = null; }
  // ✕ 버튼 → 서랍 닫기
  container.querySelector('.drawer-close')!.addEventListener('click', () => onClose()); // 닫기
  // 위치가 있는 항목을 누르면 지도 이동
  container.querySelectorAll<HTMLElement>('[data-unit]').forEach((el) => el.addEventListener('click', () => onLocate(el.dataset.unit!))); // 시군구 코드 전달
  // 무역 품목을 누르면 그 산업 지역 보기
  container.querySelectorAll<HTMLElement>('[data-tag]').forEach((el) => el.addEventListener('click', () => onLocateTag(el.dataset.tag!))); // 태그 전달
}
