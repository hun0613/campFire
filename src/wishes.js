// 🏮 소원 등불 (v1.34): 넓은 호수(배 위 · 호숫가)에서 캠퍼가 직접 글씨를 적어 날린 종이 등
// - 등 둘레 앞 · 뒤 두 곳에 글씨가 적혀 있다 (가까이 보면 읽힌다). 「나만 읽기」 등불은 다른 사람에겐 빈 한지 + ✦ 무늬
// - 손에 들고 있다가 천천히 떠올라 바람 따라 물 위 하늘로, 약 2분 반 뒤 녹아 사라진다 (자리: shared/config.js wishPos)
// - 화면을 눌러 등불을 고르면 글씨를 크게 읽을 수 있다 (main.js)
import * as THREE from 'three';
import { radialTexture } from './toon.js';
import { WISH, wishPos } from '../shared/config.js';

const GEO = (() => {
  // 옆모습: 아래 테(조금 좁음) → 위로 살짝 넓어지다 → 둥근 어깨 → 평평한 머리 (effects.js 풍등과 같은 모양, 크게)
  const K = 1.85;
  const prof = [[0.15, -0.26], [0.165, -0.12], [0.18, 0.04], [0.19, 0.15], [0.182, 0.21], [0.16, 0.245], [0.1, 0.262], [0, 0.266]].map(([r, y]) => new THREE.Vector2(r * K, y * K));
  const body = new THREE.LatheGeometry(prof, 18);
  const col = [], pos = body.attributes.position, c = new THREE.Color();
  const lo = new THREE.Color('#fff1d0'), hi = new THREE.Color('#c98a55');
  for (let i = 0; i < pos.count; i++) { const k = Math.min(1, Math.max(0, (pos.getY(i) / K + 0.26) / 0.526)); /* 맨 아래가 -0.0000001 이 되면 pow 가 NaN → 검게 그려진다 */ c.copy(lo).lerp(hi, Math.pow(k, 1.4)); col.push(c.r, c.g, c.b); }
  body.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const band = new THREE.CylinderGeometry(0.36, 0.318, 0.46, 24, 1, true); // 글씨 띠 (몸통 가운데, 살짝 바깥)
  band.translate(0, 0.02, 0);
  return {
    body, band,
    rim: new THREE.TorusGeometry(0.15 * K, 0.012, 4, 18),
    flame: (() => { const a = new THREE.PlaneGeometry(0.46, 0.62), b = a.clone(); b.rotateY(Math.PI / 2); const g = new THREE.BufferGeometry(); // 십자로 겹친 두 장 (어느 쪽에서 봐도 불꽃)
      for (const k of ['position', 'uv']) g.setAttribute(k, new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], k === 'uv' ? 2 : 3));
      g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + 4)]); g.translate(0, 0.27, 0); return g; })(),
    rimMat: new THREE.MeshBasicMaterial({ color: '#3a2418' }),
    // 🔥 장작불처럼 일렁이는 불꽃: 아래는 하얀 노랑 → 주황 → 끝은 붉게, 바람에 흔들리고 숨 쉬듯 커졌다 작아진다 (등마다 박자가 다르게)
    flameMat: new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; varying float vSeed;
        void main() { vUv = uv; vSeed = modelMatrix[3].x * 1.7 + modelMatrix[3].z * 0.9; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying float vSeed;
        void main() {
          float t = uTime, y = vUv.y;
          float sway = (sin(y * 7.0 - t * 9.0 + vSeed) * 0.07 + sin(t * 3.1 + vSeed * 2.0) * 0.05) * y;
          float x = vUv.x - 0.5 - sway;
          float breathe = 0.82 + 0.1 * sin(t * 11.0 + vSeed * 3.0) + 0.08 * sin(t * 17.3 + vSeed);
          float w = 0.48 * pow(max(0.0, 1.0 - y / breathe), 0.65) * smoothstep(-0.08, 0.2, y);
          float d = abs(x) / max(w, 0.001);
          float a = smoothstep(1.0, 0.3, d) * smoothstep(breathe, breathe * 0.7, y);
          vec3 c = mix(vec3(1.0, 0.82, 0.45), vec3(1.0, 0.5, 0.12), smoothstep(0.0, 0.55, d * 0.7 + y * 0.9)); // 속은 노랑 → 주황 → 끝은 붉게
          c = mix(c, vec3(0.75, 0.16, 0.04), smoothstep(0.45, 0.95, y / breathe));
          float tongue = 0.75 + 0.25 * sin(y * 14.0 - t * 16.0 + vSeed * 5.0); // 위로 핥고 올라가는 불 혀
          gl_FragColor = vec4(c * a * tongue * 1.05, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }),
  };
})();

/** 줄 나누기: 띄어쓰기에서 먼저, 너무 길면 글자 단위로 */
function wrap(g, text, maxW) {
  const out = []; let line = '';
  for (const word of text.split(' ')) {
    const tryLine = line ? `${line} ${word}` : word;
    if (g.measureText(tryLine).width <= maxW) { line = tryLine; continue; }
    if (line) out.push(line);
    line = '';
    for (const ch of word) { if (g.measureText(line + ch).width > maxW && line) { out.push(line); line = ch; } else line += ch; }
  }
  if (line) out.push(line);
  return out;
}

/** ✏️ 그림 그리기: 종이 칸(WISH.draw w × h) 좌표의 획을 상자(x, y, w, h) 안에 비율 그대로 가운데 맞춰 */
export function paintDrawing(g, draw, x, y, w, h) {
  if (!draw?.length) return;
  const D = WISH.draw, k = Math.min(w / D.w, h / D.h), ox = x + (w - D.w * k) / 2, oy = y + (h - D.h * k) / 2;
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  for (const st of draw) {
    g.strokeStyle = WISH.inks[st[0]] || WISH.inks[0]; g.lineWidth = Math.max(1, (WISH.widths[st[1]] || 3) * k);
    g.beginPath(); g.moveTo(ox + st[2] * k, oy + st[3] * k);
    for (let i = 4; i + 1 < st.length; i += 2) g.lineTo(ox + st[i] * k, oy + st[i + 1] * k);
    if (st.length <= 6) g.lineTo(ox + st[2] * k + 0.01, oy + st[3] * k); // 콕 찍은 점
    g.stroke();
  }
  g.restore();
}

/** 글씨 띠 그림: 앞 · 뒤 (가로 반씩)에 같은 그림 · 글씨. 둘 다 비면 ✦ 무늬. 그림이 있으면 위에 그림, 아래에 글씨 */
function drawBand(cv, vis) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, text = vis?.text || '', draw = vis?.draw || [];
  g.clearRect(0, 0, W, H);
  for (const cx of [W * 0.25, W * 0.75]) {
    if (!text && !draw.length) {
      g.fillStyle = 'rgba(150, 80, 40, 0.55)'; g.font = `${H * 0.3}px Moneygraphy, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('✦', cx, H * 0.5);
      continue;
    }
    const bw = W * 0.44, top = H * 0.04;
    let th = H * 0.92; // 글씨 칸 높이
    if (draw.length) { const dh = text ? H * 0.6 : H * 0.92; paintDrawing(g, draw, cx - bw / 2, top, bw, dh); th = H * 0.92 - dh; }
    if (!text) continue;
    const y1 = H * 0.96 - th; // 글씨 칸 위
    let size = Math.min(H * 0.3, th * 0.8), lines;
    for (;;) { g.font = `${size}px Moneygraphy, sans-serif`; lines = wrap(g, text, W * 0.42); if (lines.length * size * 1.15 <= th || size < H * 0.1) break; size *= 0.9; }
    g.fillStyle = '#5a2e14'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lh = size * 1.15, y0 = y1 + th / 2 - ((lines.length - 1) * lh) / 2;
    lines.forEach((l, i) => g.fillText(l, cx, y0 + i * lh));
  }
}

export class Wishes {
  constructor(scene) {
    this.root = new THREE.Group();
    this.root.userData.ds = 'wishes';
    scene.add(this.root);
    this.map = new Map(); // id → { w, g, body, mats, tex, seed }
    this.hits = [];
    this.halo = radialTexture();
    this.coreMat = new THREE.SpriteMaterial({ map: this.halo, color: '#ff8a30', transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
    document.fonts?.load('40px Moneygraphy').then(() => { for (const L of this.map.values()) { drawBand(L.cv, L.vis); L.tex.needsUpdate = true; } }).catch(() => {});
  }

  /** 등불 하나 띄우기. vis: 보여 줄 { text, draw } (둘 다 비면 읽을 수 없는 등불) */
  add(w, vis) {
    if (this.map.has(w.id)) return;
    const tint = new THREE.Color(WISH.colors[w.color] || WISH.colors[0]);
    const base = tint.clone().multiplyScalar(0.92); // v1.34: 덜 눈부시게 (불꽃이 일렁이는 만큼만 밝아졌다 어두워진다)
    const bodyMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: base.clone(), transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 168;
    drawBand(cv, vis);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const bandMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.FrontSide });
    const haloMat = new THREE.SpriteMaterial({ map: this.halo, color: tint.clone().lerp(new THREE.Color('#ff9a40'), 0.7), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
    const g = new THREE.Group();
    const body = new THREE.Mesh(GEO.body, bodyMat);
    const band = new THREE.Mesh(GEO.band, bandMat); band.renderOrder = 2;
    const rim = new THREE.Mesh(GEO.rim, GEO.rimMat); rim.rotation.x = Math.PI / 2; rim.position.y = -0.48;
    const flame = new THREE.Mesh(GEO.flame, GEO.flameMat); flame.position.y = -0.5; flame.renderOrder = 3; // 한지 너머로 비쳐 보인다
    const halo = new THREE.Sprite(haloMat); halo.scale.setScalar(1.9); halo.position.y = -0.2;
    const core = new THREE.Sprite(this.coreMat); core.position.y = -0.3; core.scale.setScalar(0.9); core.renderOrder = 3; // 🔥 한지 속에서 일렁이는 불빛
    g.add(body, band, rim, flame, halo, core);
    body.userData.wish = w.id;
    this.root.add(g);
    this.map.set(w.id, { w, g, body, flame, core, base, mats: [bodyMat, bandMat, haloMat], tex, cv, vis, seed: (w.id * 2.399) % 6.28 });
    this.hits.push(body);
  }
  remove(id) {
    const L = this.map.get(id);
    if (!L) return;
    L.g.removeFromParent();
    for (const m of L.mats) m.dispose();
    L.tex.dispose();
    this.map.delete(id);
    this.hits = this.hits.filter((h) => h !== L.body);
  }
  /** 보이는 글씨 · 그림 바꾸기 (차단 · 차단 풀기) */
  setVis(id, vis) { const L = this.map.get(id); if (!L) return; L.vis = vis; drawBand(L.cv, vis); L.tex.needsUpdate = true; }
  get(id) { return this.map.get(id); }

  update(now, show) {
    this.root.visible = show;
    if (show) GEO.flameMat.uniforms.uTime.value = (performance.now() / 1000) % 1000;
    for (const [id, L] of this.map) {
      const t = now - L.w.at;
      if (t > WISH.life) { this.remove(id); continue; }
      if (!show) continue;
      const p = wishPos(L.w, t, L.seed);
      L.g.position.set(p.x, p.y, p.z);
      // 글씨 한쪽이 날린 사람 뒤(카메라 쪽)를 보게 시작해서, 떠오르면 아주 천천히 돈다 (앞 · 뒤 글씨가 번갈아 보인다)
      L.g.rotation.y = L.w.ry + Math.PI / 2 + (p.lift ? (t - 2200) * 0.00012 : 0);
      L.g.rotation.z = Math.sin(t * 0.0011 + L.seed) * 0.06;
      const fadeIn = Math.min(1, t / 600), fadeOut = Math.min(1, (WISH.life - t) / 9000);
      const k = fadeIn * fadeOut;
      const fl = 0.86 + 0.08 * Math.sin(t * 0.011 + L.seed) + 0.06 * Math.sin(t * 0.0173 + L.seed * 2); // 🔥 불꽃 따라 일렁이는 밝기
      L.mats[0].opacity = 0.95 * k; L.mats[0].color.copy(L.base).multiplyScalar(fl); L.mats[1].opacity = k; L.mats[2].opacity = 0.3 * k * fl;
      L.flame.scale.setScalar(Math.max(0.001, k)); L.core.scale.setScalar(0.001 + k * (0.75 + 0.25 * fl)); // 불꽃 따라 숨 쉬는 속불
    }
  }
}
