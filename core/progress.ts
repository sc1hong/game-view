// ─────────────────────────────────────────────
// core/progress.ts
// 진행 패널(오른쪽)에 보여줄 데이터의 모양: 내 캐릭터, 목표, 진행 중 사업, 안건, 측근, 민원
// ※ 2단계(레이아웃 뼈대)에서는 모양과 아주 단순한 진행 규칙만 있다
//   실제 규칙은 나중 단계: 시간이 걸리는 사업(G-39), 목표 · 퀘스트(G-40) → docs/ideas/design-v0.2.md 2-6 · 2-7
// ─────────────────────────────────────────────

// 내 캐릭터 (성장형: 구의원에서 시작해 승진하는 구조 후보)
export interface Player {
  name: string; // 이름 (가상 인물)
  title: string; // 지금 자리 (예: 종로구 구의원)
  homeUnits: string[]; // 내 영역 = 시군구 코드 목록 (선거구 데이터가 생기면 읍면동 묶음으로 바꿀 예정)
  organization: number; // 조직력 (0~100)
  belief: number; // 신념 (0~100, G-35): 기조와 맞는 선택 ↑, 어긋난 선택 ↓ (철새 낙인)
  funds: number; // 정치 자금 (단위: 만 원)
}

// 목표 (G-40: 결과 방향만 정하고 방법은 정하지 않음)
export interface Goal {
  title: string; // 목표 이름 (예: 구의장 되기)
  kind: '큰 목표' | '측근 제안' | '지역 요청'; // 목표 층
  progress: number; // 진행 정도 0~1 (화면에는 오차 있는 대략치로만)
  note: string; // 짧은 설명 (예: 공천까지 약 6턴)
}

// 진행 중 사업 (G-39: 시간이 걸리는 일)
export interface Project {
  id: string; // 사업 구분용 ID
  name: string; // 사업 이름
  unit: string; // 위치 (시군구 코드) → 누르면 지도에서 이동
  progress: number; // 공정률 0~1
  turnsLeft: number; // 남은 턴
  risk: boolean; // 위험 신호 (님비 · 예산 부족 등, 정확한 확률은 숨김)
  facility?: string; // 시설 카드로 시작한 사업이면 시설 ID (완공 시 시설 효과 발동)
  siteMult?: number; // 입지 효과 배율 = 적합도 × (1 + 숨은 보정) (입지 분석 G-66, 없으면 1)
  at?: [number, number]; // 시설을 놓은 정확한 자리 (경도, 위도) — 지도에서 누른 곳 (없으면 시군구 가운데)
}

// 안건 · 법안 (표결 일정)
export interface Agenda {
  title: string; // 안건 이름
  dueIn: number; // 몇 턴 뒤 표결
  unit?: string; // 관련 지역 (있으면 지도 이동)
}

// 측근 · 사단원 (G-33: 팁 주는 동반자)
export interface Aide {
  name: string; // 이름 (가상 인물)
  role: string; // 성향 (정책통 · 조직통 · 언론통 …)
  loyalty: number; // 충성도 0~100 → 나무에서 '정직함' (낮으면 자기 가지 숫자를 부풀림)
  level?: number; // 경험 레벨 1~5 → 나무 '깊이' (3 이상이면 3수, G-49 · sjlee 2026-12-23)
  ability?: number; // 능력 0~100 → 나무 '정확도' (낮으면 범위가 넓음)
  tip: string; // 지금 하는 조언 (정답 아님, 성향대로 엇갈림)
  unit?: string; // 활동 지역 (있으면 지도 이동)
}

// 민원 · 알림
export interface Complaint {
  text: string; // 민원 내용
  unit: string; // 발생 지역 (시군구 코드)
}

// 진행 패널 전체 데이터 묶음
export interface Progress {
  player: Player; // 내 캐릭터
  goals: Goal[]; // 목표
  projects: Project[]; // 진행 중 사업
  agendas: Agenda[]; // 안건
  aides: Aide[]; // 측근
  complaints: Complaint[]; // 민원
}

// 한 턴이 지날 때 진행 패널 데이터 갱신 (임시 규칙: 사업은 일정 속도로 진행, 안건은 하루씩 다가옴)
// 반환값: 새 데이터 + 이번 턴에 끝난 사업들
export function advanceProgress(p: Progress): { progress: Progress; finished: Project[] } {
  const finished: Project[] = []; // 이번 턴 완공 목록
  const projects = p.projects
    .map((pr) => {
      const step = pr.turnsLeft > 0 ? (1 - pr.progress) / pr.turnsLeft : 0; // 남은 공정을 남은 턴으로 나눈 만큼 진행
      return { ...pr, progress: Math.min(1, pr.progress + step), turnsLeft: Math.max(0, pr.turnsLeft - 1) }; // 진행 + 남은 턴 1 감소
    })
    .filter((pr) => {
      if (pr.turnsLeft === 0) finished.push(pr); // 남은 턴이 0이면 완공
      return pr.turnsLeft > 0; // 완공된 사업은 목록에서 빼기
    });
  const agendas = p.agendas
    .map((a) => ({ ...a, dueIn: a.dueIn - 1 })) // 표결일이 한 턴 다가옴
    .filter((a) => a.dueIn >= 0); // 지난 안건은 빼기
  return { progress: { ...p, projects, agendas }, finished }; // 새 데이터 반환
}
