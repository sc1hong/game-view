// ─────────────────────────────────────────────
// view/linepick.ts
// 지하철역 노선 고르기 창 (sjlee 2026-12-23 "설치할 때 노선도가 바뀌게"):
//   지도에서 누른 자리 근처 노선 최대 3개(가까운 역 · 거리) + "새 노선 만들기", 역 이름 입력
//   고르면 입지 안건으로 넘어가고, 입지가 통과하면 노선도에 공사 중 구간(금색 점선)이 생긴다
// ─────────────────────────────────────────────

// 필요한 도구 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)

// 노선 후보 하나
export interface LineOption {
  lineId: string; // 노선 ID
  lineName: string; // 노선 이름
  color: string; // 노선 색
  fromId: string; // 이어 붙일 역 ID
  fromName: string; // 그 역 이름
  km: number; // 거리
}

// 창 열기 (defaultName = 역 이름 기본값, gain = 효과 크기 설명, onPick = 고름: 노선 · 역 (새 노선이면 null) + 역 이름)
export function openLinePick(options: LineOption[], defaultName: string, gain: string, onPick: (lineId: string | null, fromId: string | null, name: string) => void): void {
  document.querySelector('.modal-back')?.remove(); // 열린 창 닫기
  const back = document.createElement('div'); // 어두운 배경
  back.className = 'modal-back'; // 꾸미기는 style.css
  back.innerHTML = `
    <div class="modal line-modal">
      <div class="modal-head serif">🚇 어느 노선에 이을까요?<button class="modal-close" title="취소">✕</button></div>
      <div class="modal-body">
        <p class="muted">${gain} · 고른 노선의 가장 가까운 역에서 새 역까지 구간이 생깁니다 (공사 중 = 금색 점선, 완공되면 노선 색).</p>
        <label class="line-name">역 이름 <input value="${defaultName}" maxlength="16"></label>
        <div class="line-opts">
          ${options.map((o, i) => `<button class="line-opt" data-i="${i}"><i style="background:${o.color}"></i><b>${o.lineName}</b><small>${o.fromName}역에서 ${o.km.toFixed(1)}km 연장</small></button>`).join('')}
          <button class="line-opt new" data-i="new"><i></i><b>새 노선 만들기</b><small>${options.length ? '기존 노선과 따로 (금색 신설 노선)' : '15km 안에 도시철도가 없어 새 노선으로'}</small></button>
        </div>
      </div>
    </div>`; // 창 내용
  document.body.appendChild(back); // 붙이기
  const close = () => closeBack(back); // 닫기
  back.querySelector('.modal-close')!.addEventListener('click', close); // ✕ = 취소 (위치 고르기는 계속)
  back.querySelectorAll<HTMLButtonElement>('.line-opt').forEach((b) => b.addEventListener('click', () => {
    const name = (back.querySelector('.line-name input') as HTMLInputElement).value.trim() || defaultName; // 역 이름
    close(); // 닫기
    if (b.dataset.i === 'new') onPick(null, null, name); // 새 노선
    else { const o = options[Number(b.dataset.i)]; onPick(o.lineId, o.fromId, name); } // 기존 노선 연장
  }));
}
