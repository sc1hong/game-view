// ─────────────────────────────────────────────
// scripts/build-pop.mjs  (npm run build:pop)
// 인구 데이터 가공: data-raw/pop/ 원본 → engine/data/pop.json (원본은 저장소에 안 올림)
//   원본: 행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수 (공공데이터포털, 이용허락범위 제한 없음, 2026-11-30)
//   결과: 읍면동 · 시군구마다 [총인구, 청년(20 ~ 39세), 고령(65세 이상)] — 인구 모드 · 청년 · 고령 5단계(G-53) · 득표율 인구 가중 · 입지 분석
// ─────────────────────────────────────────────

// 필요한 도구 가져오기
import fs from 'node:fs'; // 파일 읽기 · 쓰기

const SRC = 'data-raw/pop/dong-age-202611.csv'; // 원본
const OUT = 'engine/data/pop.json'; // 결과
const dongTopo = JSON.parse(fs.readFileSync('engine/data/korea-dong.topo.json', 'utf8')); // 읍면동 경계 (코드 → 시군구)
const sggOf = new Map(dongTopo.objects.dong.geometries.map((g) => [g.properties.code, g.properties.sgg])); // 읍면동 코드 → 시군구 코드

const text = new TextDecoder('euc-kr').decode(fs.readFileSync(SRC)); // 원본 (EUC-KR)
const rows = text.split(/\r?\n/).filter(Boolean).map((l) => l.split(',')); // 줄 → 칸
const head = rows[0]; // 칸 이름
const col = (name) => head.indexOf(name); // 칸 번호 찾기
const ages = (from, to) => head.map((h, i) => [h, i]).filter(([h]) => { const m = /^(\d+)세/.exec(h); const a = m ? Number(m[1]) : h.startsWith('100세') ? 100 : -1; return a >= from && a <= to; }).map(([, i]) => i); // 나이 칸들 (남 · 여 모두)
const youthCols = ages(20, 39), oldCols = ages(65, 200); // 청년 · 고령 칸
const sum = (r, cols) => cols.reduce((s, i) => s + (Number(r[i]) || 0), 0); // 칸 합

const dong = {}, sgg = {}; // 결과
let matched = 0; // 경계와 코드가 맞는 동 수
for (const r of rows.slice(1)) {
  const code = r[col('행정기관코드')]; // 10자리 코드
  const total = Number(r[col('계')]) || 0; // 총인구
  if (!code || !total || code.endsWith('00000000')) continue; // 시도 · 합계 줄 빼기
  const v = [total, sum(r, youthCols), sum(r, oldCols)]; // [총인구, 청년, 고령]
  dong[code] = v; // 읍면동
  const s = sggOf.get(code); // 소속 시군구 (경계 데이터 기준)
  if (s) { matched++; const a = (sgg[s] ??= [0, 0, 0]); a[0] += v[0]; a[1] += v[1]; a[2] += v[2]; } // 시군구 합
}
fs.writeFileSync(OUT, JSON.stringify({ source: '행정안전부_지역별(행정동) 성별 연령별 주민등록 인구수 (공공데이터포털, 2026-11-30)', fields: ['총인구', '청년 20 ~ 39세', '고령 65세 이상'], dong, sgg })); // 저장
const all = Object.values(sgg).reduce((s, v) => s + v[0], 0); // 전국 합 (경계에 맞은 것)
console.log(`읍면동 ${Object.keys(dong).length}곳 (경계와 맞음 ${matched}) · 시군구 ${Object.keys(sgg).length}곳 · 인구 합 ${all.toLocaleString()}명`);
