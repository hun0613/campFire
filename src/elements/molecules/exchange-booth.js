// 분자: 💱 환전소 (v1.25) — 장작을 코인으로 바꿔 주는 작은 나무 부스. 줄무늬 차양 · 간판 · 저울(한쪽엔 장작, 한쪽엔 동전) · 동전 단지 · 환전 안내판
// 요소 틀: create(opts) → { group, update(dt, t), setTheme, colliders, seats }. 바닥 y=0, 정면(손님 쪽) +z. 환전원(NPC)은 뒤(-z)에 선다
//   캠핑장 광장 승강장 옆 동동이 · 아레나 도토리 (게임이 이 자리에 캐릭터를 세운다)
import * as THREE from 'three';
import { plank, pole, bulb, log, color } from '../atoms/index.js';
import { textTexture } from '../../toon.js';

export function create(opts = {}) {
  const group = new THREE.Group();
  group.userData.ds = 'exchange-booth';
  const sh = { shadow: true };
  const W = 2.2, D = 1.0;
  // 매대
  group.add(plank(W, 1.0, 0.08, 'wood.light', { y: 0.5, z: D / 2, ...sh }));
  group.add(plank(W + 0.2, 0.08, 0.6, 'wood.base', { y: 1.04, z: D / 2 - 0.15, ...sh }));
  for (const sx of [-1, 1]) group.add(plank(0.08, 1.0, D, 'wood.base', { x: sx * W / 2, y: 0.5 }));
  for (let i = 0; i < 6; i++) group.add(plank(W / 6, 0.2, 0.02, i % 2 ? 'balloon.cream' : 'balloon.sun', { x: -W / 2 + W / 12 + (i * W) / 6, y: 0.85, z: D / 2 + 0.05 }));
  // 기둥 · 줄무늬 차양
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(pole(0.045, 0.045, 2.4, 'wood.dark', { x: sx * (W / 2 - 0.05), y: 1.2, z: sz * (D / 2 - 0.05) }, 6));
  for (let i = 0; i < 6; i++) group.add(plank((W + 0.3) / 6 + 0.005, 0.05, D + 0.6, i % 2 ? 'balloon.cream' : 'balloon.sun', { x: -W / 2 - 0.15 + ((i + 0.5) * (W + 0.3)) / 6, y: 2.48, z: 0.15, rx: 0.2, ...sh }));
  // 간판
  const tex = textTexture(opts.sign || '💱 환전소', { w: 512, h: 128, size: 60, bg: color('balloon.cream'), fg: '#7a5a12', border: '#7a5a12' });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshToonMaterial({ map: tex }));
  sign.position.set(0, 2.92, 0); group.add(sign, plank(2.1, 0.58, 0.05, 'wood.dark', { y: 2.92, z: -0.04 }));
  // 저울: 받침 · 기둥 · 가로대 · 접시 둘 (왼쪽엔 장작 다섯, 오른쪽엔 동전 하나 — 「장작 5 → 🪙1」)
  const S = new THREE.Group(); S.position.set(-0.45, 1.08, D / 2 - 0.12);
  S.add(pole(0.1, 0.12, 0.05, 'metal.dark', { y: 0.025 }, 10), pole(0.018, 0.018, 0.5, 'metal.dark', { y: 0.28 }, 6));
  const beam = new THREE.Group(); beam.position.y = 0.52; S.add(beam);
  beam.add(plank(0.62, 0.025, 0.025, 'metal.dark', {}));
  const pans = [-1, 1].map((sx) => {
    const g = new THREE.Group(); g.position.x = sx * 0.3; beam.add(g);
    g.add(pole(0.004, 0.004, 0.2, 'metal.dark', { y: -0.1 }, 3), pole(0.12, 0.1, 0.02, 'food.steel', { y: -0.2 }, 12));
    return g;
  });
  for (let i = 0; i < 5; i++) pans[0].add(log(0.022, 0.16, 'wood.base', { x: -0.05 + (i % 3) * 0.05, y: -0.17 + Math.floor(i / 3) * 0.04, rz: Math.PI / 2, ry: 0.2 * i }, 6));
  pans[1].add(bulb(0.045, 'balloon.sun', { y: -0.17 }, 1.4));
  group.add(S);
  // 동전 단지 · 쌓은 동전
  group.add(pole(0.14, 0.12, 0.26, 'food.glass', { x: 0.45, y: 1.21, z: D / 2 - 0.15 }, 12));
  for (let i = 0; i < 4; i++) group.add(pole(0.05, 0.05, 0.02, 'balloon.sun', { x: 0.82, y: 1.09 + i * 0.022, z: D / 2 - 0.05 }, 10));
  for (let i = 0; i < 3; i++) group.add(bulb(0.04, 'balloon.sun', { x: 0.42 + (i - 1) * 0.06, y: 1.32 + (i % 2) * 0.03, z: D / 2 - 0.15 }, 1.6));
  // 환전 안내판 (매대 앞 기둥에 건 작은 판)
  const ntex = textTexture('장작 5개 → 🪙 1', { w: 512, h: 112, size: 50, bg: '#2b3a2f', fg: '#ffcf85', border: '#f6e3bf' });
  const note = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.26), new THREE.MeshToonMaterial({ map: ntex }));
  note.position.set(0, 0.55, D / 2 + 0.07); group.add(note);
  // 차양 아래 전구
  for (let i = 0; i < 5; i++) group.add(bulb(0.05, 'light.warm', { x: -0.9 + i * 0.45, y: 2.2, z: D / 2 + 0.28 }, 2.6));
  let tip = 0;
  return {
    group, setTheme() {}, seats: [],
    colliders: [{ x: -0.6, z: 0, r: 0.8 }, { x: 0.6, z: 0, r: 0.8 }],
    /** 환전할 때 저울이 동전 쪽으로 기울었다 돌아온다 */
    weigh() { tip = 1; },
    update(dt) { tip = Math.max(0, tip - dt * 0.8); beam.rotation.z = -Math.sin(tip * Math.PI) * 0.35; pans.forEach((p) => { p.rotation.z = -beam.rotation.z; }); },
  };
}
