// ─────────────────────────────────────────────
// view/map.ts
// 지도 그리기 (MapLibre GL JS 사용, 2D + 지형 음영)
// 다른 코드는 아래 MapView 기능 목록만 사용한다
// → 3D나 게임엔진으로 바꿀 때는 MapView 기능만 똑같이 만들어 주면 된다
//
// 그림 층 순서 (아래 → 위):
//   바다 → 위성 사진 → 주변국 → 북한 → 시도 채우기 → 내 영토 채우기 → 지형 음영(DEM)
//   → 시군구 선 → 시도 선 → 내 영토 국경선 → 선택 강조(시도, 시군구)
// ─────────────────────────────────────────────

// MapLibre 지도 라이브러리 (무료, 오픈소스)
import maplibregl, { type GeoJSONSource, type StyleSpecification, type ExpressionSpecification } from 'maplibre-gl';
// MapLibre 기본 화면 스타일 (확대/축소 버튼 모양 등)
import 'maplibre-gl/dist/maplibre-gl.css';
// GeoJSON 타입
import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { STEPS, stepExpression } from './ramp'; // 지도 색 5단계 (G-56 ④)

// 배경 지도 종류: 민무늬 / 위성(정사영상)
export type Basemap = 'plain' | 'satellite';

// 지도 위 이름표 하나
export interface MapLabel {
  id: string; // 지역 ID
  text: string; // 표시할 글자
  lngLat: [number, number]; // 경도, 위도
  minor?: boolean; // true면 멀리서 볼 때 숨김
}

// 이 확대 단계보다 멀리서 보면 작은 시도(광역시) 이름표를 숨김
const MINOR_LABEL_ZOOM = 6.5;
// 이 확대 단계부터 시군구 이름표를 보여줌 (그 전에는 너무 빽빽함)
const UNIT_LABEL_ZOOM = 8;

// 지도 화면이 제공하는 기능 목록 (지도 라이브러리와 상관없는 약속)
export interface MapView {
  ready: Promise<void>; // 지도 준비가 끝나면 완료되는 신호
  setContext(fc: FeatureCollection, labels: MapLabel[]): void; // 주변국 배경 그리기 (클릭 안 됨)
  setNorth(fc: FeatureCollection): void; // 북한 레이어 그리기 (나중에 정보 안개 · 국경 변화용)
  setRegions(fc: FeatureCollection<Geometry, { id: string }>): void; // 시도 그리기 (게임 규칙 단위)
  setUnits(fc: FeatureCollection<Geometry, { id: string }>, labels: MapLabel[]): void; // 시군구 그리기 (클릭 단위)
  setLabels(labels: MapLabel[]): void; // 시도 이름표 그리기
  setTerritory(shape: Feature | null, color: string): void; // 내 영토 그리기 (색 포함)
  setCandidates(ids: string[]): void; // 재통합 후보 시도 강조
  setSelection(unitId: string | null, regionId: string | null): void; // 선택한 시군구 + 소속 시도 강조
  setHome(unitIds: string[]): void; // 내 영역 하이라이트 (V-25: 금색 테두리 + 빗금, 나머지는 살짝 어둡게)
  flyTo(lngLat: [number, number], zoom: number): void; // 지도를 그 위치로 부드럽게 이동
  setUnitValues(values: Record<string, number | null> | null, ramp: Ramp): void; // 지도 모드: 시군구마다 값으로 색칠 (null = 끄기)
  setHarm(unitIds: string[]): void; // 님비 피해 범위 표시 (V-12)
  setMarkers(markers: MapMarker[]): void; // 사업 위치 · 시위 현수막 등 지도 위 표시
  setDongs(fc: FeatureCollection<Geometry, { id: string }>): void; // 읍면동 경계 (5단계)
  setDongScores(scores: Record<string, number> | null, top?: string[]): void; // 입지 분석 점수 (읍면동 먹 단색 칠 + 추천 ①②③ 굵은 테두리, null = 끄기, V-60)
  setTransit(lines: FeatureCollection, stations: FeatureCollection): void; // 철도 노선 · 역 (기본 노선도 + 내 판의 변경분)
  setBusStops(fc: FeatureCollection): void; // 버스정류장 점 (크게 확대했을 때만 보임)
  setTransitLayer(group: 'rail' | 'metro' | 'bus', on: boolean): void; // 교통 층 켜고 끄기 (기차 · 지하철 · 버스, 평가 round 2)
  setDongLabels(labels: MapLabel[]): void; // 읍면동 이름표 (선택 · 내 지역 안만)
  setPicking(on: boolean): void; // 위치 고르기 모드 (시설 배치 시 커서 바뀜)
  onZoom(handler: (zoom: number) => void): void; // 확대 단계가 바뀔 때 실행할 함수 등록
  onAnyClick(handler: () => void): void; // 지도 어디든 눌렀을 때 (서랍 닫기용)
  setPreview(up: string[], down: string[]): void; // 선택지 미리보기 (V-43): 오를 시군구 ▲ 진한 먹 테두리 · 내릴 시군구 ▼ 빗금
  setRightInset(px: number, center: [number, number] | null): void; // 서랍에 가려진 오른쪽만큼 여백 주고, center를 남은 빈 곳 가운데로 부드럽게 이동 (V-42)
  setBasemap(kind: Basemap): void; // 배경 지도 바꾸기
  onUnitClick(handler: (unitId: string, dongId: string | null, lngLat: [number, number]) => void): void; // 시군구 클릭 시 실행할 함수 등록 (확대 시 읍면동 코드도, 누른 자리 경위도)
}

// 지도 모드 색 종류: 여론(빨강~초록) / 열기(옅은 노랑~진한 주홍) / 범주(있음 · 없음)
export type Ramp = 'opinion' | 'heat' | 'category' | 'transit' | 'youth' | 'density';

// 지도 위 표시 하나 (사업 = 쪽빛 원, 현수막 = 시위 · 민원)
export interface MapMarker {
  kind: 'project' | 'banner' | 'event' | 'pv-up' | 'pv-down' | 'fac-pin' | 'fac-build' | 'fac-done' | 'trace' | 'trace-ripple' | 'mine'; // mine = 내 성과 (지도만 보기: 내 결정이 바꾼 곳, 금 고리 + 횟수) // 종류 (event = 사건 '!' · 누르면 기사 / pv = 미리보기 ▲▼ / fac = 시설: 고른 자리 · 공사 중 · 완공)
  sub?: string; // 작은 글 (공사 중 시설의 남은 턴 등)
  delay?: number; // 나타나는 연출을 몇 밀리초 늦출지 (민원 물결이 이웃으로 번질 때)
  lngLat: [number, number]; // 위치
  text: string; // 글자 (사업 = 한 글자, 현수막 = 짧은 구호)
  title?: string; // 마우스를 올리면 보이는 설명
  onClick?: () => void; // 누르면 실행할 함수 (사건 표시 → 기사 화면)
}

// 지도 모드별 색 규칙 (feature-state 'v' 값 → 색)
const RAMP_COLORS: Record<Ramp, unknown> = {
  opinion: stepExpression(STEPS.opinion, 50), // 중립 먹 단색 5단계 (C안 · G-56 ④: 진할수록 지지 높음)
  heat: stepExpression(STEPS.heat, 0), // 사건 영향: 먹 단색 5단계 (주홍은 도장 · 민원 · 현수막에만)
  transit: stepExpression(STEPS.transit, 0), // 교통: 버스정류장 밀도 5단계
  youth: stepExpression(STEPS.youth, 1), // 인구 구조: 청년 ÷ 고령 5단계 (중립 먹 단색 — 기본 화면엔 안 칠함)
  density: stepExpression(STEPS.density, 0), // 인구 밀도 5단계
  category: ['interpolate', ['linear'], ['coalesce', ['feature-state', 'v'], 0], 0, '#F7F5F0', 1, '#2F4A6D'], // 0 = 없음, 1 = 있음 (쪽빛)
};

// 지도 화면을 만들 때 넘기는 설정
export interface MapOptions {
  center: [number, number]; // 처음 보는 위치 (경도, 위도)
  zoom: number; // 처음 확대 정도
  transitAttribution?: string; // 교통 데이터 출처 (노선 · 역 · 버스정류장)
}

// 빈 GeoJSON (처음에 아무것도 없을 때 사용)
const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] };

// 위성 영상 타일 설정 (나중에 브이월드 등으로 바꾸려면 이 부분만 고치면 됨)
// Sentinel-2 cloudless 2020 by EOX: 무료(비상업용, CC BY-NC-SA 4.0), API 키 불필요, 해상도 10m
const SATELLITE = {
  tiles: ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg'], // 타일 주소 ({z}=확대 단계, {x}{y}=조각 위치)
  attribution: 'Sentinel-2 cloudless 2020 by <a href="https://s2maps.eu" target="_blank">EOX</a> (Copernicus Sentinel data)', // 출처 표시 (라이선스 필수)
  maxzoom: 14, // 이 단계보다 더 확대하면 마지막 단계 사진을 늘려서 보여줌
};

// 지형 고도(DEM) 타일 설정: AWS Terrain Tiles (Terrarium 형식, 무료, API 키 불필요)
// 색으로 고도를 담은 PNG 조각 → MapLibre가 그림자(음영)를 계산해서 산맥이 입체적으로 보임
const DEM = {
  tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], // 타일 주소
  attribution: 'Terrain: <a href="https://registry.opendata.aws/terrain-tiles/" target="_blank">AWS Terrain Tiles</a> (Mapzen · SRTM 등)', // 출처 표시
  maxzoom: 12, // 이 단계까지 받아옴 (더 확대하면 늘려서 사용)
};

// 경계 데이터 출처 (admdongkor CC BY 4.0 + SGIS 공공누리 제1유형: 둘 다 표시 필수)
const BOUNDARY_ATTRIBUTION = '경계: <a href="https://sgis.kostat.go.kr" target="_blank">통계청 SGIS</a>(공공누리 제1유형) · <a href="https://github.com/vuski/admdongkor" target="_blank">vuski/admdongkor</a>(CC BY 4.0)';

// 배경 지도별로 바뀌는 그림 설정 (위성일 때는 사진이 보이도록 색을 옅게)
const BASEMAP_PAINT: Record<Basemap, {
  regionOpacity: number; // 시도 채우기 진하기
  territoryOpacity: number; // 내 영토 채우기 진하기
  lineColor: string; // 시도 경계선 색
  unitLine: string; // 시군구 경계선 색
  candidateColor: string; // 재통합 후보 색
  contextOpacity: number; // 주변국 채우기 진하기
  contextLine: string; // 주변국 국경선 색
  hillshade: boolean; // 지형 음영 표시 여부
}> = {
  plain: { regionOpacity: 1, territoryOpacity: 1, lineColor: '#6F695E', unitLine: '#C4BDB0', candidateColor: '#c9b3ec', contextOpacity: 1, contextLine: '#C4BDB0', hillshade: true }, // 민무늬: 종이색 땅 + 옅은 선 + 음영 (C안)
  satellite: { regionOpacity: 0, territoryOpacity: 0.3, lineColor: '#ffffff', unitLine: 'rgba(255,255,255,0.45)', candidateColor: '#b48ef0', contextOpacity: 0, contextLine: '#dddddd', hillshade: false }, // 위성: 옅게 (사진에 이미 지형이 보이므로 음영 끔)
};

// 기본 스타일: 바다색 배경 + 위성 사진 층(처음엔 숨김) + 지형 고도 데이터
const STYLE: StyleSpecification = {
  version: 8, // MapLibre 스타일 버전 (항상 8)
  sources: {
    satellite: { type: 'raster', tiles: SATELLITE.tiles, tileSize: 256, attribution: SATELLITE.attribution, maxzoom: SATELLITE.maxzoom }, // 위성 사진 출처
    dem: { type: 'raster-dem', tiles: DEM.tiles, tileSize: 256, encoding: 'terrarium', attribution: DEM.attribution, maxzoom: DEM.maxzoom }, // 지형 고도 출처
  },
  layers: [
    { id: 'ocean', type: 'background', paint: { 'background-color': '#DAE2E5' } }, // 바다 (C안 --map-water)
    { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } }, // 위성 사진 층 (처음엔 숨김)
  ],
};

// "후보이면 A, 아니면 B" 꼴의 색/값 규칙을 만드는 도구 (feature-state 'candidate' 기준)
const byCandidate = (yes: string | number, no: string | number) =>
  ['case', ['boolean', ['feature-state', 'candidate'], false], yes, no] as unknown as string; // MapLibre 표현식 (타입은 단순화)

// 빗금 무늬 그림 만들기 (12×12 픽셀, 대각선 한 줄) → 내 영역 채우기용
function makeHatch(rgb: [number, number, number] = [224, 138, 0]): { width: number; height: number; data: Uint8Array } {
  const size = 12; // 한 칸 크기 (픽셀)
  const data = new Uint8Array(size * size * 4); // 픽셀마다 빨강 · 초록 · 파랑 · 투명도 4칸
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const onLine = (x + y) % size < 2; // 대각선 위의 점이면 true (굵기 2픽셀)
      const i = (y * size + x) * 4; // 이 픽셀의 시작 위치
      data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2]; // 빗금 색
      data[i + 3] = onLine ? 160 : 0; // 선 위면 반투명, 아니면 완전 투명
    }
  }
  return { width: size, height: size, data }; // MapLibre addImage 형식
}

// MapLibre로 MapView 만들기
export function createMapView(container: HTMLElement, options: MapOptions): MapView {
  const map = new maplibregl.Map({
    container, // 지도를 넣을 HTML 상자
    style: STYLE, // 위에서 만든 스타일
    center: options.center, // 처음 보는 위치
    zoom: options.zoom, // 처음 확대 정도
    renderWorldCopies: false, // 세계지도를 옆으로 반복해서 그리지 않음
    attributionControl: { compact: true }, // 출처 표시를 ⓘ 버튼으로 접어 두기 (누르면 펼쳐짐, 출처 표시 의무는 유지)
  });
  map.addControl(new maplibregl.NavigationControl(), 'bottom-right'); // 확대/축소 버튼 (오른쪽 아래 — 왼쪽 위는 위치 경로 · 도구 줄 자리, 평가 round 3)

  // 확대 정도에 따라 이름표 숨기기/보이기 (CSS 클래스로 처리)
  const updateZoomClass = () => {
    container.classList.toggle('zoomed-out', map.getZoom() < MINOR_LABEL_ZOOM); // 멀리서 보면 광역시 이름표 숨김
    container.classList.toggle('show-units', map.getZoom() >= UNIT_LABEL_ZOOM); // 가까이 보면 시군구 이름표 표시
  };
  map.on('zoom', updateZoomClass); // 확대/축소할 때마다 확인
  updateZoomClass(); // 처음 한 번 확인

  let prevCandidates: string[] = []; // 이전에 강조했던 후보 (강조 해제용)
  let prevSelection: { unit: string | null; region: string | null } = { unit: null, region: null }; // 이전 선택 (해제용)
  let prevHome: string[] = []; // 이전 내 영역 (해제용)
  let prevValues: string[] = []; // 이전에 색칠한 시군구 (해제용)
  let prevHarm: string[] = []; // 이전 피해 범위 (해제용)
  let markerObjs: maplibregl.Marker[] = []; // 사업 · 현수막 표시들
  let dongMarkers: maplibregl.Marker[] = []; // 읍면동 이름표들
  let prevScore: string[] = []; // 입지 분석 점수를 칠한 읍면동
  let prevPreview: string[] = []; // 이전 미리보기 (해제용)
  let regionMarkers: maplibregl.Marker[] = []; // 시도 이름표들
  let unitMarkers: maplibregl.Marker[] = []; // 시군구 이름표들
  let contextMarkers: maplibregl.Marker[] = []; // 주변국 이름표들

  // 이름표(HTML 상자)를 지도에 붙이는 도구 (글꼴 서버 없이 한글 표시 가능)
  const addLabel = (l: MapLabel, className: string) => {
    const el = document.createElement('div'); // 이름표용 HTML 상자
    el.className = l.minor ? `${className} minor` : className; // 꾸미기는 style.css에서 (작은 지역은 minor 표시 추가)
    el.textContent = l.text; // 글자 넣기
    return new maplibregl.Marker({ element: el }).setLngLat(l.lngLat).addTo(map); // 지도에 붙이기
  };

  // 지도 로딩이 끝나면 레이어(그림 층)들을 준비
  // 'load'(지형 타일 등 외부 데이터까지 다 받은 뒤) 대신 'style.load'(스타일만 준비되면)에 레이어를 올림
  // → 외부 타일 서버가 느려도 시군구 · 영토가 먼저 그려짐
  const ready = new Promise<void>((resolve) => {
    map.once('style.load', () => {
      // ── 데이터 출처 ──
      map.addSource('context', { type: 'geojson', data: EMPTY }); // 주변국
      map.addSource('north', { type: 'geojson', data: EMPTY, promoteId: 'id' }); // 북한 (나중에 feature-state로 안개 · 특구 표시)
      map.addSource('regions', { type: 'geojson', data: EMPTY, promoteId: 'id', attribution: BOUNDARY_ATTRIBUTION }); // 시도 (경계 출처 표시)
      map.addSource('units', { type: 'geojson', data: EMPTY, promoteId: 'id' }); // 시군구
      map.addSource('territory', { type: 'geojson', data: EMPTY }); // 내 영토 (합쳐진 도형 하나)

      // ── 주변국 ──
      map.addLayer({ id: 'context-fill', type: 'fill', source: 'context', paint: { 'fill-color': '#DCD6CB' } }); // 주변국 = 지도 밖 색 (C안 --map-out)
      map.addLayer({ id: 'context-line', type: 'line', source: 'context', paint: { 'line-color': '#a0a0a0', 'line-width': 0.8 } }); // 회색 국경선

      // ── 북한 (별도 레이어) ──
      map.addLayer({ id: 'north-fill', type: 'fill', source: 'north', paint: { 'fill-color': '#cfcac0', 'fill-opacity': 0.9 } }); // 주변국보다 약간 진한 회색
      map.addLayer({ id: 'north-line', type: 'line', source: 'north', paint: { 'line-color': '#7a6f5f', 'line-width': 1.2, 'line-dasharray': [3, 2] } }); // 점선 (휴전선 느낌)

      // ── 시도 채우기 (재통합 후보면 연보라, 아니면 베이지) ──
      map.addLayer({ id: 'regions-fill', type: 'fill', source: 'regions', paint: { 'fill-color': byCandidate('#c9b3ec', '#d9cfbd') } });

      // ── 내 영토 채우기 (색은 setTerritory에서 바꿈) ──
      map.addLayer({ id: 'territory-fill', type: 'fill', source: 'territory', paint: { 'fill-color': '#4caf50', 'fill-opacity': 0.8 } });

      // ── 지형 음영 (DEM): 색 위에 그림자를 얹어서 산맥이 보이게 ──
      map.addLayer({
        id: 'hillshade', // 층 이름
        type: 'hillshade', // 지형 음영
        source: 'dem', // 고도 데이터
        paint: {
          'hillshade-exaggeration': 0.45, // 음영 강도 (0~1)
          'hillshade-shadow-color': 'rgba(40,30,20,0.55)', // 그림자 색 (반투명 갈색)
          'hillshade-highlight-color': 'rgba(255,255,255,0.25)', // 밝은 면 색 (반투명 흰색)
          'hillshade-accent-color': 'rgba(40,30,20,0.3)', // 골짜기 강조 색
        },
      });

      // ── 시군구: 투명 채우기(클릭 받기용) + 얇은 경계선 ──
      map.addLayer({ id: 'units-fill', type: 'fill', source: 'units', paint: { 'fill-color': '#000', 'fill-opacity': 0 } }); // 안 보이지만 클릭은 받음
      map.addLayer({ id: 'units-line', type: 'line', source: 'units', paint: { 'line-color': 'rgba(60,60,60,0.35)', 'line-width': 0.5 } }); // 얇은 선

      // ── 지도 모드 색칠 (여론 · 진짜 민심 · 사건 영향 · 산업): 기본 모드에서는 숨김 ──
      map.addLayer({
        id: 'units-data', type: 'fill', source: 'units', layout: { visibility: 'none' }, // 처음엔 숨김
        paint: {
          'fill-color': RAMP_COLORS.opinion as string, // 색 규칙 (모드마다 바꿈)
          'fill-opacity': ['case', ['==', ['feature-state', 'v'], null], 0.15, 0.85], // 값이 없는 곳(조사 안 한 곳 등)은 옅게
        },
      });

      // ── 읍면동 (5단계: 크게 확대하면 보임) ──
      map.addSource('dongs', { type: 'geojson', data: EMPTY, promoteId: 'id' }); // 읍면동 데이터 (확대 시 채움)
      map.addLayer({ id: 'dongs-fill', type: 'fill', source: 'dongs', minzoom: 9.5, paint: { 'fill-color': '#000', 'fill-opacity': 0 } }); // 클릭 받기용 (투명)
      map.addLayer({ id: 'dongs-score', type: 'fill', source: 'dongs', paint: { 'fill-color': ['interpolate', ['linear'], ['coalesce', ['feature-state', 's'], 0], 0, '#F1EEE7', 50, '#B9B2A5', 100, '#3B3832'], 'fill-opacity': ['case', ['boolean', ['feature-state', 'on'], false], 0.72, 0] } }); // 입지 분석 점수 (V-60, 중립 먹 단색 — 진할수록 적합)
      map.addLayer({ id: 'dongs-top', type: 'line', source: 'dongs', paint: { 'line-color': '#2B2A27', 'line-width': ['case', ['boolean', ['feature-state', 'top'], false], 3, 0] } }); // 추천 ①②③ 테두리
      map.addLayer({ id: 'dongs-line', type: 'line', source: 'dongs', minzoom: 9.5, paint: { 'line-color': 'rgba(43,42,39,0.35)', 'line-width': 0.6, 'line-dasharray': [2, 1] } }); // 점선 경계

      // ── 님비 피해 범위 (V-12): 주홍 빗금 느낌의 테두리 ──
      map.addLayer({
        id: 'units-harm', type: 'line', source: 'units', // 피해 범위 테두리
        paint: { 'line-color': '#c8402f', 'line-width': ['case', ['boolean', ['feature-state', 'harm'], false], 2.5, 0], 'line-dasharray': [1.5, 1] }, // 피해 지역만 주홍 점선
      });
      map.addLayer({
        id: 'units-harm-fill', type: 'fill', source: 'units', // 피해 범위 옅은 채우기
        paint: { 'fill-color': '#c8402f', 'fill-opacity': ['case', ['boolean', ['feature-state', 'harm'], false], 0.15, 0] }, // 피해 지역만 옅은 주홍
      });

      // ── 내 영역 하이라이트 (V-25) ──
      map.addImage('hatch', makeHatch()); // 빗금 무늬 그림 등록
      // 내 영역 밖은 살짝 어둡게 (권한 밖 표시, 채우기 색 대신 그림자만)
      map.addLayer({
        id: 'units-dim', type: 'fill', source: 'units', // 시군구마다 어둡게 덮기
        paint: { 'fill-color': '#CFC8BB', 'fill-opacity': ['case', ['boolean', ['feature-state', 'home'], false], 0, 0.35] }, // 내 영역 밖은 지도 밖 색으로 흐리게 (C안)
      });
      // 내 영역 옅은 빗금
      map.addLayer({
        id: 'units-home-hatch', type: 'fill', source: 'units', // 빗금 채우기
        paint: { 'fill-pattern': 'hatch', 'fill-opacity': 0 }, // (C안에서는 빗금 대신 테두리만 · 자리는 남겨 둠)
      });
      // 내 영역 빛나는 테두리 (넓고 흐린 선 = 빛 번짐)
      map.addLayer({
        id: 'units-home-glow', type: 'line', source: 'units', // 바깥 빛
        paint: { 'line-color': '#FFFFFF', 'line-width': ['case', ['boolean', ['feature-state', 'home'], false], 10, 0], 'line-opacity': 0.95 }, // 흰 후광 10px (어떤 데이터 색 위에서도 보이게)
      });

      // ── 시도 경계선 · 내 영토 국경선 ──
      map.addLayer({ id: 'regions-line', type: 'line', source: 'regions', paint: { 'line-color': '#6F695E', 'line-width': 1.8 } }); // 시도 선 (C안 구 경계 굵기)
      map.addLayer({ id: 'territory-line', type: 'line', source: 'territory', paint: { 'line-color': '#1f1f1f', 'line-width': 2.5 } }); // 영토 국경선 (굵게)

      // 내 영역 선명한 테두리 (국경선보다 위에 그려서 항상 보이게)
      map.addLayer({
        id: 'units-home-line', type: 'line', source: 'units', // 안쪽 선
        paint: { 'line-color': '#C9962B', 'line-width': ['case', ['boolean', ['feature-state', 'home'], false], 4.5, 0] }, // 금 테두리 4.5px (C안)
      });

      // ── 선택지 미리보기 (V-43): 오를 곳 = 진한 먹 테두리 · 내릴 곳 = 먹 빗금 ──
      map.addImage('hatch-meok', makeHatch([107, 102, 93])); // 먹 빗금 무늬
      map.addLayer({ id: 'units-pv-down', type: 'fill', source: 'units', paint: { 'fill-pattern': 'hatch-meok', 'fill-opacity': ['case', ['==', ['feature-state', 'pv'], -1], 0.9, 0] } }); // 내릴 곳 빗금
      map.addLayer({ id: 'units-pv-up', type: 'line', source: 'units', paint: { 'line-color': '#2B2A27', 'line-width': ['case', ['==', ['feature-state', 'pv'], 1], 3.5, 0] } }); // 오를 곳 테두리

      // ── 교통: 철도 노선 · 역 · 버스정류장 (실제 데이터 + 내 판의 변경분, engine/transit.ts) ──
      map.addSource('transit-lines', { type: 'geojson', data: EMPTY, attribution: options.transitAttribution }); // 노선 (출처 표시)
      map.addSource('transit-stations', { type: 'geojson', data: EMPTY }); // 역
      map.addSource('bus-stops', { type: 'geojson', data: EMPTY }); // 버스정류장 (크게 확대하면 채움)
      map.addLayer({ id: 'bus-stops', type: 'circle', source: 'bus-stops', minzoom: 12, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 1.6, 15, 3.2], 'circle-color': '#2F4A6D', 'circle-opacity': 0.85, 'circle-stroke-color': '#FFFFFF', 'circle-stroke-width': 0.7 } }); // 버스정류장 = 작은 쪽빛 점 (흰 테두리: 교통 모드의 진한 칸 위에서도 보이게)
      const lw = (a: number, b: number) => ['interpolate', ['linear'], ['zoom'], 5, a, 12, b] as ExpressionSpecification; // 확대할수록 굵게
      map.addLayer({ id: 'transit-rail', type: 'line', source: 'transit-lines', filter: ['all', ['==', ['get', 'kind'], 'rail'], ['==', ['get', 'status'], 'done']], layout: { 'line-cap': 'round' }, paint: { 'line-color': '#2B2A27', 'line-width': lw(1.6, 4) } }); // 철도 = 먹색 바탕
      map.addLayer({ id: 'transit-rail-dash', type: 'line', source: 'transit-lines', filter: ['all', ['==', ['get', 'kind'], 'rail'], ['==', ['get', 'status'], 'done']], paint: { 'line-color': '#FFFFFF', 'line-width': lw(0.7, 2), 'line-dasharray': [3, 3] } }); // 흰 마디 (철도 무늬)
      map.addLayer({ id: 'transit-metro', type: 'line', source: 'transit-lines', minzoom: 6, filter: ['all', ['==', ['get', 'kind'], 'metro'], ['==', ['get', 'status'], 'done']], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'color'], 'line-width': lw(0.7, 3.2), 'line-opacity': 0.85 } }); // 도시 · 광역철도 = 노선 색
      map.addLayer({ id: 'transit-build', type: 'line', source: 'transit-lines', filter: ['==', ['get', 'status'], 'build'], paint: { 'line-color': '#B08A2E', 'line-width': lw(2, 4.5), 'line-dasharray': [1.5, 1.2] } }); // 공사 중 구간 = 금색 점선
      map.addLayer({ id: 'transit-stations-metro', type: 'circle', source: 'transit-stations', minzoom: 10.5, filter: ['all', ['get', 'metro'], ['!', ['get', 'rail']]], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 10.5, ['case', ['>', ['get', 'lines'], 1], 2.6, 1.8], 14, ['case', ['>', ['get', 'lines'], 1], 6.5, 4.5]], 'circle-color': '#FFFFFF', 'circle-stroke-color': ['case', ['==', ['get', 'status'], 'build'], '#B08A2E', '#2B2A27'], 'circle-stroke-width': ['case', ['get', 'mine'], 2.5, 1.3] } }); // 도시철도역 (환승역은 크게, 내가 놓은 역은 금색 테두리)
      map.addLayer({ id: 'transit-stations-rail', type: 'circle', source: 'transit-stations', minzoom: 5.5, filter: ['get', 'rail'], paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5.5, 1.8, 9, 3, 13, 6], 'circle-color': '#FFFFFF', 'circle-stroke-color': '#2B2A27', 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 5.5, 1.2, 13, 2.6] } }); // 기차역 = 굵은 먹 테두리
      const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 8, className: 'station-pop' }); // 역 이름 풍선
      for (const layer of ['transit-stations-metro', 'transit-stations-rail']) {
        map.on('mouseenter', layer, (e) => { const p = e.features?.[0]?.properties as { name?: string; rail?: boolean; lines?: number; status?: string } | undefined; if (!p) return; popup.setLngLat(e.lngLat).setHTML(`<b>${p.name}</b> <small>${p.rail ? '기차역' : '도시철도역'}${(p.lines ?? 0) > 1 ? ` · 환승 ${p.lines}개 노선` : ''}${p.status === 'build' ? ' · 공사 중' : ''}</small>`).addTo(map); }); // 마우스 올리면 이름
        map.on('mouseleave', layer, () => popup.remove()); // 벗어나면 지우기
      }

      // ── 선택 강조: 소속 시도(파란 굵은 선) + 선택 시군구(노란 채우기 + 선) ──
      map.addLayer({
        id: 'regions-selected', type: 'line', source: 'regions', // 선택된 시도 테두리
        paint: { 'line-color': '#1e6fd9', 'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 3, 0] }, // 선택된 것만 3px
      });
      map.addLayer({
        id: 'units-selected-fill', type: 'fill', source: 'units', // 선택된 시군구 채우기
        paint: { 'fill-color': '#ffd400', 'fill-opacity': ['case', ['boolean', ['feature-state', 'selected'], false], 0.45, 0] }, // 선택된 것만 노란색
      });
      map.addLayer({
        id: 'units-selected-line', type: 'line', source: 'units', // 선택된 시군구 테두리
        paint: { 'line-color': '#b38f00', 'line-width': ['case', ['boolean', ['feature-state', 'selected'], false], 2, 0] }, // 선택된 것만 2px
      });

      // 시군구 위에 마우스를 올리면 손가락 모양 커서
      map.on('mouseenter', 'units-fill', () => (map.getCanvas().style.cursor = 'pointer'));
      // 시군구에서 벗어나면 기본 커서
      map.on('mouseleave', 'units-fill', () => (map.getCanvas().style.cursor = ''));

      resolve(); // 준비 완료 신호
    });
  });

  new ResizeObserver(() => map.resize()).observe(container); // 지도 상자 크기가 바뀌면 다시 그림 (화면 크기 변경 · 서랍 열고 닫기)

  return {
    ready, // 준비 신호

    setContext(fc, labels) {
      (map.getSource('context') as GeoJSONSource).setData(fc); // 주변국 데이터 교체
      contextMarkers.forEach((m) => m.remove()); // 기존 주변국 이름표 지우기
      contextMarkers = labels.map((l) => addLabel(l, 'context-label')); // 새 주변국 이름표 붙이기
    },

    setNorth(fc) {
      (map.getSource('north') as GeoJSONSource).setData(fc); // 북한 데이터 교체
    },

    setRegions(fc) {
      (map.getSource('regions') as GeoJSONSource).setData(fc); // 시도 데이터 교체
    },

    setUnits(fc, labels) {
      (map.getSource('units') as GeoJSONSource).setData(fc); // 시군구 데이터 교체
      unitMarkers.forEach((m) => m.remove()); // 기존 시군구 이름표 지우기
      unitMarkers = labels.map((l) => addLabel(l, 'unit-label')); // 새 시군구 이름표 붙이기
    },

    setLabels(labels) {
      regionMarkers.forEach((m) => m.remove()); // 기존 이름표 지우기
      regionMarkers = labels.map((l) => addLabel(l, 'region-label')); // 새 시도 이름표 붙이기
    },

    setTerritory(shape, color) {
      (map.getSource('territory') as GeoJSONSource).setData(shape ?? EMPTY); // 영토 도형 교체
      map.setPaintProperty('territory-fill', 'fill-color', color); // 영토 색 교체
    },

    setCandidates(ids) {
      for (const id of prevCandidates) map.setFeatureState({ source: 'regions', id }, { candidate: false }); // 이전 강조 끄기
      for (const id of ids) map.setFeatureState({ source: 'regions', id }, { candidate: true }); // 새 후보 강조 켜기
      prevCandidates = ids; // 다음에 끌 수 있게 기억
    },

    setSelection(unitId, regionId) {
      if (prevSelection.unit) map.setFeatureState({ source: 'units', id: prevSelection.unit }, { selected: false }); // 이전 시군구 선택 해제
      if (prevSelection.region) map.setFeatureState({ source: 'regions', id: prevSelection.region }, { selected: false }); // 이전 시도 선택 해제
      if (unitId) map.setFeatureState({ source: 'units', id: unitId }, { selected: true }); // 새 시군구 선택
      if (regionId) map.setFeatureState({ source: 'regions', id: regionId }, { selected: true }); // 새 시도 선택
      prevSelection = { unit: unitId, region: regionId }; // 다음에 해제할 수 있게 기억
    },

    setHome(unitIds) {
      for (const id of prevHome) map.setFeatureState({ source: 'units', id }, { home: false }); // 이전 내 영역 해제
      for (const id of unitIds) map.setFeatureState({ source: 'units', id }, { home: true }); // 새 내 영역 표시
      prevHome = unitIds; // 다음에 해제할 수 있게 기억
    },

    flyTo(lngLat, zoom) {
      map.flyTo({ center: lngLat, zoom, duration: 1200 }); // 1.2초 동안 부드럽게 이동 · 확대
    },

    setUnitValues(values, ramp) {
      for (const id of prevValues) map.setFeatureState({ source: 'units', id }, { v: null }); // 이전 값 지우기
      if (!values) {
        map.setLayoutProperty('units-data', 'visibility', 'none'); // 기본 모드: 색칠 숨김
        prevValues = []; // 기록 비우기
        return; // 끝
      }
      map.setPaintProperty('units-data', 'fill-color', RAMP_COLORS[ramp] as string); // 이 모드의 색 규칙
      for (const [id, v] of Object.entries(values)) map.setFeatureState({ source: 'units', id }, { v }); // 시군구마다 값 넣기
      prevValues = Object.keys(values); // 다음에 지울 수 있게 기억
      map.setLayoutProperty('units-data', 'visibility', 'visible'); // 색칠 보이기
    },

    setHarm(unitIds) {
      for (const id of prevHarm) map.setFeatureState({ source: 'units', id }, { harm: false }); // 이전 피해 범위 해제
      for (const id of unitIds) map.setFeatureState({ source: 'units', id }, { harm: true }); // 새 피해 범위 표시
      prevHarm = unitIds; // 기억
    },

    setMarkers(list) {
      markerObjs.forEach((m) => m.remove()); // 기존 표시 지우기
      markerObjs = list.map((mk) => {
        const el = document.createElement('div'); // 표시용 HTML 상자
        el.className = `mk-${mk.kind}`; // 사업 = 쪽빛 핀 · 현수막 · 사건 '!' · 미리보기 ▲▼ (style.css)
        el.textContent = mk.text; // 글자
        if (mk.sub) { const s = document.createElement('small'); s.textContent = mk.sub; el.appendChild(s); } // 작은 글 (남은 턴)
        if (mk.delay) el.style.animationDelay = `${mk.delay}ms`; // 늦게 나타남 (거리만큼)
        if (mk.title) el.title = mk.title; // 마우스 올리면 설명
        if (mk.onClick) el.addEventListener('click', (ev) => { ev.stopPropagation(); mk.onClick!(); }); // 누르면 실행 (지도 클릭으로 번지지 않게)
        return new maplibregl.Marker({ element: el }).setLngLat(mk.lngLat).addTo(map); // 지도에 붙이기
      });
    },

    setTransit(lines, stations) {
      (map.getSource('transit-lines') as GeoJSONSource).setData(lines); // 노선
      (map.getSource('transit-stations') as GeoJSONSource).setData(stations); // 역
    },

    setTransitLayer(group, on) {
      const ids = { rail: ['transit-rail', 'transit-rail-dash', 'transit-stations-rail'], metro: ['transit-metro', 'transit-build', 'transit-stations-metro'], bus: ['bus-stops'] }[group]; // 층 묶음
      ids.forEach((id) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); }); // 보이기 · 숨기기
    },

    setBusStops(fc) {
      (map.getSource('bus-stops') as GeoJSONSource).setData(fc); // 버스정류장
    },

    setDongs(fc) {
      (map.getSource('dongs') as GeoJSONSource).setData(fc); // 읍면동 데이터 넣기
    },

    setDongScores(scores, top = []) {
      for (const id of prevScore) map.setFeatureState({ source: 'dongs', id }, { on: false, top: false }); // 이전 점수 끄기
      prevScore = scores ? Object.keys(scores) : []; // 기억
      if (scores) { map.moveLayer('dongs-score'); map.moveLayer('dongs-top'); } // 맨 위로 (내 지역 빗금 · 시군구 칠 위에 보이게)
      for (const [id, s] of Object.entries(scores ?? {})) map.setFeatureState({ source: 'dongs', id }, { on: true, s, top: top.includes(id) }); // 점수 · 추천 테두리
    },

    setDongLabels(labels) {
      dongMarkers.forEach((m) => m.remove()); // 기존 이름표 지우기
      dongMarkers = labels.map((l) => addLabel(l, 'dong-label')); // 새 이름표 붙이기
    },

    setPicking(on) {
      container.classList.toggle('picking', on); // 위치 고르기 모드 표시 (커서 바뀜)
    },

    onZoom(handler) {
      map.on('zoomend', () => handler(map.getZoom())); // 확대/축소가 끝날 때마다
    },

    setRightInset(px, center) {
      map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: px }, ...(center ? { center } : {}), duration: 280 }); // 여백을 바꾸면 지도 "가운데"가 남은 빈 곳 가운데로 (0.28초)
    },

    setPreview(up, down) {
      for (const id of prevPreview) map.setFeatureState({ source: 'units', id }, { pv: 0 }); // 이전 미리보기 끄기
      for (const id of up) map.setFeatureState({ source: 'units', id }, { pv: 1 }); // 오를 곳
      for (const id of down) map.setFeatureState({ source: 'units', id }, { pv: -1 }); // 내릴 곳
      prevPreview = [...up, ...down]; // 기억
    },

    onAnyClick(handler) {
      map.on('click', () => handler()); // 지도 아무 곳이나 누르면
    },

    setBasemap(kind) {
      const p = BASEMAP_PAINT[kind]; // 이 배경에 맞는 그림 설정
      map.setLayoutProperty('satellite', 'visibility', kind === 'satellite' ? 'visible' : 'none'); // 위성 사진 보이기/숨기기
      map.setLayoutProperty('hillshade', 'visibility', p.hillshade ? 'visible' : 'none'); // 지형 음영 보이기/숨기기
      map.setPaintProperty('regions-fill', 'fill-opacity', byCandidate(0.55, p.regionOpacity)); // 후보는 위성에서도 보이게 0.55
      map.setPaintProperty('regions-fill', 'fill-color', byCandidate(p.candidateColor, '#d9cfbd')); // 후보 색
      map.setPaintProperty('territory-fill', 'fill-opacity', p.territoryOpacity); // 영토 투명도
      map.setPaintProperty('regions-line', 'line-color', p.lineColor); // 시도 경계선 색
      map.setPaintProperty('units-line', 'line-color', p.unitLine); // 시군구 경계선 색
      map.setPaintProperty('context-fill', 'fill-opacity', p.contextOpacity); // 주변국 채우기 (위성일 땐 투명 → 사진이 보임)
      map.setPaintProperty('context-line', 'line-color', p.contextLine); // 주변국 국경선 색
      map.setPaintProperty('north-fill', 'fill-opacity', kind === 'satellite' ? 0.15 : 0.9); // 북한 채우기 (위성일 땐 거의 투명)
      container.classList.toggle('satellite', kind === 'satellite'); // 이름표 꾸미기 전환용 표시
    },

    onUnitClick(handler) {
      map.on('click', 'units-fill', (e) => {
        const id = e.features?.[0]?.properties?.id; // 클릭한 시군구 코드 꺼내기
        const dong = map.getZoom() >= 9.5 ? map.queryRenderedFeatures(e.point, { layers: ['dongs-fill'] })[0]?.properties?.id : null; // 크게 확대했으면 읍면동도
        if (typeof id === 'string') handler(id, typeof dong === 'string' ? dong : null, [e.lngLat.lng, e.lngLat.lat]); // 코드가 있으면 등록된 함수 실행 (누른 자리도)
      });
    },
  };
}
