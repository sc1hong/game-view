import './modes.css';

const app = document.querySelector<HTMLElement>('#app')!;
const screen = document.createElement('main');
screen.className = 'mode-screen';
app.before(screen);

const indicators = [
  {
    category: '경제·재정',
    metrics: [
      ['명목 GDP', '2,550조 원', '전국에서 생산한 재화와 서비스의 연간 가치'],
      ['실질 성장률', '2.1%', '직전 연도 대비 실질 GDP 변화율'],
      ['소비자물가 상승률', '2.4%', '직전 연도 대비 소비자물가 변화율'],
      ['연간 정부 예산', '680조 원', '올해 계획한 중앙정부 총지출'],
      ['국가채무 비율', '48.5%', '명목 GDP 대비 국가채무'],
      ['실업률', '3.2%', '경제활동인구 중 실업자 비중'],
    ],
  },
  {
    category: '인구·사회',
    metrics: [
      ['총인구', '5,160만 명', '전국에 거주하는 인구'],
      ['합계출산율', '0.78명', '여성 1명이 평생 낳을 것으로 예상되는 평균 출생아 수'],
      ['65세 이상 인구', '20.2%', '전체 인구 중 65세 이상 비중'],
    ],
  },
  {
    category: '환경·에너지',
    metrics: [
      ['온실가스 배출량', '6.2억 톤 CO₂e', '연간 온실가스 배출량의 이산화탄소 환산값'],
      ['재생에너지 발전 비중', '11.4%', '전체 발전량 중 재생에너지 비중'],
    ],
  },
  {
    category: '외교·국정',
    metrics: [
      ['무역수지', '+360억 달러', '연간 상품 수출액에서 수입액을 뺀 값'],
      ['국정 지지율', '51%', '대통령의 국정 운영에 대한 지지 비중'],
    ],
  },
];

function showModeSelection() {
  document.title = '정치 지도 | 모드 선택';
  screen.innerHTML = `
    <section class="mode-picker" aria-labelledby="mode-title">
      <h1 id="mode-title" tabindex="-1">어디에서 정치를 시작할까요?</h1>
      <div class="mode-grid">
        <button type="button" data-mode="district">
          <strong>지역구 운영</strong>
          <span>구의원으로 출발해 지역 현안을 해결하고 정치 경력을 쌓습니다.</span>
        </button>
        <button type="button" data-mode="president">
          <strong>대통령 모드</strong>
          <span>대통령 집무실에서 경제, 인구, 환경과 국정 현황을 살펴봅니다.</span>
        </button>
      </div>
      <p class="mode-status" role="status"></p>
    </section>`;
}

function showPresidency() {
  document.title = '정치 지도 | 대통령 집무실';
  screen.innerHTML = `
    <div class="national-dashboard">
      <header class="national-header">
        <div>
          <h1 tabindex="-1">대통령 집무실</h1>
          <p>임기 1년차 · 취임 시점</p>
        </div>
        <button type="button" data-mode="home">모드 선택으로</button>
      </header>
      <h2>국가 통계</h2>
      <p>게임용 시작 지표입니다. 정책 결정과 분기 진행은 개발 예정입니다.</p>
      ${indicators.map(({ category, metrics }) => `
        <section class="national-section">
          <h3>${category}</h3>
          <dl class="mode-grid">
            ${metrics.map(([label, value, description]) => `
              <div class="national-metric">
                <dt>${label}</dt>
                <dd><strong>${value}</strong><small>${description}</small></dd>
              </div>`).join('')}
          </dl>
        </section>`).join('')}
    </div>`;
  screen.querySelector('h1')?.focus();
}

screen.addEventListener('click', async (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-mode]');
  if (!button) return;

  switch (button.dataset.mode) {
    case 'president':
      showPresidency();
      break;
    case 'home':
      showModeSelection();
      screen.querySelector<HTMLElement>('[data-mode="president"]')?.focus();
      break;
    case 'district': {
      const status = screen.querySelector<HTMLElement>('.mode-status')!;
      const choices = screen.querySelectorAll<HTMLButtonElement>('button');
      choices.forEach((choice) => { choice.disabled = true; });
      status.textContent = '지역구를 불러오는 중입니다.';
      app.hidden = false;
      screen.hidden = true;
      document.title = '정치 지도 프로토타입';
      try {
        await import('./main');
      } catch {
        app.hidden = true;
        screen.hidden = false;
        document.title = '정치 지도 | 모드 선택';
        status.textContent = '지역구를 불러오지 못했습니다. 페이지를 새로고침한 뒤 다시 시도하세요.';
      }
      break;
    }
  }
});

showModeSelection();
