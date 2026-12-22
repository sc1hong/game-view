// ─────────────────────────────────────────────
// core/chronicle.ts
// 연대기 (되짚기): 모든 결정 · 사건을 기록하고, 사건마다 "원인이 된 기록"을 연결해 둔다
// → 터진 뒤에 "이 사건의 씨앗: 7턴 전 ○○ 결정 → 4턴 전 △△ → 지금"을 보여줄 수 있게 (설계 원칙 8)
// ─────────────────────────────────────────────

// 기록 종류
export type EntryKind = 'policy' | 'decision' | 'event' | 'seed' | 'trade' | 'facility';

// 연대기 기록 하나
export interface ChronicleEntry {
  id: string; // 기록 구분용 ID
  turn: number; // 몇 년차에 일어났는지
  kind: EntryKind; // 종류
  text: string; // 내용
  unit?: string; // 관련 시군구 코드 (있으면 지도 이동 가능)
  causes: string[]; // 원인이 된 기록 ID 목록 (나비효과 연결선)
  big?: boolean; // 큰 사건이면 true (되짚기 화면에서 강조)
}

// 기록 번호 (ID 만들 때 사용)
let counter = 0;

// 새 기록 만들기 (목록에 추가하고 만든 기록을 돌려줌)
export function record(list: ChronicleEntry[], e: Omit<ChronicleEntry, 'id'>): ChronicleEntry {
  const entry: ChronicleEntry = { ...e, id: `c${++counter}` }; // ID 붙이기
  list.push(entry); // 목록 맨 뒤에 추가
  return entry; // 만든 기록 반환
}

// 되짚기: 어떤 기록의 원인을 거슬러 올라가 "씨앗부터 지금까지" 순서로 돌려줌
export function traceBack(list: ChronicleEntry[], id: string): ChronicleEntry[] {
  const byId = new Map(list.map((e) => [e.id, e])); // ID → 기록 찾기용 표
  const seen = new Set<string>(); // 이미 본 기록 (같은 원인을 두 번 넣지 않게)
  const stack = [id]; // 거슬러 올라갈 목록
  while (stack.length) {
    const cur = stack.pop()!; // 하나 꺼내기
    if (seen.has(cur)) continue; // 이미 봤으면 건너뛰기
    seen.add(cur); // 봤다고 표시
    byId.get(cur)?.causes.forEach((c) => stack.push(c)); // 그 기록의 원인들도 거슬러 올라가기
  }
  return list.filter((e) => seen.has(e.id)); // 원래 순서(시간순)대로 돌려주기
}
