// 분자: 푸드트럭 (v1.24) — 아레나 푸드코트. 운전석이 달린 작은 트럭 + 옆 판매창 · 줄무늬 차양 · 지붕 간판 · 메뉴판 · 전구 줄 · 입간판
// 요소 틀: create(opts) → { group, update, setTheme, colliders, seats }. 바닥 y=0, 정면(손님이 서는 판매창 쪽) +z, 운전석은 +x 끝
//   opts.variant: VARIANTS 의 variant (메뉴 · 색). 실제로 음식을 사고파는 규칙은 아직 없다 (운영 정책은 나중에)
import * as THREE from 'three';
import { plank, pole, bulb, color } from '../atoms/index.js';
import { textTexture } from '../../toon.js';

export const VARIANTS = [
  { variant: 'hotdog', label: '핫도그', sign: '🌭 핫도그', body: 'balloon.red', trim: 'balloon.cream', stripes: ['balloon.red', 'balloon.cream'], ink: '#b8322c', menu: ['오리지널 핫도그', '치즈 핫도그', '감자 핫도그'], goods: ['fish', 'balloon.red', 'fish'] },
  { variant: 'lemonade', label: '레몬에이드', sign: '🍋 레몬에이드', body: 'balloon.sun', trim: 'balloon.cream', stripes: ['food.lemon', 'balloon.cream'], ink: '#8a6a12', menu: ['레몬에이드', '자몽에이드', '청포도에이드'], goods: ['food.lemon', 'stage.peach', 'food.lemon'] },
  { variant: 'coffee', label: '커피', sign: '☕ 커피 · 코코아', body: 'food.coffee', trim: 'balloon.cream', stripes: ['food.coffee', 'balloon.cream'], ink: '#5a3b26', menu: ['아메리카노', '카페라테', '따끈한 코코아'], goods: ['balloon.cream', 'food.coffee', 'balloon.cream'] },
  { variant: 'pizza', label: '화덕 피자', sign: '🍕 화덕 피자', body: 'food.tarpGreen', trim: 'balloon.cream', stripes: ['food.tarpGreen', 'balloon.cream'], ink: '#2f6b45', menu: ['마르게리타', '페퍼로니', '고구마 피자'], goods: ['food.fish', 'food.sauce', 'food.fish'] },
  { variant: 'potato', label: '회오리 감자', sign: '🍟 회오리 감자', body: 'balloon.sky', trim: 'balloon.cream', stripes: ['balloon.sky', 'balloon.cream'], ink: '#2a6c9e', menu: ['회오리 감자', '감자튀김', '치즈 볼'], goods: ['food.fish', 'food.fish', 'food.lemon'] },
];
const fix = (k) => (k === 'fish' ? 'food.fish' : k);

/** 메뉴판 (칠판에 세 줄) */
function menuTexture(title, lines, ink) {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 320;
  const g = cv.getContext('2d');
  g.fillStyle = '#2b3a2f'; g.fillRect(0, 0, 256, 320);
  g.strokeStyle = '#f6e3bf'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 310);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffcf85'; g.font = '34px Moneygraphy, sans-serif'; g.fillText('MENU', 128, 46);
  g.fillStyle = '#fff1d8'; g.font = '26px Moneygraphy, sans-serif';
  lines.forEach((t, i) => g.fillText(t, 128, 112 + i * 62));
  g.fillStyle = ink; g.fillRect(40, 280, 176, 6);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function create(opts = {}) {
  const v = VARIANTS.find((x) => x.variant === opts.variant) || VARIANTS[0];
  const group = new THREE.Group();
  group.userData.ds = 'food-truck';
  group.userData.args = { variant: v.variant };
  group.userData.style = v.label;
  const sh = { shadow: true };
  const BX = -0.7, BW = 3.8; // 짐칸(주방) 가운데 x · 길이

  // 바퀴 · 바닥 틀
  for (const x of [-2.0, 1.7]) for (const z of [-0.98, 0.98]) group.add(pole(0.38, 0.38, 0.26, 'food.tire', { x, y: 0.38, z, rx: Math.PI / 2 }, 12));
  group.add(plank(5.3, 0.28, 1.9, 'metal.dark', { x: 0.1, y: 0.62 }));
  // 짐칸 (주방) + 아래 띠
  group.add(plank(BW, 2.2, 2.2, v.body, { x: BX, y: 1.87, ...sh }));
  group.add(plank(BW + 0.02, 0.2, 2.22, v.trim, { x: BX, y: 1.05 }));
  group.add(plank(BW + 0.06, 0.1, 2.26, v.trim, { x: BX, y: 3.0 }));
  // 운전석: 몸통 · 앞유리 · 옆창 · 전조등
  group.add(plank(1.5, 1.55, 2.1, v.body, { x: 1.95, y: 1.54, ...sh }));
  group.add(plank(1.3, 0.12, 2.0, v.trim, { x: 1.9, y: 2.36 }));
  group.add(plank(0.04, 0.6, 1.8, 'food.glass', { x: 2.71, y: 1.92 }));
  for (const z of [-1.06, 1.06]) group.add(plank(0.8, 0.5, 0.02, 'food.glass', { x: 2.0, y: 1.92, z }));
  for (const z of [-0.7, 0.7]) group.add(bulb(0.09, 'light.warm', { x: 2.72, y: 1.08, z }, 2.4));

  // 판매창 (+z): 어둑한 주방 · 안쪽 불빛 · 선반 위 음식 · 매대 · 들어 올린 줄무늬 차양
  group.add(plank(2.5, 1.05, 0.02, 'food.inside', { x: BX, y: 2.05, z: 1.111 }));
  group.add(bulb(0.05, 'light.warm', { x: BX - 0.8, y: 2.45, z: 1.0 }, 2.0));
  group.add(bulb(0.05, 'light.warm', { x: BX + 0.8, y: 2.45, z: 1.0 }, 2.0));
  v.goods.forEach((k, i) => group.add(bulb(0.09, fix(k), { x: BX - 0.75 + i * 0.75, y: 1.64, z: 1.26 }, 1.15)));
  group.add(plank(2.7, 0.07, 0.42, 'wood.light', { x: BX, y: 1.54, z: 1.3, ...sh }));
  for (const sx of [-1, 1]) group.add(plank(0.06, 0.06, 0.4, 'metal.dark', { x: BX + sx * 1.2, y: 1.46, z: 1.3, rx: 0.6 }));
  const N = 6, AW = 2.9;
  for (let i = 0; i < N; i++) {
    const x = BX - AW / 2 + ((i + 0.5) * AW) / N;
    group.add(plank(AW / N + 0.005, 0.05, 0.95, v.stripes[i % 2], { x, y: 2.78, z: 1.52, rx: 0.42, ...sh }));
  }
  for (const sx of [-1, 1]) group.add(pole(0.02, 0.02, 0.62, 'metal.dark', { x: BX + sx * 1.35, y: 2.62, z: 1.62, rx: 0.9 }, 4)); // 차양 버팀대
  for (let i = 0; i < 7; i++) group.add(bulb(0.05, 'light.warm', { x: BX - 1.35 + i * 0.45, y: 2.5 - Math.abs(Math.sin(i * 1.1)) * 0.04, z: 1.95 }, 2.6));

  // 메뉴판 (판매창 옆, 운전석 쪽)
  const mt = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.78), new THREE.MeshToonMaterial({ map: menuTexture(v.label, v.menu, v.ink) }));
  mt.position.set(BX + 1.62, 1.95, 1.115);
  group.add(mt);
  // 지붕 간판
  const tex = textTexture(v.sign, { w: 512, h: 128, size: 60, bg: color('balloon.cream'), fg: v.ink, border: v.ink });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshToonMaterial({ map: tex }));
  sign.position.set(BX, 3.5, 0.32);
  group.add(sign, plank(2.7, 0.73, 0.06, 'wood.dark', { x: BX, y: 3.5, z: 0.28 }));
  for (const sx of [-1, 1]) group.add(pole(0.03, 0.03, 0.4, 'metal.dark', { x: BX + sx * 1.1, y: 3.1, z: 0.28 }, 4));

  // 입간판 (A자 칠판): 판매창 앞 왼쪽
  for (const s of [-1, 1]) group.add(plank(0.5, 0.75, 0.03, 'wood.base', { x: BX - 1.85, y: 0.36, z: 2.0 + s * 0.12, rx: s * 0.17 }));
  const ab = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.55), new THREE.MeshToonMaterial({ map: menuTexture(v.label, v.menu.slice(0, 2), v.ink) }));
  ab.position.set(BX - 1.85, 0.38, 2.14); ab.rotation.x = -0.17;
  group.add(ab);

  return {
    group, update() {}, setTheme() {}, seats: [],
    colliders: [{ x: -2.0, z: 0, r: 1.2 }, { x: -0.4, z: 0, r: 1.2 }, { x: 1.2, z: 0, r: 1.2 }, { x: 2.3, z: 0, r: 0.9 }, { x: BX - 1.85, z: 2.0, r: 0.35 }],
    /** 손님이 줄 서는 곳 (요소 기준) */
    queue: { x: BX, z: 2.3 },
  };
}
