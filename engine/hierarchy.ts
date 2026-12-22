// ─────────────────────────────────────────────
// engine/hierarchy.ts
// 행정구역 계층: 읍면동 → 시군구 → 시도
// "어느 동이 어느 시군구 · 시도에 속하는가"를 알려주고,
// 읍면동 단위 숫자(예: 인구, 피해)를 시군구 · 시도 단위로 합산해 준다
// ─────────────────────────────────────────────

// 계층 표 원본 (scripts/build-map.mjs가 만든 파일)
import hierarchyData from './data/korea-hierarchy.json';

// 계층 표 파일의 모양
interface HierarchyFile {
  version: string; // 데이터 버전 (admdongkor 날짜)
  sido: Record<string, string>; // 시도 코드 → 시도 이름
  sigungu: Record<string, { name: string; sido: string }>; // 시군구 코드 → 이름, 소속 시도 코드
  dong: Record<string, { name: string; sigungu: string }>; // 읍면동 코드 → 이름, 소속 시군구 코드
}

// 합산 결과 (시군구별 합계 + 시도별 합계)
export interface Rollup {
  sigungu: Record<string, number>; // 시군구 코드 → 합계
  sido: Record<string, number>; // 시도 코드 → 합계
}

// 계층 기능 목록
export interface Hierarchy {
  version: string; // 데이터 버전
  sidoName(sidoCode: string): string; // 시도 코드 → 이름
  sigunguName(sggCode: string): string; // 시군구 코드 → 이름 (예: 종로구)
  sidoOf(sggCode: string): string; // 시군구 코드 → 소속 시도 코드
  dongsOf(sggCode: string): string[]; // 시군구 코드 → 소속 읍면동 코드 목록
  dongName(dongCode: string): string; // 읍면동 코드 → 이름 (예: 사직동)
  rollup(byDong: Record<string, number>): Rollup; // 읍면동 숫자 → 시군구 · 시도 합계
}

// 계층 기능 만들기
export function createHierarchy(): Hierarchy {
  const data = hierarchyData as HierarchyFile; // JSON을 계층 표 타입으로 취급

  // 시군구별 읍면동 목록 미리 만들어 두기 (매번 찾지 않도록)
  const dongsBySgg: Record<string, string[]> = {}; // 시군구 코드 → 읍면동 코드 목록
  for (const [code, d] of Object.entries(data.dong)) {
    (dongsBySgg[d.sigungu] ??= []).push(code); // 해당 시군구 목록에 추가 (없으면 새로 만들기)
  }

  return {
    version: data.version, // 데이터 버전
    sidoName: (c) => data.sido[c] ?? c, // 시도 이름 (모르면 코드 그대로)
    sigunguName: (c) => data.sigungu[c]?.name ?? c, // 시군구 이름 (모르면 코드 그대로)
    sidoOf: (c) => data.sigungu[c]?.sido ?? '', // 소속 시도 코드
    dongsOf: (c) => dongsBySgg[c] ?? [], // 소속 읍면동 목록
    dongName: (c) => data.dong[c]?.name ?? c, // 읍면동 이름 (모르면 코드 그대로)

    rollup(byDong) {
      const result: Rollup = { sigungu: {}, sido: {} }; // 빈 합계로 시작
      for (const [dongCode, value] of Object.entries(byDong)) {
        const sgg = data.dong[dongCode]?.sigungu; // 이 동이 속한 시군구
        if (!sgg) continue; // 모르는 동이면 건너뛰기
        const sido = data.sigungu[sgg].sido; // 그 시군구가 속한 시도
        result.sigungu[sgg] = (result.sigungu[sgg] ?? 0) + value; // 시군구 합계에 더하기
        result.sido[sido] = (result.sido[sido] ?? 0) + value; // 시도 합계에 더하기
      }
      return result; // 합계 반환
    },
  };
}
