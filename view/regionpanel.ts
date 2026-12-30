// ─────────────────────────────────────────────
// view/regionpanel.ts
// 지역 현황 서랍 (V-46 · G-45, 디자인 시안 2-main-c.html '[시안] 지역'):
//   메뉴 '역'을 누르면 왼쪽에서 밀려 나와 캐릭터 카드 · 결정 패널 자리를 대신한다 ('자리 대신하기', 둘은 비키며 흐려짐)
//   줄 8개: 인구 → 집단 → 일자리 → 집값 → 교통 · 교육 · 의료 → 재정 → 지지율 · 민원 → 진행 사업
//   줄마다 값 + 최근 6턴 꺾은선 + ▲(굵은 먹) / ▼(보통 회색) + 내 기여분(금 막대). 줄을 누르면 지도 모드 전환 + 그 줄에 왼쪽 먹 막대
//   결재 안건이 남아 있으면 머리에 "결정 대기 N ›" → 누르면 서랍을 닫고 결정 패널로
// ※ 인구 · 일자리 · 집값 · 재정 등은 임시 시뮬레이션 값 (core/regionstats.ts, KOSIS · SGIS 연결 전)
// ─────────────────────────────────────────────

// 필요한 타입 가져오기
import type { HomeTrack } from '../core/sim-types';

// 서랍에 보여줄 내용
export interface RegionView {
  name: string; // 지역 이름 (예: 종로구)
  track: HomeTrack; // 턴별 기록 (여론 · 민심 · 지역 통계 · 내 몫)
  complaints: number; // 민원 수
  projects: { count: number; avg: number; mine: number }; // 진행 사업 수 · 평균 공정률(%) · 그중 내 사업 수
  pending: number; // 안 고른 결재 안건 수
  activeMode: string; // 지금 지도 모드
}

// 최근 6턴 꺾은선 (시안과 같은 64×22)
function spark(vals: number[]): string {
  const a = vals.slice(-6); // 최근 6칸
  if (a.length < 2) return '<svg viewBox="0 0 64 22"></svg>'; // 기록이 하나면 선 없음
  const mn = Math.min(...a), mx = Math.max(...a), sp = mx - mn || 1; // 범위
  const pts = a.map((v, i) => [2 + i * (60 / (a.length - 1)), 19 - ((v - mn) / sp) * 15]); // 점 좌표
  const e = pts[pts.length - 1]; // 마지막 점
  return `<svg viewBox="0 0 64 22"><polyline class="spark" points="${pts.map((p) => p.join(',')).join(' ')}"/><circle class="spark-end" cx="${e[0]}" cy="${e[1]}" r="2.4"/></svg>`; // 선 + 점
}

// 지난 턴 대비 변화 글 (▲ 굵은 먹 / ▼ 보통 회색, 색 없음)
function change(vals: number[], fmt: (d: number) => string): { text: string; up: boolean } {
  if (vals.length < 2) return { text: '–', up: false }; // 비교할 기록 없음
  const d = vals[vals.length - 1] - vals[vals.length - 2]; // 차이
  if (Math.abs(d) < 1e-9) return { text: '–', up: false }; // 변화 없음
  return { text: `${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))}`, up: d > 0 }; // 화살표 + 크기
}

// 숫자 쉼표
const n = (v: number) => Math.round(v).toLocaleString();

// 지역 현황 서랍 그리기 (onMode = 줄 → 지도 모드, onBack = 결정 대기 탭 · 닫기)
export function renderRegion(container: HTMLElement, r: RegionView, onMode: (mode: string) => void, onBack: () => void): void {
  const t = r.track; // 기록
  const st = t.stats; // 지역 통계 기록
  const now = st[st.length - 1]; // 이번 턴 통계
  const col = <K extends keyof typeof now>(k: K) => st.map((x) => x[k] as number); // 통계 한 항목의 턴별 값
  const lastMine = t.mine[t.mine.length - 1] ?? 0; // 지난 턴 내 몫 (지지)
  const lastSpent = t.spent[t.spent.length - 1] ?? 0; // 지난 턴 쓴 자금
  // 줄 8개: [이름, 값, 단위, 턴별 값, 변화 글 만드는 법, 지도 모드, 내 기여([0~1 길이, 글] 또는 null)]
  const rows: [string, string, string, number[], (d: number) => string, string, [number, string] | null][] = [
    ['인구', n(now.pop), '명', col('pop'), (d) => n(d), 'base', null],
    ['집단', `청년 ${now.youth}%`, `· 노년 ${now.old}%`, col('youth'), (d) => `${d.toFixed(1)}%p`, 'base', null],
    ['일자리', n(now.jobs), '곳', col('jobs'), (d) => n(d), 'industry', null],
    ['집값', n(now.price), '만/평', col('price'), (d) => n(d), 'base', null],
    ['교통·교육·의료', `버스 ${now.bus}`, `· 학교 ${now.school} · 병원 ${now.hospital}`, col('bus'), (d) => n(d), 'base', null],
    ['재정', `${now.budget}`, '억 여유', col('budget'), (d) => `${d.toFixed(1)}억`, 'base', lastSpent ? [Math.min(1, lastSpent / 1000), `−${n(lastSpent)}만 · 내 의제 · 대응`] : null],
    ['지지율·민원', `${Math.round(t.poll[t.poll.length - 1] ?? 0)}%`, `· 민원 ${r.complaints}`, t.poll, (d) => d.toFixed(1), 'poll', lastMine ? [Math.min(1, Math.abs(lastMine) / 6), `${lastMine > 0 ? '+' : '−'}${Math.abs(lastMine)} · 내 활동`] : null],
    ['진행 사업', `${r.projects.count}`, `건 · 평균 ${r.projects.avg}%`, [r.projects.count], () => '', 'events', r.projects.mine ? [1, `${r.projects.mine}건 내 사업`] : null],
  ];
  const list = rows.map(([label, value, unit, vals, fmt, mode, mine]) => {
    const c = change(vals, fmt); // 변화
    return `<button class="rrow ${mode === r.activeMode && mode !== 'base' ? 'on' : ''}" data-mode="${mode}">
      <span class="rl">${label}</span><span class="rv">${value}<small>${unit}</small></span>${spark(vals)}<span class="rd ${c.up ? 'up' : ''}">${c.text}</span>
      ${mine ? `<span class="mine-c"><i style="width:${Math.round(mine[0] * 90)}px"></i>내 기여 ${mine[1]}</span>` : ''}</button>`; // 줄 하나
  }).join('');
  container.innerHTML = `
    <div class="rhead"><b>지역 현황</b><span>${r.name} · 최근 6턴</span>${r.pending ? `<button class="back">결정 대기 ${r.pending} ›</button>` : '<button class="back">닫기 ✕</button>'}</div>
    <div class="rlist">${list}</div>
    <div class="rfoot"><i></i>금색 막대 = 내 기여분 · 줄을 누르면 지도가 그 모드로 바뀝니다 · 인구 · 일자리 등은 임시 시뮬레이션 값</div>`; // 머리 + 줄들 + 발
  container.querySelector('.back')!.addEventListener('click', onBack); // 결정 대기 탭 / 닫기
  container.querySelectorAll<HTMLElement>('.rrow').forEach((b) => b.addEventListener('click', () => {
    container.querySelectorAll('.rrow').forEach((x) => x.classList.toggle('on', x === b)); // 누른 줄에 먹 막대
    onMode(b.dataset.mode!); // 지도 모드 전환
  }));
}
