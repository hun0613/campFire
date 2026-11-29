// 🍢 손에 드는 음식 모양 (v1.25): 푸드코트 메뉴 10가지. 작고 단순한 도형으로, 먹을수록 줄어든다
// makeFood(id) → { group, set(frac) } — frac: 남은 양 1 → 0. 기준점은 손 (음식은 손 위로 선다)
import * as THREE from 'three';
import { toon } from './toon.js';

const M = (geo, col, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, toon(col)); m.position.set(x, y, z); return m; };
const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const ball = (r) => new THREE.SphereGeometry(r, 10, 8);
const stick = (h, col = '#e8d3a8') => M(cyl(0.008, 0.008, h, 4), col, 0, h / 2);

const BUILD = {
  tteok(g) { // 떡볶이 컵: 종이컵 · 빨간 국물 · 떡 몇 개 · 꼬치
    g.add(M(cyl(0.075, 0.06, 0.13), '#fff1d8', 0, 0.065));
    const top = M(cyl(0.07, 0.07, 0.012), '#c8321f', 0, 0.125); g.add(top);
    const cakes = [0, 1, 2, 3].map((i) => { const m = M(cyl(0.016, 0.016, 0.07, 6), '#f4e2c4', -0.03 + i * 0.02, 0.135, (i % 2 ? 0.015 : -0.015)); m.rotation.z = Math.PI / 2; g.add(m); return m; });
    const s = stick(0.16); s.position.set(0.03, 0.12, 0); s.rotation.z = -0.3; g.add(s);
    return (f) => { top.position.y = 0.03 + 0.095 * f; cakes.forEach((c, i) => { c.visible = i < Math.ceil(f * 4); c.position.y = top.position.y + 0.01; }); };
  },
  skewer(g) { // 닭꼬치: 막대 + 구운 고기 다섯
    g.add(stick(0.34, '#d9b77a'));
    const ps = [0, 1, 2, 3, 4].map((i) => { const m = M(ball(0.03), i % 2 ? '#a8541f' : '#c06a2a', 0, 0.12 + i * 0.045); m.scale.set(1.1, 0.8, 1); g.add(m); return m; });
    return (f) => ps.forEach((p, i) => { p.visible = 4 - i < Math.ceil(f * 5); });
  },
  bungeo(g) { // 붕어빵 봉투: 종이 봉투 + 위로 삐져나온 붕어빵
    g.add(M(new THREE.BoxGeometry(0.12, 0.12, 0.06), '#e8d3a8', 0, 0.06));
    const fish = [0, 1, 2].map((i) => { const m = M(ball(0.035), '#d9973f', -0.03 + i * 0.03, 0.13, 0); m.scale.set(0.7, 1.4, 0.45); m.rotation.z = (i - 1) * 0.25; g.add(m); return m; });
    return (f) => fish.forEach((m, i) => { m.visible = i < Math.ceil(f * 3); });
  },
  goguma(g) { // 군고구마: 은박지에 반쯤 싼 자주색 고구마
    const body = M(ball(0.05), '#7a3b4a', 0, 0.09); body.scale.set(0.8, 1.6, 0.8); g.add(body);
    const inner = M(ball(0.042), '#f2b64a', 0, 0.15); inner.scale.set(0.85, 0.5, 0.85); g.add(inner);
    g.add(M(cyl(0.052, 0.045, 0.08, 10), '#c9ccd3', 0, 0.05));
    return (f) => { body.scale.y = 0.6 + 1.0 * f; body.position.y = 0.05 + 0.04 * f; inner.position.y = 0.06 + 0.09 * f; };
  },
  cotton(g) { // 솜사탕: 막대 + 분홍 구름
    g.add(stick(0.2));
    const fl = M(ball(0.085), '#ffc2e2', 0, 0.22); g.add(fl);
    const fl2 = M(ball(0.055), '#bfe3ff', 0.04, 0.25, 0.02); g.add(fl2);
    return (f) => { fl.scale.setScalar(0.35 + 0.65 * f); fl2.scale.setScalar(Math.max(0.01, f * 1.0)); fl2.visible = f > 0.4; };
  },
  lemonade(g) { // 레몬에이드: 투명 컵 · 노란 음료(줄어든다) · 빨대 · 레몬 조각
    const cup = new THREE.Mesh(cyl(0.05, 0.04, 0.16), toon('#e9f6ff', { transparent: true, opacity: 0.45 })); cup.position.y = 0.08; g.add(cup);
    const juice = M(cyl(0.045, 0.037, 0.14), '#f4d23e', 0, 0.07); g.add(juice);
    const st = M(cyl(0.006, 0.006, 0.2, 5), '#e2504a', 0.015, 0.16, 0); st.rotation.z = -0.15; g.add(st);
    const lem = M(cyl(0.03, 0.03, 0.008, 10), '#f4e06a', -0.045, 0.16, 0); lem.rotation.x = Math.PI / 2; g.add(lem);
    return (f) => { juice.scale.y = Math.max(0.05, f); juice.position.y = 0.01 + 0.07 * f; };
  },
  coffee(g) { // 코코아: 크림색 종이컵 · 뚜껑 · 김
    g.add(M(cyl(0.05, 0.04, 0.14), '#fff1d8', 0, 0.07));
    g.add(M(cyl(0.054, 0.054, 0.02), '#6b4a35', 0, 0.15));
    g.add(M(cyl(0.052, 0.045, 0.04), '#c9772f', 0, 0.07));
    return () => {};
  },
  hotdog(g) { // 핫도그: 막대 + 노릇한 튀김옷 + 케첩 줄
    g.add(stick(0.16, '#d9b77a'));
    const dog = M(new THREE.CapsuleGeometry(0.035, 0.13, 4, 8), '#d9973f', 0, 0.24); g.add(dog);
    const ket = M(cyl(0.006, 0.006, 0.12, 4), '#c8321f', 0, 0.25, 0.035); g.add(ket);
    return (f) => { dog.scale.y = 0.35 + 0.65 * f; dog.position.y = 0.14 + 0.1 * f; ket.scale.y = Math.max(0.05, f); ket.position.y = dog.position.y; };
  },
  potato(g) { // 회오리 감자: 긴 막대에 꼬아 꽂은 감자 고리
    g.add(stick(0.42, '#d9b77a'));
    const rings = [];
    for (let i = 0; i < 7; i++) { const r = M(new THREE.TorusGeometry(0.045, 0.014, 5, 10), '#e8b04a', 0, 0.14 + i * 0.035); r.rotation.set(Math.PI / 2 + 0.35, 0, i * 0.6); g.add(r); rings.push(r); }
    return (f) => rings.forEach((r, i) => { r.visible = 6 - i < Math.ceil(f * 7); });
  },
  pizza(g) { // 피자 한 조각: 세모 (끝부터 먹는다)
    const sl = new THREE.Group(); sl.position.y = 0.04; g.add(sl);
    const tri = new THREE.Shape(); tri.moveTo(-0.08, 0); tri.lineTo(0.08, 0); tri.lineTo(0, 0.22); tri.closePath();
    const base = new THREE.Mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.012, bevelEnabled: false }), toon('#f2c46a')); sl.add(base);
    const crust = M(cyl(0.014, 0.014, 0.17, 6), '#c9772f', 0, 0, 0.006); crust.rotation.z = Math.PI / 2; sl.add(crust);
    const pep = [[0, 0.07], [-0.03, 0.04], [0.03, 0.05], [0, 0.13]].map(([x, y]) => { const p = M(cyl(0.014, 0.014, 0.004, 8), '#c8321f', x, y, 0.016); p.rotation.x = Math.PI / 2; sl.add(p); return p; });
    return (f) => { sl.scale.y = 0.25 + 0.75 * f; pep.forEach((p, i) => { p.visible = i < Math.ceil(f * 4); }); };
  },
};

export function makeFood(id) {
  const group = new THREE.Group();
  group.userData.ds = 'food-held';
  const set = (BUILD[id] || BUILD.tteok)(group) || (() => {});
  group.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { group, set };
}
