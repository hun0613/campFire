// 🧱 굽기 (v1.31): 움직이지 않는 부품들을 재질별로 하나의 덩어리로 합쳐 그리기 횟수를 줄인다. 모습은 그대로
// - 재질은 새로 만들지 않고 그대로 쓴다 (테마 · 불빛처럼 재질 색을 바꾸는 코드가 그대로 동작)
// - 움직이거나, 숨기거나, 코드에서 따로 만지는 물체는 skip 으로 넘긴다 (그 아래 물체까지 그대로 둔다)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const KEEP = ['position', 'normal', 'uv'];
export function bakeStatic(root, skip = []) {
  const no = new Set(skip.flat().filter(Boolean)), bins = new Map();
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), m = new THREE.Matrix4();
  (function walk(o) {
    for (const c of o.children) {
      if (no.has(c) || !c.visible) continue;
      if (c.isMesh && !c.isInstancedMesh && !c.isSkinnedMesh && !Array.isArray(c.material) && c.material.visible && !c.material.transparent && !c.children.length && c.geometry.attributes.uv
        && m.multiplyMatrices(inv, c.matrixWorld).determinant() > 0) { // 좌우로 뒤집힌 물체 · 투명한 물체는 그대로
        const key = [c.material.uuid, c.castShadow, c.receiveShadow, c.renderOrder, c.frustumCulled].join();
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push([c, m.clone()]);
      }
      walk(c);
    }
  })(root);
  for (const list of bins.values()) {
    if (list.length < 2) continue;
    const geos = list.map(([c, mx]) => {
      const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
      g.morphAttributes = {}; g.clearGroups();
      return g.applyMatrix4(mx);
    });
    const a = list[0][0], o = new THREE.Mesh(mergeGeometries(geos), a.material);
    geos.forEach((g) => g.dispose());
    o.castShadow = a.castShadow; o.receiveShadow = a.receiveShadow; o.renderOrder = a.renderOrder; o.frustumCulled = a.frustumCulled;
    for (const [c] of list) c.removeFromParent();
    root.add(o);
  }
  return root;
}
