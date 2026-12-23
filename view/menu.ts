// ─────────────────────────────────────────────
// view/menu.ts
// 맨 왼쪽 세로 아이콘 메뉴 띠 + 지도 아래 지도 모드 버튼 줄
// ※ 2단계에서는 자리만: 누르면 "준비 중" 알림만 뜬다. 항목은 기능이 생기면 채운다
// ─────────────────────────────────────────────

// 색 5단계 (범례 칸 · 칸 경계의 문턱 숫자)
import { INK5, STEPS } from './ramp';

// 메뉴 항목 하나
export interface MenuItem {
  id: string; // 구분용 ID
  icon: string; // 아이콘 (시안처럼 지금은 글자 한 자 · 이모지, 나중에 디자인 아이콘으로 교체)
  label: string; // 마우스를 올리면 보이는 이름
}

// 맨 왼쪽 메뉴 항목 (승진하면 항목이 늘어나는 구조 → 배열에 추가만 하면 됨)
export const MENU_ITEMS: MenuItem[] = [
  { id: 'map', icon: '지', label: '지도' }, // 지도 (기본 화면)
  { id: 'region', icon: '역', label: '지역 현황' }, // 지역 현황 서랍 (V-46: 메뉴 두 번째, 왼쪽 패널 자리를 대신함)
  { id: 'progress', icon: '진', label: '진행 (목표 · 사업 · 안건 · 민원)' }, // 진행 서랍 (V-42: 평소엔 숨기고 누르면 열림)
  { id: 'faction', icon: '사', label: '사단 · 측근' }, // 사단
  { id: 'papers', icon: '서', label: '서류 · 결재' }, // 서류
  { id: 'chronicle', icon: '연', label: '연대기 (되짚기)' }, // 연대기
  { id: 'news', icon: '신', label: '신문' }, // 신문
  { id: 'save', icon: '저', label: '저장 · 불러오기' }, // 저장 (G-54)
  { id: 'complaints', icon: '🔔', label: '민원' }, // 민원 (V-42: 맨 아래, 주홍 배지. 누르면 진행 서랍의 민원 칸으로)
];

// 지도 모드 (V-05 후보 6종 + 기본)
export const MAP_MODES: MenuItem[] = [
  { id: 'base', icon: '🗺', label: '기본' }, // 기본 지도
  { id: 'poll', icon: '📊', label: '여론 지지율' }, // 보이는 여론
  { id: 'true', icon: '🔍', label: '진짜 민심' }, // 숨은 민심 (조사한 곳만)
  { id: 'industry', icon: '🏭', label: '산업 · 무역' }, // 산업
  { id: 'transit', icon: '🚌', label: '교통' }, // 교통: 버스정류장 밀도 (노선 · 역은 늘 보임)
  { id: 'migration', icon: '🚶', label: '인구 이동' }, // 인구 이동
  { id: 'landcover', icon: '🌲', label: '토지 피복' }, // 토지
  { id: 'events', icon: '⚡', label: '사건 영향' }, // 사건
];

// 세로 메뉴 띠 그리기
// active = 켜져 있는 항목 ID들, onClick = 항목을 눌렀을 때, badges = 항목 ID → 숫자 배지 (0이면 안 보임)
export function renderMenu(container: HTMLElement, items: MenuItem[], active: string[], onClick: (id: string) => void, badges: Record<string, number> = {}): void {
  container.innerHTML = items
    .map((m) => {
      const on = active.includes(m.id) ? ' active' : ''; // 켜진 항목 표시
      const badge = badges[m.id] ? `<span class="badge">${badges[m.id]}</span>` : ''; // 숫자 배지
      return `<button class="menu-btn${on}" data-id="${m.id}" title="${m.label}">${m.icon}${badge}</button>`; // 아이콘 버튼 (title = 마우스 올리면 이름)
    })
    .join(''); // 하나의 문자열로 합치기
  container.querySelectorAll<HTMLButtonElement>('.menu-btn').forEach((btn) => {
    btn.addEventListener('click', () => onClick(btn.dataset.id!)); // 누르면 항목 ID 전달
  });
}

// 지도 모드 범례 (C안: 모드 버튼 아래, 여론 · 사건 영향 = 중립 먹 단색 5단계 + 칸마다 범위 숫자, 내 선거구 = 금 테두리)
const LEGENDS: Record<string, string> = {
  poll: '여론 지지', true: '진짜 민심 (조사한 곳만)', events: '최근 사건 영향', industry: '산업 · 항만 도시', transit: '버스정류장 밀도 (곳/km²) · 옅음 = 정보 없음', // 모드별 범례 이름
};

// 지도 모드 버튼 줄 그리기 (지도 위 오른쪽 구석 세로 배치, 좁은 화면에서는 아이콘만 · style.css)
export function renderMapModes(container: HTMLElement, active: string, onClick: (id: string) => void): void {
  const legend = LEGENDS[active]
    ? `<div class="legend"><span>${LEGENDS[active]}</span>${active === 'industry' ? `<span class="ramp">${['#F7F5F0', '#2F4A6D'].map((c, i) => `<i style="background:${c}" title="${i ? '있음' : '없음'}"></i>`).join('')}</span>` : `<span class="ramp five">${INK5.map((c, i) => `<i style="background:${c}">${i ? `<b>${(active === 'events' ? STEPS.heat : active === 'transit' ? STEPS.transit : STEPS.opinion)[i - 1]}</b>` : ''}</i>`).join('')}</span>`}<span class="mine-key"><i></i>내 지역</span></div>`
    : ''; // 기본 모드에서는 범례 없음
  container.innerHTML = `<div class="modes">${MAP_MODES
    .map((m) => `<button class="mode-btn${m.id === active ? ' active' : ''}" data-id="${m.id}" title="${m.label}"><span class="mi">${m.icon}</span><span class="ml">${m.label}</span></button>`) // 아이콘 + 이름 버튼
    .join('')}</div>${legend}`; // 버튼 묶음 + 범례
  container.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => onClick(btn.dataset.id!)); // 누르면 모드 ID 전달
  });
}
