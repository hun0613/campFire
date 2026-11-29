// 분자: 피크닉 테이블 (v1.24) — 아레나 푸드코트. 의자가 붙은 원목 테이블 + 가운데 파라솔 (있으면) + 테이블 위 작은 음식 접시
// 요소 틀: create(opts) → { group, update, setTheme, colliders, seats }. 바닥 y=0, 긴 쪽이 x
//   opts.parasol: 파라솔 색 (팔레트 이름) · 없으면 파라솔 없이. opts.long: 긴 공용 테이블 (3.6m)
import * as THREE from 'three';
import { plank, pole, bulb, leg } from '../atoms/index.js';
import { paint } from '../atoms/material.js';

export function create(opts = {}) {
  const group = new THREE.Group();
  group.userData.ds = 'picnic-table';
  group.userData.args = { parasol: opts.parasol, long: opts.long };
  group.userData.style = opts.long ? '긴 공용 테이블' : opts.parasol ? '파라솔 테이블' : '테이블';
  const L = opts.long ? 3.6 : 2.0;
  const sh = { shadow: true };
  group.add(plank(L, 0.07, 0.85, 'wood.light', { y: 0.76, ...sh }));                    // 테이블 판
  for (const s of [-1, 1]) group.add(plank(L, 0.06, 0.3, 'wood.light', { y: 0.45, z: s * 0.68, ...sh })); // 붙은 의자 둘
  const legsX = opts.long ? [-L / 2 + 0.3, 0, L / 2 - 0.3] : [-L / 2 + 0.3, L / 2 - 0.3];
  for (const x of legsX) {
    for (const s of [-1, 1]) group.add(leg(0.08, 0.86, 0.08, 'wood.dark', { x, y: 0.4, z: s * 0.28, rx: s * 0.45 })); // A자 다리
    group.add(plank(0.07, 0.06, 1.65, 'wood.dark', { x, y: 0.4 }));                       // 의자 받침 가로대
  }
  // 테이블 위: 접시 · 컵 (몇 개만)
  const n = opts.long ? 4 : 2;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (i + 0.5) * (L / n);
    group.add(pole(0.14, 0.12, 0.03, 'balloon.cream', { x, y: 0.81, z: (i % 2 ? 0.2 : -0.2) }, 10));
    group.add(bulb(0.06, i % 2 ? 'food.fish' : 'food.sauce', { x, y: 0.85, z: (i % 2 ? 0.2 : -0.2) }, 0.9));
    group.add(pole(0.045, 0.04, 0.13, i % 2 ? 'food.lemon' : 'balloon.cream', { x: x + 0.28, y: 0.86, z: (i % 2 ? -0.15 : 0.15) }, 8));
  }
  if (opts.parasol) {
    group.add(pole(0.03, 0.03, 2.5, 'balloon.cream', { y: 1.25 }, 6));
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.45, 0.55, 8, 1, true), paint(opts.parasol, { side: THREE.DoubleSide }));
    top.position.y = 2.42; top.castShadow = true;
    group.add(top);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.39, 8, 1, true), paint('balloon.cream', { side: THREE.DoubleSide }));
    inner.position.y = 2.5;  // 줄무늬처럼 보이게 안쪽 테두리
    inner.scale.set(1.01, 1, 1.01); inner.rotation.y = Math.PI / 8;
    group.add(inner);
    group.add(bulb(0.05, 'light.warm', { y: 2.72 }, 2.2));
  }
  const r = 0.8;
  const colliders = opts.long ? [{ x: -1.2, z: 0, r }, { x: 0, z: 0, r }, { x: 1.2, z: 0, r }] : [{ x: -0.55, z: 0, r }, { x: 0.55, z: 0, r }];
  return { group, update() {}, setTheme() {}, colliders, seats: [] };
}
