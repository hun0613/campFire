// ⚡ 먼 소품 숨기기 (v1.34): 카메라에서 멀리 있는 작은 소품(TV · 캠핑 의자 · 화로 돌 · 화분 · 이정표 …)은 그리지 않는다
// - 윈도우 크롬(ANGLE · D3D11)은 「그리기 한 번」의 비용이 맥보다 훨씬 커서, 작은 부품이 많으면 그 수만으로 버벅인다
// - visible 은 다른 코드(테마 · 텐트 · 불)가 만지므로 건드리지 않고 layers 로만 끈다 (그림자 · 클릭 판정도 같이 빠진다)
// - 0.25초에 한 번, 경계에서 깜빡이지 않게 4m 여유를 둔다
import * as THREE from 'three';

const V = new THREE.Vector3();
export class DetailCull {
  constructor() { this.list = []; this.t = 0; }
  /** obj 아래 그려지는 것들을 dist(m) 밖이면 숨긴다. noShadow: 그림자도 그리지 않는다 (작은 소품) */
  add(obj, dist, { noShadow = false } = {}) {
    const parts = [];
    obj.traverse((o) => {
      if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return;
      parts.push({ o, mask: o.layers.mask });
      if (noShadow) o.castShadow = false;
    });
    if (!parts.length) return;
    obj.updateWorldMatrix(true, false);
    const p = obj.getWorldPosition(V);
    this.list.push({ x: p.x, z: p.z, d2: dist * dist, d2o: (dist + 4) ** 2, parts, far: false });
  }
  update(dt, cam) {
    if ((this.t -= dt) > 0) return;
    this.t = 0.25;
    for (const e of this.list) {
      const d2 = (cam.x - e.x) ** 2 + (cam.z - e.z) ** 2;
      const far = e.far ? d2 > e.d2 : d2 > e.d2o;
      if (far === e.far) continue;
      e.far = far;
      for (const p of e.parts) p.o.layers.mask = far ? 0 : p.mask;
    }
  }
  /** 모두 보이게 (점검용) */
  showAll() { for (const e of this.list) { e.far = false; for (const p of e.parts) p.o.layers.mask = p.mask; } }
}
