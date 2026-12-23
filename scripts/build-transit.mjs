// ─────────────────────────────────────────────
// scripts/build-transit.mjs  (npm run build:transit)
// 교통 데이터 가공: data-raw/transit/ 원본 → engine/data/ 가벼운 JSON (원본은 저장소에 안 올림)
//   ① OpenStreetMap 철도 노선 (Overpass, ODbL) → 노선(역 순서 · 색) + 역
//   ② 한국철도공사_역 위치 정보 (공공데이터포털, 이용허락범위 제한 없음) → 기차역 보충
//   ③ 국토교통부_전국 버스정류장 위치정보 (공공데이터포털, 이용허락범위 제한 없음) → 시군구 · 읍면동별 정류장 수 + 확대용 점
//   점이 어느 시군구 · 읍면동 안인지는 경계 데이터(admdongkor)로 직접 판정 (점-다각형 포함 검사)
//   결과: engine/data/transit.json (역 · 노선) · bus-density.json (정류장 수) · bus-stops.json (시군구별 정류장 점)
// ─────────────────────────────────────────────

// 필요한 도구 가져오기
import fs from 'node:fs'; // 파일 읽기 · 쓰기
import { feature } from 'topojson-client'; // TopoJSON → GeoJSON

const RAW = 'data-raw/transit/'; // 원본 폴더
const OUT = 'engine/data/'; // 결과 폴더

// ── 경계 데이터 + 점-다각형 포함 검사 ──
const admin = JSON.parse(fs.readFileSync(OUT + 'korea-admin.topo.json', 'utf8')); // 시도 · 시군구
const dongTopo = JSON.parse(fs.readFileSync(OUT + 'korea-dong.topo.json', 'utf8')); // 읍면동
const sggFeats = feature(admin, admin.objects.sigungu).features; // 시군구 도형 256
const dongFeats = feature(dongTopo, dongTopo.objects.dong).features; // 읍면동 도형 3,559

// 도형 → 다각형 목록 (다각형 = 고리 목록, 첫 고리 = 바깥, 나머지 = 구멍)
const polysOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
// 도형의 경계 상자
function bboxOf(polys) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; // 서 · 남 · 동 · 북
  for (const p of polys) for (const [x, y] of p[0]) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  return [a, b, c, d];
}
// 고리 안에 점이 있나 (반직선 교차 수)
function inRing(x, y, ring) {
  let inside = false; // 홀수 번 교차하면 안
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j]; // 변의 두 끝
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside; // 교차
  }
  return inside;
}
// 다각형들 안에 점이 있나 (구멍 제외)
const inPolys = (x, y, polys) => polys.some((p) => inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h)));
// 찾기 도구 만들기 (경계 상자로 먼저 거르고 정밀 검사)
function locator(feats, idKey) {
  const items = feats.map((f) => { const polys = polysOf(f.geometry); return { id: f.properties[idKey], sgg: f.properties.sgg, polys, box: bboxOf(polys) }; }); // 미리 계산
  return (x, y, filter) => items.find((it) => (!filter || filter(it)) && x >= it.box[0] && x <= it.box[2] && y >= it.box[1] && y <= it.box[3] && inPolys(x, y, it.polys)) ?? null; // 첫 번째로 들어가는 도형
}
const findSgg = locator(sggFeats, 'sgg'); // 점 → 시군구
const findDong = locator(dongFeats, 'code'); // 점 → 읍면동

// 다각형 면적 (km², 위도에 따라 경도를 줄인 평면 근사)
function areaKm2(polys) {
  let a = 0; // 합계
  for (const p of polys) p.forEach((ring, k) => { let s = 0; const lat0 = ring[0][1] * Math.PI / 180; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[j][0] - ring[i][0]) * Math.cos(lat0) * (ring[j][1] + ring[i][1]); a += (k === 0 ? 1 : -1) * Math.abs(s / 2); }); // 바깥 고리 − 구멍
  return Math.round(a * 111.32 * 111.32 * 100) / 100; // 도² → km²
}

// 두 점 사이 거리 (미터, 짧은 거리용 근사)
const dist = (a, b) => { const k = Math.cos(((a[1] + b[1]) / 2) * Math.PI / 180); return Math.hypot((a[0] - b[0]) * k, a[1] - b[1]) * 111320; };
// 소수 자리 줄이기 (용량)
const r5 = (v) => Math.round(v * 1e5) / 1e5;

// ── ① OSM 철도 노선 ──
const osm = JSON.parse(fs.readFileSync(RAW + 'osm-rail-routes.json', 'utf8')); // Overpass 결과
const nodes = new Map(osm.elements.filter((e) => e.type === 'node').map((n) => [n.id, n])); // 정류 지점
const rels = osm.elements.filter((e) => e.type === 'relation'); // 노선 (방향마다 따로)

const stations = []; // 역 목록 { name, lon, lat, kinds:Set, lines:Set, sgg, dong }
// 역 찾기 또는 새로 만들기 (같은 이름 · 가까우면 같은 역: OSM은 방향마다 정류 지점이 따로 있음)
function stationFor(name, lon, lat, kind, near = 600) {
  const s = stations.find((x) => (x.name === name || x.name.replace(/역$/, '') === name.replace(/역$/, '')) && dist([x.lon, x.lat], [lon, lat]) < near); // 같은 역
  if (s) { s.kinds.add(kind); return s; } // 기존 역에 종류 추가
  const loc = findSgg(lon, lat); // 시군구
  const st = { name, lon: r5(lon), lat: r5(lat), kinds: new Set([kind]), lines: new Set(), sgg: loc?.id ?? null, dong: loc ? findDong(lon, lat, (it) => it.sgg === loc.id)?.id ?? null : null }; // 새 역
  stations.push(st); // 추가
  return st;
}

// 노선 종류: 도시철도 · 광역전철(metro) / 일반 · 고속철도(rail)
const kindOf = (t) => (t.route === 'train' && t.service !== 'commuter' ? 'rail' : 'metro');
// 노선 묶음 이름 (방향 · 행선지 떼기): "수인·분당선: 고색 → 왕십리" → "수인·분당선"
const baseName = (t) => (t.name ?? t.ref ?? '').split(':')[0].replace(/\s*\([^)]*\)\s*$/, '').trim();

const groups = new Map(); // 묶음 이름 → 가장 역이 많은 방향 노선
for (const r of rels) {
  const stops = r.members.filter((m) => m.type === 'node' && m.role.startsWith('stop')).map((m) => nodes.get(m.ref)).filter((n) => n && n.tags?.name); // 정류 지점 (이름 있는 것)
  if (stops.length < 2) continue; // 역 순서가 없는 노선은 건너뜀 (기차역은 ②로 보충)
  const inKorea = stops.filter((n) => findSgg(n.lon, n.lat)).length; // 한국 안 정류 지점 수
  if (inKorea / stops.length < 0.6) continue; // 대부분 한국 밖(일본 후쿠오카 등)이면 빼기
  const key = `${kindOf(r.tags)}|${baseName(r.tags)}`; // 묶음
  const prev = groups.get(key); // 이미 있는 방향
  if (!prev || stops.length > prev.stops.length) groups.set(key, { tags: r.tags, stops }); // 역이 더 많은 방향을 대표로
}

const KIND_COLOR = { metro: '#6E675C', rail: '#2B2A27' }; // 색이 없는 노선의 기본색
const lines = [...groups.values()].sort((a, b) => baseName(a.tags).localeCompare(baseName(b.tags), 'ko')).map((g, i) => {
  const kind = kindOf(g.tags); // 종류
  const id = `LN-${String(i + 1).padStart(3, '0')}`; // 노선 ID
  const order = []; // 역 순서 (같은 역이 연달아 나오면 한 번만)
  for (const n of g.stops) {
    if (!findSgg(n.lon, n.lat)) continue; // 한국 밖 정류 지점은 빼기
    const st = stationFor(n.tags.name, n.lon, n.lat, kind); // 역
    st.lines.add(id); // 이 역을 지나는 노선
    if (order[order.length - 1] !== st) order.push(st); // 순서
  }
  return { id, name: baseName(g.tags), short: g.tags.ref ?? '', kind, color: g.tags.colour ?? KIND_COLOR[kind], operator: g.tags.operator ?? '', order }; // 노선
}).filter((l) => l.order.length >= (l.kind === 'rail' ? 5 : 2)); // 역 2개 이상 (일반 · 고속철도는 OSM에 일부 역만 있는 노선이 많아 5개 이상만 — 나머지 기차역은 점으로만)

// ── ② 코레일 역 위치 (기차역 보충) ──
const korail = new TextDecoder('euc-kr').decode(fs.readFileSync(RAW + 'korail-stations.csv')).split(/\r?\n/).slice(1).filter(Boolean); // 지역본부,역명,위도,경도,출입구 개수
let addedRail = 0; // 새로 더한 기차역 수
for (const row of korail) {
  const [, name, lat, lon] = row.split(','); // 칸 나누기
  const x = Number(lon), y = Number(lat); // 좌표
  if (!name || !Number.isFinite(x) || !Number.isFinite(y) || !findSgg(x, y)) continue; // 잘못된 줄 · 한국 밖
  const before = stations.length; // 새로 생겼는지 보려고
  stationFor(name, x, y, 'rail', 1200); // 가까운 같은 이름 역이 있으면 '기차역' 종류만 더함
  if (stations.length > before) addedRail++; // 새 역
}

// 역 ID 정하기 (경도 · 위도 순 → 같은 데이터면 같은 ID)
stations.sort((a, b) => a.lon - b.lon || a.lat - b.lat);
stations.forEach((s, i) => (s.id = `ST-${String(i + 1).padStart(4, '0')}`));
const transit = {
  source: 'OpenStreetMap contributors (ODbL) · 한국철도공사_역 위치 정보 (공공데이터포털)', // 출처
  stations: stations.filter((s) => s.sgg).map((s) => ({ id: s.id, name: s.name, lon: s.lon, lat: s.lat, unit: s.sgg, dong: s.dong, kinds: [...s.kinds].sort(), lines: [...s.lines].sort() })), // 역
  lines: lines.map((l) => ({ id: l.id, name: l.name, short: l.short, kind: l.kind, color: l.color, operator: l.operator, stations: l.order.map((s) => s.id) })), // 노선 (역 순서)
};
fs.writeFileSync(OUT + 'transit.json', JSON.stringify(transit)); // 저장
console.log(`역 ${transit.stations.length} (기차역 보충 ${addedRail}) · 노선 ${transit.lines.length} (도시 · 광역 ${transit.lines.filter((l) => l.kind === 'metro').length} · 철도 ${transit.lines.filter((l) => l.kind === 'rail').length})`);

// ── ③ 버스정류장 ──
const bus = new TextDecoder('euc-kr').decode(fs.readFileSync(RAW + 'bus-stops.csv')).split(/\r?\n/).slice(1).filter(Boolean); // 정류장번호,정류장명,위도,경도,…
const bySgg = {}, byDong = {}, points = {}; // 시군구별 수 · 읍면동별 수 · 시군구별 점
let outside = 0; // 경계 밖 (바다 위 좌표 등)
for (const row of bus) {
  const c = row.split(','); // 칸 (정류장명에 쉼표가 들어간 경우는 거의 없음)
  const y = Number(c[2]), x = Number(c[3]); // 위도 · 경도
  if (!Number.isFinite(x) || !Number.isFinite(y)) continue; // 잘못된 줄
  const s = findSgg(x, y); // 시군구
  if (!s) { outside++; continue; } // 경계 밖
  bySgg[s.id] = (bySgg[s.id] ?? 0) + 1; // 시군구 수
  const d = findDong(x, y, (it) => it.sgg === s.id); // 읍면동
  if (d) byDong[d.id] = (byDong[d.id] ?? 0) + 1; // 읍면동 수
  (points[s.id] ??= []).push([Math.round(x * 1e4) / 1e4, Math.round(y * 1e4) / 1e4]); // 확대용 점 (약 10m 정밀도)
}
const area = Object.fromEntries(sggFeats.map((f) => [f.properties.sgg, areaKm2(polysOf(f.geometry))])); // 시군구 면적 (km²)
const dongArea = Object.fromEntries(dongFeats.map((f) => [f.properties.code, areaKm2(polysOf(f.geometry))])); // 읍면동 면적
fs.writeFileSync(OUT + 'bus-density.json', JSON.stringify({ source: '국토교통부_전국 버스정류장 위치정보 (공공데이터포털, 2026-11-09)', bySgg, byDong, area, dongArea })); // 정류장 수 + 면적 (밀도 = 수 ÷ 면적)
fs.writeFileSync(OUT + 'bus-stops.json', JSON.stringify(points)); // 확대용 점 (지도에서 크게 확대할 때만 불러옴)
console.log(`버스정류장 ${bus.length} · 시군구 ${Object.keys(bySgg).length}곳 · 읍면동 ${Object.keys(byDong).length}곳 · 경계 밖 ${outside}`);
