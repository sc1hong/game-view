// ─────────────────────────────────────────────
// core/unlocks.ts
// 단계적 공개 (평가 round 1 · A2 · A3 / V-55, 허브 종합 2026-12-23 — G-19 턴 시간표 대신)
//   1턴 화면은 15개 요소만: 위 띠(지역 · 자리 / 지지율 + 목표선 / 자금 / 날짜 / 다음 턴) · 메뉴 3(진행 · 신문 · 설정)
//   · 왼쪽(캐릭터 / 안건 1건 / 대응 2개 / 측근 말풍선) · 지도(금 테두리 · 모드 기본 · 여론 · 사건 표시)
//   나머지는 "그 요소가 필요한 일이 처음 생길 때" 열림 + 안전장치(계기가 안 와도 늦어도 정해진 턴에) · 한 턴에 최대 2개
//   열릴 때 측근 한마디 + 테두리 반짝 + 메뉴 '새' 점 (view)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Sim } from './sim-types';

// 열리는 요소
export type Feature = 'plan' | 'region' | 'complaints' | 'traces' | 'trueTab' | 'modes' | 'chronicle' | 'stats2' | 'agenda3' | 'faction';

// 요소 규칙: 계기(조건) · 안전장치 턴 · 측근 한마디
const RULES: { id: Feature; when: (sim: Sim) => boolean; by: number; say: string }[] = [
  { id: 'plan', when: (s) => s.chronicle.some((e) => e.kind === 'decision'), by: 1, say: '첫 결재 잘하셨습니다. 이제 올해 꼭 할 일을 정해 두시죠.' }, // 첫 결재 끝 → 올해의 과제
  { id: 'region', when: (s) => s.track.poll.length >= 2 && s.track.poll.at(-1) !== s.track.poll.at(-2), by: 3, say: '지지율이 움직였습니다. 지역 현황에서 무엇이 바뀌었는지 보세요.' }, // 첫 숫자 변화 → 지역 메뉴
  { id: 'complaints', when: (s) => s.nation.turn >= 2 && s.progress.complaints.length > 0, by: 4, say: '민원이 들어오기 시작했습니다. 쌓이기 전에 살피셔야 합니다.' }, // 첫 민원 → 민원 메뉴
  { id: 'traces', when: (s) => !!s.yearPlan?.placed || s.decisions.some((d) => d.kind === 'siting'), by: 3, say: '고르는 대응마다 지도에 흔적이 남습니다. 선택지 꼬리표를 보세요.' }, // 첫 시설 입지 → 흔적 꼬리표 · 님비 반경
  { id: 'trueTab', when: (s) => Object.values(s.opinion).some((o) => o.surveyed), by: 6, say: '조사한 곳은 진짜 민심이 보입니다. 여론 지도에 탭이 생겼습니다.' }, // 첫 여론조사 → 조사한 민심 탭
  { id: 'modes', when: (s) => !!s.transit || s.decisions.some((d) => d.icon === '🌐'), by: 3, say: '지도를 교통 · 산업으로도 볼 수 있습니다. 오른쪽 모드 버튼을 눌러 보세요.' }, // 교통 · 산업 사건 → 지도 모드 더
  { id: 'chronicle', when: (s) => !!s.yearReport, by: 5, say: '한 해가 지났습니다. 연대기에서 지난 결정이 어떻게 이어졌는지 되짚어 보세요.' }, // 1년차 결산 → 연대기
  { id: 'stats2', when: (s) => s.nation.turn >= 5, by: 5, say: '2년차입니다. 조직력과 신념도 이제 챙기셔야 합니다.' }, // 2년차 → 조직력 · 신념 지표
  { id: 'agenda3', when: (s) => s.nation.turn >= 5, by: 5, say: '이제 한 분기에 안건이 세 건까지 올라옵니다.' }, // 2년차 → 안건 최대 3건
  { id: 'faction', when: (s) => s.progress.aides.length > 2, by: 5, say: '사단 메뉴가 열렸습니다. 측근들의 경험과 충성을 살피세요.' }, // 첫 사단원 → 사단 메뉴 (안전장치 2년차)
];

// 이미 열렸나
export const isOpen = (sim: Sim, f: Feature) => (sim.unlocked ?? ALL_FOR_OLD_SAVES).includes(f);
// 옛 세이브(unlocked 칸 없음)는 다 열린 것으로
const ALL_FOR_OLD_SAVES: Feature[] = RULES.map((r) => r.id);

// 새로 열 것 고르기 (계기 또는 안전장치 턴, 한 번에 최대 2개). 반환: 열린 요소와 측근 한마디
export function stepUnlocks(sim: Sim): { id: Feature; say: string }[] {
  const open = (sim.unlocked ??= []); // 열린 목록
  const fresh = RULES.filter((r) => !open.includes(r.id) && (r.when(sim) || sim.nation.turn >= r.by)).slice(0, 2); // 새로 열 것 (최대 2)
  fresh.forEach((r) => open.push(r.id)); // 열기
  return fresh.map((r) => ({ id: r.id, say: r.say })); // 알림
}
