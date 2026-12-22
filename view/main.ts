// ─────────────────────────────────────────────
// view/main.ts
// 프로그램 시작점: core(규칙) · engine(공간) · view(화면)를 서로 연결한다
// 세 부분이 서로 직접 알지 않고, 여기서만 연결되도록 했다
// ─────────────────────────────────────────────

// 화면 스타일
import './style.css';
// core: 게임 규칙
import { createGame, applyPolicy } from '../core/game';
// core: 정책 목록
import { POLICIES } from '../core/policies';
// engine: 한국 지도 데이터 처리
import { createWorld } from '../engine/world';
// engine: 주변국(동아시아) 배경 데이터
import { createContext } from '../engine/context';
// view: 지도 화면
import { createMapView, type Basemap } from './map';
// view: 오른쪽 패널
import { renderPanel } from './panel';

// 생활 만족도(0~100)를 색으로 바꾸기: 0 = 빨강, 50 = 노랑, 100 = 초록
function happinessColor(h: number): string {
  return `hsl(${Math.round(h * 1.2)}, 65%, 45%)`; // 색상환 0도(빨강) ~ 120도(초록)
}

// 프로그램 시작
async function start() {
  const world = createWorld(); // 한국 시도 데이터 준비 (engine)
  const context = createContext(); // 주변국 배경 데이터 준비 (engine)
  const mapEl = document.getElementById('map')!; // 지도 상자 찾기
  const mapView = createMapView(mapEl, { center: world.center, zoom: 5 }); // 지도 화면 준비 (view), 주변국까지 보이게 zoom 5
  const panel = document.getElementById('panel')!; // 패널 상자 찾기

  let state = createGame(world.countryName, world.capital, world.ids); // 대한민국 전체를 가지고 시작 (core)
  let log: string[] = [`${state.name}의 지도자가 되었다. 수도는 ${state.capital}.`]; // 첫 기록
  let basemap: Basemap = 'plain'; // 지금 배경 지도 (처음엔 민무늬)

  // 화면 전체를 현재 상태에 맞게 다시 그리는 함수
  function refresh() {
    const candidates = world.neighborsOf(state.owned); // 재통합 후보(독립한 이웃) 계산 (engine)
    mapView.setTerritory(world.territoryShape(state.owned), happinessColor(state.stats.happiness)); // 영토 + 색
    mapView.setCandidates(candidates); // 후보 강조
    renderPanel(panel, { state, policies: POLICIES, log, candidates: candidates.length }, onPolicy); // 패널 다시 그리기
  }

  // 정책 카드를 눌렀을 때
  function onPolicy(policyId: string) {
    const result = applyPolicy(state, policyId, world.neighborsOf(state.owned)); // 규칙 계산 (core)
    state = result.state; // 새 상태로 교체
    log = [`[${state.turn - 1}년차] ${result.events.join(' ')}`, ...log]; // 기록 맨 앞에 추가
    refresh(); // 화면 갱신
  }

  await mapView.ready; // 지도 준비될 때까지 기다리기
  mapView.setContext(context.countries, context.labels); // 주변국 배경 그리기
  mapView.setRegions(world.regions); // 전체 지역 그리기
  mapView.setLabels(world.labels); // 시도 이름표 붙이기
  mapView.setBasemap(basemap); // 배경 지도 적용

  // 배경 지도 전환 버튼 (지도 오른쪽 위)
  // 지도 준비가 끝난 뒤에 붙인다 → 준비 전에 눌러서 오류 나는 것 방지
  const toggle = document.createElement('button'); // 버튼 만들기
  toggle.className = 'basemap-toggle'; // 꾸미기는 style.css에서
  toggle.textContent = '🛰 위성 지도'; // 처음 글자
  mapEl.appendChild(toggle); // 지도 상자 안에 붙이기
  toggle.addEventListener('click', () => {
    basemap = basemap === 'plain' ? 'satellite' : 'plain'; // 민무늬 ↔ 위성 전환
    mapView.setBasemap(basemap); // 지도에 적용
    toggle.textContent = basemap === 'plain' ? '🛰 위성 지도' : '🗺 민무늬 지도'; // 버튼 글자 바꾸기
  });

  // 지역 클릭: 그 지역 상태를 기록에 보여주기
  mapView.onRegionClick((id) => {
    const status = state.owned.includes(id) ? '우리 영토' : '독립 지역'; // 내 영토인지 확인
    log = [`${id}: ${status}`, ...log]; // 기록 맨 앞에 추가
    refresh(); // 화면 갱신
  });

  refresh(); // 첫 화면 그리기
}

start(); // 실행
