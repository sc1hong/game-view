// ─────────────────────────────────────────────
// core/sim.ts
// 시뮬레이션 진행: 한 턴 동안 일어나는 일을 순서대로 묶는다
//   정책 카드 내기 → (결재 안건 처리) → 다음 턴: 정책 실행 → 지역별 민심 → 씨앗 → 시위 → 사고 · 제안
//   → 세계 무역 → 시설 수요 → 사업 진행 · 완공 → 신문
// ※ 이 파일의 함수들은 넘겨받은 sim을 직접 바꾼다 (프로토타입이라 단순하게)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext, Decision, SimSetup } from './sim-types';
import { createGame, applyPolicy, findPolicy } from './game';
import { TAG_EFFECTS, REPRESSION_PER_SECURITY } from './policies';
import { advanceProgress } from './progress';
import { SAMPLE_PROGRESS } from './sample';
import { initOpinion, driftOpinion, shiftTruth, averagePoll } from './opinion';
import { record } from './chronicle';
import { sparkProtests, rollIncidents, resolveEventDecision, triggerSeeds, makeNews } from './events';
import { startSiting, resolveSiting, completeFacility, accumulateNeeds, NEED_LABELS } from './facilities';
import { initTrade, stepTrade } from './trade';
import { spawnIssues, resolveIssue, carryOverIssues, spawnTemplate } from './issues';
import { isYearEnd, quarterOf, yearOf } from './calendar';
import { startYear, closeYear } from './yearend';
import { findAgenda, findOrigin, findStance, STANCES } from './stances';
import { initRegionStats, stepRegionStats } from './regionstats';
import { mulberry32, newSeed } from './rng';

// 이 판의 다음 난수 (시드 난수: 상태를 sim에 저장하므로 저장 · 불러오기 뒤에도 이어짐)
export function nextRandom(sim: Sim): number {
  const r = mulberry32(sim.rngState); // 다음 값
  sim.rngState = r.state; // 상태 저장
  return r.value; // 0~1
}

// 손패 규칙 (G-41 ⑦): 최대 3장 · 매 턴 1장 보충 · 묵을수록 효과 감소 (한 턴에 15%씩, 최저 50%)
export const HAND_MAX = 3;
export const freshness = (age: number) => Math.max(0.5, 1 - age * 0.15);

// 손패에 카드 1장 보충: 75% 주 기조 · 15% 보조 기조(있으면) · 10% 그 밖의 기조
function drawCard(sim: Sim, random: () => number): void {
  if (sim.hand.length >= HAND_MAX) return; // 손이 꽉 참
  const mine = findStance(sim.stance)?.agendas ?? []; // 내 기조 의제
  const second = sim.stance2 ? findStance(sim.stance2)?.agendas ?? [] : []; // 보조 기조 의제
  const others = STANCES.filter((s) => s.id !== sim.stance && s.id !== sim.stance2).flatMap((s) => s.agendas); // 그 밖의 기조 의제
  const inHand = new Set(sim.hand.map((c) => c.agenda)); // 이미 든 카드
  const r = random(); // 0~1
  const src = r < 0.75 ? mine : r < 0.9 && second.length ? second : others; // 뽑을 곳 고르기
  const pool = src.filter((a) => !inHand.has(a.id)); // 이미 든 카드 빼기
  const from = pool.length ? pool : [...mine, ...second, ...others].filter((a) => !inHand.has(a.id)); // 비었으면 전체에서
  if (from.length) sim.hand.push({ agenda: from[Math.floor(random() * from.length)].id, age: 0 }); // 1장 추가
}

// 숫자를 0 ~ 100 사이로 자르는 도구
const clamp = (v: number) => Math.max(0, Math.min(100, v));
// 여론조사 의뢰 비용 (만 원)
export const SURVEY_COST = 300;

// 시뮬레이션 시작 상태 만들기
export function createSim(ctx: SimContext, setup: SimSetup, seed: number = newSeed()): Sim {
  let sim: Sim | undefined; // 아래에서 만듦
  let early = seed; // sim이 다 만들어지기 전에 쓰는 난수 상태
  const random = () => { if (sim) return nextRandom(sim); const r = mulberry32(early); early = r.state; return r.value; }; // 이 판의 시드 난수 (만드는 중엔 임시 상태)
  sim = {
    seed, // 시드
    rngState: seed, // 난수 상태 (아래에서 만드는 동안 쓴 만큼 이어서 덮어씀)
    setup, // 시작 선택
    nation: createGame(ctx.countryName, ctx.capital, ctx.sidoIds, ctx.unitIds), // 나라 상태
    progress: structuredClone(SAMPLE_PROGRESS), // 내 캐릭터 · 진행 데이터 (임시 데이터 복사본)
    opinion: initOpinion(ctx.unitIds, random), // 시군구별 민심
    decisions: [], // 결재 대기 안건
    seeds: [], // 숨은 씨앗
    chronicle: [], // 연대기
    news: [], // 신문
    repression: 0, // 통제 강도
    forced: 0, // 강행 이력
    needs: Object.fromEntries(Object.keys(NEED_LABELS).map((k) => [k, 30 + Math.floor(random() * 30)])), // 시설 수요 30~59에서 시작
    trade: initTrade(), // 세계 무역
    queuedPolicy: null, // 이번 턴 낸 카드
    sitedFacilities: [], // 이번 턴 배치한 시설
    stance: setup.stance, // 주 기조
    stance2: setup.stance2, // 보조 기조
    origin: setup.origin, // 출신
    agendaUsed: false, // 이번 턴 의제 사용 여부
    queuedProfile: null, // 이번 턴 의제의 지역 효과 표
    pendingNews: [], // 다음 턴 아침 신문
    hand: [], // 손패
    playedCard: null, // 이번 턴 낸 카드
    queuedScale: 1, // 의제 효과 배율
    track: { poll: [], truth: [], impact: [], mine: [], mineNow: 0, unit: '', stats: [], spent: [], fundsAtStart: 0 }, // 내 지역 기록
  };
  sim.rngState = early; // 만드는 동안 쓴 난수 상태를 이어받음
  // 시작 화면 선택 반영: 내 지역 · 출신 능력치 · 자리 이름
  const origin = findOrigin(setup.origin); // 출신
  const p = sim.progress.player; // 내 캐릭터
  const homeName = ctx.unitName(setup.home).split(' ').pop()!; // 내 지역 짧은 이름
  const near = ctx.unitNeighbors(setup.home)[0] ?? setup.home; // 이웃 시군구 하나 (임시 데이터 위치 옮기기용)
  const relocate = (u: string) => (u === '11110' ? setup.home : u === '11140' ? near : u); // 임시 데이터의 종로구 · 중구 → 내 지역 · 이웃
  p.homeUnits = [setup.home]; // 내 영역
  p.title = `${homeName} 구의원 · ${origin?.name ?? ''} 출신`; // 자리 이름
  if (origin) { p.organization = origin.organization; p.funds = origin.funds; p.belief = origin.belief; } // 출신 능력치
  sim.progress.projects.forEach((x) => (x.unit = relocate(x.unit))); // 임시 사업 위치
  sim.progress.agendas.forEach((x) => { if (x.unit) x.unit = relocate(x.unit); }); // 임시 안건 위치
  sim.progress.aides.forEach((x) => { if (x.unit) x.unit = relocate(x.unit); }); // 임시 측근 위치
  sim.progress.complaints = sim.progress.complaints.map((c) => ({ text: c.text.replace(/\(.+\)/, `(${ctx.unitName(relocate(c.unit)).split(' ').pop()})`), unit: relocate(c.unit) })); // 임시 민원 위치
  sim.progress.goals = sim.progress.goals.map((g) => ({ ...g, note: g.note.replace('종로 상인회', `${homeName} 상인회`) })); // 임시 목표 문구
  // 지역 숨은 변수를 지역마다 조금씩 다르게 (임시: 무작위 + 태그 규칙)
  for (const u of ctx.unitIds) {
    const l = sim.nation.local[u]; // 지역 숨은 변수
    const tags = ctx.tagsOf(u); // 지역 유형
    l.cohesion = clamp(35 + random() * 30 + (tags.includes('농어촌 소멸위험') ? 15 : 0)); // 농촌은 결속도 높음 (밀양형)
    l.threshold = clamp(50 + random() * 25); // 반대 문턱값 50~75
    l.damage = tags.some((t) => ['원전', '석탄발전', '석유화학'].includes(t)) ? 2 : 0; // 이미 기피 시설이 있는 곳 (마포형)
    l.compensation = clamp(40 + random() * 30 + (tags.includes('농어촌 소멸위험') ? 15 : 0)); // 어려운 지역은 보상에 반응 (경주형)
  }
  record(sim.chronicle, { turn: 1, kind: 'event', causes: [], text: `${sim.progress.player.name}, ${sim.progress.player.title}로 첫 임기를 시작했다. 기조: ${findStance(setup.stance)?.name ?? ''}${setup.stance2 ? ` (보조: ${findStance(setup.stance2)?.name})` : ''}` }); // 첫 기록
  spawnIssues(sim, ctx, random, 2); // 첫 턴 사건 2개
  for (let i = 0; i < HAND_MAX; i++) drawCard(sim, random); // 손패 3장
  recordTrack(sim, ctx, random); // 첫 기록
  startYear(sim, ctx); // 1년차 1월 사진 (연말 비교용, G-57)
  return sim; // 시작 상태 반환
}

// 내 지역 기록 한 칸 쌓기 (턴 시작 시점의 값)
export function recordTrack(sim: Sim, ctx: SimContext, random: () => number, doneHere = 0): void {
  const home = sim.progress.player.homeUnits; // 내 지역
  const t0 = sim.track; // 기록
  if (t0.unit !== home[0]) { Object.assign(t0, { poll: [], truth: [], impact: [], mine: [], spent: [], stats: [initRegionStats(home[0], ctx.tagsOf(home[0]))], unit: home[0], mineNow: 0 }); } // 내 지역이 바뀌면 기록 새로 시작
  else { const prevTruth = t0.truth[t0.truth.length - 1] ?? 50; const nowTruth = home.reduce((a, u) => a + sim.opinion[u].truth, 0) / home.length; t0.stats.push(stepRegionStats(t0.stats[t0.stats.length - 1], nowTruth - prevTruth, doneHere, 0, random)); } // 통계 한 턴 흐름
  const avg = (f: (u: string) => number) => Math.round((home.reduce((a, u) => a + f(u), 0) / Math.max(1, home.length)) * 10) / 10; // 평균 (소수 첫째 자리)
  const t = sim.track; // 기록
  t.poll.push(avg((u) => sim.opinion[u].poll)); // 여론
  t.truth.push(avg((u) => sim.opinion[u].truth)); // 진짜 민심
  t.impact.push(avg((u) => sim.opinion[u].impact)); // 사건 영향
  t.mine.push(Math.round(t.mineNow * 10) / 10); // 내 몫
  t.mineNow = 0; // 다음 턴용으로 비우기
  t.spent.push(Math.max(0, t.fundsAtStart - sim.progress.player.funds)); // 이번 턴 쓴 자금
  t.fundsAtStart = sim.progress.player.funds; // 다음 턴 시작 자금
  for (const k of ['poll', 'truth', 'impact', 'mine', 'spent', 'stats'] as const) while (t[k].length > 12) t[k].shift(); // 최근 12턴만 보관
}

// 내 지지율 = 내 영역 여론조사 평균
export const mySupport = (sim: Sim) => averagePoll(sim.opinion, sim.progress.player.homeUnits);

// 기조 의제 꺼내기 (G-41 ⑦: 턴당 1개, 시설 배치와 합쳐서 1개. 고르면 잠김). 반환: 알림
export function playAgenda(sim: Sim, id: string): string {
  if (sim.agendaUsed) return '이번 턴에는 이미 의제를 꺼냈다.'; // 턴당 1개
  const card = sim.hand.find((c) => c.agenda === id); // 손에 든 카드인지
  const a = findAgenda(id); // 의제
  if (!a || !card) return ''; // 없는 의제
  if (sim.progress.player.funds < a.cost) return '자금이 부족하다.'; // 자금 부족
  sim.progress.player.funds -= a.cost; // 비용
  sim.queuedPolicy = a.policy; // 나라 지표 효과 (다음 턴에 실행)
  sim.queuedProfile = a.profile; // 지역별 효과 표
  sim.agendaUsed = true; // 이번 턴 의제 사용
  sim.playedCard = id; // 낸 카드 (잠김)
  sim.queuedScale = freshness(card.age); // 시의성 반영
  sim.hand = sim.hand.filter((c) => c !== card); // 손에서 빼기
  sim.progress.player.belief = clamp(sim.progress.player.belief + 2); // 기조 의제 → 신념 ↑
  record(sim.chronicle, { turn: sim.nation.turn, kind: 'policy', causes: [], text: `의제 「${a.name}」를 꺼냈다.` }); // 연대기
  sim.pendingNews.push(`어제 의제: 「${a.name}」 제안`); // 아침 신문
  return `의제 「${a.name}」 — 다음 턴에 효과`; // 알림
}

// 여론조사 의뢰: 그 시군구의 진짜 민심이 보이게 됨 (자금 사용)
export function surveyUnit(sim: Sim, unit: string): string {
  if (sim.opinion[unit]?.surveyed) return '이미 조사한 지역이다.'; // 중복
  if (sim.progress.player.funds < SURVEY_COST) return '자금이 부족하다.'; // 자금 부족
  sim.progress.player.funds -= SURVEY_COST; // 비용
  sim.opinion[unit].surveyed = true; // 조사 완료 표시
  return '심층 여론조사를 맡겼다. "진짜 민심" 지도에서 볼 수 있다.'; // 안내
}

// 결재 안건 처리
export function resolveDecision(sim: Sim, ctx: SimContext, decisionId: string, optionId: string, random: () => number): string[] {
  const d = sim.decisions.find((x) => x.id === decisionId); // 안건 찾기
  if (!d || d.locked) return []; // 없거나 이미 결정했으면 무시 (고르면 잠김)
  if (d.kind === 'issue') return resolveIssue(sim, ctx, d, optionId, random); // 사건 → 대응 (G-41)
  d.locked = optionId; // 잠금 (턴이 끝날 때까지 "결정" 도장과 함께 남김)
  return d.kind === 'siting' ? resolveSiting(sim, ctx, d, optionId, random) : resolveEventDecision(sim, ctx, d, optionId, random); // 종류별 처리
}

// 시설 카드로 위치를 골랐을 때 → 입지 결정 안건 만들기
// at = 지도에서 누른 정확한 자리 (경도, 위도) — 시설 아이콘을 그 자리에 찍음
export function siteFacility(sim: Sim, ctx: SimContext, facilityId: string, unit: string, at?: [number, number]): Decision | null {
  if (sim.agendaUsed || sim.sitedFacilities.includes(facilityId)) return null; // 이번 턴 의제를 이미 썼거나 같은 시설
  sim.agendaUsed = true; // 시설 배치도 "내가 꺼낸 의제" 1개로 셈
  sim.playedCard = facilityId; // 낸 카드
  return startSiting(sim, ctx, facilityId, unit, at); // 안건 만들기
}

// 정책의 지역별 효과 (태그마다 다르게): 이기는 지역 · 지는 지역이 생김
function applyRegionalPolicy(sim: Sim, ctx: SimContext, policyId: string, causeId: string, scale = 1): void {
  const table = TAG_EFFECTS[policyId] ?? {}; // 이 정책의 태그별 효과
  for (const u of ctx.unitIds) {
    const tagged = ctx.tagsOf(u).map((t) => table[t] ?? 0).filter((v) => v !== 0); // 이 지역 태그들의 효과
    const delta = tagged.length ? tagged.reduce((a, b) => a + b, 0) / Math.sqrt(tagged.length) : table.GENERAL ?? 0; // 태그가 여러 개면 조금 줄여서 합침
    shiftTruth(sim.opinion[u], delta * scale, causeId); // 진짜 민심 변화 (나빠지면 원인 기록, 시의성 배율)
  }
}

// 다음 턴: 한 턴 동안의 일을 순서대로 처리. 반환: 화면 알림 문장
export function endTurn(sim: Sim, ctx: SimContext, random: () => number): string[] {
  const msgs: string[] = []; // 알림 모으기
  const turn = sim.nation.turn; // 이번 턴

  // 0) 안건 정리: 안 고른 사건은 커져서 다시 옴(골든타임) / 그 밖의 안 고른 안건은 마지막 선택지 / 결정한 안건은 치움
  msgs.push(...carryOverIssues(sim, ctx, random)); // 사건 → 무대응 결과 + 크기 +1
  for (const d of sim.decisions.filter((x) => x.kind !== 'issue' && !x.locked)) msgs.push(...resolveDecision(sim, ctx, d.id, d.options[d.options.length - 1].id, random)); // 미룸 · 포기 · 방관
  sim.decisions = sim.decisions.filter((x) => !x.locked); // 결정한 안건은 치우기 (남는 것 = 커진 사건)

  // 1) 정책 카드 실행
  const policy = sim.queuedPolicy ? findPolicy(sim.queuedPolicy) : null; // 낸 카드
  const pEntry = policy ? record(sim.chronicle, { turn, kind: 'policy', causes: [], text: `의제 효과: 「${policy.name}」 방향` }) : null; // 연대기
  if (policy && pEntry) applyRegionalPolicy(sim, ctx, sim.queuedProfile ?? policy.id, pEntry.id, sim.queuedScale); // 지역별 효과 (의제의 효과 표 × 시의성)
  sim.repression = policy?.id === 'security' ? clamp(sim.repression + REPRESSION_PER_SECURITY) : clamp(sim.repression - 3); // 통제 강도 (안 쓰면 천천히 풀림)
  const result = applyPolicy(sim.nation, sim.queuedPolicy, ctx.neighborsOf(sim.nation.owned), random); // 나라 지표 · 독립 · 재통합
  sim.nation = { ...result.state, local: sim.nation.local }; // 새 나라 상태 (지역 숨은 변수는 그대로)
  result.events.filter((e) => /독립|재통합|협상/.test(e)).forEach((e) => { msgs.push(e); record(sim.chronicle, { turn, kind: 'event', causes: pEntry ? [pEntry.id] : [], text: e, big: /독립/.test(e) }); }); // 국경 변화만 알림 · 기록

  // 2) 민심 흐름 → 정부 지지율 = 전국 여론조사 평균
  driftOpinion(sim.opinion, sim.repression, random); // 여론조사 · 불만 갱신
  sim.nation.stats.support = averagePoll(sim.opinion, ctx.unitIds); // 나라 지지율 동기화

  // 3) 사건들
  msgs.push(...triggerSeeds(sim, ctx)); // 숨은 씨앗 터짐 (지연된 청구서)
  msgs.push(...sparkProtests(sim, ctx, random)); // 연료 + 불씨
  msgs.push(...rollIncidents(sim, ctx, random)); // 사고 · 공기 단축 제안
  msgs.push(...stepTrade(sim, ctx, random)); // 세계 무역
  msgs.push(...accumulateNeeds(sim, ctx)); // 시설 수요 · 대란
  if (quarterOf(sim.nation.turn) === 4) msgs.push(...spawnTemplate(sim, ctx, random, 'C-01')); // 4분기: 연말 필수 과제 (구 예산안 심의, G-57)
  const want = 1 + Math.floor(random() * 3); // 이번 턴 사건 1~3개 (G-41 ①)
  msgs.push(...spawnIssues(sim, ctx, random, Math.max(sim.decisions.length ? 0 : 1, want - sim.decisions.length))); // 이미 떠 있는 안건만큼 빼고 새 사건

  // 4) 사업 진행 · 완공
  const adv = advanceProgress(sim.progress); // 공정 진행
  sim.progress = adv.progress; // 새 진행 데이터
  for (const p of adv.finished) {
    if (p.facility) msgs.push(...completeFacility(sim, ctx, p)); // 시설 완공 효과
    else {
      shiftTruth(sim.opinion[p.unit], +4); // 일반 사업 완공: 그 지역 민심 상승
      record(sim.chronicle, { turn, kind: 'event', unit: p.unit, causes: [], text: `「${p.name}」 완공.` }); // 연대기
      msgs.push(`🏁 「${p.name}」 완공!`); // 알림
    }
  }

  // 5) 신문 · 정리
  makeNews(sim, ctx, msgs, random); // 이번 턴 신문
  sim.news = [...sim.pendingNews.map((h) => ({ headline: h, small: false, section: 1 as const })), ...sim.news]; // 아침 신문 맨 위 = 지난 턴 결정 결과 (G-41)
  sim.pendingNews = []; // 비우기
  sim.queuedPolicy = null; // 의제 비우기
  sim.queuedProfile = null; // 의제 효과 표 비우기
  sim.agendaUsed = false; // 다음 턴 의제 1개 다시 가능
  sim.playedCard = null; // 낸 카드 비우기
  sim.queuedScale = 1; // 배율 되돌리기
  sim.hand.forEach((c) => c.age++); // 안 낸 카드는 묵음
  drawCard(sim, random); // 1장 보충
  recordTrack(sim, ctx, random, adv.finished.filter((p) => sim.progress.player.homeUnits.includes(p.unit)).length); // 내 지역 기록 한 칸 (이 지역 완공 수 반영)
  sim.sitedFacilities = []; // 시설 배치 기록 비우기
  // 6) 연말 결산 (방금 끝난 턴이 4분기였으면, G-57)
  if (isYearEnd(turn)) {
    const r = closeYear(sim, ctx, turn); // 성적표 · 보상 · 대가
    msgs.unshift(`📋 ${r.year}년차 결산 — ${r.goal.met ? '목표 달성' : '목표 미달'}${r.risk ? ' · 공천 위험' : ''} · ${yearOf(sim.nation.turn)}년차 시작`); // 알림
    startYear(sim, ctx); // 새해 1월 사진
  }
  return msgs; // 알림 반환
}
