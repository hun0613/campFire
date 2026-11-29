// 🍢 음식 아이콘 (v1.26): 먹기 버튼에 쓰는 직접 그린 그림 (이모지 대신 — 붕어빵이 생선 🐟 으로 보이던 문제)
// 게임 속 음식 모양(foodModels.js)과 같은 색 · 생김새. viewBox 64×64, 굵은 갈색 테두리로 작은 버튼에서도 또렷하게
const O = '#6b3f1f'; // 테두리
const svg = (body) => `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" stroke="${O}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

export const FOOD_ICON = {
  // 떡볶이 컵: 종이컵 + 빨간 소스 + 떡 + 꼬치
  tteok: svg(`
    <path d="M14 26 L50 26 L45 56 Q32 60 19 56 Z" fill="#fff1d8"/>
    <path d="M17 32 L47 32" stroke="#e8c79a" stroke-width="2"/>
    <ellipse cx="32" cy="26" rx="18" ry="5" fill="#d8402a"/>
    <rect x="20" y="17" width="11" height="7" rx="3.5" fill="#f6e6c8" transform="rotate(-15 25 20)"/>
    <rect x="31" y="15" width="11" height="7" rx="3.5" fill="#f6e6c8" transform="rotate(12 36 18)"/>
    <rect x="25" y="21" width="11" height="6" rx="3" fill="#f3dcb4"/>
    <path d="M42 24 L52 6" stroke="#c9a46a" stroke-width="2.4"/>`),
  // 닭꼬치: 꼬치에 구운 닭 넷 + 윤기
  skewer: svg(`
    <path d="M12 54 L52 10" stroke="#c9a46a" stroke-width="3"/>
    ${[[18, 45], [26, 36], [34, 27], [42, 18]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="8" ry="6.5" fill="${i % 2 ? '#a8541f' : '#c26a2a'}" transform="rotate(-48 ${x} ${y})"/>`).join('')}
    ${[[16, 42], [24, 33], [32, 24], [40, 15]].map(([x, y]) => `<path d="M${x} ${y} l3 -2" stroke="#f3c48a" stroke-width="2"/>`).join('')}`),
  // 붕어빵: 금빛 붕어 모양 빵 (비늘 무늬 · 지느러미 · 동그란 눈) + 삐져나온 팥
  bungeo: svg(`
    <path d="M8 34 Q14 18 32 18 Q46 18 50 28 L60 20 Q58 32 60 44 L50 37 Q46 48 32 48 Q14 48 8 34 Z" fill="#e3a24a"/>
    <path d="M20 26 q3 4 0 8 M27 24 q3 5 0 10 M34 24 q3 5 0 10 M41 26 q2 4 0 8" fill="none" stroke="#b8732a" stroke-width="2"/>
    <path d="M26 18 Q32 12 38 18" fill="#d9913a"/>
    <path d="M28 48 Q32 53 36 48" fill="#d9913a"/>
    <circle cx="15" cy="31" r="2.6" fill="${O}" stroke="none"/>
    <path d="M10 38 q3 1 5 -1" fill="none" stroke-width="2"/>
    <path d="M47 33 q4 1 4 5 q-3 1 -5 -2 Z" fill="#7a2f2a" stroke-width="2"/>`),
  // 군고구마: 은박지에 반쯤 싼 자주 고구마 + 노란 속살 + 김
  goguma: svg(`
    <path d="M22 50 Q14 34 22 18 Q32 8 42 18 Q50 34 42 50 Z" fill="#7a3b4a"/>
    <ellipse cx="32" cy="20" rx="9" ry="6" fill="#f6c04a"/>
    <path d="M18 40 L46 40 L44 56 Q32 60 20 56 Z" fill="#c9ccd3"/>
    <path d="M22 46 l6 4 M34 44 l6 5" stroke="#9ea3ad" stroke-width="2"/>
    <path d="M28 10 q-3 -4 0 -7 M36 10 q3 -4 0 -7" fill="none" stroke="#c9b9a8" stroke-width="2"/>`),
  // 솜사탕: 막대 + 분홍 · 하늘 구름
  cotton: svg(`
    <path d="M32 62 L32 34" stroke="#e8d3a8" stroke-width="3"/>
    <path d="M14 26 Q10 14 22 12 Q26 4 36 8 Q48 4 50 16 Q58 22 50 32 Q44 40 32 36 Q18 40 14 26 Z" fill="#ffc2e2"/>
    <path d="M36 14 Q44 10 48 18 Q52 26 44 28 Q38 26 36 14 Z" fill="#bfe3ff" stroke-width="2"/>
    <path d="M20 22 q4 -3 8 0" fill="none" stroke="#f59ac8" stroke-width="2"/>`),
  // 레몬에이드: 투명 컵 + 노란 음료 + 빨대 + 레몬 조각
  lemonade: svg(`
    <path d="M18 14 L46 14 L42 58 L22 58 Z" fill="#eaf6ff"/>
    <path d="M19.5 24 L44.5 24 L42 56 L22 56 Z" fill="#f6d54a" stroke="none"/>
    <path d="M24 30 h4 M30 38 h5 M26 46 h4" stroke="#fff6c2" stroke-width="2"/>
    <path d="M36 4 L32 40" stroke="#e2504a" stroke-width="3"/>
    <circle cx="18" cy="16" r="7" fill="#f4e06a"/>
    <path d="M18 9 v14 M11 16 h14" stroke="#e0c43a" stroke-width="1.6"/>`),
  // 코코아: 크림색 종이컵 + 갈색 뚜껑 + 슬리브 + 김
  coffee: svg(`
    <path d="M17 22 L47 22 L43 58 L21 58 Z" fill="#fff1d8"/>
    <path d="M18.5 34 L45.5 34 L44 46 L20 46 Z" fill="#c9772f"/>
    <rect x="14" y="16" width="36" height="7" rx="3" fill="#6b4a35"/>
    <path d="M26 12 q-3 -4 0 -8 M34 12 q3 -4 0 -8" fill="none" stroke="#c9b9a8" stroke-width="2"/>`),
  // 핫도그: 막대 + 노릇한 튀김옷 + 설탕 + 케첩 지그재그
  hotdog: svg(`
    <path d="M32 62 L32 46" stroke="#c9a46a" stroke-width="3"/>
    <rect x="21" y="6" width="22" height="44" rx="11" fill="#d9973f"/>
    <path d="M26 14 L38 18 L26 24 L38 28 L26 34 L38 38" fill="none" stroke="#d8402a" stroke-width="3"/>
    <path d="M25 42 h2 M36 44 h2 M30 10 h2" stroke="#fff8e6" stroke-width="2"/>`),
  // 회오리 감자: 긴 꼬치 + 꼬아 감은 감자 고리
  potato: svg(`
    <path d="M32 62 L32 2" stroke="#c9a46a" stroke-width="2.6"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<ellipse cx="32" cy="${10 + i * 8}" rx="${13 - Math.abs(i - 2.5)}" ry="4" fill="#e8b04a" transform="rotate(${i % 2 ? 10 : -10} 32 ${10 + i * 8})"/>`).join('')}
    <path d="M22 22 h3 M38 30 h3 M24 38 h3" stroke="#c98a2a" stroke-width="2"/>`),
  // 피자 한 조각: 노란 치즈 + 크러스트 + 페퍼로니
  pizza: svg(`
    <path d="M10 14 Q32 4 54 14 L32 60 Z" fill="#f2c46a"/>
    <path d="M10 14 Q32 4 54 14 Q52 20 50 22 Q32 12 14 22 Q12 20 10 14 Z" fill="#c9772f"/>
    <circle cx="27" cy="28" r="4.5" fill="#c8321f" stroke-width="2"/>
    <circle cx="38" cy="30" r="4" fill="#c8321f" stroke-width="2"/>
    <circle cx="32" cy="42" r="3.6" fill="#c8321f" stroke-width="2"/>
    <path d="M24 38 q-1 5 1 8" fill="none" stroke="#f2c46a" stroke-width="3"/>`),
};

// 한 입 먹을 때 나오는 말 (식욕 돋는 현실적인 문구, 메뉴마다 돌려 가며)
export const FOOD_LINES = {
  tteok: ['쫀득한 떡에 매콤달콤한 소스가 쏙 배었어요', '역시 떡볶이는 컵에 들고 먹어야 제맛이죠', '호호 불어 먹어도 혀끝이 얼얼하게 맛있어요', '마지막 소스까지 싹싹, 떡볶이는 못 참죠'],
  skewer: ['숯불 향이 확 올라와요, 겉은 바삭 속은 촉촉!', '달짝지근한 데리야끼 소스가 끝내줘요', '한 조각씩 빼 먹는 재미가 있어요', '공연 보면서 닭꼬치 한입, 이게 페스티벌이죠'],
  bungeo: ['역시 붕어빵은 추운 데서 먹어야 맛있어요!', '바삭한 꼬리부터 먹을까, 머리부터 먹을까…', '따끈한 팥앙금이 입안 가득 퍼져요', '호호 불어 먹으니 손까지 따뜻해져요'],
  goguma: ['껍질을 벗기니 노오란 속살에서 김이 모락모락', '달달하고 포슬포슬, 겨울엔 군고구마죠', '구운 꿀이 쫀득하게 흘러요', '후후 불어 먹는 맛이 최고예요'],
  cotton: ['입에 넣자마자 사르르 녹아요', '달콤한 구름을 먹는 기분이에요', '손끝에 묻은 설탕까지 달콤해요', '페스티벌엔 역시 솜사탕이죠'],
  lemonade: ['톡 쏘는 탄산에 상큼한 레몬 향이 확!', '목이 뻥 뚫리는 시원함이에요', '새콤달콤해서 자꾸 들이키게 돼요', '얼음이 달그락, 소리부터 시원해요'],
  coffee: ['따뜻한 코코아가 몸을 사르르 녹여요', '진한 초콜릿 향이 코끝에 퍼져요', '한 모금에 손끝까지 따뜻해져요', '모닥불 앞 코코아는 반칙이에요'],
  hotdog: ['겉은 바삭, 속은 쭉 늘어나는 치즈!', '설탕 솔솔 케첩 듬뿍이 정답이죠', '바삭한 튀김옷 소리가 경쾌해요', '한입 크게 베어 무니 행복해요'],
  potato: ['바삭바삭, 회오리 한 칸씩 돌려 먹는 맛!', '짭짤한 시즈닝에 손이 멈추질 않아요', '갓 튀겨서 고소함이 가득해요', '공연 보면서 먹기 딱 좋은 간식이에요'],
  pizza: ['치즈가 쭉— 끝도 없이 늘어나요', '뜨끈한 토마토소스에 페퍼로니가 짭조름해요', '끝부분 크러스트까지 고소해요', '피자는 역시 한 조각 더 먹고 싶어져요'],
};
export const FOOD_DONE = {
  tteok: '떡볶이 한 컵 뚝딱! 속까지 뜨끈해졌어요', skewer: '닭꼬치 한 줄 끝! 숯불 향이 아직 남아 있어요', bungeo: '붕어빵 다 먹었어요, 하나 더 먹고 싶다…',
  goguma: '군고구마 다 먹었어요, 속이 든든해요', cotton: '솜사탕 다 녹았어요, 입안이 달콤해요', lemonade: '레몬에이드 다 마셨어요, 속이 시원해요',
  coffee: '코코아 다 마셨어요, 몸이 따끈해졌어요', hotdog: '핫도그 끝! 케첩 묻은 입가는 비밀이에요', potato: '회오리 감자 다 먹었어요, 바삭함이 최고!', pizza: '피자 한 조각 끝! 또 사 먹고 싶다',
};
