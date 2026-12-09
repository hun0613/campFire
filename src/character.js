import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { toon } from './toon.js';
import { makeHalf, makeLog } from './woodcut.js';
import { makeFood } from './foodModels.js';

const G = {
  head: new THREE.SphereGeometry(0.42, 28, 20),
  hairCap: new THREE.SphereGeometry(0.445, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
  hairBack: new THREE.SphereGeometry(0.43, 20, 14),
  bang: new THREE.SphereGeometry(0.16, 12, 10),
  eye: new THREE.SphereGeometry(0.06, 12, 10),
  shine: new THREE.SphereGeometry(0.02, 6, 6),
  blush: new THREE.CircleGeometry(0.075, 16),
  mouth: new THREE.TorusGeometry(0.045, 0.012, 6, 12, Math.PI),
  torso: new THREE.CylinderGeometry(0.2, 0.27, 0.42, 16),
  collar: new THREE.TorusGeometry(0.15, 0.035, 6, 16),
  arm: new THREE.CapsuleGeometry(0.068, 0.2, 4, 10),
  hand: new THREE.SphereGeometry(0.075, 10, 8),
  leg: new THREE.CapsuleGeometry(0.085, 0.16, 4, 10),
  shoe: new THREE.SphereGeometry(0.1, 12, 8),
  brim: new THREE.CylinderGeometry(0.66, 0.66, 0.04, 28),
  crown: new THREE.CylinderGeometry(0.33, 0.37, 0.24, 24),
  ribbon: new THREE.CylinderGeometry(0.375, 0.375, 0.07, 24, 1, true),
  beanie: new THREE.SphereGeometry(0.46, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
  beanieRim: new THREE.TorusGeometry(0.43, 0.06, 8, 28),
  pom: new THREE.SphereGeometry(0.11, 12, 10),
  visor: new THREE.CylinderGeometry(0.3, 0.3, 0.035, 20, 1, false, -Math.PI / 2, Math.PI),
  wizard: new THREE.ConeGeometry(0.36, 0.75, 20),
  shadow: new THREE.CircleGeometry(0.42, 20),
  axeHandle: new THREE.CylinderGeometry(0.025, 0.03, 0.62, 6),
  axeHead: new THREE.BoxGeometry(0.05, 0.16, 0.2),
  gBody: new THREE.SphereGeometry(0.15, 18, 12),
  gHole: new THREE.CircleGeometry(0.05, 16),
  gNeck: new THREE.BoxGeometry(0.42, 0.05, 0.03),
  gHead: new THREE.BoxGeometry(0.09, 0.07, 0.035),
  gString: new THREE.BoxGeometry(0.62, 0.004, 0.004),
  // 테마 옷: 우비 · 패딩
  coat: new THREE.CylinderGeometry(0.235, 0.32, 0.58, 18),
  coatBtn: new THREE.SphereGeometry(0.022, 8, 6),
  // 모자(후드): 얼굴 쪽(+z)을 비워 둔 반구
  hood: new THREE.SphereGeometry(0.5, 26, 14, Math.PI / 2 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.6),
  hoodRim: new THREE.TorusGeometry(0.43, 0.04, 6, 24, Math.PI * 1.05),
  sleeve: new THREE.CapsuleGeometry(0.085, 0.2, 4, 10),
  boot: new THREE.CylinderGeometry(0.1, 0.105, 0.2, 12),
  puffBand: new THREE.SphereGeometry(1, 20, 12),
  // v1.22.9: 패딩 볼록 줄 3개 · 우비 단추 3개를 한 도형으로 (옷 한 벌 그리기 횟수 줄이기)
  puffBands: mergeGeometries([[0.42, 0.31], [0.58, 0.32], [0.74, 0.29]].map(([y, r]) => new THREE.SphereGeometry(1, 18, 10).scale(r, 0.11, r * 0.95).translate(0, y, 0))),
  coatBtns: mergeGeometries([0, 1, 2].map((i) => new THREE.SphereGeometry(0.022, 8, 6).translate(0, 0.76 - i * 0.14, 0.27 + i * 0.012))),
  puffCore: new THREE.CylinderGeometry(0.25, 0.29, 0.5, 16),
  puffCollar: new THREE.TorusGeometry(0.17, 0.065, 8, 20),
  puffSleeve: new THREE.CapsuleGeometry(0.1, 0.18, 4, 10),
  scarf: new THREE.TorusGeometry(0.165, 0.05, 8, 20),
  scarfTail: new THREE.BoxGeometry(0.09, 0.22, 0.04),
  santaCone: new THREE.ConeGeometry(0.38, 0.62, 20),
  santaBrim: new THREE.TorusGeometry(0.39, 0.09, 8, 24),
  santaPom: new THREE.SphereGeometry(0.11, 10, 8),
};

const easeOut = (t) => 1 - (1 - t) ** 3;
const easeIn = (t) => t * t * t;
const lerp = (a, b, t) => a + (b - a) * t;
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// 고개 돌리기: 상체와 머리가 함께 돌아 정면에서 좌우 LOOK_MAX 까지 (머리 75% · 상체 25%)
const JUMP_T = 0.62, JUMP_H = 0.85; // 점프 시간 · 높이(m)
const EMOTE_ACTS = new Set(['wave', 'hop', 'laugh', 'love', 'clap', 'wow', 'sad', 'sleepy', 'dance']);
const WORK_ACTS = new Set(['chop', 'place', 'gather', 'throw', 'light', 'bonk', 'shoot', 'cast']); // 하던 일을 보는 동작
const LOOK_MAX = 1.4; // 약 80°
const LOOK_SPEED = 13; // 고개가 보는 방향을 따라가는 빠르기 (클수록 재빠름)
const LOOK_SWITCH = Math.PI - 0.4; // 바로 뒤(±180°) 근처에서는 고른 어깨를 유지하다가, 이만큼 넘어가면 반대쪽 어깨로

let shadowTex = null;
function blobShadowMat() {
  if (!shadowTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const g = cv.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, 'rgba(0,0,0,0.55)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    shadowTex = new THREE.CanvasTexture(cv);
  }
  return new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
}

export class Character {
  constructor(look, { name = '', kind = 'other' } = {}) {
    this.look = look;
    this.root = new THREE.Group();
    this.root.userData.ds = 'character'; // 디자인 시스템 이름표 (주민 · NPC 는 만든 쪽에서 바꾼다)
    this.root.rotation.order = 'YXZ'; // 흔들의자에서 앞뒤로 흔들 때 몸 방향 기준으로
    this.body = new THREE.Group();
    this.root.add(this.body);

    const skin = toon(look.skin);
    const hair = toon(look.hair);
    const shirt = toon(look.shirt);
    const pants = toon(look.pants);
    const dark = toon('#2a1f1c');
    const white = new THREE.MeshBasicMaterial({ color: 0xffffff });

    const cast = (m) => { m.castShadow = true; return m; };

    // 그림자
    const sh = new THREE.Mesh(G.shadow, blobShadowMat());
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    sh.renderOrder = 1;
    this.root.add(sh);

    // 다리
    this.legs = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.11, 0.36, 0);
      const leg = cast(new THREE.Mesh(G.leg, pants));
      leg.position.y = -0.14;
      const shoe = cast(new THREE.Mesh(G.shoe, toon('#5a3a2a')));
      shoe.scale.set(0.95, 0.7, 1.25);
      shoe.position.set(0, -0.3, 0.03);
      pivot.add(leg, shoe);
      this.body.add(pivot);
      this.legs.push(pivot);
    }

    // 몸통
    const torso = cast(new THREE.Mesh(G.torso, shirt));
    torso.position.y = 0.58;
    this.body.add(torso);
    const collar = new THREE.Mesh(G.collar, toon(new THREE.Color(look.shirt).offsetHSL(0, 0, 0.12)));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.79;
    this.body.add(collar);

    // 팔
    this.arms = [];
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.26, 0.76, 0);
      const arm = cast(new THREE.Mesh(G.arm, shirt));
      arm.position.y = -0.14;
      const hand = new THREE.Mesh(G.hand, skin);
      hand.position.y = -0.31;
      pivot.add(arm, hand);
      pivot.rotation.z = side * 0.18;
      this.body.add(pivot);
      this.arms.push(pivot);
    }
    this.handR = this.arms[1].children[1];

    // 도끼 (오른손)
    this.axe = new THREE.Group();
    const handle = new THREE.Mesh(G.axeHandle, toon('#a5733f'));
    handle.position.y = -0.2;
    const head = new THREE.Mesh(G.axeHead, toon('#b9c2cc'));
    head.position.set(0, -0.46, 0.08);
    this.axe.add(handle, head);
    this.axe.position.set(0, -0.31, 0);
    this.axe.visible = false;
    this.arms[1].add(this.axe);

    // 🪄 마법 지팡이 (v1.29): 휘두를 때만 손에 든다 (손끝 앞으로 뻗는다)
    this.wand = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.42, 6), toon('#6b4226'));
    stick.position.y = -0.17;
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.09, 6), toon('#3d2616'));
    grip.position.y = 0.0;
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe08a').multiplyScalar(2.2) }));
    star.position.y = -0.4;
    this.wand.add(stick, grip, star);
    this.wandStar = star;
    this.wand.position.set(0, -0.33, 0.04);
    this.wand.visible = false;
    this.arms[1].add(this.wand);
    // ⚔️ 장비 (v1.29): 도깨비를 칠 때만 손에 든다 (setWeapon 으로 모양을 바꾼다)
    this.weapon = new THREE.Group();
    this.weapon.position.set(0, -0.33, 0.03);
    this.weapon.visible = false;
    this.weaponId = null;
    this.arms[1].add(this.weapon);

    // 기타 (연주할 때만 보임) — 무릎 위, 넥은 왼쪽 위로
    this.guitar = new THREE.Group();
    const gWood = toon('#d9873f'), gDark = toon('#6b3d1f');
    const lower = new THREE.Mesh(G.gBody, gWood);
    lower.scale.set(1.15, 1.05, 0.38);
    const upper = new THREE.Mesh(G.gBody, gWood);
    upper.scale.set(0.85, 0.8, 0.36);
    upper.position.x = -0.17;
    const hole = new THREE.Mesh(G.gHole, toon('#2b1a10'));
    hole.position.set(-0.1, 0, 0.06);
    const neck = new THREE.Mesh(G.gNeck, gDark);
    neck.position.set(-0.47, 0, 0.02);
    const ghead = new THREE.Mesh(G.gHead, gDark);
    ghead.position.set(-0.72, 0, 0.02);
    const str = new THREE.Mesh(G.gString, toon('#f3e7c9'));
    str.position.set(-0.37, 0, 0.045);
    this.guitar.add(lower, upper, hole, neck, ghead, str);
    this.guitar.traverse((o) => { o.castShadow = true; });
    this.guitar.position.set(0.12, 0.5, 0.3);
    this.guitar.rotation.set(0, 0, -0.42);
    this.guitar.scale.setScalar(1.2);
    this.guitar.visible = false;
    this.body.add(this.guitar);

    // 품에 안은 장작 더미 (장작 수만큼 쌓임, 최대 8조각까지 보임)
    this.carry = new THREE.Group();
    this.carryHome = new THREE.Vector3(0, 0.6, 0.36);
    this.carry.position.copy(this.carryHome);
    this.carryPieces = [];
    for (let k = 0; k < 8; k++) {
      const h = makeHalf();
      h.scale.set(0.62, 1.15, 0.62);
      h.rotation.set(0, (k % 2) * Math.PI, Math.PI / 2); // 눕혀서
      h.position.set(0, Math.floor(k / 2) * 0.11, (k % 2 ? -1 : 1) * 0.07);
      h.visible = false;
      this.carry.add(h);
      this.carryPieces.push(h);
    }
    this.body.add(this.carry);
    // 🎒 장작 더미는 끈으로 묶어 등에 멘다 (v1.26: 음식을 들 때만이 아니라 늘 — 두 손이 자유롭게). 어깨끈 둘
    this.carryBack = new THREE.Vector3(0, 0.62, -0.42);
    this.straps = [-1, 1].map((sx) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.62, 0.5), toon('#7a4a2b')); m.position.set(sx * 0.15, 0.62, -0.05); m.visible = false; this.body.add(m); return m; });
    this.food = null; this.foodId = null;
    this.carryN = 0;
    this.carryPending = 0;
    this.carryBounce = 0;
    this.stashed = false;
    // 그루터기에 올릴 때 손에 드는 통나무
    this.handLog = makeLog();
    this.handLog.visible = false;
    this.body.add(this.handLog);

    // 머리
    this.head = new THREE.Group();
    this.head.position.y = 1.18;
    this.head.rotation.order = 'YXZ'; // 고개를 돌린 채로도 위아래 · 갸웃이 머리 기준으로
    this.body.add(this.head);
    const skull = cast(new THREE.Mesh(G.head, skin));
    skull.scale.set(1, 0.94, 0.95);
    this.head.add(skull);

    const cap = cast(new THREE.Mesh(G.hairCap, hair));
    cap.rotation.x = -0.32;
    cap.position.set(0, 0.02, -0.02);
    this.head.add(cap);
    const back = new THREE.Mesh(G.hairBack, hair);
    back.scale.set(1.02, 0.9, 0.85);
    back.position.set(0, -0.02, -0.1);
    this.head.add(back);
    for (const [x, y, z, s] of [[-0.2, 0.2, 0.3, 1], [0.02, 0.24, 0.33, 1.1], [0.22, 0.19, 0.3, 0.95]]) {
      const b = new THREE.Mesh(G.bang, hair);
      b.position.set(x, y, z);
      b.scale.set(s * 1.25, s * 0.7, s * 0.8);
      this.head.add(b);
    }

    // 얼굴
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(G.eye, dark);
      eye.scale.set(0.85, 1.15, 0.5);
      eye.position.set(side * 0.145, -0.02, 0.375);
      const shine = new THREE.Mesh(G.shine, white);
      shine.position.set(side * 0.145 + 0.02, 0.015, 0.405);
      const blush = new THREE.Mesh(G.blush, new THREE.MeshBasicMaterial({ color: '#ff8a8a', transparent: true, opacity: 0.55 }));
      blush.position.set(side * 0.25, -0.12, 0.315);
      blush.rotation.y = side * 0.62;
      this.head.add(eye, shine, blush);
    }
    const mouth = new THREE.Mesh(G.mouth, dark);
    mouth.position.set(0, -0.15, 0.385);
    mouth.rotation.z = Math.PI;
    this.head.add(mouth);

    const nHead = this.head.children.length;
    this.#hat(look.hat);
    this.hatParts = this.head.children.slice(nHead); // 우비 후드를 쓰면 숨긴다
    this.outfit = null;
    this.outfits = {};

    // 라벨 (이름표 + 말풍선)
    this.labelEl = document.createElement('div');
    this.labelEl.className = 'char-label';
    this.bubbleWrap = document.createElement('div');
    this.labelEl.appendChild(this.bubbleWrap);
    this.emoteEl = document.createElement('div'); // 감정 표현 이모지 (라벨 맨 위에 떠오른다)
    this.emoteEl.className = 'emote-pop';
    this.labelEl.appendChild(this.emoteEl);
    if (kind === 'npc') {
      this.markEl = document.createElement('div');
      this.markEl.className = 'npc-mark';
      this.markEl.textContent = '✨';
      this.markEl.style.display = 'none';
      this.labelEl.appendChild(this.markEl);
    }
    this.nameEl = document.createElement('div');
    this.nameEl.className = `nametag ${kind}`;
    this.nameEl.textContent = name;
    this.labelEl.appendChild(this.nameEl);
    this.label = new CSS2DObject(this.labelEl);
    this.label.position.y = kind === 'npc' ? 2.45 : 2.05;
    this.root.add(this.label);

    this.anim = 'idle';
    this.phase = Math.random() * 10;
    this.time = Math.random() * 10;
    this.action = null;
    this.blinkT = 2 + Math.random() * 3;
    this.lookYaw = null; this.lookPitch = 0; this.lookSide = 0; this.turn = 0; // 보는 방향(월드 기준)과 지금 고개 · 상체를 돌린 정도
    this.eyes = this.head.children.filter((c) => c.geometry === G.eye);
  }

  #hat(type) {
    const h = this.head;
    if (type === 'straw') {
      const straw = toon('#e9c77b');
      const g = new THREE.Group();
      const brim = new THREE.Mesh(G.brim, straw);
      const crown = new THREE.Mesh(G.crown, straw);
      crown.position.y = 0.13;
      const rib = new THREE.Mesh(G.ribbon, toon('#d9463b', { side: THREE.DoubleSide }));
      rib.position.y = 0.06;
      g.add(brim, crown, rib);
      g.position.set(0, 0.33, -0.02);
      g.rotation.x = -0.12;
      g.children.forEach((c) => { c.castShadow = true; });
      h.add(g);
    } else if (type === 'beanie') {
      const col = new THREE.Color(this.look.shirt).offsetHSL(0.5, -0.1, 0);
      const m = toon(col);
      const b = new THREE.Mesh(G.beanie, m);
      b.position.y = 0.06;
      b.rotation.x = -0.18;
      b.castShadow = true;
      const rim = new THREE.Mesh(G.beanieRim, toon(col.clone().offsetHSL(0, 0, -0.08)));
      rim.rotation.x = Math.PI / 2 - 0.18;
      rim.position.set(0, 0.08, 0.01);
      const pom = new THREE.Mesh(G.pom, toon('#fff4e2'));
      pom.position.set(0, 0.52, -0.08);
      h.add(b, rim, pom);
    } else if (type === 'cap') {
      const col = new THREE.Color(this.look.shirt).offsetHSL(0.08, 0, 0.05);
      const m = toon(col);
      const b = new THREE.Mesh(G.beanie, m);
      b.scale.set(0.97, 0.75, 0.97);
      b.position.y = 0.1;
      b.rotation.x = -0.15;
      b.castShadow = true;
      const visor = new THREE.Mesh(G.visor, m);
      visor.position.set(0, 0.13, 0.33);
      visor.scale.set(1, 1, 1.25);
      visor.rotation.x = 0.12;
      h.add(b, visor);
    } else if (type === 'wizard') {
      const m = toon('#5b3fa3');
      const brim = new THREE.Mesh(G.brim, m);
      brim.scale.set(0.95, 1, 0.95);
      brim.position.y = 0.3;
      const cone = new THREE.Mesh(G.wizard, m);
      cone.position.set(0, 0.68, -0.06);
      cone.rotation.x = -0.25;
      const band = new THREE.Mesh(G.ribbon, toon('#ffd35c', { side: THREE.DoubleSide }));
      band.scale.set(0.92, 1, 0.92);
      band.position.y = 0.36;
      [brim, cone].forEach((c) => { c.castShadow = true; });
      h.add(brim, cone, band);
    }
  }

  setName(n) { this.nameEl.textContent = n; }

  say(text) {
    const b = document.createElement('div');
    b.className = 'bubble';
    b.textContent = text;
    this.bubbleWrap.replaceChildren(b);
    clearTimeout(this._bubbleT);
    this._bubbleT = setTimeout(() => {
      b.classList.add('out');
      setTimeout(() => b.remove(), 400);
    }, 5000);
  }

  busy() { return !!this.action; }

  /** 🦘 점프 (v1.23.4): 0.62초 동안 포물선으로 뛰어오른다. 높이는 jumpLift — 부르는 쪽(main)이 발 높이에 더한다 */
  jump() { if (this.jumpT == null && this.anim !== 'sit' && this.anim !== 'guitar') { this.jumpT = 0; return true; } return false; }
  get jumpLift() { if (this.jumpT == null) return 0; const p = this.jumpT / JUMP_T; return 4 * JUMP_H * p * (1 - p); }

  /** 'chop' | 'throw' | 'wave' 같은 단발 동작 */
  play(name, opts = {}) {
    const dur = { chop: 0.62, throw: 0.55, wave: 1.2, light: 0.7, place: 1.0, gather: 0.6, hop: 0.9, laugh: 1.5, love: 1.6, clap: 1.4, wow: 1.0, sad: 2.0, sleepy: 2.2, dance: 45, eat: 1.6, cast: 0.8, bonk: 0.42, shoot: 0.45 }[name] || 0.5; // 🕺 춤: 걷거나 다른 감정을 누르면 멈춘다
    this.action = { name, t: 0, dur, impact: opts.onImpact, done: opts.onDone, hit: false };
    if (name === 'chop') this.axe.visible = true;
    if (name === 'cast') this.wand.visible = true;
    if (name === 'bonk' || name === 'shoot') this.weapon.visible = this.weapon.children.length > 0;
  }

  setAnim(a) { this.anim = a; }

  /** ⚔️ 손에 들 장비 모양 (맨손이면 비운다) */
  setWeapon(id) {
    if (this.weaponId === id) return;
    this.weaponId = id;
    this.weapon.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    this.weapon.clear();
    const m = makeWeapon(id);
    if (m) this.weapon.add(m);
  }

  /** 감정 표현: 머리 위 이모지 + 몸짓 (장작 패기처럼 일하는 중이면 이모지만) */
  emote(id, emoji) {
    const el = this.emoteEl;
    el.textContent = emoji;
    el.classList.remove('on');
    void el.offsetWidth; // 같은 감정을 연달아 눌러도 처음부터 다시
    el.classList.add('on');
    clearTimeout(this._emoteT);
    this._emoteT = setTimeout(() => el.classList.remove('on'), 2700);
    const anim = { wave: 'wave', happy: 'hop', laugh: 'laugh', love: 'love', clap: 'clap', wow: 'wow', sad: 'sad', sleepy: 'sleepy', dance: 'dance' }[id];
    if (anim && (!this.action || EMOTE_ACTS.has(this.action.name))) this.play(anim);
  }

  /** 보는 방향: yaw 는 월드 기준(캐릭터 ry 와 같은 기준), pitch 는 위(+) · 아래(-). null 이면 정면 */
  setLook(yaw, pitch = 0) { this.lookYaw = yaw; this.lookPitch = pitch; }

  /** 보는 방향에 맞춘 고개 각도 (캐릭터 정면 기준). 자연스러운 범위를 넘으면 어깨 너머로 보고, 뒤를 지나면 반대쪽 어깨로 넘어간다 */
  #lookTarget(busy) {
    if (this.lookYaw == null || busy) { this.lookSide = 0; return 0; }
    const rel = wrapAngle(this.lookYaw - this.root.rotation.y);
    if (this.anim === 'walk' || this.anim === 'run') { // 걸을 때는 가는 쪽을 주로 보고, 옆으로만 살짝
      this.lookSide = 0;
      return Math.abs(rel) < 1.7 ? Math.max(-0.6, Math.min(0.6, rel)) : 0;
    }
    if (Math.abs(rel) <= LOOK_MAX) { this.lookSide = 0; return rel; }
    const side = Math.sign(rel);
    if (!this.lookSide || (side !== this.lookSide && Math.abs(rel) < LOOK_SWITCH)) this.lookSide = side;
    return this.lookSide * LOOK_MAX;
  }

  /** 가진 장작 수 → 품의 더미 (날아오는 중인 조각은 도착하면 보인다) */
  /** 🍢 손에 든 음식 (v1.25): id 없으면 빈손. left / total 로 줄어든 모습 */
  setFood(id, left = 0, total = 1) {
    if (this.foodId !== id) {
      if (this.food) { this.arms[1].remove(this.food.group); this.food.group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); }
      this.food = null; this.foodId = id || null;
      if (id) { this.food = makeFood(id); this.food.group.position.set(0, -0.36, 0.07); this.food.group.scale.setScalar(1.5); this.arms[1].add(this.food.group); }
    }
    this.food?.set(Math.max(0, Math.min(1, left / Math.max(1, total))));
  }
  /** 한 입 (먹는 몸짓) */
  eat() { if (!this.action || EMOTE_ACTS.has(this.action.name)) this.play('eat'); }

  setCarry(n) {
    this.carryN = n;
    this.#showCarry();
  }
  /** 쪼갠 장작 조각이 더미에 도착 */
  bumpCarry() {
    this.carryPending = Math.max(0, this.carryPending - 1);
    this.carryBounce = 1;
    this.#showCarry();
  }
  #showCarry() {
    const n = Math.max(0, Math.min(8, this.carryN - this.carryPending));
    this.carryPieces.forEach((p, k) => { p.visible = k < n; });
    this.carry.visible = n > 0;
  }
  /** 장작 더미 맨 위 (월드 좌표) */
  carryWorldPos(out = new THREE.Vector3()) {
    const n = Math.max(0, Math.min(8, this.carryN - this.carryPending));
    this.carry.updateWorldMatrix(true, false);
    return this.carry.localToWorld(out.set(0, Math.floor(n / 2) * 0.11 + 0.08, 0));
  }
  /** 장작을 패거나 앉을 때는 더미를 옆 바닥에 내려 두고, 걷기 시작하면 다시 안는다 */
  #stash(on) {
    if (this.stashed === on || !this.root.parent) return;
    this.stashed = on;
    if (on) {
      const p = this.root.localToWorld(new THREE.Vector3(0.62, 0, -0.25));
      this.root.parent.add(this.carry);
      this.carry.position.set(p.x, p.y + 0.07, p.z); // (무대 위 · 언덕 위에서도 발밑에)
      this.carry.rotation.set(0, this.root.rotation.y + 0.4, 0);
    } else {
      this.body.add(this.carry);
      this.carry.position.copy(this.carryHome).add(new THREE.Vector3(0, -0.25, 0.1));
      this.carry.rotation.set(0, 0, 0);
    }
  }

  handWorldPos(out = new THREE.Vector3()) {
    return this.handR.getWorldPosition(out);
  }

  update(dt) {
    this.time += dt;
    const [legL, legR] = this.legs;
    const [armL, armR] = this.arms;
    let bodyY = 0;
    let lean = 0;
    let headTilt = 0;
    let nod = 0; // 고개 끄덕임 (+ 아래 · - 위). 감정 표현에서 쓴다
    let twist = 0; // 🕺 허리 비틀기 (춤)
    if (this.action?.name === 'dance' && (this.anim === 'walk' || this.anim === 'run')) this.action = null; // 걸으면 춤을 멈춘다

    // 기본 포즈
    let aL = 0, aR = 0, lL = 0, lR = 0, zL = -0.18, zR = 0.18;

    if (this.anim === 'walk' || this.anim === 'run') {
      const speed = this.anim === 'run' ? 15 : 10;
      this.phase += dt * speed;
      const amp = this.anim === 'run' ? 0.95 : 0.7;
      const s = Math.sin(this.phase);
      lL = s * amp; lR = -s * amp;
      aL = -s * amp * 0.8; aR = s * amp * 0.8;
      bodyY = Math.abs(Math.cos(this.phase)) * 0.05;
      lean = this.anim === 'run' ? 0.12 : 0.05;
    } else if (this.anim === 'guitar') {
      // 앉아서 기타 치기: 왼손은 넥, 오른손은 줄을 튕긴다
      lL = lR = -1.45;
      const beat = this.time * 9.5;
      aL = -1.2; zL = -0.55;
      aR = -0.82 + Math.sin(beat) * 0.16; zR = -0.38 + Math.cos(beat) * 0.05;
      bodyY = 0.06 + Math.abs(Math.sin(this.time * 4.75)) * 0.012;
      lean = 0.1 + Math.sin(this.time * 2.37) * 0.025;
      headTilt = Math.sin(this.time * 2.37) * 0.12;
    } else if (this.anim === 'sit') {
      lL = lR = -1.45;
      aL = aR = -0.55;
      zL = -0.05; zR = 0.05;
      bodyY = 0.06 + Math.sin(this.time * 1.2) * 0.005;
      lean = 0.04 + Math.sin(this.time * 0.6) * 0.02;
      headTilt = Math.sin(this.time * 0.5) * 0.06;
      if (this.rowK != null) { // 🛶 작은 배에서 노 젓기 (rowboat.js 와 같은 박자): 손잡이를 가슴 앞에서 앞으로 밀었다가 → 들어 올려 끌어온다
        const k = this.rowK, c = Math.cos(this.rowPh || 0), lift = Math.max(0, Math.sin(this.rowPh || 0));
        const a = -1.05 - (c * 0.5 + 0.5) * 0.5 - lift * 0.12;
        aL = aR = -0.55 + (a + 0.55) * k;
        zL = -0.05 + 0.1 * k; zR = 0.05 - 0.1 * k; // 손이 노 손잡이 쪽으로 살짝 모인다
        lean = 0.04 + (0.06 + c * 0.13) * k;
        bodyY = 0.06 + lift * 0.012 * k;
      }
    } else {
      const br = Math.sin(this.time * 2.2);
      bodyY = br * 0.008;
      aL = br * 0.03; aR = -br * 0.03;
      headTilt = Math.sin(this.time * 0.7) * 0.04;
    }

    // 🎒 장작을 메고 있으면 등 짐 무게만큼 몸을 살짝 앞으로 (팔은 자유롭게 흔든다, v1.26)
    if (this.carry.visible && !this.stashed && (this.anim === 'idle' || this.anim === 'walk' || this.anim === 'run')) lean = Math.max(lean, 0.02) + 0.03;

    // 주민(NPC)마다 다른 몸짓: 낚시 · 그림 · 사진 찍기 등 (src/residents.js). 기본 자세 위에 필요한 값만 덮어쓴다
    if (this.poseFn) {
      const P = this.poseFn(this.time, this.anim);
      if (P) {
        if (P.aL != null) aL = P.aL; if (P.aR != null) aR = P.aR;
        if (P.lL != null) lL = P.lL; if (P.lR != null) lR = P.lR;
        if (P.zL != null) zL = P.zL; if (P.zR != null) zR = P.zR;
        if (P.bodyY != null) bodyY = P.bodyY; if (P.lean != null) lean = P.lean;
        if (P.headTilt != null) headTilt = P.headTilt; if (P.nod != null) nod = P.nod;
      }
    }

    if (this.food && (this.anim === 'idle' || this.anim === 'walk' || this.anim === 'run' || this.anim === 'sit')) { aR = -0.75; zR = 0.05; } // 🍢 음식을 앞으로 들고
    // 단발 동작
    const A = this.action;
    if (A) {
      A.t += dt;
      const p = Math.min(1, A.t / A.dur);
      if (A.name === 'chop') {
        let r;
        if (p < 0.5) r = lerp(0, -2.9, easeOut(p / 0.5));
        else if (p < 0.7) r = lerp(-2.9, -1.3, easeIn((p - 0.5) / 0.2));
        else r = lerp(-1.3, -0.9, (p - 0.7) / 0.3);
        aL = aR = r;
        zL = -0.32; zR = 0.32;
        lean = p > 0.5 && p < 0.85 ? 0.18 : 0.02;
        if (!A.hit && p >= 0.7) { A.hit = true; A.impact?.(); }
      } else if (A.name === 'throw' || A.name === 'light') {
        const r = p < 0.4 ? lerp(0, 0.9, easeOut(p / 0.4)) : lerp(0.9, -2.0, easeOut((p - 0.4) / 0.6));
        aR = r;
        if (this.anim === 'sit') lean = 0.1;
        if (!A.hit && p >= 0.55) { A.hit = true; A.impact?.(); }
      } else if (A.name === 'bonk') { // ⚔️ 근거리: 머리 위로 들었다가 콩! 내려치기
        const r = p < 0.4 ? lerp(-0.3, -2.9, easeOut(p / 0.4)) : p < 0.62 ? lerp(-2.9, -0.9, easeIn((p - 0.4) / 0.22)) : lerp(-0.9, -0.5, (p - 0.62) / 0.38);
        aR = r; zR = 0.1; lean = p > 0.45 && p < 0.8 ? 0.15 : 0.03;
        if (!A.hit && p >= 0.6) { A.hit = true; A.impact?.(); }
      } else if (A.name === 'shoot') { // ⚔️ 원거리: 팔을 앞으로 쭉 뻗어 겨누고 탕! (살짝 반동)
        const up = p < 0.18 ? easeOut(p / 0.18) : p > 0.82 ? 1 - (p - 0.82) / 0.18 : 1;
        const kick = p > 0.3 && p < 0.5 ? Math.sin(((p - 0.3) / 0.2) * Math.PI) * 0.25 : 0;
        aR = lerp(0, -1.5, up) - kick; zR = 0.05; aL = lerp(0, -0.9, up); zL = -0.25 * up;
        if (!A.hit && p >= 0.3) { A.hit = true; A.impact?.(); }
      } else if (A.name === 'cast') { // 🪄 지팡이: 머리 위로 들었다가 앞으로 휙! (손끝이 날아갈 쪽을 가리킨다)
        const r = p < 0.35 ? lerp(0, -2.7, easeOut(p / 0.35)) : p < 0.55 ? lerp(-2.7, -1.45, easeIn((p - 0.35) / 0.2)) : -1.45;
        aR = r; zR = 0.12;
        aL = p < 0.55 ? lerp(0, 0.35, p / 0.55) : 0.35;
        lean = p > 0.4 && p < 0.8 ? 0.12 : 0.03;
        this.wandStar.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.8);
        if (!A.hit && p >= 0.5) { A.hit = true; A.impact?.(); }
      } else if (A.name === 'eat') { // 🍢 한 입: 음식을 입으로 가져가 냠냠 두 번 → 내린다
        const up = p < 0.25 ? easeOut(p / 0.25) : p < 0.75 ? 1 : 1 - easeIn((p - 0.75) / 0.25);
        aR = lerp(-0.75, -1.25, up); zR = lerp(0.05, -0.4, up); // 손은 가슴 앞, 기울인 음식 끝이 입 앞에 오게
        nod = 0.12 * up + Math.max(0, Math.sin(A.t * 16)) * 0.08 * (p > 0.25 && p < 0.75 ? 1 : 0); // 고개를 숙여 한 입 냠냠
        this.eatUp = up;
        headTilt = Math.sin(A.t * 8) * 0.05 * up;
      } else if (A.name === 'wave') {
        if (this.waveLeft) { aL = -2.7; zL = -(0.4 + Math.sin(p * Math.PI * 6) * 0.35); } // 오른손에 뭘 든 주민(김 반장 손전등)은 왼손으로
        else { aR = -2.7; zR = 0.4 + Math.sin(p * Math.PI * 6) * 0.35; }
      } else if (A.name === 'place') {
        // 허리 숙여 통나무 들기 → 가슴 높이로 → 앞으로 내밀어 그루터기에 올리기
        const L = this.handLog;
        L.visible = p < 0.82;
        if (p < 0.35) {
          const e = easeOut(p / 0.35);
          lean = 0.55 * e; bodyY = -0.06 * e; aL = aR = -0.55; lL = lR = -0.5 * e;
          L.position.set(0, 0.22, 0.4);
        } else if (p < 0.7) {
          const e = easeOut((p - 0.35) / 0.35);
          lean = lerp(0.55, 0.08, e); bodyY = lerp(-0.06, 0, e); aL = aR = lerp(-0.55, -1.15, e); lL = lR = lerp(-0.5, 0, e);
          L.position.set(0, lerp(0.22, 0.62, e), 0.4);
        } else {
          const e = easeOut((p - 0.7) / 0.3);
          lean = 0.08 + 0.12 * e; aL = aR = lerp(-1.15, -1.45, e);
          L.position.set(0, lerp(0.62, 0.55, e), lerp(0.4, 0.78, e));
        }
        zL = 0.32; zR = -0.32;
        if (!A.hit && p >= 0.8) { A.hit = true; A.impact?.(); }
      } else if (EMOTE_ACTS.has(A.name) && A.name !== 'wave') {
        const seat = this.anim === 'sit' || this.anim === 'guitar'; // 앉아 있으면 뛰지 않고 상체로만
        const T = A.t;
        if (A.name === 'dance') { // 🕺 춤추기: 2.1초마다 동작이 바뀐다 (스텝 · 두 손 들고 흔들기 · 디스코 · 트위스트)
          const move = Math.floor(T / 2.1) % 4, b = T * Math.PI * 2 * 2; // 1초에 두 박자
          const bounce = Math.abs(Math.sin(b / 2));
          if (move === 0) {
            bodyY += bounce * (seat ? 0.03 : 0.1); if (!seat) { lL = Math.sin(b / 2) * 0.45; lR = -lL; }
            aL = aR = -1.0 + Math.sin(b) * 0.45; zL = -0.45; zR = 0.45; headTilt = Math.sin(b / 2) * 0.15;
          } else if (move === 1) {
            const sw = Math.sin(b / 4);
            zL = -2.5 + sw * 0.35; zR = 2.5 + sw * 0.35; aL = aR = -0.3; headTilt = sw * 0.2; twist = sw * 0.35;
            bodyY += bounce * (seat ? 0.02 : 0.05);
          } else if (move === 2) {
            const up = Math.sin(b / 2) > 0;
            aR = -0.5; zR = up ? 2.5 : -0.2; aL = 0.25; zL = -0.75; nod = up ? -0.15 : 0.1; headTilt = up ? -0.12 : 0.12;
            bodyY += bounce * (seat ? 0.02 : 0.07); twist = up ? 0.2 : -0.2;
          } else {
            twist = Math.sin(b / 2) * 0.6; aL = aR = -1.35; zL = 0.35; zR = -0.35;
            if (!seat) { lL = lR = -0.25; bodyY -= 0.05 - bounce * 0.05; }
          }
        } else if (A.name === 'hop') { // 좋아요: 깡충깡충 두 번, 팔을 살짝 벌리고
          bodyY += Math.abs(Math.sin(p * Math.PI * 2)) * (seat ? 0.05 : 0.18);
          zL = -0.55; zR = 0.55; aL = aR = -0.35;
        } else if (A.name === 'laugh') { // 웃겨요: 배를 잡고 뒤로 젖히며 들썩
          aL = aR = -0.55; zL = 0.45; zR = -0.45;
          lean = -0.14 + Math.sin(T * 26) * 0.035;
          bodyY += Math.abs(Math.sin(T * 26)) * 0.025;
          headTilt = Math.sin(T * 9) * 0.1;
          nod = -0.25;
        } else if (A.name === 'love') { // 사랑해요: 두 손을 가슴에 모으고 좌우로 살랑
          aL = aR = -1.25; zL = 0.95; zR = -0.95;
          headTilt = Math.sin(p * Math.PI * 2) * 0.18;
          bodyY += Math.sin(p * Math.PI) * 0.03;
        } else if (A.name === 'clap') { // 박수: 앞으로 모은 손을 짝짝
          const c = 0.5 + 0.5 * Math.sin(T * 24);
          aL = aR = -1.3; zL = 0.12 + 0.42 * c; zR = -zL;
          bodyY += c * 0.012;
        } else if (A.name === 'wow') { // 놀라워요: 깜짝 뛰며 두 팔을 번쩍
          const up = Math.sin(Math.min(1, p / 0.55) * Math.PI);
          bodyY += up * (seat ? 0.05 : 0.26);
          const arms = p < 0.75 ? easeOut(Math.min(1, p / 0.2)) : 1 - (p - 0.75) / 0.25;
          aL = aR = -2.5 * arms; zL = -0.35 * arms - 0.18; zR = -zL;
          lean = -0.08 * arms; nod = -0.2 * arms;
        } else if (A.name === 'sad') { // 슬퍼요: 어깨가 축 처지고 고개를 숙인다
          const d = Math.sin(Math.min(1, p / 0.25) * Math.PI / 2) * (p > 0.85 ? (1 - p) / 0.15 : 1);
          aL = aR = 0.12 * d; zL = -0.04; zR = 0.04;
          lean = 0.16 * d; bodyY -= 0.03 * d; nod = 0.45 * d;
        } else if (A.name === 'sleepy') { // 졸려요: 꾸벅… 하다가 번쩍
          const q = p < 0.45 ? easeIn(p / 0.45) : p < 0.55 ? 1 : p < 0.8 ? 1 - easeOut((p - 0.55) / 0.25) * 0.4 : 0.6 * (1 - (p - 0.8) / 0.2);
          nod = 0.5 * q; headTilt = 0.22 * q; lean = 0.06 * q;
        }
      } else if (A.name === 'gather') {
        // 허리 숙여 쪼갠 장작 줍기
        const e = Math.sin(p * Math.PI);
        lean = 0.6 * e; bodyY = -0.07 * e; lL = lR = -0.55 * e;
        aL = aR = -0.4 - 0.5 * e; zL = 0.25; zR = -0.25;
        if (!A.hit && p >= 0.85) { A.hit = true; A.impact?.(); }
      }
      if (p >= 1) {
        this.action = null;
        this.axe.visible = false;
        this.wand.visible = false;
        this.weapon.visible = false;
        this.handLog.visible = false;
        A.done?.();
      }
    }

    this.guitar.visible = this.anim === 'guitar' && !A;
    // 장작 더미: 패거나 앉아 있으면 바닥에 내려 두고, 걸으면 다시 안는다 (천천히 품으로)
    const busyHere = (A && (A.name === 'chop' || A.name === 'place' || A.name === 'gather' || A.name === 'dance')) || this.anim === 'sit' || this.anim === 'guitar'; // 🕺 춤출 땐 장작을 내려놓는다
    if (busyHere) this.#stash(true);
    else if (this.stashed && (this.anim === 'walk' || this.anim === 'run')) this.#stash(false);
    if (!this.stashed) {
      const back = true; // 🎒 늘 등에 (v1.26)
      this.carry.position.lerp(back ? this.carryBack : this.carryHome, Math.min(1, dt * 10));
      this.carry.rotation.x = lerp(this.carry.rotation.x, back ? 0.18 : 0, Math.min(1, dt * 10));
      const sv = back && this.carry.visible; for (const m of this.straps) m.visible = sv;
    } else for (const m of this.straps) m.visible = false;
    this.carryBounce = Math.max(0, this.carryBounce - dt * 5);
    const cb = this.carryBounce;
    this.carry.scale.set(1 + cb * 0.12, 1 - cb * 0.12, 1 + cb * 0.12);
    if (this.jumpT != null) { // 🦘 점프: 무릎을 살짝 접고 팔을 벌려 들었다가 내려앉는다
      this.jumpT += dt;
      const p = Math.min(1, this.jumpT / JUMP_T), up = Math.sin(p * Math.PI);
      lL = -0.55 * up; lR = -0.35 * up;
      if (!A) { zL = -0.35 - 0.5 * up; zR = 0.35 + 0.5 * up; aL = aR = -0.25 * up; }
      if (this.jumpT >= JUMP_T) this.jumpT = null;
    }
    const k = Math.min(1, dt * 14);
    legL.rotation.x = lerp(legL.rotation.x, lL, k);
    legR.rotation.x = lerp(legR.rotation.x, lR, k);
    const ka = A ? Math.min(1, dt * 30) : k;
    armL.rotation.x = lerp(armL.rotation.x, aL, ka);
    armR.rotation.x = lerp(armR.rotation.x, aR, ka);
    armL.rotation.z = lerp(armL.rotation.z, zL, ka);
    armR.rotation.z = lerp(armR.rotation.z, zR, ka);
    if (this.food) { // 팔을 들어도 음식은 똑바로 · 먹을 땐 얼굴 앞으로 조금 내민다 (얼굴 속으로 파고들지 않게)
      const up = A?.name === 'eat' ? (this.eatUp || 0) : 0;
      this.food.group.rotation.x = -armR.rotation.x + 1.0 * up; this.food.group.rotation.z = -armR.rotation.z; // 먹을 땐 끝이 입 쪽(앞)으로 기울어 얼굴 앞에서 보인다
      this.food.group.position.z = 0.07 + 0.12 * up;
    }
    this.body.position.y = lerp(this.body.position.y, bodyY, k);
    this.body.rotation.x = lerp(this.body.rotation.x, lean, k);
    this.head.rotation.z = lerp(this.head.rotation.z, headTilt, k * 0.5);
    // 고개 · 상체를 보는 방향으로 (일하는 동작 중에는 하던 일을 본다)
    const busyLook = !!A && WORK_ACTS.has(A.name);
    const want = this.#lookTarget(busyLook);
    // v1.21.1: 고개를 더 재빠르게 (6 → 13). 크게 돌릴수록 처음에 휙 돌고 끝에서 부드럽게 멈춘다
    this.turn = lerp(this.turn, want, Math.min(1, dt * LOOK_SPEED));
    this.twistNow = lerp(this.twistNow || 0, twist, k);
    this.body.rotation.y = this.turn * 0.25 + this.twistNow;
    this.head.rotation.y = this.turn * 0.75;
    const pitch = busyLook || this.lookYaw == null ? 0 : Math.max(-0.3, Math.min(0.5, this.lookPitch));
    this.head.rotation.x = lerp(this.head.rotation.x, -pitch * 0.8 + nod, Math.min(1, dt * (nod ? 12 : LOOK_SPEED)));

    // 눈 깜빡임
    this.blinkT -= dt;
    const blink = this.blinkT < 0.12;
    for (const e of this.eyes) e.scale.y = blink ? 0.15 : 1.15;
    if (this.blinkT < 0) this.blinkT = 2 + Math.random() * 4;
  }

  /** 테마 옷 입기: 'raincoat'(우비) | 'puffer'(패딩) | null(평상복). 처음 입을 때 만들어 두고 켜고 끈다 */
  setOutfit(kind) {
    kind = kind || null;
    if (this.outfit === kind) return;
    for (const [k, parts] of Object.entries(this.outfits)) for (const p of parts) p.visible = k === kind;
    if (kind && !this.outfits[kind]) this.outfits[kind] = kind === 'raincoat' ? this.#raincoat() : kind === 'santa' ? [...this.#puffer(), ...this.#santaHat()] : this.#puffer();
    for (const p of this.hatParts) p.visible = kind !== 'raincoat' && kind !== 'santa'; // 후드 · 산타 모자를 쓰면 원래 모자는 벗는다
    this.outfit = kind;
  }

  /** 옷 색: 셔츠 색을 바탕으로 (흰 · 검정처럼 색이 없는 셔츠면 노란 우비 · 남색 패딩) */
  #outfitColor(kind) {
    const c = new THREE.Color(this.look.shirt);
    const hsl = {}; c.getHSL(hsl);
    if (hsl.s < 0.18) return new THREE.Color(kind === 'raincoat' ? '#f2c230' : '#3b4a78');
    return kind === 'raincoat' ? new THREE.Color().setHSL(hsl.h, 0.72, 0.6) : new THREE.Color().setHSL(hsl.h, 0.5, 0.45);
  }

  #raincoat() {
    const col = this.#outfitColor('raincoat');
    const m = toon(col, { emissive: col.clone().multiplyScalar(0.12), emissiveIntensity: 1 });
    const dark = toon(col.clone().offsetHSL(0, -0.1, -0.22));
    const parts = [];
    const coat = new THREE.Mesh(G.coat, m); coat.position.y = 0.6; coat.castShadow = true;
    this.body.add(coat); parts.push(coat);
    { const b = new THREE.Mesh(G.coatBtns, dark); this.body.add(b); parts.push(b); } // 단추 3개 (한 도형)
    const hood = new THREE.Mesh(G.hood, toon(col, { side: THREE.DoubleSide }));
    hood.position.set(0, 0.04, -0.03); hood.rotation.x = -0.25; hood.castShadow = true;
    const rim = new THREE.Mesh(G.hoodRim, m);
    rim.position.set(0, 0.04, 0.1); rim.rotation.set(-0.25, 0, -0.025 * Math.PI);
    this.head.add(hood, rim); parts.push(hood, rim);
    for (const pivot of this.arms) { const s = new THREE.Mesh(G.sleeve, m); s.position.y = -0.13; pivot.add(s); parts.push(s); } // 소매 그림자는 팔이 대신한다
    for (const pivot of this.legs) { const b = new THREE.Mesh(G.boot, dark); b.position.y = -0.24; pivot.add(b); parts.push(b); }
    return parts;
  }

  /** 산타 모자: 빨간 고깔이 뒤로 살짝 접히고, 하얀 털 테두리와 방울 */
  #santaHat() {
    const red = toon('#d8283b'), white = toon('#f7f3ec');
    const g = new THREE.Group();
    g.position.set(0, 0.3, -0.03); g.rotation.x = -0.18;
    const cone = new THREE.Mesh(G.santaCone, red); cone.position.set(0, 0.3, -0.05); cone.rotation.x = -0.45; cone.castShadow = true;
    const brim = new THREE.Mesh(G.santaBrim, white); brim.rotation.x = Math.PI / 2;
    const pom = new THREE.Mesh(G.santaPom, white); pom.position.set(0, 0.5, -0.32);
    g.add(cone, brim, pom);
    this.head.add(g);
    return [g];
  }

  #puffer() {
    const col = this.#outfitColor('puffer');
    const m = toon(col), shade = toon(col.clone().offsetHSL(0, 0, -0.07));
    const parts = [];
    const core = new THREE.Mesh(G.puffCore, shade); core.position.y = 0.6; core.castShadow = true;
    this.body.add(core); parts.push(core);
    // 볼록한 패딩 줄 3개 + 목깃 (같은 천, 한 도형)
    G.puffBandsCollar ||= mergeGeometries([G.puffBands, G.puffCollar.clone().rotateX(Math.PI / 2).translate(0, 0.86, 0)].map((g) => (g.index ? g.toNonIndexed() : g)));
    { const bands = new THREE.Mesh(G.puffBandsCollar, m); bands.castShadow = true; this.body.add(bands); parts.push(bands); }
    const scarfCol = new THREE.Color(col).offsetHSL(0.5, 0.15, 0.12);
    const sm = toon(scarfCol);
    // 목도리 + 늘어진 끝 (한 도형)
    G.scarfAll ||= mergeGeometries([G.scarf.clone().rotateX(Math.PI / 2).translate(0, 0.93, 0), G.scarfTail.clone().rotateZ(0.15).translate(0.1, 0.8, 0.27)].map((g) => (g.index ? g.toNonIndexed() : g)));
    const scarf = new THREE.Mesh(G.scarfAll, sm);
    this.body.add(scarf); parts.push(scarf);
    for (const pivot of this.arms) { const s = new THREE.Mesh(G.puffSleeve, m); s.position.y = -0.13; pivot.add(s); parts.push(s); } // 소매 그림자는 팔이 대신한다
    return parts;
  }

  dispose() {
    this.carry.removeFromParent();
    this.root.removeFromParent();
    this.labelEl.remove();
  }
}

// ---------------------------------------------------------------- ⚔️ 장비 모양 (v1.29): 손 아래(-y)가 앞쪽, +z 가 위 (팔을 앞으로 뻗었을 때)
function makeWeapon(id) {
  const g = new THREE.Group();
  const cyl = (r1, r2, h, c, seg = 8) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), toon(c));
  const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toon(c));
  if (id === 'mallet') { // 🔨 뿅망치: 노란 손잡이 + 빨간 머리, 양 끝 노란 테
    const h = cyl(0.025, 0.03, 0.42, '#ffd35a', 6); h.position.y = -0.18; g.add(h);
    const head = cyl(0.09, 0.09, 0.26, '#e8483f', 12); head.rotation.x = Math.PI / 2; head.position.y = -0.42; g.add(head);
    for (const z of [-0.13, 0.13]) { const cap = cyl(0.095, 0.095, 0.03, '#ffd35a', 12); cap.rotation.x = Math.PI / 2; cap.position.set(0, -0.42, z); g.add(cap); }
  } else if (id === 'skewer') { // 🍡 마시멜로 꼬챙이: 긴 막대 끝에 마시멜로 둘
    const st = cyl(0.014, 0.018, 0.85, '#a5733f', 5); st.position.y = -0.38; g.add(st);
    for (const [y, c] of [[-0.62, '#fff6ea'], [-0.74, '#f6d3a8']]) { const mm = cyl(0.05, 0.05, 0.09, c, 10); mm.position.y = y; g.add(mm); }
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 5), toon('#d9c7a0')); tip.position.y = -0.83; tip.rotation.x = Math.PI; g.add(tip);
  } else if (id === 'water') { // 🔫 물총: 파란 몸통 · 노란 총구 · 위에 주황 물통
    const body = box(0.08, 0.26, 0.11, '#3f9be8'); body.position.y = -0.1; g.add(body);
    const muzzle = cyl(0.022, 0.026, 0.12, '#ffd35a', 8); muzzle.position.y = -0.28; g.add(muzzle);
    const tank = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), toon('#ff9a3c')); tank.position.set(0, -0.08, 0.1); g.add(tank);
    const grip = box(0.06, 0.06, 0.13, '#2f6fb0'); grip.position.set(0, 0.03, -0.05); g.add(grip);
  } else if (id === 'sling') { // 🎯 솔방울 새총: Y자 나무 + 고무줄 + 솔방울
    const h = cyl(0.022, 0.026, 0.16, '#8a5a34', 6); h.position.y = -0.05; g.add(h);
    for (const sx of [-1, 1]) { const pr = cyl(0.018, 0.02, 0.16, '#8a5a34', 6); pr.position.set(sx * 0.05, -0.18, 0); pr.rotation.z = sx * 0.4; g.add(pr); }
    const band = box(0.15, 0.012, 0.012, '#e8483f'); band.position.y = -0.25; g.add(band);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 7), toon('#7a4a2c')); cone.position.set(0, -0.2, 0.03); g.add(cone);
  } else return null;
  return g;
}
