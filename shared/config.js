// 서버와 클라이언트가 함께 쓰는 게임 설정 / 맵 레이아웃

export const CFG = {
  WOOD_PER_FIRE: 5,        // 모닥불 하나에 필요한 장작 수
  CHOPS_PER_WOOD: 3,       // 도끼질 몇 번에 장작 1개
  MAX_WOOD: 30,            // 손에 들 수 있는 장작 수 (패는 횟수에는 제한이 없고, 가득 차면 창고에 맡긴다)
  MAX_STORED: 300,         // 장작 창고에 맡길 수 있는 수 (기기마다 하나)
  FIRE_DURATION: 600_000,  // 모닥불 지속 시간 (ms): 장작 5개로 처음 붙였을 때
  FEED_MS: 120_000,        // 타는 중에 장작 1개를 더 넣으면 늘어나는 시간 (ms): 언제든 넣으면 10 → 12 → 14분…
  FIRE_MAX: 7_200_000,     // 장작을 더 넣어도 남은 시간은 2시간까지 (v1.21.1: 30분 → 2시간. 한 화로를 끝없이 붙잡아 두지 않게)
  BASE_POWDERS: 3,         // 루미가 장작 없이 늘 채워 주는 기본 가루 수 (가방에 이보다 적으면 여기까지 채운다)
  MAX_POWDERS: 99,         // 가루는 사실상 제한 없음. 저장 데이터가 끝없이 커지지 않게 막는 안전장치만 둔다
  SEATS_PER_PIT: 4,
  SEAT_RADIUS: 2.4,
  EFFECT_DURATION: 12_000, // 가루 효과 지속 시간 (ms)
  CHOP_COOLDOWN: 450,
  DAILY_COINS: 5,          // 매일 00시(한국 시간) 용돈: 이보다 적으면 이 수로 채운다 (v1.25: 30 리셋 → 5 채움, 모아 둔 코인은 그대로)
  SHARE_BONUS: 5,          // 💌 공유 보너스 (하루 한 번, v1.25: 10 → 5)
  LEGEND_PRICE: 3,         // 루미 상점: ✦ 특별한 가루 한 개 값 (v1.26.2: 10 → 3, 하루 용돈 5로 가루 하나 + 음식 하나)
  MAX_COINS: 999,          // 코인 최대 보유량 (v1.25: 환전 한도가 없어서 99 → 999)
  EXCHANGE_WOOD: 5,        // 💱 환전: 장작 몇 개에 코인 1개 (v1.25)
  FOOD_BITE_MS: 4000,      // 🍢 한 입 먹고 다음 입까지 (ms)
  TENT_CAP: 5,             // 글램핑 텐트 한 동에 들어갈 수 있는 사람 수
  TENT_R: 6.2,             // 글램핑 텐트 둥근 벽의 반지름 (v1.15: 안에 들어가 쉴 수 있게 3 → 6.2로 넓힘)
  TENT_INNER: 6.1,         // 텐트 중심에서 이 거리 안이면 「텐트 안」
  FESTIVAL_PRICE: 5,       // 🎤 아레나 부스: ✦ 페스티벌 가루 한 개 = 🪙5 (v1.25: 장작 10 → 코인)
};

/** 한국 시간 기준 오늘 날짜 (YYYY-MM-DD) — 코인 충전 · 공유 보너스 기준 */
export function kstDay(now = Date.now()) {
  return new Date(now + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// 울타리 안 캠핑장 (텐트 · 광장 · 장작 마당). 울타리는 이 바깥 1m에 선다
export const FENCE = { minX: -55, maxX: 55, minZ: -35, maxZ: 35 };
// 걸어 다닐 수 있는 곳: 울타리 밖 숲길(둘레길)까지 (v1.19)
export const BOUNDS = { minX: -92, maxX: 92, minZ: -80, maxZ: 70 };

// ---------------------------------------------------------------- 🌲 숲길 (둘레길)
// 울타리 출입구: 큰길 양 끝(서쪽 · 동쪽) + 네 모서리 쪽(북서 · 북동 · 남서 · 남동, v1.19.1).
// 북쪽 · 남쪽 울타리 가운데는 글램핑 텐트가 붙어 있어 텐트 줄 바깥 빈 곳에 낸다. half = 출입구 너비의 절반
// inner: 캠핑장 안쪽으로 이어지는 흙길 [x, z 시작, z 끝] (큰길 · 장작 마당 · 루미 앞까지)
export const GATES = [
  { id: 'west', x: FENCE.minX - 1, z: 0, axis: 'z', half: 2.4 },
  { id: 'east', x: FENCE.maxX + 1, z: 0, axis: 'z', half: 2.4 },
  { id: 'nw', x: -52, z: FENCE.minZ - 1, axis: 'x', half: 1.8, inner: [-52, FENCE.minZ - 1, -2] },
  { id: 'ne', x: 46, z: FENCE.minZ - 1, axis: 'x', half: 1.8, inner: [46, FENCE.minZ - 1, -15] },
  { id: 'sw', x: -52, z: FENCE.maxZ + 1, axis: 'x', half: 1.8, inner: [-52, 2, FENCE.maxZ + 1] },
  { id: 'se', x: 46, z: FENCE.maxZ + 1, axis: 'x', half: 1.8, inner: [46, 14, FENCE.maxZ + 1] },
];
/** 닫힌 Catmull-Rom 곡선 위 한 점 (u: 0 ~ 점 개수, 정수 = 그 점) */
export function curveAt(pts, u) {
  const n = pts.length, i = Math.floor(((u % n) + n) % n), t = (((u % n) + n) % n) - i;
  const P = (k) => pts[(k + n) % n], p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2), t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}
// 울타리 밖을 한 바퀴 도는 흙길 (곡선으로 잇는 점, 시계 방향). 한 바퀴 약 510m, 걸어서 2분 남짓
export const TRAIL = {
  width: 2.6,
  loop: [
    [78.4, 2.3], [81.2, -13.8], [80.1, -27.6], [77.3, -41.4], [68.3, -55.2], [53.8, -62.7], [33.6, -65.5], [11.2, -63.2], [-11.2, -66.1], [-33.6, -63.2],
    [-53.8, -63.8], [-69.4, -56.3], [-79.5, -41.4], [-82.3, -18.4], [-80.6, 4.6], [-81.8, 27.6], [-75, 48.3], [-56, 59.2], [-33.6, 56.9], [-11.2, 60.4],
    [9, 57.5], [29.1, 60.4], [51.5, 57.5], [69.4, 48.3], [79, 29.9], [80.6, 13.8],
  ],
  // 출입구에서 둘레길까지 잇는 짧은 길
  spurs: [
    [[-53, 0], [-60, 0.4], [-70, 1.6], [-80.6, 4.6]],
    [[53, 0], [60, 0.4], [70, 1.4], [78.4, 2.3]],
    [[-52, -34], [-52.3, -44], [-53, -54], [-53.8, -63.8]],
    [[46, -34], [47, -44], [49.5, -53.5], [53.8, -62.7]],
    [[-52, 34], [-52.5, 43], [-54, 51.5], [-56, 59.2]],
    [[46, 34], [47, 43], [49, 50.5], [51.5, 57.5]],
  ],
};
// 쉼터: 가까이 오면 이름 팻말이 뜬다 (r 안에 들어오면 「도착」)
export const SPOTS = [
  { id: 'bridge', x: 80.1, z: -27.6, r: 8, icon: '🌉', name: '개울 다리' },
  { id: 'lake', x: 65, z: -61, r: 10, icon: '🌙', name: '호숫가' },
  { id: 'hill', x: -68, z: -73, r: 11, icon: '🌅', name: '노을 지는 언덕' },
  { id: 'kochia', u: 7.2, r: 12, icon: '🍂', name: '억새 · 댑싸리 들판' },
  { id: 'reeds', u: 1.0, r: 10, icon: '🌾', name: '갈대밭' },
  { id: 'daisy', u: 12.8, r: 12, icon: '🌼', name: '데이지 꽃밭' },
  { id: 'cherry', u: 15.5, r: 12, icon: '🌸', name: '벚꽃길' },
  { id: 'muhly', u: 19.2, r: 12, icon: '💗', name: '핑크뮬리 들판' },
];
// 숲길 구간별 풍경 (from ~ to: TRAIL.loop 점 번호. 길 양옆 띠에 심는다). 쉼터 · 출입구 · 호수 · 언덕 자리는 비워 둔다
export const ZONES = [
  { kind: 'reed', from: 0.5, to: 1.5 },
  { kind: 'kochia', from: 5.4, to: 9.1 }, // 억새 · 댑싸리 들판 + 밧줄 울타리
  { kind: 'daisy', from: 11.7, to: 13.9 },
  { kind: 'cherry', from: 14.4, to: 16.6 },
  { kind: 'muhly', from: 16.8, to: 21.7 },
  { kind: 'daisy', from: 22.0, to: 24.5 },
  { kind: 'muhly', from: 24.7, to: 25.95 },
];
/** 구간을 따라 촘촘한 점 */
export function zonePath(z, step = 0.04) {
  const out = [];
  for (let u = z.from; u <= z.to + 1e-6; u += step) out.push(curveAt(TRAIL.loop, u));
  return out;
}
for (const sp of SPOTS) if (sp.u != null) [sp.x, sp.z] = curveAt(TRAIL.loop, sp.u);
// 노을 지는 언덕 꼭대기 흔들의자 (앉으면 하늘을 올려다본다). ry: 앉은 사람이 보는 방향
// 🌅 해가 지는 쪽: 캠핑장에서 노을 지는 언덕 너머 (북서쪽). 이쪽 하늘은 노을, 반대쪽은 해가 진 밤
export const SUNSET = (() => { const x = -0.68, z = -0.73, l = Math.hypot(x, z); return { x: x / l, z: z / l }; })();
// 노을 지는 언덕 꼭대기: 노을을 바라보는 등받이 없는 나무 벤치 하나 (한쪽 끝엔 고양이가 앉아 있다)
export const HILL_BENCH = { x: -68 - SUNSET.x * 0.4, z: -73 - SUNSET.z * 0.4, ry: Math.atan2(SUNSET.x, SUNSET.z), len: 2.6 };
// 벤치 위 자리 (벤치 방향 기준 옆으로 o 만큼): 사람 두 자리 + 고양이 자리
const benchSide = (b, o) => ({ x: b.x + Math.cos(b.ry) * o, z: b.z - Math.sin(b.ry) * o });
export const HILL_CAT = benchSide(HILL_BENCH, 0.85);
// 호숫가 데크 끝 벤치 (호수를 본다)
export const LAKE_BENCH = (() => {
  const sp = { x: 65, z: -61 }, ang = Math.atan2(-71 - sp.z, 70 - sp.x), len = 7.5;
  return { x: sp.x + Math.cos(ang) * (len - 2.6), z: sp.z + Math.sin(ang) * (len - 2.6), y: 0.3, ry: Math.atan2(Math.cos(ang), Math.sin(ang)) };
})();
// 광장 벤치 4개 (가장자리 반지름 8.6, 가운데를 본다)
export const PLAZA_BENCHES = [0.25, 0.75, 1.25, 1.75].map((k) => { const a = Math.PI * k, x = Math.cos(a) * 8.6, z = Math.sin(a) * 8.6; return { x, z, ry: Math.atan2(-x, -z) }; });
// 앉아서 쉬는 자리 (모닥불 · 텐트 소파 말고). kind: hill(노을 지는 언덕 벤치, 지평선을 본다) | bench. 앉으면 늘 1인칭
const benchSeats = (b, id, offs = [-0.5, 0.5], kind = 'bench') => offs.map((o, i) => ({ id: `${id}-${i}`, kind, ...benchSide(b, o), ry: b.ry }));
export const LOUNGE_SEATS = [
  ...benchSeats(HILL_BENCH, 'hill', [-0.85, 0.05], 'hill'), // 앉으면 노을 지는 지평선
  ...benchSeats(LAKE_BENCH, 'lake'),
  ...PLAZA_BENCHES.flatMap((b, i) => benchSeats(b, `plaza${i}`)),
];
// 억새 · 댑싸리 들판 너머 북쪽 숲 경계 밖 풍차 (노을 하늘에 실루엣으로)
export const WINDMILL = { x: -12, z: -104 };
export const LAKE = { x: 70, z: -71, rx: 10, rz: 6.5 };
export const POND = { x: 69.5, z: -28, r: 3.4 };
export const STREAM = [[72.5, -27.9], [80.1, -27.8], [88, -29.4], [100, -32.5], [116, -31]];
export const HILL = { x: -68, z: -73, r: 10, h: 2.4 };
/** 언덕 높이 (그 밖은 0) */
export function hillHeight(x, z) {
  const d = Math.hypot(x - HILL.x, z - HILL.z);
  return d >= HILL.r ? 0 : HILL.h * (Math.cos(Math.PI * d / HILL.r) + 1) / 2;
}
/** 닫힌 곡선(Catmull-Rom)을 촘촘한 점으로 (월드 · 지도에서 같이 쓴다) */
export function trailCurve(pts, closed = true, step = 1.5) {
  const out = [];
  const n = pts.length;
  const P = (i) => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const k = Math.max(2, Math.round(len / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(pts[n - 1]);
  return out;
}

// 글램핑 텐트 12동: 북쪽 6동, 남쪽 6동. 각 텐트 앞에는 화로가 있다. (모닥불은 글램핑 화로에서만 피운다)
export const TENT_XS = [-42, -28, -14, 0, 14, 28];
export const TENTS = [];
export const PITS = [];
TENT_XS.forEach((x, i) => {
  TENTS.push({ id: `n${i}`, x, z: -29.5, facing: 0, label: `북쪽 ${i + 1}번 글램핑` });        // 문이 +z(가운데)를 향함
  PITS.push({ id: `tn${i}`, x, z: -18.5, kind: 'tent', label: `북쪽 ${i + 1}번 글램핑` });
  TENTS.push({ id: `s${i}`, x, z: 29.5, facing: Math.PI, label: `남쪽 ${i + 1}번 글램핑` });   // 문이 -z를 향함
  PITS.push({ id: `ts${i}`, x, z: 18.5, kind: 'tent', label: `남쪽 ${i + 1}번 글램핑` });
});
// 동쪽 끝 「장작 마당」: 큰길 북쪽에 장작 패는 곳, 길 건너 남쪽에 루미의 가루 공방. 둘 다 서쪽(광장 쪽)을 바라본다
// (광장에서 큰길 따라 오면 두 곳의 정면이 보이고, 장작을 패고 바로 길 건너 루미에게 갈 수 있게)
export const WOODYARD = { x: 44, z: -8.5 };
export const STUMPS = [
  { x: 40, z: -11.5 },
  { x: 43.5, z: -5 },
  { x: 46.5, z: -11 },
];

// 가루 상인 NPC: face 는 공방 모형의 회전(모형은 +x 쪽이 앞), front 는 손님이 서는 방향, ry 는 루미가 바라보는 방향
export const NPC = { x: 46, z: 9, ry: -Math.PI / 2, face: Math.PI, front: { x: -1, z: 0 }, name: '루미' };
// 숨겨진 가루병 (이스터에그): 루미 공방 뒤 선반 너머 바닥. 안내 · 지도에는 나오지 않는다. 기기마다 하루 한 번 ✦ 특별한 가루
export const EGG = { x: NPC.x + 2.3, z: NPC.z - 1.0, range: 1.6 };

// 장작 창고지기 NPC: 장작 패는 곳 바로 북서쪽(광장 쪽). 창고 오두막을 등지고 남쪽(장작 마당 · 큰길 쪽)을 본다
export const KEEPER = { x: 38, z: -16.5, ry: 0, name: '보리' };

/** (x, z)가 들어가 있는 텐트 (없으면 null) */
export function tentAt(x, z) {
  for (const t of TENTS) if ((x - t.x) ** 2 + (z - t.z) ** 2 < CFG.TENT_INNER ** 2) return t;
  return null;
}
/** 텐트 안 좌표 → 월드 좌표 (텐트 모형의 회전을 따른다. 문은 안쪽 +z) */
export function tentLocal(t, lx, lz) {
  const c = Math.cos(t.facing), s = Math.sin(t.facing);
  return { x: t.x + lx * c + lz * s, z: t.z - lx * s + lz * c };
}
// 텐트 안 화로 (v1.15: 가운데 둥근 화로 + 그 위 후드 · 연통이 지붕 꼭대기로 나간다. 불을 피우면 지붕 위로 연기)
// 화로도 바깥 모닥불처럼 장작 5개를 쌓고 불을 붙여 10분 동안 탄다 (같은 규칙). 둘레에 화로를 바라보는 둥근 소파, 자리 5개
export const TENT_WH = 2.6, TENT_RH = 3.8; // 텐트 벽 높이 · 지붕 높이 (층고를 높였다)
export const STOVE_LOCAL = { x: 0, z: 0 };
export const STOVE_SEAT_R = 2.4; // 화로 가운데에서 소파 자리까지
export const STOVE_SEAT_DEG = [108, 144, 180, 216, 252]; // 문(+z)에서 잰 각도: 문 쪽은 비워 둔 C자 소파
export const STOVES = TENTS.map((t) => {
  const p = tentLocal(t, STOVE_LOCAL.x, STOVE_LOCAL.z);
  return { id: `f${t.id}`, x: p.x, z: p.z, kind: 'stove', tent: t.id, facing: t.facing, label: `${t.label} 화로` };
});

// ---------------------------------------------------------------- 🎤 불멍 아레나 (v1.23)
// 캠핑장에서 멀리 떨어진 페스티벌 무대. 광장 승강장에서 열기구를 타고 오간다 (같은 월드의 먼 자리: 캠핑장에선 안개 너머라 안 보인다)
// 무대는 북쪽(캠핑장 쪽)에서 남쪽 객석을 본다. 객석엔 늘 타는 모닥불 9곳 (앞줄 4 · 뒷줄 5), 맨 뒤 열기구 승강장 · 페스티벌 가루 부스
export const ARENA = {
  x: 0, z: 330,
  bounds: { minX: -62, maxX: 62, minZ: 304, maxZ: 372 }, // 걸어 다닐 수 있는 마당 (객석 x ±38 + 양옆 푸드코트 날개 · v1.24). 무대 위는 못 올라간다
  stage: { x: 0, z: 295, w: 30, d: 11, h: 1.6 },          // 무대 (가운데 · 너비 · 깊이 · 바닥 높이). 앞 끝은 z = 300.5
  screen: { x: 0, y: 7.4, z: 291.2, w: 14.4, h: 8.1 },     // 가운데 대형 전광판 (16:9)
  dock: { x: 0, z: 362 },                                  // 열기구 승강장 (아레나 쪽)
  booth: { x: 21, z: 356, ry: -Math.PI / 2 - 0.5 },        // ✦ 페스티벌 가루 부스 (객석 쪽을 본다)
  apply: { x: -9, z: 352, ry: Math.PI / 2 + 0.25 },       // 🎤 무대 신청 부스 (승강장에서 내리면 바로 보이는 흙길 왼쪽, 길 쪽을 본다)
  keeper: { x: -21, z: 356, ry: Math.PI / 2 + 0.5, name: '콩이' }, // 📦 아레나 창고지기 (캠핑장 장작 창고와 같은 창고, 객석 쪽을 본다)
};
export const ARENA_SEAT_DEG = [-58, -20, 20, 58]; // 객석 모닥불 의자 4개: 남쪽 반달
// 객석 불멍 스팟 17곳 (앞줄 5 · 가운데 6 · 뒷줄 6, 뒷줄 가운데는 승강장으로 가는 흙길). 캠핑장 화로와 같은 규칙: 장작 5개로 쌓고 불 붙이기 · 10분 · 장작 더 넣기
export const ARENA_PITS = [
  ...[[313, [-18, -9, 0, 9, 18]], [324, [-22.5, -13.5, -4.5, 4.5, 13.5, 22.5]], [335, [-27, -18, -9, 9, 18, 27]]]
    .flatMap(([z, xs], row) => xs.map((x) => ({ x, z, row })))
    .map((p, i) => ({ id: `a${i}`, x: p.x, z: p.z, kind: 'arena', label: `아레나 ${['앞줄', '가운데 줄', '뒷줄'][p.row]} 모닥불` })),
];
// 🍢 아레나 푸드코트 (v1.24): 객석 양옆 날개. 서쪽 = 포장마차 야식 골목, 동쪽 = 푸드트럭 줄 (가게는 바깥쪽에서 마당 가운데를 본다)
//   가운데엔 긴 공용 테이블 · 파라솔 테이블 · 전구 지붕, 객석과 잇는 입구 아치 · 분리수거함. 음식을 사고파는 규칙은 아직 없다 (정책은 나중에)
export const ARENA_FOOD = {
  stalls: ['tteok', 'skewer', 'bungeo', 'goguma', 'cotton'].map((variant, i) => ({ kind: 'stall', variant, x: -57, z: 312 + i * 10.5, ry: Math.PI / 2 })),
  trucks: ['hotdog', 'lemonade', 'coffee', 'pizza', 'potato'].map((variant, i) => ({ kind: 'truck', variant, x: 57.5, z: 312 + i * 10.5, ry: -Math.PI / 2 })),
  wings: [{ side: -1, x: -48.5, name: '🍢 야식 골목' }, { side: 1, x: 48.5, name: '🚚 푸드트럭' }], // 날개 가운데 x
  gateX: 40.2, gateZ: 331,  // 입구 아치 (객석 ↔ 날개)
};
// 🕺 무대 위에서 놀기 (v1.24): 공연이 없을 때는 무대 양옆 계단으로 올라가 춤추고 놀 수 있다 (공연 30초 전부터는 닫힌다)
//   무대 바닥 = 전광판 앞 ~ 앞 끝 (높이 1.6m), 계단 = 무대 양옆 (x 18.2 땅 → 15.6 무대 높이), 계단까지는 객석 마당에서 이어지는 옆 통로
export const STAGE_WALK = {
  deck: { minX: -15, maxX: 15, minZ: 291.9, maxZ: 300.2, h: 1.6 },
  lane: { x0: 15, x1: 20.2, minZ: 297.7 },              // 옆 통로 (|x| 15 ~ 20.2, z 297.7 ~ 마당 앞 끝)
  stair: { foot: 18.2, top: 15.6, minZ: 297.7, maxZ: 299.1 }, // 계단 (|x| 18.2 땅 → 15.6 무대 높이)
  closeLead: 30000,                                      // 공연 몇 ms 전부터 무대를 닫는지 (밴드가 걸어 들어오는 때와 같게)
};
/**
 * 아레나에서 (x, z)의 바닥 높이. 걸을 수 없는 곳이면 null
 * @param {boolean} stageOpen 무대가 열려 있는지 (공연 중 · 곧 시작이면 false: 무대 바닥 · 계단 위는 못 간다)
 */
export function arenaFloor(x, z, stageOpen = true) {
  const B = ARENA.bounds, W = STAGE_WALK;
  if (x >= B.minX && x <= B.maxX && z >= B.minZ && z <= B.maxZ) return 0;
  const ax = Math.abs(x);
  if (ax >= W.lane.x0 && ax <= W.lane.x1 && z >= W.lane.minZ && z <= B.minZ) {
    if (z > W.stair.maxZ) {
      // 몸(반지름 약 0.35m)이 계단 · 무대 옆면에 파고들지 않게, 바로 옆 땅은 벽처럼 비운다 (v1.24: 계단을 옆에서 스치듯 지나가던 문제)
      if (ax < W.lane.x0 + 0.45) return null;                                   // 무대 옆면
      if (z < W.stair.maxZ + 0.5 && ax < W.stair.foot + 0.4) return null;         // 계단 옆면
      return 0;
    }
    const h = W.deck.h * Math.min(1, Math.max(0, (W.stair.foot - ax) / (W.stair.foot - W.stair.top)));
    if (!stageOpen && h > 0.05) return null;
    return h;
  }
  const d = W.deck;
  if (stageOpen && x >= d.minX && x <= d.maxX && z >= d.minZ && z <= d.maxZ) return d.h;
  return null;
}
/** 아레나 위치 바로잡기 (서버): 무대 · 계단 · 옆 통로는 그대로, 그 밖은 마당 안으로 */
export function clampArena(p) {
  if (arenaFloor(p.x, p.z, true) != null) return;
  const B = ARENA.bounds;
  p.x = Math.min(B.maxX, Math.max(B.minX, p.x));
  p.z = Math.min(B.maxZ, Math.max(B.minZ, p.z));
}
// 🍢 푸드코트 메뉴 (v1.25): 가게마다 메뉴 하나. 가게 앞에서 E 한 번 → 코인이 빠지고 손에 든다. 비쌀수록 오래(여러 입) 먹는다
export const FOODS = {
  bungeo: { name: '붕어빵', e: '🐟', price: 2, bites: 3 },
  goguma: { name: '군고구마', e: '🍠', price: 2, bites: 3 },
  cotton: { name: '솜사탕', e: '🍭', price: 2, bites: 3 },
  lemonade: { name: '레몬에이드', e: '🍋', price: 2, bites: 3, drink: true },
  coffee: { name: '따끈한 코코아', e: '☕', price: 2, bites: 3, drink: true },
  tteok: { name: '떡볶이', e: '🍢', price: 3, bites: 5 },
  skewer: { name: '닭꼬치', e: '🍗', price: 3, bites: 5 },
  hotdog: { name: '핫도그', e: '🌭', price: 3, bites: 5 },
  potato: { name: '회오리 감자', e: '🍟', price: 3, bites: 5 },
  pizza: { name: '피자 한 조각', e: '🍕', price: 4, bites: 7 },
};
const toWorldXZ = (o, lx, lz) => ({ x: o.x + lx * Math.cos(o.ry) + lz * Math.sin(o.ry), z: o.z - lx * Math.sin(o.ry) + lz * Math.cos(o.ry) });
/** 가게: 메뉴 id(=가게 모양 variant) · 사는 자리(buy, 판매창 앞) */
export const FOOD_SHOPS = [
  ...ARENA_FOOD.stalls.map((s) => ({ id: s.variant, kind: 'stall', buy: toWorldXZ(s, 0, 2.1) })),
  ...ARENA_FOOD.trucks.map((s) => ({ id: s.variant, kind: 'truck', buy: toWorldXZ(s, -0.7, 2.1) })),
];
// 💱 환전 NPC (v1.25): 장작 5개 → 🪙1. 캠핑장 동동이(광장 승강장 옆) · 아레나 도토리(승강장 앞 흙길 오른쪽, 무대 신청 부스 맞은편)
export const EXCHANGE = {
  camp: { x: 27.2, z: 7.6, ry: -2.2, name: '동동이' },
  arena: { x: 9, z: 352, ry: -Math.PI / 2 - 0.25, name: '도토리' },
};
/** (x, z)가 아레나 안인지 (조금 넉넉하게) */
export const inArena = (x, z) => x > ARENA.bounds.minX - 20 && x < ARENA.bounds.maxX + 20 && z > ARENA.bounds.minZ - 30 && z < ARENA.bounds.maxZ + 20;
// 🎈 열기구: 두 대가 엇갈려 오가서 양쪽 승강장 모두 1분마다 출발한다 (서버 시각만으로 모두가 같은 자리를 본다)
//   한 대: 0:00 캠핑장 출발 → 0:40 아레나 도착 · 20초 대기 → 1:00 아레나 출발 → 1:40 캠핑장 도착 · 20초 대기 → 2:00 다시 출발
//   다른 한 대는 1분 늦게 (그래서 매분 정각에 캠핑장 · 아레나에서 한 대씩 떠난다. 하늘에서는 서로 비켜 지나간다)
export const BALLOON = {
  camp: { x: 21, z: 11 },                 // 광장 승강장 (큰길 남쪽, 광장과 루미 공방 사이)
  arena: ARENA.dock,
  cycle: 120, fly: 40, back: 60, fleet: 2, // 초: 한 대의 한 바퀴 · 한 번 나는 시간 · 아레나 출발 시각 · 열기구 수 (각 승강장 1분마다, 사용자 결정 11/26)
  alt: 42, cap: 8, range: 4.6, drift: 9,  // 나는 높이 · 바구니 정원 · 타는 거리 · 바람에 옆으로 휘는 폭 (m)
};
/** 열기구 상태: { at: 'camp'|'arena'|null(나는 중), from, to, u(0~1 나는 진행), x, y, z, next(다음 출발까지 초), heading }
 *  나는 길 (v1.23): 처음엔 거의 수직으로 떠오르고 → 바람에 살짝 휘어 가며 높이 떠서 → 천천히 내려앉는다 (닿을 땐 속도 0) */
/** 🎤 무대 타임테이블 팻말 (v1.23.1): 광장 승강장 입구 앞 큰길 쪽 (가로등 · 데크와 떨어진 빈자리), 큰길에서 오는 쪽을 본다 */
export const TT_SIGN = { x: BALLOON.camp.x - 3.7, z: BALLOON.camp.z - 4.6, ry: Math.PI - 0.35 };
export function balloonState(now, k = 0) {
  const B = BALLOON, s = (((now / 1000 - k * (B.cycle / B.fleet)) % B.cycle) + B.cycle) % B.cycle; // k 번째 열기구는 반 바퀴씩 늦게
  const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * t * (t * (t * 6 - 15) + 10); }; // 부드러운 시작 · 끝
  const leg = (from, to, u) => {
    const A = B[from], Z = B[to];
    const p = sstep(0.16, 0.86, u);                        // 가로 진행: 떠오른 뒤 출발해 내려앉기 전에 거의 도착
    const dx = Z.x - A.x, dz = Z.z - A.z, len = Math.hypot(dx, dz) || 1;
    const side = Math.sin(Math.PI * p) * B.drift; // 바람에 옆으로 휘는 길 (가는 길 · 오는 길이 서로 반대쪽이라 두 대가 비켜 간다)
    const y = B.alt * sstep(0, 0.34, u) * (1 - sstep(0.7, 1, u)) + Math.sin(Math.PI * p) * Math.sin(u * Math.PI * 4) * 1.2; // 오르고 · 살짝 출렁이고 · 내려앉기
    return { at: null, from, to, u, x: A.x + dx * p - (dz / len) * side, y: Math.max(0, y), z: A.z + dz * p + (dx / len) * side, heading: Math.atan2(dx, dz) };
  };
  if (s < B.fly) return { ...leg('camp', 'arena', s / B.fly), next: B.back - s };
  if (s < B.back) return { at: 'arena', ...B.arena, y: 0, u: 0, next: B.back - s, heading: Math.PI };
  if (s < B.back + B.fly) return { ...leg('arena', 'camp', (s - B.back) / B.fly), next: B.cycle - s };
  return { at: 'camp', ...B.camp, y: 0, u: 0, next: B.cycle - s, heading: 0 };
}
/** 바구니 안 자리 (열기구 가운데 기준) */
/** 탄 자리 번호 r → 몇 번째 열기구 · 바구니 안 자리 (r = 열기구 × 정원 + 자리) */
export const rideOf = (r) => ({ k: Math.floor(r / BALLOON.cap), slot: r % BALLOON.cap });
export const basketSlot = (i) => { i %= BALLOON.cap; const a = (i / BALLOON.cap) * Math.PI * 2 + 0.4; return { x: Math.sin(a) * 1.1, z: Math.cos(a) * 1.1, ry: a }; }; // 바구니 안 둥글게 서서 바깥 풍경을 본다
/** 모든 불 피우는 자리: 바깥 화로 + 텐트 안 화로 (서버 · 클라이언트의 pits 는 이것으로 만든다) */
export const FIRES = [...PITS, ...STOVES, ...ARENA_PITS];
export const seatsOf = (def) => (def.kind === 'stove' ? CFG.TENT_CAP : CFG.SEATS_PER_PIT);

export const SPAWN = { x: 0, z: 10.5 };

// 광장 가운데: 왼쪽 방명록, 오른쪽 캠핑장 소식 게시판. 나란히 서서 둘 다 입구(남쪽)를 본다
export const GUESTBOOK = { x: -3.4, z: 4.4 };
export const BOARD = { x: 3.4, z: 4.4 };

export const RANGE = { stump: 2.0, npc: 3.6, keeper: 3.4, pit: 3.2, guestbook: 2.8, board: 2.8 };

export function seatPos(pit, i) {
  if (pit.kind === 'arena') { // 🎤 아레나 객석 모닥불: 무대 반대편(남쪽)에 반달로 앉는다 → 불 너머로 무대가 보인다
    const a = Math.PI + ARENA_SEAT_DEG[i] * Math.PI / 180; // +z(남쪽)에서 잰 각도
    const x = pit.x + Math.sin(a + Math.PI) * CFG.SEAT_RADIUS;
    const z = pit.z + Math.cos(a + Math.PI) * CFG.SEAT_RADIUS;
    return { x, z, ry: Math.atan2(pit.x - x, pit.z - z) };
  }
  if (pit.kind === 'stove') { // 텐트 화로: 둘레 C자 소파 (문 쪽은 비어 있다)
    const a = (STOVE_SEAT_DEG[i] * Math.PI) / 180 + pit.facing;
    const x = pit.x + Math.sin(a) * STOVE_SEAT_R;
    const z = pit.z + Math.cos(a) * STOVE_SEAT_R;
    return { x, z, ry: Math.atan2(pit.x - x, pit.z - z) };
  }
  const a = Math.PI / 4 + i * (Math.PI * 2 / CFG.SEATS_PER_PIT);
  const x = pit.x + Math.cos(a) * CFG.SEAT_RADIUS;
  const z = pit.z + Math.sin(a) * CFG.SEAT_RADIUS;
  const ry = Math.atan2(pit.x - x, pit.z - z);
  return { x, z, ry };
}

// 캐릭터 꾸미기 팔레트
export const LOOKS = {
  skin: ['#ffe0c7', '#f6c9a0', '#dba377', '#a8714a'],
  hair: ['#5a3825', '#2b2220', '#c9772f', '#e8c35c', '#e0605a', '#8a63d8', '#4a86d8', '#f2a6c6'],
  shirt: ['#e65a45', '#f2a93b', '#5aa36b', '#3f8fd1', '#8b5cc7', '#f07fa8', '#f4efe1', '#3a3f4b'],
  pants: ['#3d4a6b', '#6b5a45', '#2f3b2f', '#e8e0cc'],
  hat: [
    { id: 'none', name: '없음' },
    { id: 'straw', name: '밀짚모자' },
    { id: 'beanie', name: '비니' },
    { id: 'cap', name: '캡모자' },
  ],
};

// 마법 가루
export const POWDER_COLORS = [
  { name: '보랏빛', hex: '#b26bff' },
  { name: '하늘빛', hex: '#55c8ff' },
  { name: '초록빛', hex: '#5dff8f' },
  { name: '분홍빛', hex: '#ff6fb8' },
  { name: '황금빛', hex: '#ffd447' },
  { name: '청록빛', hex: '#38ffd6' },
  { name: '새하얀', hex: '#eef4ff' },
  { name: '진홍빛', hex: '#ff4058' },
];
export const POWDER_EFFECTS = [
  { id: 'sparkle', name: '반짝이' },
  { id: 'spiral', name: '소용돌이' },
  { id: 'pillar', name: '불기둥' },
  { id: 'rings', name: '연기고리' },
  { id: 'fireflies', name: '반딧불' },
  { id: 'stars', name: '별가루' },
  { id: 'hearts', name: '하트' },
  { id: 'rainbow', name: '무지개' },
];

export function randomPowder() {
  const c = POWDER_COLORS[Math.floor(Math.random() * POWDER_COLORS.length)];
  const e = POWDER_EFFECTS[Math.floor(Math.random() * POWDER_EFFECTS.length)];
  return {
    id: Math.random().toString(36).slice(2, 10),
    color: c.hex,
    effect: e.id,
    name: e.id === 'rainbow' ? '오색 무지개 가루' : e.name.endsWith('가루') ? `${c.name} ${e.name}` : `${c.name} ${e.name} 가루`, // 별가루 → 「황금빛 별가루」
  };
}

// ---------------------------------------------------------------- 루미의 부탁 (퀘스트)
// 하나씩 차례로. 마치고 루미에게 가면 ✦ 특별한 가루를 받고 다음 부탁을 듣는다. 끝까지 하면 처음부터 다시
// type: 서버가 세는 행동 / goal: 목표 수 / reward: 받는 특별한 가루
export const QUESTS = [
  { id: 'light', type: 'light', goal: 1, title: '첫 모닥불', desc: '글램핑장 앞 화로에 장작을 쌓고 불을 붙여 줘', reward: 'aurora' },
  { id: 'sit3', type: 'sitSec', goal: 180, title: '3분 불멍', desc: '타오르는 모닥불에 앉아 3분 동안 불멍해 봐', reward: 'petals' },
  { id: 'chop20', type: 'wood', goal: 20, title: '장작 20개', desc: '장작을 손에 20개 모아 와 줘 (지금 든 장작도 세어 줄게)', reward: 'fireworks' },
  { id: 'sky', type: 'stargaze', goal: 1, title: '밤하늘 올려다보기', desc: '화면을 위로 끌어 올려 별이 가득한 밤하늘을 올려다봐', reward: 'galaxy' },
  { id: 'store', type: 'store', goal: 10, title: '장작 맡기기', desc: '창고지기 보리에게 장작을 10개 맡겨 봐', reward: 'butterflies' },
  { id: 'music', type: 'music', goal: 1, title: '모닥불 음악', desc: '모닥불에 앉아 좋아하는 노래를 한 곡 틀어 봐', reward: 'aurora' },
  { id: 'guestbook', type: 'guestbook', goal: 1, title: '오늘의 한마디', desc: '광장 방명록에 오늘 밤 이야기를 남겨 줘', reward: 'petals' },
  { id: 'share', type: 'share', goal: 1, title: '친구 초대', desc: '화면 위 💌 버튼으로 친구에게 캠핑장 링크를 보내 봐', reward: 'galaxy' },
  { id: 'together', type: 'together', goal: 1, title: '함께 불멍', desc: '다른 캠퍼와 같은 모닥불에 나란히 앉아 봐', reward: 'fireworks' },
  { id: 'sit10', type: 'sitSec', goal: 600, title: '10분 불멍', desc: '모닥불 앞에서 10분 동안 푹 쉬어 봐', reward: 'butterflies' },
];

// ✦ 특별한 가루: 루미의 부탁을 들어주면 받는다. 기본 가루에 없는 새 효과
export const LEGEND_POWDERS = {
  aurora: { name: '✦ 오로라 가루', desc: '모닥불 뒤로 오로라 빛의 띠가 물결쳐요', color: '#5dffc0', bg: 'linear-gradient(160deg, #5dffc0, #55c8ff 50%, #b26bff)' },
  fireworks: { name: '✦ 불꽃놀이 가루', desc: '불꽃을 쏘아 올려 하늘에서 터져요', color: '#ffd447', bg: 'conic-gradient(#ff4058, #ffd447, #5dff8f, #55c8ff, #ff6fb8, #ff4058)' },
  petals: { name: '✦ 꽃잎 회오리 가루', desc: '분홍 꽃잎이 휘돌며 올라가 흩날려요', color: '#ff8fc8', bg: 'radial-gradient(circle at 35% 30%, #fff, #ffc2dd 40%, #ff6fb8)' },
  galaxy: { name: '✦ 은하수 가루', desc: '모닥불 위에 별 원반이 천천히 돌아요', color: '#8f9bff', bg: 'radial-gradient(circle at 40% 40%, #fff 0%, #b9c4ff 18%, #5b4bd6 55%, #1b1650)' },
  butterflies: { name: '✦ 나비 떼 가루', desc: '알록달록한 나비들이 모닥불 주위를 날아요', color: '#ffb35c', bg: 'linear-gradient(135deg, #ffd447, #ff8f3a 50%, #ff6fb8)' },
  // 찻집 할머니만 주는 가루 (가루 공방 · 무작위 선물에는 없다). 힘든 마음엔 풍등, 좋은 마음엔 팡팡
  lanterns: { name: '✦ 위로의 풍등 가루', desc: '따뜻한 풍등이 모닥불에서 천천히 밤하늘로 떠올라요', color: '#ffb066', bg: 'radial-gradient(circle at 50% 38%, #fff3c4, #ffb066 45%, #d9603a)', gift: true },
  cheers: { name: '✦ 축하의 팡팡 가루', desc: '모닥불 둘레에서 작은 축포가 팡팡 터지고 색종이가 흩날려요', color: '#ff7eb6', bg: 'conic-gradient(#ffd447, #ff7eb6, #7ee0ff, #9dff8a, #ffd447)', gift: true },
  // 🎤 아레나 부스에서 코인 5개로만 받는 가루. 아레나 객석 모닥불에서만 뿌릴 수 있다 (무대 전체가 터지는 큰 연출)
  festival: { name: '✦ 페스티벌 가루', desc: '내 모닥불 둘레로 불기둥이 솟고, 머리 위에서 축포가 터지고, 반짝이 꽃가루가 쏟아져요 · 무대 조명도 함께 (아레나 객석 모닥불에서만)', color: '#ff5cc8', bg: 'conic-gradient(from 200deg, #7c5cff, #ff5cc8, #ffb347, #5cf0ff, #7c5cff)', gift: true, arena: true },
};
/** 가루 공방에서 팔고 무작위 선물로 나오는 ✦ 특별한 가루 (선물 전용 가루는 뺀다) */
export const SHOP_LEGENDS = Object.keys(LEGEND_POWDERS).filter((k) => !LEGEND_POWDERS[k].gift);
export function legendPowder(effect) {
  const L = LEGEND_POWDERS[effect];
  return { id: Math.random().toString(36).slice(2, 10), color: L.color, effect, name: L.name, legend: true };
}

// 감정 표현: 머리 위 이모지 + 몸짓 (서버는 id 만 확인해 전달한다)
export const EMOTES = [
  { id: 'wave', e: '👋', label: '인사' },
  { id: 'happy', e: '😊', label: '좋아요' },
  { id: 'laugh', e: '😂', label: '웃겨요' },
  { id: 'love', e: '🥰', label: '사랑해요' },
  { id: 'clap', e: '👏', label: '박수' },
  { id: 'wow', e: '😮', label: '놀라워요' },
  { id: 'sad', e: '😢', label: '슬퍼요' },
  { id: 'sleepy', e: '😴', label: '졸려요' },
  { id: 'dance', e: '🕺', label: '춤추기' }, // v1.24: 움직이거나 다른 감정을 누를 때까지 계속 춘다 (무대 위에서 놀기)
];

// ---------------------------------------------------------------- 🐾 마시멜로 펫 (v1.28)
// 펫분양소(포포)에서 코인으로 분양받는다. 분양받은 펫은 모두 각자 바구니에 장작을 모으고(접속하지 않아도), 한 마리를 골라 데리고 다닌다.
// 비싼 펫일수록 바구니가 크다. 경험치: 펫이 모은 장작 1개 = 1, 데리고 다니는 펫은 내가 팬 장작 1개마다 1. 레벨이 오를수록 장작을 빨리 모은다
export const PETS = [
  { id: 'plain', name: '말랑이', flavor: '갓 꺼낸 마시멜로', price: 15, cap: 30, body: '#fbf6ec', top: '#fbf6ec', icon: '🤍' },
  { id: 'berry', name: '딸기말랑', flavor: '딸기 마시멜로', price: 40, cap: 60, body: '#ffd3dc', top: '#ffd3dc', icon: '🩷' },
  { id: 'choco', name: '초코말랑', flavor: '초코 마시멜로', price: 80, cap: 100, body: '#b98258', top: '#7a4a2c', icon: '🤎' },
  { id: 'toast', name: '노릇말랑', flavor: '모닥불에 구운 마시멜로', price: 150, cap: 200, body: '#f6e2bd', top: '#c9772f', icon: '🔥' },
];
export const PET_BY_ID = Object.fromEntries(PETS.map((p) => [p.id, p]));
export const PET_MAX_LV = 10;
export const PET_BASE_MS = 240_000;   // Lv1: 장작 1개에 4분
export const PET_SPEEDUP = 0.9;       // 레벨마다 10%씩 빨라진다 (Lv10 약 1분 33초)
/** 다음 레벨까지 필요한 경험치 (Lv n → n+1: 30n) */
export const petNeed = (lv) => 30 * lv;
/** 경험치 → 레벨 · 이번 레벨에서 쌓인 경험치 · 다음 레벨까지 필요한 경험치 */
export function petLevel(xp) {
  let lv = 1, left = Math.max(0, xp | 0);
  while (lv < PET_MAX_LV && left >= petNeed(lv)) { left -= petNeed(lv); lv += 1; }
  return { lv, cur: left, need: lv >= PET_MAX_LV ? 0 : petNeed(lv) };
}
/** 레벨 → 장작 1개 모으는 데 걸리는 시간 (ms) */
export const petInterval = (lv) => Math.round(PET_BASE_MS * PET_SPEEDUP ** (Math.max(1, lv) - 1));
// 펫분양소: 큰길 서쪽 끝 남쪽 잔디 (동쪽 끝 루미 공방의 맞은편 끝). 매대가 큰길(-z)을 보고, 포포는 매대 뒤(+z)에 선다. 매대 동쪽 옆엔 펫들이 뛰노는 케이지
export const PET_SHOP = { x: -49.4, z: 8.6, ry: Math.PI, name: '포포' }; // v1.28: 매대 동쪽(+x)에 울타리 케이지
// 🪓 자동 장작 패기 (게임 중 스위치): 데리고 다니는 펫이 장작 마당 옆 작은 받침에서 혼자 팬다. 그동안은 이만큼 빨리 모은다
export const PET_HUNT_SPEED = 3;
// 장작 마당 둘레의 펫 장작터 (사람이 쓰는 그루터기 셋 · 창고 · 큰길을 피해서). face: 펫이 받침을 바라보는 방향
export const PET_HUNT_SPOTS = [180, 105, 75, -30, -60, -135].map((deg) => {
  const a = (deg * Math.PI) / 180, x = WOODYARD.x + Math.cos(a) * 5.8, z = WOODYARD.z - Math.sin(a) * 5.8;
  return { x: +x.toFixed(2), z: +z.toFixed(2), face: Math.atan2(WOODYARD.x - x, WOODYARD.z - z) + Math.PI };
});
