// ─────────────────────────────────────────────
// view/briefing.ts
// 아침 브리핑 (G-56 ① · V-48): 턴을 넘기면 크게 바뀐 곳 최대 3곳으로 지도가 차례로 날아가며 강조
//   카드: "① 노원구 지지 52% → 58% (+6)" + 전 → 후 색 칸 + 원인 한 줄 + 측근 한마디, [다음] [건너뛰기]
//   지도: 그 시군구로 이동 + 오르면 ▲ · 내리면 ▼ (미리보기 표시 재사용)
//   한 칸 약 2.8초 뒤 저절로 다음, 끝나면 내 지역으로 돌아옴
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { BriefStep } from '../core/briefing';
import { inkOf, STEPS } from './ramp';

// 브리핑에 필요한 지도 기능 (map.ts MapView의 일부)
export interface BriefMap {
  flyTo(lngLat: [number, number], zoom: number): void; // 이동
  setPreview(up: string[], down: string[]): void; // ▲ / ▼ 표시
}

// 브리핑 실행 (host = 카드를 띄울 상자, posOf = 시군구 → 위치, home = 끝나고 돌아갈 위치, aide = 측근 이름, onDone = 끝났을 때)
export function runBriefing(steps: BriefStep[], host: HTMLElement, map: BriefMap, posOf: (unit: string) => [number, number] | undefined, home: [number, number] | undefined, aide: string, onDone: () => void): void {
  if (!steps.length) { onDone(); return; } // 크게 바뀐 곳이 없으면 바로 끝
  host.querySelector('.brief')?.remove(); // 이전 카드 지우기
  const card = document.createElement('div'); // 브리핑 카드
  card.className = 'brief'; // 꾸미기는 style.css
  host.appendChild(card); // 붙이기
  const sign = (n: number) => (n > 0 ? `+${n}` : `−${-n}`); // 부호
  let i = 0; // 지금 칸
  let timer = 0; // 저절로 넘어가는 시계
  const finish = () => { // 끝내기
    clearTimeout(timer); card.remove(); map.setPreview([], []); // 정리
    if (home) map.flyTo(home, 9); // 내 지역으로
    onDone(); // 다음 할 일 (연말 결산 등)
  };
  const show = () => {
    if (i >= steps.length) { finish(); return; } // 다 봤음
    const s = steps[i]; // 이번 칸
    const pos = posOf(s.unit); // 위치
    if (pos) map.flyTo(pos, 9.6); // 그곳으로 날기
    map.setPreview(s.delta > 0 ? [s.unit] : [], s.delta < 0 ? [s.unit] : []); // ▲ / ▼
    const big = steps.reduce((a, b) => (Math.abs(b.delta) > Math.abs(a.delta) ? b : a)); // 가장 크게 바뀐 곳 (측근이 짚음)
    card.innerHTML = `
      <div class="brief-head"><b class="serif">아침 브리핑</b><span class="brief-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span></div>
      <div class="brief-main">
        <span class="brief-no">${i + 1}</span>
        <div>
          <div class="brief-title"><b>${s.name}</b>${s.home ? ' <small class="brief-home">내 지역</small>' : ''} 지지 ${s.before}% → <b>${s.after}%</b> <span class="${s.delta > 0 ? 'up' : 'down'}">${sign(s.delta)}</span></div>
          <div class="brief-ba"><i style="background:${inkOf(s.before, STEPS.opinion)}"></i>→<i style="background:${inkOf(s.after, STEPS.opinion)}"></i><small>전 → 후 (여론 색 5단계)</small></div>
          <div class="brief-cause">원인: ${s.cause}</div>
        </div>
      </div>
      ${i === steps.length - 1 && aide ? `<div class="brief-aide"><b>${aide}</b> "${big.name}${big.delta > 0 ? '이 크게 올랐습니다. 이 흐름을 살리시죠.' : '이 크게 빠졌습니다. 이유부터 챙기셔야 합니다.'}"</div>` : ''}
      <div class="brief-foot"><button class="brief-skip">건너뛰기</button><button class="brief-next">${i === steps.length - 1 ? '확인' : '다음 ▶'}</button></div>`; // 카드 내용
    card.querySelector('.brief-skip')!.addEventListener('click', finish); // 건너뛰기
    card.querySelector('.brief-next')!.addEventListener('click', () => { clearTimeout(timer); i++; show(); }); // 다음
    clearTimeout(timer); // 이전 시계 끄기
    if (i < steps.length - 1) timer = window.setTimeout(() => { i++; show(); }, 2800); // 마지막 칸이 아니면 저절로 다음
  };
  show(); // 첫 칸
}
