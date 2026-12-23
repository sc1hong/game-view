// ─────────────────────────────────────────────
// core/career.ts
// 승진 · 엔딩 (평가 round 1 · B3 · B5 · B8 / G-59, 허브 종합 2026-12-23) — 구의원 한 임기(4년 = 16턴)
//   ① 출마 결정 (4년차 1분기, 결정 필요 사건 C-02): 재선(당선선 ×1.0, 상대가 현직 아님) / 시의원(×1.0, 기본) / 국회의원 도약(×1.12) — G-61 사다리 Lv1 구의원 → Lv2 시의원 → Lv3 국회의원
//   ② 공천 판정 (4년차 3분기 끝): 지지율 S · 당 신임 T
//      S ≥ 60 · T ≥ 60 → 전략공천(선거 +5%p) / S ≥ 50 · T ≥ 40 → 공천 확정 / S < 35 → 공천 탈락 / 그 밖 → 경선(승리 확률 0.5 + (S − 42) / 40, 0.1 ~ 0.9)
//   ③ 선거 (4년차 4분기 끝, G-63 ④): 상대 후보 지지 = 40 + 지역 정당 성향(0 ~ 10) + 라이벌 강도(0 ~ 8) + 현직 프리미엄(재선이 아니면 상대가 현직 +5)
//      내 몫 = S'(S + 전략공천 +5 / 무소속 −10 + 선거 전 돌발 −8 ~ +8 ± 3) ÷ (S' + 상대) — 지지율이 그대로 득표가 되지 않게, 당선 = 내 몫 ≥ 50% × 출마 배율
//   ④ 결과: A 당선 · B 낙선 · C 공천 탈락(무소속 출마 C-03 → 선거 / 불출마 → '야인') · D 중도 실패
//   ⑤ 중도 실패: 지지율 < 20%가 4턴 → 경고, 그 뒤 2턴 안에 회복 못 하면 주민소환(C-05) → 소환 투표
//      결정 필요 안건 무대응이 3분기 연속 → "일 안 하는 의원" 기사 + 당 신임 −15 (무대응 버티기 차단)
//   ⑥ 엔딩 화면 재료: 패배의 씨앗 상위 3 · 4년 지도 (해마다 찍은 여론 사진) · 측근 예측 적중
//   ⑦ 임기 중 작은 성장: 3년차 결산에 측근 경험 레벨 +1 (2수 → 3수)
// ※ 숫자는 모두 임시 (플레이테스트로 보정)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext } from './sim-types';
import { record } from './chronicle';
import { averagePoll } from './opinion';
import { quarterOf, yearOf } from './calendar';

// 출마 목표
export type Target = 'reelect' | 'council' | 'assembly'; // 재선 · 시의원(Lv2) · 국회의원(Lv3) — 옛 세이브의 'mayor'는 시의원으로 읽음
export const TARGET_NAME: Record<Target, string> = { reelect: '구의원 재선', council: '시의원', assembly: '국회의원' };
const TARGET_MULT: Record<Target, number> = { reelect: 1.0, council: 1.0, assembly: 1.12 }; // 당선선 배율 (G-63 ⑤)

// 엔딩 종류 (엔딩 도감)
export type EndingKind = 'reelect' | 'council' | 'assembly' | 'lose' | 'drop' | 'outcast' | 'recall';
export const ENDING_NAME: Record<EndingKind, string> = { reelect: '재선 구의원', council: '시의원 당선 (Lv2)', assembly: '금배지 (국회의원 당선)', lose: '낙선', drop: '공천 탈락', outcast: '야인 (불출마)', recall: '주민소환' };

// 경력 상태 (sim.career)
export interface Career {
  target?: Target; // 출마 목표
  nomination?: 'strategic' | 'confirmed' | 'primaryWin' | 'primaryLose' | 'dropped' | 'independent'; // 공천 결과
  eveBonus?: number; // 선거 전 돌발 사건 대응 (−8 ~ +8)
  lowStreak?: number; // 지지율 < 20% 연속 턴
  warned?: boolean; // 사퇴 요구 경고를 했나
  idleStreak?: number; // 무대응만 한 연속 분기
  recallBonus?: number; // 주민소환 대응 보정
  ending?: Ending; // 엔딩 (있으면 게임 끝)
  opp?: number; // 상대 후보 지지 (출마 결정 때 정함, G-63 ④)
}

// 엔딩
export interface Ending {
  kind: EndingKind; // 종류
  title: string; // 제목
  lines: string[]; // 설명 줄
  vote?: { share: number; line: number }; // 선거: 득표율 · 당선선
  seeds: { text: string; turn: number }[]; // 패배의 씨앗 (실패 엔딩)
  turn: number; // 끝난 턴
  shown?: boolean; // 화면에 보여 줬나
}

// 숫자를 자르는 도구
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
// 내 지지율
const supportOf = (sim: Sim) => Math.round(averagePoll(sim.opinion, sim.progress.player.homeUnits));

// 상대 후보 지지 (G-63 ④): 40 + 지역 정당 성향 0 ~ 10(내 지역 코드로 고정) + 라이벌 강도 0 ~ 8 + 현직 프리미엄(재선이 아니면 +5)
export function opponentOf(sim: Sim, target: Target, random: () => number): number {
  const code = sim.progress.player.homeUnits.join(''); // 내 지역 코드
  const lean = [...code].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 11, 3); // 지역 정당 성향 0 ~ 10 (같은 지역은 늘 같음)
  const rival = Math.round(random() * 8); // 라이벌 강도 0 ~ 8
  return 40 + lean + rival + (target === 'reelect' ? 0 : 5); // 상대 지지
}

// 해마다 지도 사진 남기기 (엔딩의 4년 지도 타임랩스 재료, startYear · 엔딩 때)
export function snapMap(sim: Sim, ctx: SimContext, label: string): void {
  (sim.mapHistory ??= []).push({ label, poll: Object.fromEntries(ctx.unitIds.map((u) => [u, Math.round(sim.opinion[u].poll)])) }); // 사진 한 장
  if (sim.mapHistory.length > 6) sim.mapHistory.splice(1, 1); // 너무 많으면 중간부터 덜어 냄 (첫 장은 남김)
}

// 패배의 씨앗 상위 3: 내 지역 · 이웃에서 터진 청구서(seed) · 큰 사건 → 그 원인 결정까지
export function defeatSeeds(sim: Sim, ctx: SimContext): { text: string; turn: number }[] {
  const home = sim.progress.player.homeUnits; // 내 지역
  const near = new Set([...home, ...home.flatMap((u) => ctx.unitNeighbors(u))]); // 내 지역 + 이웃
  const bad = sim.chronicle.filter((e) => (e.kind === 'seed' || e.big) && (!e.unit || near.has(e.unit)) && !/결산|당선|공천 확정/.test(e.text)); // 나쁜 일
  const byId = new Map(sim.chronicle.map((e) => [e.id, e])); // ID → 기록
  return bad.slice(-3).reverse().map((e) => { const cause = e.causes.map((c) => byId.get(c)).find((c) => c && c.kind === 'decision'); return { text: cause ? `${cause.text.slice(0, 40)} → ${e.text}` : e.text, turn: e.turn }; }); // 최근 3개 (원인 결정 → 결과)
}

// 엔딩 만들기
function endWith(sim: Sim, ctx: SimContext, kind: EndingKind, lines: string[], vote?: Ending['vote']): string {
  const c = (sim.career ??= {}); // 경력
  const fail = kind === 'lose' || kind === 'drop' || kind === 'recall' || kind === 'outcast'; // 실패 쪽 엔딩
  snapMap(sim, ctx, '마지막'); // 마지막 지도
  c.ending = { kind, title: ENDING_NAME[kind], lines, vote, seeds: fail ? defeatSeeds(sim, ctx) : [], turn: sim.nation.turn }; // 엔딩
  record(sim.chronicle, { turn: sim.nation.turn, kind: 'event', causes: [], text: `엔딩: ${ENDING_NAME[kind]}${vote ? ` (득표율 ${vote.share}%, 당선선 ${vote.line}%)` : ''}`, big: true }); // 연대기
  return `🏁 ${ENDING_NAME[kind]}`; // 알림
}

// 고른 대응 → 경력 반영 (issues.ts resolveIssue에서 정기 사건 C-02 ~ C-05일 때)
export function applyCareerChoice(sim: Sim, catalogId: string, optionId: string, random: () => number): void {
  const c = (sim.career ??= {}); // 경력
  if (catalogId === 'C-02') { c.target = optionId === 'b' ? 'council' : optionId === 'c' ? 'assembly' : 'reelect'; c.opp = opponentOf(sim, c.target, random); } // 출마 결정 (무대응 = 재선) + 상대 후보
  if (catalogId === 'C-03' && optionId === 'a') c.nomination = 'independent'; // 무소속 출마 (불출마 · 무대응이면 공천 결과 그대로 → 엔딩)
  if (catalogId === 'C-04') c.eveBonus = optionId === 'a' ? 5 : optionId === 'b' ? Math.round(random() * 16 - 8) : optionId === 'c' ? 2 : -6; // 선거 전 돌발: 정면 해명 +5 · 맞불 −8 ~ +8 · 침착 +2 · 무대응 −6
  if (catalogId === 'C-05') c.recallBonus = optionId === 'a' ? 12 : optionId === 'b' ? Math.round(random() * 30 - 10) : optionId === 'c' ? -999 : -5; // 주민소환: 사과 · 쇄신 +12 · 정면 돌파 −10 ~ +20 · 사퇴 = 끝 · 무대응 −5
}

// 턴 끝 경력 처리 (endTurn 마지막: turn = 방금 끝난 턴). 반환: 알림 · 띄울 정기 사건 ID
export function careerStep(sim: Sim, ctx: SimContext, turn: number, random: () => number): { msgs: string[]; spawn: string[] } {
  const c = (sim.career ??= {}); // 경력
  const msgs: string[] = [], spawn: string[] = []; // 알림 · 띄울 사건
  if (c.ending) return { msgs, spawn }; // 이미 끝남
  const S = supportOf(sim); // 지지율
  const T = sim.trust ?? 50; // 당 신임
  const y = yearOf(turn), q = quarterOf(turn); // 방금 끝난 턴의 년차 · 분기
  // ⑤ 무대응 버티기: 이번 분기 결정 필요 안건을 모두 무대응으로 넘겼나
  const decided = sim.chronicle.filter((e) => e.turn === turn && e.kind === 'decision'); // 이번 턴 결정
  const allNone = decided.length > 0 && decided.every((e) => e.text.endsWith('「무대응」')); // 모두 무대응
  c.idleStreak = allNone ? (c.idleStreak ?? 0) + 1 : 0; // 연속
  if (c.idleStreak >= 3) { sim.trust = Math.max(0, T - 15); c.idleStreak = 0; sim.pendingNews.push('"일 안 하는 의원" — 세 분기째 결재를 미룬 구의원에 비판 기사'); msgs.push('📰 "일 안 하는 의원" 기사 — 당 신임 −15'); } // 신임 −15
  // ⑤ 중도 실패: 지지율 < 20%
  c.lowStreak = S < 20 ? (c.lowStreak ?? 0) + 1 : 0; // 연속
  if (c.lowStreak === 4 && !c.warned) { c.warned = true; sim.pendingNews.push('"사퇴하라" — 지지율 20% 밑 구의원에 사퇴 요구'); msgs.push('⚠ 사퇴 요구 기사 — 두 분기 안에 회복하지 못하면 주민소환'); } // 경고
  if (c.lowStreak >= 6 && c.warned && c.recallBonus === undefined) spawn.push('C-05'); // 주민소환 사건
  if (c.recallBonus !== undefined) { // 소환 투표 (대응을 고른 다음 턴 끝)
    if (c.recallBonus <= -999) return { msgs: [...msgs, endWith(sim, ctx, 'recall', ['스스로 물러났다. 주민소환 투표 전에 사퇴했다.'])], spawn }; // 사퇴
    const p = clampN(0.5 + (S + c.recallBonus - 25) / 40, 0.1, 0.9); // 소환을 막을 확률
    if (random() < p) { c.recallBonus = undefined; c.lowStreak = 0; c.warned = false; msgs.push('🗳 주민소환 투표 부결 — 자리를 지켰다'); } // 지킴
    else return { msgs: [...msgs, endWith(sim, ctx, 'recall', [`주민소환 투표가 성립했다. (지지율 ${S}%)`])], spawn }; // 소환
  }
  // ⑦ 3년차 결산: 측근 경험 +1 (2수 → 3수)
  if (y === 3 && q === 4) sim.progress.aides.forEach((a) => { if ((a.level ?? 1) < 3) { a.level = (a.level ?? 1) + 1; msgs.push(`📈 ${a.name} 경험 ${a.level}단 — 더 멀리 내다본다`); } }); // 성장
  // ① ~ ③ 4년차 일정
  if (y === 3 && q === 4) spawn.push('C-02'); // 다음 턴 = 4년차 1분기: 출마 결정
  if (y === 4 && q === 2) spawn.push('C-04'); // 다음 턴 = 4년차 3분기: 선거 전 돌발 사건
  if (y === 4 && q === 3) { // 공천 판정 (3분기 끝)
    let n: Career['nomination']; // 결과
    if (S >= 60 && T >= 60) n = 'strategic'; // 전략공천
    else if (S >= 50 && T >= 40) n = 'confirmed'; // 공천 확정
    else if (S < 35) n = 'dropped'; // 탈락
    else n = random() < clampN(0.5 + (S - 42) / 40, 0.1, 0.9) ? 'primaryWin' : 'primaryLose'; // 경선
    c.nomination = n; // 기록
    const label = { strategic: '전략공천 (선거 +5%p)', confirmed: '공천 확정', primaryWin: '경선 승리 — 공천 확정', primaryLose: '경선 패배 — 공천 탈락', dropped: '공천 탈락', independent: '' }[n]; // 글
    record(sim.chronicle, { turn, kind: 'event', causes: [], text: `공천 판정: ${label} (지지율 ${S}% · 당 신임 ${T})`, big: n === 'dropped' || n === 'primaryLose' }); // 연대기
    msgs.push(`🏛 공천 판정: ${label}`); // 알림
    if (n === 'dropped' || n === 'primaryLose') spawn.push('C-03'); // 무소속 출마 / 불출마
  }
  if (y === 4 && q === 4) { // 선거 (4분기 끝)
    const target: Target = (c.target as string) === 'mayor' ? 'council' : c.target ?? 'reelect'; // 목표 (안 정했으면 재선, 옛 세이브 구청장 = 시의원)
    if (c.nomination === 'dropped' || c.nomination === 'primaryLose') return { msgs: [...msgs, endWith(sim, ctx, c.nomination === 'primaryLose' ? 'drop' : 'outcast', c.nomination === 'primaryLose' ? ['경선에서 졌고, 출마하지 않았다.'] : ['공천을 받지 못했고, 이번엔 출마하지 않았다. 야인으로 다음을 기약한다.'])], spawn }; // 불출마
    const mine = Math.max(1, S + (c.nomination === 'strategic' ? 5 : 0) + (c.nomination === 'independent' ? -10 : 0) + (c.eveBonus ?? 0) + (random() * 6 - 3)); // 내 지지 (보정 뒤)
    const opp = c.opp ?? opponentOf(sim, target, random); // 상대 후보 지지 (G-63 ④)
    const shareC = clampN(Math.round((mine / (mine + opp)) * 100), 0, 100); // 내 몫 (양자 대결 득표율)
    const line = Math.round(50 * TARGET_MULT[target]); // 당선선 (재선 · 시의원 50 · 국회의원 56)
    const won = shareC >= line; // 당선
    const lines = [`${TARGET_NAME[target]} 출마 · ${c.nomination === 'independent' ? '무소속' : c.nomination === 'strategic' ? '전략공천' : '공천'} · 득표율 ${shareC}% (당선선 ${line}%)`, `상대 후보 지지 ${Math.round(opp)} 대 내 지지 ${Math.round(mine)}`]; // 설명
    return { msgs: [...msgs, endWith(sim, ctx, won ? target : 'lose', won ? [...lines, '선거구의 경계 너머로 일이 넓어진다. 다음 자리의 이야기는 1막 계속 (개발 예정).'] : [...lines, '표가 모자랐다. 무엇이 갈랐는지 되짚어 본다.'], { share: shareC, line })], spawn }; // 엔딩
  }
  return { msgs, spawn }; // 계속
}
