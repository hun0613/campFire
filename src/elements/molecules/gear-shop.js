// 분자: ⚔️ 장비 공방 (v1.29) — 불씨 도깨비 잡는 장비를 파는 작은 나무 부스. 빨강 · 크림 줄무늬 차양 · 간판 · 매대 위 장비 · 옆에 과녁판
// 요소 틀: create(opts) → { group, update(dt, t), setTheme, colliders, seats }. 바닥 y=0, 정면(손님 쪽) +z. 주인(NPC)은 뒤(-z)에 선다
import * as THREE from 'three';
import { plank, pole, bulb, color } from '../atoms/index.js';
import { textTexture, toon } from '../../toon.js';

export function create(opts = {}) {
  const group = new THREE.Group();
  group.userData.ds = 'gear-shop';
  const sh = { shadow: true };
  const W = 2.4, D = 1.0, RED = '#d65f4a', CREAM = '#f3e6cf';
  const mesh = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, toon(c)); m.position.set(x, y, z); m.castShadow = true; group.add(m); return m; };
  // 매대
  group.add(plank(W, 1.0, 0.08, 'wood.light', { y: 0.5, z: D / 2, ...sh }));
  group.add(plank(W + 0.2, 0.08, 0.6, 'wood.base', { y: 1.04, z: D / 2 - 0.15, ...sh }));
  for (const sx of [-1, 1]) group.add(plank(0.08, 1.0, D, 'wood.base', { x: sx * W / 2, y: 0.5 }));
  // 기둥 · 줄무늬 차양 (빨강 · 크림)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(pole(0.045, 0.045, 2.4, 'wood.dark', { x: sx * (W / 2 - 0.05), y: 1.2, z: sz * (D / 2 - 0.05) }, 6));
  for (let i = 0; i < 7; i++) {
    const m = mesh(new THREE.BoxGeometry((W + 0.3) / 7 + 0.005, 0.05, D + 0.6), i % 2 ? CREAM : RED, -W / 2 - 0.15 + ((i + 0.5) * (W + 0.3)) / 7, 2.48, 0.15);
    m.rotation.x = 0.2;
  }
  // 간판
  const tex = textTexture(opts.sign || '⚔️ 장비 공방', { w: 512, h: 128, size: 60, bg: color('balloon.cream'), fg: '#8a2f22', border: '#8a2f22' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.52), new THREE.MeshToonMaterial({ map: tex }));
  sign.position.set(0, 2.92, 0); group.add(sign, plank(2.2, 0.6, 0.05, 'wood.dark', { y: 2.92, z: -0.04 }));
  // 매대 위 장비: 뿅망치 · 물총 · 새총 · 꼬챙이
  const top = 1.1, fz = D / 2 - 0.12;
  { const h = mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.4, 6), '#ffd35a', -0.85, top + 0.03, fz); h.rotation.z = Math.PI / 2;
    const hd = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.24, 12), RED, -0.62, top + 0.09, fz); hd.rotation.x = Math.PI / 2; }
  { mesh(new THREE.BoxGeometry(0.26, 0.11, 0.08), '#3f9be8', -0.2, top + 0.06, fz);
    mesh(new THREE.SphereGeometry(0.07, 10, 8), '#ff9a3c', -0.22, top + 0.16, fz);
    const mz = mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.1, 8), '#ffd35a', -0.04, top + 0.06, fz); mz.rotation.z = Math.PI / 2; }
  { const sl = new THREE.Group(); sl.position.set(0.3, top + 0.02, fz); sl.rotation.x = -Math.PI / 2 + 0.25; group.add(sl);
    const p = (r, h, x, y, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 6), toon('#8a5a34')); m.position.set(x, y, 0); m.rotation.z = rz; sl.add(m); };
    p(0.022, 0.16, 0, 0.08, 0); p(0.018, 0.16, -0.05, 0.2, 0.4); p(0.018, 0.16, 0.05, 0.2, -0.4);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.012), toon(RED)); band.position.y = 0.27; sl.add(band); }
  for (let i = 0; i < 3; i++) mesh(new THREE.ConeGeometry(0.04, 0.08, 7), '#7a4a2c', 0.55 + i * 0.07, top + 0.04, fz + (i % 2) * 0.06); // 솔방울
  { const st = mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.7, 5), '#a5733f', 0.95, top + 0.3, fz - 0.15); st.rotation.z = 0.25;
    mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 10), '#fff6ea', 1.03, top + 0.58, fz - 0.15); }
  // 옆 과녁판 (매대 오른쪽, 손님 쪽을 본다)
  const target = new THREE.Group(); target.position.set(W / 2 + 0.75, 0, 0.2); group.add(target);
  target.add(pole(0.04, 0.05, 1.3, 'wood.dark', { y: 0.65 }, 6));
  [[0.42, CREAM], [0.32, RED], [0.21, CREAM], [0.1, RED]].forEach(([r, c], i) => {
    const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 20), toon(c)); d.rotation.x = Math.PI / 2; d.position.set(0, 1.35, 0.03 + i * 0.006); target.add(d);
  });
  // 차양 아래 전구
  for (let i = 0; i < 5; i++) group.add(bulb(0.05, 'light.warm', { x: -1.0 + i * 0.5, y: 2.2, z: D / 2 + 0.28 }, 2.6));
  let wob = 0;
  return {
    group, setTheme() {}, seats: [],
    colliders: [{ x: -0.6, z: 0, r: 0.85 }, { x: 0.6, z: 0, r: 0.85 }, { x: W / 2 + 0.75, z: 0.2, r: 0.35 }],
    /** 장비를 팔면 과녁판이 살짝 흔들린다 */
    sold() { wob = 1; },
    update(dt) { wob = Math.max(0, wob - dt * 1.2); target.rotation.z = Math.sin(wob * 14) * wob * 0.15; },
  };
}
