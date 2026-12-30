// ─────────────────────────────────────────────
// scripts/build-event-news.mjs  (npm run build:news)
// 사건 기사 문장 데이터 docs/research/event-news.md(P-35, 정치 이슈 가지) 표 → core/event-news.ts
//   표 칸: ID | 제목 | 설명 | money(억 원 범위, '—' = 없음) | facility | speaker | quote
//   core/catalog.ts가 이 표로 사건 틀의 title · desc · news를 덮어씀 (대응 문구 · 숫자는 그대로)
// ─────────────────────────────────────────────

// 필요한 도구 가져오기
import fs from 'node:fs'; // 파일 읽기 · 쓰기

const SRC = 'docs/research/event-news.md'; // 원본 (문서)
const OUT = 'core/event-news.ts'; // 결과 (코드)
const none = (v) => !v || v === '—' || v === '-'; // 빈칸인가
const rows = fs.readFileSync(SRC, 'utf8').split(/\r?\n/).filter((l) => /^\|\s*[EC]-\d+/.test(l)); // 사건 줄만
const out = {}; // ID → 덮어쓸 값
for (const l of rows) {
  const c = l.replace(/^\|/, '').replace(/\|\s*$/, '').split(' | ').map((x) => x.trim()); // 칸 나누기
  if (c.length < 7) { console.warn('칸 수가 모자람:', c[0]); continue; } // 잘못된 줄
  const [id, title, desc, money, facility, speaker, quote] = c; // 칸
  const m = none(money) ? undefined : money.split(/[–~-]/).map((x) => Number(x.replace(/[^0-9.]/g, ''))); // 금액 범위
  const news = {}; // 기사 칸 재료
  if (m && m.length === 2 && m.every((x) => !isNaN(x))) news.money = m; // 금액
  if (!none(facility)) news.facility = facility; // 시설
  if (!none(speaker)) news.speaker = speaker; // 인물 소속
  if (!none(quote)) news.quote = quote; // 인용
  out[id] = { title, desc, news }; // 저장
}
const body = `// ─────────────────────────────────────────────
// core/event-news.ts  (자동 생성: npm run build:news — 직접 고치지 말고 docs/research/event-news.md를 고친 뒤 다시 만들 것)
// 사건 기사 문장 (P-35 · P-32 문체): 사건 ID → 제목 · 설명(리드 + 찬반 주체) · 기사 칸 재료
//   칸 {구} {동} {이웃구} {시설} {금액} {액} {인원} {인물}은 core/newsfill.ts가 채움, 조사는 fillJosa
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { NewsSpec } from './newsfill';

// 사건 ID → 덮어쓸 문장 (${Object.keys(out).length}개)
export const EVENT_NEWS: Record<string, { title: string; desc: string; news: NewsSpec }> = ${JSON.stringify(out, null, 1)};
`;
fs.writeFileSync(OUT, body); // 저장
console.log(`사건 ${Object.keys(out).length}개 → ${OUT}`);
