// 분자: 포장마차 (v1.24) — 아레나 푸드코트 야식 골목. 주황 천막 지붕 · 말아 올린 앞 천 · 스테인리스 매대 · 빨간 등 · 빨간 플라스틱 의자 · 김
// 요소 틀: create(opts) → { group, update(dt, t), setTheme, colliders, seats, queue }. 바닥 y=0, 정면(손님 쪽) +z
//   opts.variant: VARIANTS 의 variant. 매대 위 음식 모양이 다르다 (떡볶이 판 · 숯불 꼬치 · 붕어빵 틀 · 고구마 드럼통 · 솜사탕 기계)
import * as THREE from 'three';
import { plank, pole, bulb, cloth, color, shine } from '../atoms/index.js';
import { textTexture, radialTexture } from '../../toon.js';

export const VARIANTS = [
  { variant: 'tteok', label: '떡볶이 · 어묵', sign: '🍢 떡볶이 · 어묵', tarp: 'food.tarp', ink: '#b5471c' },
  { variant: 'skewer', label: '닭꼬치', sign: '🍗 숯불 닭꼬치', tarp: 'food.tarpRed', ink: '#a8322c' },
  { variant: 'bungeo', label: '붕어빵', sign: '🐟 붕어빵', tarp: 'booth.navy', ink: '#2f4a7a' },
  { variant: 'goguma', label: '군고구마', sign: '🍠 군고구마', tarp: 'food.tarp', ink: '#7a3b4a' },
  { variant: 'cotton', label: '솜사탕 · 츄러스', sign: '🍭 솜사탕 · 츄러스', tarp: 'food.tarpPink', ink: '#b8457a' },
];

export function create(opts = {}) {
  const v = VARIANTS.find((x) => x.variant === opts.variant) || VARIANTS[0];
  const group = new THREE.Group();
  group.userData.ds = 'food-stall';
  group.userData.args = { variant: v.variant };
  group.userData.style = v.label;
  const sh = { shadow: true };
  const W = 2.8, D = 2.1, H = 2.3;

  // 기둥 4 · 천막 지붕 (앞뒤로 기운 박공) · 뒤 벽 · 옆 위쪽 천
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(pole(0.035, 0.035, H, 'metal.dark', { x: sx * W / 2, y: H / 2, z: sz * D / 2 }, 6));
  for (const s of [-1, 1]) group.add(plank(W + 0.3, 0.05, D / 2 / Math.cos(0.42) + 0.2, v.tarp, { y: H + 0.24, z: s * (D / 4 + 0.08), rx: s * 0.42, ...sh }));
  group.add(cloth(W, H, v.tarp, { y: H / 2, z: -D / 2 }));
  for (const s of [-1, 1]) group.add(cloth(D, 0.9, v.tarp, { x: s * W / 2, y: H - 0.45, ry: Math.PI / 2 }));
  group.add(pole(0.11, 0.11, W + 0.2, v.tarp, { y: H - 0.05, z: D / 2 + 0.05, rz: Math.PI / 2 }, 10)); // 말아 올린 앞 천 (비닐 포장)
  // 간판 (지붕 위)
  const tex = textTexture(v.sign, { w: 512, h: 128, size: 56, bg: color('balloon.cream'), fg: v.ink, border: v.ink });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.58), new THREE.MeshToonMaterial({ map: tex }));
  sign.position.set(0, H + 0.82, 0.05);
  group.add(sign, plank(2.4, 0.66, 0.05, 'wood.dark', { y: H + 0.82, z: 0.01 }));
  // 빨간 등 둘 (앞 모서리)
  for (const sx of [-1, 1]) { group.add(pole(0.01, 0.01, 0.2, 'metal.dark', { x: sx * (W / 2 - 0.15), y: H - 0.2, z: D / 2 - 0.05 }, 4)); group.add(bulb(0.13, 'food.lantern', { x: sx * (W / 2 - 0.15), y: H - 0.4, z: D / 2 - 0.05 }, 2.2)); }

  // 매대 (스테인리스) + 위판
  group.add(plank(W - 0.15, 0.88, 0.62, 'food.steel', { y: 0.44, z: 0.55, ...sh }));
  group.add(plank(W - 0.05, 0.05, 0.7, 'food.steelDark', { y: 0.9, z: 0.55 }));
  const top = 0.93;
  const steam = []; // 김: 위로 피어오르며 흐려지는 동그라미
  const puff = (x, z, n = 3) => {
    if (opts.lowSpec) return; // 가벼움: 김(반투명 겹침)은 뺀다
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture(), color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
      s.position.set(x, top + 0.2, z); s.scale.setScalar(0.3);
      group.add(s); steam.push({ s, x, z, ph: i / n });
    }
  };
  if (v.variant === 'tteok') {
    group.add(plank(1.1, 0.08, 0.5, 'food.steelDark', { x: -0.55, y: top + 0.05, z: 0.55 }));    // 떡볶이 철판
    group.add(plank(1.0, 0.03, 0.42, 'food.sauce', { x: -0.55, y: top + 0.1, z: 0.55 }));
    for (let i = 0; i < 9; i++) group.add(pole(0.03, 0.03, 0.16, 'balloon.cream', { x: -0.95 + (i % 5) * 0.2, y: top + 0.12, z: 0.45 + Math.floor(i / 5) * 0.2, rz: Math.PI / 2 }, 5));
    group.add(plank(0.9, 0.12, 0.5, 'food.steelDark', { x: 0.65, y: top + 0.07, z: 0.55 }));     // 어묵 통
    for (let i = 0; i < 6; i++) group.add(pole(0.006, 0.006, 0.45, 'wood.light', { x: 0.35 + i * 0.12, y: top + 0.32, z: 0.5 + (i % 2) * 0.1, rx: 0.15 }, 3));
    puff(-0.55, 0.55); puff(0.65, 0.55, 2);
  } else if (v.variant === 'skewer') {
    group.add(plank(1.8, 0.14, 0.42, 'metal.dark', { y: top + 0.07, z: 0.55 }));                  // 숯불 화로
    group.add(plank(1.7, 0.02, 0.34, shine('food.ember', 1.8), { y: top + 0.15, z: 0.55 })); // 빨갛게 달아오른 숯
    for (let i = 0; i < 8; i++) {
      group.add(pole(0.008, 0.008, 0.55, 'wood.light', { x: -0.75 + i * 0.21, y: top + 0.2, z: 0.55, rx: Math.PI / 2 }, 3));
      for (const dz of [-0.08, 0.04]) group.add(bulb(0.045, 'food.fish', { x: -0.75 + i * 0.21, y: top + 0.21, z: 0.55 + dz }, 0.9));
    }
    puff(-0.4, 0.55, 2); puff(0.4, 0.55, 2);
  } else if (v.variant === 'bungeo') {
    group.add(plank(1.6, 0.1, 0.5, 'metal.dark', { x: -0.3, y: top + 0.05, z: 0.55 }));          // 붕어빵 틀
    for (let i = 0; i < 6; i++) group.add(plank(0.22, 0.04, 0.12, 'food.fish', { x: -0.9 + i * 0.24, y: top + 0.12, z: 0.55 + (i % 2 ? 0.08 : -0.08), ry: 0.1 }));
    group.add(plank(0.6, 0.18, 0.4, 'wood.light', { x: 0.95, y: top + 0.09, z: 0.55 }));          // 다 구운 빵 바구니
    for (let i = 0; i < 4; i++) group.add(plank(0.2, 0.04, 0.1, 'food.fish', { x: 0.85 + (i % 2) * 0.2, y: top + 0.2 + Math.floor(i / 2) * 0.04, z: 0.5 + (i % 2) * 0.1, ry: 0.4 * i }));
    puff(-0.3, 0.55);
  } else if (v.variant === 'goguma') {
    group.add(pole(0.32, 0.32, 0.8, 'food.steelDark', { x: -0.55, y: top + 0.1, z: 0.4, rz: Math.PI / 2 }, 12)); // 드럼통 화덕 (옆으로 눕힌)
    group.add(pole(0.06, 0.06, 1.6, 'metal.dark', { x: -0.95, y: top + 0.9, z: 0.4 }, 6));        // 굴뚝
    group.add(bulb(0.08, 'food.ember', { x: -0.15, y: top + 0.05, z: 0.68 }, 1.8));
    for (let i = 0; i < 5; i++) group.add(bulb(0.08, 'food.goguma', { x: 0.45 + (i % 3) * 0.2, y: top + 0.07 + (i > 2 ? 0.08 : 0), z: 0.5 + (i % 2) * 0.12 }, 0.8));
    puff(-0.95, 0.4, 4);
  } else {
    group.add(pole(0.32, 0.22, 0.32, 'food.steel', { x: -0.55, y: top + 0.16, z: 0.55 }, 14));   // 솜사탕 기계
    group.add(pole(0.33, 0.33, 0.02, 'food.cottonPink', { x: -0.55, y: top + 0.33, z: 0.55 }, 14));
    for (let i = 0; i < 5; i++) {                                                                     // 막대에 꽂힌 솜사탕
      const x = 0.25 + i * 0.2;
      group.add(pole(0.008, 0.008, 0.5, 'balloon.cream', { x, y: top + 0.25, z: 0.45 }, 3));
      group.add(bulb(0.13, i % 2 ? 'food.cottonBlue' : 'food.cottonPink', { x, y: top + 0.56, z: 0.45 }, 1.05));
    }
    for (let i = 0; i < 4; i++) group.add(pole(0.025, 0.025, 0.35, 'food.fish', { x: 0.4 + i * 0.12, y: top + 0.18, z: 0.72, rz: 0.15 }, 5)); // 츄러스
  }

  // 빨간 플라스틱 의자 둘 (앞)
  for (const sx of [-0.85, 0.85]) {
    group.add(pole(0.19, 0.16, 0.42, 'food.stool', { x: sx, y: 0.21, z: 1.55 }, 10));
    group.add(pole(0.2, 0.2, 0.03, 'food.stool', { x: sx, y: 0.43, z: 1.55 }, 10));
  }

  return {
    group, setTheme() {}, seats: [],
    update(dt, t) {
      if (!group.parent?.visible && group.parent) return;
      for (const p of steam) {
        const u = (t * 0.35 + p.ph) % 1;
        p.s.position.set(p.x + Math.sin(t * 1.3 + p.ph * 6) * 0.06 * u, top + 0.2 + u * 1.0, p.z);
        p.s.scale.setScalar(0.22 + u * 0.5);
        p.s.material.opacity = Math.sin(u * Math.PI) * 0.32;
      }
    },
    colliders: [{ x: -0.75, z: 0.1, r: 1.15 }, { x: 0.75, z: 0.1, r: 1.15 }],
    queue: { x: 0, z: 2.3 },
  };
}
