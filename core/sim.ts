// ─────────────────────────────────────────────
// core/sim.ts
// 시뮬레이션 진행: 한 턴 동안 일어나는 일을 순서대로 묶는다
//   정책 카드 내기 → (결재 안건 처리) → 다음 턴: 정책 실행 → 지역별 민심 → 씨앗 → 시위 → 사고 · 제안
//   → 세계 무역 → 시설 수요 → 사업 진행 · 완공 → 신문
// ※ 이 파일의 함수들은 넘겨받은 sim을 직접 바꾼다 (프로토타입이라 단순하게)
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext, Decision, SimSetup } from './sim-types';
import { updateNation, nationRoll } from './nation'; // 전국 · 국외 사건 + 나라 상태 (P-33)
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
import { careerStep, snapMap } from './career';
import { isOpen } from './unlocks';
import { findAgenda, findOrigin, findStance, STANCES } from './stances';
import { initRegionStats, stepRegionStats } from './regionstats';
import { mulberry32, newSeed } from './rng';
import { dealPlanCards, PLAN_SCALE, planAgendas } from './yearplan';
import type { StationPlan } from './transit';

// 이 판의 다음 난수 (시드 난수: 상태를 sim에 저장하므로 저장 · 불러오기 뒤에도 이어짐)
export function nextRandom(sim: Sim): number {
  const r = mulberry32(sim.rngState); // 다음 값
  sim.rngState = r.state; // 상태 저장
  return r.value; // 0~1
}

// 의제 카드: 매년 1분기 '올해의 과제'로 정함 (core/yearplan.ts)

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
    sitedFacilities: [], // 이번 턴 배치한 시설
    stance: setup.stance, // 주 기조
    stance2: setup.stance2, // 보조 기조
    origin: setup.origin, // 출신
    pendingNews: [], // 다음 턴 아침 신문
    hand: [], // 올해의 과제 후보 카드 (매년 1분기 3장)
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
  spawnIssues(sim, ctx, random, 1); // 첫 턴 사건 1개 (1턴 화면 = 안건 1건, V-55)
  dealPlanCards(sim, random, ctx.tagsOf(setup.home)); // 1년차 올해의 과제 후보 3장 (주 기조 2 + 지역 특성 1)
  sim.unlocked = []; // 새 판은 단계적 공개 (1턴 화면 15개 요소, core/unlocks.ts)
  recordTrack(sim, ctx, random); // 첫 기록
  startYear(sim, ctx); // 1년차 1월 사진 (연말 비교용, G-57)
  snapMap(sim, ctx, '1년차 시작'); // 4년 지도 첫 장 (엔딩 타임랩스)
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

// 올해 설치할 시설의 위치를 골랐을 때 → 입지 결정 안건 만들기
// at = 지도에서 누른 정확한 자리 (경도, 위도) — 시설 아이콘을 그 자리에 찍음
export function siteFacility(sim: Sim, ctx: SimContext, facilityId: string, unit: string, at?: [number, number], station?: StationPlan): Decision | null {
  const plan = sim.yearPlan; // 올해의 과제
  if (!plan || plan.facility !== facilityId || plan.placed) return null; // 올해 설치하기로 정한 시설만, 한 번
  plan.placed = true; // 위치 정함
  return startSiting(sim, ctx, facilityId, unit, at, station); // 안건 만들기 (지하철역이면 노선 계획 포함)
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

  // 1) 올해의 정책 (네 분기에 나눠서 효과, core/yearplan.ts)
  const plan = sim.yearPlan; // 올해의 과제
  const live = plan && plan.quartersLeft > 0 ? planAgendas(plan).map((id) => findAgenda(id)).filter((a): a is NonNullable<typeof a> => !!a) : []; // 효과가 남은 의제들
  const pa = live[0] ?? null; // 첫 의제 (나라 정책 방향 · 통제 강도용)
  const policy = pa ? findPolicy(pa.policy) : null; // 나라 정책 방향
  const firstQuarter = !!pa && plan!.quartersLeft === 4; // 첫 분기 (나라 지표 · 국경 변화는 한 번만)
  let pEntry: { id: string } | null = null; // 연대기 (첫 의제)
  for (const a of live) { // 의제마다 지역별 효과 (분기마다 0.5배)
    const pol = findPolicy(a.policy); // 그 의제의 정책
    const e = record(sim.chronicle, { turn, kind: 'policy', causes: [], text: `올해의 정책 효과: 「${a.name}」 (남은 분기 ${plan!.quartersLeft - 1})` }); // 연대기
    pEntry ??= e; // 첫 기록
    if (pol) applyRegionalPolicy(sim, ctx, a.profile ?? pol.id, e.id, PLAN_SCALE); // 지역별 효과
  }
  if (live.length) plan!.quartersLeft--; // 한 분기 지남
  sim.repression = policy?.id === 'security' ? clamp(sim.repression + REPRESSION_PER_SECURITY) : clamp(sim.repression - 3); // 통제 강도 (안 쓰면 천천히 풀림)
  const result = applyPolicy(sim.nation, firstQuarter ? pa!.policy : null, ctx.neighborsOf(sim.nation.owned), random); // 나라 지표 · 독립 · 재통합 (정책은 첫 분기에만)
  sim.nation = { ...result.state, local: sim.nation.local }; // 새 나라 상태 (지역 숨은 변수는 그대로)
  result.events.filter((e) => /독립|재통합|협상/.test(e)).forEach((e) => { msgs.push(e); record(sim.chronicle, { turn, kind: 'event', causes: pEntry ? [pEntry.id] : [], text: e, big: /독립/.test(e) }); }); // 국경 변화만 알림 · 기록

  // 2) 민심 흐름 → 정부 지지율 = 전국 여론조사 평균
  driftOpinion(sim.opinion, sim.repression, random); // 여론조사 · 불만 갱신
  for (const u of sim.progress.player.homeUnits) { const o = sim.opinion[u]; if (o && o.truth > 45) o.truth = Math.max(45, o.truth - 1); } // 자연 감소 (G-63 ②): 분기마다 −1 (피로 · 기대치, 45% 밑으로는 안 깎음)
  sim.nation.stats.support = averagePoll(sim.opinion, ctx.unitIds); // 나라 지지율 동기화

  // 3) 사건들
  msgs.push(...triggerSeeds(sim, ctx)); // 숨은 씨앗 터짐 (지연된 청구서)
  msgs.push(...sparkProtests(sim, ctx, random)); // 연료 + 불씨
  msgs.push(...rollIncidents(sim, ctx, random)); // 사고 · 공기 단축 제안
  msgs.push(...stepTrade(sim, ctx, random)); // 세계 무역
  msgs.push(...accumulateNeeds(sim, ctx)); // 시설 수요 · 대란
  if (quarterOf(sim.nation.turn) === 4) msgs.push(...spawnTemplate(sim, ctx, random, 'C-01')); // 4분기: 연말 필수 과제 (구 예산안 심의, G-57)
  const tense = sim.decisions.some((d) => ['E-48', 'E-127', 'E-131'].includes(d.catalogId ?? '')) || sim.chronicle.some((e) => e.turn === turn && /북한|교전|미사일/.test(e.text)); // 이번 턴 안보 사건
  updateNation(sim, sim.nation.turn, sim.lastShock === turn, tense); // 나라 상태 갱신 (P-33)
  const natId = turn >= 2 && !(yearOf(turn) === 4 && isYearEnd(turn)) ? nationRoll(sim, sim.nation.turn, random) : null; // 전국 · 국외 사건 (나라 상태가 확률을 정함, 임기당 3 ~ 4건)
  if (natId) msgs.push(...spawnTemplate(sim, ctx, random, natId)); // 우리 구에 떨어진 모습으로 결재
  const want = Math.min(1 + Math.floor(random() * 3), isOpen(sim, 'agenda3') ? 3 : 2); // 이번 턴 사건 1 ~ 3개 (G-41 ①, 1년차는 최대 2건 · 2년차부터 3건 — 단계적 공개)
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
  recordTrack(sim, ctx, random, adv.finished.filter((p) => sim.progress.player.homeUnits.includes(p.unit)).length); // 내 지역 기록 한 칸 (이 지역 완공 수 반영)
  sim.sitedFacilities = []; // 시설 배치 기록 비우기
  // 6) 연말 결산 (방금 끝난 턴이 4분기였으면, G-57)
  const lastTurn = yearOf(turn) === 4 && isYearEnd(turn); // 임기 마지막 턴 (4년차 4분기 → 선거)
  if (isYearEnd(turn)) {
    const r = closeYear(sim, ctx, turn); // 성적표 · 보상 · 대가
    msgs.unshift(`📋 ${r.year}년차 결산 — ${r.goal.met ? '목표 달성' : '목표 미달'}${r.risk ? ' · 공천 위험' : ''}${lastTurn ? ' · 선거 결과' : ` · ${yearOf(sim.nation.turn)}년차 시작`}`); // 알림
    if (!lastTurn) startYear(sim, ctx); // 새해 1월 사진 (임기 마지막이면 없음)
    if (yearOf(sim.nation.turn) <= 4) snapMap(sim, ctx, `${yearOf(sim.nation.turn)}년차 시작`); // 4년 지도 한 장 (임기 4년 안에서만)
    if (!lastTurn) dealPlanCards(sim, random, ctx.tagsOf(sim.progress.player.homeUnits[0])); // 새해 올해의 과제 후보 (2년차부터 5장)
  }
  // 7) 출마 · 공천 · 선거 · 중도 실패 (G-59): 4년차 일정 · 주민소환 · 무대응 버티기 차단 → 엔딩
  const cs = careerStep(sim, ctx, turn, random); // 경력 처리
  msgs.push(...cs.msgs); // 알림
  for (const id of cs.spawn) msgs.push(...spawnTemplate(sim, ctx, random, id)); // 다음 턴 필수 사건 (출마 결정 · 선거 전 돌발 · 공천 탈락 뒤 · 주민소환)
  if (sim.career?.ending) { sim.decisions = []; sim.hand = []; } // 임기가 끝났으면 다음 분기 사건 · 후보를 만들지 않음 (평가 round 2: 5년차 사건이 떠 있던 것)
  return msgs; // 알림 반환
}
