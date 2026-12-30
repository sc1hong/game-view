// ─────────────────────────────────────────────
// core/traces.ts
// 지도 흔적 (G-56 ③ · V-52): "모든 대응 선택지는 지도 흔적 1종을 가진다" (R-04 강화)
//   매 턴 흔적 = 움직임 (잠깐 떴다 사라짐): 민원 번짐 · 이사 화살표 · 현수막 · 시설 · 땅 색 · 민심
//   선택지 칩에 작은 아이콘으로 미리 보여 주고, 고르면 그 지역 지도 위에 잠깐 뜬다
//   흔적 종류는 대응의 효과 · 이름 · 늦게 오는 결과 글로 고른다 (임시 규칙, 사건 틀에 직접 적으면 그게 우선)
// ─────────────────────────────────────────────

// 필요한 타입 · 데이터 가져오기
import type { Decision, DecisionOption } from './sim-types';
import { CATALOG } from './catalog';

// 흔적 하나
export interface Trace {
  kind: 'spread' | 'move' | 'banner' | 'build' | 'land' | 'mood'; // 종류
  icon: string; // 지도 · 칩 아이콘
  label: string; // 이름 (칩에 마우스를 올리면)
}

// 흔적 종류표
const T: Record<Trace['kind'], Trace> = {
  spread: { kind: 'spread', icon: '〰', label: '민원 번짐 — 불만이 이웃으로 퍼짐' },
  move: { kind: 'move', icon: '➜', label: '이사 화살표 — 사람이 들어오거나 떠남' },
  banner: { kind: 'banner', icon: '🚩', label: '현수막 — 반발 · 집회' },
  build: { kind: 'build', icon: '🏗', label: '시설 · 공사 — 지도에 건물이 생김' },
  land: { kind: 'land', icon: '▦', label: '땅 색 — 녹지 ↔ 개발지' },
  mood: { kind: 'mood', icon: '✦', label: '민심 색 — 그 지역 여론 색이 바뀜' },
};

// 대응 하나 → 흔적 (d = 그 대응이 속한 안건)
export function traceOf(d: Decision, o: DecisionOption): Trace {
  const later = CATALOG.find((t) => t.id === d.catalogId)?.responses.find((r) => r.id === o.id)?.later?.text ?? ''; // 늦게 오는 결과 글
  const text = `${o.label} ${later}`; // 판정할 글
  if (o.id === 'none' || (o.fx?.fuel ?? 0) > 0) return T.spread; // 무대응 · 불만을 키움 → 민원 번짐
  if (/이사|떠나|떠났|유출|이주|정착|귀농|유입|빈집/.test(text)) return T.move; // 사람이 움직임
  if (/녹지|공원|숲|환경|개발|아파트|철거|매립|재개발/.test(text)) return T.land; // 땅이 바뀜
  const refuse = /보류|거절|포기|재검토|다른 구로|이전 요구|반대/.test(o.label); // 짓지 않는 쪽 대응
  if (!refuse && (d.kind === 'siting' || /시설|건립|설치|유치|공장|센터|주차장|병원|기숙사|쉼터|대피|선별진료소|인프라/.test(text))) return T.build; // 건물이 생김
  if ((o.fx?.support ?? 0) < 0 || /반대|농성|시위|강행|파업|규탄|집회/.test(text)) return T.banner; // 반발
  return T.mood; // 그 밖 = 민심 색
}
