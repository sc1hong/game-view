// ─────────────────────────────────────────────
// scripts/bot-check.js
// 봇 검증 (G-63 ⑥): 무작위 · 첫 번째 · 기조 · 최선 4종 봇으로 여러 판을 돌려 목표 달성 · 당선률을 잰다
//   쓰는 법: npm run dev → 브라우저에서 게임 화면을 연 뒤 개발자 도구 콘솔에서
//            const { runBots } = await import('/scripts/bot-check.js'); await runBots({ games: 20 })
//   개발 모드에서만 view/main.ts가 window.__ctx(지도 정보)를 열어 둠 — core 규칙을 화면 없이 그대로 돌림
//   기준: 무작위 목표 달성 ≤ 최선의 60% · 최선 당선률 70 ~ 85% · 무작위 당선률 ≤ 40%
// ─────────────────────────────────────────────

// 봇 하나가 안건에서 고를 선택지 (policy = 봇 종류, br = 봇 전용 난수)
function choose(policy, d, br) {
  const opts = d.options; // 선택지들
  if (d.catalogId === 'C-02' && policy !== 'random') return 'b'; // 출마: 시의원 (기본 사다리)
  if (policy === 'random') return opts[Math.floor(br() * opts.length)].id; // 아무거나 (무대응 포함)
  if (policy === 'first') return opts[0].id; // 늘 첫 번째
  if (policy === 'stance') return (opts.find((o) => o.id === 'stance') ?? opts.find((o) => o.stance === 'fit') ?? opts[0]).id; // 기조 대응
  const score = (o) => { const f = o.fx ?? {}; return (f.support ?? 0) + 0.3 * (f.press ?? 0) + 0.2 * (f.org ?? 0) - 0.15 * (f.fuel ?? 0) + (f.funds ?? 0) / 1000 + (o.stance === 'fit' ? 0.8 : o.stance === 'clash' ? -0.8 : 0); }; // 보이는 숫자로 점수
  return [...opts].sort((a, b) => score(b) - score(a))[0].id; // 최선 (보이는 정보만)
}

// 한 판 (setup = 시작 설정, seed = 시드)
async function playOne(S, Y, ctx, policy, setup, seed) {
  const sim = S.createSim(ctx, setup, seed); // 새 판
  const rnd = () => S.nextRandom(sim); // 판의 난수
  let bs = (seed * 7919 + 13) % 2147483647; const br = () => (bs = (bs * 16807) % 2147483647) / 2147483647; // 봇 전용 난수
  let goals = 0; // 연말 목표 달성 수
  for (let t = 0; t < 20 && !sim.career?.ending; t++) {
    if (Y.needsPlan(sim)) { // 올해의 과제
      const ids = sim.hand.map((c) => c.agenda); // 후보
      const lim = Y.planLimits(Math.floor((sim.nation.turn - 1) / 4) + 1).pick; // 고를 수
      const pick = policy === 'random' ? ids.filter(() => br() < 0.5) : policy === 'first' ? ids : [...ids].sort((a, b) => (Y.relationOf(sim, a) === 'main' ? -1 : 0) - (Y.relationOf(sim, b) === 'main' ? -1 : 0)); // 고르기
      Y.decidePlan(sim, pick.slice(0, lim), null); // 정하기 (시설은 안 고름)
    }
    for (let k = 0; k < 6; k++) { const d = sim.decisions.find((x) => !x.locked); if (!d) break; S.resolveDecision(sim, ctx, d.id, choose(policy, d, br), rnd); } // 안건 모두 결정
    S.endTurn(sim, ctx, rnd); // 턴 끝
    if (sim.yearReport && sim.yearReport.year && sim.yearReport.goal?.met && sim.yearReport._counted !== true) { goals++; sim.yearReport._counted = true; } // 연말 목표 달성
  }
  const e = sim.career?.ending; // 엔딩
  return { kind: e?.kind ?? '진행 중', won: ['reelect', 'council', 'assembly'].includes(e?.kind), share: e?.vote?.share, line: e?.vote?.line, support: Math.round(S.mySupport(sim)), goals }; // 결과
}

// 여러 판 돌리기 (home = 지역 이름 일부, games = 봇마다 판 수)
export async function runBots({ games = 20, home = '연수구', stance, origin } = {}) {
  const S = await import('/core/sim.ts'); // 규칙
  const Y = await import('/core/yearplan.ts'); // 올해의 과제
  const T = await import('/core/stances.ts'); // 기조 · 출신
  const ctx = window.__ctx; // 지도 정보 (개발 모드)
  if (!ctx) throw new Error('window.__ctx 없음 — npm run dev 화면에서 실행');
  const unit = ctx.unitIds.find((u) => ctx.unitName(u).includes(home)); // 지역 코드
  const out = {}; // 봇별 결과
  for (const policy of ['random', 'first', 'stance', 'best']) {
    const rows = []; // 판 결과
    for (let i = 0; i < games; i++) {
      const st = stance ?? T.STANCES[i % T.STANCES.length].id; // 기조 (돌려 가며)
      const setup = { home: unit, origin: origin ?? T.ORIGINS[i % T.ORIGINS.length].id, stance: st, stance2: null, stars: 3, merit: 1 }; // 시작 설정
      rows.push(await playOne(S, Y, ctx, policy, setup, 1000 + i)); // 한 판
    }
    const n = rows.length; // 판 수
    out[policy] = { 당선률: Math.round((rows.filter((r) => r.won).length / n) * 100), 평균지지: Math.round(rows.reduce((s, r) => s + r.support, 0) / n), 평균득표: Math.round(rows.filter((r) => r.share != null).reduce((s, r) => s + r.share, 0) / Math.max(1, rows.filter((r) => r.share != null).length)), 목표달성: +(rows.reduce((s, r) => s + r.goals, 0) / n).toFixed(2), 엔딩: rows.reduce((m, r) => ((m[r.kind] = (m[r.kind] ?? 0) + 1), m), {}) }; // 요약
  }
  console.table(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, { ...v, 엔딩: JSON.stringify(v.엔딩) }]))); // 표
  return out; // 결과
}
