// ─────────────────────────────────────────────
// core/chronicle.ts
// 연대기 (되짚기): 모든 결정 · 사건을 기록하고, 사건마다 "원인이 된 기록"을 연결해 둔다
// → 터진 뒤에 "이 사건의 씨앗: 7턴 전 ○○ 결정 → 4턴 전 △△ → 지금"을 보여줄 수 있게 (설계 원칙 8)
// ID 체계 (G-54): 종류 접두어 - 턴 - 그 턴 순번  예) EV-T07-02 (7번째 턴 = 2년차 3분기의 두 번째 사건), D-T07-01 (결정)
//   목록만 보고 다음 번호를 정하므로 저장 → 불러오기 뒤에도 ID가 겹치지 않는다
// ─────────────────────────────────────────────

// 기록 종류
export type EntryKind = 'policy' | 'decision' | 'event' | 'seed' | 'trade' | 'facility';

// 종류별 ID 접두어 (G-54: 사건 EV · 결정 D · 의제 A · 씨앗이 터진 청구서 S · 무역 TR · 시설 F)
const PREFIX: Record<EntryKind, string> = { event: 'EV', decision: 'D', policy: 'A', seed: 'S', trade: 'TR', facility: 'F' };

// 연대기 기록 하나
export interface ChronicleEntry {
  id: string; // 기록 ID (예: EV-T07-02)
  turn: number; // 몇 번째 턴에 일어났는지 (1턴 = 1분기, 화면에는 calendar.ts shortLabel)
  kind: EntryKind; // 종류
  text: string; // 내용
  unit?: string; // 관련 시군구 코드 (있으면 지도 이동 가능)
  causes: string[]; // 원인이 된 기록 ID 목록 (나비효과 연결선 = G-54의 원인 고리 CL)
  big?: boolean; // 큰 사건이면 true (되짚기 화면에서 강조)
}

// 두 자리 숫자 (7 → "07")
const pad = (n: number) => String(n).padStart(2, '0');

// 새 기록 만들기 (목록에 추가하고 만든 기록을 돌려줌)
export function record(list: ChronicleEntry[], e: Omit<ChronicleEntry, 'id'>): ChronicleEntry {
  const head = `${PREFIX[e.kind]}-T${pad(e.turn)}-`; // 접두어 + 턴
  const n = list.filter((x) => x.id.startsWith(head)).length + 1; // 같은 턴 · 같은 종류 순번
  const entry: ChronicleEntry = { ...e, id: `${head}${pad(n)}` }; // ID 붙이기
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
