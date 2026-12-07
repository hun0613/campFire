// 🎄 크리스마스 나무 꼬마전구 (v1.32): 나무마다 따뜻한 전구를 빽빽하게.
// 진짜 조명은 하나도 늘리지 않는다 — 점(Points) 하나로 수만 개를 한 번에 그리고, 빛 번짐(bloom)으로 빛나 보이게 한다.
// 반짝임은 셰이더에서 시간으로 계산한다 (매 프레임 CPU 일 없음).
import * as THREE from 'three';

const WARM = new THREE.Color('#ffc870');
const ACCENT = ['#ff6a5a', '#7dff9a', '#8fc8ff', '#ff9ad8', '#fff2c8'].map((c) => new THREE.Color(c));

let dotTex = null;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.34, 'rgba(255,255,255,0.95)');
  r.addColorStop(0.6, 'rgba(255,255,255,0.3)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  dotTex = new THREE.CanvasTexture(c);
  return dotTex;
}

/** 전구 자리 모으기 */
export class BulbList {
  constructor(seed = 7, density = 1) {
    this.p = []; this.c = []; this.ph = [];
    this.d = density;
    let s = seed >>> 0 || 1;
    this.r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  }
  n(k) { const v = k * this.d; return Math.floor(v) + (this.r() < v % 1 ? 1 : 0); }
  add(x, y, z) {
    const r = this.r;
    this.p.push(x, y, z);
    const col = r() < 0.1 ? ACCENT[Math.floor(r() * ACCENT.length)] : WARM;
    const k = 3.0 + r() * 1.2; // 빛 번짐이 걸리도록 1보다 밝게
    this.c.push(col.r * k, col.g * k, col.b * k);
    this.ph.push(r() * 100);
  }
  /** 원뿔 겉면 (바늘잎나무 한 층): 가운데 x,z · 바닥 높이 y0 · 반지름 r · 높이 h */
  cone(x, z, y0, r, h, k) {
    const R = this.r;
    for (let i = this.n(k); i-- > 0;) {
      const f = Math.sqrt(R()) * 0.94, a = R() * Math.PI * 2; // 아래쪽(넓은 곳)에 더 많이
      const y = y0 + h * (1 - f), rr = r * f * (1.03 + R() * 0.06);
      this.add(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr);
    }
  }
  /** 둥근 잎 덩어리 겉면 (아래쪽은 조금만) */
  blob(x, y, z, r, k) {
    const R = this.r;
    for (let i = this.n(k); i-- > 0;) {
      const u = R() * 2 - 1, v = u < -0.4 && R() < 0.6 ? -u : u, a = R() * Math.PI * 2, s = Math.sqrt(1 - v * v), rr = r * (1.02 + R() * 0.05);
      this.add(x + Math.cos(a) * s * rr, y + v * rr, z + Math.sin(a) * s * rr);
    }
  }
  /** 줄기를 감아 올라가는 줄 */
  trunk(x, z, y0, y1, r, k) {
    const n = this.n(k), turns = 2.5 + this.r() * 2, a0 = this.r() * 6.28;
    for (let i = 0; i < n; i++) { const u = i / Math.max(1, n - 1), a = a0 + u * turns * Math.PI * 2; this.add(x + Math.cos(a) * r, y0 + (y1 - y0) * u, z + Math.sin(a) * r); }
  }
}

/** 모은 자리로 점 메시를 만든다. 30m 칸으로 나눠 화면 밖 칸은 그리지 않는다 (재질 하나를 같이 쓴다). update(t) 로 반짝임 시간을 넘긴다 */
export function fairyPoints(list, { size = 0.5, cell = 30 } = {}) {
  const uTime = { value: 0 };
  const mat = new THREE.PointsMaterial({ size, map: dot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, fog: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'attribute float phase;\nuniform float uTime;\n' + sh.vertexShader
      .replace('#include <color_vertex>', '#include <color_vertex>\n  vColor.rgb *= 0.72 + 0.28 * sin(uTime * (0.9 + fract(phase * 0.37) * 2.2) + phase);')
      .replace('#include <fog_vertex>', '  gl_PointSize = max(gl_PointSize, 2.6);\n#include <fog_vertex>'); // 멀리 있는 전구도 작은 반짝임으로 남게
  };
  mat.customProgramCacheKey = () => 'fairy-lights';
  const cells = new Map();
  for (let i = 0; i < list.ph.length; i++) {
    const key = `${Math.floor(list.p[i * 3] / cell)},${Math.floor(list.p[i * 3 + 2] / cell)}`;
    let c = cells.get(key); if (!c) cells.set(key, (c = { p: [], c: [], ph: [] }));
    c.p.push(list.p[i * 3], list.p[i * 3 + 1], list.p[i * 3 + 2]); c.c.push(list.c[i * 3], list.c[i * 3 + 1], list.c[i * 3 + 2]); c.ph.push(list.ph[i]);
  }
  const group = new THREE.Group();
  for (const c of cells.values()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(c.p, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(c.c, 3));
    geo.setAttribute('phase', new THREE.Float32BufferAttribute(c.ph, 1));
    geo.computeBoundingSphere();
    const pts = new THREE.Points(geo, mat);
    pts.renderOrder = 2;
    group.add(pts);
  }
  group.userData.update = (t) => { uTime.value = t; };
  return group;
}
