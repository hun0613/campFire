import * as THREE from 'three';

const R = (a, b) => a + Math.random() * (b - a);
const WHITE = new THREE.Color('#ffffff');
const LANTERN = {}; // 풍등 모양 (한 번만 만든다)

export class Effects {
  constructor(glowParticles, softParticles, scene = null) {
    this.g = glowParticles;
    this.s = softParticles;
    this.scene = scene;
    this.emitters = [];
    this.lanterns = []; // ✦ 위로의 풍등: 종이 풍등 모형 (입자가 아니라 작은 등을 띄운다)
  }

  /** 종이 풍등 하나: 위가 둥근 원통형 한지 등(아래가 뚫려 있고, 아래쪽 불꽃 때문에 아래가 더 밝게 빛남) + 철사 테 + 불꽃 */
  #lantern(c) {
    if (!this.scene) return;
    if (!LANTERN.geo) {
      // 옆모습: 아래 테(조금 좁음) → 위로 살짝 넓어지다 → 둥근 어깨 → 평평한 머리
      const prof = [[0.15, -0.26], [0.165, -0.12], [0.18, 0.04], [0.19, 0.15], [0.182, 0.21], [0.16, 0.245], [0.1, 0.262], [0, 0.266]]
        .map(([r, y]) => new THREE.Vector2(r, y));
      const geo = new THREE.LatheGeometry(prof, 14);
      const col = [], pos = geo.attributes.position;
      const lo = new THREE.Color('#ffe0a0').multiplyScalar(1.3), mid = new THREE.Color('#ffc477').multiplyScalar(1.05), hi = new THREE.Color('#b8622c').multiplyScalar(0.8);
      const t = new THREE.Color();
      for (let i = 0; i < pos.count; i++) { // 아래(불꽃 쪽)는 거의 흰 금빛, 위로 갈수록 주황 → 어둑하게
        const k = (pos.getY(i) + 0.26) / 0.526;
        if (k < 0.45) t.copy(lo).lerp(mid, k / 0.45); else t.copy(mid).lerp(hi, (k - 0.45) / 0.55);
        col.push(t.r, t.g, t.b);
      }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      LANTERN.geo = geo;
      LANTERN.rim = new THREE.TorusGeometry(0.15, 0.008, 4, 14);
      LANTERN.flame = new THREE.SphereGeometry(0.045, 8, 6);
      LANTERN.core = new THREE.SphereGeometry(0.11, 8, 6);
      LANTERN.rimMat = new THREE.MeshBasicMaterial({ color: '#3a2418' });
    }
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color().setHSL(R(0.08, 0.12), 0.6, R(0.85, 0.95)), transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4c0').multiplyScalar(3.2), transparent: true, opacity: 1, depthWrite: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb24a').multiplyScalar(1.4), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending });
    const g = new THREE.Group();
    const body = new THREE.Mesh(LANTERN.geo, mat);
    const rim = new THREE.Mesh(LANTERN.rim, LANTERN.rimMat); rim.rotation.x = Math.PI / 2; rim.position.y = -0.26;
    const flame = new THREE.Mesh(LANTERN.flame, flameMat); flame.scale.set(1, 1.5, 1); flame.position.y = -0.2;
    const core = new THREE.Mesh(LANTERN.core, coreMat); core.position.y = -0.14; // 등 안쪽을 채우는 은은한 불빛
    g.add(body, rim, flame, core);
    const a = Math.random() * 6.28, r = R(0.2, 1.3), s = R(0.95, 1.45);
    g.scale.setScalar(s);
    g.position.set(c.x + Math.cos(a) * r, c.y + 1.0, c.z + Math.sin(a) * r);
    this.scene.add(g);
    this.lanterns.push({ g, mats: [mat, flameMat, coreMat], t: 0, life: R(13, 16), vy: R(0.38, 0.58), dx: R(-0.18, 0.18), dz: R(-0.18, 0.18), ph: Math.random() * 6.28, sw: R(0.12, 0.25) });
  }

  /** 가루를 뿌렸을 때의 연출. center: 화로 바닥 위치 */
  play(type, center, colorHex) {
    const color = new THREE.Color(colorHex);
    const hi = color.clone().multiplyScalar(1.8);
    const pale = color.clone().lerp(WHITE, 0.25).multiplyScalar(1.3);
    const c = center;
    // 공통: 펑! (✦ 페스티벌 쇼의 무대 · 하늘 · 객석 연출은 따로 시작한다)
    const quiet = type === 'festfire' || type === 'festsky' || type === 'festrain' || type === 'flare';
    for (let i = 0; i < (quiet ? 0 : 70); i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = R(1, 3.2);
      this.g.spawn({ x: c.x, y: c.y + 0.6, z: c.z, vx: Math.cos(a) * sp, vy: R(1.5, 4), vz: Math.sin(a) * sp, color: i % 3 ? hi : pale, size: R(0.15, 0.3), life: R(0.6, 1.2), drag: 2.2, grav: -0.5 });
    }
    const durations = { sparkle: 8, spiral: 10, pillar: 7, rings: 10, fireflies: 12, stars: 8, hearts: 10, rainbow: 12,
      aurora: 14, fireworks: 13, petals: 13, galaxy: 14, butterflies: 14, lanterns: 15, cheers: 12, festival: 16, stagepyro: 6, stageopen: 13, festfire: 10, flare: 1.8, festsky: 13, festrain: 11 }; // festfire · flare · festsky · festrain: ✦ 페스티벌 쇼 (v1.25) // 아래 줄은 ✦ 특별한 가루
    const e = { type, c: c.clone(), color, hi, pale, t: 0, dur: durations[type] || 8, acc: 0, n: 0 };
    this.emitters.push(e);
    if (type === 'sparkle') {
      for (let i = 0; i < 160; i++) {
        const a = Math.random() * Math.PI * 2;
        const up = R(0.3, 1);
        const sp = R(2.5, 6);
        this.g.spawn({ x: c.x, y: c.y + 0.8, z: c.z, vx: Math.cos(a) * sp * (1 - up * 0.5), vy: up * sp * 1.2, vz: Math.sin(a) * sp * (1 - up * 0.5), color: Math.random() > 0.4 ? hi : pale, size: R(0.08, 0.16), life: R(1.4, 2.6), grav: 4, drag: 0.6 });
      }
    } else if (type === 'fireflies') {
      for (let i = 0; i < 60; i++) this.#firefly(e);
    } else if (type === 'butterflies') {
      for (let i = 0; i < 14; i++) this.#butterfly(e);
    } else if (type === 'galaxy') {
      // 은하수: 화로 위에 두 팔을 가진 별 원반이 천천히 돈다
      for (let i = 0; i < 420; i++) {
        const arm = i % 2, d = Math.pow(Math.random(), 0.7) * 3.4 + 0.2;
        const ang = arm * Math.PI + d * 1.25 + R(-0.35, 0.35);
        const tc = new THREE.Color().setHSL(R(0.62, 0.78), 0.8, R(0.6, 0.85)).multiplyScalar(d < 0.9 ? 1.8 : 1.5);
        this.g.spawn({ x: c.x, y: 3.0 + R(-0.12, 0.12), z: c.z, vy: 0, color: Math.random() > 0.88 ? WHITE.clone().multiplyScalar(1.6) : tc,
          size: R(0.06, 0.16) * (d < 0.9 ? 1.6 : 1), life: R(11, 13.5), shape: Math.random() > 0.9 ? 1 : 0,
          orbit: { cx: c.x, cz: c.z, ang, angVel: 0.55 / (0.6 + d * 0.35), rad: d, radVel: 0 } });
      }
    }
  }

  // 나비 한 마리: 하트 두 개를 옆으로 눕혀 날개처럼 붙이고, 같은 궤도로 함께 날게 한다
  #butterfly(e) {
    const tones = ['#ffd447', '#ff8f3a', '#ff6fb8', '#b26bff', '#55c8ff'];
    const col = new THREE.Color(tones[Math.floor(Math.random() * tones.length)]).multiplyScalar(1.3);
    const orbit = { cx: e.c.x, cz: e.c.z, ang: Math.random() * 6.28, angVel: R(0.35, 0.8) * (Math.random() > 0.5 ? 1 : -1), rad: R(1.0, 3.2), radVel: R(-0.03, 0.05) };
    const y = R(0.8, 2.8), vy = R(0.02, 0.12), life = R(8, 12);
    for (const side of [-1, 1]) {
      this.g.spawn({ x: e.c.x, y, z: e.c.z, vy, color: col, size: R(0.24, 0.3), life, shape: 2, rot: side * 1.35, spin: 0,
        orbit: { ...orbit, rad: orbit.rad + side * 0.07 }, bob: 0.6 });
    }
  }

  #firefly(e) {
    this.g.spawn({
      x: e.c.x, y: R(0.5, 2.6), z: e.c.z, vy: 0,
      color: Math.random() > 0.3 ? e.hi : e.pale, size: R(0.1, 0.18), life: R(6, 11),
      orbit: { cx: e.c.x, cz: e.c.z, ang: Math.random() * 6.28, angVel: R(0.25, 0.7) * (Math.random() > 0.5 ? 1 : -1), rad: R(1.0, 3.4), radVel: R(-0.05, 0.05) },
      bob: 0.5,
    });
  }

  /** 손에서 화로로 날아가는 가루 궤적 */
  arc(from, to, colorHex, T = 0.5) {
    const color = new THREE.Color(colorHex).multiplyScalar(2);
    const g = 9;
    for (let i = 0; i < 36; i++) {
      const tt = T * R(0.85, 1.1);
      const tx = to.x + R(-0.2, 0.2), ty = to.y + R(0, 0.3), tz = to.z + R(-0.2, 0.2);
      this.g.spawn({
        x: from.x, y: from.y, z: from.z,
        vx: (tx - from.x) / tt, vy: (ty - from.y) / tt + 0.5 * g * tt, vz: (tz - from.z) / tt,
        grav: g, color, size: R(0.06, 0.14), life: tt,
      });
    }
  }

  /** 🪄 지팡이 불꽃 (v1.29): 손끝에서 목표까지 살짝 휘어 날아가는 불덩이 + 꼬리 */
  bolt(from, to, colorHex, T = 0.55) {
    const color = new THREE.Color(colorHex);
    this.emitters.push({ type: 'bolt', c: from.clone(), to: to.clone(), color, hi: color.clone().multiplyScalar(2.2), pale: color.clone().lerp(WHITE, 0.5).multiplyScalar(1.8), t: 0, dur: T, acc: 0, n: 0 });
  }
  /** 🔥 불씨 도깨비를 톡 쳤을 때 작은 불티 */
  spark(pos, colorHex = '#ffb347') {
    const c = new THREE.Color(colorHex).multiplyScalar(1.4);
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2, sp = R(1, 2.2);
      this.g.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * sp, vy: R(0.8, 2.2), vz: Math.sin(a) * sp, color: c, size: R(0.05, 0.1), life: R(0.3, 0.6), drag: 2, grav: 3 });
    }
  }
  /** 🎆 지팡이 불꽃이 터질 때 (v1.29): 진짜 불꽃놀이처럼 동그란 국화 → 고리 → 안쪽 꽃 → 반짝반짝. type: 담은 가루 효과(무지개는 여러 색, 하트 · 별은 그 모양으로) */
  burst(pos, colorHex, type = null, dist = 10) {
    const z = Math.min(2.2, Math.max(1, dist / 9)), b = 0.6 + 0.45 * z; // 멀리서 터지면 불꽃을 굵고 밝게 (가까우면 하얗게 뭉치지 않게)
    const color = new THREE.Color(colorHex), hsl = color.getHSL({});
    const alt = new THREE.Color().setHSL((hsl.h + 0.9) % 1, Math.max(0.8, hsl.s), 0.58); // 고리 · 안쪽 꽃은 옆 색으로
    const e = { type: 'burst', c: pos.clone(), color, hi: color.clone().multiplyScalar(b), pale: color.clone().lerp(WHITE, 0.4).multiplyScalar(b * 0.9), alt: alt.multiplyScalar(b), z, t: 0, dur: 2, acc: 0, n: 0,
      rainbow: type === 'rainbow', shape: type === 'hearts' ? 2 : type === 'stars' ? 1 : 0 };
    this.emitters.push(e);
    this.g.spawn({ x: pos.x, y: pos.y, z: pos.z, color: e.pale, size: 2.2 * z, life: 0.18 }); // 번쩍 (한 번만, 부드럽게)
    this.#shell(e, 64, 8.4, 5, 1.9);
  }
  /** 고르게 퍼지는 동그란 껍질: dirs 갈래마다 빛줄기(입자 len 개)로 뻗는다 */
  #shell(e, dirs, speed, len, life, col = null) {
    const c = e.c, tc = new THREE.Color(), turn = Math.random() * 6.28;
    for (let i = 0; i < dirs; i++) {
      const u = 1 - (2 * (i + 0.5)) / dirs, k = Math.sqrt(1 - u * u), a = i * 2.39996 + turn; // 황금각 → 빈틈없이 둥글게
      if (e.rainbow) tc.setHSL(i / dirs, 1, 0.58).multiplyScalar(0.6 + 0.45 * e.z); else tc.copy(col || (i % 5 ? e.hi : e.pale));
      for (let j = 0; j < len; j++) {
        const tip = j === 0, sp = speed * (1 - j * 0.055);
        this.g.spawn({ x: c.x, y: c.y, z: c.z, vx: Math.cos(a) * k * sp, vy: u * sp, vz: Math.sin(a) * k * sp, color: tc, drag: 2, grav: 1.1,
          size: (tip ? (e.shape ? 0.3 : 0.22) : 0.13 - j * 0.014) * e.z, life: life * (1 - j * 0.07) * R(0.92, 1.08), shape: tip ? e.shape : 0, rot: 0 });
      }
    }
  }

  /** 장작 팰 때 나무 조각 */
  chips(pos) {
    const cols = [new THREE.Color('#e2b77d'), new THREE.Color('#b98455'), new THREE.Color('#f3d4a0')];
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = R(1.2, 3);
      this.s.spawn({ x: pos.x, y: pos.y, z: pos.z, vx: Math.cos(a) * sp, vy: R(2, 4.5), vz: Math.sin(a) * sp, grav: 12, color: cols[i % 3], size: R(0.08, 0.16), life: R(0.6, 1.1), shape: 3, spin: R(-8, 8) });
    }
  }

  /** 장작이 생겼을 때: 반으로 쪼개진 조각이 튐 */
  split(pos) {
    const c = new THREE.Color('#d9a66b');
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        this.s.spawn({ x: pos.x + s * 0.1, y: pos.y + R(0, 0.2), z: pos.z, vx: s * R(1.5, 2.5), vy: R(2, 3), vz: R(-0.6, 0.6), grav: 12, color: c, size: R(0.18, 0.26), life: 0.9, shape: 3 });
      }
    }
  }

  /** 모닥불 연기 */
  smoke(pos, intensity) {
    const c = new THREE.Color('#5d5868');
    this.s.spawn({
      x: pos.x + R(-0.15, 0.15), y: pos.y + 1.4, z: pos.z + R(-0.15, 0.15),
      vx: R(-0.1, 0.25), vy: R(0.6, 1.0), vz: R(-0.1, 0.1),
      color: c, size: R(0.5, 0.8), grow: 0.9, life: R(3, 4.5), shape: 3, alpha: 0.18 * intensity,
    });
  }

  /** 불 붙일 때 확 */
  ignite(pos) {
    const c = new THREE.Color('#ffb24a').multiplyScalar(2);
    for (let i = 0; i < 80; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = R(0.5, 2.5);
      this.g.spawn({ x: pos.x, y: pos.y + 0.4, z: pos.z, vx: Math.cos(a) * sp, vy: R(1, 4), vz: Math.sin(a) * sp, color: c, size: R(0.1, 0.25), life: R(0.6, 1.4), drag: 1.5, grav: -1 });
    }
  }

  update(dt) {
    const tmp = new THREE.Color();
    for (const e of this.emitters) {
      e.t += dt;
      e.acc += dt;
      const c = e.c;
      const rate = (perSec) => {
        const n = Math.floor(e.acc * perSec);
        if (n > 0) e.acc -= n / perSec;
        return n;
      };
      switch (e.type) {
        case 'bolt': { // 날아가는 불덩이: 머리에서 꼬리 불씨를 흘린다
          const k = Math.min(1, e.t / e.dur), x = c.x + (e.to.x - c.x) * k, z = c.z + (e.to.z - c.z) * k;
          const y = c.y + (e.to.y - c.y) * k + Math.sin(k * Math.PI) * 0.9;
          const n = rate(260);
          for (let i = 0; i < n; i++) this.g.spawn({ x: x + R(-0.06, 0.06), y: y + R(-0.06, 0.06), z: z + R(-0.06, 0.06), vx: R(-0.4, 0.4), vy: R(-0.2, 0.6), vz: R(-0.4, 0.4), color: i % 3 ? e.hi : e.pale, size: R(0.1, 0.22), life: R(0.25, 0.5), drag: 2 });
          if (e.n++ % 2 === 0) this.g.spawn({ x, y, z, color: e.pale, size: 0.42, life: 0.08 });
          break;
        }
        case 'burst': { // 🎆 첫 껍질 다음: 고리 → 안쪽 꽃 → 가장자리에서 반짝반짝
          if (e.n === 0 && e.t > 0.14) {
            e.n = 1;
            const tilt = R(0.6, 0.95), yaw = Math.random() * 6.28, ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw);
            for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, x = Math.cos(a) * 10.5, z = Math.sin(a) * 10.5;
              this.g.spawn({ x: c.x, y: c.y, z: c.z, vx: x * ct * cy - z * sy, vy: x * st, vz: x * ct * sy + z * cy, color: i % 3 ? e.alt : e.pale, size: 0.15 * e.z, life: R(1.3, 1.6), drag: 2, grav: 0.8 }); }
          }
          if (e.n === 1 && e.t > 0.34) { e.n = 2; this.#shell(e, 36, 4.8, 2, 1.3, e.alt); }
          if (e.t > 0.75 && e.t < 1.8) for (let i = rate(95); i > 0; i--) {
            const u = R(-1, 1), k = Math.sqrt(1 - u * u), a = Math.random() * 6.28, r = R(2.6, 4.3);
            this.g.spawn({ x: c.x + Math.cos(a) * k * r, y: c.y + u * r - e.t * 0.4, z: c.z + Math.sin(a) * k * r, vy: -0.5, color: i % 2 ? e.pale : e.alt, size: R(0.12, 0.26) * e.z, life: R(0.25, 0.5), shape: 1, spin: 3 });
          }
          break;
        }
        case 'sparkle': {
          const n = rate(30);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.28, r = R(0.3, 2.4);
            this.g.spawn({ x: c.x + Math.cos(a) * r, y: R(0.4, 3.2), z: c.z + Math.sin(a) * r, color: Math.random() > 0.5 ? e.hi : e.pale, size: R(0.1, 0.22), life: R(0.4, 0.8), shape: 1, spin: 3 });
          }
          break;
        }
        case 'spiral': {
          const n = rate(70);
          for (let i = 0; i < n; i++) {
            e.n++;
            const arm = e.n % 3;
            this.g.spawn({ x: c.x, y: c.y + 0.4, z: c.z, vy: 1.5, color: arm ? e.hi : e.pale, size: R(0.14, 0.26), life: 3,
              orbit: { cx: c.x, cz: c.z, ang: e.t * 4 + (arm * Math.PI * 2) / 3, angVel: 2.6, rad: 0.45, radVel: 0.22 } });
          }
          break;
        }
        case 'pillar': {
          const n = rate(90);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.28, r = Math.random() * 0.35;
            this.g.spawn({ x: c.x + Math.cos(a) * r, y: c.y + 0.6, z: c.z + Math.sin(a) * r, vx: Math.cos(a) * 0.2, vy: R(6, 10), vz: Math.sin(a) * 0.2, color: Math.random() > 0.3 ? e.hi : e.pale, size: R(0.18, 0.35), life: R(0.7, 1.0), drag: 0.8 });
          }
          break;
        }
        case 'rings': {
          if (e.acc >= 1.1 || e.n === 0) {
            e.acc = 0;
            e.n++;
            for (let k = 0; k < 40; k++) {
              this.g.spawn({ x: c.x, y: c.y + 1.4, z: c.z, vy: 1.1, color: e.pale, size: 0.3, life: 3.6, alpha: 0.9,
                orbit: { cx: c.x, cz: c.z, ang: (k / 40) * 6.28, angVel: 0.5, rad: 0.25, radVel: 0.85 } });
            }
          }
          break;
        }
        case 'fireflies': {
          if (e.t < e.dur - 4 && rate(4)) this.#firefly(e);
          break;
        }
        case 'stars': {
          const n = rate(12);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.28, sp = R(1.2, 2.6);
            this.g.spawn({ x: c.x, y: c.y + 1, z: c.z, vx: Math.cos(a) * sp, vy: R(4.5, 7), vz: Math.sin(a) * sp, grav: 4.2, color: Math.random() > 0.4 ? e.hi : e.pale, size: R(0.35, 0.55), life: 2.3, shape: 1, spin: R(-4, 4) });
            this.g.spawn({ x: c.x, y: c.y + 1, z: c.z, vx: Math.cos(a) * sp * 0.9, vy: R(4, 6), vz: Math.sin(a) * sp * 0.9, grav: 4.2, color: e.pale, size: 0.08, life: 1.5 });
          }
          break;
        }
        case 'hearts': {
          const n = rate(7);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * 6.28, r = R(0, 0.8);
            this.g.spawn({ x: c.x + Math.cos(a) * r, y: c.y + 1.2, z: c.z + Math.sin(a) * r, vx: R(-0.3, 0.3), vy: R(0.7, 1.2), vz: R(-0.3, 0.3), color: Math.random() > 0.3 ? e.hi : e.pale, size: R(0.45, 0.7), life: R(3, 4), shape: 2, rot: 0, bob: 0.0 });
          }
          break;
        }
        case 'rainbow': {
          const n = rate(60);
          for (let i = 0; i < n; i++) {
            e.n++;
            const ang = e.t * 2.2 + e.n * 0.7;
            tmp.setHSL((e.n * 0.013) % 1, 1, 0.6).multiplyScalar(2.2);
            this.g.spawn({ x: c.x, y: c.y + 0.5, z: c.z, vy: R(1.0, 1.6), color: tmp, size: R(0.14, 0.24), life: 3.2,
              orbit: { cx: c.x, cz: c.z, ang, angVel: 1.4, rad: R(0.4, 0.9), radVel: 0.35 } });
          }
          break;
        }
        // ---------------- ✦ 특별한 가루
        case 'aurora': { // 오로라 커튼: 화로 둘레 반원에 세로로 선 빛의 띠가 물결치며 색이 흐른다
          const n = rate(260);
          for (let i = 0; i < n; i++) {
            const col = Math.floor(Math.random() * 30);         // 띠 30줄
            const u = col / 29 * 2 - 1;
            const ang = Math.PI * 1.5 + u * 1.5 + Math.sin(e.t * 0.5) * 0.15; // 화로 뒤쪽 반원
            const r = 2.8 + Math.sin(u * 5 + e.t * 1.8) * 0.35;
            const hue = 0.36 + (Math.sin(u * 2.2 + e.t * 0.9) + 1) * 0.2; // 초록 ↔ 하늘 ↔ 보라
            tmp.setHSL(hue % 1, 0.95, 0.6).multiplyScalar(1.9);
            const base = 1.2 + Math.sin(u * 3 + e.t * 2.2) * 0.45;
            this.g.spawn({ x: c.x + Math.cos(ang) * r, y: base + R(0, 0.2), z: c.z + Math.sin(ang) * r, vy: R(1.3, 1.8), color: tmp,
              size: R(0.12, 0.18), life: R(1.2, 1.7), alpha: 0.7 });
          }
          break;
        }
        case 'fireworks': { // 불꽃놀이: 화로에서 쏘아 올려 하늘에서 터진다
          if (e.acc >= 1.05 || e.n === 0) {
            e.acc = 0;
            e.n++;
            const bx = c.x + R(-1.6, 1.6), bz = c.z + R(-1.6, 1.6), by = R(4.6, 6.2);
            tmp.setHSL(Math.random(), 1, 0.6).multiplyScalar(2.4);
            const col = tmp.clone(), col2 = col.clone().lerp(WHITE, 0.5);
            // 꼬리 (올라가는 불씨)
            for (let k = 0; k < 14; k++) {
              const tt = 0.55 + k * 0.012;
              this.g.spawn({ x: c.x, y: c.y + 0.8, z: c.z, vx: (bx - c.x) / tt, vy: (by - c.y - 0.8) / tt + 4.5 * tt, vz: (bz - c.z) / tt, grav: 9, color: col2, size: 0.1, life: tt });
            }
            e.bursts = e.bursts || [];
            e.bursts.push({ at: e.t + 0.55, x: bx, y: by, z: bz, col, col2 });
          }
          for (const b of e.bursts || []) {
            if (b.done || e.t < b.at) continue;
            b.done = true;
            for (let k = 0; k < 120; k++) {
              const th = Math.random() * 6.28, ph = Math.acos(R(-1, 1)), sp = R(3.2, 4.4);
              this.g.spawn({ x: b.x, y: b.y, z: b.z, vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp, vz: Math.sin(ph) * Math.sin(th) * sp,
                grav: 2.2, drag: 1.2, color: k % 4 ? b.col : b.col2, size: R(0.12, 0.22), life: R(1.4, 2.1), shape: k % 9 === 0 ? 1 : 0 });
            }
          }
          break;
        }
        case 'petals': { // 꽃잎 회오리: 분홍 꽃잎이 크게 휘돌며 올라갔다가 흩날려 내려온다
          const n = rate(45);
          for (let i = 0; i < n; i++) {
            e.n++;
            tmp.set(['#ffc2dd', '#ff8fc8', '#fff0f6', '#ffb0d0'][e.n % 4]).multiplyScalar(1.5);
            this.s.spawn({ x: c.x, y: c.y + 0.4, z: c.z, vy: R(0.7, 1.2), color: tmp, size: R(0.14, 0.22), life: R(4, 5.5), shape: 2, spin: R(-5, 5), alpha: 0.95,
              orbit: { cx: c.x, cz: c.z, ang: e.t * 2.4 + e.n * 0.9, angVel: R(1.6, 2.4), rad: 0.5, radVel: R(0.45, 0.75) } });
          }
          if (rate(8)) {
            const a = Math.random() * 6.28, r = R(1, 4);
            this.s.spawn({ x: c.x + Math.cos(a) * r, y: R(3.5, 5), z: c.z + Math.sin(a) * r, vx: R(-0.4, 0.4), vy: -0.5, vz: R(-0.4, 0.4), color: tmp, size: 0.18, life: 6, shape: 2, spin: R(-3, 3), bob: 0.8 });
          }
          break;
        }
        case 'galaxy': { // 은하수: 원반(처음에 뿌린 별) + 가운데에서 반짝이는 빛
          if (rate(20)) {
            const a = Math.random() * 6.28, r = R(0, 0.6);
            this.g.spawn({ x: c.x + Math.cos(a) * r, y: 3.0, z: c.z + Math.sin(a) * r, color: WHITE.clone().multiplyScalar(2.2), size: R(0.25, 0.45), life: R(0.5, 0.9), shape: 1, spin: 2 });
          }
          if (rate(10)) { // 원반에서 별가루가 화로로 떨어진다
            const a = Math.random() * 6.28, r = R(0.5, 3);
            this.g.spawn({ x: c.x + Math.cos(a) * r, y: 2.9, z: c.z + Math.sin(a) * r, vy: -1.2, color: e.pale, size: 0.08, life: 1.8 });
          }
          break;
        }
        case 'butterflies': {
          if (e.t < e.dur - 5 && rate(1.2)) this.#butterfly(e);
          break;
        }
        case 'cheers': { // 축하의 팡팡: 모닥불 둘레 낮은 곳에서 알록달록한 작은 축포가 팡팡 터지고 색종이가 내려앉는다
          e.pacc = (e.pacc || 0) + dt;
          if (e.t < e.dur - 2.5 && (e.n === 0 || e.pacc > 0.42)) {
            e.pacc = 0; e.n++;
            const a = Math.random() * 6.28, r = R(1.2, 3), bx = c.x + Math.cos(a) * r, bz = c.z + Math.sin(a) * r, by = R(1.8, 3.6);
            const col = tmp.setHSL([0.95, 0.13, 0.52, 0.3, 0.8][e.n % 5] + R(-0.03, 0.03), 0.95, 0.62).clone().multiplyScalar(2), col2 = col.clone().lerp(WHITE, 0.55);
            for (let k = 0; k < 64; k++) { // 팡! 작은 공 모양으로 퍼진다
              const th = Math.random() * 6.28, ph = Math.acos(R(-1, 1)), sp = R(2.6, 3.6);
              this.g.spawn({ x: bx, y: by, z: bz, vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp + 0.6, vz: Math.sin(ph) * Math.sin(th) * sp,
                grav: 2.4, drag: 2.2, color: k % 3 ? col : col2, size: R(0.14, 0.24), life: R(0.7, 1.1), shape: k % 7 === 0 ? 1 : 0 });
            }
            for (let k = 0; k < 10; k++) { // 색종이: 천천히 빙글빙글 내려온다
              tmp.setHSL(Math.random(), 0.9, 0.62).multiplyScalar(1.5);
              this.g.spawn({ x: bx, y: by, z: bz, vx: R(-1.4, 1.4), vy: R(0.6, 1.8), vz: R(-1.4, 1.4), grav: 1.1, drag: 1.6, color: tmp, size: R(0.12, 0.18), life: R(2.2, 3), shape: 1, spin: R(-5, 5) });
            }
          }
          break;
        }
        case 'lanterns': { // 위로의 풍등: 종이 풍등이 하나둘 모닥불에서 떠올라 천천히 흔들리며 밤하늘로, 먼 하늘엔 작은 풍등 불빛이 가득
          e.lacc = (e.lacc || 0) + dt; // 각자 따로 센다 (rate 는 하나의 시계를 나눠 쓴다)
          e.dacc = (e.dacc || 0) + dt;
          if (e.t < e.dur - 6 && e.lacc > 0.6) { e.lacc -= 0.6; this.#lantern(c); }
          while (e.t < e.dur - 3 && e.dacc > 0.07) { // 멀리 높이 떠 있는 작은 풍등 불빛 (점)
            e.dacc -= 0.07;
            const a = Math.random() * 6.28, r = R(2.5, 11);
            this.g.spawn({ x: c.x + Math.cos(a) * r, y: R(4, 12), z: c.z + Math.sin(a) * r, vx: R(-0.08, 0.08), vy: R(0.25, 0.5), vz: R(-0.08, 0.08), color: Math.random() < 0.5 ? e.hi : e.pale, size: R(0.09, 0.2), life: R(7, 10) });
          }
          if (rate(4)) { // 등 사이로 내려앉는 따뜻한 빛가루
            const a = Math.random() * 6.28, r = R(0.5, 2.6);
            this.g.spawn({ x: c.x + Math.cos(a) * r, y: R(2, 4.5), z: c.z + Math.sin(a) * r, vy: -0.25, color: e.pale, size: R(0.05, 0.09), life: R(2, 3) });
          }
          break;
        }
        case 'stagepyro': { // 🎆 무대 연출 (곡이 나올 때 가끔): c = 무대 앞 가운데. 무대 앞 불꽃 분수 + 지붕 위 부채꼴 폭죽 (따뜻한 금 · 붉은빛)
          if (e.t < 3.2) { // 1) 무대 앞 불꽃 분수 8개
            const k = Math.max(1, Math.round(dt * 55)); // (최적화: 110 → 55, 대신 조금 크게)
            for (let j = 0; j < 8; j++) {
              const x = c.x - 13 + (j * 26) / 7;
              for (let q = 0; q < k; q++) {
                tmp.setHSL(R(0.08, 0.13), 0.9, R(0.68, 0.82)).multiplyScalar(2.6);
                this.g.spawn({ x: x + R(-0.12, 0.12), y: c.y + 1.65, z: c.z - 0.4, vx: R(-0.7, 0.7), vy: R(8, 12), vz: R(-0.4, 0.4), grav: 7, drag: 0.35, color: tmp, size: R(0.2, 0.3), life: R(0.9, 1.3) });
              }
            }
          }
          e.fans = e.fans || [0.4, 1.1, 1.8, 2.6]; // 2) 지붕 위 부채꼴 폭죽 (차례로)
          while (e.fans.length && e.t >= e.fans[0]) {
            e.fans.shift(); e.n++;
            for (const fx of [-9, 0, 9]) {
              const hue = [0.02, 0.08, 0.98][e.n % 3];
              for (let q = 0; q < 24; q++) { // (최적화: 34 → 24)
                const a = (q / 23 - 0.5) * 2.2 + R(-0.05, 0.05), sp = R(12, 16);
                tmp.setHSL(hue + R(-0.02, 0.02), 0.95, R(0.6, 0.72)).multiplyScalar(2.4);
                this.g.spawn({ x: c.x + fx, y: 14, z: c.z - 6, vx: Math.sin(a) * sp, vy: Math.cos(a) * sp, vz: R(-1, 1), grav: 6, drag: 0.7, color: tmp, size: R(0.32, 0.46), life: R(1.4, 1.9) });
              }
            }
          }
          break;
        }
        case 'stageopen': { // 🎉 무대 시작 (v1.23.4): c = 무대 앞 가운데. 실제 공연 순서를 따른다 — 불꽃 · 스파크 먼저, 색종이는 마지막 (ABTT 권고)
          // 0초: CO2 제트(하얀 김이 위로 — 관객 쪽이 아니라 위로만) · 무대 앞 스파크 분수(stagepyro 가 함께 터진다)
          // 0.8초~: 하늘 폭죽 세 번  1.6초: 콘페티 캐논이 객석 위로 색종이 · 금은 리본을 쏘아 올린다  그 뒤: 위에서 팔랑팔랑 · 비눗방울. 깜빡임 없음
          const co2 = (t0) => { // 무대 앞 6곳에서 1초 동안 위로 뿜는 하얀 김
            if (e.t < t0 || e.t > t0 + 1.0) return;
            const k = Math.max(1, Math.round(dt * 45));
            for (let j = 0; j < 6; j++) {
              const x = c.x - 12.5 + j * 5;
              for (let q = 0; q < k; q++) this.s.spawn({ x: x + R(-0.15, 0.15), y: c.y + 1.7, z: c.z - 0.3, vx: R(-0.6, 0.6), vy: R(11, 15), vz: R(-0.4, 0.4), drag: 2.4, color: WHITE.clone().multiplyScalar(0.95), size: R(0.7, 1.0), grow: 2.4, life: R(1.1, 1.6), shape: 3, alpha: 0.55 });
            }
          };
          co2(0); co2(7.2);
          // 하늘 폭죽: 무대 지붕 양옆에서 쏘아 올려 높이 크게 (다섯 발씩, 조금씩 엇갈려)
          e.shells = e.shells || [0.8, 4.2, 7.6].flatMap((t0) => [0, 0.25, 0.5, 0.75, 1].map((d, k) => ({ at: t0 + d, x: c.x + (k - 2) * 7 + R(-1.5, 1.5) })));
          while (e.shells.length && e.t >= e.shells[0].at) {
            const sh = e.shells.shift(), by = R(21, 27), bz = c.z - 4 + R(-2, 2);
            const col = tmp.setHSL([0.08, 0.92, 0.55, 0.13, 0.78][e.n++ % 5], 1, 0.62).clone().multiplyScalar(2.5), col2 = col.clone().lerp(WHITE, 0.55);
            for (let k = 0; k < 8; k++) { const tt = 1.0 + k * 0.012; this.g.spawn({ x: sh.x, y: 12, z: c.z - 5, vx: 0, vy: (by - 12) / tt + 4.5 * tt, vz: (bz - c.z + 5) / tt, grav: 9, color: col2, size: 0.16, life: tt }); }
            (e.bursts = e.bursts || []).push({ at: e.t + 1.0, x: sh.x, y: by, z: bz, col, col2 });
          }
          for (const b of e.bursts || []) {
            if (b.done || e.t < b.at) continue;
            b.done = true;
            for (let k = 0; k < 90; k++) {
              const th = Math.random() * 6.28, ph = Math.acos(R(-1, 1)), sp = R(6.5, 8.5);
              this.g.spawn({ x: b.x, y: b.y, z: b.z, vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp, vz: Math.sin(ph) * Math.sin(th) * sp, grav: 2.4, drag: 1.0, color: k % 4 ? b.col : b.col2, size: R(0.34, 0.52), life: R(1.8, 2.5), shape: k % 7 === 0 ? 1 : 0 });
            }
          }
          // 콘페티 캐논 (1.6초, 한 번): 무대 앞 네 곳에서 객석 위로 비스듬히 쏘아 올린다 → 공기에 멈칫하고 팔랑팔랑 내려앉는다
          if (!e.cannon && e.t >= 1.6) {
            e.cannon = true;
            for (const x0 of [-12, -4, 4, 12]) {
              for (let q = 0; q < 70; q++) { // 색종이
                tmp.setHSL([0.0, 0.08, 0.14, 0.33, 0.55, 0.8, 0.92][(Math.random() * 7) | 0], 0.85, R(0.55, 0.68));
                this.s.spawn({ x: c.x + x0, y: c.y + 2, z: c.z, vx: R(-2.5, 2.5), vy: R(10, 15), vz: R(3.5, 8), drag: 1.5, grav: 1.3, color: tmp, size: R(0.16, 0.24), life: R(8, 10), shape: 5, spin: R(-6, 6), alpha: 0.95 });
              }
              for (let q = 0; q < 10; q++) { // 금 · 은 리본 (길고 천천히)
                tmp.set(q % 2 ? '#f2d27a' : '#e6ecf5');
                this.s.spawn({ x: c.x + x0, y: c.y + 2, z: c.z, vx: R(-1.5, 1.5), vy: R(12, 16), vz: R(3, 6), drag: 1.8, grav: 0.8, color: tmp, size: R(0.45, 0.6), life: R(9, 11), shape: 5, spin: R(-2, 2), alpha: 0.95 });
              }
            }
          }
          // 그 뒤: 무대 위 하늘에서 계속 팔랑팔랑 (조금 적게)
          if (e.t > 2.5 && e.t < 9.5) {
            for (let i = rate(28); i > 0; i--) {
              tmp.setHSL([0.0, 0.08, 0.14, 0.33, 0.55, 0.8, 0.92][(Math.random() * 7) | 0], 0.85, R(0.55, 0.68));
              this.s.spawn({ x: c.x + R(-17, 17), y: R(12, 15), z: c.z + R(-1, 15), vx: R(-0.7, 0.7), vy: R(-1.5, -0.9), vz: R(-0.3, 0.6), drag: 0.25, color: tmp, size: R(0.16, 0.24), life: R(7, 9), shape: 5, spin: R(-5, 5), alpha: 0.95 });
            }
          }
          // 비눗방울: 무대 양옆 기계에서 객석 쪽으로 둥실 (2초부터)
          if (e.t > 2 && e.t < 12) {
            e.bacc = (e.bacc || 0) + dt;
            while (e.bacc > 0.08) {
              e.bacc -= 0.08;
              const side = Math.random() < 0.5 ? -1 : 1;
              tmp.setHSL(R(0.45, 0.95), 0.7, 0.86);
              this.s.spawn({ x: c.x + side * R(9, 14), y: R(2.2, 3), z: c.z + R(-0.5, 0.5), vx: -side * R(0.2, 0.8), vy: R(0.45, 0.95), vz: R(0.6, 1.2), drag: 0.08, color: tmp, size: R(0.38, 0.72), life: R(6, 8.5), shape: 4, alpha: 0.75, bob: 0.5 });
            }
          }
          break;
        }
        case 'festfire': { // 🔥 ✦ 파이어 쇼 (v1.25): c = 무대 앞 가운데. 무대 앞 불기둥 9개가 왼쪽 → 오른쪽 → 왼쪽으로 파도치듯 차례로 솟는다 (세 번)
          const wave = Math.floor(e.t / 3), u = (e.t % 3) / 3;
          if (wave < 3) {
            const order = wave % 2 ? 8 - Math.floor(u * 9) : Math.floor(u * 9);
            for (let j = 0; j < 9; j++) {
              if (Math.abs(j - order) > 0) continue;
              const x = c.x - 13 + j * 3.25;
              for (let q = Math.max(1, Math.round(dt * 260)); q > 0; q--) {
                tmp.setHSL(R(0.03, 0.1), 1, R(0.5, 0.62)).multiplyScalar(2.6);
                this.g.spawn({ x: x + R(-0.3, 0.3), y: 1.7, z: c.z + R(-0.3, 0.3), vx: R(-0.6, 0.6), vy: R(11, 15), vz: R(-0.6, 0.6), grav: 6, drag: 1.1, color: tmp, size: R(0.5, 0.8), life: R(0.9, 1.3) });
              }
            }
          }
          // 마지막: 아홉 개가 한꺼번에 크게
          if (e.t > 9 && !e.fin) {
            e.fin = true;
            for (let j = 0; j < 9; j++) for (let q = 0; q < 40; q++) {
              tmp.setHSL(R(0.03, 0.12), 1, R(0.52, 0.66)).multiplyScalar(2.6);
              this.g.spawn({ x: c.x - 13 + j * 3.25, y: 1.7, z: c.z, vx: R(-0.6, 0.6), vy: R(14, 19), vz: R(-0.6, 0.6), grav: 6, drag: 1, color: tmp, size: R(0.4, 0.6), life: R(1, 1.5) });
            }
          }
          break;
        }
        case 'flare': { // 🔥 객석 모닥불이 한 번 크게 화르륵 (c = 모닥불)
          if (e.t < 0.9) for (let q = Math.max(1, Math.round(dt * 90)); q > 0; q--) {
            tmp.setHSL(R(0.04, 0.11), 1, R(0.52, 0.64)).multiplyScalar(2.2);
            this.g.spawn({ x: c.x + R(-0.4, 0.4), y: c.y + 0.4, z: c.z + R(-0.4, 0.4), vx: R(-0.5, 0.5), vy: R(5, 8), vz: R(-0.5, 0.5), grav: 3, drag: 1.2, color: tmp, size: R(0.25, 0.4), life: R(0.6, 1.0) });
          }
          break;
        }
        case 'festsky': { // 🎆 ✦ 불꽃놀이 피날레 (v1.25): c = 무대 가운데. 무대 뒤 하늘에 큰 불꽃 — 둥근 불꽃 · 하트 · 별, 마지막엔 큰 국화 셋
          e.wacc = (e.wacc || 0) + dt;
          const shot = (kind, bx, by, bz, col) => {
            const col2 = col.clone().lerp(WHITE, 0.55);
            if (kind === 'heart') { // 하트 모양으로 퍼진다 (객석에서 보이는 면 = x · y)
              for (let k = 0; k < 90; k++) { const th = (k / 90) * Math.PI * 2, hx = 16 * Math.sin(th) ** 3, hy = 13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th);
                this.g.spawn({ x: bx, y: by, z: bz, vx: hx * 0.42, vy: hy * 0.42, vz: R(-0.3, 0.3), grav: 0.9, drag: 1.3, color: k % 3 ? col : col2, size: R(0.38, 0.5), life: R(2.0, 2.6) }); }
            } else if (kind === 'star') { // 별: 다섯 갈래
              for (let k = 0; k < 100; k++) { const arm = k % 5, th = arm * (Math.PI * 2 / 5) + Math.PI / 2, sp = R(2, 9);
                this.g.spawn({ x: bx, y: by, z: bz, vx: Math.cos(th) * sp, vy: Math.sin(th) * sp, vz: R(-0.3, 0.3), grav: 1, drag: 1.2, color: k % 4 ? col : col2, size: R(0.32, 0.46), life: R(1.8, 2.4), shape: k % 6 === 0 ? 1 : 0 }); }
            } else { // 둥근 국화 (big 이면 크고 오래)
              const big = kind === 'big', N = big ? 180 : 110;
              for (let k = 0; k < N; k++) { const th = Math.random() * 6.28, ph = Math.acos(R(-1, 1)), sp = big ? R(9, 11) : R(6.5, 8.5);
                this.g.spawn({ x: bx, y: by, z: bz, vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp, vz: Math.sin(ph) * Math.sin(th) * sp * 0.6, grav: 2.2, drag: 1.0, color: k % 4 ? col : col2, size: R(0.36, 0.5), life: big ? R(2.6, 3.4) : R(1.8, 2.4), shape: k % 9 === 0 ? 1 : 0 }); }
            }
          };
          e.queue = e.queue || [];
          if (e.t < 9 && e.wacc > 0.9) { // 쏘아 올리기 (꼬리) → 0.9초 뒤 터짐
            e.wacc = 0; e.k = (e.k || 0) + 1;
            const kind = ['round', 'heart', 'round', 'star', 'round', 'heart', 'star', 'round', 'heart', 'star'][e.k % 10];
            const bx = c.x + R(-14, 14), by = R(17, 23), bz = c.z - R(1, 6); // 무대 지붕 바로 위 (객석 눈높이 화면에 들어오게)
            const col = tmp.setHSL(Math.random(), 1, 0.62).clone().multiplyScalar(2.5);
            for (let k = 0; k < 12; k++) this.g.spawn({ x: bx, y: 2, z: bz, vx: 0, vy: (by - 2) / 0.9 + 4.4 * 0.9, vz: 0, grav: 9, color: col.clone().lerp(WHITE, 0.6), size: 0.16, life: 0.9 - k * 0.01 });
            e.queue.push({ at: e.t + 0.9, kind: kind === 'heart' && Math.random() < 0.2 ? 'round' : kind, bx, by, bz, col });
          }
          if (e.t > 9.4 && !e.fin) { e.fin = true; [-11, 0, 11].forEach((dx, i) => e.queue.push({ at: e.t + 0.3 * i, kind: 'big', bx: c.x + dx, by: 21 + i, bz: c.z - 4, col: tmp.setHSL([0.08, 0.95, 0.13][i], 1, 0.62).clone().multiplyScalar(2.6) })); }
          for (const q of e.queue) { if (q.done || e.t < q.at) continue; q.done = true; shot(q.kind, q.bx, q.by, q.bz, q.col); }
          break;
        }
        case 'festrain': { // 🎊 ✦ 콘페티 파티 (v1.25): c = 객석 가운데. 객석 전체(50 × 40m) 위로 색종이 · 리본이 쏟아진다
          if (e.t < e.dur - 3) {
            for (let i = rate(140); i > 0; i--) {
              tmp.setHSL([0.95, 0.12, 0.55, 0.78, 0.33][i % 5] + R(-0.03, 0.03), 0.9, 0.62).multiplyScalar(1.6);
              this.g.spawn({ x: c.x + R(-26, 26), y: R(14, 18), z: c.z + R(-20, 20), vx: R(-0.8, 0.8), vy: R(-2.2, -1.4), vz: R(-0.8, 0.8), grav: 0.2, drag: 0.5, color: tmp, size: R(0.2, 0.32), life: R(6, 8), shape: i % 3 ? 5 : 1, spin: R(-6, 6) });
            }
          }
          break;
        }
        case 'festival': { // ✦ 페스티벌 가루 (아레나): c = 뿌린 객석 모닥불. 불 둘레 불기둥 · 머리 위 축포 · 스팟 둘레 반짝이 꽃가루 (깜빡이지 않고 천천히)
          // 1) 모닥불 둘레 불기둥 6개 (의자 바깥 원): 1.6초마다 0.6초 동안 길게 뿜어 오른다
          e.facc = (e.facc || 0) + dt;
          if (e.t < 11 && (e.n === 0 || e.facc > 1.6)) { e.facc = 0; e.n++; e.jetUntil = e.t + 0.6; }
          if (e.t < (e.jetUntil || 0)) {
            const k = Math.max(1, Math.round(dt * 100)); // 한 기둥에 1초 100알 (v1.23 최적화: 220 → 100, 대신 조금 크고 오래)
            for (let j = 0; j < 6; j++) {
              const a = (j / 6) * Math.PI * 2 + e.n * 0.25, jx = Math.cos(a) * 3.6, jz = Math.sin(a) * 3.6;
              for (let q = 0; q < k; q++) {
                tmp.setHSL(R(0.03, 0.11), 1, R(0.52, 0.64)).multiplyScalar(2.2);
                this.g.spawn({ x: c.x + jx + R(-0.12, 0.12), y: c.y + 0.1, z: c.z + jz + R(-0.12, 0.12), vx: R(-0.25, 0.25), vy: R(9, 13), vz: R(-0.25, 0.25), grav: 5, drag: 1.0, color: tmp, size: R(0.28, 0.42), life: R(0.8, 1.2) });
              }
            }
          }
          // 2) 축포: 모닥불에서 쏘아 올려 머리 위 하늘에서 크게 터진다
          e.wacc = (e.wacc || 0) + dt;
          if (e.t < e.dur - 3 && e.wacc > 0.8) {
            e.wacc = 0;
            const bx = c.x + R(-6, 6), bz = c.z + R(-6, 6), by = R(10, 14); // 앉은 눈높이에서도 보이게
            const col = tmp.setHSL(Math.random(), 1, 0.62).clone().multiplyScalar(2.4), col2 = col.clone().lerp(WHITE, 0.6);
            for (let k = 0; k < 10; k++) {
              const tt = 0.8 + k * 0.01;
              this.g.spawn({ x: c.x, y: c.y + 0.8, z: c.z, vx: (bx - c.x) / tt, vy: (by - c.y - 0.8) / tt + 4.5 * tt, vz: (bz - c.z) / tt, grav: 9, color: col2, size: 0.14, life: tt });
            }
            e.bursts = e.bursts || [];
            e.bursts.push({ at: e.t + 0.8, x: bx, y: by, z: bz, col, col2 });
          }
          for (const b of e.bursts || []) {
            if (b.done || e.t < b.at) continue;
            b.done = true;
            for (let k = 0; k < 100; k++) { // (최적화: 160 → 100)
              const th = Math.random() * 6.28, ph = Math.acos(R(-1, 1)), sp = R(5.5, 7.5);
              this.g.spawn({ x: b.x, y: b.y, z: b.z, vx: Math.sin(ph) * Math.cos(th) * sp, vy: Math.cos(ph) * sp, vz: Math.sin(ph) * Math.sin(th) * sp,
                grav: 2.6, drag: 1.1, color: k % 4 ? b.col : b.col2, size: R(0.26, 0.42), life: R(1.6, 2.3), shape: k % 8 === 0 ? 1 : 0 });
            }
          }
          // 3) 스팟 둘레로 쏟아지는 반짝이 꽃가루 (옆 스팟까지 살짝 닿게)
          if (e.t > 1 && e.t < e.dur - 2) {
            for (let i = rate(35); i > 0; i--) { // (최적화: 55 → 35)
              const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 9;
              tmp.setHSL([0.92, 0.75, 0.52, 0.12][i % 4] + R(-0.03, 0.03), 0.95, 0.66).multiplyScalar(1.5);
              this.g.spawn({ x: c.x + Math.cos(a) * r, y: R(7, 10), z: c.z + Math.sin(a) * r, vx: R(-0.5, 0.5), vy: R(-1.2, -0.7), vz: R(-0.5, 0.5), grav: 0.25, drag: 0.6, color: tmp, size: R(0.15, 0.24), life: R(4.5, 6.5), shape: 1, spin: R(-5, 5) });
            }
          }
          break;
        }
        default:
      }
    }
    this.emitters = this.emitters.filter((e) => e.t < e.dur);
    // 풍등: 위로 떠오르며 살랑 흔들리고, 마지막 2초 동안 하늘에 녹아 사라진다
    for (const L of this.lanterns) {
      L.t += dt;
      const p = L.g.position;
      p.y += L.vy * dt; p.x += (L.dx + Math.cos(L.t * 0.9 + L.ph) * L.sw) * dt; p.z += (L.dz + Math.sin(L.t * 0.7 + L.ph) * L.sw) * dt;
      L.g.rotation.z = Math.sin(L.t * 1.1 + L.ph) * 0.06; L.g.rotation.x = Math.cos(L.t * 0.9 + L.ph) * 0.05;
      const fade = Math.min(1, L.t / 0.8) * Math.min(1, (L.life - L.t) / 2);
      const flick = 0.85 + 0.15 * Math.sin(L.t * 11 + L.ph) * Math.sin(L.t * 7.3);
      L.mats[0].opacity = 0.9 * fade; L.mats[1].opacity = fade * flick; L.mats[2].opacity = 0.35 * fade * flick;
      if (L.t >= L.life) { L.g.removeFromParent(); for (const m of L.mats) m.dispose(); }
    }
    this.lanterns = this.lanterns.filter((L) => L.t < L.life);
  }
}
