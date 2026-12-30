// ─────────────────────────────────────────────
// view/yearend.ts
// 연말 결산 화면 (G-57 · V-54): 4분기를 마치면 뜨는 전면 창
//   ① 생활기록부 성적표 (과목별 수 · 우 · 미 · 양 · 가 + 한 줄 설명) + 연간 목표 · 당 신임 · 보상
//   ② 올해의 지도 변화: 1월 ↔ 12월 좌우 비교 슬라이더 (내 지역 + 이웃, 여론 6단계 먹색) + 크게 바뀐 3곳 번호
//   ③ 측근 한마디 + "연대기 보기" · "N년차 시작" 버튼
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)
import type { Feature } from 'geojson';
import type { YearReport } from '../core/yearend';
import { choroSvg, opinionColor } from './minimap';

// 연말 결산 창 열기 (features = 내 지역 + 이웃 시군구 도형, home = 내 지역, onChronicle = 연대기 열기, onLocate = 지도 이동, onClose = 닫은 뒤)
export function openYearReport(r: YearReport, features: Feature[], home: string[], onChronicle: () => void, onLocate: (unit: string) => void, onClose: () => void, final = false): void { // final = 임기 마지막 결산 (버튼 "결과 보기 ▶")
  document.querySelector('.modal-back')?.remove(); // 열린 창 닫기
  const back = document.createElement('div'); // 어두운 배경
  back.className = 'modal-back'; // 꾸미기는 style.css
  const marks = r.changes.map((c, i) => [c.unit, i + 1] as [string, number]); // 지도 번호 1 ~ 3
  const before = choroSvg(features, (u) => opinionColor(r.before[u] ?? 50), marks, home); // 1월 지도
  const after = choroSvg(features, (u) => opinionColor(r.after[u] ?? 50), marks, home); // 12월 지도
  const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0'); // 부호
  back.innerHTML = `
    <div class="modal year-modal">
      <div class="modal-head serif">${r.calendarYear}년 · ${r.year}년차 결산</div>
      <div class="modal-body year-body">
        <section class="year-card">
          <h3 class="serif">생활기록부</h3>
          <table class="year-grades">
            ${r.subjects.map((s) => `<tr><th>${s.name}</th><td class="g g-${s.grade}">${s.grade}</td><td class="muted">${s.note}</td></tr>`).join('')}
          </table>
          <p class="year-goal ${r.goal.met ? 'met' : 'miss'}"><b>연간 목표</b> ${r.goal.text} — <b>${r.goal.met ? '달성' : '미달'}</b></p>
          <p class="year-trust">당 신임 ${r.trust.before} → <b>${r.trust.after}</b>${r.streak ? ` · 연속 미달 ${r.streak}년` : ''}</p>
          <ul class="year-rewards">${r.rewards.map((x) => `<li class="${x.startsWith('⚠') ? 'risk' : ''}">${x}</li>`).join('')}</ul>
        </section>
        <section class="year-card">
          <h3 class="serif">올해의 지도 변화 <small class="muted">← 1월 · 12월 → (가운데 손잡이를 끌어 비교)</small></h3>
          <div class="year-compare">
            <div class="yc-layer">${after}</div>
            <div class="yc-layer yc-before">${before}</div>
            <input class="yc-range" type="range" min="0" max="100" value="50" aria-label="1월과 12월 비교">
            <span class="yc-tag l">1월</span><span class="yc-tag r">12월</span>
          </div>
          <ol class="year-changes">${r.changes.length ? r.changes.map((c) => `<li data-unit="${c.unit}"><b>${c.name}</b> 지지 ${c.before}% → ${c.after}% <span class="${c.after > c.before ? 'up' : 'down'}">${sign(c.after - c.before)}</span></li>`).join('') : '<li class="muted">올해는 눈에 띄게 바뀐 곳이 없습니다.</li>'}</ol>
        </section>
        <section class="year-card year-aides">
          ${r.aides.map((a) => `<div class="tip"><span class="tip-face">${a.name.slice(0, 1)}</span><div><b>${a.name} · ${a.role}</b><p>${a.text}</p></div></div>`).join('')}
        </section>
        <div class="year-foot"><button class="year-chr">연대기 보기</button><button class="year-go">${final ? '결과 보기 ▶' : `${r.year + 1}년차 시작 ▶`}</button></div>
      </div>
    </div>`; // 성적표 · 지도 비교 · 측근 한마디 · 버튼
  document.body.appendChild(back); // 화면에 붙이기
  const clip = back.querySelector<HTMLElement>('.yc-before')!; // 1월 지도 (왼쪽부터 보이는 폭)
  const range = back.querySelector<HTMLInputElement>('.yc-range')!; // 슬라이더
  const set = () => (clip.style.clipPath = `inset(0 ${100 - Number(range.value)}% 0 0)`); // 왼쪽 value%만 1월
  range.addEventListener('input', set); set(); // 처음 50%
  const close = () => { closeBack(back); onClose(); }; // 닫기
  back.querySelector('.year-go')!.addEventListener('click', close); // 새해 시작
  back.querySelector('.year-chr')!.addEventListener('click', () => { closeBack(back); onClose(); onChronicle(); }); // 연대기로
  back.querySelectorAll<HTMLElement>('.year-changes [data-unit]').forEach((li) => li.addEventListener('click', () => { closeBack(back); onClose(); onLocate(li.dataset.unit!); })); // 바뀐 곳 → 지도 이동
}
