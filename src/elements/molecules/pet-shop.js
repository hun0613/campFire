// 분자: 🐾 마시멜로 펫분양소 (v1.28) — 분홍 · 크림 줄무늬 차양의 작은 나무 매대 + 옆 울타리 케이지
//   케이지 안에서는 분양을 기다리는 마시멜로 네 마리가 강아지처럼 돌아다니고, 쉬고, 서로 쫓아다니고, 손님이 오면 울타리 쪽으로 몰려와 반긴다
// 요소 틀: create(opts) → { group, update(dt, t), setTheme, colliders, seats }. 바닥 y=0, 정면(손님 쪽) +z. 분양원(NPC)은 뒤(-z)에 선다
import * as THREE from 'three';
import { plank, pole, bulb, color } from '../atoms/index.js';
import { textTexture } from '../../toon.js';
import { PenPet } from '../../pets.js';
import { PETS } from '../../../shared/config.js';

export function create(opts = {}) {
  const group = new THREE.Group();
  group.userData.ds = 'pet-shop';
  const sh = { shadow: true };
  const W = 2.8, D = 1.0;
  // 매대
  group.add(plank(W, 0.9, 0.08, 'wood.light', { y: 0.45, z: D / 2, ...sh }));
  group.add(plank(W + 0.2, 0.08, 0.66, 'wood.base', { y: 0.94, z: D / 2 - 0.15, ...sh }));
  for (const sx of [-1, 1]) group.add(plank(0.08, 0.9, D, 'wood.base', { x: sx * W / 2, y: 0.45 }));
  for (let i = 0; i < 7; i++) group.add(plank(W / 7, 0.2, 0.02, i % 2 ? 'pet.cream' : 'pet.pink', { x: -W / 2 + W / 14 + (i * W) / 7, y: 0.76, z: D / 2 + 0.05 }));
  // 기둥 · 줄무늬 차양
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) group.add(pole(0.045, 0.045, 2.4, 'wood.dark', { x: sx * (W / 2 - 0.05), y: 1.2, z: sz * (D / 2 - 0.05) }, 6));
  for (let i = 0; i < 8; i++) group.add(plank((W + 0.3) / 8 + 0.005, 0.05, D + 0.6, i % 2 ? 'pet.cream' : 'pet.pink', { x: -W / 2 - 0.15 + ((i + 0.5) * (W + 0.3)) / 8, y: 2.48, z: 0.15, rx: 0.2, ...sh }));
  // 간판
  const tex = textTexture(opts.sign || '🐾 마시멜로 분양소', { w: 640, h: 128, size: 56, bg: color('pet.cream'), fg: color('pet.ink'), border: color('pet.ink') });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.5), new THREE.MeshToonMaterial({ map: tex }));
  sign.position.set(0, 2.92, 0); group.add(sign, plank(2.6, 0.58, 0.05, 'wood.dark', { y: 2.92, z: -0.04 }));
  // 매대 옆 울타리 케이지 (정면에서 봐서 매대 오른쪽 = 로컬 -x). 바닥 잔디 매트 · 강아지 집 · 물그릇 · 공
  const PX = -(W / 2 + 0.45 + 1.8), PZ = 0.35, HX = 1.8, HZ = 1.55; // 케이지 가운데 · 반폭
  const pen = new THREE.Group(); pen.position.set(PX, 0, PZ); group.add(pen);
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2), new THREE.MeshToonMaterial({ color: '#9fcf7a' }));
  mat.rotation.x = -Math.PI / 2; mat.position.y = 0.012; mat.receiveShadow = true; pen.add(mat);
  for (const [x0, z0, x1, z1] of [[-HX, -HZ, HX, -HZ], [-HX, HZ, HX, HZ], [-HX, -HZ, -HX, HZ], [HX, -HZ, HX, HZ]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), alongX = z0 === z1, n = Math.round(len / 0.45);
    for (let i = 0; i <= n; i++) { const u = i / n; pen.add(pole(0.035, 0.035, 0.62, i % 2 ? 'pet.cream' : 'wood.light', { x: x0 + (x1 - x0) * u, y: 0.31, z: z0 + (z1 - z0) * u }, 6)); }
    for (const y of [0.25, 0.55]) pen.add(plank(alongX ? len + 0.08 : 0.06, 0.06, alongX ? 0.06 : len + 0.08, 'pet.pink', { x: (x0 + x1) / 2, y, z: (z0 + z1) / 2, ...sh }));
  }
  // 강아지 집 (안쪽 뒤 구석) · 물그릇 · 공
  const house = new THREE.Group(); house.position.set(HX - 0.45, 0, -HZ + 0.4); house.rotation.y = -0.5; pen.add(house);
  house.add(plank(0.62, 0.42, 0.55, 'pet.cream', { y: 0.21, ...sh }));
  for (const sx of [-1, 1]) house.add(plank(0.44, 0.05, 0.62, 'pet.pink', { x: sx * 0.16, y: 0.53, rz: sx * -0.62, ...sh }));
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#3a2a2a' }));
  door.position.set(0, 0.02, 0.278); door.scale.y = 1.4; house.add(door);
  pen.add(pole(0.12, 0.1, 0.07, 'pet.ink', { x: -HX + 0.35, y: 0.035, z: -HZ + 0.35 }, 14));
  const water = new THREE.Mesh(new THREE.CircleGeometry(0.1, 14), new THREE.MeshBasicMaterial({ color: '#7fc8ff' })); water.rotation.x = -Math.PI / 2; water.position.set(-HX + 0.35, 0.072, -HZ + 0.35); pen.add(water);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), new THREE.MeshToonMaterial({ color: '#ffd36b' })); ball.position.set(0.3, 0.07, 0.4); ball.castShadow = true; pen.add(ball);
  // 울타리 앞 작은 팻말
  const ptex = textTexture('분양을 기다려요 🤍', { w: 512, h: 112, size: 46, bg: color('pet.cream'), fg: color('pet.ink'), border: color('pet.ink') });
  const ptag = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.22), new THREE.MeshToonMaterial({ map: ptex })); ptag.position.set(-HX + 0.55, 0.92, HZ + 0.06); pen.add(ptag); // 울타리 모서리 기둥 위 (펫들 얼굴을 가리지 않게)
  pen.add(pole(0.03, 0.03, 0.95, 'wood.dark', { x: -HX + 0.55, y: 0.47, z: HZ + 0.03 }, 6), plank(1.06, 0.27, 0.03, 'wood.dark', { x: -HX + 0.55, y: 0.92, z: HZ + 0.035 }));
  const pets = PETS.map((P, i) => { const pp = new PenPet(P.id, { hx: HX - 0.3, hz: HZ - 0.3 }, i); pen.add(pp.root); return pp; });
  const vLocal = new THREE.Vector3();
  const penColliders = [];
  for (const [x0, z0, x1, z1] of [[-HX, -HZ, HX, -HZ], [-HX, HZ, HX, HZ], [-HX, -HZ, -HX, HZ], [HX, -HZ, HX, HZ]]) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.6);
    for (let i = 0; i <= n; i++) penColliders.push({ x: PX + x0 + ((x1 - x0) * i) / n, z: PZ + z0 + ((z1 - z0) * i) / n, r: 0.38 });
  }
  // 안내판
  const ntex = textTexture('코인으로 분양받아요 🪙', { w: 512, h: 112, size: 46, bg: '#2b3a2f', fg: '#ffcf85', border: '#f6e3bf' });
  const note = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.28), new THREE.MeshToonMaterial({ map: ntex }));
  note.position.set(0, 0.42, D / 2 + 0.07); group.add(note);
  for (let i = 0; i < 6; i++) group.add(bulb(0.05, 'light.warm', { x: -1.15 + i * 0.46, y: 2.2, z: D / 2 + 0.28 }, 2.6));
  let t = 0;
  return {
    group, setTheme() {}, seats: [], penPets: pets, moving: [ball, ...pets.map((p) => p.root)], // moving: 게임이 부품을 합칠 때 그대로 두는 것
    colliders: [{ x: -0.85, z: 0, r: 0.8 }, { x: 0, z: 0, r: 0.8 }, { x: 0.85, z: 0, r: 0.8 }, ...penColliders],
    /** viewer: 지금 보는 사람의 월드 위치 (울타리 가까이 오면 펫들이 반긴다) */
    update(dt, viewer) {
      t += dt;
      let visitor = null;
      if (viewer) { vLocal.set(viewer.x, 0, viewer.z); pen.worldToLocal(vLocal); if (Math.abs(vLocal.x) < HX + 2.2 && Math.abs(vLocal.z) < HZ + 2.2) visitor = { x: vLocal.x, y: vLocal.z }; }
      for (const pp of pets) pp.update(dt, pets.filter((o) => o !== pp), visitor);
      ball.position.x = 0.3 + Math.sin(t * 0.4) * 0.5; ball.rotation.z = -t * 2.2;
    },
  };
}
