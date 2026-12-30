// ─────────────────────────────────────────────
// core/newsfill.ts
// 기사 칸 채우기 (P-32 · docs/research/news-style.md 3장): "어디 · 무엇 · 얼마 · 누가 반대하나"가 첫 두 문장에
//   {구} 내 시군구 · {동} 읍면동 · {이웃구} 인접 시군구 · {시설} {동} + 시설 종류 · {금액} 규모 표 범위 안 값
//   {액} 제목용 짧은 금액 (예: 240억) · {인원} 동 인구 × 비율(불만 연료에 비례) · {인물} "{소속} {성}모({나이})씨" (가상 인물)
//   칸 바로 뒤 조사(이/가 · 을/를 · 은/는 · 과/와)는 fillJosa가 받침에 맞춰 고름
// ─────────────────────────────────────────────

// 필요한 타입 · 도구 가져오기
import type { Sim, SimContext } from './sim-types';
import { fillJosa } from './josa';

// 기사 칸 재료 (사건 틀에 적음)
export interface NewsSpec {
  money?: [number, number]; // {금액} 범위 (억 원, 0.2 = 2천만 원) — 4장 규모 표 (임시값)
  facility?: string; // {시설} 종류 (예: '행정복지센터' → "청라3동 행정복지센터")
  speaker?: string; // {인물} 소속 (예: '입주자대표회장') — 없으면 '주민'
  quote?: string; // 인용 한 문장 (신문 1면 · 기사 보기에만, 예: "{인물}은 '20년을 참았는데 또 우리냐'고 말했다.")
}

// 흔한 성 20개 (가상 인물용)
const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '전', '홍'];

// 금액 글 (억 원 → "120억 원" · "1,200억 원" · "3천만 원", 끝자리 반올림)
export function moneyText(eok: number): string {
  if (eok < 1) return `${Math.max(1, Math.round(eok * 10))}천만 원`; // 1억 미만 = 천만 원 단위
  const r = eok >= 100 ? Math.round(eok / 10) * 10 : eok >= 10 ? Math.round(eok) : Math.round(eok * 10) / 10; // 100억 넘으면 10억 단위
  return `${r.toLocaleString()}억 원`; // 억 원
}

// 인원 글 (반올림: "40여 명" · "300여 명" · "1,200명")
export function peopleText(n: number): string {
  if (n < 100) return `${Math.max(1, Math.round(n / 10)) * 10}여 명`; // 십 단위
  if (n < 1000) return `${Math.round(n / 100) * 100}여 명`; // 백 단위
  return `${(Math.round(n / 100) * 100).toLocaleString()}명`; // 천 넘으면 백 단위 반올림
}

// 칸 값 만들기 (unit = 시군구, dong = 읍면동 {id, name}, spec = 사건 틀 재료)
export function makeSlots(sim: Sim, ctx: SimContext, unit: string, dong: { id: string; name: string } | undefined, spec: NewsSpec, random: () => number): Record<string, string> {
  const gu = ctx.unitName(unit).split(' ').pop()!; // 짧은 시군구 이름 (예: 서구)
  const dongName = dong?.name ?? gu; // 동 이름 (없으면 구 이름)
  const nbs = ctx.unitNeighbors(unit); // 인접 시군구
  const nb = nbs.length ? ctx.unitName(nbs[Math.floor(random() * nbs.length)]).split(' ').pop()! : '이웃 구'; // 이웃구 하나
  const [lo, hi] = spec.money ?? [1, 5]; // 금액 범위 (억 원)
  const money = moneyText(lo + (hi - lo) * random()); // 금액 (범위 안 무작위)
  const pop = dong && ctx.dongPop ? ctx.dongPop(dong.id) : 0; // 동 인구 (행안부, 없으면 0)
  const fuel = sim.opinion[unit]?.fuel ?? 30; // 불만 연료 (클수록 많이 모임)
  const ratio = 0.002 + (fuel / 100) * 0.01; // 모이는 비율 (0.2 ~ 1.2%)
  const people = peopleText(pop ? pop * ratio : 100 + random() * 400); // 인원 (인구 없으면 100 ~ 500)
  const surname = SURNAMES[Math.floor(random() * SURNAMES.length)]; // 성
  const age = 30 + Math.floor(random() * 41); // 나이 30 ~ 70
  const who = `${spec.speaker ?? `${dongName} 주민`} ${surname}모(${age})씨`; // 인물 (가상)
  return { 구: gu, place: gu, 동: dongName, 이웃구: nb, 시설: spec.facility ? `${dongName} ${spec.facility}` : `${dongName} 행정복지센터`, 금액: money, 액: money.replace(/ 원$/, ''), 인원: people, 인물: who }; // 칸 값
}

// 글 안의 칸을 모두 채우기 (조사 자동)
export function fillSlots(text: string, slots: Record<string, string>): string {
  return Object.entries(slots).reduce((s, [k, v]) => fillJosa(s, k, v), text); // 칸마다 fillJosa
}
