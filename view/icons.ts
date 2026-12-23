// ─────────────────────────────────────────────
// view/icons.ts
// 선 아이콘 한 벌 (V-56: 메뉴 · 지도 모드 · 선택지 흔적 꼬리표)
//   결정은 Tabler Icons (MIT) — 내려받기 허락 전까지는 같은 문법(24 × 24 · 선 굵기 2 · 둥근 끝)으로 그린 임시 아이콘
//   Tabler로 바꿀 때는 이 파일의 경로만 교체하면 됨 (쓰는 곳은 ICON[이름]만 부름)
// ─────────────────────────────────────────────

// SVG 감싸기 (currentColor = 글자색을 따라감)
const svg = (d: string) => `<svg class="ic" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

// 아이콘 모음
export const ICON: Record<string, string> = {
  region: svg('<path d="M12 21s-6-5.5-6-10a6 6 0 1 1 12 0c0 4.5-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>'), // 지역 (위치 핀)
  progress: svg('<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2"/>'), // 진행 (체크 목록)
  news: svg('<path d="M4 6h13v12a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v9a2 2 0 0 1-2 2"/><path d="M7 9h7M7 13h7M7 17h4"/>'), // 신문
  faction: svg('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14a5 5 0 0 1 5 5"/>'), // 사단 (사람들)
  chronicle: svg('<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/><path d="M4 4v4h4"/>'), // 연대기 (되돌아 보는 시계)
  complaints: svg('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z"/><path d="M10 21h4"/>'), // 민원 (종)
  settings: svg('<circle cx="12" cy="12" r="3"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>'), // 설정 (톱니)
  base: svg('<path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3z"/><path d="M9 4v13M15 7v13"/>'), // 기본 지도
  poll: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'), // 여론 (막대)
  pop: svg('<circle cx="8" cy="7" r="3"/><circle cx="17" cy="9" r="2"/><path d="M2 20a6 6 0 0 1 12 0M14 20a4 4 0 0 1 8 0"/>'), // 인구
  transit: svg('<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M9 17l-2 4M15 17l2 4"/><circle cx="9" cy="14" r=".8"/><circle cx="15" cy="14" r=".8"/>'), // 교통 (전철)
  industry: svg('<path d="M3 21V11l5 3V11l5 3V7l8 4v10z"/><path d="M7 18h2M12 18h2M17 18h2"/>'), // 산업 (공장)
  land: svg('<path d="M12 3l5 8h-3l4 6H6l4-6H7z"/><path d="M12 17v4"/>'), // 땅 (나무 · 녹지)
  spread: svg('<path d="M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/><path d="M3 18c2-3 4-3 6 0s4 3 6 0 4-3 6 0" opacity=".5"/>'), // 민원 번짐 (물결)
  move: svg('<path d="M4 17c4-8 10-10 16-10"/><path d="M16 4l4 3-3 4"/>'), // 이사 (휘어진 화살표)
  banner: svg('<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>'), // 현수막 (깃발)
  build: svg('<path d="M4 21V9l8-5 8 5v12"/><path d="M9 21v-6h6v6"/>'), // 건물 생김
  landchg: svg('<path d="M3 18h18"/><path d="M6 18v-4l3-3 3 3v4M14 18v-7l3-3 3 3v7"/>'), // 땅 바뀜
};
