// ─────────────────────────────────────────────
// view/cardhand.ts
// 카드 손패 (지도 아래, 부채꼴): "내가 먼저 꺼내는 의제" — 턴당 1장 (G-41 ⑦)
//   - 의제 카드: 주 기조 · 보조 기조 · 그 밖 기조의 의제. 최대 3장, 매 턴 1장 보충
//   - 시설 카드 (4단계 님비/핌피): 누르면 지도에서 위치를 고르는 모드. 배치하면 그 턴 1장으로 셈
//   - 카드 상태 (C안 디자인): 새(흰 종이 + '새') / 보통 / 묵음(누런 종이 · 모서리 접힘 · 'N턴 전' 도장 · 원래 값에 줄) / 잠김(낸 카드에 도장, 나머지 흐림)
//   - 효과는 숫자 칩 (V-41 · V-43): 얻는 것 = 테두리 칩, 대가 = 채운 칩
// ─────────────────────────────────────────────

// 필요한 타입 · 데이터 · 부품 가져오기
import type { StatKey } from '../core/types';
import type { Facility } from '../core/facilities';
import type { Agenda } from '../core/stances';
import { findPolicy } from '../core/game';
import { textChip } from './chips';

// 나라 지표 이름 (내 지역 지지와 헷갈리지 않게 '정부지지')
const STAT_SHORT: Record<StatKey, string> = { economy: '경제', happiness: '생활', environment: '보전', support: '정부지지' };

// 부호 붙이기 (빼기는 긴 기호)
const sign = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

// 손패에 필요한 내용
export interface HandData {
  agendas: { agenda: Agenda; age: number; support: number; base: number }[]; // 손에 든 의제 (age = 묵은 턴 수, support = 시의성 반영 예상 지지, base = 원래 값)
  facilities: Facility[]; // 시설 카드
  played: string | null; // 이번 턴에 낸 카드 ID (의제 또는 시설)
  used: boolean; // 이번 턴 1장을 이미 냈는지
  picking: string | null; // 위치를 고르는 중인 시설 ID
}

// 손패 그리기 (onAgenda = 의제 카드를 냈을 때, onFacility = 시설 카드를 눌렀을 때)
export function renderHand(container: HTMLElement, d: HandData, onAgenda: (id: string) => void, onFacility: (id: string) => void): void {
  const n = d.agendas.length + d.facilities.length; // 전체 카드 수
  let i = 0; // 카드 순서 (기울기 계산용)
  const tiltOf = () => (i++ - (n - 1) / 2) * 3; // 부채꼴: 가운데 0도, 양 끝으로 갈수록 기울어짐
  const played = (id: string) => d.played === id; // 낸 카드인지

  // 의제 카드
  const agendaCards = d.agendas.map(({ agenda: a, age, support, base }) => {
    const state = age === 0 ? 'fresh' : age >= 2 ? 'aged' : ''; // 새 / 보통 / 묵음
    const eff = findPolicy(a.policy)?.effects ?? {}; // 나라 지표 효과
    const sup = support === base ? `<span class="${support >= 0 ? 'g' : 'c'}">내 지역 지지 <b>${sign(support)}</b></span>` // 시의성 그대로
      : `<span class="${support >= 0 ? 'g' : 'c'}">내 지역 지지 <s>${sign(base)}</s><b>${sign(support)}</b><span class="down">↓</span></span>`; // 묵어서 줄어듦 (원래 값에 줄)
    const nation = (Object.entries(eff) as [StatKey, number][]).filter(([, v]) => v).map(([k, v]) => `<span class="${v > 0 ? 'g' : 'c'}">${STAT_SHORT[k]} <b>${sign(v)}</b></span>`).join(''); // 나라 지표
    const cost = a.cost ? `<span class="c">자금 <b>−${a.cost}만</b></span>` : ''; // 비용
    return `
      <button class="pcard ${state}${played(a.id) ? ' played' : ''}" data-agenda="${a.id}" style="--tilt:${tiltOf()}deg" title="${a.desc}">
        <span class="ct">의제 ${state === 'fresh' ? '<span class="tag-new">새</span>' : ''}</span>
        ${age >= 2 ? `<span class="age">${age}턴 전</span>` : ''}
        <span class="art">${a.icon}</span>
        <b class="cn">${a.name}</b>
        <small class="cd">${a.desc}</small>
        <span class="cc fx">${sup}${nation}${cost}</span>
        ${played(a.id) ? '<span class="stamp">제출</span>' : ''}
      </button>`; // 카드 한 장
  });

  // 시설 카드 (님비 = '시설 · 기피', 핌피 = '시설 · 유치')
  const facilityCards = d.facilities.map((f) => `
      <button class="pcard fcard ${f.nimby ? 'nimby' : 'pimby'}${played(f.id) ? ' played' : ''}${d.picking === f.id ? ' picking' : ''}" data-facility="${f.id}" style="--tilt:${tiltOf()}deg" title="${f.desc}">
        <span class="ct">${f.nimby ? '시설 · 기피' : '시설 · 유치'}</span>
        <span class="art">${f.icon}</span>
        <b class="cn">${f.name}</b>
        <small class="cd">${f.desc}</small>
        <span class="cc fx">${textChip(`기간 <b>${f.turns}턴</b>`)}${textChip(`이익 ${f.benefit}`, true)}${textChip(`피해 ${f.harm ? '넓음' : '좁음'}`)}</span>
        ${played(f.id) ? '<span class="stamp">제출</span>' : ''}
      </button>`); // 카드 한 장

  const info = d.used ? '<span class="hand-info">이번 턴 의제 <b>제출함</b></span>' : '<span class="hand-info">의제 · 시설 중 <b>1장</b>만 낼 수 있어요</span>'; // 손패 옆 안내
  container.innerHTML = info + [...agendaCards, '<span class="hand-gap"></span>', ...facilityCards].join(''); // 안내 | 의제 | 틈 | 시설
  container.classList.toggle('submitted', d.used); // 잠김: 나머지 카드 흐리게

  // 카드 연결 (이번 턴에 이미 1장 냈으면 안 눌림, 고르면 잠김)
  if (d.used) return; // 다 씀
  container.querySelectorAll<HTMLButtonElement>('[data-agenda]').forEach((btn) => btn.addEventListener('click', () => onAgenda(btn.dataset.agenda!))); // 의제
  container.querySelectorAll<HTMLButtonElement>('[data-facility]').forEach((btn) => btn.addEventListener('click', () => onFacility(btn.dataset.facility!))); // 시설
}
