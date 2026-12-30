// ─────────────────────────────────────────────
// core/save.ts
// 저장 (G-54): 세이브 = 시작 선택 + 턴 + 버전 + 시드 + 시뮬레이션 상태 전체 (결정 로그 · 원인 고리 = 연대기 포함)
//   Sim은 함수가 없는 순수 데이터라 JSON으로 그대로 저장 · 복원된다
//   어디에 저장할지(브라우저 저장소 · 파일)는 view가 정한다 → core는 데이터 모양과 검사만 맡음
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { Sim } from './sim-types';
import { shortLabel } from './calendar';

// 저장 형식 버전 (Sim 모양이 바뀌면 올리고, 옛 버전 불러오기 규칙을 여기에 추가)
export const SAVE_VERSION = 1;

// 세이브 하나
export interface SaveData {
  version: number; // 저장 형식 버전
  savedAt: string; // 저장 시각 (ISO 문자열)
  playerId: string; // 익명 플레이어 ID (개인정보 없음)
  label: string; // 슬롯에 보일 요약 (예: 서울특별시 종로구 · 1년차 3분기)
  sim: Sim; // 시뮬레이션 전체
}

// 세이브 만들기 (깊은 복사 → 저장 뒤 게임이 계속 바뀌어도 세이브는 그대로)
export function makeSave(sim: Sim, playerId: string, place: string): SaveData {
  return {
    version: SAVE_VERSION, // 버전
    savedAt: new Date().toISOString(), // 지금 시각
    playerId, // 익명 ID
    label: `${place} · ${shortLabel(sim.nation.turn)} · 시드 ${sim.seed}`, // 요약
    sim: structuredClone(sim), // 상태 복사
  };
}

// 세이브 읽기 + 검사 (문제가 있으면 이유를 담아 오류)
export function readSave(json: string): SaveData {
  const data = JSON.parse(json) as SaveData; // 글 → 데이터
  if (typeof data !== 'object' || !data || !data.sim) throw new Error('세이브 파일이 아닙니다.'); // 모양 검사
  if (data.version !== SAVE_VERSION) throw new Error(`저장 형식 버전이 다릅니다 (파일 ${data.version}, 게임 ${SAVE_VERSION}).`); // 버전 검사
  if (typeof data.sim.seed !== 'number' || !Array.isArray(data.sim.chronicle)) throw new Error('세이브 내용이 깨졌습니다.'); // 핵심 칸 검사
  return data; // 통과
}

// 불러온 상태를 지금 게임 상태 위에 덮어쓰기 (main이 같은 sim 객체를 계속 쓰므로 내용만 바꿈)
export function applySave(target: Sim, data: SaveData): void {
  for (const k of Object.keys(target) as (keyof Sim)[]) delete (target as unknown as Record<string, unknown>)[k]; // 지금 내용 비우기
  Object.assign(target, structuredClone(data.sim)); // 세이브 내용 넣기
}
