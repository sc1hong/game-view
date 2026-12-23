// ─────────────────────────────────────────────
// view/main.ts
// 프로그램 시작점: core(규칙) · engine(공간) · view(화면)를 서로 연결한다
// 세 부분이 서로 직접 알지 않고, 여기서만 연결되도록 했다
//
// 화면 배치 = 기본 레이아웃 4열 (V-34):
//   메뉴 띠(menu.ts) | 왼쪽: 캐릭터 + 결재 안건(leftpanel.ts) | 지도(map.ts) + 카드 손패(cardhand.ts) | 오른쪽: 진행 패널(progresspanel.ts)
//   위 띠(topbar.ts), 지도 위 선택 상자(selection.ts), 알림(toast.ts), 연대기 · 신문 창(modals.ts)
// 한 턴 흐름: 카드 내기 · 시설 입지 · 결재 → 다음 턴 ▶ → core/sim.ts endTurn
// ─────────────────────────────────────────────

// 화면 스타일
import './style.css';
import { siteScores, hiddenOf, type SiteScore, type SiteInput } from '../core/siting'; // 입지 분석 규칙 (G-66)
import { siteInputs, SITE_ATTRIBUTION } from '../engine/siting'; // 입지 분석 자료
import { renderSitePanel } from './siting'; // 입지 분석 창 (V-60)
import { record } from '../core/chronicle'; // 연대기 기록 (추천 vs 내 선택)
import { goalOf } from '../core/yearend'; // 연말 목표선 (G-63: 해마다 올라감)
import { reviewOf } from '../core/review'; // 검토 카드 문장 (G-60)
// core: 시뮬레이션 진행
import { createSim, endTurn, resolveDecision, siteFacility, surveyUnit, mySupport, recordTrack, nextRandom } from '../core/sim';
import { needsPlan, decidePlan, relationOf, stanceOfAgenda, PLAN_SCALE, bigGoal, planLimits, rerollPlanCards, planAgendas } from '../core/yearplan'; // 올해의 과제 (매년 1분기)
import { isOpen, stepUnlocks, type Feature } from '../core/unlocks'; // 단계적 공개 (V-55)
import { makeSave, applySave } from '../core/save';
import { openSavePanel, autoSave, loadAuto, playerId } from './savepanel';
import type { SimContext } from '../core/sim-types';
// core: 카드 · 기조 · 효과 표
import { TAG_EFFECTS } from '../core/policies';
import { findAgenda, findStance } from '../core/stances';
import { spreadFor } from '../core/issues';
import { FACILITIES, findFacility, harmUnits } from '../core/facilities';
// engine: 한국 지도 데이터 (시도 · 시군구 · 계층 · 태그) · 주변국 · 읍면동
import { createWorld } from '../engine/world';
import { createContext } from '../engine/context';
import { loadDongs, type DongLayer } from '../engine/dongs';
// view: 각 화면 조각
import { createMapView, type Basemap, type Ramp, type MapMarker } from './map';
import { renderTopbar } from './topbar';
import { renderMenu, renderMapModes, MENU_ITEMS, MAP_MODES } from './menu';
import { renderCharacter, renderDecision, resetDecisionView, focusPendingDecision, openDecisionAt } from './leftpanel';
import { renderGlance } from './glance'; // 왼쪽 '내 지역 한눈에' (V-61)
import { chooseSetup } from './start';
import { renderProgressPanel, focusSection } from './progresspanel';
import { renderSelection, type SelectionInfo } from './selection';
import { openYearPlan, renderPlanBar } from './yearplan'; // 올해의 과제 창 · 지도 아래 띠
import { openChronicle, openArticle } from './modals';
import { openPaper } from './paper'; // 신문 4면 (G-58 · V-53)
import { buildPaper } from '../core/paper'; // 지면 나누기 규칙
import { readingOf } from '../core/forecast';
import { abilityDots, hitsOf } from '../core/predict'; // 측근 능력 점 · 적중 (V-47)
import { gateOf, dateLabel, yearOf, START_YEAR } from '../core/calendar'; // 턴 관문 · 날짜 (G-57)
import { openYearReport } from './yearend'; // 연말 결산 화면 (V-54)
import { pickBriefing } from '../core/briefing'; // 아침 브리핑 고르기 (G-56 ①)
import { runBriefing } from './briefing'; // 아침 브리핑 화면 (V-48)
import { traceOf } from '../core/traces'; // 지도 흔적 (G-56 ③)
import { stationsIn, busDensity, busStopsIn, linesIn, nearestLines, transitLinesGeo, transitStationsGeo, exportTransit, loadBusStops, TRANSIT_ATTRIBUTION } from '../engine/transit'; // 교통 (실제 노선 · 역 · 버스정류장)
import { metroCount, gainWord } from '../core/transit'; // 지하철역 효과 규칙
import { youthRatio, popDensity, popOf, dongPopOf, ratioStage, POP_ATTRIBUTION } from '../engine/pop'; // 인구 (행안부 주민등록)
import { openLinePick } from './linepick'; // 지하철 노선 고르기 창
import { openEnding } from './ending'; // 엔딩 화면 (G-59)
import type { EndingKind } from '../core/career';
import { newSeed } from '../core/rng'; // 측근 → 나무 읽기 방식 (경험 = 깊이 · 능력 = 정확도 · 충성 = 정직함)
import { renderRegion } from './regionpanel';
import { openForecastTree } from './tree';
import { minimapSvg } from './minimap';
import type { Decision } from '../core/sim-types';
import { showToast } from './toast';

// 화면 조각 상자 찾기 (없으면 오류)
const $ = (id: string) => document.getElementById(id)!;
// 알림 여러 개 띄우기
const toast = (...msgs: string[]) => msgs.forEach((m) => showToast($('toasts'), m));
// 진행 서랍 폭: 화면 크기에 따라 360px / 300px (style.css --right-w) → 실제 폭을 잼
const drawerWidth = () => document.getElementById('right')?.getBoundingClientRect().width || 300;
// 산업 지도 모드에서 색칠할 태그
const INDUSTRY_TAGS = ['반도체', '자동차', '조선', '석유화학', '철강', '항만'];

// 프로그램 시작
async function start() {
  const world = createWorld(); // 한국 시도 · 시군구 데이터 준비 (engine)
  const context = createContext(); // 주변국 · 북한 배경 데이터 준비 (engine)
  const mapEl = $('map'); // 지도 상자
  const mapView = createMapView(mapEl, { center: world.center, zoom: 5.5, transitAttribution: `${TRANSIT_ATTRIBUTION} · ${POP_ATTRIBUTION}` }); // 지도 화면 준비 (view, 교통 데이터 출처 포함)

  // engine → core 연결: core는 지도를 모르므로 이 함수들로만 공간 정보를 물어본다
  const ctx: SimContext = {
    countryName: world.countryName, // 나라 이름
    capital: world.capital, // 수도
    sidoIds: world.ids, // 시도 목록
    unitIds: world.unitIds, // 시군구 목록
    sidoOf: (u) => world.unit(u)?.sido ?? '', // 소속 시도
    unitName: (u) => world.unit(u)?.fullName ?? u, // 이름
    unitNeighbors: (u) => world.unitNeighbors(u), // 맞닿은 시군구
    tagsOf: (u) => world.unit(u)?.tags ?? [], // 지역 유형 태그
    stationsIn, // 시군구 안 실제 역 수
    subtypeOf: (u) => world.unit(u)?.subtype ?? null, // 농어촌 하위 유형
    dongsOf: (u) => world.hierarchy.dongsOf(u).map((id) => ({ id, name: world.hierarchy.dongName(id) })), // 읍면동 (이슈 지점)
    dongPop: (id) => dongPopOf(id)[0], // 읍면동 인구 (기사 {인원} 칸)
    localFacts: (u) => { const [t, y, o] = popOf(u); const who = sim.progress.player.homeUnits.includes(u) ? "우리 구" : (world.unit(u)?.name ?? "이 지역"); const r = youthRatio(u); const bus = busStopsIn(u); return [...(t ? [`${who} 인구 ${(t / 10000).toFixed(1)}만 명`, `${who} 청년 ${Math.round((y / t) * 100)}% · 고령 ${Math.round((o / t) * 100)}% (${ratioStage(r)})`] : []), ...(bus ? [`${who} 버스정류장 ${bus.toLocaleString()}곳`] : [])]; }, // 지역 현황 숫자 (검토 카드 근거, G-60)
    busDensity, // 버스정류장 밀도
    neighborsOf: (owned) => world.neighborsOf(owned), // 독립한 이웃 시도
  };
  if (import.meta.env.DEV) (window as unknown as { __ctx: SimContext }).__ctx = ctx; // 개발 모드에서만: 봇 검증용 (G-63 ⑥, 빌드에는 안 들어감)


  // ── 상태 ──
  // 시작 화면 (G-42): 지역 · 출신 · 기조 고르기 (그동안 지도는 뒤에서 미리 불러옴)
  const startUnits = world.units.features.map((f) => ({ id: f.properties.id, name: f.properties.name, sido: f.properties.sido, tags: f.properties.tags })); // 고를 수 있는 지역
  const choice = await chooseSetup(startUnits, '11110', loadAuto()); // 고를 때까지 기다림 (기본: 서울 종로구, 자동 저장이 있으면 이어하기)
  const sim = choice.load ? structuredClone(choice.load.sim) : createSim(ctx, choice.setup, choice.seed); // 시뮬레이션 전체 상태 (core): 불러오기 또는 새 판
  const random = () => nextRandom(sim); // 이 판의 시드 난수 (G-54: 같은 시드 + 같은 선택 = 같은 판)
  const save = () => makeSave(sim, playerId(), world.unit(sim.progress.player.homeUnits[0])?.fullName ?? ''); // 지금 판을 세이브로
  let basemap: Basemap = 'plain'; // 배경 지도
  let mapMode = 'base'; // 지도 모드
  let selectedUnit: string | null = null; // 선택한 시군구
  let selectedDong: string | null = null; // 선택한 읍면동 (크게 확대했을 때)
  let picking: string | null = null; // 위치를 고르는 중인 시설 ID
  let pickAt: [number, number] | null = null; // 시설 고르는 중 지도에서 누른 자리 (경도, 위도)
  let busLoaded = false; // 버스정류장 점을 불러왔나
  let layersApplied = false; // 교통 층 상태를 지도에 적용했나
  const layers: Record<'rail' | 'metro' | 'bus', boolean> = (() => { try { return { rail: true, metro: true, bus: true, ...JSON.parse(localStorage.getItem('gv.layers') ?? '{}') }; } catch { return { rail: true, metro: true, bus: true }; } })(); // 교통 층 켜짐 (기억)
  const applyLayers = () => (['rail', 'metro', 'bus'] as const).forEach((g) => mapView.setTransitLayer(g, layers[g])); // 지도에 적용
  const freshMenu = new Set<string>(); // 새로 열린 메뉴 ('새' 점, 누르면 지움)
  let traces: { unit: string; icon: string; label: string; kind: string; until: number; delay: number }[] = []; // 방금 고른 대응의 지도 흔적 (몇 초 뒤 사라짐, delay = 늦게 나타나는 시간)
  const dist = (a?: [number, number], b?: [number, number]) => (a && b ? Math.hypot((a[0] - b[0]) * 0.8, a[1] - b[1]) * 111 : 99); // 두 위치 거리 (km, 근사)
  let mapReady = false; // 지도 준비 완료 여부
  let zoom = 5.5; // 지금 확대 단계
  let dongLayer: DongLayer | null = null; // 읍면동 데이터 (확대하면 불러옴)
  let drawerOpen = loadDrawer(); // 진행 서랍이 열려 있는지 (V-42: 기본 닫힘, 브라우저에 기억)
  let regionOpen = false; // 지역 현황 서랍이 열려 있는지 (V-46)

  // ── 진행 서랍 (V-42) ──
  // 저장된 서랍 상태 읽기 (실패하면 닫힘)
  function loadDrawer(): boolean {
    try { return localStorage.getItem('gv.drawerOpen') === '1'; } catch { return false; } // 저장소를 못 쓰는 환경이면 닫힘
  }
  // 서랍 열기 / 닫기: 서랍은 지도 위에 겹쳐 뜨고, 지도는 줄어든 빈 곳 가운데로 내 영역을 다시 맞춤 (sjlee 확정)
  function setDrawer(open: boolean) {
    drawerOpen = open; // 상태 바꾸기
    try { localStorage.setItem('gv.drawerOpen', open ? '1' : '0'); } catch { /* 저장 실패해도 동작 */ }
    $('right').classList.toggle('open', open); // 서랍 밀려 나오기 / 들어가기 (style.css 애니메이션)
    $('app').classList.toggle('drawer-open', open); // 카드 손패 · 모드 버튼 · 알림이 비켜 가도록 표시
    if (mapReady) mapView.setRightInset(open ? drawerWidth() : 0, unitPos.get(sim.progress.player.homeUnits[0]) ?? null); // 지도 다시 맞춤 (실제 서랍 폭)
    drawMenu(); // 메뉴의 "진" 켜짐 표시 갱신
  }
  // 지역 현황 서랍 열기 / 닫기 (V-46: 오른쪽 진행 서랍과 동시에 열 수 있음)
  function setRegion(open: boolean) {
    regionOpen = open; // 상태
    refresh(); // 다시 그리기 (왼쪽 자리 대신하기)
    const home = unitPos.get(sim.progress.player.homeUnits[0]); // 내 지역 위치
    if (mapReady && home) mapView.flyTo(home, Math.max(zoom, 9)); // 여닫을 때 내 지역을 가운데로 다시 맞춤
  }

  // 메뉴 띠 그리기 (배지: 진행 = 목표 + 사업 + 안건, 민원 = 민원 수)
  function drawMenu() {
    const p = sim.progress; // 진행 데이터
    const gate: Record<string, Feature> = { region: 'region', faction: 'faction', chronicle: 'chronicle', complaints: 'complaints' }; // 단계적 공개로 열리는 메뉴
    renderMenu($('menu'), MENU_ITEMS.filter((m) => !gate[m.id] || isOpen(sim, gate[m.id])), [...(drawerOpen ? ['progress'] : []), ...(regionOpen ? ['region'] : [])], onMenu, {
      progress: p.goals.length + p.projects.length + p.agendas.length, // 진행 배지
      complaints: p.complaints.length, // 민원 배지 (주홍)
      news: sim.decisions.filter((d) => !d.locked).length, // 신문 배지 = 결정 필요 기사 수 (G-58)
    }, [...freshMenu]); // 새로 열린 메뉴 = '새' 점 + 반짝
  }
  // 민원 알림: 오른쪽 아래 구석에 약 5초, 누르면 서랍의 민원 칸으로 (서랍이 열려 있으면 안 띄움)
  function noticeComplaints(text: string) {
    if (drawerOpen) return; // 서랍이 열려 있으면 이미 보이므로 생략
    showToast($('notice'), text, 5000, openComplaints); // 누를 수 있는 알림
  }
  // 서랍을 열고 민원 칸으로 이동
  function openComplaints() {
    focusSection('complaints'); // 민원 칸 펼치고 스크롤 예약
    setDrawer(true); // 서랍 열기
    refresh(); // 다시 그리기 (스크롤 실행)
  }

  // 시군구 코드 → 이름표 위치 (지도 이동 · 표시용)
  const unitPos = new Map(world.unitLabels.map((l) => [l.id, l.lngLat]));
  // 시군구 코드 → 짧은 이름 (예: 종로구)
  const unitName = (code: string) => world.unit(code)?.name ?? code;

  // 지도 모드별 시군구 값 계산 (null = 기본 모드, 색칠 안 함)
  function modeValues(): { values: Record<string, number | null> | null; ramp: Ramp } {
    const all = (f: (u: string) => number | null) => Object.fromEntries(world.unitIds.map((u) => [u, f(u)])); // 모든 시군구에 함수 적용
    if (mapMode === 'poll') return { values: all((u) => sim.opinion[u].poll), ramp: 'opinion' }; // 보이는 여론
    if (mapMode === 'true') return { values: all((u) => (sim.opinion[u].surveyed ? sim.opinion[u].truth : null)), ramp: 'opinion' }; // 진짜 민심 (조사한 곳만)
    if (mapMode === 'events') return { values: all((u) => sim.opinion[u].impact), ramp: 'heat' }; // 사건 영향
    if (mapMode === 'industry') return { values: all((u) => (world.unit(u)!.tags.some((t) => INDUSTRY_TAGS.includes(t)) ? 1 : 0)), ramp: 'category' }; // 산업도시
    if (mapMode === 'transit') return { values: all((u) => busDensity(u)), ramp: 'transit' }; // 교통: 버스정류장 밀도 (곳/km², 데이터 없는 곳은 옅게)
    if (mapMode === 'pop') return { values: all((u) => youthRatio(u)), ramp: 'youth' }; // 인구 구조: 청년 ÷ 고령 5단계 (중립 먹 단색)
    if (mapMode === 'density') return { values: all((u) => popDensity(u)), ramp: 'density' }; // 인구 밀도
    return { values: null, ramp: 'opinion' }; // 기본
  }

  // 지도 위 표시: 사업 위치(쪽빛 원) + 시위 현수막(최근 사건이 큰 곳)
  let mapOnly = false; // 지도만 보기 (V-59)
  // 지도만 보기 켜고 끄기 (패널을 접고 '내 성과' 층을 보임)
  function setMapOnly(on: boolean) {
    mapOnly = on; // 상태
    document.body.classList.toggle('map-only', on); // 패널 숨김 (style.css)
    $('maponly').classList.toggle('on', on); // 버튼
    $('maponly').innerHTML = on ? '패널 보기 <kbd>M</kbd>' : '지도만 <kbd>M</kbd>'; // 글
    if (mapReady) mapView.setMarkers(markers()); // 내 성과 층
  }
  // 내 성과 층: 내 결정 · 시설 입지가 있었던 시군구마다 금 고리 + 횟수 (금 = 내 것 표식)
  function mineMarkers(): MapMarker[] {
    const count = new Map<string, string[]>(); // 시군구 → 결정 글들
    sim.chronicle.filter((e) => (e.kind === 'decision' || e.kind === 'facility') && e.unit && unitPos.has(e.unit)).forEach((e) => { const a = count.get(e.unit!) ?? []; a.push(e.text); count.set(e.unit!, a); }); // 모으기
    return [...count].map(([u, texts]) => ({ kind: 'mine' as const, lngLat: unitPos.get(u)!, text: String(texts.length), title: `${world.unit(u)?.name ?? ''} — 내 결정 ${texts.length}번\n${texts.slice(-4).join('\n')}`, onClick: () => locate(u) })); // 금 고리 + 횟수
  }

  // ── 입지 분석 (G-66 · V-60): 시설 위치를 고를 때 읍면동마다 점수 → 추천 ①②③ · 내 후보 비교 ──
  let site: { fac: string; scores: SiteScore[]; inputs: Map<string, SiteInput> } | null = null; // 지금 분석 (없으면 꺼짐)
  let siteMine: string | null = null; // 내가 고른 후보 동
  // 분석 켜기 (facId = 지을 시설): 내 지역 읍면동이 후보
  function openSite(facId: string) {
    const f = findFacility(facId); if (!f) return; // 시설
    if (!dongLayer) { loadDongs().then((layer) => { dongLayer = layer; if (mapReady) mapView.setDongs(layer.dongs); if (picking === facId) { openSite(facId); refresh(); } }); return; } // 읍면동 자료가 아직이면 불러온 뒤 열기
    const dongs = sim.progress.player.homeUnits.flatMap((u) => world.hierarchy.dongsOf(u).map((id) => ({ id, name: world.hierarchy.dongName(id), unit: u, at: dongLayer!.labelOf(id) as [number, number] }))).filter((d) => d.at); // 후보 동
    const stations = transitStationsGeo(sim.transit).features.map((s) => s.geometry.coordinates as [number, number]); // 역 위치
    const inputs = siteInputs(dongs, stations); // 보이는 자료
    site = { fac: facId, scores: siteScores(f, inputs), inputs: new Map(inputs.map((s) => [s.id, s])) }; // 점수
    siteMine = null; // 내 후보 초기화
    const home = sim.progress.player.homeUnits[0]; if (unitPos.has(home)) mapView.flyTo(unitPos.get(home)!, 11); // 내 지역으로 확대 (동이 보이게)
  }
  // 분석 끄기
  function closeSite() { site = null; siteMine = null; }
  // 분석 창 · 지도 칠하기 그리기 (refresh에서)
  function drawSite() {
    if (site && !picking) closeSite(); // 고르기가 끝났으면 끔
    if (!mapReady) return; // 지도 준비 전
    mapView.setDongScores(site ? Object.fromEntries(site.scores.map((s) => [s.id, s.score])) : null, site ? site.scores.slice(0, 3).map((s) => s.id) : []); // 점수 칠 + 추천 테두리
    const f = site ? findFacility(site.fac)! : null; // 시설
    const named = (s: SiteScore) => ({ ...s, name: site!.inputs.get(s.id)!.name }); // 이름 붙이기
    const mineIdx = site && siteMine ? site.scores.findIndex((s) => s.id === siteMine) : -1; // 내 후보 순위
    renderSitePanel($('sitepanel'), site && f ? { facility: { icon: f.icon, name: f.name, turns: f.turns, benefit: f.benefit, harm: f.harm ? '이웃 시군구까지' : '그 시군구', nimby: f.nimby }, top: site.scores.slice(0, 3).map(named), mine: mineIdx >= 0 ? { ...named(site.scores[mineIdx]), rank: mineIdx + 1 } : null, total: site.scores.length, source: SITE_ATTRIBUTION } : null,
      (id) => { const s = site!.inputs.get(id)!; siteMine = id; selectedUnit = s.unit; selectedDong = id; pickAt = s.at; mapView.flyTo(s.at, 12); refresh(); }, // 후보 누르기 → 내 후보
      () => { const s = site!.inputs.get(siteMine!)!; selectedUnit = s.unit; selectedDong = s.id; pickAt = s.at; place_(s.unit); }, // 이 자리로 정하기
      () => { picking = null; pickAt = null; closeSite(); refresh(); }); // 그만두기
  }
  // 입지 안건에 분석 결과 남기기 (추천 ① vs 내 선택 · 효과 배율 = 적합도 × (1 + 숨은 보정))
  function annotateSite(d: Decision) {
    if (!site || !siteMine) return; // 분석 없이 고름
    const best = site.scores[0], mine = site.scores.find((s) => s.id === siteMine)!; // 추천 ① · 내 선택
    const inp = site.inputs.get(siteMine)!; // 내 선택 자료
    const mult = (0.6 + mine.score / 100 * 0.8) * (1 + hiddenOf(sim, siteMine, inp.unit)); // 효과 배율 (0.6 ~ 1.4 × 숨은 보정)
    d.data = { ...(d.data ?? {}), siteMult: mult.toFixed(2), dong: siteMine }; // 안건에 기록
    d.desc = `📍 ${inp.name} · 입지 점수 ${mine.score}점 (${site.scores.indexOf(mine) + 1}위 / ${site.scores.length}곳) · ` + d.desc; // 설명에 점수
    record(sim.chronicle, { turn: sim.nation.turn, kind: 'event', unit: inp.unit, causes: [d.origin], text: `입지 분석: 추천 ① ${site.inputs.get(best.id)!.name}(${best.score}점) vs 내 선택 ${inp.name}(${mine.score}점)` }); // 연대기 (연말 · 엔딩 비교 재료)
  }

  function markers(): MapMarker[] {
    const list: MapMarker[] = sim.progress.projects
      .filter((p) => unitPos.has(p.unit)) // 위치를 아는 사업만
      .map((p) => { const f = p.facility ? findFacility(p.facility) : null; return f ? { kind: 'fac-build' as const, lngLat: p.at ?? unitPos.get(p.unit)!, text: f.icon, sub: `${p.turnsLeft}턴`, title: `${p.name} · 공사 중 · ${p.turnsLeft}턴 남음` } : { kind: 'project' as const, lngLat: unitPos.get(p.unit)!, text: p.name.slice(0, 1), title: `${p.name} · ${p.turnsLeft}턴 남음` }; }); // 시설 = 아이콘 + 남은 턴 (놓은 자리) · 그 밖 사업 = 이름 첫 글자
    (sim.built ?? []).forEach((b) => { const f = findFacility(b.facility); if (f && (b.at || unitPos.has(b.unit))) list.push({ kind: 'fac-done', lngLat: b.at ?? unitPos.get(b.unit)!, text: f.icon, title: `${f.name} (${world.unit(b.unit)?.name ?? ''}) · 완공` }); }); // 완공 시설 = 계속 남는 아이콘
    sim.decisions.filter((d) => d.kind === 'siting' && !d.locked && d.data?.facility).forEach((d) => { const f = findFacility(d.data!.facility)!; const at = d.data!.at ? (d.data!.at.split(',').map(Number) as [number, number]) : unitPos.get(d.unit!); if (at) list.push({ kind: 'fac-pin', lngLat: at, text: f.icon, title: `${f.name} 후보지 — 왼쪽 결재에서 입지 방식을 고르세요` }); }); // 입지 결재 대기 = 점선 핀
    traces.filter((t) => t.until > Date.now() && unitPos.has(t.unit)).forEach((t) => list.push({ kind: t.kind === 'spread' ? 'trace-ripple' : 'trace', lngLat: unitPos.get(t.unit)!, text: t.icon, title: `지도 흔적: ${t.label}`, delay: t.delay })); // 방금 고른 대응의 흔적 (잠깐)
    if (picking && pickAt && selectedUnit) list.push({ kind: 'fac-pin', lngLat: pickAt, text: findFacility(picking)!.icon, title: '여기에 설치하려면 선택 상자의 "여기에 설치"' }); // 고르는 중 = 누른 자리에 점선 핀
    const nearSet = new Set([...sim.progress.player.homeUnits, ...sim.progress.player.homeUnits.flatMap((u) => ctx.unitNeighbors(u))]); // 내 지역 + 이웃
    const hot = world.unitIds.filter((u) => sim.opinion[u].impact >= 60 && nearSet.has(u)).sort((a, b) => sim.opinion[b].impact - sim.opinion[a].impact).slice(0, 3); // 현수막은 내 지역 · 이웃 중 영향 큰 3곳만 (겹침 방지, 평가 round 3 — 먼 곳은 신문 3면)
    hot.forEach((u) => list.push({ kind: 'banner', lngLat: unitPos.get(u)!, text: '반대!', title: `${world.unit(u)!.fullName}: 최근 사건` })); // 현수막
    sim.decisions.filter((d) => !d.locked && d.unit && unitPos.has(d.unit)).forEach((d) => list.push({ kind: 'event', lngLat: (d.data?.dong && dongLayer?.labelOf(d.data.dong)) || unitPos.get(d.unit!)!, text: '!', title: `${d.title} (눌러서 기사 보기)`, onClick: () => showArticle(d) })); // 사건 '!' (V-44)
    if (mapOnly) list.push(...mineMarkers()); // 지도만 보기 = 내 성과 층
    return list; // 표시 목록
  }

  // 님비 피해 범위: 위치를 고르는 중이거나, 입지 안건이 떠 있을 때
  function harmPreview(): string[] {
    const d = sim.decisions[0]; // 지금 안건
    if (d?.kind === 'siting' && d.unit) return harmUnits(findFacility(d.data!.facility)!, d.unit, ctx); // 입지 안건의 피해 범위
    if (picking && selectedUnit) return harmUnits(findFacility(picking)!, selectedUnit, ctx); // 고르는 중인 위치의 피해 범위
    return []; // 없음
  }

  // 기사 크게 보기 (V-44): 결재 안건과 같은 안건을 신문 전면으로
  function showArticle(d: Decision) {
    const near = sim.news.filter((n) => n.small); // 단신 = 전조
    openArticle({ decision: d, place: world.unit(d.unit!)?.fullName ?? '', dateText: dateLabel(sim.nation.turn), spread: spreadFor(sim.progress.player.homeUnits.includes(d.unit ?? '')), briefs: near, mapSvg: articleMap(d.unit!), review: (o) => reviewOf(sim, ctx, d, o) }, (opt) => onChoose(d.id, opt), locate); // 결재하면 같은 처리 (검토 카드 G-60)
  }

  // 기사용 작은 지도: 사건 시군구(먹칠) + 맞닿은 시군구(옅게), 실제 경계로
  function articleMap(unit: string): string {
    const f = world.units.features.find((x) => x.properties.id === unit); // 사건 시군구 도형
    if (!f) return ''; // 모르는 지역
    const nb = new Set(world.unitNeighbors(unit)); // 이웃 코드
    return minimapSvg(f, world.units.features.filter((x) => nb.has(x.properties.id))); // SVG
  }

  // 선택지 미리보기 (V-43): 지지가 오르는 대응이면 사건 지역 ▲, 내리면 ▼ / 시설 입지는 피해 범위 ▼
  function preview(d: Decision | null, optionId: string | null) {
    if (!mapReady) return; // 지도 준비 전
    if (!d || !optionId || !d.unit) { mapView.setPreview([], []); return; } // 끄기
    const o = d.options.find((x) => x.id === optionId); // 고른 선택지
    if (d.kind === 'siting') { mapView.setPreview([], optionId === 'give' ? [] : harmUnits(findFacility(d.data!.facility)!, d.unit, ctx)); return; } // 시설: 피해 범위
    const v = o?.fx?.support ?? 0; // 지지 예상값
    const where = [d.unit, ...sim.progress.player.homeUnits.filter((u) => u !== d.unit)]; // 사건 지역 + 내 지역
    mapView.setPreview(v > 0 ? where : [], v < 0 ? where : []); // ▲ / ▼
  }


  // 위치 경로 (지도 왼쪽 위): 대한민국 › 시도 › 시군구
  function drawCrumb() {
    const u = world.unit(selectedUnit ?? sim.progress.player.homeUnits[0]); // 선택한 곳 (없으면 내 지역)
    $('crumb').innerHTML = u ? `대한민국<span class="sep">›</span>${u.sido}<span class="sep">›</span><b>${u.name}</b>` : '대한민국'; // 경로
  }

  // 의제 카드의 내 지역 예상 지지 변화 (core/sim.ts applyRegionalPolicy와 같은 계산 × 분기 배율)
  function agendaSupport(agendaId: string): number {
    const a = findAgenda(agendaId); // 의제
    const table = a ? TAG_EFFECTS[a.profile] ?? {} : {}; // 지역 효과 표
    const home = sim.progress.player.homeUnits[0]; // 내 지역
    const vals = (world.unit(home)?.tags ?? []).map((t) => table[t] ?? 0).filter((v) => v !== 0); // 내 지역 태그 효과
    const base = vals.length ? vals.reduce((x, y) => x + y, 0) / Math.sqrt(vals.length) : table.GENERAL ?? 0; // 합치기
    return Math.round(base * PLAN_SCALE * 10) / 10; // 한 분기 효과 (소수 첫째 자리)
  }

  // 선택한 시군구 정보를 상자용으로 정리
  function selectionInfo(): SelectionInfo | null {
    if (!selectedUnit) return null; // 선택 없음
    const u = world.unit(selectedUnit); // 시군구 속성
    if (!u) return null; // 모르는 코드
    const o = sim.opinion[u.id]; // 민심
    return {
      id: u.id, fullName: u.fullName, // 코드 · 이름
      dongName: selectedDong ? world.hierarchy.dongName(selectedDong) : null, // 읍면동 이름
      owned: sim.nation.owned.includes(u.sido), // 우리 영토인지
      home: sim.progress.player.homeUnits.includes(u.id), // 내 영역인지
      tags: u.tags, // 지역 유형
      poll: o.poll, truth: o.surveyed ? o.truth : null, // 보이는 여론 · 진짜 민심
      dongCount: world.hierarchy.dongsOf(u.id).length, // 읍면동 개수
      picking: picking ? findFacility(picking)!.name : null, // 고르는 중인 시설
      pop: { total: popOf(u.id)[0], ratio: youthRatio(u.id), stage: ratioStage(youthRatio(u.id)) }, // 인구 (행안부)
      transit: { metro: metroCount(sim, ctx, u.id), rail: stationsIn(u.id).rail, lines: linesIn(u.id, sim.transit), bus: busStopsIn(u.id), density: busDensity(u.id) }, // 교통 (역 · 노선 · 버스정류장)
    };
  }

  // 노선도 그리기: 기본 노선도 + 내 판의 변경분 (바뀐 경우만 다시 그림)
  let transitSig = ''; // 지난번에 그린 상태
  function drawTransit() {
    const t = sim.transit; // 변경분
    const sig = t ? `${t.stations.map((s) => s.id + s.status).join()}|${t.links.map((l) => l.to + l.status).join()}` : '-'; // 상태 요약
    if (sig === transitSig) return; // 그대로
    transitSig = sig; // 기억
    mapView.setTransit(transitLinesGeo(t), transitStationsGeo(t)); // 그리기
  }
  // 노선도 내보내기 (GeoJSON: QGIS 등에서 열고 SHP로 저장 가능)
  function downloadTransit() {
    const blob = new Blob([JSON.stringify(exportTransit(sim.transit))], { type: 'application/geo+json' }); // 파일 내용
    const a = document.createElement('a'); // 내려받기 링크
    a.href = URL.createObjectURL(blob); a.download = `노선도-시드${sim.seed}-${sim.nation.turn}턴.geojson`; a.click(); // 내려받기
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); // 정리
  }

  // 화면 전체를 현재 상태에 맞게 다시 그리는 함수
  const kpiHist: Record<number, number[]> = {}; // 분기별 처음 지표 값 (지역 핵심 '지난 분기 대비', V-61)
  function refresh() {
    const player = sim.progress.player; // 내 캐릭터
    // 지도 (준비가 끝난 뒤에만)
    if (mapReady) {
      mapView.setTerritory(world.territoryShape(sim.nation.owned), '#F7F5F0'); // 우리 영토 = 종이색 땅 (C안 --map-land)
      mapView.setCandidates(world.neighborsOf(sim.nation.owned)); // 독립한 시도 강조
      mapView.setHome(player.homeUnits); // 내 영역
      mapView.setSelection(selectedUnit, selectedUnit ? world.unit(selectedUnit)?.sido ?? null : null); // 선택 강조
      const mv = modeValues(); // 지도 모드 값
      mapView.setUnitValues(mv.values, mv.ramp); // 지도 모드 색칠
      mapView.setHarm(harmPreview()); // 님비 피해 범위
      mapView.setMarkers(markers()); // 사업 · 현수막
      mapView.setPicking(!!picking); // 위치 고르기 커서
      drawTransit(); // 노선도 (바뀐 경우만)
      if (!layersApplied) { applyLayers(); layersApplied = true; } // 기억한 교통 층 상태 (처음 한 번)
      // 읍면동 이름표: 크게 확대했을 때, 선택한 시군구(없으면 내 영역) 안만
      const dongUnits = selectedUnit ? [selectedUnit] : player.homeUnits; // 이름표를 붙일 시군구
      mapView.setDongLabels(dongLayer && zoom >= 9.5 ? dongUnits.flatMap((u) => world.hierarchy.dongsOf(u)).map((id) => ({ id, text: world.hierarchy.dongName(id), lngLat: dongLayer!.labelOf(id)! })).filter((l) => l.lngLat) : []); // 읍면동 이름표
    }
    // 위 띠
    const place = `${player.homeUnits.map((u) => world.unit(u)?.fullName).join(', ')} · ${player.title.match(/구의원|구청장|국회의원|시도지사|대통령/)?.[0] ?? ''}`; // 내 지역 이름 · 자리
    renderTopbar($('topbar'), place, [
      { label: '지지율', value: `${mySupport(sim)}%`, note: `목표 ${goalOf(yearOf(sim.nation.turn))}%` }, // 내 지역 여론조사 평균 + 올해 목표선 (V-55)
      { label: '자금', value: `${player.funds.toLocaleString()}만` }, // 자금 (만 원)
      ...(isOpen(sim, 'stats2') ? [{ label: '조직력', value: `${player.organization}` }, { label: '신념', value: `${player.belief}` }] : []), // 2년차부터 조직력 · 신념 (단계적 공개)
    ], sim.career?.ending ? `${dateLabel(sim.nation.turn - 1)} · 임기 끝` : dateLabel(sim.nation.turn), (() => { const g = gateOf(sim); return { label: g.label, hint: g.hint, ready: g.ready, year: g.kind === 'year' }; })(), nextTurn); // 1턴 = 1분기 (G-01) · 턴 관문 (G-57)
    // 왼쪽
    renderCharacter($('character'), player, mySupport(sim), (findStance(sim.stance)?.name ?? '') + (sim.stance2 ? ` + ${findStance(sim.stance2)?.name}` : '')); // 캐릭터 (주 + 보조 기조)
    const homeFuel = Math.round(player.homeUnits.reduce((s, u) => s + (sim.opinion[u]?.fuel ?? 0), 0) / Math.max(1, player.homeUnits.length)); // 내 지역 불만 평균
    const kv = [mySupport(sim), homeFuel, Math.round(player.organization), Math.round(player.funds)]; // 지표 값
    kpiHist[sim.nation.turn] ??= kv; // 이 분기 처음 값 (변화 기준)
    const kp = kpiHist[sim.nation.turn - 1] ?? kpiHist[sim.nation.turn]; // 지난 분기 처음 값
    const gp = sim.yearPlan; const gAg = planAgendas(gp).map((id) => findAgenda(id)).filter((a): a is NonNullable<typeof a> => !!a); const gFac = gp?.facility ? FACILITIES.find((f) => f.id === gp.facility) : undefined; // 올해의 과제
    const KIND_LABEL: Record<string, string> = { issue: '결재', protest: '시위', siting: '입지', accident: '사고', shortcut: '제안', crisis: '위기' }; // 할 일 머리 글
    renderGlance($('glance'), {
      plan: isOpen(sim, 'plan') && gp ? { year: gp.year, agendas: gAg.map((a) => `${a.icon} ${a.name}`), left: gp.quartersLeft, facility: gFac ? `${gFac.icon} ${gFac.name}${gp.placed ? ' (위치 정함)' : ''}` : undefined } : null,
      goal: { now: mySupport(sim), target: goalOf(yearOf(sim.nation.turn)) },
      kpis: sim.unlocked && sim.nation.turn < 2 ? [] : [ // 2턴부터 (1턴 화면은 단순하게, 단계적 공개)
        { name: '지지율', value: `${kv[0]}%`, delta: kv[0] - kp[0], unit: '%p' },
        { name: '불만', value: `${kv[1]}`, delta: kv[1] - kp[1], title: '내 지역 불만 연료 평균 (높으면 시위 · 민원이 터지기 쉬움)' },
        { name: '조직력', value: `${kv[2]}`, delta: kv[2] - kp[2] },
        { name: '자금', value: `${kv[3].toLocaleString()}만`, delta: kv[3] - kp[3], unit: '만' },
      ],
      todos: sim.decisions.map((d) => ({ label: KIND_LABEL[d.kind] ?? '결재', title: d.title, sub: `${/^📍\s*(.+?) · /.exec(d.desc)?.[1] ?? (d.unit ? world.unit(d.unit)?.name ?? '' : '')} · ${d.locked ? `결재함 「${d.options.find((o) => o.id === d.locked)?.label ?? ''}」` : `대응 ${d.options.length}가지`}`, done: !!d.locked, unit: d.unit, required: d.required })),
    }, (i) => { openDecisionAt(i); refresh(); }, locate); // 내 지역 한눈에 (V-61)
    renderDecision($('decision'), sim.decisions, (d) => spreadFor(player.homeUnits.includes(d.unit ?? '')), onChoose, (id) => openChronicle(sim.chronicle, id, locate), preview, (d) => openForecastTree(d, readingOf(sim.progress.aides), sim.progress.aides.slice(0, 2).map((a) => ({ name: a.name, role: a.role, level: a.level ?? 1, dots: abilityDots(a), ...hitsOf(sim, a.name), honest: a.loyalty >= 50 })), sim.predictions ?? [], sim.nation.turn), { simple: !!sim.unlocked && sim.nation.turn <= 2, traces: isOpen(sim, 'traces'), review: (d, o) => reviewOf(sim, ctx, d, o) }); // 결재 안건 (사건 → 대응) + 지도 미리보기 + 나비효과 나무
    drawSite(); // 입지 분석 창 · 점수 칠 (V-60)
    drawCrumb(); // 위치 경로
    // 지역 현황 서랍 (V-46): 열려 있으면 왼쪽 패널이 캐릭터 · 결재 안건 대신 이것을 보여 줌
    $('left').classList.toggle('region-mode', regionOpen); // 자리 대신하기 (style.css)
    if (regionOpen) {
      const hu = world.unit(player.homeUnits[0])!; // 내 지역
      const here = sim.progress.projects.filter((p) => p.unit === hu.id); // 이 지역 사업
      renderRegion($('region'), { name: hu.name, track: sim.track, complaints: sim.progress.complaints.length,
        projects: { count: here.length, avg: here.length ? Math.round((here.reduce((a, p) => a + p.progress, 0) / here.length) * 100) : 0, mine: here.filter((p) => p.facility || p.id.startsWith('p')).length },
        pending: sim.decisions.filter((d) => !d.locked).length, activeMode: mapMode },
        (mode) => { mapMode = mode; drawModes(); refresh(); }, // 줄 누르면 지도 모드
        () => setRegion(false)); // 결정 대기 탭 · 닫기
    }
    // 지도 아래 '올해의 과제' 띠 (손패 대신)
    const plan = sim.yearPlan; // 올해의 과제
    const pas = planAgendas(plan).map((id) => findAgenda(id)).filter((a): a is NonNullable<typeof a> => !!a); // 올해의 정책들
    const pf = plan?.facility ? findFacility(plan.facility) : null; // 올해의 시설
    if (!isOpen(sim, 'plan')) $('hand').innerHTML = ''; else renderPlanBar($('hand'), { year: plan?.year ?? 1, agendas: pas.map((a) => ({ name: a.name, icon: a.icon })), left: plan?.quartersLeft ?? 0, facility: pf ? { id: pf.id, name: pf.name, icon: pf.icon, placed: plan!.placed } : null, picking: !!picking }, onFacility); // 띠
    // 오른쪽
    renderProgressPanel($('right'), { progress: sim.progress, state: sim.nation, needs: sim.needs, trade: sim.trade, unitName, stars: sim.setup.stars, merit: sim.setup.merit }, locate, locateTag, () => setDrawer(false)); // 진행 서랍
    drawMenu(); // 메뉴 배지 갱신
    // 선택 상자
    renderSelection($('selection'), selectionInfo(), { onSetHome: setHome, onSurvey: survey, onPlace: place_ }); // 선택 정보
  }

  // 다음 턴
  function nextTurn() {
    if (sim.career?.ending) { showEnding(); return; } // 임기가 끝났으면 엔딩 화면
    if (needsPlan(sim)) { if (!isOpen(sim, 'plan')) { (sim.unlocked ??= []).push('plan'); } planIfNeeded(); return; } // 올해의 과제를 먼저 (정하거나 넘어가기)
    const gate = gateOf(sim); // 턴 관문 (G-57: 턴은 벌어서 넘긴다)
    if (!gate.ready) { toast(`결재 안건 ${gate.left}건이 남았습니다. 모두 처리해야 ${gate.kind === 'year' ? '한 해를 마칠' : '다음 분기로 넘어갈'} 수 있어요 (무대응도 결정입니다).`); focusPendingDecision(sim.decisions); refresh(); return; } // 잠김 → 남은 안건으로
    picking = null; // 위치 고르기 취소
    const before = sim.progress.complaints.length; // 민원 수 (새 민원 알림용)
    const pollBefore = Object.fromEntries(world.unitIds.map((u) => [u, sim.opinion[u].poll])); // 턴 전 여론 (아침 브리핑 비교용)
    const msgs = endTurn(sim, ctx, random); // 한 턴 진행 (core)
    resetDecisionView(); // 결재 안건을 첫 번째부터
    toast(...(msgs.length ? msgs : ['조용한 분기가 지났다.'])); // 알림
    const added = sim.progress.complaints.length - before; // 새로 생긴 민원 수
    if (added > 0) noticeComplaints(`🔔 새 민원 ${added}건`); // 민원 알림
    autoSave(save()); // 매 턴 끝 자동 저장 (G-54)
    refresh(); // 화면 갱신
    runUnlocks(); // 새 분기에 새로 열리는 것 (안전장치 턴 포함)
    const steps = pickBriefing(sim, ctx, pollBefore); // 크게 바뀐 곳 최대 3곳 (G-56 ①)
    const brief = () => runBriefing(steps, $('center'), mapReady ? mapView : { flyTo: () => {}, setPreview: () => {} }, (u) => unitPos.get(u), unitPos.get(sim.progress.player.homeUnits[0]), sim.progress.aides[0]?.name ?? '', planIfNeeded); // 아침 브리핑 → (1분기면) 올해의 과제
    showYearReport(() => (sim.career?.ending ? showEnding() : brief())); // 4분기를 마쳤으면 연말 결산 먼저 → (임기가 끝났으면) 엔딩 · 아니면 새해 브리핑
  }

  // 연말 결산 창 (아직 안 본 성적표가 있으면)
  // after = 결산 창을 닫은 뒤 할 일 (없으면 올해의 과제)
  function showYearReport(after: () => void = planIfNeeded) {
    const r = sim.yearReport; // 가장 최근 성적표
    if (!r || r.shown) { after(); return; } // 없거나 이미 봄 → 바로 다음 일
    r.shown = true; // 봤음 (세이브에도 남음)
    const home = sim.progress.player.homeUnits; // 내 지역
    const ids = new Set([...home, ...home.flatMap((u) => world.unitNeighbors(u))]); // 내 지역 + 이웃
    const feats = world.units.features.filter((f) => ids.has(f.properties.id)); // 그릴 시군구
    openYearReport(r, feats, home, () => openChronicle(sim.chronicle, null, locate), locate, () => { refresh(); after(); }, !!sim.career?.ending); // 창 열기 → 닫으면 다음 일 (새해 브리핑 → 올해의 과제 · 임기 끝이면 '결과 보기')
  }

  // 엔딩 화면 (G-59): 당선이면 지도가 시도로 물러나는 '범위가 열리는 장면' 뒤에
  function showEnding() {
    const e = sim.career?.ending; // 엔딩
    if (!e) return; // 아직 아님
    const home = sim.progress.player.homeUnits; // 내 지역
    const ids = new Set([...home, ...home.flatMap((u) => world.unitNeighbors(u))]); // 내 지역 + 이웃
    const win = e.kind === 'reelect' || e.kind === 'council' || e.kind === 'assembly'; // 당선
    let seen: EndingKind[] = []; // 이 브라우저에서 본 엔딩 (엔딩 도감)
    try { seen = JSON.parse(localStorage.getItem('gv.endings') ?? '[]'); if (!seen.includes(e.kind)) { seen.push(e.kind); localStorage.setItem('gv.endings', JSON.stringify(seen)); } } catch { seen = [e.kind]; } // 저장소를 못 쓰면 이번 것만
    const hits = sim.progress.aides.slice(0, 2).map((a) => { const mine = (sim.predictions ?? []).map((p) => ({ p, x: p.preds.find((q) => q.aide === a.name) })).filter((m) => m.x); return { name: a.name, hits: mine.filter((m) => Math.abs(m.x!.value - m.p.actual) <= m.x!.err).length, total: mine.length }; }); // 임기 전체 적중
    const aide = sim.progress.aides[0]; // 첫 측근
    const open = () => openEnding({
      ending: e, history: sim.mapHistory ?? [], features: world.units.features.filter((f) => ids.has(f.properties.id)), home, aideHits: hits, seen,
      aideLine: { name: aide ? `${aide.name} · ${aide.role}` : '측근', text: win ? '해냈습니다. 이제 더 넓은 판입니다 — 오늘 밤만 기뻐하시죠.' : '여기서 끝이 아닙니다. 무엇이 갈랐는지 알았으니, 다음엔 다르게 갈 수 있습니다.' },
    }, {
      onSameSeed: () => { applySave(sim, { ...save(), sim: createSim(ctx, sim.setup, sim.seed) }); afterLoad(`시드 ${sim.seed}로 처음부터 다시 시작했다.`); }, // 같은 시드
      onNewRegion: () => { try { localStorage.removeItem('gv.save.auto'); } catch { /* 무시 */ } location.reload(); }, // 시작 화면으로
      onRise: () => { applySave(sim, { ...save(), sim: createSim(ctx, sim.setup, newSeed()) }); afterLoad('같은 지역에서 새 판을 시작했다. 다시 일어선다.'); }, // 재기 (새 시드)
    });
    e.shown = true; // 봤음
    const sidoCenter = unitPos.get(home[0]); // 내 지역 위치
    if (win && mapReady && sidoCenter) { mapView.flyTo(sidoCenter, 7); setTimeout(open, 1500); } // 당선: 지도가 물러나며 범위가 열림 → 엔딩
    else open(); // 실패: 바로 되짚기
  }

  // 올해의 과제 창 (매년 1분기, 아직 안 정했으면)
  function planIfNeeded(): void {
    if (sim.career?.ending || !needsPlan(sim) || !isOpen(sim, 'plan')) return; // 올해 것을 이미 정했거나, 1년차 첫 결재 전 (V-57: 첫 결재 뒤 측근이 띄움)
    const year = yearOf(sim.nation.turn); // N년차
    const choices = () => ({
      year, calendarYear: START_YEAR + year - 1, funds: sim.progress.player.funds, facilities: FACILITIES, goal: bigGoal(year), pick: planLimits(year).pick, canReroll: sim.rerollYear !== year, // 큰 목표 · 고를 수 · 다른 후보
      agendas: sim.hand.map((c) => ({ agenda: findAgenda(c.agenda)!, relation: relationOf(sim, c.agenda), stanceName: stanceOfAgenda(c.agenda)?.name ?? '', perQuarter: agendaSupport(c.agenda) })), // 후보 의제
    });
    openYearPlan(choices(), (agendaIds, facilityId) => {
      toast(...decidePlan(sim, agendaIds, facilityId)); // 정하기 (core) + 알림
      if (facilityId) { picking = facilityId; pickAt = null; } // 시설을 정했으면 바로 위치 고르기
      autoSave(save()); // 저장
      refresh(); // 화면 갱신
    }, () => (rerollPlanCards(sim, random, world.unit(sim.progress.player.homeUnits[0])?.tags ?? []) ? choices() : null)); // 다른 후보 보기 (해마다 1회)
  }

  // 단계적 공개 (V-55): 새로 열린 요소 → 측근 한마디 + 메뉴 '새' 점 · 반짝 (한 번에 최대 2개)
  function runUnlocks(): void {
    const fresh = stepUnlocks(sim); // 새로 열린 것
    if (!fresh.length) return; // 없음
    const aide = sim.progress.aides[0]?.name ?? '측근'; // 말하는 측근
    toast(...fresh.map((f) => `💬 ${aide}: ${f.say}`)); // 측근 한마디
    const menuOf: Partial<Record<Feature, string>> = { region: 'region', faction: 'faction', chronicle: 'chronicle', complaints: 'complaints' }; // 메뉴로 열리는 것
    fresh.forEach((f) => { if (menuOf[f.id]) freshMenu.add(menuOf[f.id]!); }); // 메뉴 '새' 점
    if (fresh.some((f) => f.id === 'modes' || f.id === 'trueTab')) drawModes(); // 지도 모드 다시 그리기
    refresh(); // 화면 갱신
    if (fresh.some((f) => f.id === 'plan')) setTimeout(planIfNeeded, 900); // 올해의 과제는 측근 말 뒤에 창으로
  }

  // 올해의 시설: 위치 고르기 모드 켜기 / 끄기 (지도 아래 띠의 "위치 정하기")
  function onFacility(id: string) {
    if (sim.yearPlan?.facility !== id || sim.yearPlan.placed) return; // 올해 정한 시설만, 한 번
    pickAt = null; // 누른 자리 초기화
    picking = picking === id ? null : id; // 토글
    if (picking) { openSite(id); toast(`${findFacility(id)!.name}: 입지 분석 — 진할수록 적합한 동입니다. 추천을 누르거나 지도에서 동을 골라 비교하세요.`); } else closeSite(); // 입지 분석 켜기 (V-60)
    refresh(); // 화면 갱신
  }

  // 선택 상자의 "여기에 설치"
  function place_(unit: string) {
    if (!picking) return; // 고르는 중이 아니면 무시
    const at = pickAt && unit === selectedUnit ? pickAt : unitPos.get(unit)!; // 놓을 자리 (누른 곳, 없으면 시군구 가운데)
    if (picking === 'subway' && !sim.yearPlan?.placed) { // 지하철역: 어느 노선에 이을지 먼저 (노선도가 바뀜)
      const opts = nearestLines(at, sim.transit).map((x) => ({ lineId: x.line.id, lineName: x.line.name, color: x.line.color, fromId: x.station.id, fromName: x.station.name, km: x.km })); // 가까운 노선
      const base = selectedDong && unit === selectedUnit ? world.hierarchy.dongName(selectedDong) : world.unit(unit)!.name; // 역 이름 기본값 (읍면동 이름)
      openLinePick(opts, base.replace(/(동|읍|면|구|시|군)$/, '') || base, gainWord(metroCount(sim, ctx, unit)), (lineId, fromId, name) => {
        const d = siteFacility(sim, ctx, 'subway', unit, at, { line: lineId, from: fromId, name, at }); // 입지 안건 (노선 계획 포함)
        if (d) annotateSite(d); // 입지 분석 결과
        picking = null; pickAt = null; // 고르기 끝
        toast(d ? '입지 결정 방식을 왼쪽 결재 안건에서 고르세요. 통과하면 노선도에 공사 구간이 생깁니다.' : '올해 설치하기로 정한 시설만, 한 번 놓을 수 있어요.'); // 안내
        refresh(); // 화면 갱신
      });
      return; // 창에서 고를 때까지
    }
    const d = siteFacility(sim, ctx, picking, unit, pickAt && unit === selectedUnit ? pickAt : undefined); // 입지 안건 만들기 (core, 누른 자리 함께)
    if (d) annotateSite(d); // 입지 분석 결과 (추천 ① vs 내 선택 · 효과 배율)
    picking = null; pickAt = null; // 고르기 끝
    toast(d ? '입지 결정 방식을 왼쪽 결재 안건에서 고르세요.' : '올해 설치하기로 정한 시설만, 한 번 놓을 수 있어요.'); // 안내
    refresh(); // 화면 갱신
  }

  // 결재 안건 선택지
  function onChoose(decisionId: string, optionId: string) {
    const d = sim.decisions.find((x) => x.id === decisionId); // 고른 안건
    const o = d?.options.find((x) => x.id === optionId); // 고른 대응
    toast(...resolveDecision(sim, ctx, decisionId, optionId, random)); // 처리 (core) + 알림
    setTimeout(runUnlocks, 600); // 첫 결재 뒤 '올해의 과제' 등 새로 열리는 것
    if (d?.unit && o) { // 지도 흔적 잠깐 띄우기 (매 턴 흔적 = 움직임, V-52)
      const tr = traceOf(d, o); // 흔적 종류
      const start = Date.now(); // 시작 시각
      const du = d.unit; // 사건 지역 (화살표 함수 안에서도 문자열로)
      const near = tr.kind === 'spread' ? world.unitNeighbors(du).map((u) => ({ u, km: dist(unitPos.get(du), unitPos.get(u)) })).sort((a, b) => a.km - b.km).slice(0, 4) : []; // 민원 번짐: 가까운 이웃 4곳 (V-52: 거리만큼 늦게 번짐)
      const maxKm = Math.max(1, ...near.map((n) => n.km)); // 가장 먼 이웃
      traces.push({ unit: d.unit, icon: tr.icon, label: tr.label, kind: tr.kind, until: start + 4500, delay: 0 }); // 사건 지역 (바로)
      near.forEach((n) => traces.push({ unit: n.u, icon: tr.icon, label: tr.label, kind: tr.kind, until: start + 5300, delay: Math.round(300 + (n.km / maxKm) * 900) })); // 이웃: 0.3 ~ 1.2초 늦게
      setTimeout(() => { traces = traces.filter((t) => t.until > Date.now()); refresh(); }, 5400); // 지나면 지우기
    }
    refresh(); // 화면 갱신
  }

  // 시군구로 이동 + 선택
  function locate(unit: string) {
    const pos = unitPos.get(unit); // 위치
    if (!pos) return; // 모르는 위치
    selectedUnit = unit; // 선택
    selectedDong = null; // 읍면동 선택 해제
    if (mapReady) mapView.flyTo(pos, 9); // 지도 이동
    refresh(); // 화면 갱신
  }

  // 무역 품목 → 그 산업 지역 보기 (산업 지도 모드 + 첫 지역으로 이동)
  function locateTag(tag: string) {
    const units = world.unitIds.filter((u) => world.unit(u)!.tags.includes(tag as never)); // 그 태그가 붙은 시군구
    mapMode = 'industry'; // 산업 모드로
    drawModes(); // 모드 버튼 갱신
    toast(`${tag} 지역: ${units.map(unitName).join(', ')}`); // 지역 목록 알림
    if (units[0]) locate(units[0]); // 첫 지역으로 이동
    else refresh(); // 없으면 화면만 갱신
  }

  // 내 지역 지정 (임시)
  function setHome(unit: string) {
    sim.progress.player.homeUnits = [unit]; // 내 영역 바꾸기
    recordTrack(sim, ctx, random); // 지역 현황 기록을 새 지역으로 다시 시작
    sim.progress.player.title = `${unitName(unit)} 구의원 (임시)`; // 자리 이름
    toast(`내 지역을 ${world.unit(unit)?.fullName}(으)로 지정했다.`); // 알림
    refresh(); // 화면 갱신
  }

  // 여론조사 의뢰
  function survey(unit: string) {
    toast(surveyUnit(sim, unit)); // 처리 (core) + 알림
    refresh(); // 화면 갱신
  }

  // 불러온 뒤 화면 정리: 선택 · 안건 보기 초기화 → 다시 그리기 → 내 지역으로 이동
  function afterLoad(msg: string) {
    selectedUnit = null; selectedDong = null; picking = null; // 선택 초기화
    resetDecisionView(); // 결재 안건 첫 번째부터
    refresh(); // 다시 그리기
    const home = unitPos.get(sim.progress.player.homeUnits[0]); // 내 지역
    if (mapReady && home) mapView.flyTo(home, 9); // 이동
    toast(msg); // 알림
    if (sim.career?.ending) showEnding(); else planIfNeeded(); // 끝난 판이면 엔딩, 1분기인데 올해 과제를 안 정한 세이브면 과제 창
  }

  // 메뉴 띠 항목을 눌렀을 때
  function onMenu(id: string) {
    if (freshMenu.delete(id)) drawMenu(); // '새' 점 지우기
    if (id === 'progress') setDrawer(!drawerOpen); // 진행 서랍 열기 / 닫기
    else if (id === 'region') setRegion(!regionOpen); // 지역 현황 서랍 (왼쪽 자리 대신하기)
    else if (id === 'complaints') openComplaints(); // 민원 → 서랍의 민원 칸
    else if (id === 'chronicle') openChronicle(sim.chronicle, null, locate); // 연대기
    else if (id === 'news') openPaper(buildPaper(sim, ctx), dateLabel(sim.nation.turn), (did) => { const d = sim.decisions.find((x) => x.id === did); if (d) showArticle(d); }, locate); // 신문 4면 (결재 기사 → 기사 크게 보기)
    else if (id === 'settings') openSavePanel(save, (d) => { applySave(sim, d); afterLoad(`불러왔다: ${d.label}`); }, () => { applySave(sim, { ...save(), sim: createSim(ctx, sim.setup, sim.seed) }); afterLoad(`시드 ${sim.seed}로 처음부터 다시 시작했다.`); }, (m) => toast(m), downloadTransit); // 저장 · 불러오기
    else if (id !== 'map') toast(`${MENU_ITEMS.find((m) => m.id === id)?.label}: 준비 중`); // 준비 중
  }
  setDrawer(drawerOpen); // 저장된 서랍 상태 반영 (+ 메뉴 그리기)
  // Esc 키 → 서랍 닫기
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawerOpen) setDrawer(false); });
  document.addEventListener('keydown', (e) => { const t = e.target as HTMLElement; if ((e.key === 'm' || e.key === 'M' || e.key === 'ㅡ') && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA|SELECT/.test(t.tagName) && !document.querySelector('.modal-back')) setMapOnly(!mapOnly); }); // M = 지도만 보기 (한글 자판 ㅡ도)
  $('maponly').addEventListener('click', () => setMapOnly(!mapOnly)); // 버튼

  // 지도 모드 버튼
  const READY_MODES = ['base', 'poll', 'true', 'industry', 'transit', 'pop', 'density']; // 구현된 모드 (땅은 데이터를 넣은 뒤)
  const drawModes = () => renderMapModes($('map-modes'), mapMode, (id) => {
    if (!READY_MODES.includes(id)) { toast(`지도 모드 「${MAP_MODES.find((m) => m.id === id)?.label}」: 준비 중`); return; } // 준비 중
    mapMode = id; // 모드 바꾸기
    if (id === 'true' && !world.unitIds.some((u) => sim.opinion[u].surveyed)) toast('아직 조사한 지역이 없다. 시군구를 눌러 "여론조사 의뢰"를 해 보세요.'); // 안내
    drawModes(); // 버튼 다시 그리기
    refresh(); // 지도 갱신
  }, ['base', 'poll', ...(isOpen(sim, 'modes') ? ['pop', 'transit', 'industry'] : [])], isOpen(sim, 'trueTab'), isOpen(sim, 'modes') ? layers : undefined, (g) => { layers[g] = !layers[g]; try { localStorage.setItem('gv.layers', JSON.stringify(layers)); } catch { /* 무시 */ } if (mapReady) applyLayers(); drawModes(); }); // 보이는 모드 (단계적 공개) · 여론 안 '조사한 민심' 탭 · 교통 층 토글 (평가 round 2, 지도 모드가 열린 뒤 — 1턴 15개 요소 유지)
  drawModes(); // 처음 그리기
  refresh(); // 패널 먼저 그리기 (지도는 아직 준비 중)

  await mapView.ready; // 지도 준비될 때까지 기다리기
  mapReady = true; // 이제 지도에도 그릴 수 있음
  loadDongs().then((layer) => { dongLayer = layer; mapView.setDongs(layer.dongs); refresh(); }); // 읍면동을 미리 불러옴 (이슈 '!'를 동 지점에 찍으려고, 평가 round 2)
  $('decision').addEventListener('redraw', () => refresh()); // 결재 안건이 다음 안건으로 넘어갈 때 다시 그리기
  if (drawerOpen) mapView.setRightInset(drawerWidth(), null); // 저장된 상태가 "서랍 열림"이면 처음부터 여백 맞춤
  mapView.setContext(context.countries, context.labels); // 주변국
  mapView.setNorth(context.north); // 북한 레이어
  mapView.setRegions(world.regions); // 시도
  mapView.setUnits(world.units, world.unitLabels); // 시군구 + 이름표
  mapView.setLabels(world.labels); // 시도 이름표
  mapView.setBasemap(basemap); // 배경 지도

  // 배경 지도 전환 버튼 (위치 경로 아래, 지도만 버튼과 나란히)
  const toggle = document.createElement('button'); // 버튼 만들기
  toggle.className = 'basemap-toggle'; // 꾸미기는 style.css에서
  toggle.textContent = '위성 지도'; // 처음 글자
  const tools = document.createElement('div'); // 위치 경로 아래 도구 줄 (평가 round 3: 지도만 · 위성 지도 · 확대 버튼 겹침 해결)
  tools.className = 'map-tools'; // 꾸미기는 style.css
  tools.append(toggle, $('maponly')); // 위성 지도 · 지도만 나란히
  $('center').appendChild(tools); // 지도 위에 붙이기
  toggle.addEventListener('click', () => {
    basemap = basemap === 'plain' ? 'satellite' : 'plain'; // 민무늬 ↔ 위성 전환
    mapView.setBasemap(basemap); // 지도에 적용
    toggle.textContent = basemap === 'plain' ? '위성 지도' : '민무늬 지도'; // 버튼 글자 바꾸기
  });

  // 시군구 클릭: 선택 (같은 곳을 다시 누르면 해제, 크게 확대했으면 읍면동도)
  mapView.onUnitClick((id, dong, at) => {
    if (picking) pickAt = at; // 시설 고르는 중이면 누른 자리 기억 → 바로 핀 (임시)
    if (picking && site && dong && site.inputs.has(dong)) siteMine = dong; // 입지 분석: 누른 동 = 내 후보
    if (selectedUnit === id && selectedDong === dong && !picking) { selectedUnit = null; selectedDong = null; } // 같은 곳 → 해제
    else { selectedUnit = id; selectedDong = dong; } // 새로 선택
    refresh(); // 화면 갱신
  });

  // 확대 단계가 바뀌면: 처음으로 크게 확대했을 때 읍면동 데이터 불러오기 (5단계)
  mapView.onZoom((z) => {
    zoom = z; // 확대 단계 기억
    if (z >= 11.5 && !busLoaded) { busLoaded = true; loadBusStops().then((fc) => mapView.setBusStops(fc)); } // 크게 확대하면 버스정류장 점 (약 4MB, 처음 한 번)
    if (z >= 9 && !dongLayer) {
      loadDongs().then((layer) => { dongLayer = layer; mapView.setDongs(layer.dongs); refresh(); }); // 읍면동 불러와서 그리기
    } else refresh(); // 이름표 갱신
  });

  // 지도를 누르면 서랍 닫기 (V-42)
  mapView.onAnyClick(() => { if (drawerOpen) setDrawer(false); });

  refresh(); // 지도까지 포함해 다시 그리기
  const homePos = unitPos.get(sim.progress.player.homeUnits[0]); // 내 지역 위치
  if (homePos) setTimeout(() => mapView.flyTo(homePos, 9), 300); // 줌인 오프닝 (V-31: 전국 → 내 지역)
  setTimeout(planIfNeeded, 1600); // 줌인이 끝나면 1년차 올해의 과제
  if (sim.progress.complaints.length) noticeComplaints(`🔔 민원 ${sim.progress.complaints.length}건이 와 있다`); // 시작할 때 민원 알림
}

start(); // 실행
