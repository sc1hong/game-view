// ─────────────────────────────────────────────
// view/siting.ts
// 입지 분석 창 (V-60 · G-66): 지도 오른쪽에 뜸
//   위 띠 = 무엇을 짓나 (시설 · 기간 · 이익 · 피해 범위) → 추천 ①②③ (점수 막대 + 이유 3줄)
//   → 지도에서 아무 동이나 누르면 '내 후보'(금 핀)로 비교 → [이 자리로 정하기] → 입지 결재 안건
//   지도 칠하기 = 점수 (중립 먹 단색, 진할수록 적합) · 출처 표시 · 땅값은 임시 값이라고 밝힘
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { SiteScore } from '../core/siting';

// 창 내용
export interface SitePanel {
  facility: { icon: string; name: string; turns: number; benefit: string; harm: string; nimby: boolean }; // 무엇을 짓나
  top: (SiteScore & { name: string })[]; // 추천 ①②③
  mine: (SiteScore & { name: string; rank: number }) | null; // 내가 누른 후보
  total: number; // 후보 동 수
  source: string; // 출처
}

// 창 그리기 (onPick = 추천을 누름 → 그 동을 내 후보로, onConfirm = 이 자리로 정하기, onClose = 그만두기)
export function renderSitePanel(container: HTMLElement, p: SitePanel | null, onPick: (dongId: string) => void, onConfirm: () => void, onClose: () => void): void {
  container.classList.toggle('open', !!p); // 열림
  if (!p) { container.innerHTML = ''; return; } // 닫힘
  const bar = (s: number) => `<span class="st-bar"><i style="width:${s}%"></i></span><b>${s}</b>`; // 점수 막대
  const row = (s: SiteScore & { name: string }, label: string, mine = false) => `
    <button class="st-row ${mine ? 'mine' : ''} ${p.mine?.id === s.id ? 'on' : ''}" data-id="${s.id}">
      <span class="st-rank">${label}</span><span class="st-name">${s.name}</span>${bar(s.score)}
      <ul>${s.reasons.map((r) => `<li>${r}</li>`).join('')}</ul>
    </button>`; // 후보 한 줄
  container.innerHTML = `
    <div class="st-head"><b>입지 분석</b><span>${p.total}개 동 비교</span><button class="st-x" title="그만두기">✕</button></div>
    <div class="st-what">${p.facility.icon} <b>${p.facility.name}</b> · 기간 ${p.facility.turns}턴 · 이익 ${p.facility.benefit} · 피해 ${p.facility.harm}${p.facility.nimby ? ' · <em>기피 시설: 사람이 적은 곳이 점수가 높음</em>' : ''}</div>
    <div class="st-body">
      <h5>추천</h5>${p.top.map((s, i) => row(s, '①②③'[i])).join('')}
      <h5>내 후보 <small>지도에서 아무 동이나 누르면 비교</small></h5>
      ${p.mine ? row(p.mine, `${p.mine.rank}위`, true) : '<p class="muted st-empty">아직 안 고름 — 추천을 누르거나 지도에서 동을 누르세요</p>'}
      <p class="st-note">추천은 보이는 자료로만 계산합니다. 주민 결속도 같은 숨은 사정 때문에 추천 ①이 늘 최선은 아닙니다.</p>
    </div>
    <div class="st-foot"><small>${p.source}</small><button class="btn-sign st-go" ${p.mine ? '' : 'disabled'}>${p.mine ? `${p.mine.name} 자리로 정하기` : '자리를 먼저 고르세요'}</button></div>`; // 머리 · 띠 · 추천 · 내 후보 · 정하기
  container.querySelector('.st-x')!.addEventListener('click', onClose); // 그만두기
  container.querySelectorAll<HTMLElement>('.st-row').forEach((b) => b.addEventListener('click', () => onPick(b.dataset.id!))); // 후보 누르기
  container.querySelector('.st-go:not([disabled])')?.addEventListener('click', onConfirm); // 정하기
}
