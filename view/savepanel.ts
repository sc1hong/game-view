// ─────────────────────────────────────────────
// view/savepanel.ts
// 저장 · 불러오기 (G-54 프로토타입): 브라우저 저장소(localStorage) 슬롯 3개 + 자동 저장 + JSON 내보내기 · 불러오기
//   - 익명 플레이어 ID: 처음 한 번 무작위로 만들어 브라우저에 기억 (이름 · 이메일 등 개인정보 없음)
//   - 서버 · 계정은 나중. 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서도 게임은 계속 동작 (try/catch)
// ─────────────────────────────────────────────

// 필요한 도구 가져오기
import { closeBack } from './anim'; // 창 닫기 연출 (평가 round 1)
import type { SaveData } from '../core/save';
import { readSave } from '../core/save';

// 저장소 이름표
const KEY = { player: 'gv.playerId', auto: 'gv.save.auto', slot: (n: number) => `gv.save.slot${n}` };

// 익명 플레이어 ID (없으면 만들어 기억)
export function playerId(): string {
  try {
    let id = localStorage.getItem(KEY.player); // 저장된 ID
    if (!id) { id = `PL-${crypto.randomUUID().slice(0, 8)}`; localStorage.setItem(KEY.player, id); } // 없으면 새로 (예: PL-3f2a9c1b)
    return id; // ID
  } catch { return 'PL-local'; } // 저장소를 못 쓰면 임시 ID
}

// 저장소에 쓰기 (실패하면 false)
function put(key: string, data: SaveData): boolean {
  try { localStorage.setItem(key, JSON.stringify(data)); return true; } catch { return false; } // 용량 초과 · 차단 등
}
// 저장소에서 읽기 (없거나 깨졌으면 null)
function get(key: string): SaveData | null {
  try { const v = localStorage.getItem(key); return v ? readSave(v) : null; } catch { return null; } // 검사 실패도 null
}

// 자동 저장 (매 턴 끝)
export const autoSave = (data: SaveData) => put(KEY.auto, data);
// 자동 저장 읽기 (시작 화면 "이어하기"용)
export const loadAuto = () => get(KEY.auto);

// 세이브를 JSON 파일로 내려받기
function download(data: SaveData): void {
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' }); // 파일 내용
  const a = document.createElement('a'); // 내려받기 링크
  a.href = URL.createObjectURL(blob); // 임시 주소
  a.download = `정치지도-${data.sim.seed}-${data.sim.nation.turn}턴.json`; // 파일 이름
  a.click(); // 내려받기
  setTimeout(() => URL.revokeObjectURL(a.href), 1000); // 임시 주소 정리
}

// JSON 파일 고르기 → 세이브 읽기 (취소하면 null)
export function pickFile(): Promise<SaveData | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input'); // 파일 고르기 상자
    input.type = 'file'; input.accept = 'application/json,.json'; // JSON만
    input.onchange = async () => {
      const f = input.files?.[0]; // 고른 파일
      if (!f) return resolve(null); // 취소
      try { resolve(readSave(await f.text())); } catch (e) { reject(e); } // 읽기 · 검사
    };
    input.click(); // 파일 창 열기
  });
}

// 저장 · 불러오기 창 열기
// current = 지금 판을 세이브로 만드는 함수, onLoad = 세이브를 불러왔을 때, onRestart = 같은 시드로 처음부터
// onExportTransit = 노선도 내보내기 (GeoJSON)
export function openSavePanel(current: () => SaveData, onLoad: (d: SaveData) => void, onRestart: () => void, toast: (m: string) => void, onExportTransit?: () => void): void {
  document.querySelector('.modal-back')?.remove(); // 열린 창 닫기
  const back = document.createElement('div'); // 어두운 배경
  back.className = 'modal-back'; // 꾸미기는 style.css
  document.body.appendChild(back); // 화면에 붙이기
  const close = () => closeBack(back); // 닫기
  back.addEventListener('click', (e) => { if (e.target === back) close(); }); // 바깥 누르면 닫기

  const draw = () => {
    const now = current(); // 지금 판
    const slots = [1, 2, 3].map((n) => ({ n, data: get(KEY.slot(n)) })); // 슬롯 3개
    const auto = get(KEY.auto); // 자동 저장
    const when = (d: SaveData) => new Date(d.savedAt).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }); // 저장 시각
    back.innerHTML = `
      <div class="modal save-modal">
        <div class="modal-head"><b class="serif">저장 · 불러오기</b><button class="modal-close" title="닫기">✕</button></div>
        <div class="modal-body">
          <p class="save-now">지금 판: <b>${now.label}</b> <small class="muted">· 플레이어 ${now.playerId}</small></p>
          <ul class="save-slots">
            ${slots.map(({ n, data }) => `
              <li><span class="slot-no">슬롯 ${n}</span>
                <span class="slot-info">${data ? `<b>${data.label}</b><small>${when(data)}</small>` : '<small class="muted">비어 있음</small>'}</span>
                <button data-save="${n}">저장</button><button data-load="${n}" ${data ? '' : 'disabled'}>불러오기</button><button data-del="${n}" ${data ? '' : 'disabled'} title="이 슬롯 비우기">비우기</button></li>`).join('')}
            <li><span class="slot-no">자동</span><span class="slot-info">${auto ? `<b>${auto.label}</b><small>${when(auto)} · 매 턴 끝에 자동 저장</small>` : '<small class="muted">아직 없음</small>'}</span>
              <button data-load="auto" ${auto ? '' : 'disabled'}>불러오기</button></li>
          </ul>
          <div class="save-actions">
            <button class="exp">JSON 파일로 내보내기</button>
            <button class="imp">JSON 파일 불러오기</button>
            ${onExportTransit ? '<button class="exp-transit" title="기본 노선도 + 이 판에서 바뀐 역 · 구간 (QGIS에서 열어 SHP로 저장 가능)">노선도 내보내기 (GeoJSON)</button>' : ''}
            <button class="restart" title="같은 시드 · 같은 시작 선택으로 처음부터 (같은 선택이면 같은 판)">시드 ${now.sim.seed}로 처음부터</button>
          </div>
          <p class="muted save-help">저장은 이 브라우저에만 남습니다. 다른 기기로 옮기거나 형에게 보내려면 JSON 파일로 내보내세요.</p>
        </div>
      </div>`; // 창 내용
    back.querySelector('.modal-close')!.addEventListener('click', close); // ✕
    back.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((b) => b.addEventListener('click', () => {
      toast(put(KEY.slot(Number(b.dataset.save)), current()) ? `슬롯 ${b.dataset.save}에 저장했다.` : '저장하지 못했다 (브라우저 저장소를 쓸 수 없음).'); // 저장
      draw(); // 다시 그리기
    }));
    back.querySelectorAll<HTMLButtonElement>('[data-load]').forEach((b) => b.addEventListener('click', () => {
      const key = b.dataset.load === 'auto' ? KEY.auto : KEY.slot(Number(b.dataset.load)); // 어느 슬롯
      const d = get(key); // 읽기
      if (d) { close(); onLoad(d); } // 불러오기
    }));
    back.querySelectorAll<HTMLButtonElement>('[data-del]').forEach((b) => b.addEventListener('click', () => {
      try { localStorage.removeItem(KEY.slot(Number(b.dataset.del))); } catch { /* 무시 */ } // 슬롯 비우기
      draw(); // 다시 그리기
    }));
    back.querySelector('.exp')!.addEventListener('click', () => download(current())); // 내보내기
    back.querySelector('.exp-transit')?.addEventListener('click', () => onExportTransit?.()); // 노선도 내보내기
    back.querySelector('.imp')!.addEventListener('click', async () => {
      try { const d = await pickFile(); if (d) { close(); onLoad(d); } } catch (e) { toast(`불러오지 못했다: ${(e as Error).message}`); } // 파일 불러오기
    });
    back.querySelector('.restart')!.addEventListener('click', () => { close(); onRestart(); }); // 같은 시드로 처음부터
  };
  draw(); // 처음 그리기
}
