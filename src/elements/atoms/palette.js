// 원자: 공용 팔레트 — 이름 붙은 색. 부품 · 요소는 색을 직접 적지 않고 팔레트 이름('wood.base')으로 칠한다
// 요소를 하나씩 떼어 낼 때 그 요소의 색만 옮겨 온다 (한 번에 다 옮기지 않음). 거의 같은 색은 하나로 합친다
export const PALETTE = {
  wood: {
    light: '#a8743f', // 밝은 원목 (광장 벤치)
    base: '#8b5a35', // 기본 원목 (숲길 · 호숫가 벤치, 주민 소품)
    dark: '#5c3b22', // 짙은 원목 (다리 · 받침)
    old: '#5a3b26', // 오래된 나무 (노을 언덕 벤치: 노을 앞 실루엣)
    oldDark: '#3e2819', // 오래된 나무의 다리 · 버팀대
  },
  stone: {
    base: '#8d8a94', // 화로 돌 (보랏빛 도는 회색)
    light: '#a3a0aa', // 밝은 화로 돌
    dark: '#7b7884', // 짙은 화로 돌
  },
  metal: {
    dark: '#3b3229', // 가로등 기둥 · 갓 · 캠핑 의자 틀 (짙은 고동빛 쇠)
  },
  light: {
    warm: '#ffcf85', // 가로등 전구 (빛나는 재질로 쓴다)
  },
  cloth: {
    cream: '#eadbbd', // 텐트 천 · 차양
  },
  fabric: { // 캠핑 의자 천 (자리마다 다른 색)
    red: '#d65f4a',
    blue: '#3f8fd1',
    yellow: '#e0b43a',
    green: '#5aa36b',
    purple: '#b07bff',
  },
  ground: {
    ash: '#3a302b', // 화로 바닥 재
  },
  stage: { // 🎤 불멍 아레나 무대 (v1.23)
    deck: '#2e2731',    // 무대 바닥 · 몸통 (짙은 자줏빛 검정)
    truss: '#59606e',   // 철골 트러스 (회청색 쇠)
    screen: '#0c0e18',  // 꺼진 전광판
    frame: '#1d1b22',   // 전광판 테두리 · 스피커
    roof: '#c4553a',    // 망루 지붕 (붉은 기와)
    cabin: '#d9a35f',   // 망루 오두막 벽 (밝은 나무)
    lamp: '#ffd9a0',    // 망루 창 · 무대 앞 불빛
    pink: '#ff5cc8',    // 무대 조명 · 깃발 (분홍)
    violet: '#7c5cff',  // 무대 조명 · 깃발 (보라)
    cyan: '#5cf0ff',    // 무대 조명 · 깃발 (하늘)
    amber: '#ffb347',   // 무대 조명 · 깃발 (호박) · 전광판 켜진 점
    warm: '#ffcf8a',    // 무대 조명 (모닥불빛 금색) — 조명은 이 따뜻한 한 톤으로 통일 (사용자 요청 11/26)
    peach: '#ffb877',   // 무대 조명 (살구빛)
    glow: '#ffe2b8',    // 무대 조명 (크림빛)
    ledBg: '#120d0a',   // 출발 전광판 바탕
    ledOff: '#2b2118',  // 전광판 꺼진 점
    ledDim: '#3a2c20',  // 전광판 꺼진 표시등 글씨
  },
  balloon: { // 🎈 열기구
    red: '#e2504a',
    sun: '#f4c64e',
    sky: '#3d9bd9',
    cream: '#fff1d8',
    skirt: '#8a2f2b',   // 아래 치마 천
    wicker: '#b98a52',  // 바구니 (등나무)
    rim: '#5a3a22',     // 바구니 테두리 (가죽)
    flame: '#ffb35c',   // 버너 불꽃
  },
  pet: { // 🐾 마시멜로 펫분양소 (v1.28)
    pink: '#f7b6c8',    // 차양 분홍 줄
    cream: '#fff6ea',   // 차양 크림 줄 · 간판 바탕
    ink: '#8a4a5e',     // 간판 글씨 · 테두리
    cushion: '#ffd9a8', // 진열대 방석
  },
  booth: { // 부스 차양 줄무늬
    navy: '#2f4a7a',
    berry: '#a8427a',
  },
  food: { // 🍢 아레나 푸드코트 (v1.24)
    tarp: '#e0662f',     // 포장마차 주황 천막
    tarpRed: '#c9423a',  // 닭꼬치 천막
    tarpPink: '#f07fa8', // 솜사탕 천막
    tarpGreen: '#3f8f5a',// 피자 트럭 · 초록 천막
    coffee: '#6b4a35',   // 커피 트럭
    steel: '#b9bcc4',    // 스테인리스 매대
    steelDark: '#6f737d',// 철판 · 솥
    glass: '#9fd3e6',    // 트럭 앞유리
    inside: '#2a2026',   // 트럭 창 안쪽 (어둑한 주방)
    tire: '#1d1b22',     // 바퀴
    sauce: '#c8321f',    // 떡볶이 국물
    fish: '#d9973f',     // 붕어빵 · 구운 빵 · 회오리 감자
    goguma: '#7a3b4a',   // 군고구마 껍질
    cottonPink: '#ffc2e2', cottonBlue: '#bfe3ff', // 솜사탕
    lantern: '#ff5a3c',  // 포장마차 빨간 등 (빛나는 재질)
    ember: '#ff7a2e',    // 숯불 (빛나는 재질)
    stool: '#d8343a',    // 빨간 플라스틱 의자
    lemon: '#f4d23e',    // 레몬
    binGreen: '#3f8f5a', binBlue: '#3d7fc4', binGray: '#5d6270', // 분리수거함
  },
};
