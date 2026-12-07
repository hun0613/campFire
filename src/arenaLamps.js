// 🏮 아레나 페스티벌 가로등 (v1.26.6): 어두운 객석 둘레 · 뒤쪽 마당 · 앞 모서리에 두 갈래 가로등
//   - 진짜 조명은 늘리지 않는다: 가로등마다 「조명 자리」만 두고, 카메라 가까운 몇 곳에만 조명 풀(7 · 5 · 3개)이 옮겨 와 비춘다
//   - 멀리 있는 가로등은 스스로 빛나는 등 알 + 바닥에 번지는 빛 웅덩이로 켜진 것처럼 보인다 (조명 계산 없음)
//   - 기둥 · 팔 · 등 알 · 빛 웅덩이는 모두 인스턴스 하나씩 (그리는 횟수 6번), 그림자 없음
//   - 테마마다 등 색: 기본 따뜻한 주황 · 우중 물빛 · 설산 차가운 흰빛 · 크리스마스 빨강 · 초록 번갈아
//   - 🚩 기둥 양옆 세로 배너 둘 (v1.26.7): 위아래 막대에 걸린 페스티벌 배너 (높이를 살짝 엇갈려), 그림은 아레나 깃발과 같은 테마 그림을 나눠 쓴다
import * as THREE from 'three';
import { toon, radialTexture } from './toon.js';
import { tag } from './ds/tag.js';
import { flagTex } from './arenaDecor.js';

/** 가로등 자리 (모든 테마 같음): 객석 모닥불 · 부스 · 깃발 · 장식과 떨어진 곳. ry = 배너 앞면이 객석 가운데를 보게 */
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
].map((L) => ({ ...L, ry: Math.atan2(0 - L.x, 330 - L.z) }));

const H = 3.9;          // 기둥 높이
const ARM = 0.62;       // 팔 길이 (가운데에서 등까지)
const HEAD_Y = H - 0.55; // 등 알 높이
const BAN = { w: 0.56, h: 2.0, gap: 0.09, y: 1.95, step: 0.18 }; // 배너 (너비 · 높이 · 기둥과 틈 · 가운데 높이 · 양쪽 높이 차)
const COLORS = {
  clear: ['#ffc27a', '#ffc27a'],
  rain: ['#9fd6ff', '#cfeaff'],
  snow: ['#e4eeff', '#cfe0ff'],
  christmas: ['#ff5a4a', '#5cff8a'],
};
const PLAZA_K = { clear: 0.5, rain: 0.42, snow: 0.22, christmas: 0.3 }; // 뒤쪽 마당 바닥 빛 세기 (눈밭은 원래 밝아 약하게)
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
    colliders.push({ x: L.x, z: L.z, r: 0.75 }); // 배너 끝까지
    const spot = { pos: new THREE.Vector3(L.x, HEAD_Y, L.z), color: new THREE.Color(LIGHT.clear), intensity: 9, distance: 17 };
    spots.push(spot); lightSpots.push(spot);
  });
  // 🚩 양옆 배너: 앞 · 뒷면 따로 (뒤에서 봐도 그림이 바르게), 그림 두 가지를 가로등마다 번갈아
  const banMats = [0, 1].map(() => new THREE.MeshToonMaterial({ map: flagTex('clear', 0), emissive: new THREE.Color('#ffffff'), emissiveMap: flagTex('clear', 0), emissiveIntensity: 0.3 }));
  const banGeo = new THREE.PlaneGeometry(BAN.w, BAN.h);
  const banners = [0, 1].map((k) => [0, 1].map(() => new THREE.InstancedMesh(banGeo, banMats[k], n))); // [그림][앞 · 뒤] — 가로등마다 양옆에 그림 둘을 하나씩
  const rod = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.018, BAN.w + BAN.gap + 0.06, 6), dark, n * 4);
  const used = [0, 0];
  const M = new THREE.Matrix4(), P = new THREE.Matrix4(), Q = new THREE.Matrix4();
  ARENA_LAMPS.forEach((L, i) => {
    P.makeRotationY(L.ry).setPosition(L.x, 0, L.z);
    [-1, 1].forEach((side, k) => {
      const art = (i + k) % 2, cx = side * (BAN.gap + BAN.w / 2), cy = BAN.y + (side > 0 ? -BAN.step / 2 : BAN.step / 2), j = used[art]++;
      banners[art][0].setMatrixAt(j, M.copy(P).multiply(Q.makeTranslation(cx, cy, 0.006)));
      banners[art][1].setMatrixAt(j, M.copy(P).multiply(Q.makeTranslation(cx, cy, -0.006)).multiply(Q.makeRotationY(Math.PI)));
      for (const [r, dy] of [[0, BAN.h / 2 + 0.02], [1, -BAN.h / 2 - 0.02]]) {
        M.copy(P).multiply(Q.makeTranslation(side * (BAN.w + BAN.gap + 0.06) / 2, cy + dy, 0)).multiply(Q.makeRotationZ(Math.PI / 2));
        rod.setMatrixAt(i * 4 + k * 2 + r, M);
      }
    });
  });
  // ☀️ 무대 앞 · 뒤쪽 마당 (승강장 · 부스 · 마켓 앞) 은 언제나 밝게: 바닥에 넓게 번지는 빛 (조명 계산 없음)
  const PLAZA = [[0, 357, 30], [-22, 359, 24], [22, 359, 24], [-44, 362, 20], [44, 362, 20], [0, 344, 22], [-34, 349, 16], [34, 349, 16], [0, 306, 30, 0.6], [0, 317, 34, 0.5], [-21, 321, 24, 0.5], [21, 321, 24, 0.5]]; // 뒤 넷: 무대 앞 · 객석 (늘 밝게, 조명도 받으니 바닥 빛은 약하게)
  const plaza = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff', fog: false }), PLAZA.length);
  PLAZA.forEach(([x, z, r], i) => { o.position.set(x, 0.03, z); o.rotation.set(-Math.PI / 2, 0, 0); o.scale.set(r, r, 1); o.updateMatrix(); plaza.setMatrixAt(i, o.matrix); });
  plaza.renderOrder = 1; plaza.frustumCulled = false;
  for (const m of [pole, base, arm, cap, rod]) m.castShadow = false;
  pool.frustumCulled = false;
  const g = new THREE.Group();
  g.add(pole, base, arm, cap, globe, pool, plaza, rod, ...banners.flat());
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
      for (let i = 0; i < PLAZA.length; i++) plaza.setColorAt(i, col.set(LIGHT[id] || LIGHT.clear).multiplyScalar((PLAZA_K[id] ?? 0.3) * (PLAZA[i][3] ?? 1)));
      globe.instanceColor.needsUpdate = true; pool.instanceColor.needsUpdate = true; plaza.instanceColor.needsUpdate = true;
      for (const sp of spots) sp.color.set(LIGHT[id] || LIGHT.clear);
      banMats.forEach((m, k) => { m.map = m.emissiveMap = flagTex(id, k); });
    },
  };
  api.setTheme('clear');
  return api;
}
