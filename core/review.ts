// ─────────────────────────────────────────────
// core/review.ts
// 검토 카드 문장 (G-60 · V-58): 선택지를 눌러도 잠기지 않고 살펴본 뒤 [이걸로 결재]
//   ① 좋아질 수 있는 점 · ② 나빠질 수 있는 점 = 효과(fx)에서 큰 것부터 2 ~ 3줄, 틀 "[누가]은 [무엇]이 [방향]질 수 있다 — [근거]"
//   ③ 우리 지역 근거 = 지역 현황 숫자 1개 인용 (인구 · 청년 비율 · 버스정류장 등, main이 ctx.localFacts로 넘김)
//   ④ 늦게 올 위험 = 숨은 청구서(later)가 있을 때만 흐린 어미 "~라는 말도 있다" — 측근 능력이 낮으면 '?'
//   ⑤ 측근 한마디 (충성 낮으면 부풀림, G-43) · ⑥ 이 안건이 나에게 온 이유 한 줄
//   같은 문장이 연달아 나오지 않게 틀 3종을 안건 · 선택지마다 돌려 씀
//   규칙(core)만 — 그리기는 view/review.ts
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext, Decision } from './sim-types';
import { CATALOG } from './catalog';
import { withJosa } from './josa'; // 받침에 맞는 조사

// 검토 카드 내용
export interface Review {
  good: string[]; // 좋아질 수 있는 점
  bad: string[]; // 나빠질 수 있는 점
  risk?: string; // 늦게 올 위험 (흐린 어미, 없으면 빈칸)
  aide?: { who: string; text: string }; // 측근 한마디
  why: string; // 이 안건이 나에게 온 이유
}

// 짧은 문자열 해시 (틀 고르기, 같은 안건 · 선택지는 늘 같은 틀)
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
// 틀 하나 고르기
const pickFrame = (frames: string[], key: string) => frames[hash(key) % frames.length];

// 동 이름 (안건 설명 앞 "📍 ○○동 ·"에서)
const dongOf = (d: Decision) => /^📍\s*(.+?) · /.exec(d.desc)?.[1] ?? '우리 동네';

// 검토 카드 만들기 (optId = 살펴보는 선택지)
export function reviewOf(sim: Sim, ctx: SimContext, d: Decision, optId: string): Review {
  const o = d.options.find((x) => x.id === optId)!; // 선택지
  const fx = o.fx ?? {}; // 효과
  const key = d.id + o.id; // 틀 고르기 열쇠
  const dong = dongOf(d); // 동 이름
  const obj = CATALOG.find((t) => t.id === d.catalogId)?.object ?? '이번 일'; // 사건 대상 (예: 소각장 증설 — 장단 문장에 넣음, 평가 round 3)
  const facts = d.unit && ctx.localFacts ? ctx.localFacts(d.unit) : []; // 지역 현황 숫자 (예: "인구 48만 명")
  const fact = (i: number) => (facts.length ? ` — ${facts[i % facts.length]}` : ''); // 근거 붙이기
  const good: [number, string][] = [], bad: [number, string][] = []; // [크기, 문장]
  // 지지
  if ((fx.support ?? 0) > 0) good.push([fx.support! * 2, pickFrame([`${dong} 주민 지지가 오를 수 있다`, `${dong}에서 '말이 통한다'는 평이 돌 수 있다`, `${dong} 표심이 내 쪽으로 기울 수 있다`], key) + fact(0)]);
  if ((fx.support ?? 0) < 0) bad.push([-fx.support! * 2, pickFrame([`${dong} 주민 지지가 빠질 수 있다`, `${dong}에서 '우리 편이 아니다'라는 말이 나올 수 있다`, `${dong} 표심이 등을 돌릴 수 있다`], key) + fact(0)]);
  // 불만 연료
  if ((fx.fuel ?? 0) < 0) good.push([-fx.fuel!, `쌓인 불만이 가라앉을 수 있다${fact(1)}`]);
  if ((fx.fuel ?? 0) > 0) bad.push([fx.fuel!, pickFrame(['불만이 쌓여 민원 · 집회로 번질 수 있다', '주민 단톡방이 들끓을 수 있다', '다음 분기 민원이 늘 수 있다'], key)]);
  // 자금 · 조직 · 언론
  if ((fx.funds ?? 0) < 0) bad.push([-fx.funds! / 100, `${obj} 준비에 정치 자금 ${(-fx.funds!).toLocaleString()}만 원이 묶인다`]);
  if ((fx.funds ?? 0) > 0) good.push([fx.funds! / 100, `자금 ${fx.funds!.toLocaleString()}만 원이 들어온다`]);
  if ((fx.org ?? 0) > 0) good.push([fx.org!, `${obj}에 함께 나선 주민 모임이 내 조직으로 남을 수 있다`]);
  if ((fx.org ?? 0) < 0) bad.push([-fx.org!, `보좌진이 ${obj}에 묶여 다른 민원이 밀릴 수 있다`]);
  if ((fx.press ?? 0) > 0) good.push([fx.press!, `지역 신문이 ${obj} 대응을 '발 빠른 구의원'으로 다룰 수 있다`]);
  if ((fx.press ?? 0) < 0) bad.push([-fx.press!, `${withJosa(obj, '를')} 두고 '구의원이 뭘 했나'라는 기사가 나올 수 있다`]);
  // 기조
  if (o.stance === 'fit' || o.stance === 'fit2') good.push([1.5, '내 기조와 맞아 신념이 굳어진다']);
  if (o.stance === 'clash') bad.push([1.5, '기조와 어긋나 지지층이 실망할 수 있다']);
  if (o.id === 'none') bad.push([1, '아무것도 안 한 것도 기록에 남는다']);
  const top = (a: [number, string][]) => a.sort((x, y) => y[0] - x[0]).slice(0, 3).map(([, s]) => s); // 큰 것부터 3줄
  // 늦게 올 위험 (숨은 청구서)
  const later = CATALOG.find((t) => t.id === d.catalogId)?.responses.find((r) => r.id === o.id)?.later; // 숨은 청구서
  const aides = sim.progress.aides; // 측근들
  const best = Math.max(0, ...aides.map((a) => a.ability ?? 50)); // 가장 유능한 측근 능력
  const risk = later ? (best >= 55 ? `몇 분기 뒤 뒤탈이 있을 수 있다는 말도 있다` : '뒤탈이 있을지는 — ? (측근 능력이 모자라 모름)') : undefined; // 능력 낮으면 '?'
  // 측근 한마디 (선택지 순서대로 측근을 돌림, 충성 낮으면 부풀림)
  const idx = Math.max(0, d.options.indexOf(o)); // 선택지 번호
  const a = aides.length ? aides[idx % aides.length] : undefined; // 말하는 측근
  const sure = a && a.loyalty < 50 ? '틀림없습니다. ' : ''; // 부풀림 (G-43)
  const text = o.id === 'none' ? '미루면 상대가 먼저 나설 수 있습니다.' : (fx.support ?? 0) >= 3 ? `${sure}표는 이쪽이 많습니다.` : (fx.funds ?? 0) < -200 ? `${sure}돈이 꽤 듭니다. 효과가 그만큼일지는 모르겠습니다.` : (fx.support ?? 0) < 0 ? '당장은 욕을 먹겠지만 원칙은 섭니다.' : `${sure}무난한 수입니다. 크게 잃을 건 없습니다.`; // 성향 대신 효과 기준 (임시)
  // 이 안건이 나에게 온 이유
  const home = sim.progress.player.homeUnits; // 내 지역
  const t = CATALOG.find((x) => x.id === d.catalogId); // 사건 틀
  const why = d.required ? '연말 예산 표결 — 구의원이면 누구나 표결해야 합니다.'
    : d.title.startsWith('내 결정이 부른') ? '내가 앞서 내린 결정이 부른 일이라 올라왔습니다.'
    : t?.shock ? '전국 충격이라 모든 지역이 대응해야 합니다.'
    : t?.foreign ? '우리 지역 산업과 이어진 해외 소식이라 올라왔습니다.'
    : d.unit && !home.includes(d.unit) ? `이웃 ${ctx.unitName(d.unit).split(' ').pop()} 일이지만 우리 구로 번질 수 있어 올라왔습니다.`
    : dong === '우리 동네' ? '우리 구에서 생긴 일이라 올라왔습니다.' : `우리 구 ${dong}에서 생긴 일이라 올라왔습니다.`; // 이유 한 줄
  if (!good.length && !bad.length && o.hint && o.hint !== '—') good.push([1, o.hint]); // 숫자가 없는 안건 (공기 단축 등) = 선택지 설명으로
  return { good: top(good), bad: top(bad), risk, aide: a ? { who: `${a.name} · ${a.role}`, text } : undefined, why }; // 검토 카드
}
