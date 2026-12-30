// ─────────────────────────────────────────────
// view/chips.ts
// 효과 숫자 칩 (V-41 결과도 숫자로 + V-43 예상 범위): 결정 패널 · 기사 화면 · 의제 카드가 함께 씀
//   - 얻는 것 = 테두리 칩 + 굵은 숫자 / 대가 = 채운 칩 + 보통 굵기 (초록 · 빨강 대신 중립색, C안)
//   - 범위 "(+2~+4)" + 칩 아래 3px 오차 막대 (점 = 예상값, 길이 = 오차 폭, 그 밖 지역 ±30%는 점선)
//   - 오차가 너무 크면 "? 조사하면 보임"
//   - 숫자 앞 '예상' 표시 자리(.est, 지금은 숨김 · body에 .show-est를 붙이면 보임)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Effect } from '../core/catalog';

// 부호 붙이기 (빼기는 긴 기호)
const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

// 칩 하나 HTML
// label = 이름, v = 예상값, gain = 얻는 것인지, spread = 오차 폭(0이면 확실한 값), unit = 단위
function chip(label: string, v: number, gain: boolean, spread: number, unit = ''): string {
  const cls = gain ? 'g' : 'c'; // 얻는 것 / 대가
  if (!spread) return `<span class="${cls}"><i class="est">예상</i>${label} <b>${sign(v)}${unit}</b></span>`; // 확실한 값 (자금 · 민원 · 기간)
  if (spread > 0.45) return `<span class="unk" title="정보가 부족해 결과를 알 수 없음">${label} <b>?</b> 조사하면 보임</span>`; // 오차가 너무 큼
  const a = Math.round(v * (1 - spread)), b = Math.round(v * (1 + spread)); // 범위 아래 · 위
  const lo = Math.min(a, b), hi = Math.max(a, b); // 작은 값 · 큰 값
  const range = lo === hi ? '' : `<small>(${sign(lo)}~${sign(hi)})</small>`; // 범위 글
  // 오차 막대: 칩 폭을 −10~+10 눈금으로 보고, 오차 폭만큼 막대 + 예상값에 점
  const pos = (n: number) => Math.max(0, Math.min(100, ((n + 10) / 20) * 100)); // 값 → 막대 위치(%)
  const bar = `<span class="err"><u class="${spread >= 0.3 ? 'far' : ''}" style="left:${pos(lo)}%;right:${100 - pos(hi)}%"></u><i style="left:${pos(v)}%"></i></span>`; // 오차 막대
  return `<span class="${cls} r" title="예상 ${sign(v)} · 범위 ${sign(lo)}~${sign(hi)}"><i class="est">예상</i>${label} <b>${sign(v)}${unit}</b>${range}${bar}</span>`; // 칩
}

// 효과 → 칩 묶음 HTML (spread = 지지 · 조직 · 언론의 오차 폭)
// max = 숫자 칩 최대 개수 (V-56: 평소 3개 · 1 ~ 2턴은 2개)
export function fxChips(fx: Effect | undefined, spread: number, extra: string[] = [], max = 99): string {
  if (!fx) return extra.join(''); // 효과 없음
  const out: string[] = []; // 칩 모으기
  if (fx.support) out.push(chip('지지', fx.support, fx.support > 0, spread)); // 지지 (오르면 얻는 것)
  if (fx.press) out.push(chip('언론', fx.press, fx.press > 0, spread)); // 언론
  if (fx.org) out.push(chip('조직', fx.org, fx.org > 0, spread)); // 조직력
  if (fx.fuel) out.push(chip('민원', fx.fuel, fx.fuel < 0, 0)); // 민원 (줄면 얻는 것, 확실한 값으로 표시)
  if (fx.funds) out.push(chip('자금', fx.funds, fx.funds > 0, 0, '만')); // 자금 (확실한 값)
  return out.slice(0, max).concat(extra).join(''); // 합치기 (숫자 칩은 max개까지)
}

// 단순 칩 (카드의 기간 · 이익 범위 같은 글자 칩)
export const textChip = (text: string, gain = false) => `<span class="${gain ? 'g' : 'c'}">${text}</span>`;
