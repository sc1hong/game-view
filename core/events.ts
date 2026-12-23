// ─────────────────────────────────────────────
// core/events.ts
// 사건 엔진 (3단계): docs/research/history-events.md 3~5장의 패턴 중 3가지
//   ① 연료 + 불씨: 숨은 불만이 쌓인 곳에 무작위 불씨 → 시위. 이웃으로 번질지는 숨은 문턱값으로 (Granovetter)
//   ② 은폐 역풍: 사고가 나면 [공개 / 은폐]. 은폐하면 당장은 조용하지만 몇 턴 뒤 들키면 피해가 몇 배
//   ③ 비리 · 부실 시한폭탄: 공기 단축 같은 선택이 숨은 씨앗을 심고, 몇 턴 뒤 무작위로 터짐
// 원칙: 크기는 플레이어가 쌓은 조건이 정하고, 시점 · 장소는 무작위. 터지면 연대기에 원인을 연결
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Decision, Seed, Sim, SimContext } from './sim-types';
import { record } from './chronicle';
import { withJosa } from './josa'; // 받침에 맞는 조사
import { sectionOf } from './paper'; // 신문 지면 판정 (G-58)
import { routeProtest, protestAllowed, buildProtestDecision } from './protests'; // 시위 라우팅 · 원인별 선택지 (P-31)
import { shiftTruth } from './opinion';

// 숫자를 0 ~ 100 사이로 자르는 도구
const clamp = (v: number) => Math.max(0, Math.min(100, v));
// 배열에서 무작위로 하나 고르기
const pick = <T>(arr: T[], random: () => number): T => arr[Math.floor(random() * arr.length)];
// (G-54) 안건 ID = 그 안건을 만든 연대기 기록 ID, 씨앗 ID = S- + 결정 기록 ID + 종류 → 저장 후에도 겹치지 않음

// 성향별 측근 이름 찾기 (없으면 기본 이름)
function aide(sim: Sim, role: string): string {
  return sim.progress.aides.find((a) => a.role === role)?.name ?? role; // 그 성향의 측근 이름
}

// ── ① 연료 + 불씨: 시위 ──
// 반환: 화면 알림 문장 목록
export function sparkProtests(sim: Sim, ctx: SimContext, random: () => number): string[] {
  const turn = sim.nation.turn; // 지금 턴
  const out: string[] = []; // 알림 (결재로 올린 시위만)
  const far: string[] = []; // 먼 지역 시위 (신문 3면 한 꼭지로)
  const hot = Object.entries(sim.opinion).filter(([, o]) => o.fuel > 40); // 연료가 많이 쌓인 곳
  for (const [unit, o] of hot) {
    const chance = 0.03 + (o.fuel - 40) / 300; // 불씨 확률: 연료가 많을수록 높음
    if (random() > chance) continue; // 이번엔 불씨가 안 떨어짐
    // 문턱값 연쇄: 이웃도 나설지 숨은 문턱값으로 판정 (어디서 끊길지 플레이어는 모름)
    const joined = [unit]; // 시위에 나선 지역
    const queue = [unit]; // 번질지 확인할 지역
    while (queue.length && joined.length < 12) {
      const cur = queue.shift()!; // 하나 꺼내기
      for (const nb of ctx.unitNeighbors(cur)) {
        if (joined.includes(nb)) continue; // 이미 나선 곳은 건너뛰기
        const no = sim.opinion[nb]; // 이웃 민심
        const threshold = sim.nation.local[nb]?.threshold ?? 60; // 이웃의 반대 문턱값 (숨은 변수)
        if (no && no.fuel + random() * 25 > threshold) { joined.push(nb); queue.push(nb); } // 불만 + 운이 문턱을 넘으면 같이 나섬
      }
    }
    const big = joined.length >= 3; // 3곳 이상이면 큰 사건
    const causes = [...new Set(joined.flatMap((u) => sim.opinion[u].causes))]; // 연료를 키운 원인들 모으기
    const where = ctx.unitName(unit).split(' ').pop()!; // 시작 지역 이름
    const route = routeProtest(sim, ctx, unit, joined, causes); // 어디로 보낼지 (P-31)
    const entry = record(sim.chronicle, { turn, kind: 'event', unit, causes, big, text: big ? `${ctx.unitName(unit)}에서 시작된 시위가 ${joined.length}개 시군구로 번졌다 (원인: ${route.object}).` : `${ctx.unitName(unit)}에서 주민 시위가 일어났다 (원인: ${route.object}).` }); // 연대기
    for (const u of joined) {
      shiftTruth(sim.opinion[u], -6); // 진짜 민심 하락
      sim.opinion[u].fuel = clamp(sim.opinion[u].fuel - 15); // 터지면서 불만 일부가 풀림
      sim.opinion[u].impact = 80; // 사건 영향 표시
    }
    if (route.kind !== 'far' && protestAllowed(sim, route.group)) { // 결재로 올림 (분기당 1건 · 같은 원인 8턴 쿨다운)
      const dongs = ctx.dongsOf(unit); // 시작 지역 동
      const dong = dongs.length ? dongs[Math.floor(random() * dongs.length)].name : where; // 동 이름
      const d = buildProtestDecision(sim, ctx, entry.id, unit, joined, route, dong, random); // 원인별 시위 안건
      sim.decisions.push(d); // 결재 안건
      out.push(`🔥 ${d.title}`); // 알림
    } else far.push(`${where}(${route.object})`); // 먼 곳 · 상한 초과 → 신문 3면
  }
  if (far.length) (sim.extraNews ??= []).push({ headline: `이번 분기 다른 지역 시위 ${far.length}건 — ${far.slice(0, 4).join(' · ')}${far.length > 4 ? ' 외' : ''}`, small: false, section: 3 }); // 먼 지역 시위 = 3면 한 꼭지 (결재 아님)
  return out; // 결재로 올린 시위만 알림
}

// ── ② 은폐 역풍 · ③ 부실 · 비리: 무작위 사건 만들기 ──
export function rollIncidents(sim: Sim, ctx: SimContext, random: () => number): string[] {
  const out: string[] = []; // 알림 문장
  const turn = sim.nation.turn; // 지금 턴

  // ② 사고 → 공개 / 은폐 결정 (턴마다 15%)
  if (random() < 0.15) {
    const candidates = sim.progress.projects.map((p) => p.unit); // 공사 중인 곳이 우선
    const home = sim.progress.player.homeUnits; // 내 지역
    const near = [...new Set([...home, ...home.flatMap((u) => ctx.unitNeighbors(u))])]; // 내 지역 + 이웃 (전국 무작위면 연수구에 '군위군 사고'가 떴음, 평가 round 1)
    const mine = candidates.filter((u) => near.includes(u)); // 근처 공사 현장
    const unit = mine.length && random() < 0.7 ? pick(mine, random) : pick(near, random); // 장소
    const where = ctx.unitName(unit); // 지역 이름
    const entry = record(sim.chronicle, { turn, kind: 'event', unit, causes: [], text: `${where} 공사장에서 안전사고가 났다.` }); // 연대기
    sim.decisions.push({
      id: entry.id, kind: 'accident', unit, origin: entry.id, // 결재 안건 (ID = 사건 기록 ID)
      title: `${where} 공사장 안전사고`,
      desc: '부상자가 나왔다. 아직 언론은 모른다. 지금 밝힐지, 조용히 수습할지 정해야 한다.',
      options: [
        { id: 'open', label: '공개하고 조사', hint: '당장 비판을 받는다' }, // 공개
        { id: 'hide', label: '조용히 수습', hint: '당장은 아무 일 없다' }, // 은폐
      ],
      tips: [
        { who: `${aide(sim, '정책통')} · 정책통`, text: '숨긴 건 언젠가 나옵니다. 그때는 훨씬 커져요.' }, // 엇갈리는 조언 1
        { who: `${aide(sim, '조직통')} · 조직통`, text: '지금 터뜨리면 공사 자체가 멈춥니다.' }, // 엇갈리는 조언 2
      ],
    });
    out.push(`⚠ ${where} 공사장 안전사고 (결재 안건)`); // 알림
  }

  // ③ 공기 단축 제안 (사업이 있을 때 턴마다 20%)
  const seen = (sim.shortcutSeen ??= {}); // 사업 → 제안 받은 턴 (평가 round 3: 같은 사업 연속 제안 막기)
  const lastAny = Math.max(-99, ...Object.values(seen)); // 마지막 제안 턴
  const longOnes = sim.progress.projects.filter((p) => p.turnsLeft >= 3 && seen[p.id] === undefined); // 남은 기간이 길고 아직 제안 안 받은 사업 (사업마다 한 번)
  if (longOnes.length && turn - lastAny >= 4 && random() < 0.2) { // 아무 사업이든 4턴(1년)에 한 번까지
    const p = pick(longOnes, random); // 사업 하나 고르기
    seen[p.id] = turn; // 제안 기록
    const cut = Math.max(1, Math.floor(p.turnsLeft / 2)); // 앞당길 분기 수
    const entry = record(sim.chronicle, { turn, kind: 'event', unit: p.unit, causes: [], text: `「${p.name}」 시공사가 공기 단축을 제안했다.` }); // 연대기
    sim.decisions.push({
      id: entry.id, kind: 'shortcut', unit: p.unit, origin: entry.id, // 결재 안건 (ID = 사건 기록 ID)
      title: `「${p.name}」 공기 단축 제안`,
      desc: `완공까지 ${p.turnsLeft}분기 남은 「${p.name}」${withJosa(p.name, '을').slice(p.name.length)} 시공사가 ${cut}분기 앞당기겠다고 제안했다. 야간 · 주말 공사를 늘리는 조건이라 인근 주민은 소음을, 감리단은 품질을 걱정한다.`, // 사실만 (규칙 문장은 선택지 설명으로, 평가 round 3)
      options: [
        { id: 'rush', label: '공기 단축', hint: '임기 안에 완공하면 내 공적 — 대신 부실 위험' }, // 단축 (숨은 부실 씨앗)
        { id: 'normal', label: '원래대로', hint: '예정대로 — 공을 후임과 나눌 수 있음' }, // 정상
      ],
      tips: [
        { who: `${aide(sim, '조직통')} · 조직통`, text: '임기 안에 테이프 커팅하셔야죠.' }, // 엇갈리는 조언 1
        { who: `${aide(sim, '정책통')} · 정책통`, text: '서두르면 꼭 어디선가 탈이 납니다.' }, // 엇갈리는 조언 2
      ],
      data: { project: p.id }, // 대상 사업
    });
    out.push(`📋 「${p.name}」 공기 단축 제안 (결재 안건)`); // 알림
  }
  return out; // 알림 반환
}

// 결재 안건 처리 (플레이어가 선택지를 고름). 반환: 알림 문장
export function resolveEventDecision(sim: Sim, ctx: SimContext, d: Decision, optionId: string, random: () => number): string[] {
  const turn = sim.nation.turn; // 지금 턴
  const opt = d.options.find((o) => o.id === optionId)!; // 고른 선택지
  const entry = record(sim.chronicle, { turn, kind: 'decision', unit: d.unit, causes: [d.origin], text: `${d.title} → 「${opt.label}」` }); // 결정 기록 (원인 = 안건)

  if (d.kind === 'protest') { // 원인별 시위 (P-31): 고른 선택지의 효과를 시위 지역에 (내 지역은 그대로, 그 밖은 절반)
    const units = (d.data?.units ?? '').split(',').filter(Boolean); // 시위에 나선 지역
    const home = sim.progress.player.homeUnits; // 내 지역
    const fx = opt.fx ?? {}; // 효과
    const p = sim.progress.player; // 내 캐릭터
    units.forEach((u) => { const k = home.includes(u) ? 1 : 0.5; if (fx.support) shiftTruth(sim.opinion[u], fx.support * k, fx.support < 0 ? entry.id : undefined); if (fx.fuel) sim.opinion[u].fuel = clamp(sim.opinion[u].fuel + fx.fuel * k); }); // 지지 · 불만
    if (fx.funds) p.funds = Math.max(0, p.funds + fx.funds); // 자금
    if (fx.org) p.organization = clamp(p.organization + fx.org); // 조직력
    if (fx.press) sim.nation.stats.support = clamp(sim.nation.stats.support + fx.press * 0.3); // 언론
    if (opt.belief) p.belief = clamp(p.belief + opt.belief); // 기조 대응 신념
    return [`「${opt.label}」 결정`]; // 알림
  }

  if (d.kind === 'accident' && d.unit) {
    if (optionId === 'open') {
      shiftTruth(sim.opinion[d.unit], -4, entry.id); // 공개: 지역 민심 조금 하락
      sim.nation.stats.support = clamp(sim.nation.stats.support - 1); // 정부 지지율 조금 하락
      return ['사고를 공개하고 조사를 지시했다. 비판 여론이 일었다.']; // 알림
    }
    sim.seeds.push({ id: `S-${entry.id}-cover`, kind: 'coverup', due: turn + 2 + Math.floor(random() * 5), unit: d.unit, origin: entry.id, power: 14, text: `${ctx.unitName(d.unit)} 공사장 사고 은폐가 드러났다.` }); // 은폐: 숨은 씨앗 (2~6턴 뒤)
    return ['조용히 수습했다. 아직은 아무도 모른다.']; // 알림
  }

  if (d.kind === 'shortcut') {
    const p = sim.progress.projects.find((x) => x.id === d.data?.project); // 대상 사업
    if (optionId === 'rush' && p) {
      p.turnsLeft = Math.max(1, Math.round(p.turnsLeft * 0.6)); // 남은 기간 40% 단축
      sim.seeds.push({ id: `S-${entry.id}-shoddy`, kind: 'shoddy', due: turn + 4 + Math.floor(random() * 6), unit: p.unit, origin: entry.id, power: 12, text: `「${p.name}」에서 부실 시공 사고가 났다.` }); // 부실 씨앗 (4~9턴 뒤)
      if (random() < 0.4) sim.seeds.push({ id: `S-${entry.id}-graft`, kind: 'corruption', due: turn + 3 + Math.floor(random() * 6), unit: p.unit, origin: entry.id, power: 10, text: `「${p.name}」 공기 단축 과정의 업체 특혜 의혹이 보도됐다.` }); // 40%: 비리 씨앗도
      return [`「${p.name}」 공기를 단축했다. 완공이 빨라진다.`]; // 알림
    }
    return ['예정대로 진행한다.']; // 알림
  }
  return []; // 다른 종류는 각 규칙 파일에서 처리
}

// ── 씨앗 터뜨리기 (지연된 청구서) ──
export function triggerSeeds(sim: Sim, ctx: SimContext): string[] {
  const turn = sim.nation.turn; // 지금 턴
  const out: string[] = []; // 알림
  const due = sim.seeds.filter((s) => s.due <= turn); // 때가 된 씨앗
  sim.seeds = sim.seeds.filter((s) => s.due > turn); // 남은 씨앗
  for (const s of due) {
    record(sim.chronicle, { turn, kind: 'seed', unit: s.unit, causes: [s.origin], text: s.text, big: true }); // 연대기 (원인 = 씨앗을 심은 결정)
    if (s.unit) {
      shiftTruth(sim.opinion[s.unit], -s.power); // 지역 민심 크게 하락
      sim.opinion[s.unit].impact = 100; // 사건 영향 표시
      for (const nb of ctx.unitNeighbors(s.unit)) shiftTruth(sim.opinion[nb], -s.power / 3); // 이웃도 조금 하락
    }
    if (s.kind === 'coverup') sim.nation.stats.support = clamp(sim.nation.stats.support - 6); // 은폐 발각: 피해가 몇 배 (정부 지지율 큰 하락)
    if (s.kind === 'corruption') {
      sim.progress.player.organization = Math.max(0, sim.progress.player.organization - 8); // 비리: 내 조직력 하락
      sim.progress.player.homeUnits.forEach((u) => shiftTruth(sim.opinion[u], -6)); // 내 지역 민심 하락
    }
    out.push(`💥 ${s.text} (📜 연대기에서 되짚기)`); // 알림
  }
  return out; // 알림 반환
}

// ── 신문: 큰 기사 + 전조(작은 기사) ──
export function makeNews(sim: Sim, ctx: SimContext, messages: string[], random: () => number): void {
  const big = messages.map((m) => ({ headline: m.replace(/^[^가-힣「]+/, ''), small: false, section: sectionOf(m, sim, ctx) })); // 이번 턴 사건 = 큰 기사 (지면은 앞 기호를 떼기 전에 판정, G-58)
  const hints = Object.entries(sim.opinion)
    .filter(([, o]) => o.fuel > 32) // 불만이 꽤 쌓인 곳
    .sort(() => random() - 0.5) // 섞기
    .slice(0, 3) // 최대 3곳
    .map(([u]) => ({
      headline: (() => { const ds = ctx.dongsOf(u); const dn = ds.length ? ds[Math.floor(random() * ds.length)].name : ctx.unitName(u).split(' ').pop()!; const gu = ctx.unitName(u).split(' ').pop()!; return pick([`${gu} ${dn} 주민 농성 사흘째`, `${gu} ${dn} 상인회, 다음 주 집회 예고`, `${gu} ${dn} 온라인 서명 1천 명 넘어`, `${gu}청 앞 1인 시위 — ${dn} 주민`, `${gu} ${dn} 맘카페에 구청 성토 글 잇따라`], random); })(), // 작은 기사 문구 (구 · 동 이름, P-32)
      small: true, unit: u, // 하단 작은 기사 (전조)
    }));
  sim.news = [...big, ...(sim.extraNews ?? []), ...hints]; // 이번 턴 신문 (+ 먼 지역 시위 묶음 = 3면)
  sim.extraNews = []; // 비우기
}
