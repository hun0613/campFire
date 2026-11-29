// 🎪 아레나 테마 장식 (v1.26): 테마마다 같은 자리 틀에 다른 장식을 채운다 — 지금 테마 묶음만 보인다
//   자리 틀 (모든 테마 공통)
//     무대: ① 앞 끝 줄 장식 ② 앞 조명 트러스 줄 장식 ③ 오두막 4채 앞 장식 ④ 오두막 · 기와 지붕 위 (눈) ⑤ 지붕 꼭대기 엠블럼
//           ⑥ 무대 앞 땅 소품 8 ⑦ 무대 앞 땅 작은 소품 줄 ⑧ 무대 앞 양 끝 큰 소품 둘
//     객석: ⑨ 흙길 양옆 줄 ⑩ 객석 양 끝 4곳 ⑪ 뒤쪽 양 모서리 (큰 소품 + 작은 소품)
//   🌙 기본: 따뜻한 전구 줄 · 종이 등 · 불꽃 엠블럼 · 건초 더미와 랜턴 · 「불멍 페스티벌」 간판 · 랜턴 기둥 · 꽃 화분과 횃불 · 포토존
//   ☔ 우중: 물방울 구슬 줄 · 작은 우산 · 무지개 큰 우산 · 꽂아 둔 우산 · 물웅덩이 · 장화 · 우비 개구리 · 우산 조명 · 비 가림 천막
//   ❄️ 설산: 고드름 · 얼음빛 전구 · 눈 결정 · 지붕 눈 · 눈 더미 · 눈뭉치 · 털모자 눈사람 · 얼음 등 · 눈 덮인 나무 · 이글루 · 썰매
//   🎄 크리스마스: 갈런드 · 리스 · 지붕 눈 · 금별 · 선물 · 지팡이 사탕 · 눈사람 · 작은 트리
//   멈춰 있는 장식은 같은 재질끼리 합치고(bake), 전구만 인스턴스 하나로 천천히 숨 쉬듯 반짝인다 (깜빡임 없음). 부딪힘은 그 테마에서만
import * as THREE from 'three';
import { toon, textTexture, radialTexture } from './toon.js';
import { ARENA } from '../shared/config.js';
import { DECK } from './elements/organisms/arena-stage.js';
import { bake } from './arenaFood.js';
import { tag } from './ds/tag.js';

const BULBS = {
  clear: ['#ffd9a0', '#ffcf85', '#ffe6c2', '#ffb877'],
  rain: ['#7ad8ff', '#ffffff', '#4a9bff', '#bff0ff'],
  snow: ['#ffffff', '#bfe3ff', '#9fdcff', '#e6dcff'],
  christmas: ['#ff3b3b', '#ffd23b', '#3bff6e', '#3bb8ff', '#ff7ad9', '#ffffff'],
};

let caneTex = null;
function caneTexture() {
  if (caneTex) return caneTex;
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff6f0'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#d8283b';
  for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 14, 0); g.lineTo(i + 14 + 64, 64); g.lineTo(i + 64, 64); g.closePath(); g.fill(); }
  caneTex = new THREE.CanvasTexture(cv); caneTex.wrapS = caneTex.wrapT = THREE.RepeatWrapping; caneTex.colorSpace = THREE.SRGBColorSpace;
  return caneTex;
}
const glowMat = (c, k = 1.8) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

/** 테마 하나의 장식 묶음을 만든다 */
function buildSet(id, root, colliders) {
  const group = new THREE.Group();
  group.userData.ds = `arena-decor-${id}`;
  group.visible = false;
  const S = ARENA.stage, top = DECK.h, front = S.z + DECK.d / 2;
  const M = {
    tinsel: toon('#2f7a45'), red: toon('#d8283b'), gold: toon('#e8b844', { emissive: new THREE.Color('#5a3d08'), emissiveIntensity: 0.6 }),
    white: toon('#f4f7fd', { emissive: new THREE.Color('#2a3350'), emissiveIntensity: 0.3 }), black: toon('#1d1b22'), carrot: toon('#f08a2b'),
    green: toon('#2a6e3e'), pine: toon('#2f5a37'), wood: toon('#6b4a35'), woodL: toon('#b88a5a'), wire: toon('#2b2420'), cane: toon('#ffffff', { map: caneTexture() }),
    hay: toon('#d9b45a'), hayD: toon('#b8923e'), yellow: toon('#ffd23b'), frog: toon('#5fbf5a'), frogL: toon('#c8ec8a'), puddle: toon('#3a5f8f', { emissive: new THREE.Color('#1a2f55'), emissiveIntensity: 0.5 }),
    ice: new THREE.MeshToonMaterial({ color: '#cfeaff', emissive: new THREE.Color('#5a8ac0'), emissiveIntensity: 0.45, transparent: true, opacity: 0.85 }),
    tarp: toon('#3a6fd1', { side: THREE.DoubleSide }), knit: toon('#3a6fd1'),
    gifts: ['#d8283b', '#2a8a4e', '#3a6fd1', '#e8b844', '#f4efe1', '#8b5cc7'].map((c) => toon(c)),
    umbs: ['#ff5c5c', '#ffd23b', '#4ad87a', '#4a9bff', '#b06bff', '#ff8ad0'].map((c) => toon(c, { side: THREE.DoubleSide })),
    flowers: ['#ff6b8a', '#ffd23b', '#c48aff', '#ff9a4a'].map((c) => toon(c)),
  };
  const bulbs = [];
  const lamps = []; // ⑨ 흙길 등: 사람이 지나가면 켜진다 { x, y, z, r, sy, c }
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); group.add(m); return m; };
  const sub = (x, y, z, ry = 0, s = 1) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); group.add(g); return g; };
  const put = (g, geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
  const block = (o) => colliders.push({ ...o, theme: id });

  // ── 공통 조각
  /** 늘어진 줄: kind 'tinsel'(반짝이) · 'wire'(전선) — 칸마다 처지고 전구가 달린다 */
  const swag = (x0, x1, y, z, n, sag, kind, onPeak) => {
    const r = kind === 'tinsel' ? 0.11 : 0.025, pts = [];
    for (let i = 0; i <= n * 8; i++) { const u = i / (n * 8), k = (u * n) % 1; pts.push(new THREE.Vector3(x0 + (x1 - x0) * u, y - Math.sin(k * Math.PI) * sag, z)); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 16, r, kind === 'tinsel' ? 6 : 4, false), kind === 'tinsel' ? M.tinsel : M.wire, 0, 0, 0);
    for (let i = 0; i < pts.length; i += 2) bulbs.push({ x: pts[i].x, y: pts[i].y - r - 0.07, z: pts[i].z + r * 0.6 });
    for (let i = 0; i <= n; i++) onPeak?.(x0 + ((x1 - x0) * i) / n, y, z + r);
    return pts;
  };
  const bow = (x, y, z, s = 1) => {
    const g = new THREE.SphereGeometry(0.13 * s, 8, 6);
    add(g, M.red, x - 0.13 * s, y, z).scale.set(1.3, 0.8, 0.5); add(g, M.red, x + 0.13 * s, y, z).scale.set(1.3, 0.8, 0.5);
    add(new THREE.SphereGeometry(0.07 * s, 8, 6), M.red, x, y, z + 0.03);
    for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.06 * s, 0.32 * s, 0.03), M.red, x + sx * 0.07 * s, y - 0.2 * s, z, 0, 0, sx * 0.25);
  };
  const icicles = (pts, z, every = 3) => pts.forEach((p, i) => { if (i % every) return; const h = 0.25 + ((i * 7) % 5) * 0.09; add(new THREE.ConeGeometry(0.05, h, 5), M.ice, p.x, p.y - 0.04 - h / 2, z + 0.02, Math.PI); });
  const shape = (fn) => { const sh = new THREE.Shape(); fn(sh); return sh; };
  const STAR = shape((sh) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.42 : 1; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) sh.lineTo(px, py); else sh.moveTo(px, py); } sh.closePath(); });
  const FLAME = shape((sh) => { sh.moveTo(0, -0.9); sh.bezierCurveTo(0.75, -0.9, 0.8, -0.1, 0.35, 0.35); sh.bezierCurveTo(0.2, 0.55, 0.15, 0.8, 0, 1.1); sh.bezierCurveTo(-0.3, 0.75, -0.75, 0.3, -0.62, -0.2); sh.bezierCurveTo(-0.55, -0.6, -0.35, -0.9, 0, -0.9); });
  const emblem = (sh, x, y, z, s, c, k = 1.8, depth = 0.25) => { const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); geo.translate(0, 0, -depth / 2); const m = add(geo, glowMat(c, k), x, y, z); m.scale.setScalar(s); return m; };
  const flake = (x, y, z, s, c, k = 1.6) => { // 눈 결정: 6갈래 + 잔가지
    const g = sub(x, y, z, 0, s), mat = glowMat(c, k);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2, arm = new THREE.Group(); arm.rotation.z = a; g.add(arm);
      put(arm, new THREE.BoxGeometry(0.1, 1, 0.08), mat, 0, 0.5, 0);
      for (const [yy, l] of [[0.55, 0.32], [0.8, 0.22]]) for (const sx of [-1, 1]) put(arm, new THREE.BoxGeometry(0.07, l, 0.07), mat, sx * l * 0.35, yy + l * 0.3, 0, 0, 0, sx * -0.8);
    }
    return g;
  };
  /** 펼친 우산: 조각마다 색을 번갈아 · 손잡이 */
  const umbrella = (g, r, cols, y = 0, pole = 1.2) => {
    for (let i = 0; i < 8; i++) put(g, new THREE.ConeGeometry(r, r * 0.42, 2, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4), M.umbs[cols[i % cols.length]], 0, y + pole + r * 0.21, 0);
    put(g, new THREE.CylinderGeometry(0.025, 0.025, pole + r * 0.4, 5), M.wire, 0, y + (pole + r * 0.4) / 2, 0);
    put(g, new THREE.TorusGeometry(0.08, 0.02, 4, 8, Math.PI), M.wire, 0.08, y, 0, 0, 0, Math.PI);
  };
  const lantern = (g, y, c = '#ffb04a') => { // 종이 등
    put(g, new THREE.SphereGeometry(0.22, 10, 8), glowMat(c, 1.5), 0, y, 0).scale.set(1, 1.2, 1);
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), M.wire, 0, y + 0.27, 0); put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), M.wire, 0, y - 0.27, 0);
  };
  const cane = (x, z, h = 1.3, ry = 0) => { const g = sub(x, 0, z, ry); put(g, new THREE.CylinderGeometry(0.075, 0.075, h, 8), M.cane, 0, h / 2, 0); put(g, new THREE.TorusGeometry(0.22, 0.075, 6, 12, Math.PI), M.cane, 0.22, h, 0); };
  const gift = (x, z, w, h, d, ci, ry = 0, y = 0) => {
    const g = sub(x, y, z, ry);
    put(g, new THREE.BoxGeometry(w, h, d), M.gifts[ci % M.gifts.length], 0, h / 2, 0);
    const rib = ci % 2 ? M.gold : M.red;
    for (const [rw, rd] of [[w + 0.02, 0.1], [0.1, d + 0.02]]) put(g, new THREE.BoxGeometry(rw, h + 0.02, rd), rib, 0, h / 2, 0);
    for (const sx of [-1, 1]) { const b = put(g, new THREE.SphereGeometry(0.1 + w * 0.06, 8, 6), rib, sx * 0.1, h + 0.06, 0, 0, 0, sx * 0.4); b.scale.set(1.3, 0.7, 0.6); }
  };
  const snowman = (x, z, ry, s = 1, hat = 'top') => {
    const g = sub(x, 0, z, ry, s);
    for (const [r, y] of [[0.62, 0.55], [0.46, 1.4], [0.34, 2.05]]) put(g, new THREE.SphereGeometry(r, 14, 10), M.white, 0, y, 0);
    put(g, new THREE.ConeGeometry(0.06, 0.3, 8), M.carrot, 0, 2.05, 0.45, Math.PI / 2);
    for (const ex of [-0.12, 0.12]) put(g, new THREE.SphereGeometry(0.04, 6, 5), M.black, ex, 2.15, 0.3);
    for (const by of [1.25, 1.45, 1.65]) put(g, new THREE.SphereGeometry(0.045, 6, 5), M.black, 0, by, 0.45);
    const scarf = hat === 'knit' ? M.knit : M.red;
    if (hat === 'knit') { put(g, new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), M.knit, 0, 2.2, 0); put(g, new THREE.SphereGeometry(0.1, 8, 6), M.white, 0, 2.52, 0); put(g, new THREE.CylinderGeometry(0.31, 0.31, 0.1, 12), M.white, 0, 2.2, 0); }
    else { put(g, new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12), M.black, 0, 2.5, 0); put(g, new THREE.CylinderGeometry(0.36, 0.36, 0.04, 14), M.black, 0, 2.33, 0); put(g, new THREE.CylinderGeometry(0.225, 0.225, 0.07, 12), M.red, 0, 2.38, 0); }
    put(g, new THREE.TorusGeometry(0.3, 0.08, 6, 14), scarf, 0, 1.8, 0, Math.PI / 2);
    put(g, new THREE.BoxGeometry(0.14, 0.4, 0.05), scarf, 0.18, 1.6, 0.3, 0, 0, 0.2);
    for (const sx of [-1, 1]) put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), M.wood, sx * 0.75, 1.55, 0, 0, 0, sx * -1.0);
  };
  const tree = (x, z, s = 1, { orn = true, snow = false } = {}) => {
    for (const [r, h, y] of [[1.3, 1.6, 1.0], [1.0, 1.4, 1.9], [0.7, 1.2, 2.7]]) {
      add(new THREE.ConeGeometry(r * s, h * s, 9), orn ? M.green : M.pine, x, y * s, z);
      if (snow) add(new THREE.ConeGeometry(r * s * 0.72, h * s * 0.45, 9), M.white, x, (y + h * 0.3) * s, z);
    }
    add(new THREE.CylinderGeometry(0.15 * s, 0.2 * s, 0.6 * s, 6), M.wood, x, 0.3 * s, z);
    if (orn) emblem(STAR, x, 3.5 * s, z, 0.32 * s, '#ffd76b');
    for (let i = 0; i < 16; i++) { const k = i / 16, a = i * 2.4, y = 0.5 + k * 2.6, r = 1.25 - k * 0.95; bulbs.push({ x: x + Math.cos(a) * r * s, y: y * s, z: z + Math.sin(a) * r * s }); }
    block({ x, z, r: 1.3 * s });
  };
  const sign = (x, z, ry, text, { w = 3.2, h = 1.0, bg = '#f6e3bf', fg = '#6b4a2b' } = {}) => { // 두 기둥 나무 간판
    const g = sub(x, 0, z, ry);
    for (const sx of [-1, 1]) put(g, new THREE.CylinderGeometry(0.08, 0.1, 2.6, 6), M.wood, sx * (w / 2 - 0.15), 1.3, 0);
    put(g, new THREE.BoxGeometry(w + 0.2, h + 0.2, 0.12), M.wood, 0, 2.0, -0.02);
    const tex = textTexture(text, { w: 512, h: Math.round(512 * h / w), size: Math.round(150 * h / w * 1.6), bg, fg, border: '#7a5a3a' });
    put(g, new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }), 0, 2.0, 0.05);
    for (let i = 0; i < 6; i++) bulbs.push({ x: x + Math.cos(ry) * (-w / 2 + (i * w) / 5), y: 2.6 + 0.08, z: z - Math.sin(ry) * (-w / 2 + (i * w) / 5) + Math.cos(ry) * 0.1 });
    block({ x, z, r: 0.6 });
  };
  const hay = (x, z, ry = 0, y = 0) => { const g = sub(x, y, z, ry); put(g, new THREE.BoxGeometry(1.2, 0.55, 0.7), M.hay, 0, 0.275, 0); for (const sx of [-0.3, 0.3]) put(g, new THREE.BoxGeometry(0.05, 0.57, 0.72), M.hayD, sx, 0.275, 0); };
  const frog = (x, z, ry, s = 1) => { // 우비 입은 개구리
    const g = sub(x, 0, z, ry, s);
    put(g, new THREE.SphereGeometry(0.6, 14, 10), M.yellow, 0, 0.6, 0).scale.set(1, 1.05, 0.9);       // 노란 우비 몸
    put(g, new THREE.SphereGeometry(0.48, 14, 10), M.frog, 0, 1.35, 0.05).scale.set(1.15, 0.9, 1);      // 머리
    for (const sx of [-1, 1]) { put(g, new THREE.SphereGeometry(0.17, 10, 8), M.frog, sx * 0.25, 1.72, 0.12); put(g, new THREE.SphereGeometry(0.1, 8, 6), M.white, sx * 0.25, 1.76, 0.24); put(g, new THREE.SphereGeometry(0.05, 6, 5), M.black, sx * 0.25, 1.77, 0.32); }
    put(g, new THREE.TorusGeometry(0.18, 0.025, 4, 10, Math.PI), M.black, 0, 1.3, 0.47, 0, 0, Math.PI);
    put(g, new THREE.ConeGeometry(0.62, 0.35, 12), M.yellow, 0, 1.85, -0.05, -0.2);                       // 우비 모자
    for (const sx of [-1, 1]) put(g, new THREE.SphereGeometry(0.16, 8, 6), M.frogL, sx * 0.3, 0.08, 0.25).scale.set(1.2, 0.5, 1.4);
    const u = new THREE.Group(); u.position.set(0.55, 0, 0.1); u.rotation.z = -0.15; g.add(u); umbrella(u, 0.75, [3, 1], 0.6, 1.6);
  };
  const boots = (x, z, ry) => { const g = sub(x, 0, z, ry); for (const sx of [-0.13, 0.13]) { put(g, new THREE.CylinderGeometry(0.1, 0.11, 0.38, 8), M.yellow, sx, 0.19, 0); put(g, new THREE.BoxGeometry(0.2, 0.1, 0.3), M.yellow, sx, 0.05, 0.08); } };
  const puddle = (x, z, r) => { const m = add(new THREE.CircleGeometry(r, 18), M.puddle, x, 0.02, z, -Math.PI / 2); m.scale.set(1, 0.7, 1); };
  const drift = (x, z, r) => { const m = add(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.white, x, 0, z); m.scale.set(1.4, 0.45, 1); };
  const iceLamp = (x, z, h = 0.55, lit = true) => { const g = sub(x, 0, z); put(g, new THREE.CylinderGeometry(0.2, 0.26, h, 10), M.ice, 0, h / 2, 0); if (lit) put(g, new THREE.SphereGeometry(0.13, 8, 6), glowMat('#bfe3ff', 2.2), 0, h * 0.5, 0); put(g, new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.white, 0, h, 0).scale.set(1, 0.45, 1); }; // 둥근 얼음 등 + 눈 모자
  const torch = (x, z, h = 1.8) => { const g = sub(x, 0, z); put(g, new THREE.CylinderGeometry(0.05, 0.07, h, 6), M.wood, 0, h / 2, 0); put(g, new THREE.CylinderGeometry(0.13, 0.08, 0.25, 8), M.wire, 0, h, 0); put(g, new THREE.ConeGeometry(0.12, 0.38, 8), glowMat('#ff9a3c', 2.2), 0, h + 0.28, 0); put(g, new THREE.ConeGeometry(0.06, 0.22, 8), glowMat('#ffe08a', 2.4), 0, h + 0.22, 0); };
  const planter = (x, z) => { const g = sub(x, 0, z); put(g, new THREE.CylinderGeometry(0.55, 0.45, 0.7, 12), M.woodL, 0, 0.35, 0); put(g, new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.pine, 0, 0.68, 0); for (let i = 0; i < 9; i++) { const a = i * 2.1, r = 0.15 + (i % 3) * 0.12; put(g, new THREE.SphereGeometry(0.09, 6, 5), M.flowers[i % 4], Math.cos(a) * r, 0.88 + (i % 2) * 0.06, Math.sin(a) * r); } block({ x, z, r: 0.6 }); };
  const shelter = (x, z, ry) => { // 비 가림 천막 + 의자 대신 통나무 둘
    const g = sub(x, 0, z, ry);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 5), M.wire, sx * 1.3, 1.2, sz * 1.0);
    put(g, new THREE.BoxGeometry(3.0, 0.06, 2.4), M.tarp, 0, 2.45, 0, 0.12);
    for (let i = 0; i < 6; i++) bulbs.push({ x: x + Math.cos(ry) * (-1.25 + i * 0.5), y: 2.3, z: z - Math.sin(ry) * (-1.25 + i * 0.5) });
    for (const sx of [-0.6, 0.6]) put(g, new THREE.CylinderGeometry(0.25, 0.25, 0.9, 8), M.woodL, sx, 0.25, 0, 0, 0, Math.PI / 2);
    block({ x, z, r: 1.4 });
  };
  const igloo = (x, z, ry) => {
    const g = sub(x, 0, z, ry);
    put(g, new THREE.SphereGeometry(1.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.white, 0, 0, 0);
    put(g, new THREE.CylinderGeometry(0.62, 0.62, 0.9, 12, 1, false, 0, Math.PI), M.white, 0, 0.45, 1.3, 0, -Math.PI / 2);
    put(g, new THREE.CircleGeometry(0.45, 12, 0, Math.PI), glowMat('#ffcf85', 1.4), 0, 0.02, 1.76);
    for (let i = 1; i < 4; i++) put(g, new THREE.TorusGeometry(1.5 * Math.cos(i * 0.38), 0.02, 4, 24), M.ice, 0, 1.5 * Math.sin(i * 0.38), 0, Math.PI / 2);
    block({ x, z, r: 1.7 });
  };
  const sled = (x, z, ry) => { const g = sub(x, 0, z, ry); put(g, new THREE.BoxGeometry(0.7, 0.08, 1.4), M.red, 0, 0.35, 0); for (const sx of [-0.3, 0.3]) { put(g, new THREE.BoxGeometry(0.05, 0.05, 1.5), M.wire, sx, 0.08, 0); put(g, new THREE.TorusGeometry(0.15, 0.025, 4, 8, Math.PI / 2), M.wire, sx, 0.23, 0.75, 0, Math.PI / 2); for (const zz of [-0.5, 0.4]) put(g, new THREE.BoxGeometry(0.04, 0.27, 0.04), M.wire, sx, 0.2, zz); } };
  const snowballs = (x, z) => { for (const [dx, dz, r, y] of [[0, 0, 0.22, 0.2], [0.4, 0.05, 0.22, 0.2], [0.2, 0.35, 0.22, 0.2], [0.2, 0.13, 0.2, 0.5]]) add(new THREE.SphereGeometry(r, 10, 8), M.white, x + dx, y, z + dz); };

  // ── 자리마다 채우기
  const T = {
    clear: {
      line: (x0, x1, y, z, n, sag) => swag(x0, x1, y, z, n, sag, 'wire'),
      cabin: (x, y, z, r) => { const g = sub(x, y + 0.2, z + 0.15); put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.4, 3), M.wire, 0, 0.35, 0); lantern(g, 0, '#ff9a4a'); g.scale.setScalar(r / 0.4); },
      peak: (x, y, z) => { emblem(FLAME, x, y + 0.2, z, 1.0, '#ff9a3c', 1.8); emblem(FLAME, x, y + 0.05, z + 0.15, 0.55, '#ffe08a', 2.0); },
      ground: (x, z, i) => { hay(x, z, i * 0.4); if (i % 2 === 0) { const g = sub(x, 0.55, z); lantern(g, 0.25, '#ffb04a'); } },
      small: (x, z) => { const g = sub(x, 0, z); put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 4), M.wood, 0, 0.45, 0); lantern(g, 1.05, '#ffcf85'); g.scale.setScalar(0.8); },
      corner: (x, z, sx) => sign(x, z, sx * -0.35, '🔥 불멍 페스티벌'),
      aisle: (x, z) => { const g = sub(x, 0, z); put(g, new THREE.CylinderGeometry(0.04, 0.05, 1.6, 5), M.wood, 0, 0.8, 0); put(g, new THREE.BoxGeometry(0.35, 0.04, 0.04), M.wood, 0.15, 1.6, 0); put(g, new THREE.CylinderGeometry(0.006, 0.006, 0.2, 3), M.wire, 0.3, 1.5, 0); put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), M.wire, 0.3, 1.43, 0); put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 8), M.wire, 0.3, 1.07, 0); lamps.push({ x: x + 0.3, y: 1.25, z, r: 0.155, sy: 1.2, c: '#ffb04a' }); }, // 종이 등 (켜지는 등)
      side: (x, z) => { planter(x, z); torch(x + 1.2, z + 0.4); torch(x - 1.2, z + 0.4); },
      back: (x, z, sx) => { sign(x, z, sx * 0.5, '📸 불멍 포토존', { bg: '#ffe7c2' }); hay(x + sx * 1.6, z + 1.2, 0.3); hay(x - sx * 0.2, z + 1.5, -0.2); },
    },
    rain: {
      line: (x0, x1, y, z, n, sag) => { const pts = swag(x0, x1, y, z, n, sag, 'wire'); pts.forEach((p, i) => { if (i % 4 === 2) { add(new THREE.SphereGeometry(0.07, 8, 6), M.ice, p.x, p.y - 0.25, z + 0.03); add(new THREE.ConeGeometry(0.07, 0.14, 8), M.ice, p.x, p.y - 0.16, z + 0.03); } }); return pts; },
      cabin: (x, y, z, r) => { const g = sub(x, y + 0.1, z + 0.35, 0, r / 0.5); g.rotation.x = 0.5; umbrella(g, 0.5, [Math.round(x) & 3, 1], -0.9, 0.6); },
      peak: (x, y, z) => { const g = sub(x, y - 1.4, z); umbrella(g, 2.0, [0, 1, 2, 3, 4, 5], 0, 1.0); },
      ground: (x, z, i) => { if (i === 1 || i === 3) { const g = sub(x, 0, z, i, 0.8); g.rotation.z = i === 1 ? 0.3 : -0.3; umbrella(g, 0.7, [i % 6, (i + 2) % 6], 0, 0.45); } else { puddle(x, z, 0.9); if (i % 3 === 0) boots(x + 0.5, z - 0.2, i); } }, // 우산은 양 끝에 낮게 (무대를 가리지 않게)
      small: (x, z, i) => puddle(x, z, 0.35 + (i % 3) * 0.12),
      corner: (x, z, sx) => { frog(x, z, sx * -0.4, 1.15); block({ x, z, r: 0.9 }); puddle(x + sx * 1.2, z + 0.6, 0.7); },
      aisle: (x, z, i) => { const g = sub(x, 0, z, 0, 0.55); umbrella(g, 0.55, [i % 6], 0, 2.1); lamps.push({ x, y: 1.18, z, r: 0.1, sy: 1, c: '#7ad8ff' }); },
      side: (x, z) => shelter(x, z, x < 0 ? 0.3 : -0.3),
      back: (x, z, sx) => { frog(x, z, sx * 0.5, 1.25); block({ x, z, r: 0.9 }); puddle(x - sx * 1.4, z + 1.2, 0.9); boots(x + sx * 1.2, z + 1.4, 0.5); },
    },
    snow: {
      line: (x0, x1, y, z, n, sag) => { const pts = swag(x0, x1, y, z, n, sag, 'wire'); icicles(pts, z, 2); return pts; },
      cabin: (x, y, z, r) => flake(x, y + 0.05, z + 0.08, r * 0.6, '#bfe3ff'),
      roofs: true,
      peak: (x, y, z) => flake(x, y + 0.2, z, 1.25, '#cfeaff', 1.9),
      ground: (x, z, i) => { drift(x, z, 0.7 + (i % 3) * 0.2); if (i % 3 === 0) snowballs(x + 0.6, z + 0.3); },
      small: (x, z) => iceLamp(x, z, 0.45),
      corner: (x, z, sx) => snowman(x, z, sx * -0.4, 1.05, 'knit'),
      aisle: (x, z) => { iceLamp(x, z, 0.55, false); lamps.push({ x, y: 0.28, z, r: 0.15, sy: 1, c: '#bfe3ff' }); },
      side: (x, z) => tree(x, z, 1.05, { orn: false, snow: true }),
      back: (x, z, sx) => { igloo(x, z, sx * 0.6 + Math.PI); sled(x - sx * 2.2, z + 1.2, sx * 0.4); },
    },
    christmas: {
      line: (x0, x1, y, z, n, sag) => swag(x0, x1, y, z, n, sag, 'tinsel', (x, yy, zz) => bow(x, yy + 0.02, zz, 0.9)),
      cabin: (x, y, z, r) => { add(new THREE.TorusGeometry(r, r * 0.3, 8, 22), M.green, x, y, z); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; bulbs.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, z: z + r * 0.3 }); } bow(x, y - r * 0.95, z + r * 0.3, r / 0.55); },
      roofs: true,
      peak: (x, y, z) => emblem(STAR, x, y, z, 1.1, '#ffd76b'),
      ground: (x, z, i) => { const w = 0.7 + (i % 3) * 0.18, h = 0.55 + (i % 2) * 0.25; gift(x, z, w, h, w * 0.9, [0, 1, 2, 3, 4, 0, 5, 2][i], i * 0.5, i === 2 || i === 5 ? 0.75 : 0); },
      small: (x, z) => cane(x, z, 1.3, x < 0 ? 0 : Math.PI),
      corner: (x, z, sx) => snowman(x, z, sx * -0.4, 1.05),
      aisle: (x, z, i) => { cane(x, z, 1.2, x < 0 ? 0 : Math.PI); lamps.push({ x: x + (x < 0 ? 0.44 : -0.44), y: 1.08, z, r: 0.09, sy: 1, c: ['#ff3b3b', '#ffd23b', '#3bff6e'][i % 3] }); }, // 갈고리 끝 작은 전구
      side: (x, z) => tree(x, z, 1.05),
      back: (x, z, sx) => { snowman(x, z, sx * 0.5, 1.15); block({ x, z, r: 0.9 }); gift(x + sx * 1.2, z + 1.4, 0.8, 0.6, 0.7, 2 + sx); gift(x - sx * 1.4, z + 1.2, 0.6, 0.8, 0.6, 3 - sx); },
    },
  }[id];

  // ①② 줄 장식
  T.line(S.x - DECK.w / 2, S.x + DECK.w / 2, top + 0.02, front + 0.08, 8, 0.5);
  T.line(S.x - 14.4, S.x + 14.4, 14.4 - 0.35, S.z + 5.05 + 0.35, 6, 1.0);
  for (const sx of [-1, 1]) {
    // ③ 오두막 앞
    T.cabin(S.x + sx * 10.6, 15 + 1.2, S.z - 3.2 + 1.9 + 0.08, 0.6);
    T.cabin(S.x + sx * 20.6, 9.6 + 1.05, S.z - 2.6 + 1.5 + 0.08, 0.45);
    // ④ 지붕 위 눈 (설산 · 크리스마스)
    if (T.roofs) for (const [cx, cy, w, h, cz] of [[10.6, 15, 3.8, 2.4, S.z - 3.2], [20.6, 9.6, 3.0, 2.0, S.z - 2.6]]) {
      const ry = cy + h + 0.1 + w * 0.275;
      add(new THREE.ConeGeometry(w * 0.92 * 0.58, w * 0.55 * 0.58, 4), M.white, S.x + sx * cx, ry + w * 0.55 * 0.21 + 0.04, cz, 0, Math.PI / 4);
    }
  }
  if (T.roofs) for (const s of [-1, 1]) add(new THREE.BoxGeometry(2 * 10.6 - 1.6, 0.1, 2.0), M.white, S.x, 13.2 + 1.55 + 0.32, S.z - 2.4 + s * 1.15, s * 0.3);
  // ⑤ 지붕 꼭대기
  T.peak(S.x, 13.2 + 2.1 + 1.35, S.z - 2.4);
  // ⑥ 무대 앞 땅 · ⑦ 작은 소품 줄 · ⑧ 양 끝
  const gz = front + 1.4;
  [-12.8, -11.6, -12.2, 12.4, 11.3, 12.0, -4.6, 4.7].forEach((x, i) => T.ground(S.x + x, gz + (i % 2) * 0.5, i));
  let k = 0;
  for (let x = -14; x <= 14; x += 3.5) if (Math.abs(x) > 1.5) T.small(S.x + x, front + 2.6, k++);
  for (const sx of [-1, 1]) T.corner(S.x + sx * 22.6, front + 2.2, sx);
  // ⑨ 흙길 양옆 · ⑩ 객석 양 끝 · ⑪ 뒤쪽 모서리
  k = 0;
  for (let z = 340; z < ARENA.dock.z - 4; z += 5) for (const sx of [-1, 1]) { T.aisle(ARENA.x + sx * 2.4, z, k++); block({ x: ARENA.x + sx * 2.4, z, r: 0.25 }); }
  for (const sx of [-1, 1]) {
    T.side(ARENA.x + sx * 33, 313); T.side(ARENA.x + sx * 34, 344);
    T.back(ARENA.x + sx * 31, 366, sx);
  }

  bake(group);
  group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  const pal = BULBS[id];
  const bm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), Math.max(1, bulbs.length));
  const mx = new THREE.Matrix4(), base = bulbs.map((_, i) => new THREE.Color(pal[i % pal.length]).multiplyScalar(2.4));
  bulbs.forEach((b, i) => { bm.setMatrixAt(i, mx.makeTranslation(b.x, b.y, b.z)); bm.setColorAt(i, base[i]); });
  group.add(bm);
  // 흙길 등: 등 알 + 바닥에 번지는 빛 (인스턴스 둘). 꺼져 있을 땐 은은하게, 사람이 다가오면 환하게
  const lampMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshBasicMaterial({ color: '#ffffff' }), lamps.length);
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: radialTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff', fog: false }), lamps.length);
  pool.renderOrder = 2; lampMesh.frustumCulled = pool.frustumCulled = false;
  const o3 = new THREE.Object3D();
  lamps.forEach((L, i) => {
    L.col = new THREE.Color(L.c); L.lv = 0; L.hold = 0;
    o3.position.set(L.x, L.y, L.z); o3.rotation.set(0, 0, 0); o3.scale.set(L.r, L.r * L.sy, L.r); o3.updateMatrix(); lampMesh.setMatrixAt(i, o3.matrix);
    o3.position.set(L.x, 0.04, L.z); o3.rotation.set(-Math.PI / 2, 0, 0); o3.scale.set(3.4, 3.4, 1); o3.updateMatrix(); pool.setMatrixAt(i, o3.matrix);
    lampMesh.setColorAt(i, new THREE.Color().copy(L.col).multiplyScalar(0.35)); pool.setColorAt(i, new THREE.Color(0, 0, 0));
  });
  group.add(lampMesh, pool);
  tag(group, `arena-decor-${id}`);
  root.add(group);
  return { group, bm, base, n: bulbs.length, lamps, lampMesh, pool };
}

/** 테마별 장식 묶음 넷을 미리 만들어 두고 (부딪힘 판정에 들어가야 해서), 지금 테마 묶음만 보인다 */
export function buildArenaDecor(root, { colliders, lowSpec = false }) {
  const sets = Object.fromEntries(['clear', 'rain', 'snow', 'christmas'].map((id) => [id, buildSet(id, root, colliders)]));
  let cur = null, acc = 0;
  const c = new THREE.Color();
  return {
    sets,
    set(id) { cur = sets[id] || sets.clear; for (const s of Object.values(sets)) s.group.visible = s === cur; },
    /** walkers: 지금 아레나에서 걷는 사람들 위치 [{x, z}] — 4.5m 안에 오면 그 등이 켜지고, 떠나면 몇 초 뒤 천천히 꺼진다 */
    update(dt, t, walkers = []) {
      if (!cur || !cur.group.visible) return;
      if (cur.lamps.length) {
        let dirty = false;
        cur.lamps.forEach((L, i) => {
          let near = false;
          for (const w of walkers) { const dx = w.x - L.x, dz = w.z - L.z; if (dx * dx + dz * dz < 20) { near = true; break; } }
          if (near) L.hold = 5; else L.hold = Math.max(0, L.hold - dt);
          const want = L.hold > 0 ? 1 : 0, prev = L.lv;
          L.lv += (want - L.lv) * Math.min(1, dt * (want > L.lv ? 4 : 0.7)); // 켜질 땐 빠르게, 꺼질 땐 천천히
          if (Math.abs(L.lv - prev) > 0.002 || (L.lv > 0 && L.lv < 0.003)) {
            if (L.lv < 0.003) L.lv = 0;
            c.copy(L.col).multiplyScalar(0.35 + 2.0 * L.lv); cur.lampMesh.setColorAt(i, c);
            c.copy(L.col).multiplyScalar(0.55 * L.lv); cur.pool.setColorAt(i, c);
            dirty = true;
          }
        });
        if (dirty) { cur.lampMesh.instanceColor.needsUpdate = true; cur.pool.instanceColor.needsUpdate = true; }
      }
      if (lowSpec || (acc += dt) < 0.12) return; // 📱 가벼운 화질: 장식 전구는 반짝이지 않고 그대로 (매번 다시 칠하지 않게)
      acc = 0;
      for (let i = 0; i < cur.n; i++) cur.bm.setColorAt(i, c.copy(cur.base[i]).multiplyScalar(0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.4 + i * 0.9))));
      if (cur.n) cur.bm.instanceColor.needsUpdate = true;
    },
  };
}
