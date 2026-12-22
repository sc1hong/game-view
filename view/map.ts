// ─────────────────────────────────────────────
// view/map.ts
// 지도 그리기 (MapLibre GL JS 사용, 2D)
// 다른 코드는 아래 MapView 기능 목록만 사용한다
// → 3D나 게임엔진으로 바꿀 때는 MapView 기능만 똑같이 만들어 주면 된다
// ─────────────────────────────────────────────

// MapLibre 지도 라이브러리 (무료, 오픈소스)
import maplibregl, { type GeoJSONSource, type StyleSpecification } from 'maplibre-gl';
// MapLibre 기본 화면 스타일 (확대/축소 버튼 모양 등)
import 'maplibre-gl/dist/maplibre-gl.css';
// GeoJSON 타입
import type { Feature, FeatureCollection, Geometry } from 'geojson';

// 배경 지도 종류: 민무늬 / 위성(정사영상)
export type Basemap = 'plain' | 'satellite';

// 지도 위 이름표 하나
export interface MapLabel {
  id: string; // 지역 ID
  text: string; // 표시할 글자
  lngLat: [number, number]; // 경도, 위도
  minor?: boolean; // true면 멀리서 볼 때 숨김
}

// 이 확대 단계보다 멀리서 보면 작은 지역 이름표를 숨김
const MINOR_LABEL_ZOOM = 6.5;

// 지도 화면이 제공하는 기능 목록 (지도 라이브러리와 상관없는 약속)
export interface MapView {
  ready: Promise<void>; // 지도 준비가 끝나면 완료되는 신호
  setContext(fc: FeatureCollection, labels: MapLabel[]): void; // 주변국 배경 그리기 (클릭 안 됨)
  setRegions(fc: FeatureCollection<Geometry, { id: string }>): void; // 전체 지역 그리기
  setLabels(labels: MapLabel[]): void; // 지역 이름표 그리기
  setTerritory(shape: Feature | null, color: string): void; // 내 영토 그리기 (색 포함)
  setCandidates(ids: string[]): void; // 통합 후보(이웃) 지역 강조
  setBasemap(kind: Basemap): void; // 배경 지도 바꾸기
  onRegionClick(handler: (id: string) => void): void; // 지역 클릭 시 실행할 함수 등록
}

// 지도 화면을 만들 때 넘기는 설정
export interface MapOptions {
  center: [number, number]; // 처음 보는 위치 (경도, 위도)
  zoom: number; // 처음 확대 정도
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

// 배경 지도별로 바뀌는 그림 설정 (위성일 때는 사진이 보이도록 색을 옅게)
const BASEMAP_PAINT: Record<Basemap, { regionOpacity: number; territoryOpacity: number; lineColor: string; candidateColor: string; contextOpacity: number; contextLine: string }> = {
  plain: { regionOpacity: 1, territoryOpacity: 0.85, lineColor: '#8a8a8a', candidateColor: '#c9b3ec', contextOpacity: 1, contextLine: '#a0a0a0' }, // 민무늬: 진하게
  satellite: { regionOpacity: 0, territoryOpacity: 0.35, lineColor: '#ffffff', candidateColor: '#b48ef0', contextOpacity: 0, contextLine: '#dddddd' }, // 위성: 옅게, 흰 경계선
};

// 기본 스타일: 바다색 배경 + 위성 사진 층(처음엔 숨김)
const STYLE: StyleSpecification = {
  version: 8, // MapLibre 스타일 버전 (항상 8)
  sources: {
    satellite: { type: 'raster', tiles: SATELLITE.tiles, tileSize: 256, attribution: SATELLITE.attribution, maxzoom: SATELLITE.maxzoom }, // 위성 사진 출처
  },
  layers: [
    { id: 'ocean', type: 'background', paint: { 'background-color': '#b9d6e8' } }, // 바다색 배경
    { id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } }, // 위성 사진 층 (처음엔 숨김)
  ],
};

// MapLibre로 MapView 만들기
export function createMapView(container: HTMLElement, options: MapOptions): MapView {
  const map = new maplibregl.Map({
    container, // 지도를 넣을 HTML 상자
    style: STYLE, // 위에서 만든 스타일
    center: options.center, // 처음 보는 위치
    zoom: options.zoom, // 처음 확대 정도
    renderWorldCopies: false, // 세계지도를 옆으로 반복해서 그리지 않음
  });
  map.addControl(new maplibregl.NavigationControl(), 'top-left'); // 확대/축소 버튼 추가

  // 확대 정도에 따라 작은 지역 이름표 숨기기/보이기
  const updateZoomClass = () => container.classList.toggle('zoomed-out', map.getZoom() < MINOR_LABEL_ZOOM); // 멀리서 보면 zoomed-out 표시
  map.on('zoom', updateZoomClass); // 확대/축소할 때마다 확인
  updateZoomClass(); // 처음 한 번 확인

  let prevCandidates: string[] = []; // 이전에 강조했던 후보 (강조 해제용)
  let markers: maplibregl.Marker[] = []; // 지금 지도에 붙어 있는 시도 이름표들
  let contextMarkers: maplibregl.Marker[] = []; // 지금 지도에 붙어 있는 주변국 이름표들

  // 이름표(HTML 상자)를 지도에 붙이는 도구 (글꼴 서버 없이 한글 표시 가능)
  const addLabel = (l: MapLabel, className: string) => {
    const el = document.createElement('div'); // 이름표용 HTML 상자
    el.className = l.minor ? `${className} minor` : className; // 꾸미기는 style.css에서 (작은 지역은 minor 표시 추가)
    el.textContent = l.text; // 글자 넣기
    return new maplibregl.Marker({ element: el }).setLngLat(l.lngLat).addTo(map); // 지도에 붙이기
  };

  // 지도 로딩이 끝나면 레이어(그림 층)들을 준비
  const ready = new Promise<void>((resolve) => {
    map.on('load', () => {
      // 데이터 출처 0: 주변국 배경
      map.addSource('context', { type: 'geojson', data: EMPTY });
      // 데이터 출처 1: 모든 지역 (promoteId = 속성 id를 지역 구분 번호로 사용)
      map.addSource('regions', { type: 'geojson', data: EMPTY, promoteId: 'id' });

      // 층 0-a: 주변국 채우기 (회색, 게임 대상이 아님을 표시)
      map.addLayer({
        id: 'context-fill', // 층 이름
        type: 'fill', // 면 채우기
        source: 'context', // 데이터 출처
        paint: { 'fill-color': '#d9d6cf' }, // 옅은 회색
      });
      // 층 0-b: 주변국 국경선
      map.addLayer({
        id: 'context-line', // 층 이름
        type: 'line', // 선
        source: 'context', // 데이터 출처
        paint: { 'line-color': '#a0a0a0', 'line-width': 0.8 }, // 회색 선
      });
      // 데이터 출처 2: 내 영토 (합쳐진 도형 하나)
      map.addSource('territory', { type: 'geojson', data: EMPTY });

      // 층 1: 지역 채우기 (후보 지역이면 연보라색, 아니면 베이지색)
      // 내 영토 색(빨강~노랑~초록)과 헷갈리지 않게 후보는 보라 계열 사용
      map.addLayer({
        id: 'regions-fill', // 층 이름
        type: 'fill', // 면 채우기
        source: 'regions', // 데이터 출처
        paint: {
          'fill-color': ['case', ['boolean', ['feature-state', 'candidate'], false], '#c9b3ec', '#ece6d6'], // 후보 여부로 색 결정
        },
      });
      // 층 2: 내 영토 채우기 (색은 setTerritory에서 바꿈)
      map.addLayer({
        id: 'territory-fill', // 층 이름
        type: 'fill', // 면 채우기
        source: 'territory', // 데이터 출처
        paint: { 'fill-color': '#4caf50', 'fill-opacity': 0.85 }, // 기본 초록, 약간 투명
      });
      // 층 3: 지역 경계선 (영토 색 위에 보이도록 영토 채우기 다음에 그림)
      map.addLayer({
        id: 'regions-line', // 층 이름
        type: 'line', // 선
        source: 'regions', // 데이터 출처
        paint: { 'line-color': '#8a8a8a', 'line-width': 0.8 }, // 회색 얇은 선
      });
      // 층 4: 내 영토 국경선 (굵게)
      map.addLayer({
        id: 'territory-line', // 층 이름
        type: 'line', // 선
        source: 'territory', // 데이터 출처
        paint: { 'line-color': '#1f1f1f', 'line-width': 2.5 }, // 검정 굵은 선
      });

      // 지역 위에 마우스를 올리면 손가락 모양 커서
      map.on('mouseenter', 'regions-fill', () => (map.getCanvas().style.cursor = 'pointer'));
      // 지역에서 벗어나면 기본 커서
      map.on('mouseleave', 'regions-fill', () => (map.getCanvas().style.cursor = ''));

      resolve(); // 준비 완료 신호
    });
  });

  return {
    ready, // 준비 신호

    setRegions(fc) {
      (map.getSource('regions') as GeoJSONSource).setData(fc); // 지역 데이터 교체
    },

    setContext(fc, labels) {
      (map.getSource('context') as GeoJSONSource).setData(fc); // 주변국 데이터 교체
      contextMarkers.forEach((m) => m.remove()); // 기존 주변국 이름표 지우기
      contextMarkers = labels.map((l) => addLabel(l, 'context-label')); // 새 주변국 이름표 붙이기
    },

    setLabels(labels) {
      markers.forEach((m) => m.remove()); // 기존 이름표 지우기
      markers = labels.map((l) => addLabel(l, 'region-label')); // 새 시도 이름표 붙이기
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

    setBasemap(kind) {
      const p = BASEMAP_PAINT[kind]; // 이 배경에 맞는 그림 설정
      map.setLayoutProperty('satellite', 'visibility', kind === 'satellite' ? 'visible' : 'none'); // 위성 사진 보이기/숨기기
      // 후보 지역은 위성일 때도 보이게: 후보면 투명도 0.55, 아니면 배경 설정값
      map.setPaintProperty('regions-fill', 'fill-opacity', ['case', ['boolean', ['feature-state', 'candidate'], false], 0.55, p.regionOpacity]);
      map.setPaintProperty('regions-fill', 'fill-color', ['case', ['boolean', ['feature-state', 'candidate'], false], p.candidateColor, '#ece6d6']); // 후보 색
      map.setPaintProperty('territory-fill', 'fill-opacity', p.territoryOpacity); // 영토 투명도
      map.setPaintProperty('regions-line', 'line-color', p.lineColor); // 경계선 색
      map.setPaintProperty('context-fill', 'fill-opacity', p.contextOpacity); // 주변국 채우기 (위성일 땐 투명 → 사진이 보임)
      map.setPaintProperty('context-line', 'line-color', p.contextLine); // 주변국 국경선 색
      container.classList.toggle('satellite', kind === 'satellite'); // 이름표 꾸미기 전환용 표시
    },

    onRegionClick(handler) {
      map.on('click', 'regions-fill', (e) => {
        const id = e.features?.[0]?.properties?.id; // 클릭한 지역의 ID 꺼내기
        if (typeof id === 'string') handler(id); // ID가 있으면 등록된 함수 실행
      });
    },
  };
}
