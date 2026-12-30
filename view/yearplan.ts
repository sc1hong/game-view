// ─────────────────────────────────────────────
// view/yearplan.ts
// 올해의 과제 (sjlee 2026-12-23): 지도 아래 손패 대신
//   ① 매년 1분기 화면 가운데 창: "올해 꼭 할 정책 · 꼭 설치할 시설을 정하시오" (V-57: 큰 목표 고정 · 1년차 3장 중 2개 · 2년차부터 5장 중 3개 · 다른 후보 보기 1회 · 확정 버튼 아래 고정)
//      의제 카드에는 어느 기조 카드인지(주 기조 ✓ · 보조 ✓ · 반대 ✗ · 다른 기조)와 신념 변화를 표시
//   ② 지도 아래 작은 띠: 올해의 정책(남은 분기) · 올해의 시설(위치 정하기 버튼)
//   규칙은 core/yearplan.ts
// ─────────────────────────────────────────────

// 필요한 타입 · 부품 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)
import type { Agenda } from '../core/stances';
import type { Facility } from '../core/facilities';
import type { Relation } from '../core/yearplan';
import { RELATION_LABEL, BELIEF_BY_RELATION } from '../core/yearplan';
import { textChip } from './chips';

// 부호 붙이기
const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

// 가운데 창에 필요한 내용
export interface PlanChoices {
  year: number; // N년차
  calendarYear: number; // 서기 연도
  agendas: { agenda: Agenda; relation: Relation; stanceName: string; perQuarter: number }[]; // 후보 의제 (perQuarter = 내 지역 지지, 분기마다)
  facilities: Facility[]; // 시설 카드
  funds: number; // 지금 자금 (비용 확인)
  goal: string; // 올해의 큰 목표 (고정)
  pick: number; // 고를 수 있는 의제 수
  canReroll: boolean; // '다른 후보 보기'를 쓸 수 있나 (해마다 1회)
}

// 올해의 과제 창 열기 (onDecide = 정했을 때: 의제 ID · 시설 ID, 안 고르면 null)
// onReroll = '다른 후보 보기' (새 후보를 돌려받아 다시 그림)
export function openYearPlan(c0: PlanChoices, onDecide: (agendaIds: string[], facilityId: string | null) => void, onReroll: () => PlanChoices | null = () => null): void {
  document.querySelector('.modal-back')?.remove(); // 열린 창 닫기
  const back = document.createElement('div'); // 어두운 배경 (바깥을 눌러도 닫히지 않음 — 정하거나 넘어가야 함)
  back.className = 'modal-back plan-back'; // 꾸미기는 style.css
  document.body.appendChild(back); // 화면에 붙이기
  let c = c0; // 지금 후보 (다른 후보 보기로 바뀜)
  let picked: string[] = []; // 고른 의제들 (최대 c.pick개)
  let facility: string | null = null; // 고른 시설

  const draw = () => {
    const agendaCards = c.agendas.map(({ agenda: a, relation, stanceName, perQuarter }) => {
      const on = picked.includes(a.id); // 골랐나
      const spent = picked.filter((id) => id !== a.id).reduce((s, id) => s + (c.agendas.find((x) => x.agenda.id === id)?.agenda.cost ?? 0), 0); // 다른 고른 카드 비용
      const left = c.funds - spent; // 남은 자금
      const poor = !on && left < a.cost; // 자금 부족 (이미 고른 카드 비용을 뺀 남은 자금으로)
      const full = !on && picked.length >= c.pick; // 이미 최대 개수
      const why = poor ? `자금 부족 — 남은 자금 ${left.toLocaleString()}만` : full ? `최대 ${c.pick}개 — 고른 카드를 하나 빼면 고를 수 있음` : ''; // 못 고르는 이유 (평가 round 2: 이유 안내)
      const belief = BELIEF_BY_RELATION[relation]; // 신념 변화
      return `<button class="pcard plan-card ${on ? 'on' : ''} rel-${relation}" data-agenda="${a.id}" ${poor || full ? 'disabled' : ''} title="${why || a.desc}">
        <span class="ct">${stanceName} <span class="rel">${RELATION_LABEL[relation]}</span></span>
        <span class="art">${a.icon}</span>
        <b class="cn">${a.name}</b>
        <small class="cd">${a.desc}</small>
        <span class="cc fx">
          <span class="${perQuarter >= 0 ? 'g' : 'c'}" title="내 지역 지지, 분기마다 · 네 분기 동안">분기마다 지지 <b>${sign(perQuarter)}</b></span>
          ${belief ? `<span class="${belief > 0 ? 'g' : 'c'}">신념 <b>${sign(belief)}</b></span>` : ''}
          ${a.cost ? `<span class="c">자금 <b>−${a.cost}만</b></span>` : ''}
        </span>
        ${why ? `<span class="plan-why">${why}</span>` : ''}
        ${on ? '<span class="stamp">선택</span>' : ''}
      </button>`; // 의제 카드
    }).join('');
    const facilityCards = c.facilities.map((f) => `
      <button class="pcard fcard plan-card ${f.nimby ? 'nimby' : 'pimby'} ${facility === f.id ? 'on' : ''}" data-facility="${f.id}" title="${f.desc}">
        <span class="ct">${f.nimby ? '시설 · 기피' : '시설 · 유치'}</span>
        <span class="art">${f.icon}</span>
        <b class="cn">${f.name}</b>
        <small class="cd">${f.desc}</small>
        <span class="cc fx">${textChip(`기간 <b>${f.turns}턴</b>`)}${textChip(`이익 ${f.benefit}`, true)}${textChip(`피해 ${f.harm ? '넓음' : '좁음'}`)}</span>
        ${facility === f.id ? '<span class="stamp">선택</span>' : ''}
      </button>`).join(''); // 시설 카드
    const none = !picked.length && !facility; // 아무것도 안 고름
    back.innerHTML = `
      <div class="modal plan-modal">
        <div class="modal-head serif">${c.calendarYear}년 · ${c.year}년차 — 올해의 과제를 정하시오</div>
        <div class="modal-body plan-body">
          <p class="plan-goal"><b>큰 목표</b> ${c.goal} <small class="muted">(고정 · 고른 과제는 연말 성적표 '과제 이행' → 당 신임)</small></p>
          <h3 class="serif">① 올해 꼭 할 정책 <small class="muted">(최대 ${c.pick}개 · ${picked.length}/${c.pick} 고름 · 효과는 네 분기에 걸쳐 · 내 기조 카드면 신념 ↑, 반대 기조면 신념 ↓)</small>${c.canReroll ? '<button class="plan-reroll">다른 후보 보기 (올해 1회)</button>' : ''}</h3>
          <div class="plan-row">${agendaCards || '<p class="muted">올해는 후보 카드가 없습니다.</p>'}</div>
          <h3 class="serif">② 올해 꼭 설치할 시설 <small class="muted">(1개 · 정한 뒤 지도에서 위치를 누름 · 입지 방식은 결재에서)</small></h3>
          <div class="plan-row">${facilityCards}</div>
        </div>
        <div class="plan-foot">
            <button class="plan-skip">고르지 않고 넘어가기</button>
            <button class="plan-go" ${none ? 'disabled' : ''}>${none ? '카드를 골라 주세요' : '이대로 정하기 ▶'}</button>
        </div>
      </div>`; // 창 내용 (확정 버튼은 창 아래 고정)
    back.querySelectorAll<HTMLButtonElement>('[data-agenda]').forEach((b) => b.addEventListener('click', () => { const id = b.dataset.agenda!; picked = picked.includes(id) ? picked.filter((x) => x !== id) : picked.length < c.pick ? [...picked, id] : picked; draw(); })); // 의제 고르기 (다시 누르면 취소, 최대 c.pick개)
    back.querySelector('.plan-reroll')?.addEventListener('click', () => { const next = onReroll(); if (next) { c = next; picked = []; draw(); } }); // 다른 후보 보기
    back.querySelectorAll<HTMLButtonElement>('[data-facility]').forEach((b) => b.addEventListener('click', () => { facility = facility === b.dataset.facility ? null : b.dataset.facility!; draw(); })); // 시설 고르기
    back.querySelector('.plan-skip')!.addEventListener('click', () => { closeBack(back); onDecide([], null); }); // 안 고르고 넘어감
    back.querySelector('.plan-go')!.addEventListener('click', () => { closeBack(back); onDecide(picked, facility); }); // 정하기
  };
  draw(); // 처음 그리기
}

// 지도 아래 '올해의 과제' 띠에 필요한 내용
export interface PlanBar {
  year: number; // N년차
  agendas: { name: string; icon: string }[]; // 올해의 정책들
  left: number; // 정책 효과 남은 분기
  facility: { id: string; name: string; icon: string; placed: boolean } | null; // 올해의 시설
  picking: boolean; // 위치를 고르는 중
}

// 지도 아래 띠 그리기 (onPlace = "위치 정하기"를 눌렀을 때)
export function renderPlanBar(container: HTMLElement, b: PlanBar, onPlace: (facilityId: string) => void): void {
  const agenda = b.agendas.length ? `<span class="pb-item">${b.agendas.map((a) => `${a.icon} ${a.name}`).join(' · ')} <small>${b.left ? `남은 분기 ${b.left}` : '효과 끝'}</small></span>` : '<span class="pb-item muted">정책 없음</span>'; // 정책들
  const fac = b.facility
    ? b.facility.placed ? `<span class="pb-item">${b.facility.icon} ${b.facility.name} <small>위치 정함</small></span>` // 이미 정함
      : `<button class="pb-place ${b.picking ? 'on' : ''}" data-fac="${b.facility.id}">${b.facility.icon} ${b.facility.name} — ${b.picking ? '지도에서 위치를 누르세요 (다시 누르면 취소)' : '위치 정하기'}</button>` // 아직
    : '<span class="pb-item muted">시설 없음</span>'; // 안 고름
  container.innerHTML = `<div class="planbar"><b class="pb-title">📌 ${b.year}년차 올해의 과제</b>${agenda}${fac}</div>`; // 띠
  container.querySelector<HTMLElement>('.pb-place')?.addEventListener('click', (e) => onPlace((e.currentTarget as HTMLElement).dataset.fac!)); // 위치 정하기
}
