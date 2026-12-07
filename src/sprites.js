// 🔥 도깨비 (v1.29 · v1.31): 불멍존 · 호수 산책로 · 부스 마당 · 아레나 곳곳을 둥실둥실 떠다니는 작은 요정
// - 날씨 테마마다 모습이 다르다: 맑음 = 불씨 · 비 = 물방울 · 눈 = 눈송이 · 크리스마스 = 산타
// - 자리는 shared/config.js 의 spritePos (서버와 같은 시각이면 같은 자리). 여기서는 모습 · 몸짓 · 가장 가까운 도깨비 찾기만
// - 100마리 가까이 있어도 가볍게: 몸 · 머리 장식 · 빛무리 · 그림자를 인스턴스로 한 번씩만 그린다 (조명은 늘리지 않는다)
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, radialTexture } from './toon.js';
import { SPRITES, WAND, spritePos, hillHeight } from '../shared/config.js';
import { tag } from './ds/tag.js';

const FLOAT_Y = 0.85; // 몸 가운데 높이
const FAR = 70;       // 이보다 먼 도깨비는 그리지 않는다

/** 테마별 도깨비. mat: 타격 소리 (audio.js mobHit), spark: 맞았을 때 튀는 조각 색, glow: 스스로 빛나는 정도 */
export const SPRITE_KINDS = {
  clear: { id: 'clear', name: '불씨 도깨비', icon: '🔥', mat: 'fire', spark: '#ffb347', glow: 0.8, halo: '#ff9a3c', haloK: 0.5 },
  rain: { id: 'rain', name: '물방울 도깨비', icon: '💧', mat: 'water', spark: '#8fdcff', glow: 0.55, halo: '#4aa8ff', haloK: 0.4 },
  snow: { id: 'snow', name: '눈송이 도깨비', icon: '❄️', mat: 'snow', spark: '#f2f9ff', glow: 0.4, halo: '#a9cfff', haloK: 0.35 },
  christmas: { id: 'christmas', name: '산타 도깨비', icon: '🎅', mat: 'santa', spark: '#ff6a5a', glow: 0.35, halo: '#ffb07a', haloK: 0.3 },
};
export const spriteKind = (theme) => SPRITE_KINDS[theme] || SPRITE_KINDS.clear;

// ---------------------------------------------------------------- 모습: 부품을 정점 색으로 한 덩어리로 합친다
function part(geo, color, { p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], top = null } = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const P = g.attributes.position, a = new THREE.Color(color), b = top ? new THREE.Color(top) : a, c = new THREE.Color(), cols = [];
  g.computeBoundingBox(); const { min, max } = g.boundingBox;
  for (let i = 0; i < P.count; i++) { c.copy(a).lerp(b, (P.getY(i) - min.y) / (max.y - min.y || 1)); cols.push(c.r, c.g, c.b); } // 아래 color → 위 top
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)));
}
const ball = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
/** 얼굴: 까만 눈 + 하이라이트, 발그레한 볼, 웃는 입 (앞 = +z) */
function face({ z = 0.262, y = 0, ink = '#2a1a14', cheek = '#ff6f7d', mouth = true } = {}) {
  const out = [];
  for (const sx of [-1, 1]) {
    out.push(part(ball(0.052, 8, 6), ink, { p: [sx * 0.105, y + 0.04, z], s: [1, 1.2, 0.6] }));
    out.push(part(ball(0.018, 5, 4), '#ffffff', { p: [sx * 0.105 + 0.016, y + 0.068, z + 0.028] }));
    out.push(part(ball(0.045, 8, 5), cheek, { p: [sx * 0.178, y - 0.035, z - 0.026], s: [1, 0.8, 0.35], r: [0, sx * 0.55, 0] }));
  }
  if (mouth) out.push(part(new THREE.TorusGeometry(0.035, 0.011, 4, 8, Math.PI), ink, { p: [0, y - 0.025, z + 0.023], r: [0, 0, Math.PI] }));
  return out;
}
const hands = (color) => [-1, 1].map((sx) => part(ball(0.065, 7, 5), color, { p: [sx * 0.31, -0.06, 0.05] }));
const SHAPES = {
  // 🔥 동글동글한 몸 + 위로 살랑이는 불꽃 머리
  clear: () => [
    [part(ball(0.3, 14, 10), '#ff8a1e', { s: [1, 0.92, 0.95], top: '#ffb347' }), part(ball(0.17, 10, 7), '#ffe7a8', { p: [0, -0.06, 0.16], s: [1, 0.85, 0.5] }), ...face(), ...hands('#ffa03a')],
    [part(new THREE.ConeGeometry(0.2, 0.42, 12), '#ffb347', { p: [0, 0.16, 0], top: '#ff7a1a' }), part(new THREE.ConeGeometry(0.09, 0.22, 8), '#ff5a1e', { p: [0.1, 0.12, -0.02], r: [0, 0, -0.5] })],
  ],
  // 💧 맑은 물방울: 위로 갈수록 뾰족, 윗면에 반짝이는 빛 조각
  rain: () => [
    [part(ball(0.31, 14, 10), '#1f74d8', { s: [1, 0.95, 0.96], top: '#6cc4ff' }), part(ball(0.18, 10, 7), '#bfe9ff', { p: [0, -0.08, 0.155], s: [1, 0.8, 0.5] }),
      part(ball(0.05, 7, 5), '#ffffff', { p: [-0.15, 0.19, 0.17], s: [1.2, 0.7, 0.6], r: [0, 0, 0.6] }), ...face({ ink: '#12233f', cheek: '#ff9db8' }), ...hands('#3f97ee'),
      part(ball(0.05, 7, 5), '#8fd6ff', { p: [0.36, 0.22, 0], s: [0.8, 1.15, 0.8] })],
    [part(new THREE.ConeGeometry(0.225, 0.42, 14), '#62bcfb', { p: [0, 0.145, 0], top: '#b5e6ff' })],
  ],
  // ❄️ 하얀 눈뭉치 얼굴 + 등 뒤에서 천천히 도는 커다란 눈 결정
  snow: () => {
    const arms = [];
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3, at = (d, o = 0) => [Math.cos(a) * d - Math.sin(a) * o, Math.sin(a) * d + Math.cos(a) * o, 0];
      arms.push(part(new THREE.BoxGeometry(0.34, 0.06, 0.05), '#cfe6ff', { p: at(0.36), r: [0, 0, a] }));
      for (const d of [0.36, 0.47]) for (const s of [-1, 1]) arms.push(part(new THREE.BoxGeometry(0.14 - (d - 0.36) * 0.4, 0.045, 0.045), '#e8f4ff', { p: at(d + 0.035, s * 0.045), r: [0, 0, a + s * 0.9] }));
      arms.push(part(new THREE.OctahedronGeometry(0.045), '#ffffff', { p: at(0.55) }));
    }
    return [[part(ball(0.28, 14, 10), '#b9d3f2', { top: '#ffffff' }), ...face({ z: 0.245, ink: '#26314e', cheek: '#ff9fb5' }), ...hands('#e4f0ff')], arms];
  },
  // 🎅 빨간 옷 · 흰 수염 · 방울 달린 모자
  christmas: () => [
    [part(ball(0.31, 14, 10), '#b3161c', { p: [0, -0.03, 0], s: [1, 0.95, 0.95], top: '#e23a35' }), part(ball(0.25, 14, 9), '#ffdcc0', { p: [0, 0.04, 0.125], s: [0.98, 0.86, 0.76] }),
      part(ball(0.2, 14, 9), '#f4f4f6', { p: [0, -0.13, 0.15], s: [1.12, 0.78, 0.72] }), part(ball(0.11, 10, 7), '#ffffff', { p: [0, -0.26, 0.19] }), // 풍성한 수염 한 덩어리
      ...face({ z: 0.288, y: 0.05, mouth: false }), part(ball(0.04, 8, 6), '#ff7a6b', { p: [0, 0.045, 0.325] }), part(ball(0.055, 8, 5), '#ffffff', { p: [-0.048, -0.012, 0.315], s: [1.2, 0.5, 0.6], r: [0, 0, 0.3] }), part(ball(0.055, 8, 5), '#ffffff', { p: [0.048, -0.012, 0.315], s: [1.2, 0.5, 0.6], r: [0, 0, -0.3] }),
      ...hands('#ffffff')],
    [part(new THREE.TorusGeometry(0.2, 0.06, 7, 14), '#ffffff', { r: [Math.PI / 2, 0, 0], p: [0, -0.005, 0] }), part(new THREE.ConeGeometry(0.2, 0.38, 12), '#e23a35', { p: [0.02, 0.18, 0], r: [0, 0, -0.14], top: '#c01a20' }), part(ball(0.075, 8, 6), '#ffffff', { p: [0.06, 0.38, 0] })],
  ],
};

export function createSprites(scene0) {
  const N = SPRITES.length;
  const scene = new THREE.Group(); // 한 묶음: 아레나에서 캠핑장을 통째로 숨길 때(hideCamp) 함께 숨지 않게 표시해 둔다
  scene.userData.character = true;
  scene0.add(scene);
  // 정점 색 그대로 스스로 빛나는 툰 재질 (밤에도 또렷하게)
  const mat = toon('#ffffff', { vertexColors: true, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.8 });
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb;'); };
  mat.customProgramCacheKey = () => 'sprite-vglow';
  const geos = {};
  const geoOf = (k) => (geos[k] ||= SHAPES[k]().map((ps) => mergeGeometries(ps)));
  const inst = (geo, m, order = 0) => { const o = new THREE.InstancedMesh(geo, m, N); o.frustumCulled = false; o.renderOrder = order; o.userData.ds = 'sprite'; scene.add(tag(o, 'sprite')); return o; };
  const bodyM = inst(geoOf('clear')[0], mat), topM = inst(geoOf('clear')[1], mat);
  const haloMat = new THREE.MeshBasicMaterial({ map: radialTexture(), color: '#ff9a3c', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
  const haloM = inst(new THREE.PlaneGeometry(1.5, 1.5), haloMat, 2);
  const shadow = new THREE.CircleGeometry(0.28, 14); shadow.rotateX(-Math.PI / 2);
  const shadowM = inst(shadow, new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false }), 1);
  let kind = SPRITE_KINDS.clear;

  const list = SPRITES.map((s) => ({ s, hp: WAND.hp, back: 0, hitT: 9, poofT: 9, spawnT: 9, wasDead: false, shown: false, ry: 0, pos: { x: s.x, z: s.z }, phase: Math.random() * 6, bar: null }));
  const byId = new Map(list.map((e) => [e.s.id, e]));
  /** ❤️ 체력 게이지: 처음 맞았을 때 만든다 (바깥 칸은 CSS2DRenderer 가 움직이고, 흔들기 효과는 안쪽 칸에만) */
  function barOf(e) {
    if (e.bar) return e.bar;
    const holder = document.createElement('div'), el = document.createElement('div');
    holder.style.pointerEvents = 'none'; el.className = 'sp-hp';
    el.innerHTML = '<span class="sp-hp-name"></span><span class="sp-hp-bar"><i></i></span>';
    holder.appendChild(el);
    const o = new CSS2DObject(holder); o.visible = false; scene.add(o);
    e.bar = { o, el, name: el.querySelector('.sp-hp-name'), fill: el.querySelector('i') };
    e.bar.name.textContent = `${kind.icon} ${kind.name}`;
    return e.bar;
  }
  const m4 = new THREE.Matrix4(), mb = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler(), v = new THREE.Vector3(), sc3 = new THREE.Vector3(), tint = new THREE.Color();

  return {
    list,
    get kind() { return kind; },
    get: (id) => byId.get(id),
    /** 날씨 · 이벤트 테마에 맞는 모습으로 */
    setTheme(theme) {
      kind = spriteKind(theme);
      const [b, t] = geoOf(kind.id);
      bodyM.geometry = b; topM.geometry = t;
      mat.emissiveIntensity = kind.glow; haloMat.color.set(kind.halo);
      for (const e of list) if (e.bar) e.bar.name.textContent = `${kind.icon} ${kind.name}`;
    },
    /** 서버가 알려 준 상태 (남은 체력 · 다시 나오는 시각) */
    set(st) { const e = byId.get(st.id); if (!e) return; e.hp = st.hp; e.back = st.back || 0; },
    hit(id) { const e = byId.get(id); if (!e) return; e.hitT = 0; const { el } = barOf(e); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); },
    poof(id) { const e = byId.get(id); if (e) e.poofT = 0; },
    alive: (e, now) => !e.back || now >= e.back,
    update(dt, { now, zone, camera, me, hide = false }) {
      const cp = camera.position;
      let n = 0;
      for (const e of list) {
        const here0 = e.s.zone === zone;
        e.poofT += dt; e.hitT += dt; e.spawnT += dt;
        const alive = !e.back || now >= e.back;
        if (alive && e.wasDead) e.spawnT = 0; // 새 도깨비가 뿅!
        e.wasDead = !alive;
        if (!here0) { e.shown = false; if (e.bar) e.bar.o.visible = false; continue; }
        const p = spritePos(e.s, now);
        e.pos.x = p.x; e.pos.z = p.z;
        const poofing = e.poofT < 0.35;
        e.shown = !hide && (p.x - cp.x) ** 2 + (p.z - cp.z) ** 2 < FAR * FAR && (alive || poofing);
        // 체력 게이지: 한 번 맞은 뒤부터 (체력이 다시 차면 숨긴다)
        const showBar = e.shown && alive && !poofing && e.hp < WAND.hp && !!me && Math.hypot(me.x - p.x, me.z - p.z) < 30;
        if (e.bar || showBar) {
          const B = barOf(e);
          B.o.visible = showBar; B.el.classList.toggle('on', showBar);
          if (showBar) {
            const k = Math.max(0, e.hp) / WAND.hp;
            if (e._k !== k) { e._k = k; B.fill.style.width = `${k * 100}%`; B.el.classList.toggle('low', k <= 1 / 3); }
          }
        }
        if (!e.shown) continue;
        const gy = zone === 'camp' ? hillHeight(p.x, p.z) : 0;
        if (e.bar) e.bar.o.position.set(p.x, gy + FLOAT_Y + 0.72, p.z);
        e.ry = lerpAngle(e.ry, p.ry, Math.min(1, dt * 4));
        const t = now / 1000 + e.phase;
        // 둥실둥실 + 맞으면 찌그러졌다 튀어 오르기
        let sy = 1, sxz = 1, jump = 0;
        if (e.hitT < 0.45) { const k = e.hitT / 0.45; sy = 1 - 0.35 * Math.sin(k * Math.PI); sxz = 1 + 0.25 * Math.sin(k * Math.PI); jump = 0.35 * Math.sin(Math.min(1, k * 1.4) * Math.PI); }
        let sc = 1, fade = 1;
        if (poofing) { sc = 1 + e.poofT * 3; fade = 1 - e.poofT / 0.35; } // 펑! 부풀었다가 사라진다
        else if (e.spawnT < 0.6) { const k = e.spawnT / 0.6; sc = k < 0.7 ? (k / 0.7) * 1.2 : 1.2 - ((k - 0.7) / 0.3) * 0.2; } // 뿅 나타나기
        const y = gy + FLOAT_Y + Math.sin(t * 2.4) * 0.12 + jump;
        mb.compose(v.set(p.x, y, p.z), q.setFromEuler(eu.set(0, e.ry, Math.sin(t * 1.7) * 0.12, 'YXZ')), sc3.set(sxz * sc, sy * sc, sxz * sc));
        bodyM.setMatrixAt(n, mb);
        // 머리 장식: 불꽃 · 물방울 끝은 살랑, 눈 결정은 등 뒤에서 천천히 돌고, 산타 모자는 살짝 까딱
        if (kind.id === 'snow') m4.compose(v.set(0, 0, -0.1), q.setFromEuler(eu.set(0, 0, t * 0.5, 'XYZ')), sc3.setScalar(1));
        else if (kind.id === 'christmas') m4.compose(v.set(0, 0.22, 0), q.setFromEuler(eu.set(-0.12, 0, Math.sin(t * 3.1) * 0.08, 'XYZ')), sc3.setScalar(1));
        else m4.compose(v.set(0, 0.2, 0), q.setFromEuler(eu.set(0, 0, Math.sin(t * 3.1) * 0.18, 'XYZ')), sc3.set(1 + Math.sin(t * 9) * 0.08, 1 + Math.sin(t * 7.3 + 1) * 0.15, 1));
        topM.setMatrixAt(n, m4.premultiply(mb));
        haloM.setMatrixAt(n, m4.compose(v.set(p.x, y, p.z), camera.quaternion, sc3.setScalar(sc)));
        haloM.setColorAt(n, tint.setScalar((kind.haloK + Math.sin(t * 5) * 0.08) * 2 * fade));
        shadowM.setMatrixAt(n, m4.compose(v.set(p.x, gy + 0.035, p.z), q.identity(), sc3.setScalar(1 - Math.sin(t * 2.4) * 0.12)));
        n++;
      }
      for (const o of [bodyM, topM, haloM, shadowM]) { o.count = n; o.visible = n > 0; o.instanceMatrix.needsUpdate = true; }
      if (haloM.instanceColor) haloM.instanceColor.needsUpdate = true;
    },
    /** 🎯 원거리: 사거리 안에서 dirs 방향(앞의 것부터 ±63°)에 있는 도깨비. dirs 가 비었거나 그쪽에 없으면 어느 쪽이든 가장 가까운 도깨비 */
    aim(me, zone, now, range, dirs) {
      const near = [];
      for (const e of list) {
        if (e.s.zone !== zone || (e.back && now < e.back) || !e.shown) continue;
        const dx = e.pos.x - me.x, dz = e.pos.z - me.z, d = Math.hypot(dx, dz);
        if (d <= range) near.push({ e, d, a: Math.atan2(dx, dz) });
      }
      const pick = (score) => { let best = null, bs = Infinity; for (const o of near) { const s = score(o); if (s < bs) { bs = s; best = o; } } return best; };
      for (const dir of dirs) {
        const hit = pick((o) => { const da = Math.abs(Math.atan2(Math.sin(o.a - dir), Math.cos(o.a - dir))); return da > 1.1 ? Infinity : da * 20 + o.d; });
        if (hit) return hit;
      }
      return pick((o) => o.d);
    },
    /** 톡 칠 수 있는 가장 가까운 도깨비 */
    nearest(me, zone, now, reach = 2.4) {
      let best = null, bd = reach;
      for (const e of list) {
        if (e.s.zone !== zone || (e.back && now < e.back)) continue;
        const d = Math.hypot(me.x - e.pos.x, me.z - e.pos.z);
        if (d < bd) { bd = d; best = e; }
      }
      return best && { e: best, d: bd };
    },
  };
}

function lerpAngle(a, b, t) { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * t; }
