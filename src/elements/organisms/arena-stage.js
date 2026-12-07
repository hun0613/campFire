// 유기체: 불멍 아레나 무대 (v1.23) — 캠핑장 망루처럼 붉은 지붕 오두막을 얹은 철골 탑 둘 · 작은 탑 둘,
// 가운데 대형 전광판 + 양옆 보조 전광판, 위 조명 트러스(무빙 라이트 빛줄기) · 기와 지붕 · 이름 현수막 · 깃발 줄
//   v1.26 실제 공연장 장비: 매단 라인어레이 스피커(메인 둘 · 바깥쪽 둘) · 무대 위 서브우퍼 · 모니터 스피커 · 앞 조명 트러스(객석 쪽 무빙 라이트 · 블라인더) · 레이저 (하늘 · 객석 위)
// 요소 틀: create(opts) → { group, update, setTheme, colliders, seats, screens }. 바닥 y=0, 무대 가운데가 기준점, 정면(객석) +z
//   screens.main · left · right : 전광판 면 (게임이 영상 구멍 · 안내 그림을 붙인다). MAIN: 가운데 전광판 크기 · 자리
//   update(t, { energy, focus, open }) : energy 0~1 (곡이 나오면 1) · focus 0~1 (시작 10초 전부터 1로: 빛줄기가 무대 가운데로 모인다) · open 곡 시작 뒤 초(-1 = 아님: 처음 6초는 다 같이 객석으로 펼친다)
//     laser 0~1 : ✦ 페스티벌 레이저 (공연 중이 아니어도 레이저 쇼를 켠다)
//   움직임은 부드럽게, 깜빡임 · 번쩍임 없음 (광과민성 · 어지럼 안전)
import * as THREE from 'three';
import { plank, color } from '../atoms/index.js';
import { toon, glow, textTexture, radialTexture } from '../../toon.js';

export const DECK = { w: 30, d: 11, h: 1.6 };
export const MAIN = { y: 7.4, z: -3.8, w: 14.4, h: 8.1 };
export const SIDE = { x: 15.6, y: 5.8, z: -2.2, w: 7.6, h: 4.28 };
const TRUSS_Y = 13.2, TRUSS_Z = -2.4;
const BEAM_COLORS = ['stage.warm', 'stage.peach', 'stage.glow', 'stage.warm']; // 조명은 모닥불빛 한 톤 (금 · 살구 · 크림)
const FLAG_COLORS = ['balloon.red', 'balloon.cream', 'stage.amber', 'balloon.sun'];

/** 쇠막대 모음 → 인스턴스 하나 (그리기 한 번) */
function barSet() {
  const list = [];
  const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), s = new THREE.Vector3(), p = new THREE.Vector3();
  return {
    add(a, b, r = 0.05) { list.push([a, b, r]); },
    mesh(mat) {
      const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), mat, list.length);
      list.forEach(([a, b, r], i) => {
        d.subVectors(b, a); const len = d.length();
        q.setFromUnitVectors(up, d.normalize());
        p.addVectors(a, b).multiplyScalar(0.5);
        m.compose(p, q, s.set(r, len, r));
        mesh.setMatrixAt(i, m);
      });
      mesh.castShadow = true;
      return mesh;
    },
  };
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** 네모 격자 탑: 모서리 기둥 4 + 층마다 가로대 + 면마다 지그재그 버팀대 */
function tower(bars, x, z, w, h, step = 1.5) {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w / 2, z + b * w / 2]);
  for (const [cx, cz] of c) bars.add(V(cx, 0, cz), V(cx, h, cz), 0.09);
  for (let y = 0, k = 0; y < h - 0.01; y += step, k++) {
    const y2 = Math.min(h, y + step);
    for (let i = 0; i < 4; i++) {
      const [ax, az] = c[i], [bx, bz] = c[(i + 1) % 4];
      bars.add(V(ax, y2, az), V(bx, y2, bz), 0.045);
      if (k % 2) bars.add(V(ax, y, az), V(bx, y2, bz), 0.035); else bars.add(V(bx, y, bz), V(ax, y2, az), 0.035);
    }
  }
}
/** 망루 오두막 + 붉은 기와 지붕 (탑 꼭대기) */
function cabin(g, x, z, y, w, h) {
  const wall = toon(color('stage.cabin')), dark = toon(color('wood.dark'));
  g.add(plank(w + 0.8, 0.22, w + 0.8, 'wood.dark', { x, y, z, shadow: true })); // 발코니 바닥
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), wall);
  box.position.set(x, y + h / 2 + 0.1, z); box.castShadow = true;
  g.add(box);
  // 창: 앞 · 옆에 노란 불빛 (빛나는 재질)
  const win = glow(color('stage.lamp'), 1.6);
  for (const [nx, nz, ry] of [[0, 1, 0], [1, 0, Math.PI / 2], [-1, 0, -Math.PI / 2]]) {
    for (const o of [-0.26, 0.26]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.2, h * 0.42), win);
      m.position.set(x + nx * (w / 2 + 0.01) + (nz ? o * w : 0), y + h * 0.58, z + nz * (w / 2 + 0.01) + (nx ? o * w * -nx : 0));
      m.rotation.y = ry;
      g.add(m);
    }
  }
  // 난간
  for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) g.add(plank(sx ? 0.06 : w + 0.8, 0.5, sz ? 0.06 : w + 0.8, 'wood.dark', { x: x + sx * (w / 2 + 0.37), y: y + 0.36, z: z + sz * (w / 2 + 0.37) }));
  const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.92, w * 0.55, 4), toon(color('stage.roof')));
  roof.rotation.y = Math.PI / 4; roof.position.set(x, y + h + 0.1 + w * 0.275, z); roof.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.32, 0.12, w * 1.32), dark);
  cap.position.set(x, y + h + 0.12, z);
  g.add(roof, cap);
}
/** 빛줄기 투명도: 조명 쪽(위)은 진하고 끝으로 갈수록 사라진다 */
function beamAlpha() {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 64;
  const g = cv.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 64);
  grd.addColorStop(0, '#fff'); grd.addColorStop(0.35, '#777'); grd.addColorStop(1, '#000');
  g.fillStyle = grd; g.fillRect(0, 0, 4, 64);
  return new THREE.CanvasTexture(cv);
}

/** 레이저 투명도: 쏘는 곳(아래)은 진하고 멀어질수록 옅어진다 */
function laserAlpha() {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 128;
  const g = cv.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#000'); grd.addColorStop(0.45, '#444'); grd.addColorStop(0.9, '#ddd'); grd.addColorStop(1, '#fff');
  g.fillStyle = grd; g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(cv);
}
/** 🎪 테마마다 무대 색 (v1.26): 위 조명 · 앞 조명 · 깃발 · 레이저. 기본(clear)은 원래 모닥불빛 */
const STYLE = {
  rain: { beams: ['#7ad8ff', '#a8b8ff', '#e6f6ff', '#6affd8'], flags: ['#3a6fd1', '#ffd23b', '#f4efe1', '#39b5c9'],
    lasers: [['#39d5ff', '#4a6cff'], ['#ffffff', '#39d5ff'], ['#7a5cff', '#39d5ff'], ['#6affd8', '#ffffff']] },
  snow: { beams: ['#e6f4ff', '#b8d8ff', '#ffffff', '#d6c8ff'], flags: ['#f4f7fd', '#9fc6ee', '#c9b6ff', '#5a7ab5'],
    lasers: [['#ffffff', '#9fdcff'], ['#c9b6ff', '#ffffff'], ['#9fdcff', '#7affe6'], ['#ffffff', '#c9b6ff']] },
  christmas: { beams: ['#ff7a66', '#8dffa8', '#fff3d6', '#ffd36b'], flags: ['#d8283b', '#2a8a4e', '#f4efe1', '#e8b844'],
    lasers: [['#ff3b3b', '#3dff6e'], ['#ffffff', '#ff3b3b'], ['#3dff6e', '#ffd23b'], ['#ff3b3b', '#ffffff']] },
};
const LASER_SETS = [['#3dff6e', '#39d5ff'], ['#b04dff', '#ff4fd8'], ['#39d5ff', '#b04dff'], ['#3dff6e', '#ffb347'], ['#ff4fd8', '#39d5ff']]; // 레이저 색 짝 (패턴마다)

export function create(opts = {}) {
  const group = new THREE.Group();
  group.userData.ds = 'arena-stage';
  group.userData.args = {};
  const bars = barSet();
  const steel = toon(color('stage.truss'));
  const frame = toon(color('stage.frame'));

  // ── 무대 바닥 (+ 앞 끝 분홍 불빛 띠 · 앞면 조명 상자)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(DECK.w, DECK.h, DECK.d), toon(color('stage.deck'), { emissive: new THREE.Color(color('stage.warm')), emissiveIntensity: 0.12 })); // v1.32: 앞면이 늘 은은하게 보이게
  deck.position.y = DECK.h / 2; deck.receiveShadow = true; deck.castShadow = true;
  group.add(deck);
  group.add(plank(DECK.w, 0.06, DECK.d - 0.2, 'wood.dark', { y: DECK.h + 0.03, receive: true }));
  const lip = new THREE.Mesh(new THREE.BoxGeometry(DECK.w, 0.07, 0.07), glow(color('stage.warm'), 1.6));
  lip.position.set(0, DECK.h + 0.04, DECK.d / 2 + 0.02);
  group.add(lip);
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.32), glow(color(BEAM_COLORS[i % 4]), 1.0));
    m.position.set(-13.2 + i * 2.4, DECK.h * 0.5, DECK.d / 2 + 0.01);
    group.add(m);
  }

  // ── 철골: 큰 탑 둘 (오두막) · 작은 탑 둘 · 위 트러스 · 보조 전광판 다리
  const BIG = { x: 10.6, z: -3.2, w: 3.0, h: 15 }, SMALL = { x: 20.6, z: -2.6, w: 2.4, h: 9.6 };
  for (const sx of [-1, 1]) {
    tower(bars, sx * BIG.x, BIG.z, BIG.w, BIG.h);
    tower(bars, sx * SMALL.x, SMALL.z, SMALL.w, SMALL.h, 1.6);
    cabin(group, sx * BIG.x, BIG.z, BIG.h, 3.8, 2.4);
    cabin(group, sx * SMALL.x, SMALL.z, SMALL.h, 3.0, 2.0);
    // 보조 전광판 다리 (땅에서 전광판 아래까지) + 큰 탑과 잇는 가로대
    for (const ex of [-1, 1]) bars.add(V(sx * SIDE.x + ex * SIDE.w * 0.42, 0, SIDE.z - 0.3), V(sx * SIDE.x + ex * SIDE.w * 0.42, SIDE.y + SIDE.h / 2 + 0.3, SIDE.z - 0.3), 0.08);
    bars.add(V(sx * (BIG.x + BIG.w / 2), SIDE.y + SIDE.h / 2 + 0.3, SIDE.z - 0.3), V(sx * (SMALL.x - SMALL.w / 2), SIDE.y + SIDE.h / 2 + 0.3, SIDE.z - 0.3), 0.06);
  }
  // 위 트러스: 큰 탑 사이 네모 단면 (0.8m) 가로 트러스
  {
    const x0 = -BIG.x + BIG.w / 2, x1 = BIG.x - BIG.w / 2, hw = 0.4;
    const ch = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]];
    for (const [dy, dz] of ch) bars.add(V(x0, TRUSS_Y + dy, TRUSS_Z + dz), V(x1, TRUSS_Y + dy, TRUSS_Z + dz), 0.07);
    for (let x = x0, k = 0; x < x1 - 0.01; x += 0.8, k++) {
      const x2 = Math.min(x1, x + 0.8);
      for (let i = 0; i < 4; i++) {
        const [ay, az] = ch[i], [by, bz] = ch[(i + 1) % 4];
        bars.add(V(x2, TRUSS_Y + ay, TRUSS_Z + az), V(x2, TRUSS_Y + by, TRUSS_Z + bz), 0.035);
        bars.add(V(x, TRUSS_Y + (k % 2 ? ay : by), TRUSS_Z + (k % 2 ? az : bz)), V(x2, TRUSS_Y + (k % 2 ? by : ay), TRUSS_Z + (k % 2 ? bz : az)), 0.03);
      }
    }
  }
  // ── 기와 지붕 (트러스 위 맞배지붕)
  for (const s of [-1, 1]) group.add(plank(2 * BIG.x - 1.2, 0.18, 3.8, 'stage.roof', { y: TRUSS_Y + 1.55, z: TRUSS_Z + s * 1.7, rx: s * 0.3, shadow: true }));
  group.add(plank(2 * BIG.x - 1.2, 0.2, 0.24, 'wood.dark', { y: TRUSS_Y + 2.1, z: TRUSS_Z }));

  // ── 전광판: 뒤 가림막 · 테두리 · 화면
  const back = new THREE.Mesh(new THREE.BoxGeometry(MAIN.w + 2.6, TRUSS_Y - DECK.h - 0.6, 0.3), frame);
  back.position.set(0, DECK.h + (TRUSS_Y - DECK.h - 0.6) / 2, MAIN.z - 0.6);
  group.add(back);
  const screenMat = () => new THREE.MeshBasicMaterial({ color: color('stage.screen'), toneMapped: false });
  const mkScreen = (w, h, x, y, z) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.3), frame);
    f.position.set(x, y, z - 0.18);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), screenMat());
    s.position.set(x, y, z);
    group.add(f, s);
    return s;
  };
  const screens = {
    main: mkScreen(MAIN.w, MAIN.h, 0, MAIN.y, MAIN.z),
    left: mkScreen(SIDE.w, SIDE.h, -SIDE.x, SIDE.y, SIDE.z),
    right: mkScreen(SIDE.w, SIDE.h, SIDE.x, SIDE.y, SIDE.z),
  };
  for (const s of Object.values(screens)) s.userData.ds = 'arena-screen';

  // ── 🔊 음향 (v1.26 실제 무대처럼): 매단 라인어레이 (메인 · 바깥쪽) · 무대 위 서브우퍼 · 모니터 스피커 — 상자 · 그릴은 인스턴스 둘 (그리기 두 번)
  const SPK = [], GRL = [], CONE = [];
  const spkObj = new THREE.Object3D();
  const box = (x, y, z, w, h, d, rx = 0, ry = 0) => { SPK.push([x, y, z, w, h, d, rx, ry]); };
  /** 라인어레이: 위에서 아래로 상자를 이어 J 모양으로 (아래로 갈수록 객석 쪽으로 더 숙인다) */
  const hang = (x, top, z, n, ry, cx) => {
    let y = top, zz = z, tilt = 0.02;
    box(x, top + 0.12, z, 1.5, 0.12, 0.95, 0, ry);                                   // 매다는 틀 (범퍼)
    bars.add(V(x - 0.5, top + 0.18, z), V(x - 0.5, cx, z), 0.02); bars.add(V(x + 0.5, top + 0.18, z), V(x + 0.5, cx, z), 0.02); // 체인
    for (let i = 0; i < n; i++) {
      tilt += i < n * 0.45 ? 0.015 : 0.075;
      const h = 0.42, cy = y - (h / 2) * Math.cos(tilt);
      box(x, cy, zz, 1.3, h - 0.03, 0.8, tilt, ry);
      GRL.push([x, cy, zz, tilt, ry]);
      y -= h * Math.cos(tilt); zz -= h * Math.sin(tilt) * 0.35;
    }
  };
  for (const sx of [-1, 1]) {
    hang(sx * 8.35, TRUSS_Y - 0.55, -1.25, 12, 0, TRUSS_Y - 0.4);                     // 메인 (전광판 양옆)
    hang(sx * 23.3, SMALL.h - 0.4, -1.6, 8, sx * 0.38, SMALL.h + 0.05);              // 바깥쪽 (객석 양 끝)
    bars.add(V(sx * (SMALL.x + SMALL.w / 2), SMALL.h, SMALL.z), V(sx * 24.1, SMALL.h, -1.6), 0.07); // 바깥쪽 매다는 팔
    // 무대 위 서브우퍼 (메인 아래 두 단) · 앞 서브 (예전 우퍼 자리)
    for (let k = 0; k < 2; k++) { box(sx * 8.4, DECK.h + 0.5 + k * 1.0, -2.3, 1.2, 0.96, 1.0); CONE.push([sx * 8.4, DECK.h + 0.5 + k * 1.0, -1.79, 0.36]); }
    for (const dx of [0, 1.3]) { box(sx * (12.6 + dx), DECK.h + 0.5, 4.4, 1.2, 1.0, 1.0); CONE.push([sx * (12.6 + dx), DECK.h + 0.5, 4.91, 0.36]); }
  }
  // 모니터 스피커 (무대 앞, 연주자를 향해 비스듬히 누운 쐐기)
  for (const [x, z] of [[-0.9, 4.95], [0.9, 4.95], [-5.2, 4.7], [5.2, 4.7]]) { box(x, DECK.h + 0.24, z, 0.8, 0.42, 0.55, -0.6, Math.PI); GRL.push([x, DECK.h + 0.24, z, -0.6, Math.PI, 0.7]); }
  {
    const cab = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), toon(color('stage.frame')), SPK.length);
    SPK.forEach(([x, y, z, w, h, d, rx, ry], i) => { spkObj.position.set(x, y, z); spkObj.rotation.set(rx, ry, 0, 'YXZ'); spkObj.scale.set(w, h, d); spkObj.updateMatrix(); cab.setMatrixAt(i, spkObj.matrix); });
    cab.castShadow = true; cab.userData.ds = 'arena-speaker';
    const grill = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.18, 0.26), toon(color('stage.deck')), GRL.length);
    GRL.forEach(([x, y, z, rx, ry, w], i) => {
      spkObj.rotation.set(rx, ry, 0, 'YXZ'); spkObj.position.set(x, y, z); spkObj.scale.set(w ? w / 1.18 : 1, w ? 1.2 : 1, 1);
      spkObj.translateZ(w ? 0.29 : 0.41); spkObj.updateMatrix(); grill.setMatrixAt(i, spkObj.matrix);
    });
    const cone = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16), toon(color('stage.deck')), CONE.length);
    CONE.forEach(([x, y, z, r], i) => { spkObj.position.set(x, y, z); spkObj.rotation.set(0, 0, 0); spkObj.scale.set(r, r, 1); spkObj.updateMatrix(); cone.setMatrixAt(i, spkObj.matrix); });
    group.add(cab, grill, cone);
  }

  // (이름 현수막은 v1.26 에서 뺐다 — 전광판 · 테마 장식이 이름을 대신한다)

  // ── 깃발 줄: 큰 탑 사이로 늘어진 세모 깃발 (색은 인스턴스마다)
  const flagN = 26;
  const flags = new THREE.InstancedMesh(new THREE.ConeGeometry(0.22, 0.5, 3), toon('#ffffff', { side: THREE.DoubleSide }), flagN);
  const fm = new THREE.Matrix4(), fq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), fs = new THREE.Vector3(1, 1, 0.2);
  for (let i = 0; i < flagN; i++) {
    const u = (i + 0.5) / flagN, x = -BIG.x + 1.5 + u * (2 * BIG.x - 3);
    fm.compose(V(x, TRUSS_Y - 0.55 - Math.sin(u * Math.PI) * 0.9, TRUSS_Z + 0.75), fq, fs);
    flags.setMatrixAt(i, fm);
    flags.setColorAt(i, new THREE.Color(color(FLAG_COLORS[i % 4])));
  }
  group.add(flags);

  // ── 무대 핀 조명 (v1.26 정리): 위 트러스 가운데 하나 — 보컬 자리를 비춘다 (빛줄기는 위가 진하고 끝으로 사라지는 원뿔)
  const alpha = beamAlpha();
  const beamGeo = new THREE.ConeGeometry(0.95, 14, 18, 1, true);
  beamGeo.translate(0, -7, 0); // 꼭짓점(위)이 조명에 오게
  const beams = [];
  const SPOT = { x: 0, z: 3.6 }; // 보컬 자리
  for (let i = 0; i < 1; i++) {
    const x = SPOT.x;
    const head = plank(0.45, 0.4, 0.45, 'stage.frame', { x, y: TRUSS_Y - 0.65, z: TRUSS_Z + 0.2 });
    group.add(head);
    const piv = new THREE.Group();
    piv.position.set(x, TRUSS_Y - 0.85, TRUSS_Z + 0.2);
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color(BEAM_COLORS[i % 4])), alphaMap: alpha, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const cone = new THREE.Mesh(beamGeo, mat);
    cone.userData.ds = 'arena-beam';
    piv.add(cone);
    group.add(piv);
    beams.push({ piv, mat, ph: i * 0.9, side: i < 4 ? -1 : 1, base: mat.color.clone() });
  }
  const spotAim = -Math.atan2(SPOT.z - (TRUSS_Z + 0.2), TRUSS_Y - 0.85 - DECK.h); // 보컬 자리로 숙이는 각도
  // 핀 조명이 닿는 무대 바닥 동그라미
  const radial = radialTexture();
  const spotPool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: radial, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#000000', fog: false }));
  spotPool.rotation.x = -Math.PI / 2; spotPool.position.set(SPOT.x, DECK.h + 0.09, SPOT.z);
  group.add(spotPool);
  // ── 무대 워시 (v1.26): 앞 트러스 양쪽에서 무대 전체를 은은하게 비추는 넓은 빛 + 무대 바닥에 번진 빛
  const washGeo = new THREE.ConeGeometry(4.2, 15, 18, 1, true); washGeo.translate(0, -7.5, 0);
  const washes = [-5.5, 5.5].map((x) => {
    const mat = new THREE.MeshBasicMaterial({ color: '#000000', alphaMap: alpha, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    const m = new THREE.Mesh(washGeo, mat); m.userData.ds = 'arena-beam';
    const dz = 5.05 - 0.2, dy = 14.4 - 0.6 - DECK.h, dx = x * 0.45; // 안쪽 · 뒤쪽 무대 바닥을 향해
    m.position.set(x, 14.4 - 0.6, 5.05); m.rotation.set(Math.atan2(dz, dy), 0, -Math.atan2(dx, dy));
    group.add(m); return mat;
  });
  const deckGlow = new THREE.Mesh(new THREE.PlaneGeometry(DECK.w - 1.5, DECK.d - 0.8), new THREE.MeshBasicMaterial({ map: radial, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#000000', fog: false }));
  deckGlow.rotation.x = -Math.PI / 2; deckGlow.position.set(0, DECK.h + 0.08, 0.3);
  group.add(deckGlow);
  const washCol = new THREE.Color();

  // ── 앞 조명 트러스 (v1.26): 무대 앞 두 기둥 위 가로 트러스 — 객석을 향한 무빙 라이트 12 · 블라인더 (따뜻한 네모 불빛)
  const FT = { x: 14.4, z: 5.05, y: 14.4 }; // 현수막 · 전광판을 가리지 않게 위 트러스보다 높이
  for (const sx of [-1, 1]) tower(bars, sx * FT.x, FT.z, 0.6, FT.y + 0.3, 1.0);
  {
    const hw = 0.3, ch = [[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]];
    for (const [dy, dz] of ch) bars.add(V(-FT.x, FT.y + dy, FT.z + dz), V(FT.x, FT.y + dy, FT.z + dz), 0.05);
    for (let x = -FT.x, k = 0; x < FT.x - 0.01; x += 0.6, k++) {
      const [ay, az] = ch[k % 4], [by, bz] = ch[(k + 2) % 4];
      bars.add(V(x, FT.y + ay, FT.z + az), V(x + 0.6, FT.y + by, FT.z + bz), 0.025);
    }
  }
  group.add(bars.mesh(steel));
  const tmp = new THREE.Object3D();
  const FN = 6, fHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), toon(color('stage.frame')), FN);
  const fGeo = new THREE.ConeGeometry(1.5, 38, 14, 1, true); fGeo.translate(0, -19, 0); // 좁은 빔 (전광판을 덮지 않게)
  const fMat = new THREE.MeshBasicMaterial({ color: '#ffffff', alphaMap: alpha, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false });
  const fBeams = new THREE.InstancedMesh(fGeo, fMat, FN);
  fBeams.userData.ds = 'arena-beam'; fBeams.frustumCulled = false;
  const front = [];
  for (let i = 0; i < FN; i++) {
    const x = -10 + i * (20 / (FN - 1));
    tmp.position.set(x, FT.y - 0.55, FT.z); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); fHeads.setMatrixAt(i, tmp.matrix);
    front.push({ x, rx: -0.9, rz: 0, c: new THREE.Color() });
  }
  const BN = 4, blind = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 0.42), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, fog: false }), BN);
  for (let i = 0; i < BN; i++) { tmp.position.set(-9 + i * 6, FT.y + 0.62, FT.z + 0.32); tmp.rotation.set(-0.12, 0, 0); tmp.updateMatrix(); blind.setMatrixAt(i, tmp.matrix); blind.setColorAt(i, new THREE.Color(0.25, 0.2, 0.15)); }
  group.add(fHeads, fBeams, blind);

  // ── 레이저 (v1.26): 무대 뒤 4 + 탑 오두막 8 (앞쪽은 뺐다) — 하늘로 쏘아 올리고 객석 위를 쓸고 한 점으로 모은다 (인스턴스 하나, 공연 중 · 페스티벌에만)
  const LP = [];
  for (let i = 0; i < 4; i++) LP.push({ p: V(-6 + i * 4, TRUSS_Y - 0.2, -6.4), rear: true, u: (i / 3 - 0.5) * 0.75 }); // 무대 뒤 (지붕 뒤 끝) 4
  for (const sx of [-1, 1]) {
    LP.push({ p: V(sx * (BIG.x - 1.1), BIG.h + 2.7, BIG.z + 1.9), u: sx * 0.25 }, { p: V(sx * (BIG.x + 1.1), BIG.h + 2.7, BIG.z + 1.9), u: sx * 0.35 });
    LP.push({ p: V(sx * (SMALL.x - 0.9), SMALL.h + 2.2, SMALL.z + 1.6), u: sx * 0.45 }, { p: V(sx * (SMALL.x + 0.9), SMALL.h + 2.2, SMALL.z + 1.6), u: sx * 0.5 });
  }
  const LN = LP.length;
  const lGeo = new THREE.CylinderGeometry(0.34, 0.035, 110, 6, 1, true); lGeo.translate(0, 55, 0); // 쏘는 곳(0)에서 +y 로 110m
  const lasers = new THREE.InstancedMesh(lGeo, new THREE.MeshBasicMaterial({ color: '#ffffff', alphaMap: laserAlpha(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, toneMapped: false }), LN);
  lasers.frustumCulled = false; lasers.userData.ds = 'arena-laser'; lasers.visible = false;
  const lDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), LN);
  LP.forEach((L, i) => { tmp.position.copy(L.p); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); lDots.setMatrixAt(i, tmp.matrix); L.d = V(0, 1, 0); L.c = new THREE.Color(); lasers.setColorAt(i, L.c); lDots.setColorAt(i, L.c); });
  lDots.visible = false;
  group.add(lasers, lDots);
  const UP = V(0, 1, 0), dq = new THREE.Quaternion(), want = new THREE.Vector3(), cA = new THREE.Color(), cB = new THREE.Color();
  /** 쏘는 방향: yaw (0 = 객석 쪽 +z, + = 오른쪽) · el (지평선 위 각도) */
  const dir = (out, yaw, el) => out.set(Math.cos(el) * Math.sin(yaw), Math.sin(el), Math.cos(el) * Math.cos(yaw));
  let lz = 0, fl = 0;

  let sty = null, styId = 'clear'; // 지금 테마 색 (null = 기본)
  let e = 0, lastT = null, rb = 0;
  const hsl = new THREE.Color();
  return {
    group,
    screens,
    update(t, { energy = 0, focus = 0, open = -1, rainbow = 0, laser = 0 } = {}) { // rainbow 0~1: ✦ 페스티벌 「빛의 쇼」 (v1.25) — 무지개빛으로 천천히 객석을 쓸어 준다
      // 대기(곡 없음): 핀 조명이 빙글빙글 원을 그린다 (v1.23.4, 한 바퀴 약 7초)
      // 시작 10초 전(focus): 원이 작아지며 무대 가운데로 모이고 조금 빨라진다 — 실제 공연처럼 「모아 두었다가」
      // 곡 시작(open 0~6초): 모았던 빛을 다 같이 객석 쪽으로 부채꼴로 펼친다 → 그 뒤 8초마다 패턴 (관객 쪽 쓸기 · 부채꼴 · 엇갈리기 · 물결 · 무대 바닥)
      // 깜빡임 · 빠른 회전 없음 (어지럼 · 광과민성 안전). 속도는 바꾸지 않고 위상만 쌓아서 곡 시작 · 끝에 휙 돌지 않는다
      const dt = lastT == null ? 0 : Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
      e += (energy - e) * Math.min(1, dt * 0.6);
      rb += (rainbow - rb) * Math.min(1, dt * 1.5);
      // 무대 핀 조명 하나: 보컬 자리를 비추며 아주 천천히 숨 쉬듯 흔들린다 (공연 · 카운트다운엔 더 밝게)
      beams.forEach((b, i) => {
        b.p = (b.p ?? b.ph) + dt * 0.3;
        const kk = Math.min(1, dt * 1.5);
        b.piv.rotation.x += (spotAim + 0.03 * Math.sin(b.p) - b.piv.rotation.x) * kk;
        b.piv.rotation.z += (0.04 * Math.sin(b.p * 0.7) - b.piv.rotation.z) * kk;
        b.mat.opacity = 0.05 + 0.05 * e + 0.05 * focus + 0.04 * rb;
        if (rb > 0.02) { hsl.setHSL((t * 0.08 + i) % 1, 0.9, 0.62); b.mat.color.copy(b.base).lerp(hsl, rb); } else if (!b.mat.color.equals(b.base)) b.mat.color.copy(b.base);
        spotPool.material.color.copy(b.mat.color).multiplyScalar(0.25 + 0.25 * e + 0.25 * focus);
      });
      // 워시: 무대 전체를 은은하게 (테마 색 중 밝은 크림빛 · 곡이 나오면 조금 더)
      washCol.set(sty ? sty.beams[2] : color('stage.glow'));
      const wv = 0.022 + 0.018 * e + 0.006 * Math.sin(t * 0.4);
      for (const m of washes) m.color.copy(washCol).multiplyScalar(wv * 4);
      deckGlow.material.color.copy(washCol).multiplyScalar(0.16 + 0.1 * e);

      // 앞 트러스 무빙 라이트 (v1.26): 객석을 향해 — 대기 땐 은은하게 천천히, 곡이 나오면 6초마다 패턴이 바뀐다
      //   원 그리기(발리후) · 부채꼴 쓸기 · 엇갈려 흔들기 · 앞뒤 파도 · 한 점으로 모았다 펼치기. 밝기는 천천히 숨쉬듯 (번쩍임 없음)
      const show = Math.max(e, rb, laser * 0.8), Q = Math.floor(t / 6) % 5;
      front.forEach((f, i) => {
        const u = i / (FN - 1) - 0.5, ph = t * (0.35 + 0.4 * show); // 천천히 (어지럽지 않게)
        let px, pz;
        if (open >= 0 && open < 6) { const k = Math.min(1, open / 2); px = -0.5 - 0.7 * k; pz = u * 2 * k; }
        else if (show < 0.3) { px = -0.95 + 0.1 * Math.sin(t * 0.3 + i); pz = u * 0.9 + 0.15 * Math.sin(t * 0.25 + i * 0.7); }
        else if (Q === 0) { px = -1.1 + 0.15 * Math.sin(ph + i * 0.52); pz = u * 0.5 + 0.28 * Math.cos(ph + i * 0.52); }
        else if (Q === 1) { px = -1.05; pz = u * 1.1 + 0.4 * Math.sin(ph * 0.8); }
        else if (Q === 2) { px = -1.1; pz = (i % 2 ? 1 : -1) * 0.35 * Math.sin(ph * 0.9) + u * 0.6; }
        else if (Q === 3) { px = -1.0 - 0.18 * Math.sin(ph * 1.1 - i * 0.55); pz = u * 1.2; }
        else { const k = (Math.sin(ph * 0.6) + 1) / 2; px = -1.15 + 0.1 * k; pz = u * (0.1 + 1.6 * k); }
        const kk = Math.min(1, dt * (show < 0.3 ? 1 : 1.2));
        f.rx += (px - f.rx) * kk; f.rz += (pz - f.rz) * kk;
        tmp.position.set(f.x, FT.y - 0.75, FT.z); tmp.rotation.set(f.rx, 0, f.rz); tmp.scale.setScalar(1); tmp.updateMatrix(); fBeams.setMatrixAt(i, tmp.matrix);
        const lv = 0.018 + 0.075 * show + 0.015 * Math.sin(t * 0.8 + i * 0.8) * show + 0.03 * focus;
        if (rb > 0.02 || laser > 0.02) hsl.setHSL((t * 0.06 + i / FN * 0.5) % 1, 0.85, 0.6);
        else if (sty) hsl.set(sty.beams[(i + Math.floor(t / 6)) % 4]); // 🎪 테마 색을 번갈아
        else if (show >= 0.3) hsl.set(i % 2 ? LASER_SETS[Math.floor(t / 6) % LASER_SETS.length][Q % 2] : color('stage.warm')); // 곡이 나오면 따뜻한 빛과 레이저 색을 번갈아
        else hsl.set(color(i % 3 === 1 ? 'stage.glow' : 'stage.warm'));
        f.c.copy(hsl).multiplyScalar(lv);
        fBeams.setColorAt(i, f.c);
      });
      fBeams.instanceMatrix.needsUpdate = true; fBeams.instanceColor.needsUpdate = true;
      // 블라인더: 곡이 나오면 천천히 차오르고 (곡 시작 6초엔 크게) 왼쪽→오른쪽으로 숨결처럼 흐른다
      fl += ((open >= 0 && open < 6 ? 1 : 0.15 + 0.5 * show) - fl) * Math.min(1, dt * 1.2);
      for (let i = 0; i < BN; i++) { const k = fl * (0.7 + 0.3 * Math.sin(t * 0.9 - i * 0.7)); blind.setColorAt(i, cA.setRGB(0.25 + 2.2 * k, 0.2 + 1.7 * k, 0.15 + 1.0 * k)); }
      blind.instanceColor.needsUpdate = true;

      // 레이저: 공연 중 · 페스티벌만. 7초마다 패턴 (하늘 부채 · 하늘 X자 · 객석 위 쓸기 · 한 점 모으기 · 기둥). 색은 패턴마다 짝으로 천천히 바뀐다
      const lzT = Math.max(e > 0.5 ? (e - 0.5) * 2 : 0, laser, rb * 0.8, open >= 0 && open < 6 ? 1 : 0);
      lz += (lzT - lz) * Math.min(1, dt * 0.8);
      lasers.visible = lDots.visible = lz > 0.01;
      if (lasers.visible) {
        const SETS = sty ? sty.lasers : LASER_SETS, R = Math.floor(t / 10) % 5, set = SETS[(Math.floor(t / 10)) % SETS.length]; // 10초마다 (천천히)
        cA.set(set[0]); cB.set(set[1]);
        const sw = Math.sin(t * 0.4);
        LP.forEach((L, i) => {
          let yaw, el;
          if (R === 0) { yaw = L.u * 2.0 + sw * 0.22; el = L.low ? 0.95 : 1.15; }                                   // 하늘로 부채꼴
          else if (R === 1) { yaw = -Math.sign(L.u || 1) * (0.5 + 0.2 * Math.sin(t * 0.45 + i)); el = 0.85 + 0.12 * Math.sin(t * 0.3); } // 하늘에서 X자로 엇갈리기
          else if (R === 2) { yaw = L.low ? L.u * 1.4 + 0.3 * Math.sin(t * 0.4 + i * 0.4) : L.u * 1.2 + 0.25 * sw; el = L.low ? 0.18 + 0.03 * Math.sin(t * 0.5 + i) : 0.14; } // 객석 머리 위를 쓸기
          else if (R === 3) { want.set(10 * Math.sin(t * 0.25), 30, 40 + 6 * Math.cos(t * 0.25)).sub(L.p).normalize(); L.d.lerp(want, Math.min(1, dt * 1.0)).normalize(); yaw = null; } // 하늘 한 점으로 모아 빙글
          else { yaw = L.u * 0.5; el = 1.45 + 0.05 * Math.sin(t * 0.35 + i); }                                     // 하늘로 곧게 선 기둥
          if (yaw != null) L.d.lerp(dir(want, yaw, el), Math.min(1, dt * 1.0)).normalize();
          dq.setFromUnitVectors(UP, L.d);
          tmp.position.copy(L.p); tmp.quaternion.copy(dq); tmp.scale.setScalar(1); tmp.updateMatrix(); lasers.setMatrixAt(i, tmp.matrix);
          L.c.lerp(i % 2 ? cB : cA, Math.min(1, dt * 1.5));
          lasers.setColorAt(i, cA.copy(L.c).multiplyScalar(0.15 * lz)); lDots.setColorAt(i, cA.copy(L.c).multiplyScalar(0.6 * lz)); // 더 투명하게 (v1.26 요청 둘째)
          cA.set(set[0]);
        });
        lasers.instanceMatrix.needsUpdate = true; lasers.instanceColor.needsUpdate = true; lDots.instanceColor.needsUpdate = true;
      }
    },
    /** 🎪 테마: 현수막 글 · 깃발 · 위 조명 · 앞 조명 · 레이저 색 (기본 · 우중 · 설산 · 크리스마스) */
    setTheme(th) {
      const id = STYLE[th?.id] ? th.id : 'clear';
      if (id === styId) return;
      styId = id; sty = STYLE[id] || null;
      // (현수막은 뺐다)
      for (let i = 0; i < flagN; i++) flags.setColorAt(i, new THREE.Color(sty ? sty.flags[i % 4] : color(FLAG_COLORS[i % 4])));
      flags.instanceColor.needsUpdate = true;
      beams.forEach((b, i) => { b.base.set(sty ? sty.beams[i % 4] : color(BEAM_COLORS[i % 4])); b.mat.color.copy(b.base); });
    },
    colliders: [],
    seats: [],
  };
}
