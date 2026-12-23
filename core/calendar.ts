// ─────────────────────────────────────────────
// core/calendar.ts
// 달력 · 턴 관문 (G-57, 방침 R-07 "턴은 벌어서 넘긴다")
//   1년 = 분기 턴 4개 (G-01: 1턴 = 1분기, 형 확인 필요)
//   분기 버튼: 이번 분기 결재 안건을 모두 처리해야 켜짐 (무대응도 결정으로 침) = 가벼운 관문
//   연말 버튼 (4분기): 필수 과제(구 예산안 심의 표결)까지 끝내야 켜짐 → 연말 결산 → N년차 시작 = 큰 관문
//   결정할 안건이 하나도 없는 분기 = '조용한 분기' (G-46): 버튼 한 번으로 바로 넘어감
//   목표치는 버튼을 막지 않는다 (운이 섞여 갇히지 않게) — 연말 성적표에서만 평가 (core/yearend.ts)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Sim } from './sim-types';

// 게임 시작 연도
export const START_YEAR = 2026;

// 턴 → 분기 (1 ~ 4)
export const quarterOf = (turn: number) => ((turn - 1) % 4) + 1;
// 턴 → N년차 (1부터)
export const yearOf = (turn: number) => Math.floor((turn - 1) / 4) + 1;
// 이번 턴이 그 해 마지막 분기인가
export const isYearEnd = (turn: number) => quarterOf(turn) === 4;
// 날짜 글 (예: "2026년 3분기 · 1년차")
export const dateLabel = (turn: number) => `${START_YEAR + yearOf(turn) - 1}년 ${quarterOf(turn)}분기 · ${yearOf(turn)}년차`;

// 짧은 날짜 글 (예: "2년차 3분기") — 연대기 · 신문 · 세이브 이름표
export const shortLabel = (turn: number) => `${yearOf(turn)}년차 ${quarterOf(turn)}분기`;

// 턴 관문 상태
export interface Gate {
  kind: 'quarter' | 'year'; // 분기 버튼 / 연말 버튼
  ready: boolean; // 버튼이 켜졌나
  left: number; // 남은 결재 안건 수
  required: number; // 그중 필수 과제 수
  label: string; // 버튼 글
  hint: string; // 버튼에 마우스를 올리면 보이는 설명
}

// 지금 턴 관문 계산
export function gateOf(sim: Sim): Gate {
  const kind = isYearEnd(sim.nation.turn) ? 'year' : 'quarter'; // 4분기면 연말 버튼
  const open = sim.decisions.filter((d) => !d.locked); // 아직 안 고른 안건
  const left = open.length; // 남은 수
  const required = open.filter((d) => d.required).length; // 남은 필수 과제
  const quiet = sim.decisions.length === 0; // 이번 분기 안건이 하나도 없었음
  const label = left > 0 ? `결재 ${left}건 남음` // 잠김
    : kind === 'year' ? '연말 결산 ▶' // 연말
    : quiet ? '다음 분기 ▶ (조용한 분기)' : '다음 분기 ▶'; // 분기
  const hint = left > 0 ? `이번 분기 결재 안건을 모두 처리해야 넘어갈 수 있습니다 (무대응도 결정입니다)${required ? ` · 필수 과제 ${required}건` : ''}`
    : kind === 'year' ? '한 해를 마치고 성적표를 받습니다' : '다음 분기로 넘어갑니다';
  return { kind, ready: left === 0, left, required, label, hint }; // 관문
}
