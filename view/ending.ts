// ─────────────────────────────────────────────
// view/ending.ts
// 엔딩 화면 (G-59 ④ ~ ⑧, 허브 종합 2026-12-23)
//   당선 = '범위가 열리는 장면'(지도가 선거구 → 시도로 물러남, main.ts) + 새로 열리는 것 + "1막 계속 (개발 예정)"
//   실패 = 실패 되짚기: 패배의 씨앗 상위 3 · 예상 vs 실제(측근 적중) · 4년 지도 타임랩스 · 측근 한마디
//   엔딩 도감 7칸 (이 브라우저에서 본 엔딩은 ✓) · [같은 시드로 다시] [새 지역으로] [재기]
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Feature } from 'geojson';
import type { Ending, EndingKind } from '../core/career';
import { ENDING_NAME } from '../core/career';
import { choroSvg, opinionColor } from './minimap';

// 엔딩 화면에 필요한 것
export interface EndingData {
  ending: Ending; // 엔딩
  history: { label: string; poll: Record<string, number> }[]; // 해마다 찍은 여론 지도
  features: Feature[]; // 그릴 시군구 (내 지역 + 이웃)
  home: string[]; // 내 지역
  aideHits: { name: string; hits: number; total: number }[]; // 측근 예측 적중 (임기 전체)
  aideLine: { name: string; text: string }; // 측근 한마디
  seen: EndingKind[]; // 이 브라우저에서 본 엔딩
}

// 엔딩 화면에서 누를 수 있는 것
export interface EndingActions {
  onSameSeed: () => void; // 같은 시드로 다시
  onNewRegion: () => void; // 새 지역으로 (시작 화면)
  onRise: () => void; // 재기 (같은 지역 · 새 판)
}

// 엔딩 창 열기
export function openEnding(d: EndingData, act: EndingActions): void {
  document.querySelector('.modal-back')?.remove(); // 열린 창 닫기
  const e = d.ending; // 엔딩
  const win = e.kind === 'reelect' || e.kind === 'council' || e.kind === 'assembly'; // 당선 쪽
  const back = document.createElement('div'); // 어두운 배경 (바깥을 눌러도 안 닫힘 — 버튼으로만)
  back.className = 'modal-back ending-back'; // 꾸미기는 style.css
  const frames = d.history.map((h) => choroSvg(d.features, (u) => opinionColor(h.poll[u] ?? 50), [], d.home, 420, 240)); // 해마다 지도
  const all: EndingKind[] = ['reelect', 'council', 'assembly', 'lose', 'drop', 'outcast', 'recall']; // 엔딩 도감 순서
  back.innerHTML = `
    <div class="modal ending-modal ${win ? 'win' : 'fail'}">
      <div class="modal-head serif">엔딩 · ${e.title}</div>
      <div class="modal-body ending-body">
        <section class="end-card end-main">
          <h2 class="serif">${win ? '당선 — 범위가 열린다' : e.kind === 'recall' ? '주민소환' : e.kind === 'outcast' ? '야인' : '낙선 · 탈락 — 되짚어 보기'}</h2>
          ${e.lines.map((l) => `<p>${l}</p>`).join('')}
          ${e.vote ? `<div class="end-vote"><span>득표율 <b>${e.vote.share}%</b></span><span class="bar"><i style="width:${Math.min(100, e.vote.share)}%"></i><em style="left:${e.vote.line}%"></em></span><span>당선선 ${e.vote.line}%</span></div>` : ''}
          ${win ? '<ul class="end-open"><li>지도: 선거구 → 시군구 · 지역구로 넓어짐</li><li>새 수단 2 ~ 3개 · 손패 칸 +1 · 보조 기조 칸 +1</li><li class="muted">다음 자리의 이야기는 1막 계속 (개발 예정)</li></ul>' : ''}
        </section>
        ${!win && e.seeds.length ? `<section class="end-card"><h3 class="serif">패배의 씨앗</h3><ol class="end-seeds">${e.seeds.map((s) => `<li>${s.text}</li>`).join('')}</ol></section>` : ''}
        <section class="end-card">
          <h3 class="serif">4년 지도 <small class="muted">손잡이를 끌거나 ▶ 재생</small></h3>
          <div class="end-map">${frames.map((f, i) => `<div class="end-frame" data-i="${i}" ${i === frames.length - 1 ? '' : 'hidden'}>${f}</div>`).join('')}</div>
          <div class="end-time"><button class="end-play">▶</button><input type="range" min="0" max="${Math.max(0, frames.length - 1)}" value="${Math.max(0, frames.length - 1)}" aria-label="해마다 지도"><span class="end-label">${d.history.at(-1)?.label ?? ''}</span></div>
        </section>
        <section class="end-card">
          <h3 class="serif">예상 vs 실제</h3>
          <ul class="end-hits">${d.aideHits.map((a) => `<li>${a.name} — 예측 적중 <b>${a.hits}/${a.total}</b></li>`).join('') || '<li class="muted">기록 없음</li>'}</ul>
          <div class="tip"><span class="tip-face">${d.aideLine.name.slice(0, 1)}</span><p><b>${d.aideLine.name}</b>${d.aideLine.text}</p></div>
        </section>
        <section class="end-card end-dex">
          <h3 class="serif">엔딩 도감 <small class="muted">${d.seen.length} / ${all.length}</small></h3>
          <div class="dex">${all.map((k) => `<span class="dex-item ${d.seen.includes(k) ? 'got' : ''} ${k === e.kind ? 'now' : ''}">${d.seen.includes(k) ? '✓ ' : ''}${ENDING_NAME[k]}</span>`).join('')}</div>
        </section>
        <div class="end-foot"><button class="end-same">같은 시드로 다시</button><button class="end-new">새 지역으로</button><button class="end-rise">${win ? '새 판 (같은 지역)' : '재기 (같은 지역 · 새 판)'}</button></div>
      </div>
    </div>`; // 창 내용
  document.body.appendChild(back); // 붙이기
  // 4년 지도: 슬라이더 · 재생
  const range = back.querySelector<HTMLInputElement>('.end-time input')!; // 슬라이더
  const show = (i: number) => { back.querySelectorAll<HTMLElement>('.end-frame').forEach((f) => (f.hidden = Number(f.dataset.i) !== i)); back.querySelector('.end-label')!.textContent = d.history[i]?.label ?? ''; range.value = String(i); }; // 한 장 보이기
  range.addEventListener('input', () => show(Number(range.value))); // 끌기
  back.querySelector('.end-play')!.addEventListener('click', () => { let i = 0; show(0); const t = setInterval(() => { i++; if (i >= frames.length) { clearInterval(t); return; } show(i); }, 900); }); // 0.9초마다 한 해
  back.querySelector('.end-same')!.addEventListener('click', () => { back.remove(); act.onSameSeed(); }); // 같은 시드로 다시
  back.querySelector('.end-new')!.addEventListener('click', () => { back.remove(); act.onNewRegion(); }); // 새 지역으로
  back.querySelector('.end-rise')!.addEventListener('click', () => { back.remove(); act.onRise(); }); // 재기
}
