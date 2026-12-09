// 🛶 노 젓는 작은 배 (v1.34): 캠핑장 호수 나루터 잔교 옆에 묶여 있다가, 사람마다 한 척씩 타고 넓은 호수를 저어 다닌다
// - 배 바닥은 물보다 확실히 높게 (예전엔 물 높이와 거의 같아 배 안으로 물이 비쳐 바닥이 뚫린 것처럼 보였다)
// - 노 둘은 놋좆(노걸이)에 걸려 있고, 저을 때 손잡이가 탄 사람 손 앞에서 앞뒤로 원을 그리며 물을 민다. 노가 물에 들어가면 물결 고리가 퍼진다
// - 탄 사람 몸짓은 character.js (rowK · rowPh: 이 파일의 젓는 박자와 같은 값을 넘겨준다)
import * as THREE from 'three';
import { toon, glow, radialTexture } from './toon.js';

const HULL = (() => {
  // 위에서 본 배 모양 (뱃머리 +z 가 뾰족, 뒤는 조금 뭉툭)
  const outer = [], inner = [], N = 28;
  for (let i = 0; i < N; i++) {
    const t = (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
    const L = s > 0 ? 2.25 : 1.95, w = 0.78 * Math.pow(Math.abs(c), 0.75) * Math.sign(c);
    const z = s * L * (s > 0 ? 1 - 0.12 * (1 - Math.abs(c)) : 1);
    outer.push(new THREE.Vector2(w, z));
    inner.push(new THREE.Vector2(w * 0.86, z * 0.92));
  }
  const ring = (depth) => {
    const sh = new THREE.Shape(outer); sh.holes.push(new THREE.Path([...inner].reverse()));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 4 });
    g.rotateX(-Math.PI / 2); g.scale(1, 1, -1); // 모양의 y → 뱃머리 +z, 두께 → 위(y)
    return g;
  };
  const cap = (pts) => { const g = new THREE.ShapeGeometry(new THREE.Shape(pts)); g.rotateX(-Math.PI / 2); g.scale(1, 1, -1); return g; };
  return { wall: ring(0.55), rim: ring(0.06), floor: cap(inner), keel: cap(outer) };
})();
const OAR = {
  shaft: new THREE.CylinderGeometry(0.024, 0.028, 2.0, 6).rotateZ(Math.PI / 2),
  grip: new THREE.CylinderGeometry(0.034, 0.034, 0.2, 6).rotateZ(Math.PI / 2),
  blade: new THREE.BoxGeometry(0.5, 0.025, 0.17),
  lock: new THREE.TorusGeometry(0.05, 0.014, 4, 8),
};
const RING_GEO = new THREE.RingGeometry(0.88, 1, 28).rotateX(-Math.PI / 2);
const ROW_HZ = 0.75; // 1초에 0.75번 젓는다 (한 번 = 노를 물에 넣어 밀고 → 들어 올려 되돌리기)

/** 노 젓는 박자 (배 · 탄 사람 몸짓이 같이 쓴다): t = 초, ph0 = 배마다 다른 시작 */
export const rowPhase = (t, ph0 = 0) => t * ROW_HZ * Math.PI * 2 + ph0;

export function makeRowboat() {
  const g = new THREE.Group(), body = new THREE.Group(); body.scale.set(0.72, 0.8, 0.66); g.add(body);
  const woodOut = toon('#6e4529', { side: THREE.DoubleSide }), woodIn = toon('#8a5a36', { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), rimM = toon('#b0804f'), dark = toon('#4a2e1b');
  const hull = new THREE.Mesh(HULL.wall, woodOut); hull.position.y = -0.14; body.add(hull);
  const keel = new THREE.Mesh(HULL.keel, woodOut); keel.position.y = -0.14; keel.scale.set(0.97, 1, 0.97); body.add(keel); // 배 밑 (물 밑, 위로 막아 둔다)
  const rim = new THREE.Mesh(HULL.rim, rimM); rim.position.y = 0.41; body.add(rim);
  const floor = new THREE.Mesh(HULL.floor, woodIn); floor.position.y = 0.2; body.add(floor); // 물(0.03)보다 넉넉히 위 → 0.16 + 배 높이
  for (const x of [-0.42, -0.14, 0.14, 0.42]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 2.6), dark); st.position.set(x * 0.72, 0.175, -0.05); g.add(st); } // 바닥 널 이음새
  for (const z of [0.95, -0.95]) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.08), woodIn); rib.position.set(0, 0.19, z); g.add(rib); } // 늑골
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.07, 0.34), rimM); seat.position.set(0, 0.36, -0.05); g.add(seat); // 가운데 가로 의자
  const stern = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.3), rimM); stern.position.set(0, 0.36, -1.0); g.add(stern);
  // 뱃머리 작은 등 (빛나는 재질만)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.6, 5), dark); pole.position.set(0, 0.62, 1.22); g.add(pole);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.17, 8), glow('#ffb870', 2.0)); lamp.position.set(0, 0.86, 1.25); g.add(lamp);
  const lampCap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.08, 8), dark); lampCap.position.set(0, 0.98, 1.25); g.add(lampCap);
  // 노 둘: 놋좆(배 가장자리) 기준으로 돈다. 손잡이는 안쪽(탄 사람 가슴 앞), 날은 바깥 물속
  const oars = [];
  for (const sd of [-1, 1]) {
    const lock = new THREE.Mesh(OAR.lock, dark); lock.position.set(sd * 0.55, 0.47, 0.32); lock.rotation.y = Math.PI / 2; g.add(lock);
    const piv = new THREE.Group(); piv.position.set(sd * 0.55, 0.47, 0.32); g.add(piv);
    const oar = new THREE.Group(); piv.add(oar);
    const shaft = new THREE.Mesh(OAR.shaft, rimM); shaft.position.x = sd * 0.72; oar.add(shaft); // 안쪽 0.28 ~ 바깥 1.72
    const grip = new THREE.Mesh(OAR.grip, dark); grip.position.x = sd * -0.2; oar.add(grip);
    const blade = new THREE.Mesh(OAR.blade, woodIn); blade.position.x = sd * 1.55; oar.add(blade);
    const ripple = new THREE.Mesh(RING_GEO, new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0, depthWrite: false }));
    ripple.renderOrder = 2; g.add(ripple);
    oars.push({ piv, oar, sd, blade, ripple, rk: 1, dip: false });
  }
  const wake = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.4), new THREE.MeshBasicMaterial({ map: radialTexture(), color: '#bfe2ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  wake.rotation.x = -Math.PI / 2; wake.position.set(0, 0.06, -2.0); g.add(wake);
  hull.castShadow = true;
  const tmp = new THREE.Vector3();
  return {
    g, oars, wake, seatY: 0.02,
    /** 노 젓기: k = 젓는 세기 (0 = 쉬기, 노를 배 옆에 나란히 걸쳐 둔다), ph = rowPhase */
    row(ph, k, dt) {
      for (const o of oars) {
        // 한 번 저을 때: 날을 앞에서 물에 넣고(dip) → 뒤로 밀고(drive) → 들어 올려(feather) 앞으로 되돌린다
        const sweep = Math.cos(ph) * 0.62, lift = Math.max(0, Math.sin(ph)); // sin > 0 = 물 밖으로 들어 올려 되돌리는 중
        o.piv.rotation.y = o.sd * (sweep * k + (1 - k) * -0.95); // 쉴 땐 날이 뒤쪽으로 배 옆에 나란히
        o.oar.rotation.z = o.sd * (0.3 - lift * 0.15 * k + (1 - k) * -0.12); // 저을 땐 날이 물에 잠겼다가 들린다, 쉴 땐 살짝 물 위
        o.blade.rotation.x = lift * 1.2 * k; // 들어 올릴 땐 날을 눕혀 바람을 가른다
        const inWater = k > 0.3 && lift < 0.05;
        if (inWater && !o.dip) { o.rk = 0; o.blade.getWorldPosition(tmp); g.worldToLocal(tmp); o.ripple.position.set(tmp.x, 0.05 - g.position.y, tmp.z); } // 물에 닿은 자리에서 고리가 퍼진다
        o.dip = inWater;
        o.rk = Math.min(1, o.rk + dt * 0.9);
        o.ripple.scale.setScalar(0.15 + o.rk * 0.9);
        o.ripple.material.opacity = (1 - o.rk) * 0.3;
      }
      wake.material.opacity += ((k > 0.1 ? 0.28 : 0) - wake.material.opacity) * 0.08;
    },
  };
}

// 🛶 노 젓는 배를 탄 사람들 (나 · 다른 캠퍼): 사람마다 작은 배 한 척. 배 자리 = 그 사람 자리 (사람은 가운데 의자에 앉는다)
export class Rowboats {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.userData.ds = 'rowboats';
    scene.add(this.root);
    this.map = new Map(); // id → { b, row, ph }
    this.t = 0;
  }
  on(id) { if (this.map.has(id)) return; const b = makeRowboat(); this.root.add(b.g); this.map.set(id, { b, row: 0, ph: Math.random() * 6, last: 0 }); }
  off(id) { const o = this.map.get(id); if (!o) return; o.b.g.removeFromParent(); this.map.delete(id); }
  has(id) { return this.map.has(id); }
  /** 젓는 박자 (place 전에도) */
  pose(id, t) { const o = this.map.get(id); return o ? { k: o.row, ph: rowPhase(t, o.ph) } : { k: 0, ph: 0 }; }
  /** 배를 사람 자리에 놓고 노를 젓는다 (row: 젓는 세기 0~1). 돌려주는 값: { y: 탄 사람 높이, k: 젓는 세기, ph: 젓는 박자 } */
  place(id, x, z, ry, row, t, show = true) {
    const o = this.map.get(id); if (!o) return { y: 0, k: 0, ph: 0 };
    const dt = Math.min(0.1, Math.max(0, t - (o.last || t))); o.last = t;
    o.row += (row - o.row) * Math.min(1, dt * 3);
    o.b.g.visible = show;
    const ph = rowPhase(t, o.ph);
    o.b.g.position.set(x, 0.03 + Math.sin(t * 1.6 + o.ph) * 0.025 - Math.sin(ph) * 0.012 * o.row, z);
    o.b.g.rotation.set(Math.sin(t * 1.1 + o.ph) * 0.015 + Math.cos(ph) * 0.02 * o.row, ry, Math.sin(t * 0.9 + o.ph) * 0.022);
    o.b.row(ph, o.row, dt);
    return { y: o.b.seatY + o.b.g.position.y, k: o.row, ph };
  }
}
