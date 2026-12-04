// 분자: 열기구 — 캠핑장 ↔ 불멍 아레나를 오가는 셔틀 (v1.23). 등나무 바구니 + 줄 + 버너 + 세로 줄무늬 풍선
// 요소 틀: create(opts) → { group, update, setTheme, colliders, seats }. 바닥(바구니 밑) y=0, 정면 +z
//   바구니 안 바닥 높이는 FLOOR (게임이 탄 사람을 여기에 세운다). update(t, { burn }) : burn 0~1 버너 불꽃 세기 (날 때 세게)
//   opts.stripes: 줄무늬 색 팔레트 이름 4개
import * as THREE from 'three';
import { pole, color } from '../atoms/index.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, glow, radialTexture } from '../../toon.js';

export const FLOOR = 0.14;       // 바구니 안 바닥
export const BASKET_R = 1.9;     // 바구니 반지름 (v1.23: 여럿이 타게 1.25 → 1.9)
const WALL = 1.1;                // 바구니 벽 높이 (탄 사람 허리께)
const MOUTH_Y = 6.0;             // 풍선 아래 입구 높이
const K = 1.42;                  // 풍선 크기 배율
export const VARIANTS = [
  { stripes: ['balloon.red', 'balloon.sun', 'balloon.sky', 'balloon.cream'], label: '노을 줄무늬' },
  { stripes: ['stage.violet', 'stage.pink', 'balloon.cream', 'stage.cyan'], label: '페스티벌' },
];

// 💡 날씨 조명 (v1.31): 풍선 세로줄 · 밧줄에 전구, 가운데 띠와 바구니에 테마 모양 등. 실제 조명은 게임의 조명 풀이 바구니 자리(light)에 하나 켠다
const LIGHTS = {
  clear: { bulbs: ['#ff9a3a', '#ffd083'], mark: ['#ffc24a', '#ffe9b8'], cast: '#ffc07a', speed: 1.6 },               // 따뜻한 알전구 + 별
  rain: { bulbs: ['#2f8fff', '#62d4ff'], mark: ['#3f9dff', '#7fe0ff'], cast: '#8fd0ff', speed: 2.6 },                 // 물방울 전구 + 물방울
  snow: { bulbs: ['#d6e8ff', '#7fb2ff'], mark: ['#a9d0ff', '#f2f8ff'], cast: '#d5e6ff', speed: 1.0 },                 // 얼음 조각 전구 + 눈송이
  christmas: { bulbs: ['#ff3b30', '#2fe06a', '#ffcf4a', '#ff3b30', '#4aa8ff'], mark: ['#ffffff'], cast: '#ffc08a', speed: 3.2 }, // 색색 전구 + 트리
};
const white = (g, c = '#ffffff') => { const n = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c); n.deleteAttribute('uv'); n.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n.attributes.position.count }, () => [k.r, k.g, k.b]).flat(), 3)); return n; };
const flat = (pts, c) => white(new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))), c);
const DROP = [[0, 0.62], [0.14, 0.34], [0.32, 0.05], [0.38, -0.18], [0.3, -0.42], [0.14, -0.55], [0, -0.58], [-0.14, -0.55], [-0.3, -0.42], [-0.38, -0.18], [-0.32, 0.05], [-0.14, 0.34]];
const star = (R, r, x = 0, y = 0) => Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI) / 5, d = i % 2 ? r : R; return [x + Math.cos(a) * d, y + Math.sin(a) * d]; });
const MAKE = {
  clear: () => [white(new THREE.SphereGeometry(0.15, 8, 6)), flat(star(0.62, 0.28))],
  rain: () => [white(new THREE.LatheGeometry([[0, -0.19], [0.11, -0.15], [0.15, -0.06], [0.11, 0.06], [0.04, 0.19], [0, 0.26]].map(([x, y]) => new THREE.Vector2(x, y)), 8)), flat(DROP)],
  snow: () => {
    const arms = [];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3, bar = (w, h, d, o, r) => white(new THREE.PlaneGeometry(w, h)).rotateZ(r).translate(d, o, 0).rotateZ(a);
      arms.push(bar(0.62, 0.09, 0.31, 0, 0), bar(0.24, 0.07, 0.45, 0.08, 0.9), bar(0.24, 0.07, 0.45, -0.08, -0.9));
    }
    return [white(new THREE.OctahedronGeometry(0.15).scale(0.8, 1.7, 0.8)), mergeGeometries(arms)];
  },
  christmas: () => [white(new THREE.SphereGeometry(0.17, 8, 6)), mergeGeometries([
    flat([[-0.09, -0.62], [0.09, -0.62], [0.09, -0.4], [-0.09, -0.4]], '#b5713a'),
    flat([[-0.5, -0.42], [0.5, -0.42], [0, 0.12]], '#1fb457'), flat([[-0.4, -0.12], [0.4, -0.12], [0, 0.36]], '#26c463').translate(0, 0, 0.004), flat([[-0.28, 0.16], [0.28, 0.16], [0, 0.56]], '#37d876').translate(0, 0, 0.008),
    flat(star(0.17, 0.08, 0, 0.6), '#ffe14a').translate(0, 0, 0.012)])],
};
const lightGeo = {};
const PROFILE = [[0.82, 0], [1.25, 0.5], [2.4, 1.6], [3.7, 3.2], [4.45, 4.9], [4.6, 6.0], [4.35, 7.2], [3.6, 8.3], [2.4, 9.1], [1.0, 9.5], [0, 9.6]]; // 풍선 옆모습 [반지름, 높이]

/** 풍선 몸통: 옆모습(반지름, 높이)을 돌려 만들고, 세로 줄무늬 · 가운데 띠를 면마다 칠한다 */
function envelope(stripes) {
  const prof = PROFILE
    .map(([r, y]) => new THREE.Vector2(r * K, y * K));
  const SEG = 24;
  const geo = new THREE.LatheGeometry(prof, SEG).toNonIndexed();
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const cols = stripes.map((k) => new THREE.Color(color(k)));
  const band = new THREE.Color(color('balloon.cream'));
  for (let i = 0; i < pos.count; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 3; k++) { x += pos.getX(i + k); y += pos.getY(i + k); z += pos.getZ(i + k); }
    x /= 3; y /= 3; z /= 3;
    const a = (Math.atan2(x, z) / (Math.PI * 2) + 1) % 1;
    let c = cols[Math.floor(a * SEG) % cols.length];
    if (y > 4.95 * K && y < 5.75 * K) c = band; // 가운데 띠
    for (let k = 0; k < 3; k++) c.toArray(col, (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, toon('#ffffff', { vertexColors: true }));
  m.position.y = MOUTH_Y;
  m.castShadow = true;
  return m;
}

export function create(opts = {}) {
  const stripes = opts.stripes || VARIANTS[0].stripes;
  const group = new THREE.Group();
  group.userData.ds = 'hot-air-balloon';
  group.userData.args = { stripes };

  // 바구니: 등나무 통 (안이 보이게 위는 열려 있다) + 가죽 테 + 바닥
  const wicker = toon(color('balloon.wicker'), { side: THREE.DoubleSide });
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(BASKET_R, BASKET_R * 0.94, WALL, 24, 1, true), wicker);
  basket.position.y = WALL / 2; basket.castShadow = true;
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(BASKET_R * 0.94, BASKET_R * 0.94, 0.1, 24), toon(color('balloon.rim'))); // 막힌 바닥 (아래에서 올려다봐도 뚫려 보이지 않게)
  floor.position.y = FLOOR - 0.07;
  const rimMat = toon(color('balloon.rim'));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(BASKET_R, 0.08, 6, 32), rimMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = WALL;
  const foot = new THREE.Mesh(new THREE.TorusGeometry(BASKET_R * 0.95, 0.07, 6, 32), rimMat);
  foot.rotation.x = Math.PI / 2; foot.position.y = 0.06;
  // 등나무 짜임: 가로 줄 몇 개
  for (const y of [0.37, 0.74]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(BASKET_R * (1 - y * 0.05) + 0.01, 0.028, 4, 32), rimMat);
    r.rotation.x = Math.PI / 2; r.position.y = y; group.add(r);
  }
  group.add(basket, floor, rim, foot);

  // 줄: 바구니 테에서 풍선 입구로 8개
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    const A = new THREE.Vector3(Math.sin(a) * BASKET_R * 0.97, WALL, Math.cos(a) * BASKET_R * 0.97);
    const B = new THREE.Vector3(Math.sin(a) * 0.82 * K, MOUTH_Y + 0.05, Math.cos(a) * 0.82 * K);
    const rope = pole(0.018, 0.018, A.distanceTo(B), 'balloon.rim', {}, 4);
    rope.position.copy(A).add(B).multiplyScalar(0.5);
    rope.quaternion.setFromUnitVectors(up, B.clone().sub(A).normalize());
    group.add(rope);
  }
  // 버너: 입구 아래 쇠 틀 + 불꽃 (빛나는 공 + 빛무리)
  group.add(pole(0.42, 0.46, 0.32, 'metal.dark', { y: MOUTH_Y - 1.1 }, 12)); // 버너 틀
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; group.add(pole(0.025, 0.025, MOUTH_Y - 1.3 - WALL, 'metal.dark', { x: Math.sin(a) * 0.4, y: (MOUTH_Y - 1.3 + WALL) / 2, z: Math.cos(a) * 0.4 }, 4)); } // 버너를 받치는 쇠막대
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), glow(color('balloon.flame'), 3.2));
  flame.position.y = MOUTH_Y - 0.7;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: radialTexture(), color: color('balloon.flame'), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  halo.position.y = MOUTH_Y; halo.scale.setScalar(4);
  group.add(flame, halo);

  // 풍선 아래 치마 + 몸통
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.84 * K, 1.0 * K, 1.1, 20, 1, true), toon(color('balloon.skirt'), { side: THREE.DoubleSide }));
  skirt.position.y = MOUTH_Y - 0.5;
  group.add(skirt, envelope(stripes));
  // 안에서 버너 불빛을 받아 은은히 빛나는 풍선 속 (밤에도 풍선이 보이게)
  const inner = new THREE.Mesh(new THREE.SphereGeometry(3.9 * K, 16, 12), new THREE.MeshBasicMaterial({ color: color('balloon.flame'), transparent: true, opacity: 0.0, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending }));
  inner.position.y = MOUTH_Y + 5.6 * K;
  group.add(inner);

  // 💡 날씨 조명: 전구 두 무리(번갈아 반짝) + 테마 모양 등. 모두 인스턴스라 그리기 3번
  const spots = [[], []], o = new THREE.Object3D();
  for (let m = 0; m < 12; m++) { // 풍선 세로줄 12개
    const a = (m / 12) * Math.PI * 2;
    let s = 0.5, k = 0; // 옆모습을 따라 같은 간격으로
    for (let i = 1; i < PROFILE.length - 1; i++) {
      const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i], len = Math.hypot(r1 - r0, y1 - y0);
      for (; s < len; s += 1.05) { const t = s / len, r = (r0 + (r1 - r0) * t) * K + 0.1, y = y0 + (y1 - y0) * t; if (y < 4.8 || y > 5.9) spots[(m + k) % 2].push([Math.sin(a) * r, MOUTH_Y + y * K, Math.cos(a) * r, 1]); k++; }
      s -= len;
    }
  }
  for (let i = 0; i < 10; i++) { // 바구니 밧줄
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    for (let k = 0; k < 6; k++) { const t = 0.12 + k * 0.15, r = BASKET_R * 0.97 * (1 - t) + 0.82 * K * t + 0.04; spots[(i + k) % 2].push([Math.sin(a) * r, WALL + (MOUTH_Y - WALL) * t, Math.cos(a) * r, 0.42]); }
  }
  const bulbMats = [0, 1].map(() => new THREE.MeshBasicMaterial({ vertexColors: true }));
  const [g0, gm] = (lightGeo.clear ||= MAKE.clear());
  const bulbs = spots.map((list, b) => {
    const m = new THREE.InstancedMesh(g0, bulbMats[b], list.length);
    list.forEach(([x, y, z, s], i) => { o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    group.add(m);
    return m;
  });
  const marks = new THREE.InstancedMesh(gm, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 20);
  for (let i = 0; i < 20; i++) { // 풍선 띠 10개 · 바구니 둘레 10개
    const top = i < 10, a = ((i % 10) / 10) * Math.PI * 2 + (top ? 0.13 : 0), r = top ? 4.56 * K + 0.1 : BASKET_R + 0.07;
    o.position.set(Math.sin(a) * r, top ? MOUTH_Y + 5.35 * K : 0.58, Math.cos(a) * r); o.rotation.set(0, a, 0); o.scale.setScalar(top ? 1 : 0.36); o.updateMatrix(); marks.setMatrixAt(i, o.matrix);
  }
  group.add(marks);
  const cast = new THREE.Color();
  let L = LIGHTS.clear;
  function setTheme(id) {
    const key = LIGHTS[id] ? id : 'clear';
    L = LIGHTS[key];
    const [gb, gk] = (lightGeo[key] ||= MAKE[key]()), c = new THREE.Color();
    bulbs.forEach((m, b) => { m.geometry = gb; for (let i = 0; i < m.count; i++) m.setColorAt(i, c.set(L.bulbs[(L.bulbs.length > 2 ? i * 2 + b : b) % L.bulbs.length])); m.instanceColor.needsUpdate = true; });
    marks.geometry = gk;
    for (let i = 0; i < marks.count; i++) marks.setColorAt(i, c.set(L.mark[i % L.mark.length]));
    marks.instanceColor.needsUpdate = true;
    cast.set(L.cast);
  }
  setTheme('clear');

  return {
    group,
    light: cast, // 바구니를 비추는 빛 색 (게임이 조명 풀로 켠다)
    floorY: FLOOR,
    update(t, { burn = 0.2 } = {}) {
      const f = 0.75 + Math.sin(t * 17) * 0.12 + Math.sin(t * 9.3) * 0.13;
      const k = 0.25 + burn * 0.75;
      flame.scale.set(1, 0.8 + k * 1.6 * f, 1);
      halo.material.opacity = (0.25 + 0.5 * k) * f;
      inner.material.opacity = 0.04 + 0.1 * k * f;
      const tw = Math.sin(t * L.speed); // 두 무리가 번갈아 반짝
      bulbMats[0].color.setScalar(1.35 + tw * 0.5); bulbMats[1].color.setScalar(1.35 - tw * 0.5);
      marks.material.color.setScalar(1.35 + Math.sin(t * L.speed * 0.5) * 0.2);
    },
    setTheme, // 'clear' | 'rain' | 'snow' | 'christmas'
    colliders: [{ x: 0, z: 0, r: BASKET_R + 0.25 }],
    seats: [],
  };
}
