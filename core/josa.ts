// ─────────────────────────────────────────────
// core/josa.ts
// 받침에 맞는 조사 (평가 round 2: "국제회의 유치을" → "국제회의 유치를")
//   이 / 가 · 을 / 를 · 은 / 는 · 과 / 와 — 마지막 글자에 받침이 있으면 앞쪽, 없으면 뒤쪽
//   한글이 아닌 글자(숫자 · 영어 · 괄호)로 끝나면 앞쪽(받침 있음)으로 둠
// ─────────────────────────────────────────────

// 조사 짝 (받침 있음 / 없음)
const PAIRS: Record<string, [string, string]> = { 이: ['이', '가'], 가: ['이', '가'], 을: ['을', '를'], 를: ['을', '를'], 은: ['은', '는'], 는: ['은', '는'], 과: ['과', '와'], 와: ['과', '와'] };

// 마지막 글자에 받침이 있나
export function hasBatchim(word: string): boolean {
  const ch = word.trim().slice(-1); // 마지막 글자
  const code = ch.charCodeAt(0) - 0xac00; // 한글 음절 번호
  if (code < 0 || code > 11171) return true; // 한글이 아니면 받침 있음으로
  return code % 28 !== 0; // 종성이 있으면 받침 있음
}

// 단어 + 맞는 조사 (josa = 아무 쪽이나 줘도 됨, 예: '을')
export const withJosa = (word: string, josa: string) => word + (PAIRS[josa] ? PAIRS[josa][hasBatchim(word) ? 0 : 1] : josa);

// 글 안의 {자리}를 단어로 채우면서 바로 뒤 조사를 맞춤 (예: "{대상}을 기회로" · "{place}이 하위권")
export function fillJosa(text: string, key: string, word: string): string {
  return text.replace(new RegExp(`\\{${key}\\}(이|가|을|를|은|는|과|와)?`, 'g'), (_m, j?: string) => (j ? withJosa(word, j) : word)); // 자리 + 조사
}
