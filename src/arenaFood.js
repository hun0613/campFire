// 🍢 아레나 푸드코트 (v1.24): 객석 양옆 날개에 포장마차 · 푸드트럭 · 테이블 · 파라솔 · 전구 지붕 · 입구 아치 · 분리수거함
// - 가게 모양은 요소 파일(food-stall · food-truck · picnic-table), 자리는 shared/config.js 의 ARENA_FOOD. 여기는 놓기 · 전구 · 바닥만
// - 실제 페스티벌 F&B 구역처럼: 가게는 바깥 둘레에 한 줄로 서서 안쪽을 보고, 가운데엔 같이 앉는 긴 테이블 · 그 위로 지그재그 전구 줄
// - 음식을 사고파는 규칙은 아직 없다 (운영 정책은 나중에). 줄 서 있는 손님 자리(queues)만 내어 준다 (관객 무리가 쓴다)
import * as THREE from 'three';
import { toon, textTexture } from './toon.js';
import { ARENA, ARENA_FOOD } from '../shared/config.js';
import { create as createStall } from './elements/molecules/food-stall.js';
import { create as createTruck } from './elements/molecules/food-truck.js';
import { create as createTable } from './elements/molecules/picnic-table.js';
import { color } from './elements/atoms/index.js';
import { tag } from './ds/tag.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** 휴대폰 부담 줄이기: 한 요소 안에서 같은 재질 조각들을 하나로 합친다 (가게 하나 ≈ 50조각 → 열 남짓). 움직이는 김(스프라이트)은 그대로 */
export function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), rel = new THREE.Matrix4();
  const by = new Map();
  // 같은 모양의 재질이면 하나로 (빛나는 전구는 부를 때마다 새 재질이라, 재질 자체가 아니라 종류 · 색 · 그림으로 묶는다)
  const sig = (m) => `${m.type}|${m.color?.r.toFixed(3)},${m.color?.g.toFixed(3)},${m.color?.b.toFixed(3)}|${m.map?.uuid || ''}|${m.side}|${m.transparent}`;
  group.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { const k = sig(o.material); if (!by.has(k)) by.set(k, []); by.get(k).push(o); } });
  for (const list of by.values()) {
    const mat = list[0].material;
    if (list.length < 2) continue;
    const geos = list.map((o) => { let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(rel.multiplyMatrices(inv, o.matrixWorld)); return g; });
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const m = new THREE.Mesh(merged, mat);
    m.castShadow = list.some((o) => o.castShadow); m.receiveShadow = list.some((o) => o.receiveShadow);
    for (const o of list) o.parent.remove(o);
    group.add(m);
  }
}

const toWorld = (o, lx, lz) => { const c = Math.cos(o.ry), s = Math.sin(o.ry); return { x: o.x + lx * c + lz * s, z: o.z - lx * s + lz * c }; };

export function buildFoodCourt(root, { colliders, lightSpots, lowSpec = false }) {
  const els = [], queues = [];
  // 날개마다 묶음 하나: 멀리(반대편 날개 · 무대 뒤) 있을 땐 날개째 그리지 않는다 (update 에서)
  const wingG = {};
  for (const w of ARENA_FOOD.wings) { const g = new THREE.Group(); g.userData.ds = 'arena-food-wing'; g.userData.c = new THREE.Vector2(w.x, 334); root.add(g); wingG[w.side] = g; }
  const wingOf = (x) => wingG[x < 0 ? -1 : 1];
  const put = (el, o, parent = wingOf(o.x), merge = true) => {
    el.group.position.set(o.x, 0, o.z); el.group.rotation.y = o.ry || 0;
    parent.add(el.group);
    if (merge) bake(el.group);
    for (const k of el.colliders || []) { const w = toWorld({ x: o.x, z: o.z, ry: o.ry || 0 }, k.x, k.z); colliders.push({ x: w.x, z: w.z, r: k.r }); }
    els.push(el);
    return el;
  };
  // ── 바닥: 날개마다 나무 칩을 깐 마당 (테마에 따라 색이 바뀐다)
  const courtMat = toon('#8a7660', {});
  for (const w of ARENA_FOOD.wings) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(22, 66), courtMat);
    g.rotation.x = -Math.PI / 2; g.position.set(w.x, 0.011, 334); g.receiveShadow = true;
    tag(g, 'arena-ground'); wingG[w.side].add(g);
  }
  // ── 가게
  for (const s of ARENA_FOOD.stalls) { const el = put(createStall({ variant: s.variant, lowSpec }), s); queues.push({ ...toWorld(s, el.queue.x, el.queue.z), ry: s.ry + Math.PI, kind: s.kind, variant: s.variant }); }
  for (const s of ARENA_FOOD.trucks) { const el = put(createTruck({ variant: s.variant }), s); queues.push({ ...toWorld(s, el.queue.x, el.queue.z), ry: s.ry + Math.PI, kind: s.kind, variant: s.variant }); }

  // ── 테이블: 날개 가운데 긴 공용 테이블 여섯 (전구 지붕 아래) + 앞뒤로 파라솔 테이블
  const PARASOL = ['food.tarp', 'booth.navy', 'food.tarpGreen', 'food.tarpPink', 'balloon.sun', 'balloon.red'];
  const tablePos = [];
  for (const w of ARENA_FOOD.wings) { // 날개마다 테이블 11개를 한 묶음으로 합친다
    const tablesG = new THREE.Group(); tablesG.userData.ds = 'picnic-table'; wingG[w.side].add(tablesG);
    const list = [];
    for (let i = 0; i < 6; i++) list.push(put(createTable({ long: true }), { x: w.x + w.side * 1.2, z: 316 + i * 6.4, ry: 0 }, tablesG, false));
    [[-4.6, 307.5], [3.2, 309], [-4.4, 356], [3.4, 359], [-1.2, 364.5]].forEach(([dx, z], i) => {
      list.push(put(createTable({ parasol: PARASOL[(i + (w.side > 0 ? 3 : 0)) % PARASOL.length] }), { x: w.x + dx * -w.side, z, ry: (i % 2 ? 0.3 : -0.25) }, tablesG, false));
    });
    for (const t of list) tablePos.push(t.group.position.clone()); // (합치기 전에 자리를 적어 둔다: 손님 자리용)
    bake(tablesG);
  }

  // ── 전구 지붕: 테이블 양옆 기둥 사이를 지그재그로 (빛나는 재질 · 인스턴스)
  const tones = ['#ffd9a0', '#ffcf85', '#ffe6c2', '#ffb877'];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const bulbSets = [];
  for (const w of ARENA_FOOD.wings) {
    const bulbs = [], posts = [];
    const xa = w.x - 5, xb = w.x + 5; // 가게 앞 줄 서는 자리와 비켜서
    const zs = []; for (let z = 312; z <= 352.1; z += 8) zs.push(z);
    for (const z of zs) posts.push([xa, z], [xb, z]);
    for (let i = 0; i < zs.length - 1; i++) {
      for (const [a, b] of [[[xa, zs[i]], [xb, zs[i + 1]]], [[xb, zs[i]], [xa, zs[i + 1]]]]) {
        const n = lowSpec ? 8 : 14; // 가벼움: 전구 수를 줄인다
        for (let k = 1; k < n; k++) { const u = k / n; bulbs.push({ x: a[0] + (b[0] - a[0]) * u, y: 4.6 - Math.sin(u * Math.PI) * 0.8, z: a[1] + (b[1] - a[1]) * u }); }
      }
    }
    const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 4.8, 6), toon(color('metal.dark')), posts.length);
  posts.forEach(([x, z], i) => { pole.setMatrixAt(i, m.compose(p.set(x, 2.4, z), q, one)); colliders.push({ x, z, r: 0.2 }); });
    tag(pole, 'arena-food-lights');
    const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 5, 3), new THREE.MeshBasicMaterial({ color: '#ffffff' }), bulbs.length);
    const warm = bulbs.map((_, i) => new THREE.Color(tones[i % tones.length]).multiplyScalar(2.4));
    const xmas = bulbs.map((_, i) => new THREE.Color(['#ff3b3b', '#ffd23b', '#3bff6e', '#3bb8ff', '#ff7ad9'][i % 5]).multiplyScalar(2.6));
    bulbs.forEach((o, i) => { bm.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q, one)); bm.setColorAt(i, warm[i]); });
    tag(bm, 'arena-food-lights');
    wingG[w.side].add(pole, bm);
    bulbSets.push({ bm, warm, xmas });
  }

  // ── 입구 아치 (객석 ↔ 날개): 안쪽 면은 날개 이름, 바깥 면은 무대 가는 길
  for (const w of ARENA_FOOD.wings) {
    const g = new THREE.Group(); g.userData.ds = 'arena-food-gate';
    g.position.set(w.side * ARENA_FOOD.gateX, 0, ARENA_FOOD.gateZ); g.rotation.y = w.side > 0 ? -Math.PI / 2 : Math.PI / 2; // +z 가 객석 쪽
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.4, 8), toon(color('wood.dark')));
      post.position.set(sx * 3.2, 2.2, 0); post.castShadow = true; g.add(post);
      const c = toWorld({ x: g.position.x, z: g.position.z, ry: g.rotation.y }, sx * 3.2, 0); colliders.push({ x: c.x, z: c.z, r: 0.3 });
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(7.0, 1.0, 0.14), toon(color('wood.base'))); beam.position.y = 4.05; g.add(beam);
    const ink = w.side < 0 ? '#b5471c' : '#2a6c9e';
    const front = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.8), new THREE.MeshToonMaterial({ map: textTexture(`${w.name} · 푸드코트`, { w: 1024, h: 124, size: 64, bg: color('balloon.cream'), fg: ink, border: ink }) }));
    front.position.set(0, 4.05, 0.08); g.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 0.8), new THREE.MeshToonMaterial({ map: textTexture('🎤 무대 · 객석 가는 길', { w: 1024, h: 124, size: 64, bg: color('balloon.cream'), fg: '#7a3b6a', border: '#7a3b6a' }) }));
    back.position.set(0, 4.05, -0.08); back.rotation.y = Math.PI; g.add(back);
    for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(tones[i % 4]).multiplyScalar(2.4) })); b.position.set(-3.2 + i * 0.8, 3.45 - Math.sin((i / 8) * Math.PI) * 0.25, 0.12); g.add(b); }
    // 깃발 줄 (아치 위)
    const FL = ['stage.pink', 'balloon.sun', 'stage.cyan', 'balloon.red', 'food.tarpGreen', 'stage.violet'];
    for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.4, 3), toon(color(FL[i % FL.length]))); f.rotation.z = Math.PI; f.position.set(-3.1 + i * 0.88, 4.75, 0); g.add(f); }
    root.add(g); bake(g);
  }

  // ── 분리수거함 (날개 앞 · 뒤)
  const BIN = ['food.binGreen', 'food.binBlue', 'food.binGray'];
  for (const w of ARENA_FOOD.wings) for (const z of [313.5, 352.5]) {
    const g = new THREE.Group(); g.userData.ds = 'arena-food-bin';
    const x = w.side * 41.6; g.position.set(x, 0, z); g.rotation.y = w.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    BIN.forEach((k, i) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.55), toon(color(k))); body.position.set(-0.62 + i * 0.62, 0.43, 0); body.castShadow = true;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.6), toon(color('metal.dark'))); lid.position.set(-0.62 + i * 0.62, 0.89, 0);
      g.add(body, lid);
    });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.34), new THREE.MeshToonMaterial({ map: textTexture('♻️ 분리수거', { w: 512, h: 104, size: 52 }) }));
    sign.position.set(0, 1.25, 0); g.add(sign);
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.05), toon(color('metal.dark'))); st.position.set(0, 1.0, -0.02); g.add(st);
    root.add(g); bake(g);
    colliders.push({ x, z, r: 1.1 });
  }

  if (lowSpec) root.traverse((o) => { if (o.userData.ds?.startsWith?.('arena-food') || o.userData.ds === 'food-stall' || o.userData.ds === 'food-truck' || o.userData.ds === 'picnic-table') o.traverse((c) => { c.castShadow = false; }); });
  // ── 빛 (조명 풀이 가까울 때만 켠다): 날개마다 가운데 셋
  for (const w of ARENA_FOOD.wings) for (const z of [318, 334, 350]) lightSpots.push({ pos: new THREE.Vector3(w.x, 3.6, z), color: new THREE.Color('#ffc98a'), intensity: 6, distance: 16 });

  return {
    queues, tables: tablePos,
    setTheme(th) {
      const g = th.ground || 'grass';
      courtMat.color.set({ wet: '#5b4a3c', snow: '#d7dfeb' }[g] || '#8a7660');
      for (const B of bulbSets) { (th.decor === 'christmas' ? B.xmas : B.warm).forEach((c, i) => B.bm.setColorAt(i, c)); B.bm.instanceColor.needsUpdate = true; }
    },
    /** eye: 카메라 자리 — 날개 가운데에서 82m 넘게 멀면 날개째 숨긴다 (78m 안으로 오면 다시: 경계에서 깜빡이지 않게) */
    update(dt, t, eye) {
      if (!root.visible) return;
      if (eye) for (const g of Object.values(wingG)) { const d = Math.hypot(eye.x - g.userData.c.x, eye.z - g.userData.c.y); if (g.visible ? d > 82 : d < 78) g.visible = !g.visible; }
      for (const el of els) if (el.group.parent?.visible !== false) el.update?.(dt, t);
    },
    /** 날개가 보이는지 (관객 무리가 푸드코트 손님 몸짓을 쉴 때) */
    wingVisible(x) { return wingOf(x).visible; },
  };
}
