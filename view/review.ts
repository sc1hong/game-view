// ─────────────────────────────────────────────
// view/review.ts
// 검토 카드 그리기 (G-60 · V-58): 좋아질 점 · 나빠질 점 2단 + 늦게 올 위험 + 숫자 칩 + 측근 한마디 + 온 이유
//   결정 패널(view/leftpanel.ts)과 기사 화면(view/modals.ts, 본문 오른쪽 320px)이 같이 씀
//   문장 만들기 규칙은 core/review.ts
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Review } from '../core/review';

// 살펴본 선택지 (안건 ID → 본 선택지들, 탭에 작은 '봄' 표시)
const seen = new Map<string, Set<string>>();
// 선택지를 살펴봤다고 기록
export const markSeen = (decisionId: string, optId: string) => { if (!seen.has(decisionId)) seen.set(decisionId, new Set()); seen.get(decisionId)!.add(optId); };
// 살펴본 적 있나
export const wasSeen = (decisionId: string, optId: string) => !!seen.get(decisionId)?.has(optId);

// 검토 카드 본문 (fxHtml = 숫자 칩, 이미 만든 것)
export function reviewBody(r: Review, fxHtml: string): string {
  const li = (xs: string[]) => (xs.length ? xs.map((x) => `<li>${x}</li>`).join('') : '<li class="muted">크게 달라질 건 없다</li>'); // 목록
  return `
    <div class="rv-why">${r.why}</div>
    <div class="rv-cols">
      <div class="good"><h5>좋아질 수 있는 점</h5><ul>${li(r.good)}</ul></div>
      <div class="bad"><h5>나빠질 수 있는 점</h5><ul>${li(r.bad)}</ul></div>
    </div>
    ${r.risk ? `<div class="rv-risk">${r.risk}</div>` : ''}
    ${fxHtml ? `<div class="fx rv-fx">${fxHtml}</div>` : ''}
    ${r.aide ? `<div class="rv-aide"><span class="tip-face">${r.aide.who.slice(0, 1)}</span><p><b>${r.aide.who}</b> · ${r.aide.text}</p></div>` : ''}`; // 온 이유 · 2단 · 위험 · 칩 · 측근
}
