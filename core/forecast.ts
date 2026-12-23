// ─────────────────────────────────────────────
// core/forecast.ts
// 앞을 내다보기 (V-47 · G-49): 결재 안건 하나 → 선택지마다 1수 · 2수 · 3수 가지를 만든다
//   1수 = 바로 오는 효과 (숫자 칩) / 2수 = 늦게 오는 결과 (범위만) / 3수 = 그다음 (흐림) / 그 너머 = ???
//   측근이 강조하는 가지(hot)는 측근 조언(issues.ts tips)과 같은 선택지
// ※ G-49 정식 설계 전 임시: 사건 틀의 '늦게 오는 결과'와 안건 종류별 규칙으로 만든 예시 나무
//   측근 세 속성의 역할 (G-49 · sjlee 2026-12-23 확정):
//     경험 레벨 = 깊이 (가장 노련한 측근 레벨 3 이상 → 3수, 아니면 2수, 그 너머는 ???)
//     능력 = 정확도 (평균 능력이 낮을수록 2수 범위가 넓어짐)
//     충성 = 정직함 (충성 50 미만 측근은 자기가 미는 가지의 숫자를 부풀림 — G-43)
// ─────────────────────────────────────────────

// 필요한 타입 · 데이터 가져오기
import type { Decision } from './sim-types';
import { CATALOG } from './catalog';
import type { Aide } from './progress';

// 측근이 나무를 읽어 주는 방식
export interface Reading {
  depth: 2 | 3; // 깊이 (경험 레벨)
  blur: number; // 범위 넓힘 배율 1 ~ 2 (능력)
  bias: Record<string, number>; // 측근 이름 첫 글자 → 부풀림 (충성)
}

// 측근들 → 읽기 방식
export function readingOf(aides: Aide[]): Reading {
  const lv = Math.max(0, ...aides.map((a) => a.level ?? 1)); // 가장 노련한 측근 레벨
  const ab = aides.length ? aides.reduce((s, a) => s + (a.ability ?? 50), 0) / aides.length : 50; // 평균 능력
  const bias: Record<string, number> = {}; // 부풀림
  aides.forEach((a) => { if (a.loyalty < 50) bias[a.name.slice(0, 1)] = Math.ceil((50 - a.loyalty) / 10); }); // 충성 45 → +1, 30 → +2
  return { depth: lv >= 3 ? 3 : 2, blur: 1 + (100 - ab) / 100, bias }; // 능력 70 → 범위 ×1.3
}

// 나무의 노드 하나
export interface ForecastNode {
  id: string; // 노드 ID
  step: 0 | 1 | 2 | 3; // 0 = 지금 선택, 1 · 2 · 3수
  title: string; // 짧은 제목
  chips: { text: string; gain: boolean }[]; // 숫자 칩 (1수 = 숫자, 2수 = 범위)
  parent: string | null; // 부모 노드 ID
  hot: string | null; // 이 가지를 강조하는 측근 (이름 첫 글자)
}

// 부호 붙이기
const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
// 범위 글 (예: −3~0)
const range = (a: number, b: number) => `${sign(Math.min(a, b))}~${sign(Math.max(a, b))}`;

// 안건 종류별 2수 · 3수 (사건 틀이 아닌 안건용)
const KIND: Record<string, [string, string, number][]> = {
  'accident:open': [['비판은 이번 턴에 끝남', '숨기지 않는 사람이라는 평', 0]],
  'accident:hide': [['몇 턴 뒤 드러남', '다른 일까지 의심받음', -12], ['끝까지 안 드러남', '조직 안에 빚이 남음', 0]],
  'shortcut:rush': [['완공이 빨라짐', '테이프 커팅 공적', 3], ['부실 사고 위험', '공적이 책임으로 바뀜', -10]],
  'shortcut:normal': [['예정대로 완공', '공을 후임과 나눔', 1]],
  'protest:talk': [['불만이 조금 풀림', '다음 시위 문턱 ↑', 3]],
  'protest:crack': [['당장은 조용', '말 못한 불만이 쌓임', -2], ['더 크게 다시 터짐', '억압의 역설', -8]],
  'protest:wait': [['불만이 그대로', '이웃으로 번질 수 있음', -3]],
};

// 나무 만들기 (reading = 측근이 읽어 주는 방식, aides = 측근 이름 [조언1, 조언2])
export function buildForecast(d: Decision, reading: Reading, aides: string[]): ForecastNode[] {
  const { depth, blur, bias } = reading; // 깊이 · 정확도 · 정직함
  const tmpl = CATALOG.find((t) => t.id === d.catalogId); // 사건 틀
  const opts = [...d.options.filter((o) => o.id !== 'none').slice(0, 3), ...d.options.filter((o) => o.id === 'none')]; // 선택지 최대 3개 + 무대응
  // 측근이 강조하는 선택지 (issues.ts의 조언과 같은 규칙: 측근1 = 두 번째 대응, 측근2 = 첫 번째 대응)
  const hotOf: Record<string, string> = {};
  if (aides[0] && opts[1]) hotOf[opts[1].id] = aides[0].slice(0, 1); // 측근 1의 가지
  if (aides[1] && opts[0]) hotOf[opts[0].id] = aides[1].slice(0, 1); // 측근 2의 가지
  const out: ForecastNode[] = []; // 노드 모으기
  opts.forEach((o, i) => {
    const hot = hotOf[o.id] ?? null; // 강조 측근
    const fx = o.fx ?? {}; // 예상 효과
    const s = fx.support ?? 0; // 지지 예상
    out.push({ id: `o${i}`, step: 0, title: o.label, chips: [], parent: null, hot }); // 지금 선택
    // 1수: 바로 오는 효과 (숫자)
    const t1 = o.id === 'none' ? '민원 쌓임' : s > 0 ? '여론이 반김' : s < 0 ? '반발이 생김' : (fx.org ?? 0) > 0 ? '조직이 힘을 얻음' : '조용히 지나감';
    const c1 = [...(s ? [{ text: `지지 ${sign(s)}`, gain: s > 0 }] : []), ...(fx.funds ? [{ text: `자금 ${sign(fx.funds)}만`, gain: fx.funds > 0 }] : []), ...(fx.fuel ? [{ text: `민원 ${sign(fx.fuel)}`, gain: fx.fuel < 0 }] : [])].slice(0, 2); // 칩 최대 2개
    out.push({ id: `o${i}a`, step: 1, title: t1, chips: c1, parent: `o${i}`, hot });
    // 2수 · 3수: 사건 틀의 늦게 오는 결과 → 없으면 안건 종류별 규칙 → 없으면 일반 규칙
    const later = tmpl?.responses.find((r) => r.id === o.id)?.later; // 늦게 오는 결과
    const rules: [string, string, number][] = later ? [[later.text.replace(/[.。]$/, '').slice(0, 18), '다음 선거 이 지역 표', later.support]]
      : KIND[`${d.kind}:${o.id}`] ?? (o.id === 'none' ? [['사건이 커짐', '라이벌이 선점', -3]] : s >= 0 ? [['여론이 따라옴', '같은 선택을 기대받음', 2], ['반대쪽 서운함', '작은 반대 모임', -1]] : [['반대 기류 남음', '다음 사건 문턱 ↓', -2]]); // 규칙
    rules.forEach((r, k) => {
      const up = hot && bias[hot] && r[2] ? bias[hot] : 0; // 충성 낮은 측근이 미는 가지 → 부풀림
      const lo = Math.round(r[2] * (1 + 0.4 * blur)) + up, hi = Math.round(r[2] * (1 - 0.4 * blur)) + up; // 범위 (2수는 범위만, 능력이 낮으면 넓게)
      out.push({ id: `o${i}b${k}`, step: 2, title: r[0], chips: r[2] ? [{ text: `지지 ${range(lo, hi)}`, gain: r[2] > 0 }] : [], parent: `o${i}a`, hot: k === 0 ? hot : null }); // 2수
      if (depth >= 3) out.push({ id: `o${i}c${k}`, step: 3, title: r[1], chips: [], parent: `o${i}b${k}`, hot: null }); // 3수 (흐림)
    });
  });
  return out; // 나무
}
