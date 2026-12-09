// 🏮 하랑의 등불 매대 (v1.34): 캠핑장 호수 나루터 잔교 들머리. 종이 등이 주렁주렁 달린 장대 + 등불 바구니 + 팻말
import * as THREE from 'three';
import { toon, radialTexture, textTexture } from './toon.js';
import { tag } from './ds/tag.js';

const M4 = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
function inst(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((o, i) => {
    E.set(o.rx || 0, o.ry || 0, o.rz || 0); Q.setFromEuler(E);
    if (typeof o.s === 'number') S.setScalar(o.s); else S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1);
    m.setMatrixAt(i, M4.compose(P.set(o.x, o.y ?? 0, o.z), Q, S));
    if (o.color) m.setColorAt(i, new THREE.Color(o.color));
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
  return m;
}

/** 🏮 하랑의 등불 매대 : 종이 등이 주렁주렁 달린 장대 + 등불 바구니 + 팻말. 그룹 원점 = 장대 밑, 팔은 -x 쪽 */
export function makeLanternStall() {
  const g = new THREE.Group(), woodD = toon('#6b4a30');
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), woodD); pole.position.set(0, 1.3, 0); g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.06), woodD); arm.position.set(-0.6, 2.45, 0); g.add(arm);
  const paper = toon('#f6ead2', { emissive: new THREE.Color('#ff9a40'), emissiveIntensity: 0.55 });
  const hang = [];
  for (const [ox, oy, s0] of [[-1.15, 2.05, 1], [-0.7, 2.12, 0.85], [-0.25, 2.02, 1.05], [0.0, 1.55, 0.8]]) hang.push({ x: ox, y: oy, z: 0, s: s0 });
  const hm = inst(new THREE.CylinderGeometry(0.17, 0.14, 0.36, 10), paper, hang); g.add(hm);
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.32, 12, 1, true), toon('#9a6d3e', { side: THREE.DoubleSide })); basket.position.set(0.05, 0.16, 0.55); g.add(basket);
  for (const [ox, oz] of [[-0.1, 0.48], [0.14, 0.62], [0.02, 0.7]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.26, 8), paper); l.position.set(ox, 0.36, oz); g.add(l); }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.5), new THREE.MeshBasicMaterial({ map: textTexture('🏮 등불 🪙1 · 하랑', { w: 576, h: 152, size: 54 }), side: THREE.DoubleSide }));
  sign.position.set(-0.3, 2.8, 0); g.add(sign);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: radialTexture(), color: '#ffb468', transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(-0.6, 0.05, 0.8); pool.renderOrder = 1; g.add(pool);
  g.traverse((o) => { if (o.isMesh) tag(o, 'lantern-stall'); });
  return { group: g, update: (t) => { hm.rotation.z = Math.sin(t * 0.9) * 0.015; }, colliders: [[0, 0, 0.25], [0.05, 0.55, 0.35]] };
}
