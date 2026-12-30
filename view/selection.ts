// ─────────────────────────────────────────────
// view/selection.ts
// 지도 위에 떠 있는 선택 정보 상자: 시군구를 클릭하면 이름 · 소속 · 태그 · 여론이 보인다
//   - 여론조사(보이는 값)는 항상, 진짜 민심은 "여론조사 의뢰"를 한 곳만 보인다 (3단계)
//   - 크게 확대해서 누르면 읍면동 이름도 (5단계)
//   - "내 지역으로 지정" = 선거구 데이터가 생기기 전까지 내 영역(V-25)을 바꿔 보는 임시 기능
//   - 시설 위치를 고르는 중이면 "여기에 설치" 버튼 (4단계)
// ─────────────────────────────────────────────

// 지도에서 선택한 시군구 정보
export interface SelectionInfo {
  id: string; // 시군구 코드
  fullName: string; // 예: 경기도 파주시
  dongName: string | null; // 읍면동 이름 (크게 확대해서 눌렀을 때)
  owned: boolean; // 소속 시도가 우리 영토인지
  home: boolean; // 내 영역인지
  tags: string[]; // 지역 유형 태그
  poll: number; // 여론조사 (보이는 값)
  truth: number | null; // 진짜 민심 (조사한 곳만, 아니면 null)
  dongCount: number; // 소속 읍면동 개수
  picking: string | null; // 위치를 고르는 중인 시설 이름 (없으면 null)
  transit: { metro: number; rail: number; lines: string[]; bus: number; density: number | null }; // 교통: 도시철도역 · 기차역 수 · 노선 · 버스정류장 수 · 밀도
  pop: { total: number; ratio: number | null; stage: string }; // 인구: 총인구 · 청년 ÷ 고령 · 5단계 이름
}

// 버튼을 눌렀을 때 실행할 함수들
export interface SelectionActions {
  onSetHome: (id: string) => void; // 내 지역으로 지정
  onSurvey: (id: string) => void; // 여론조사 의뢰
  onPlace: (id: string) => void; // 여기에 시설 설치
}

// 선택 정보 상자 그리기
export function renderSelection(container: HTMLElement, s: SelectionInfo | null, a: SelectionActions): void {
  container.classList.toggle('hidden', !s); // 선택이 없으면 숨기기
  if (!s) return; // 선택 없음
  const tags = [
    s.home ? '<span class="tag home">내 영역</span>' : '', // 내 영역 여부
    s.owned ? '' : '<span class="tag warn">독립 지역</span>', // 영토 여부
    ...s.tags.map((t) => `<span class="tag ${t === '접경' ? 'border' : ''}">${t}</span>`), // 지역 유형 태그
  ].join(''); // 태그 합치기
  container.innerHTML = `
    <b class="serif">${s.fullName}${s.dongName ? ` · ${s.dongName}` : ''}</b>
    <div class="sel-tags">${tags}</div>
    <small>여론조사 지지 <b>${Math.round(s.poll)}%</b> · 진짜 민심 <b>${s.truth === null ? '?' : `${Math.round(s.truth)}%`}</b> · 읍면동 ${s.dongCount}개</small>
    <small class="sel-transit">👥 인구 <b>${s.pop.total.toLocaleString()}</b>명 · 청년 ÷ 고령 ${s.pop.ratio ?? '—'} (${s.pop.stage})</small>
    <small class="sel-transit">🚇 역 <b>${s.transit.metro}</b>${s.transit.rail ? ` · 🚉 기차역 <b>${s.transit.rail}</b>` : ''}${s.transit.lines.length ? ` (${s.transit.lines.slice(0, 4).join(' · ')}${s.transit.lines.length > 4 ? ' …' : ''})` : ''} · 🚏 버스정류장 ${s.transit.bus ? `<b>${s.transit.bus.toLocaleString()}</b>곳 (${s.transit.density}곳/km²)` : '정보 없음'}</small>
    <div class="sel-actions">
      ${s.picking ? `<button class="place">📍 여기에 ${s.picking} 설치</button>` : ''}
      ${s.truth === null ? '<button class="survey" title="자금 300만 원">🔍 여론조사 의뢰</button>' : ''}
      ${s.home ? '' : '<button class="set-home">⭐ 내 지역으로 (임시)</button>'}
    </div>
  `; // 이름 + 태그 + 여론 + 버튼
  container.querySelector('.set-home')?.addEventListener('click', () => a.onSetHome(s.id)); // 내 지역 지정
  container.querySelector('.survey')?.addEventListener('click', () => a.onSurvey(s.id)); // 여론조사 의뢰
  container.querySelector('.place')?.addEventListener('click', () => a.onPlace(s.id)); // 시설 설치
}
