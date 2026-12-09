// 🏮 호수 하늘 풍등 (v1.34): 캠퍼가 날린 소원 등불과 별개로, 호수 위 하늘을 늘 가득 채운 등불
// - 물 위 낮은 곳에서 천천히 떠올라 바람 따라 흐르다 높은 하늘에서 스르르 녹아 사라지고, 다시 물 위에서 떠오른다
// - 몸통 하나(InstancedMesh) + 불빛 번짐 하나(Points) = 그리는 횟수 2번. 화질이 낮으면 수를 줄인다
// - 일렁임은 셰이더에서 (등마다 박자가 다르게)
import * as THREE from 'three';
import { LAKE } from '../shared/config.js';

const MAX = 140;
const PAPER = ['#ffb070', '#ff9a5a', '#ffc080', '#ff8a50', '#ffb888', '#ffa060'];

function lanternGeo() {
  // 소원 등불과 같은 옆모습을 작게 (아래 테가 좁고 위로 살짝 넓어지는 한지 등)
  const prof = [[0.15, -0.26], [0.165, -0.12], [0.18, 0.04], [0.19, 0.15], [0.182, 0.21], [0.16, 0.245], [0.1, 0.262], [0, 0.266]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 10);
  const h = [], pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) h.push(Math.min(1, Math.max(0, (pos.getY(i) + 0.26) / 0.526)));
  g.setAttribute('h', new THREE.Float32BufferAttribute(h, 1));
  return g;
}

export class SkyLanterns {
  constructor(scene, count = MAX) {
    this.n = Math.min(MAX, count);
    const seeds = new Float32Array(MAX), tints = new Float32Array(MAX * 3);
    const c = new THREE.Color();
    this.L = [];
    for (let i = 0; i < MAX; i++) {
      const s = Math.random();
      seeds[i] = s * 100;
      c.set(PAPER[i % PAPER.length]); tints.set([c.r, c.g, c.b], i * 3);
      this.L.push(this.spawn({ seed: s * 100 }, true));
    }
    const geo = lanternGeo();
    geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
    geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tints, 3));
    this.uTime = { value: 0 };
    this.uFade = { value: 1 };
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.uTime, uFade: this.uFade },
      vertexShader: `attribute float aSeed; attribute vec3 aTint; attribute float h;
        uniform float uTime; varying float vH; varying vec3 vTint; varying float vFl; varying float vA;
        void main() {
          vH = h; vTint = aTint;
          vFl = 0.82 + 0.1 * sin(uTime * 7.0 + aSeed) + 0.08 * sin(uTime * 12.3 + aSeed * 1.7);
          vA = instanceMatrix[1][1] > 0.001 ? 1.0 : 0.0;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      // 아래(불 가까이)는 하얀 노랑으로 밝고, 위로 갈수록 한지 색이 짙어진다
      fragmentShader: `uniform float uFade; varying float vH; varying vec3 vTint; varying float vFl; varying float vA;
        void main() {
          vec3 lo = vec3(1.0, 0.78, 0.4), hi = vTint * vec3(0.95, 0.42, 0.18);
          vec3 c = mix(lo, hi, smoothstep(0.0, 0.9, vH)) * vFl * 1.1;
          gl_FragColor = vec4(c, 0.93 * uFade * vA);
        }`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.userData.ds = 'sky-lanterns';

    // 불빛 번짐: 점 하나에 둥근 빛 (멀수록 작게)
    const pg = new THREE.BufferGeometry();
    this.pos = new Float32Array(MAX * 3); this.glow = new Float32Array(MAX);
    pg.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    pg.setAttribute('aGlow', new THREE.BufferAttribute(this.glow, 1).setUsage(THREE.DynamicDrawUsage));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    pg.setDrawRange(0, this.n);
    this.pmat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.uTime, uFade: this.uFade, uScale: { value: 400 } },
      vertexShader: `attribute float aGlow; attribute float aSeed; uniform float uTime; uniform float uScale; varying float vG;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vG = aGlow * (0.85 + 0.15 * sin(uTime * 7.0 + aSeed));
          gl_PointSize = clamp(uScale * 1.1 / -mv.z, 0.0, 60.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform float uFade; varying float vG;
        void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float a = pow(max(0.0, 1.0 - r), 2.4); gl_FragColor = vec4(vec3(1.0, 0.5, 0.15) * a * vG * 0.7 * uFade, 1.0); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(pg, this.pmat);
    this.points.frustumCulled = false;
    this.root = new THREE.Group();
    this.root.add(this.mesh, this.points);
    scene.add(this.root);
    this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.v = new THREE.Vector3(); this.sc = new THREE.Vector3();
  }

  /** 등 하나를 호수 위 낮은 곳에 새로 띄운다. first: 처음엔 하늘 곳곳에 흩어 둔다 */
  spawn(L, first = false) {
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 0.95;
    L.x = LAKE.x + Math.cos(a) * LAKE.rx * r;
    L.z = LAKE.z + Math.sin(a) * LAKE.rz * r;
    L.life = 70 + Math.random() * 60; // 초
    L.t = first ? Math.random() * L.life : 0;
    L.y0 = 1.2 + Math.random() * 2.5;
    L.rise = 0.22 + Math.random() * 0.2; // 초당 떠오르는 높이
    L.size = 1.0 + Math.random() * 0.6;
    L.ph = Math.random() * 6.28;
    return L;
  }

  setCount(n) { this.n = Math.max(0, Math.min(MAX, n | 0)); this.mesh.count = this.n; this.points.geometry.setDrawRange(0, this.n); }

  update(dt, show, pxScale = 400) {
    this.root.visible = show;
    if (!show) return;
    this.uTime.value = (performance.now() / 1000) % 1000;
    this.pmat.uniforms.uScale.value = pxScale;
    const wind = 0.35; // 남동쪽으로 천천히 흐른다
    for (let i = 0; i < this.n; i++) {
      const L = this.L[i];
      L.t += dt;
      if (L.t > L.life) this.spawn(L);
      const t = L.t;
      const x = L.x + t * wind * 0.6 + Math.sin(t * 0.21 + L.ph) * 1.2;
      const z = L.z + t * wind * 0.3 + Math.cos(t * 0.17 + L.ph) * 1.0;
      const y = L.y0 + t * L.rise + Math.sin(t * 0.5 + L.ph) * 0.15;
      const k = Math.min(1, t / 4) * Math.min(1, (L.life - t) / 12); // 떠오를 땐 켜지고, 높이 가면 녹아 사라진다
      const s = L.size * Math.max(0.001, k);
      this.e.set(Math.sin(t * 0.7 + L.ph) * 0.06, t * 0.1 + L.ph, Math.cos(t * 0.6 + L.ph) * 0.06);
      this.q.setFromEuler(this.e);
      this.m.compose(this.v.set(x, y, z), this.q, this.sc.set(s, s, s));
      this.mesh.setMatrixAt(i, this.m);
      this.pos[i * 3] = x; this.pos[i * 3 + 1] = y - 0.05 * L.size; this.pos[i * 3 + 2] = z;
      this.glow[i] = k * L.size;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.aGlow.needsUpdate = true;
  }
}
