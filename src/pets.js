// 🐾 마시멜로 펫 (v1.28): 말랑하게 부푼 마시멜로 몸에 작고 동그란 눈 · 분홍 입을 벌린 미소 · 동글동글한 손발. 눈을 깜빡이고 숨쉬듯 말랑거린다
//   말랑이(갓 꺼낸) · 딸기말랑(분홍 + 딸기) · 초코말랑(초코 코팅) · 노릇말랑(모닥불에 구운 윗면 + 모락모락 김)
//   주인을 졸졸 따라다니고, 주인이 장작을 패면 옆에서 작은 도끼로 같이 팬다
//   🪓 자동 장작 패기(게임 중 스위치): 장작 마당 옆 작은 나무 받침으로 가서 혼자 계속 팬다
//   위치는 서버로 보내지 않는다 — 모두의 화면에서 주인 위치(또는 장작터)를 보고 각자 그린다
import * as THREE from 'three';
import { toon, glow } from './toon.js';
import { PET_BY_ID } from '../shared/config.js';

const R = 0.19, H = 0.34, RR = 0.105, LEG = 0.055, BULGE = 0.014;
/** 옆이 살짝 부푼, 모서리가 아주 둥근 마시멜로 옆모습 (아래 가운데 → 위 가운데) */
function profile(from = 0, grow = 0) {
  const pts = [new THREE.Vector2(0, 0)];
  const arc = (cx, cy, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(new THREE.Vector2(cx + Math.cos(a) * RR, cy + Math.sin(a) * RR)); } };
  pts.push(new THREE.Vector2(R - RR, 0));
  arc(R - RR, RR, -Math.PI / 2, 0, 7);
  for (let i = 1; i < 6; i++) { const t = i / 6; pts.push(new THREE.Vector2(R + BULGE * Math.sin(Math.PI * t), RR + (H - 2 * RR) * t)); }
  arc(R - RR, H - RR, 0, Math.PI / 2, 7);
  pts.push(new THREE.Vector2(0, H + 0.012)); // 윗면도 살짝 볼록
  const out = from ? [new THREE.Vector2(R + BULGE * 0.6, from), ...pts.filter((p) => p.y > from)] : pts;
  return grow ? out.map((p) => new THREE.Vector2(p.x * (1 + grow), p.y + 0.004)) : out;
}
const GEO = {
  body: new THREE.LatheGeometry(profile(), 32),
  cap: new THREE.LatheGeometry(profile(H * 0.7, 0.03), 32),
  drip: new THREE.SphereGeometry(0.028, 8, 6),
  eye: new THREE.SphereGeometry(0.03, 14, 10),
  shine: new THREE.SphereGeometry(0.008, 6, 4),
  mouth: new THREE.CircleGeometry(0.03, 16, Math.PI, Math.PI), // 아래로 벌린 반달 입
  tongue: new THREE.CircleGeometry(0.017, 12, Math.PI, Math.PI),
  blush: new THREE.CircleGeometry(0.026, 14),
  hand: new THREE.SphereGeometry(0.045, 12, 10),
  foot: new THREE.SphereGeometry(0.05, 12, 10),
  berry: new THREE.ConeGeometry(0.045, 0.07, 10),
  leaf: new THREE.ConeGeometry(0.03, 0.025, 6),
  spot: new THREE.CircleGeometry(0.018, 8),
  axeH: new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5),
  axeB: new THREE.BoxGeometry(0.012, 0.045, 0.055),
  log: new THREE.CylinderGeometry(0.026, 0.026, 0.17, 7),
  steam: new THREE.SphereGeometry(0.022, 8, 6),
  shadow: new THREE.CircleGeometry(0.28, 18),
  // 🪓 자동 장작 패기 받침 (작은 그루터기 + 통나무 + 장작 더미)
  stump: new THREE.CylinderGeometry(0.17, 0.2, 0.16, 12),
  ring: new THREE.CircleGeometry(0.15, 12),
  block: new THREE.CylinderGeometry(0.06, 0.06, 0.15, 8),
  chip: new THREE.BoxGeometry(0.03, 0.012, 0.02),
};
const SCALE = { plain: 1.25, berry: 1.35, choco: 1.45, toast: 1.6 };
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false });
const steamMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false });

function buildModel(k) {
  const D = PET_BY_ID[k];
  const root = new THREE.Group();
  const body = new THREE.Group(); // 통통 튀고 찌그러지는 부분
  root.add(body);
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = body, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; parent.add(m); return m; };
  const skin = toon(D.body);
  add(GEO.body, skin, 0, LEG);
  if (k === 'choco' || k === 'toast') { // 초코 코팅 · 구운 윗면
    add(GEO.cap, toon(D.top), 0, LEG);
    if (k === 'choco') for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.2; const d = add(GEO.drip, toon(D.top), Math.sin(a) * (R + BULGE) * 1.0, LEG + H * 0.7 - (i % 3) * 0.014, Math.cos(a) * (R + BULGE) * 1.0); d.scale.set(1, 1.6, 0.8); }
    if (k === 'toast') for (const [a, y] of [[0.7, 0.84], [2.3, 0.9], [3.9, 0.8], [5.2, 0.92]]) { const s = add(GEO.spot, toon('#8a4a22'), 0, 0, 0, body, false); const rr = R + BULGE * 0.5 + 0.004; s.position.set(Math.sin(a) * rr, LEG + H * y, Math.cos(a) * rr); s.lookAt(s.position.x * 2, s.position.y, s.position.z * 2); }
  }
  // 얼굴 (+z 가 앞): 작고 동그란 짙은 눈 · 분홍 입을 벌린 미소 · 볼터치
  const FZ = R + BULGE * 0.85; // 얼굴 높이에서의 몸 앞면
  const ink = toon('#3a2218'), white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = add(GEO.eye, ink, sx * 0.062, LEG + H * 0.56, FZ - 0.018, body, false); e.scale.set(1, 1.08, 0.55); eyes.push(e);
    add(GEO.shine, white, sx * 0.062 + 0.011, LEG + H * 0.56 + 0.012, FZ - 0.0, body, false);
    const b = add(GEO.blush, new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: 0.5, depthWrite: false }), sx * 0.112, LEG + H * 0.43, FZ - 0.004, body, false);
    b.scale.set(1.25, 0.8, 1);
  }
  const mouth = add(GEO.mouth, new THREE.MeshBasicMaterial({ color: 0x5a2a26 }), 0, LEG + H * 0.44, FZ + 0.001, body, false);
  add(GEO.tongue, new THREE.MeshBasicMaterial({ color: 0xf08a98 }), 0, LEG + H * 0.44 - 0.012, FZ + 0.002, body, false);
  // 동글동글한 손 · 발
  const arms = [-1, 1].map((sx) => {
    const pivot = new THREE.Group(); pivot.position.set(sx * (R + BULGE + 0.01), LEG + H * 0.4, 0.01); body.add(pivot);
    add(GEO.hand, skin, sx * 0.012, -0.012, 0, pivot);
    return pivot;
  });
  const legs = [-1, 1].map((sx) => { const f = add(GEO.foot, skin, sx * 0.095, LEG * 0.5, 0.03); f.scale.set(1, 0.85, 1.15); return f; });
  // 딸기말랑: 머리 위 작은 딸기
  if (k === 'berry') {
    const s = add(GEO.berry, toon('#ff5a6e'), 0.07, LEG + H + 0.045, 0.02); s.rotation.set(Math.PI, 0, 0.3);
    for (let i = 0; i < 4; i++) { const l = add(GEO.leaf, toon('#5fae4f'), 0.07 + Math.sin(i * 1.6) * 0.02, LEG + H + 0.085, 0.02 + Math.cos(i * 1.6) * 0.02); l.rotation.z = 0.3; }
  }
  // 노릇말랑: 갓 구워 모락모락 피어오르는 김 + 작은 불티 하나
  const puffs = [];
  if (k === 'toast') {
    for (let i = 0; i < 4; i++) puffs.push(add(GEO.steam, steamMat, 0, LEG + H, 0, body, false));
    const e = add(GEO.steam, glow('#ffb347', 2.2), 0, LEG + H, 0, body, false); e.scale.setScalar(0.45); puffs.push(e); e.userData.ember = true;
  }
  // 오른손 작은 도끼 (장작을 팰 때만)
  const axe = new THREE.Group(); axe.position.set(0.0, -0.02, 0.03); arms[1].add(axe);
  add(GEO.axeH, toon('#8a5a2b'), 0, 0.06, 0, axe);
  add(GEO.axeB, toon('#c9ced6'), 0, 0.13, 0.03, axe);
  axe.visible = false;
  // 등에 진 장작 (내 펫만: 바구니가 찰수록 많이)
  const logs = new THREE.Group(); logs.position.set(0, LEG + H * 0.5, -R - BULGE - 0.03); body.add(logs);
  for (let i = 0; i < 3; i++) { const l = add(GEO.log, toon(i % 2 ? '#9a6236' : '#7a4a2a'), (i - 1) * 0.045, (i === 1 ? 0.045 : 0), 0, logs); l.rotation.z = Math.PI / 2; l.visible = false; }
  const sh = new THREE.Mesh(GEO.shadow, shadowMat); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.01; root.add(sh);
  root.scale.setScalar(SCALE[k] || 1.3);
  return { root, body, arms, legs, axe, logs, puffs, eyes, mouth, shadow: sh };
}

/** 🪓 자동 장작 패기 받침: 작은 그루터기 위 통나무 + 옆에 쌓이는 장작 */
function buildBlock() {
  const g = new THREE.Group();
  const add = (geo, color, x, y, z) => { const m = new THREE.Mesh(geo, toon(color)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(GEO.stump, '#7a5030', 0, 0.08, 0);
  const ring = new THREE.Mesh(GEO.ring, toon('#d9a35f')); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.161; g.add(ring);
  const log = add(GEO.block, '#a8743f', 0, 0.235, 0);
  for (const [x, z, r] of [[0.28, 0.05, 0.3], [0.31, -0.07, -0.2], [0.29, 0, 0.1]]) { const l = add(GEO.log, '#8b5a35', x, 0.03, z); l.rotation.set(0, r, Math.PI / 2); }
  const chips = [0, 1, 2].map(() => { const c = add(GEO.chip, '#e2b77d', 0, 0.3, 0); c.visible = false; c.userData.v = new THREE.Vector3(); return c; });
  return { g, log, chips };
}

const lerpAngle = (a, b, k) => { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

/** 주인을 따라다닐 때 자리 [옆, 뒤]: 첫째 오른쪽 뒤 · 둘째 왼쪽 뒤 · 셋째 넷째는 뒷줄 */
const FOLLOW = [[0.85, -0.95], [-0.85, -0.95], [0.45, -1.8], [-0.45, -1.8]];

/** 한 사람의 펫 하나 */
export class Pet {
  constructor(scene, k, side = 1) {
    this.k = k; this.scene = scene; this.side = side; this.slot = 0;
    Object.assign(this, buildModel(k));
    scene.add(this.root);
    this.t = Math.random() * 10; this.chopT = 0; this.placed = false; this.moving = false; this.cheer = 0;
    this.blinkAt = 1 + Math.random() * 3; this.hopAt = 4 + Math.random() * 6;
    this.hunt = null; // { x, z, face } 자동 장작 패기 자리
    this.block = null;
    this.baseScale = this.root.scale.x;
  }
  /** 바구니 찬 정도 (0~1): 등에 진 장작 0~3개 */
  setFill(f) { this.logs.children.forEach((l, i) => { l.visible = f > (i + 0.5) / 3.2; }); }
  /** 레벨이 올랐을 때 · 장작을 받을 때 폴짝 */
  celebrate() { this.cheer = 1.2; }
  /** 자동 장작 패기 자리 (null 이면 주인에게 돌아온다) */
  setHunt(spot) {
    this.hunt = spot;
    if (spot && !this.block) { this.block = buildBlock(); this.scene.add(this.block.g); }
    if (this.block) { this.block.g.visible = !!spot; if (spot) this.block.g.position.set(spot.x, 0, spot.z); }
  }
  dispose() { this.scene.remove(this.root); if (this.block) this.scene.remove(this.block.g); }
  /**
   * @param owner { x, z, ry, visible, chopping } — 자동 장작 패기 중이면 owner 대신 장작터로 간다
   * @param opts { huntVisible, working } — 장작터가 보이는 곳인지 · 바구니가 덜 차서 패는 중인지
   */
  update(dt, owner, heightAt, opts = {}) {
    this.t += dt;
    const p = this.root.position;
    // 🎈 열기구: 주인 머리 위에 앉아 신나서 손을 흔든다 (자동 장작 패기 중이면 장작터에 그대로)
    if (opts.perch && !this.hunt) {
      const h = opts.perch;
      this.root.visible = owner.visible;
      this.root.scale.setScalar(this.baseScale * 0.55);
      p.set(h.x, h.y, h.z);
      this.root.rotation.y = lerpAngle(this.root.rotation.y, h.ry, Math.min(1, dt * 10));
      const c = Math.abs(Math.sin(this.t * 3));
      this.body.position.y = c * 0.04; this.body.rotation.z = Math.sin(this.t * 1.6) * 0.12;
      const sq = 1 + Math.sin(this.t * 6) * 0.03; this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      this.arms[0].rotation.x = -2.2 - Math.sin(this.t * 8) * 0.5; this.arms[1].rotation.x = -2.2 + Math.sin(this.t * 8) * 0.5;
      this.axe.visible = false;
      this.placed = false; // 내리면 주인 옆에 바로 다시 선다
      this.perched = true; this.shadow.visible = false; // 머리 위에선 땅 그림자를 끈다
      return;
    }
    if (this.perched) { this.perched = false; this.root.scale.setScalar(this.baseScale); this.shadow.visible = true; }
    let tx, tz, face, chopping, visible;
    if (this.hunt) { // 🪓 장작터: 받침 옆에 서서 받침을 본다
      const h = this.hunt;
      tx = h.x + Math.sin(h.face + Math.PI) * 0.42; tz = h.z + Math.cos(h.face + Math.PI) * 0.42;
      visible = !!opts.huntVisible; chopping = opts.working !== false;
      face = h.face;
      if (this.block) { this.block.g.position.y = heightAt(h.x, h.z); this.block.g.visible = visible; }
    } else {
      // 주인 옆 뒤 (주인이 장작을 팰 때는 바로 옆에 붙어서)
      // v1.32.1 여러 마리: 자리(slot)마다 주인 옆 뒤 · 뒷줄로 나눠 선다. 첫 펫은 주인이 장작을 팰 때 바로 옆에 붙는다
      const [ss, sb] = FOLLOW[(this.slot || 0) % FOLLOW.length];
      const near = owner.chopping && !this.slot ? { s: 0.95, b: -0.15 } : { s: ss * this.side, b: sb };
      const sn = Math.sin(owner.ry), cs = Math.cos(owner.ry);
      tx = owner.x - cs * near.s + sn * near.b; tz = owner.z + sn * near.s + cs * near.b;
      visible = owner.visible; chopping = owner.chopping;
      face = owner.chopping ? owner.ry + 0.5 : owner.ry;
    }
    this.root.visible = visible;
    if (!this.placed) { p.set(tx, heightAt(tx, tz), tz); this.root.rotation.y = face; this.placed = true; }
    const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > 12) { p.x = tx; p.z = tz; } // 열기구 · 장작터를 오갈 때는 바로
    else if (d > 0.06) {
      const sp = Math.min(d, dt * Math.max(2.2, d * 3.2));
      p.x += (dx / d) * sp; p.z += (dz / d) * sp;
    }
    this.moving = d > 0.25;
    p.y = heightAt(p.x, p.z);
    if (this.moving) face = Math.atan2(dx, dz);
    this.root.rotation.y = lerpAngle(this.root.rotation.y, face, Math.min(1, dt * 8));
    // 몸짓: 걸으면 폴짝폴짝, 서 있으면 숨쉬듯 말랑 + 가끔 제자리 폴짝, 장작 팰 때는 도끼질
    let bob = 0, sq = 1, armL = 0, armR = 0, tilt = 0;
    const working = chopping && !this.moving;
    if (this.cheer > 0) { this.cheer -= dt; const c = Math.abs(Math.sin(this.t * 9)); bob = c * 0.16; sq = 1 + (1 - c) * 0.12; armL = armR = -2.4; }
    else if (this.moving) { const c = Math.abs(Math.sin(this.t * 11)); bob = c * 0.09; sq = 1 + (c < 0.25 ? (0.25 - c) * 0.5 : 0); armL = Math.sin(this.t * 11) * 0.5; armR = -armL; }
    else if (working) {
      this.chopT += dt;
      const c = (this.chopT * 1.6) % 1;
      armR = c < 0.55 ? -2.7 * (c / 0.55) : -2.7 + ((c - 0.55) / 0.45) * 3.0;
      sq = c > 0.6 && c < 0.75 ? 0.9 : 1 + (c < 0.5 ? c * 0.08 : 0);
      if (this.hunt && this.block) { // 받침 위 통나무가 통 튀고 나뭇조각이 튄다
        const hit = c > 0.6 && c < 0.75;
        this.block.log.scale.y = hit ? 0.88 : 1;
        if (hit && !this.hitOnce) { this.hitOnce = true; for (const ch of this.block.chips) { ch.visible = true; ch.position.set(0, 0.31, 0); ch.userData.v.set((Math.random() - 0.5) * 1.2, 1 + Math.random(), (Math.random() - 0.5) * 1.2); } }
        if (!hit) this.hitOnce = false;
      }
    } else {
      sq = 1 + Math.sin(this.t * 2.4) * 0.03;
      tilt = Math.sin(this.t * 0.9) * 0.06;
      this.hopAt -= dt;
      if (this.hopAt < 0.35 && this.hopAt > 0) { const c = Math.sin((1 - this.hopAt / 0.35) * Math.PI); bob = c * 0.1; armL = armR = -c * 1.4; }
      if (this.hopAt <= 0) this.hopAt = 5 + Math.random() * 7;
    }
    if (this.block) for (const ch of this.block.chips) if (ch.visible) { const v = ch.userData.v; v.y -= dt * 4; ch.position.addScaledVector(v, dt); ch.rotation.x += dt * 9; if (ch.position.y < 0.02) ch.visible = false; }
    this.axe.visible = working && this.cheer <= 0;
    this.body.position.y = bob;
    this.body.rotation.z = tilt;
    this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    this.arms[0].rotation.x = armL; this.arms[1].rotation.x = armR;
    // 눈 깜빡이기
    this.blinkAt -= dt;
    const blink = this.blinkAt < 0.12 ? 0.12 : 1.08;
    if (this.blinkAt <= 0) this.blinkAt = 2.2 + Math.random() * 3.5;
    for (const e of this.eyes) e.scale.y = blink;
    this.puffs.forEach((e, i) => {
      const u = (this.t * (e.userData.ember ? 0.5 : 0.35) + i / 4) % 1;
      e.position.set(Math.sin(this.t * 1.5 + i * 2) * 0.03 * (1 + u), LEG + H + 0.03 + u * 0.3, Math.cos(this.t * 1.2 + i) * 0.02);
      if (e.userData.ember) e.scale.setScalar(0.45 * (1 - u)); else { e.scale.setScalar(0.6 + u * 1.2); e.material.opacity = 0.35; }
    });
  }
}

/** 분양소 매대에 앉혀 둘 진열용 펫 (움직이지 않고 숨쉬고 깜빡인다) */
export function displayPet(k) {
  const m = buildModel(k);
  let blinkAt = 1 + Math.random() * 3;
  return {
    group: m.root,
    update(t, dt = 0.016) {
      const s = 1 + Math.sin(t * 2.4 + k.length) * 0.03;
      m.body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
      blinkAt -= dt; const b = blinkAt < 0.12 ? 0.12 : 1.08; if (blinkAt <= 0) blinkAt = 2 + Math.random() * 4;
      for (const e of m.eyes) e.scale.y = b;
      m.puffs.forEach((e, i) => { const u = (t * 0.35 + i / 4) % 1; e.position.y = LEG + H + 0.03 + u * 0.3; if (!e.userData.ember) e.scale.setScalar(0.6 + u * 1.2); else e.scale.setScalar(0.45 * (1 - u)); });
    },
  };
}

/**
 * 🐾 분양소 울타리 안의 펫 (v1.28): 강아지처럼 폴짝폴짝 돌아다니고, 쉬고, 서로 쫓아다니고, 손님이 오면 울타리 쪽으로 달려와 반긴다
 * 좌표는 울타리 안쪽 기준(가운데 0,0). bounds { hx, hz } 안에서만 움직인다
 */
export class PenPet {
  constructor(k, bounds, seed = 0) {
    this.k = k; this.b = bounds;
    Object.assign(this, buildModel(k));
    this.root.scale.multiplyScalar(0.85);
    this.t = seed * 1.7; this.pos = new THREE.Vector2((Math.random() - 0.5) * bounds.hx, (Math.random() - 0.5) * bounds.hz);
    this.goal = this.pos.clone(); this.wait = Math.random() * 2; this.speed = 1; this.mode = 'idle';
    this.blinkAt = 1 + Math.random() * 3; this.ry = Math.random() * 6; this.hop = 0;
    this.root.position.set(this.pos.x, 0, this.pos.y);
  }
  pick(others) {
    const r = Math.random(), { hx, hz } = this.b;
    this.walkT = 0;
    if (r < 0.15 && others.length) { // 다른 친구 쫓아가기 (옆자리까지만)
      const o = others[(Math.random() * others.length) | 0];
      const a = Math.random() * Math.PI * 2; this.goal.set(o.pos.x + Math.cos(a) * 0.7, o.pos.y + Math.sin(a) * 0.7); this.speed = 1.7; this.mode = 'run';
    } else if (r < 0.72) { this.goal.set((Math.random() * 2 - 1) * hx, (Math.random() * 2 - 1) * hz); this.speed = 0.8 + Math.random() * 0.5; this.mode = 'walk'; }
    else { this.mode = Math.random() < 0.5 ? 'sit' : 'play'; this.wait = 1.5 + Math.random() * 2.5; }
    this.goal.x = Math.max(-hx, Math.min(hx, this.goal.x)); this.goal.y = Math.max(-hz, Math.min(hz, this.goal.y));
  }
  /** visitor: 울타리 기준 손님 위치 (가까이 있으면 그쪽 울타리로 몰려와 폴짝) */
  update(dt, others, visitor) {
    this.t += dt;
    const { hx, hz } = this.b;
    if (visitor && this.mode !== 'greet' && Math.random() < dt * 0.8) { this.mode = 'greet'; this.goal.set(Math.max(-hx, Math.min(hx, visitor.x + (Math.random() - 0.5) * 1.2)), Math.max(-hz, Math.min(hz, visitor.y))); this.speed = 1.6; this.wait = 2 + Math.random() * 2; }
    if (!visitor && this.mode === 'greet') this.mode = 'idle';
    const d = this.goal.distanceTo(this.pos);
    const going = this.mode === 'walk' || this.mode === 'run' || this.mode === 'greet';
    this.walkT = going ? (this.walkT || 0) + dt : 0;
    if (going && this.mode !== 'greet' && this.walkT > 4) { this.goal.copy(this.pos); this.mode = 'idle'; this.wait = 0.5 + Math.random(); } // 막혀서 못 가면 그 자리에서 쉬기
    const moving = d > 0.2 && going && this.mode !== 'idle';
    if (moving) {
      const step = Math.min(d, dt * this.speed);
      this.pos.x += ((this.goal.x - this.pos.x) / d) * step; this.pos.y += ((this.goal.y - this.pos.y) / d) * step;
      this.ry = lerpAngle(this.ry, Math.atan2(this.goal.x - this.pos.x, this.goal.y - this.pos.y), Math.min(1, dt * 8));
    } else {
      if (this.mode === 'greet' && visitor) this.ry = lerpAngle(this.ry, Math.atan2(visitor.x - this.pos.x, visitor.y - this.pos.y), Math.min(1, dt * 6));
      this.wait -= dt;
      if (this.wait <= 0) { this.pick(others); if (this.mode === 'walk' || this.mode === 'run') this.wait = 0.8 + Math.random() * 2; }
    }
    // 서로 겹치지 않게 살짝 밀기
    for (const o of others) { const dx = this.pos.x - o.pos.x, dz = this.pos.y - o.pos.y, dd = Math.hypot(dx, dz); if (dd > 0 && dd < 0.45) { this.pos.x += (dx / dd) * (0.45 - dd) * 0.5; this.pos.y += (dz / dd) * (0.45 - dd) * 0.5; } }
    this.pos.x = Math.max(-hx, Math.min(hx, this.pos.x)); this.pos.y = Math.max(-hz, Math.min(hz, this.pos.y));
    // 몸짓
    let bob = 0, sq = 1, arm = 0, tilt = 0;
    if (moving) { const f = this.mode === 'walk' ? 9 : 13, c = Math.abs(Math.sin(this.t * f)); bob = c * (this.mode === 'walk' ? 0.08 : 0.13); sq = 1 + (c < 0.25 ? (0.25 - c) * 0.5 : 0); arm = Math.sin(this.t * f) * 0.6; }
    else if (this.mode === 'greet') { const c = Math.abs(Math.sin(this.t * 7)); bob = c * 0.14; sq = 1 + (1 - c) * 0.1; arm = -2.2 * c; }
    else if (this.mode === 'play') { tilt = Math.sin(this.t * 6) * 0.25; sq = 1 + Math.sin(this.t * 12) * 0.05; this.ry += dt * 2.2; }
    else if (this.mode === 'sit') { sq = 0.92 + Math.sin(this.t * 2) * 0.02; }
    else { sq = 1 + Math.sin(this.t * 2.4) * 0.03; tilt = Math.sin(this.t * 0.9) * 0.06; }
    this.root.position.set(this.pos.x, 0, this.pos.y);
    this.root.rotation.y = this.ry;
    this.body.position.y = bob; this.body.rotation.z = tilt;
    this.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    this.arms[0].rotation.x = moving ? arm : this.mode === 'greet' ? arm : 0; this.arms[1].rotation.x = moving ? -arm : this.mode === 'greet' ? arm : 0;
    this.blinkAt -= dt; const bl = this.blinkAt < 0.12 ? 0.12 : 1.08; if (this.blinkAt <= 0) this.blinkAt = 2 + Math.random() * 4;
    for (const e of this.eyes) e.scale.y = this.mode === 'sit' && Math.sin(this.t * 0.5) > 0.6 ? 0.12 : bl; // 앉아 있으면 가끔 꾸벅 졸기
    this.puffs.forEach((e, i) => { const u = (this.t * 0.35 + i / 4) % 1; e.position.set(Math.sin(this.t * 1.5 + i * 2) * 0.03 * (1 + u), LEG + H + 0.03 + u * 0.3, Math.cos(this.t * 1.2 + i) * 0.02); if (!e.userData.ember) e.scale.setScalar(0.6 + u * 1.2); else e.scale.setScalar(0.45 * (1 - u)); });
  }
}
