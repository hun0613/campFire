// 🏮 아레나 페스티벌 가로등 (v1.26.6): 어두운 객석 둘레 · 뒤쪽 마당 · 앞 모서리에 두 갈래 가로등
//   - 진짜 조명은 늘리지 않는다: 가로등마다 「조명 자리」만 두고, 카메라 가까운 몇 곳에만 조명 풀(7 · 5 · 3개)이 옮겨 와 비춘다
//   - 멀리 있는 가로등은 스스로 빛나는 등 알 + 바닥에 번지는 빛 웅덩이로 켜진 것처럼 보인다 (조명 계산 없음)
//   - 기둥 · 팔 · 등 알 · 빛 웅덩이는 모두 인스턴스 하나씩 (그리는 횟수 6번), 그림자 없음
//   - 테마마다 등 색: 기본 따뜻한 주황 · 우중 물빛 · 설산 차가운 흰빛 · 크리스마스 빨강 · 초록 번갈아
import * as THREE from 'three';
import { toon, radialTexture } from './toon.js';
import { tag } from './ds/tag.js';

/** 가로등 자리 (모든 테마 같음): 객석 모닥불 · 부스 · 깃발 · 장식과 떨어진 곳. ry = 팔 방향 */
export const ARENA_LAMPS = [
  // 객석 양옆 (객석 모닥불 바깥 · 푸드코트 입구 앞)
  ...[320, 330].flatMap((z) => [-1, 1].map((sx) => ({ x: sx * 33, z, ry: 0 }))),
  // 객석 뒷줄과 뒤쪽 마당 사이
  ...[14, 24].flatMap((x) => [-1, 1].map((sx) => ({ x: sx * x, z: 341, ry: 0 }))),
  // 뒤쪽 마당 (부스 · 창고지기 · 승강장 둘레)
  ...[-1, 1].map((sx) => ({ x: sx * 30, z: 353, ry: 0 })),
  ...[-1, 1].map((sx) => ({ x: sx * 14, z: 363.5, ry: 0 })),
  // 무대 앞 양 모서리 (객석 앞줄 바깥)
  ...[-1, 1].map((sx) => ({ x: sx * 33, z: 307.5, ry: 0 })),
];

const H = 3.9;          // 기둥 높이
const ARM = 0.62;       // 팔 길이 (가운데에서 등까지)
const HEAD_Y = H - 0.55; // 등 알 높이
const COLORS = {
  clear: ['#ffc27a', '#ffc27a'],
  rain: ['#9fd6ff', '#cfeaff'],
  snow: ['#e4eeff', '#cfe0ff'],
  christmas: ['#ff5a4a', '#5cff8a'],
};
const LIGHT = { clear: '#ffc98a', rain: '#b5dcff', snow: '#e8f0ff', christmas: '#ffd2a0' }; // 조명 풀이 비추는 빛 (크리스마스도 바닥은 따뜻하게)

/**
 * @param {THREE.Object3D} root 아레나 묶음
 * @param {{colliders:{x:number,z:number,r:number}[], lightSpots:object[]}} o
 */
export function buildArenaLamps(root, { colliders, lightSpots }) {
  const n = ARENA_LAMPS.length, heads = n * 2;
  const dark = toon('#2b2730');
  const pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.11, H, 8), dark, n);
  const base = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.28, 0.35, 10), dark, n);
  const arm = new THREE.InstancedMesh(new THREE.BoxGeometry(ARM * 2 + 0.16, 0.06, 0.06), dark, n);
  const cap = new THREE.InstancedMesh(new THREE.ConeGeometry(0.24, 0.2, 10), dark, heads);
  const globe = new THREE.InstancedMesh(new THREE.SphereGeometry(0.19, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), heads);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff', fog: false }), n);
  pool.renderOrder = 2;
  const o = new THREE.Object3D();
  const spots = [];
  ARENA_LAMPS.forEach((L, i) => {
    const c = Math.cos(L.ry), s = Math.sin(L.ry);
    o.rotation.set(0, L.ry, 0); o.scale.set(1, 1, 1);
    o.position.set(L.x, H / 2, L.z); o.updateMatrix(); pole.setMatrixAt(i, o.matrix);
    o.position.set(L.x, 0.17, L.z); o.updateMatrix(); base.setMatrixAt(i, o.matrix);
    o.position.set(L.x, H - 0.12, L.z); o.updateMatrix(); arm.setMatrixAt(i, o.matrix);
    [-1, 1].forEach((side, k) => {
      const hx = L.x + side * ARM * c, hz = L.z - side * ARM * s;
      o.rotation.set(0, 0, 0);
      o.position.set(hx, HEAD_Y + 0.27, hz); o.updateMatrix(); cap.setMatrixAt(i * 2 + k, o.matrix);
      o.position.set(hx, HEAD_Y, hz); o.updateMatrix(); globe.setMatrixAt(i * 2 + k, o.matrix);
    });
    o.position.set(L.x, 0.035, L.z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(9, 9, 1); o.updateMatrix(); pool.setMatrixAt(i, o.matrix);
    colliders.push({ x: L.x, z: L.z, r: 0.35 });
    const spot = { pos: new THREE.Vector3(L.x, HEAD_Y, L.z), color: new THREE.Color(LIGHT.clear), intensity: 9, distance: 17 };
    spots.push(spot); lightSpots.push(spot);
  });
  for (const m of [pole, base, arm, cap]) m.castShadow = false;
  pool.frustumCulled = false;
  const g = new THREE.Group();
  g.add(pole, base, arm, cap, globe, pool);
  tag(g, 'arena-lamps');
  root.add(g);

  const col = new THREE.Color();
  const api = {
    group: g,
    /** 🌦️ 테마별 등 색 · 비추는 빛 색 */
    setTheme(id) {
      const pal = COLORS[id] || COLORS.clear;
      for (let i = 0; i < heads; i++) globe.setColorAt(i, col.set(pal[(Math.floor(i / 2) + i) % 2]).multiplyScalar(2.2));
      for (let i = 0; i < n; i++) pool.setColorAt(i, col.set(pal[i % 2]).multiplyScalar(id === 'snow' ? 0.32 : 0.42));
      globe.instanceColor.needsUpdate = true; pool.instanceColor.needsUpdate = true;
      for (const sp of spots) sp.color.set(LIGHT[id] || LIGHT.clear);
    },
  };
  api.setTheme('clear');
  return api;
}
