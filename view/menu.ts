// ─────────────────────────────────────────────
// view/menu.ts
// 맨 왼쪽 세로 아이콘 메뉴 띠 + 지도 아래 지도 모드 버튼 줄
// 메뉴 7 · 지도 모드 6 (V-56, 평가 round 1) — 선 아이콘 + 아래 이름 항상 표시 + 마우스 올림 설명, 단계적 공개로 보이는 것만
// ─────────────────────────────────────────────

// 색 5단계 (범례 칸 · 칸 경계의 문턱 숫자)
import { INK5, STEPS } from './ramp';
import { ICON } from './icons'; // 선 아이콘 (V-56)

// 메뉴 항목 하나
export interface MenuItem {
  id: string; // 구분용 ID
  icon: string; // 선 아이콘 (view/icons.ts)
  name: string; // 아이콘 아래 이름 (2 ~ 4글자, 항상 보임)
  label: string; // 마우스를 올리면 보이는 설명 (뜻 + 언제 쓰는지)
}

// 맨 왼쪽 메뉴 7개 (V-56 · 평가 round 1: 9 → 7, '지도' · '서류' 삭제, '저장'은 설정 안) — 승진하면 배열에 추가
export const MENU_ITEMS: MenuItem[] = [
  { id: 'region', icon: ICON.region, name: '지역', label: '지역 현황 — 내 지역의 지지율 · 인구 · 재정 흐름. 숫자가 움직였을 때 원인을 볼 때' }, // 지역 현황 서랍
  { id: 'progress', icon: ICON.progress, name: '진행', label: '진행 — 목표 · 사업 · 안건 · 측근 · 시설 수요. 무엇이 진행 중인지 볼 때' }, // 진행 서랍
  { id: 'news', icon: ICON.news, name: '신문', label: '신문 4면 — 우리 동네 · 전국 · 다른 지역 · 국제. 결재 도장 기사부터' }, // 신문
  { id: 'faction', icon: ICON.faction, name: '사단', label: '사단 · 측근 — 측근의 경험 · 능력 · 충성. 누구 말을 믿을지 볼 때' }, // 사단
  { id: 'chronicle', icon: ICON.chronicle, name: '연대기', label: '연대기 — 지난 결정과 사건의 원인 고리. 왜 이렇게 됐는지 되짚을 때' }, // 연대기
  { id: 'complaints', icon: ICON.complaints, name: '민원', label: '민원 — 쌓여 가는 주민 불만. 숫자가 늘면 살필 때' }, // 민원
  { id: 'settings', icon: ICON.settings, name: '설정', label: '설정 — 저장 · 불러오기 · 노선도 내보내기 · 처음부터' }, // 설정 (저장 포함)
];

// 지도 모드 6개 (V-56: 8 → 6 — '진짜 민심'은 여론 모드 안 탭, '인구 이동'은 인구 모드 안, '사건 영향'은 기본 지도 흔적으로)
export const MAP_MODES: MenuItem[] = [
  { id: 'base', icon: ICON.base, name: '기본', label: '기본 지도 — 내 지역 금 테두리 · 사건 표시 · 지도 흔적' }, // 기본 지도
  { id: 'poll', icon: ICON.poll, name: '여론', label: '여론 — 시군구 지지율 5단계 (조사한 곳은 진짜 민심 탭)' }, // 여론 (+ 조사한 민심 탭)
  { id: 'pop', icon: ICON.pop, name: '인구', label: '인구 — 구조(청년 ÷ 고령 5단계) · 밀도 (행안부 주민등록 인구)' }, // 인구 (구조 · 밀도 탭)
  { id: 'transit', icon: ICON.transit, name: '교통', label: '교통 — 버스정류장 밀도 5단계 · 철도 노선 · 역' }, // 교통
  { id: 'industry', icon: ICON.industry, name: '산업', label: '산업 — 산업 · 항만 도시 (무역 충격이 크게 맞는 곳)' }, // 산업
  { id: 'land', icon: ICON.land, name: '땅', label: '땅 — 녹지 ↔ 개발지 (토지 데이터를 넣은 뒤 열림)' }, // 땅 (준비 중)
];

// 세로 메뉴 띠 그리기
// active = 켜져 있는 항목 ID들, onClick = 항목을 눌렀을 때, badges = 항목 ID → 숫자 배지 (0이면 안 보임)
export function renderMenu(container: HTMLElement, items: MenuItem[], active: string[], onClick: (id: string) => void, badges: Record<string, number> = {}, fresh: string[] = []): void {
  container.innerHTML = items
    .map((m) => {
      const on = active.includes(m.id) ? ' active' : ''; // 켜진 항목 표시
      const badge = badges[m.id] ? `<span class="badge">${badges[m.id]}</span>` : fresh.includes(m.id) ? '<span class="new-dot" aria-label="새로 열림"></span>' : ''; // 숫자 배지 또는 '새' 점
      return `<button class="menu-btn${on}${fresh.includes(m.id) ? ' flash-new' : ''}" data-id="${m.id}" title="${m.label}">${m.icon}<span class="mn">${m.name}</span>${badge}</button>`; // 아이콘 + 이름 (마우스 올리면 설명)
    })
    .join(''); // 하나의 문자열로 합치기
  container.querySelectorAll<HTMLButtonElement>('.menu-btn').forEach((btn) => {
    btn.addEventListener('click', () => onClick(btn.dataset.id!)); // 누르면 항목 ID 전달
  });
}

// 지도 모드 범례 (C안: 모드 버튼 아래, 여론 · 사건 영향 = 중립 먹 단색 5단계 + 칸마다 범위 숫자, 내 선거구 = 금 테두리)
const LEGENDS: Record<string, string> = {
  poll: '여론 지지', true: '진짜 민심 (조사한 곳만)', events: '최근 사건 영향', industry: '산업 · 항만 도시', pop: '인구 구조: 청년(20 ~ 39) ÷ 고령(65+) — 고위험 · 위험 · 주의 · 보통 · 활력', density: '인구 밀도 (명/km²)', transit: '버스정류장 밀도 (곳/km²) · 옅음 = 정보 없음', // 모드별 범례 이름
};

// 지도 모드 버튼 줄 그리기 (지도 위 오른쪽 구석 세로 배치, 좁은 화면에서는 아이콘만 · style.css)
// visible = 보이는 모드 ID (단계적 공개), pollTab = 여론 모드 안 '조사한 민심' 탭을 보일지
// layers = 교통 층 켜짐 상태 (기차 · 지하철 · 버스), onLayer = 토글을 눌렀을 때
export function renderMapModes(container: HTMLElement, active: string, onClick: (id: string) => void, visible: string[] = MAP_MODES.map((x) => x.id), pollTab = true, layers?: Record<'rail' | 'metro' | 'bus', boolean>, onLayer?: (g: 'rail' | 'metro' | 'bus') => void): void {
  const legend = LEGENDS[active]
    ? `<div class="legend"><span>${LEGENDS[active]}</span>${active === 'industry' ? `<span class="ramp">${['#F7F5F0', '#2F4A6D'].map((c, i) => `<i style="background:${c}" title="${i ? '있음' : '없음'}"></i>`).join('')}</span>` : `<span class="ramp five">${INK5.map((c, i) => `<i style="background:${c}">${i ? `<b>${(active === 'events' ? STEPS.heat : active === 'transit' ? STEPS.transit : active === 'pop' ? STEPS.youth : active === 'density' ? STEPS.density : STEPS.opinion)[i - 1]}</b>` : ''}</i>`).join('')}</span>`}<span class="mine-key"><i></i>내 지역</span></div>`
    : ''; // 기본 모드에서는 범례 없음
  const tabs = (active === 'poll' || active === 'true') && pollTab ? `<div class="poll-tabs"><button class="pt ${active === 'poll' ? 'on' : ''}" data-id="poll">보이는 여론</button><button class="pt ${active === 'true' ? 'on' : ''}" data-id="true">조사한 민심</button></div>`
    : active === 'pop' || active === 'density' ? `<div class="poll-tabs"><button class="pt ${active === 'pop' ? 'on' : ''}" data-id="pop">구조</button><button class="pt ${active === 'density' ? 'on' : ''}" data-id="density">밀도</button></div>` : ''; // 여론 · 인구 모드 안 탭
  container.innerHTML = `<div class="modes">${MAP_MODES.filter((x) => visible.includes(x.id))
    .map((x) => `<button class="mode-btn${x.id === active || (x.id === 'poll' && active === 'true') || (x.id === 'pop' && active === 'density') ? ' active' : ''}" data-id="${x.id}" title="${x.label}"><span class="mi">${x.icon}</span><span class="ml">${x.name}</span></button>`) // 아이콘 + 이름 버튼
    .join('')}</div>${tabs}${layers ? `<div class="layer-toggles" role="group" aria-label="교통 층">${(['rail', 'metro', 'bus'] as const).map((g) => `<button class="lt ${layers[g] ? 'on' : ''}" data-layer="${g}" aria-pressed="${layers[g]}" title="${{ rail: '기차 노선 · 역 보이기 / 숨기기', metro: '지하철 · 도시철도 노선 · 역 보이기 / 숨기기', bus: '버스정류장 보이기 / 숨기기 (크게 확대하면 보임)' }[g]}">${{ rail: '기차', metro: '지하철', bus: '버스' }[g]}</button>`).join('')}</div>` : ''}${legend}`; // 버튼 묶음 + 여론 탭 + 교통 층 토글 + 범례
  container.querySelectorAll<HTMLButtonElement>('.layer-toggles .lt').forEach((b) => b.addEventListener('click', () => onLayer?.(b.dataset.layer as 'rail' | 'metro' | 'bus'))); // 교통 층 토글
  container.querySelectorAll<HTMLButtonElement>('.mode-btn, .poll-tabs .pt').forEach((btn) => {
    btn.addEventListener('click', () => onClick(btn.dataset.id!)); // 누르면 모드 ID 전달 (여론 탭 포함)
  });
}
