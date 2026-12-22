// ─────────────────────────────────────────────
// view/cardhand.ts
// 카드 손패 (지도 아래, 부채꼴): "내가 먼저 꺼내는 의제" — 턴당 1장 (G-41 ⑦)
//   - 의제 카드: 내 정책 기조(G-42)의 의제 2장. 내면 잠기고 다음 턴에 효과
//   - 시설 카드 (4단계 님비/핌피): 누르면 지도에서 위치를 고르는 모드. 배치하면 그 턴 의제 1장으로 셈
//   - 카드에 효과를 숫자로 보여 줌 (V-41: 자금 · 기간 · 나라 지표 변화)
//   - 이번 턴에 이미 1장을 냈으면 나머지 카드는 회색 (못 냄)
// ─────────────────────────────────────────────

// 필요한 타입 · 데이터 가져오기
import type { StatKey } from '../core/types';
import type { Facility } from '../core/facilities';
import type { Agenda } from '../core/stances';
import { findPolicy } from '../core/game';

// 지표 이름 (짧게)
const STAT_SHORT: Record<StatKey, string> = { economy: '경제', happiness: '생활', environment: '환경', support: '정부지지' }; // 나라 지표 (내 지역 지지와 헷갈리지 않게 '정부지지')

// 숫자 칩 하나 (+면 초록, −면 주홍)
const chip = (label: string, v: number, unit = '') => `<span class="fx ${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${label} ${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}${unit}</span>`;

// 손패에 필요한 내용
export interface HandData {
  agendas: { agenda: Agenda; age: number; support: number }[]; // 손에 든 의제 카드 (age = 묵은 턴 수, support = 내 지역 예상 지지)
  facilities: Facility[]; // 시설 카드
  played: string | null; // 이번 턴에 낸 카드 ID (의제 또는 시설)
  used: boolean; // 이번 턴 의제 1장을 이미 썼는지
  picking: string | null; // 위치를 고르는 중인 시설 ID
}

// 손패 그리기 (onAgenda = 의제 카드를 냈을 때, onFacility = 시설 카드를 눌렀을 때)
export function renderHand(container: HTMLElement, d: HandData, onAgenda: (id: string) => void, onFacility: (id: string) => void): void {
  const n = d.agendas.length + d.facilities.length; // 전체 카드 수
  let i = 0; // 카드 순서 (기울기 계산용)
  const tiltOf = () => (i++ - (n - 1) / 2) * 3; // 부채꼴: 가운데 0도, 양 끝으로 갈수록 기울어짐
  const stateOf = (id: string) => (d.played === id ? ' queued' : d.used ? ' used' : ''); // 낸 카드 / 못 내는 카드

  // 의제 카드 (내 지역 예상 지지 · 나라 지표 효과 · 자금 비용을 숫자로, 묵은 카드는 시의성 표시)
  const agendaCards = d.agendas.map(({ agenda: a, age, support }) => {
    const eff = findPolicy(a.policy)?.effects ?? {}; // 나라 지표 효과
    const fx = chip('내 지역 지지', support) + (Object.entries(eff) as [StatKey, number][]).filter(([, v]) => v).map(([k, v]) => chip(STAT_SHORT[k], v)).join('') + (a.cost ? chip('자금', -a.cost, '만') : ''); // 숫자 칩
    const stale = age > 0 ? `<span class="fx down">시의성 ${Math.round(Math.max(0.5, 1 - age * 0.15) * 100)}%</span>` : ''; // 묵은 카드
    return `
      <button class="pcard${stateOf(a.id)}" data-agenda="${a.id}" style="--tilt:${tiltOf()}deg" title="${a.desc}">
        <span class="pcard-kind">의제${stale ? ' · 묵음' : ''}</span>
        <span class="pcard-art">${a.icon}</span>
        <b class="pcard-name">${a.name}</b>
        <small class="pcard-desc">${a.desc}</small>
        <span class="pcard-fx">${fx}${stale}</span>
      </button>`; // 카드 한 장
  });

  // 시설 카드 (님비 = 주홍 띠, 핌피 = 쪽빛 띠)
  const facilityCards = d.facilities.map((f) => {
    const picking = d.picking === f.id ? ' picking' : ''; // 위치 고르는 중
    return `
      <button class="pcard fcard ${f.nimby ? 'nimby' : 'pimby'}${stateOf(f.id)}${picking}" data-facility="${f.id}" style="--tilt:${tiltOf()}deg" title="${f.desc}">
        <span class="pcard-kind">${f.nimby ? '시설 · 기피' : '시설 · 유치'}</span>
        <span class="pcard-art">${f.icon}</span>
        <b class="pcard-name">${f.name}</b>
        <small class="pcard-desc">${f.desc}</small>
        <span class="pcard-fx"><span class="fx">${f.turns}턴</span><span class="fx special">이익 ${f.benefit}</span><span class="fx ${f.harm ? 'down' : 'up'}">피해 ${f.harm ? '넓음' : '좁음'}</span></span>
      </button>`; // 카드 한 장
  });

  container.innerHTML = [...agendaCards, '<span class="hand-gap"></span>', ...facilityCards].join(''); // 의제 | 틈 | 시설
  container.classList.toggle('spent', d.used); // 이번 턴 다 씀 표시

  // 카드 연결 (이번 턴에 이미 1장 냈으면 안 눌림, 고르면 잠김)
  if (d.used) return; // 다 씀
  container.querySelectorAll<HTMLButtonElement>('[data-agenda]').forEach((btn) => btn.addEventListener('click', () => onAgenda(btn.dataset.agenda!))); // 의제
  container.querySelectorAll<HTMLButtonElement>('[data-facility]').forEach((btn) => btn.addEventListener('click', () => onFacility(btn.dataset.facility!))); // 시설
}
