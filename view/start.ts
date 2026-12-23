// ─────────────────────────────────────────────
// view/start.ts
// 시작 화면 (G-42 → G-44): 창 2개로 나눠 고르고 시작
//   창 ① 지역 + 출신 · 창 ② 주 기조 + 보조 기조 — 두 창 모두 [시작 난이도] 별 1~5 + 이유 3줄 (core/difficulty.ts)
//   난이도는 고른 지역 옆 카드에만 보임 (전국 지도를 미리 칠하지 않음), 기조를 바꾸면 바로 다시 계산
//   - 지역: 시도 → 시군구 (선거구 데이터가 생기면 선거구까지)
//   - 출신 4개, 주 기조 1개 (5쌍 10개), 보조 기조 1개 (선택 안 함 가능, 주 기조와 같거나 짝인 기조는 못 고름)
//   - 기조와 지역의 궁합 = 그 지역 태그가 기조가 좋아하는 태그와 몇 개 겹치는지 (★)
//   고르고 나면 내 지역으로 줌인 오프닝 (V-31, main.ts에서 flyTo)
// ─────────────────────────────────────────────

// 필요한 타입 · 데이터 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)
import type { SimSetup } from '../core/sim-types';
import type { SaveData } from '../core/save';
import { pickFile } from './savepanel';

// 시작 화면 결과: 새 판(선택 + 시드) 또는 불러온 세이브
export type StartChoice = { setup: SimSetup; seed?: number; load?: undefined } | { load: SaveData; setup?: undefined };
import { STANCES, STANCE_PAIRS, ORIGINS, findStance, rivalOf } from '../core/stances';
import { difficultyOf } from '../core/difficulty';

// 시작 화면에 필요한 지역 정보
export interface StartUnit {
  id: string; // 시군구 코드
  name: string; // 시군구 이름
  sido: string; // 소속 시도
  tags: string[]; // 지역 유형 태그
}

// 시작 화면 열기 → 고른 내용을 돌려줌 (Promise: 시작 · 이어하기 · 불러오기를 누를 때 완료)
// auto = 자동 저장 (있으면 "이어하기" 버튼)
export function chooseSetup(units: StartUnit[], defaultUnit: string, auto: SaveData | null = null): Promise<StartChoice> {
  return new Promise((resolve) => {
    const sidos = [...new Set(units.map((u) => u.sido))]; // 시도 목록
    let unit = defaultUnit; // 고른 시군구
    let origin = 'council'; // 고른 출신
    let stance = 'balance'; // 고른 주 기조
    let stance2: string | null = null; // 고른 보조 기조 (없으면 null)
    let seedText = ''; // 시드 입력 (비우면 무작위)
    let step = 1; // 지금 창 (1 = 지역 · 출신, 2 = 기조)
    let diffOpen = true; // 난이도 카드 펼침 여부

    const back = document.createElement('div'); // 화면 전체를 덮는 배경
    back.className = 'modal-back start-back'; // 꾸미기는 style.css
    document.body.appendChild(back); // 화면에 붙이기

    // 다시 그리기 (고를 때마다)
    const draw = () => {
      const u = units.find((x) => x.id === unit)!; // 고른 지역
      const sidoUnits = units.filter((x) => x.sido === u.sido); // 같은 시도의 시군구
      const fit = (sid: string) => findStance(sid)!.likes.filter((t) => u.tags.includes(t)).length; // 기조 ↔ 지역 궁합 (겹치는 태그 수)
      const d = difficultyOf(unit, u.tags, origin, stance, stance2); // 시작 난이도 (G-44)
      const stars = '★'.repeat(d.stars) + '☆'.repeat(5 - d.stars); // 별 5칸
      const diffCard = `
            <details class="diff-card" ${diffOpen ? 'open' : ''}>
              <summary><b>시작 난이도</b> <span class="diff-stars s${d.stars}">${stars}</span> <small class="muted">공적 ×${d.merit.toFixed(2)}</small></summary>
              <ol class="diff-reasons"><li><i>지역 상황</i> ${d.reasons[0]}</li><li><i>경쟁 구도</i> ${d.reasons[1]}</li><li><i>기조 궁합</i> ${d.reasons[2]}</li></ol>
              <small class="muted">어려울수록 공적 배율이 커집니다.${step === 1 ? ' 기조는 다음 창에서 고릅니다.' : ''}</small>
            </details>`; // 난이도 카드 (두 창 공통)
      const page1 = `
            <div class="start-resume">${auto ? `<button class="resume">▶ 이어하기 <small>${auto.label}</small></button>` : ''}<button class="load-file">세이브 파일 불러오기</button></div>
            <h3 class="serif">지역구</h3>
            <div class="start-row">
              <select class="sel-sido">${sidos.map((s) => `<option ${s === u.sido ? 'selected' : ''}>${s}</option>`).join('')}</select>
              <select class="sel-unit">${sidoUnits.map((x) => `<option value="${x.id}" ${x.id === unit ? 'selected' : ''}>${x.name}</option>`).join('')}</select>
              <span class="muted">${u.tags.join(' · ') || '특별한 유형 없음'}</span>
            </div>
            ${diffCard}
            <h3 class="serif">출신</h3>
            <div class="start-grid">${ORIGINS.map((o) => `
              <button class="pick ${o.id === origin ? 'on' : ''}" data-origin="${o.id}"><b>${o.name}</b><small>${o.desc}</small>
                <small class="muted">조직 ${o.organization} · 자금 ${o.funds.toLocaleString()}만 · 신념 ${o.belief}</small></button>`).join('')}</div>
            <div class="start-foot"><span></span><button class="start-next">다음: 정책 기조 ▶</button></div>`; // 창 ①
      const page2 = `
            <p class="muted start-sub">${u.sido} ${u.name} · ${ORIGINS.find((o) => o.id === origin)!.name} 출신 — 언제든 바꿀 수 있습니다 (단, 바꾸면 신념 하락)</p>
            ${diffCard}
            <h3 class="serif">주 기조 <small class="muted">(5쌍 · 마주 보는 기조는 서로 반대 · ★ = 이 지역과 궁합)</small></h3>
            <div class="start-pairs">${STANCE_PAIRS.map(([a, b]) => `
              <div class="pair">${[a, b].map((sid) => { const s = STANCES.find((x) => x.id === sid)!; return `
                <button class="pick ${sid === stance ? 'on' : ''}" data-stance="${sid}"><b>${s.name} ${'★'.repeat(Math.min(3, fit(sid)))}</b><small>${s.desc}</small></button>`; }).join('<span class="vs">↔</span>')}</div>`).join('')}</div>
            <h3 class="serif">보조 기조 <small class="muted">(선택 · 손패에 가끔 섞이고, 맞는 대응은 지지 ×1.1)</small></h3>
            <div class="start-row chips">
              <button class="chip-pick ${stance2 === null ? 'on' : ''}" data-stance2="">선택 안 함</button>
              ${STANCES.filter((s) => s.id !== stance && s.id !== rivalOf(stance)).map((s) => `<button class="chip-pick ${s.id === stance2 ? 'on' : ''}" data-stance2="${s.id}">${s.name}</button>`).join('')}
            </div>
            <div class="start-foot"><button class="start-prev">◀ 이전</button><label class="seed">시드 <input class="seed-in" inputmode="numeric" placeholder="비우면 무작위" value="${seedText}"></label><button class="start-go">이 지역에서 시작 ▶</button></div>`; // 창 ②
      back.innerHTML = `
        <div class="modal start">
          <div class="modal-head serif"><span class="start-step">${step} / 2</span> ${step === 1 ? '시작하고 싶은 지역구를 선택하세요' : '나의 정책 기조를 고르세요'}</div>
          <div class="modal-body">${step === 1 ? page1 : page2}</div>
        </div>`; // 지금 창 그리기
      back.querySelector('.diff-card')!.addEventListener('toggle', (e) => (diffOpen = (e.target as HTMLDetailsElement).open)); // 난이도 카드 펼침 기억
      back.querySelector('.start-next')?.addEventListener('click', () => { step = 2; draw(); }); // 다음 창
      back.querySelector('.start-prev')?.addEventListener('click', () => { step = 1; draw(); }); // 이전 창
      // 시도 바꾸면 그 시도 첫 시군구로
      back.querySelector<HTMLSelectElement>('.sel-sido')?.addEventListener('change', (e) => { unit = units.find((x) => x.sido === (e.target as HTMLSelectElement).value)!.id; draw(); });
      back.querySelector<HTMLSelectElement>('.sel-unit')?.addEventListener('change', (e) => { unit = (e.target as HTMLSelectElement).value; draw(); }); // 시군구 바꾸기
      back.querySelectorAll<HTMLElement>('[data-origin]').forEach((b) => b.addEventListener('click', () => { origin = b.dataset.origin!; draw(); })); // 출신 고르기
      back.querySelectorAll<HTMLElement>('[data-stance]').forEach((b) => b.addEventListener('click', () => { stance = b.dataset.stance!; if (stance2 === stance || stance2 === rivalOf(stance)) stance2 = null; draw(); })); // 주 기조 (보조와 겹치거나 짝이면 보조 해제)
      back.querySelectorAll<HTMLElement>('[data-stance2]').forEach((b) => b.addEventListener('click', () => { stance2 = b.dataset.stance2 || null; draw(); })); // 보조 기조
      back.querySelector<HTMLInputElement>('.seed-in')?.addEventListener('input', (e) => (seedText = (e.target as HTMLInputElement).value)); // 시드 입력 기억
      back.querySelector('.start-go')?.addEventListener('click', () => { // 새 판 시작
        const seed = Number(seedText.trim()); // 시드 (숫자가 아니면 무작위)
        closeBack(back); resolve({ setup: { home: unit, origin, stance, stance2, stars: d.stars, merit: d.merit }, seed: Number.isInteger(seed) && seed > 0 ? seed : undefined });
      });
      back.querySelector('.resume')?.addEventListener('click', () => { closeBack(back); resolve({ load: auto! }); }); // 이어하기
      back.querySelector('.load-file')?.addEventListener('click', async () => { // 파일 불러오기
        try { const d = await pickFile(); if (d) { closeBack(back); resolve({ load: d }); } } catch (e) { alert(`불러오지 못했습니다: ${(e as Error).message}`); }
      });
    };
    draw(); // 처음 그리기
  });
}
