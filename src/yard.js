// 🎪 부스 마당 (v1.29): 동쪽 문 바로 밖. 환전소 · 펫 분양소 ↔ 장비 공방이 마주 보는 작은 장터 + 남쪽 불씨 도깨비 들판
// - 부스와 주인은 main.js 가 세운다 (shared/config.js 의 EXCHANGE · PET_SHOP · GEAR_SHOPS 자리). 여기는 바닥 · 아치 간판 · 전구 줄 · 테이블 · 들꽃
// - 진짜 조명은 늘리지 않는다: 빛나는 전구 + 기존 조명 풀이 쓰는 자리(lightSpots)만
import * as THREE from 'three';
import { toon, glow, textTexture, mulberry32 } from './toon.js';
import { YARD } from '../shared/config.js';
import { create as createTable } from './elements/molecules/picnic-table.js';
import { hangingSign } from './signs.js';
import { tag } from './ds/tag.js';

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
function inst(geo, mat, items, { cast = false } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    e.set(it.rx || 0, it.ry || 0, it.rz || 0);
    m.setMatrixAt(i, m4.compose(v.set(it.x, it.y || 0, it.z), q.setFromEuler(e), sc.set(it.sx ?? it.s ?? 1, it.sy ?? it.s ?? 1, it.sz ?? it.s ?? 1)));
    if (it.c) m.setColorAt(i, new THREE.Color(it.c));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = cast; m.receiveShadow = true;
  return m;
}
/** 기둥 둘 사이에 건 간판. 앞면은 로컬 +z */
function archSign(text, w, h, top) {
  const g = new THREE.Group();
  const tex = textTexture(text, { w: 1024, h: Math.round((1024 * h) / w), size: 112 });
  for (const s of [1, -1]) { // 앞뒤 양면
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ map: tex, emissive: new THREE.Color('#ffffff'), emissiveMap: tex, emissiveIntensity: 0.25 }));
    face.position.set(0, top, 0.05 * s); if (s < 0) face.rotation.y = Math.PI; g.add(face);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, h + 0.12, 0.07), toon('#6b4428')); back.position.y = top; g.add(back);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, top + h / 2 + 0.2, 7), toon('#6b4428')); p.position.set(s * (w / 2 + 0.12), (top + h / 2 + 0.2) / 2, 0); p.castShadow = true; g.add(p); }
  return g;
}

export function buildYard(scene) {
  const group = new THREE.Group(); group.userData.ds = 'booth-yard'; scene.add(group);
  const colliders = [], lightSpots = [], rnd = mulberry32(1290), Y = YARD, cx = Y.aisle;

  // ── 바닥: 큰길 → 마당 가운데 흙길 (끝이 둥근 길) · 들판은 조금 밝은 잔디
  const dirt = toon('#a07a52');
  const flat = (shape, mat, y) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(shape, 16), mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; group.add(m); return m; };
  const round = (x0, x1, z0, z1, r) => { // 둥근 네모 (ShapeGeometry 의 y = -z)
    const s = new THREE.Shape(); s.moveTo(x0 + r, -z0); s.lineTo(x1 - r, -z0); s.quadraticCurveTo(x1, -z0, x1, -z0 - r); s.lineTo(x1, -z1 + r); s.quadraticCurveTo(x1, -z1, x1 - r, -z1);
    s.lineTo(x0 + r, -z1); s.quadraticCurveTo(x0, -z1, x0, -z1 + r); s.lineTo(x0, -z0 - r); s.quadraticCurveTo(x0, -z0, x0 + r, -z0); return s;
  };
  tag(flat(round(cx - 3.6, cx + 3.6, 6, 21.5, 2.6), dirt, 0.035), 'yard-ground');
  tag(flat(round(cx - 1.7, cx + 1.7, 0.6, 8, 0.6), dirt, 0.033), 'yard-ground');
  tag(flat(round(cx - 1.2, cx + 1.2, 20, 27, 1.1), dirt, 0.034), 'yard-ground');

  // ── 입구 아치 · 들판 팻말 · 문 안쪽 안내판
  const arch = archSign('🎪 부스 마당', 4.4, 0.86, 3.5); arch.position.set(cx, 0, 4.6); arch.rotation.y = Math.PI; group.add(arch);
  const field = archSign('🔥 도깨비 들판', 2.2, 0.5, 1.75); field.position.set(cx + 3.6, 0, Y.meadowZ - 0.8); field.rotation.y = Math.PI; group.add(field);
  for (const s of [-1, 1]) { colliders.push({ x: cx + s * 2.32, z: 4.6, r: 0.3 }, { x: cx + 3.6 + s * 1.2, z: Y.meadowZ - 0.8, r: 0.25 }); }
  hangingSign(scene, 54, 3.2, -Math.PI / 2, { lines: [{ text: '부스 마당', dir: 'r' }, { text: '환전 · 장비 · 펫', dir: 'r' }] }, { w: 1.5, h: 0.82 }); colliders.push({ x: 54, z: 3.2, r: 0.3 });

  // ── 지그재그 전구 줄 (푸드코트처럼)
  const poles = [[61.4, 6.4], [67.7, 6.4], [59, 12], [69.6, 16.6], [61.4, 22.6], [71, 22.2]], H = 5.2;
  const order = [0, 1, 2, 3, 4, 5], bulbs = [], tones = ['#ffcf85', '#ffb36b', '#ffe2a8'];
  const wire = [];
  order.forEach((k, i) => {
    if (!i) return;
    const a = poles[order[i - 1]], b = poles[k], n = 10;
    const at = (u) => new THREE.Vector3(a[0] + (b[0] - a[0]) * u, H - Math.sin(u * Math.PI) * 0.6, a[1] + (b[1] - a[1]) * u);
    for (let j = 0; j < n; j++) { const p0 = at(j / n), p1 = at((j + 1) / n); wire.push(p0, p1); if (j) bulbs.push({ x: p0.x, y: p0.y - 0.1, z: p0.z, c: tones[j % 3] }); }
  });
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: '#3b3229' })));
  group.add(tag(inst(new THREE.CylinderGeometry(0.06, 0.09, H + 0.1, 7), toon('#5b3e27'), poles.map(([x, z]) => ({ x, y: (H + 0.1) / 2, z })), { cast: true }), 'yard-lights'));
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), bulbs.length);
  bulbs.forEach((o, i) => { bm.setMatrixAt(i, m4.makeTranslation(o.x, o.y, o.z)); bm.setColorAt(i, new THREE.Color(o.c).multiplyScalar(2.2)); });
  group.add(bm);
  for (const [x, z] of poles) colliders.push({ x, z, r: 0.25 });
  for (const z of [8.5, 14, 20]) lightSpots.push({ pos: new THREE.Vector3(cx, 3.6, z), color: new THREE.Color('#ffc98a'), intensity: 5, distance: 14 });

  // ── 쉬어 가는 테이블
  for (const [x, z, ry, parasol] of [[70.2, 7.2, 0.2, 'pet.pink'], [70.3, 19.2, -0.2, 'pet.cream']]) {
    const t = createTable({ parasol }); t.group.position.set(x, 0, z); t.group.rotation.y = ry; group.add(t.group);
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const o of t.colliders) colliders.push({ x: x + o.x * c + o.z * s, z: z - o.x * s + o.z * c, r: o.r });
  }

  // ── 들판: 들꽃 · 낮은 초롱불
  const flowers = [], lamps = [], fc = ['#ff8fb3', '#ffd36b', '#b48ae0', '#ffffff', '#ff9a6b'];
  for (let i = 0; i < 170; i++) flowers.push({ x: Y.minX + rnd() * (Y.maxX - Y.minX), y: 0.16 + rnd() * 0.12, z: Y.meadowZ + 0.6 + rnd() * (Y.maxZ - Y.meadowZ), s: 0.05 + rnd() * 0.045, c: fc[i % 5] });
  for (const [x, z] of [[58, 25], [72, 27], [57.8, 34], [71.8, 36], [62, 42.5], [68, 42.5]]) { lamps.push({ x, z }); colliders.push({ x, z, r: 0.3 }); }
  group.add(inst(new THREE.IcosahedronGeometry(1, 0), toon('#ffffff'), flowers));
  group.add(inst(new THREE.CylinderGeometry(0.05, 0.07, 1.1, 6), toon('#3b3229'), lamps.map((o) => ({ ...o, y: 0.55 }))));
  group.add(inst(new THREE.SphereGeometry(0.16, 10, 8), glow('#ffcf85', 3), lamps.map((o) => ({ ...o, y: 1.2 }))));
  for (const [x, z] of [[58, 34], [71.8, 31], [65, 42]]) lightSpots.push({ pos: new THREE.Vector3(x, 1.8, z), color: new THREE.Color('#ffc98a'), intensity: 4, distance: 13 });
  return {
    group, colliders, lightSpots,
    /** 아치를 지나 마당에 들어오면, 카메라와 나 사이에 낀 간판은 숨긴다 */
    update(cam, me) { arch.visible = !(me && me.z > 4.6 && cam.z < 5.2 && cam.distanceToSquared(arch.position) < 196); },
  };
}
