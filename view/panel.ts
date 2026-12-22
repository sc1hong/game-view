// ─────────────────────────────────────────────
// view/panel.ts
// 오른쪽 패널: 지표 막대, 정책 카드 버튼, 사건 기록
// 게임 계산은 하지 않고, 받은 상태를 보여주기만 한다
// ─────────────────────────────────────────────

// 게임 상태 · 정책 타입
import type { GameState, Policy, StatKey } from '../core/types';

// 지표 이름을 한국어로 보여주기 위한 표
const STAT_LABELS: Record<StatKey, string> = {
  economy: '경제', // 경제
  happiness: '생활 만족도', // 국민 생활
  environment: '환경', // 환경
  support: '지지율', // 정부 지지율
};

// 패널에 보여줄 내용 묶음
export interface PanelData {
  state: GameState | null; // 게임 상태 (null = 아직 나라를 안 고름)
  policies: Policy[]; // 정책 카드 목록
  log: string[]; // 사건 기록 (최신이 앞)
  candidates: number; // 통합 가능한 이웃 지역 수
}

// 패널 그리기 (container = 패널 상자, onPolicy = 카드 클릭 시 실행할 함수)
export function renderPanel(container: HTMLElement, data: PanelData, onPolicy: (id: string) => void): void {
  const { state, policies, log, candidates } = data; // 내용 꺼내기

  // 아직 나라를 고르지 않았을 때: 안내문만 표시
  if (!state) {
    container.innerHTML = `
      <h1>정치 지도 프로토타입</h1>
      <p class="hint">지도에서 <b>나라 하나를 클릭</b>하면 그 나라의 지도자가 됩니다.</p>
    `; // 안내 문구
    return; // 여기서 끝
  }

  // 지표 막대 HTML 만들기
  const bars = (Object.keys(STAT_LABELS) as StatKey[])
    .map((key) => {
      const v = state.stats[key]; // 지표 값
      return `
        <div class="stat">
          <span class="label">${STAT_LABELS[key]}</span>
          <span class="bar"><span style="width:${v}%"></span></span>
          <span class="value">${v}</span>
        </div>`; // 이름 + 막대 + 숫자
    })
    .join(''); // 하나의 문자열로 합치기

  // 정책 카드 버튼 HTML 만들기
  const cards = policies
    .map(
      (p) => `
        <button class="card" data-id="${p.id}">
          <b>${p.name}</b>
          <small>${p.description}</small>
        </button>`, // 카드 하나 = 버튼 하나
    )
    .join(''); // 하나의 문자열로 합치기

  // 사건 기록 HTML 만들기 (최근 12개만)
  const logs = log
    .slice(0, 12) // 최근 12개
    .map((line) => `<li>${line}</li>`) // 한 줄씩 목록 항목으로
    .join(''); // 하나의 문자열로 합치기

  // 패널 전체 내용 채우기
  container.innerHTML = `
    <h1>${state.name} · ${state.turn}년차</h1>
    <p class="hint">영토 ${state.owned.length}개 시도 · 재통합 가능한 독립 지역 ${candidates}곳 (지도에 연보라색)</p>
    <section>${bars}</section>
    <h2>정책 선택</h2>
    <section class="cards">${cards}</section>
    <h2>기록</h2>
    <ol class="log">${logs}</ol>
  `;

  // 카드 버튼마다 클릭하면 onPolicy 실행하도록 연결
  container.querySelectorAll<HTMLButtonElement>('.card').forEach((btn) => {
    btn.addEventListener('click', () => onPolicy(btn.dataset.id!)); // 버튼에 적힌 정책 ID 전달
  });
}
