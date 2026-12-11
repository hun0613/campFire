import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import {
  CFG, FIRES, seatsOf, STUMPS, EMOTES, LOUNGE_SEATS, inLake, LAKE_DECK, NPC, KEEPER, QUESTS, LEGEND_POWDERS, SHOP_LEGENDS, legendPowder, BOUNDS, SPAWN, RANGE, LOOKS, seatPos, randomPowder,
  TENTS, tentAt, tentLocal, kstDay, EGG, ARENA, BALLOON, balloonState, basketSlot, rideOf, inArena, clampArena, FOODS, FOOD_SHOPS, EXCHANGE,
  PETS, PET_BY_ID, PET_SHOP, petLevel, petInterval, PET_HUNT_SPEED,
  WAND, SPRITES, SPRITE_BY_ID, spritePos, wandPath, GEAR, GEAR_BY_ID, GEAR_SHOPS, gearFront,
  clampLake, landingOf, LANTERN, ROWBOAT, WISH, cleanDrawing,
} from '../shared/config.js';
import * as arena from './arena.js';
import * as push from './push.js';
import * as mod from './moderation.js';
import * as adminPush from './adminPush.js';
import * as petPush from './petPush.js';
import * as guestbook from './guestbook.js';
import * as weather from './weather.js';
import * as daily from './daily.js';
import * as dailyReport from './dailyReport.js';
import { handleAdmin, adminOn } from './admin.js';
import * as board from './board.js';
import { handleDs } from './dscheck.js';
import { RESIDENTS, ALWAYS, STAMP_GOALS, RESIDENT_RANGE, MOODS, residentPos, residentActive, residentPowder } from '../shared/residents.js';
import { search, searchesLeft, nextReset, videoInfo, known, addRecent, recentList, hasKey, quotaState, restoreQuota, MAX_MUSIC_SEC } from './youtube.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// ---------------------------------------------------------------- HTTP
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_URL = process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '';

function lanAddresses() {
  const out = [];
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    for (const a of list || []) {
      if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push({ name, address: a.address });
    }
  }
  // 와이파이/이더넷(en*) 우선
  out.sort((a, b) => (b.name.startsWith('en') ? 1 : 0) - (a.name.startsWith('en') ? 1 : 0));
  return out.map((a) => `http://${a.address}:${PORT}`);
}

const server = http.createServer();
// 같은 네트워크 접속 주소 안내용
server.on('request', (req, res) => {
  if (req.url === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    // 클라우드(Render 등)에서는 내부 IP 대신 공개 주소를 알려준다
    const urls = PUBLIC_URL ? [PUBLIC_URL] : lanAddresses();
    res.end(JSON.stringify({ urls, public: !!PUBLIC_URL, players: players.size, theme: weather.currentTheme() }));
  }
});
// 📣 무대 포스터용 유튜브 썸네일 (v1.35): i.ytimg.com 은 CORS 를 안 줘서 캔버스에 그리면 저장이 막힌다 → 같은 주소로 대신 받아 준다
const thumbs = new Map(); // vid → Buffer (최근 60개)
server.on('request', (req, res) => {
  const tm = req.url?.match(/^\/api\/thumb\/([A-Za-z0-9_-]{11})$/);
  if (!tm) return;
  const vid = tm[1], hit = thumbs.get(vid);
  const out = (buf) => { res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400' }); res.end(buf); };
  if (hit) { out(hit); return; }
  fetch(`https://i.ytimg.com/vi/${vid}/hqdefault.jpg`, { signal: AbortSignal.timeout(6000) })
    .then(async (r) => {
      if (!r.ok || !/^image\//.test(r.headers.get('content-type') || '')) throw new Error(String(r.status));
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 400e3) throw new Error('too big');
      thumbs.set(vid, buf); if (thumbs.size > 60) thumbs.delete(thumbs.keys().next().value);
      out(buf);
    })
    .catch(() => { res.writeHead(404); res.end(); });
});
// 관리자 페이지: /admin → admin.html, /api/admin/* → 관리자 API
server.on('request', (req, res) => {
  if (req.url === '/admin' || req.url === '/admin/') req.url = '/admin.html';
  if (req.url === '/lab' || req.url === '/lab/') req.url = '/lab.html'; // 불멍 디자인 시스템
  if (req.url === '/privacy' || req.url === '/privacy/') req.url = '/privacy.html'; // 🔒 개인정보처리방침 (스토어 등록용 공개 주소, v1.27.1)
  if (!isProd && req.url?.startsWith('/api/ds/')) handleDs(req, res); // 불멍 디자인 시스템의 디자인 점검 → 노션 (로컬 서버에서만)
  if (req.url?.startsWith('/api/admin/')) handleAdmin(req, res, () => ({ players: players.size }), { onBoardChange: () => broadcast({ t: 'boardUpdate' }), arenaAdd: adminAddShow });
});
const passThrough = (handler) => (req, res) => {
  if (req.url !== '/api/info' && !req.url?.startsWith('/api/admin/') && !req.url?.startsWith('/api/thumb/') && !(!isProd && req.url?.startsWith('/api/ds/'))) handler(req, res);
};

if (!isProd) {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: ROOT,
    server: { middlewareMode: true, hmr: { server } },
    appType: 'spa',
  });
  server.on('request', passThrough(vite.middlewares));
} else {
  const MIME = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
    '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.otf': 'font/otf', '.m4a': 'audio/mp4',
  };
  server.on('request', passThrough((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    let file = path.normalize(path.join(DIST, urlPath));
    if (!file.startsWith(DIST)) { res.writeHead(403).end(); return; }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
    const size = fs.statSync(file).size;
    const head = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
    // 📻 조각 요청(Range): 아이폰 · 아이패드 사파리는 <audio> · <video> 를 틀기 전에 꼭 「파일 일부」를 달라고 한다.
    //    전체(200)로 답하면 재생 자체를 하지 않는다 → 그 부분만 206 으로 (v1.23.5, 아레나 대기 음악이 iOS 에서 안 들리던 문제)
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      let start = m[1] ? Number(m[1]) : size - Number(m[2]), end = m[1] && m[2] ? Number(m[2]) : size - 1;
      start = Math.max(0, start); end = Math.min(size - 1, end);
      if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end(); return; }
      res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
      if (req.method === 'HEAD') { res.end(); return; }
      fs.createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { ...head, 'Content-Length': size });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(file).pipe(res);
  }));
}

// ---------------------------------------------------------------- 게임 상태
const sockets = new Set();
const players = new Map(); // id -> player
let nextId = 1;

// 바깥 화로 12곳 + 텐트 벽난로 12곳 (벽난로는 텐트 안에 있어야 쓸 수 있다)
// 🎤 아레나 객석 모닥불도 캠핑장 화로와 같은 규칙 (장작 5개 · 불 붙이기 · 10분 · 장작 더 넣기)
const pits = new Map(FIRES.map((p) => [p.id, {
  id: p.id, state: 'empty', owner: null, litAt: 0, endsAt: 0, music: null,
  seats: Array(seatsOf(p)).fill(null),
}]));
const pitDef = new Map(FIRES.map((p) => [p.id, p]));
/** 이 자리를 쓸 수 있는 곳에 있나 (거리 + 벽난로면 그 텐트 안) */
const nearFire = (me, def, extra) => dist(me, def.x, def.z) <= RANGE.pit + extra && (def.kind !== 'stove' || me.tent === def.tent);
// 글램핑 텐트 블루투스 스피커: 텐트마다 음악 한 곡 (텐트 안에 있는 사람만 듣는다). 음악 코드는 모닥불과 같이 쓴다 (room.music)
const tentRooms = new Map(TENTS.map((t) => [t.id, { id: t.id, tent: true, music: null }]));
const roomOf = (id) => pits.get(id) || tentRooms.get(id);
/** 방(모닥불 · 텐트)의 상태를 모두에게 알린다 */
function syncRoom(room) {
  if (room.tent) broadcast({ t: 'tentMusic', tent: room.id, music: room.music });
  else broadcast({ t: 'pit', pit: room });
}
const tentMembers = (id) => [...players.values()].filter((q) => q.tent === id && q.ws);

const HEX = /^#[0-9a-f]{6}$/i;
const pickColor = (v, list) => (typeof v === 'string' && HEX.test(v) ? v : list[0]);

// ---------------------------------------------------------------- 저장 (새로고침/재접속해도 장작 유지)
// 1) 서버 메모리: 기기별 pid 로 인벤토리·위치를 기억 → 새로고침, 앱 재실행
// 2) 서명된 백업: 같은 내용을 서버 비밀키로 서명해서 기기에도 저장 → 서버가 재시작(잠듦)돼도 복원.
//    서명이 있어서 기기에서 숫자를 고쳐도 받아주지 않는다.
const SAVE_SECRET = process.env.SAVE_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.SAVE_SECRET && isProd) console.warn('⚠️  SAVE_SECRET 이 없어 서버 재시작 후에는 기기 백업을 복원할 수 없어요.');
const SAVE_TTL = 14 * 24 * 3600 * 1000;
const PID = /^[A-Za-z0-9_-]{16,64}$/;
const saves = new Map(); // pid -> { wood, stored, chops, powders, quest, coins, coinDay, shareDay, eggDay, x, z, at }
const pitOwnerKey = new Map(); // pitId -> pid (공개되지 않음)
const sign = (pid, data) => crypto.createHmac('sha256', SAVE_SECRET).update(`${pid}|${data}`).digest('base64url');

function snapshotOf(p) {
  return { wood: p.wood, stored: p.stored, chops: p.chops, powders: p.powders, quest: p.quest, coins: p.coins, coinDay: p.coinDay, shareDay: p.shareDay, eggDay: p.eggDay || '', resDay: p.resDay || '', resMet: p.resMet || [], food: p.food || null, pets: p.pets || [], petOn: [...(p.petOn || [])], wands: p.wands | 0, gear: p.gear || [], gearOn: p.gearOn || 'hand', lanterns: p.lanterns | 0 };
}
// 차단용 공개 표식: 기기 식별값(pid)에서 만든 짧은 값. pid 자체는 드러나지 않고, 다시 접속해도 같은 값이라 차단이 이어진다
const tagOf = (pid) => (pid ? crypto.createHmac('sha256', SAVE_SECRET).update(`tag|${pid}`).digest('base64url').slice(0, 12) : null);

// ---------------------------------------------------------------- 코인
// 매일 00시(한국 시간) 용돈: 5개보다 적으면 5개로 채운다 (v1.25: 모아 둔 코인은 그대로 — 장작을 환전해 모은 코인이 사라지지 않게). 💌 공유 보너스는 하루 한 번
const DAY = /^\d{4}-\d{2}-\d{2}$/;
function refreshCoins(p) {
  const today = kstDay();
  if (p.coinDay === today) return false;
  p.coinDay = today;
  p.coins = Math.min(CFG.MAX_COINS, Math.max(p.coins | 0, CFG.DAILY_COINS));
  return true;
}
function remember(p) {
  if (!p.pid) return;
  saves.set(p.pid, { ...snapshotOf(p), powders: [...p.powders], quest: { ...p.quest }, resMet: [...(p.resMet || [])], gear: [...(p.gear || [])], pets: (p.pets || []).map((q) => ({ ...q })), x: p.x, z: p.z, at: Date.now() });
}
function validSnapshot(s) {
  if (!s || typeof s !== 'object') return null;
  const wood = s.wood | 0, chops = s.chops | 0, stored = s.stored | 0; // stored: 창고 (예전 백업에는 없어서 0)
  if (wood < 0 || wood > CFG.MAX_WOOD || chops < 0 || chops >= CFG.CHOPS_PER_WOOD) return null;
  if (stored < 0 || stored > CFG.MAX_STORED) return null;
  if (!Array.isArray(s.powders) || s.powders.length > CFG.MAX_POWDERS) return null;
  const powders = s.powders.filter((q) => q && HEX.test(q.color) && typeof q.effect === 'string' && typeof q.name === 'string')
    .map((q) => ({ ...q }));
  // 코인: 예전 백업에는 없어서 비워 두면 오늘 몫(30개)을 새로 받는다
  const coins = Math.max(0, Math.min(CFG.MAX_COINS, s.coins | 0));
  const coinDay = typeof s.coinDay === 'string' && DAY.test(s.coinDay) ? s.coinDay : '';
  const shareDay = typeof s.shareDay === 'string' && DAY.test(s.shareDay) ? s.shareDay : '';
  const eggDay = typeof s.eggDay === 'string' && DAY.test(s.eggDay) ? s.eggDay : '';
  // 주민 도장: 오늘 만난 주민 id (예전 백업에는 없어서 빈 목록)
  const resDay = typeof s.resDay === 'string' && DAY.test(s.resDay) ? s.resDay : '';
  const resMet = Array.isArray(s.resMet) ? [...new Set(s.resMet.filter((id) => RESIDENTS.some((r) => r.id === id)))] : [];
  // 🍢 손에 든 음식 (v1.25): 새로고침해도 먹던 걸 그대로
  const food = s.food && FOODS[s.food.id] ? { id: s.food.id, left: Math.max(1, Math.min(FOODS[s.food.id].bites, s.food.left | 0)) } : null;
  // 🐾 마시멜로 펫 (v1.28): 종류마다 한 마리, 바구니는 그 펫의 최대 보유량까지
  const now = Date.now(), seen = new Set();
  const pets = (Array.isArray(s.pets) ? s.pets : []).filter((q) => q && PET_BY_ID[q.k] && !seen.has(q.k) && seen.add(q.k)).slice(0, PETS.length)
    .map((q) => ({ k: q.k, xp: Math.max(0, Math.min(1e6, q.xp | 0)), w: Math.max(0, Math.min(PET_BY_ID[q.k].cap, q.w | 0)), at: Number.isFinite(q.at) ? Math.min(now, Math.max(now - SAVE_TTL, q.at)) : now }));
  const petOn = onList(s.petOn).filter((k) => pets.some((q) => q.k === k)); // v1.32.1: 여러 마리 (예전 백업은 한 마리 이름)
  const wands = Math.max(0, Math.min(WAND.max, s.wands | 0)); // 🪄 마법 지팡이 (v1.29, 예전 백업에는 없어서 0)
  // ⚔️ 장비 (v1.29): 산 장비 id 목록 · 든 장비 (맨손은 늘 있다)
  const gear = Array.isArray(s.gear) ? [...new Set(s.gear.filter((id) => GEAR_BY_ID[id] && id !== 'hand'))] : [];
  const gearOn = s.gearOn === 'hand' || gear.includes(s.gearOn) ? s.gearOn : 'hand';
  const lanterns = Math.max(0, Math.min(LANTERN.max, s.lanterns | 0)); // 🏮 받아 둔 등불 (v1.34)
  return { wood, stored, chops, powders, quest: validQuest(s.quest), coins, coinDay, shareDay, eggDay, resDay, resMet, food, pets, petOn, wands, gear, gearOn, lanterns };
}
// 루미의 부탁 진행 상태: i 몇 번째 부탁, p 진행 수, done 마쳤는지(루미에게 받으러 가기 전), lap 몇 바퀴째, met 루미를 만난 적 있는지
function validQuest(q) {
  const fresh = { i: 0, p: 0, done: false, lap: 0, met: false };
  if (!q || typeof q !== 'object') return fresh;
  const i = q.i | 0;
  if (i < 0 || i >= QUESTS.length) return fresh;
  return { i, p: Math.max(0, Math.min(QUESTS[i].goal, q.p | 0)), done: !!q.done, lap: Math.max(0, q.lap | 0), met: !!q.met };
}
/** 서버 기억 → 없으면 서명된 기기 백업 순서로 복원 */
function restore(pid, backup) {
  const mem = saves.get(pid);
  if (mem && Date.now() - mem.at < SAVE_TTL) return { ...validSnapshot(mem), x: mem.x, z: mem.z, fresh: Date.now() - mem.at < 30 * 60 * 1000 };
  if (backup && typeof backup.data === 'string' && typeof backup.sig === 'string' && backup.data.length < 24000) {
    const expected = sign(pid, backup.data);
    if (expected.length === backup.sig.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(backup.sig))) {
      try {
        const d = JSON.parse(backup.data);
        if (Date.now() - d.at < SAVE_TTL) return validSnapshot(d);
      } catch { /* 무시 */ }
    }
  }
  return null;
}
// 검색 한도 기록: 서명해서 모든 기기에 맡겨 두고, 서버가 다시 켜지면 들어오는 기기에서 돌려받는다
function quotaMsg() {
  const data = JSON.stringify(quotaState());
  return { t: 'quota', data, sig: sign('quota', data) };
}
function restoreQuotaFrom(backup) {
  if (!backup || typeof backup.data !== 'string' || typeof backup.sig !== 'string' || backup.data.length > 300) return;
  const expected = sign('quota', backup.data);
  if (expected.length !== backup.sig.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(backup.sig))) return;
  try {
    if (restoreQuota(JSON.parse(backup.data))) {
      console.log(`🔍 기기에 맡겨 둔 검색 기록으로 오늘 사용량을 되찾았어요 (남은 검색 ${searchesLeft()}번)`);
      broadcast(quotaMsg());
    }
  } catch { /* 무시 */ }
}

// 오래된 기억 정리
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of saves) if (now - v.at > SAVE_TTL) saves.delete(k);
}, 3600 * 1000);

// ---------------------------------------------------------------- 🐾 마시멜로 펫 (v1.28)
// 펫은 접속하지 않아도 레벨에 맞는 속도로 바구니에 장작을 모은다 (서버 시각으로 지난 시간만큼 한꺼번에 셈). 바구니가 차면 멈춘다
const petOf = (p, k) => (p.pets || []).find((q) => q.k === k);
/** 데리고 다니는 펫 목록 (v1.32.1 여러 마리). 예전 저장은 한 마리 이름이라 목록으로 바꾼다 */
function onList(v) { const a = Array.isArray(v) ? v : v ? [v] : []; return [...new Set(a.filter((k) => typeof k === 'string' && PET_BY_ID[k]))].slice(0, PETS.length); }
const petIsOn = (p, k) => (p.petOn || []).includes(k);
function petPub(p) {
  const list = (p.petOn || []).map((k) => petOf(p, k)).filter(Boolean).map((q) => ({ k: q.k, lv: petLevel(q.xp).lv, hunt: !!p.petHunt }));
  return list.length ? list : null;
}
/** 장작 1개 모으는 시간: 🪓 자동 장작 패기 중인 펫(게임 중 · 데리고 다니는 펫)은 PET_HUNT_SPEED 배 빠르게 */
const petIv = (p, q) => petInterval(petLevel(q.xp).lv) / (p.petHunt && petIsOn(p, q.k) ? PET_HUNT_SPEED : 1);
/** 지난 시간만큼 장작 모으기 (모은 장작만큼 경험치도) */
function settlePets(p, now = Date.now()) {
  for (const q of p.pets || []) {
    const cap = PET_BY_ID[q.k].cap;
    if (q.w >= cap) { q.at = now; continue; }
    const iv = petIv(p, q), n = Math.floor((now - q.at) / iv);
    if (n <= 0) continue;
    const got = Math.min(n, cap - q.w);
    q.w += got; q.xp += got;
    q.at = q.w >= cap ? now : q.at + n * iv;
  }
}
/** 펫마다 바구니가 가득 차는 시각 (알림 예약용) */
function petDue(p) {
  return (p.pets || []).filter((q) => q.w < PET_BY_ID[q.k].cap).map((q) => {
    const D = PET_BY_ID[q.k];
    return { k: q.k, at: q.at + (D.cap - q.w) * petIv(p, q), name: D.name, cap: D.cap };
  });
}
/** 펫 창에 보낼 내 펫 정보 */
function petInfo(p) {
  return (p.pets || []).map((q) => { const L = petLevel(q.xp); return { k: q.k, xp: q.xp, w: q.w, lv: L.lv, cur: L.cur, need: L.need, iv: petIv(p, q), at: q.at }; });
}
function sendPets(p) {
  if (!p.ws) return;
  send(p.ws, { t: 'pets', pets: petInfo(p), on: p.petOn || [], hunt: !!p.petHunt, bell: p.tag ? petPush.isOn(p.tag) : false, now: Date.now() });
  if (p.tag) petPush.schedule(p.tag, petDue(p));
}
/** 데리고 다니는 펫이 바뀌거나 레벨이 오르면 모두에게 */
function petChanged(p) { broadcast({ t: 'pet', id: p.id, pet: petPub(p) }); }

function publicPlayer(p) {
  return { id: p.id, name: p.name, look: p.look, x: p.x, z: p.z, ry: p.ry, anim: p.anim, carry: p.wood, tag: p.tag, ride: p.ride ?? null, rideOff: p.rideOff || null, food: p.food || null, pet: petPub(p), boat: !!p.boat };
}

// ---------------------------------------------------------------- 🎈 열기구 (캠핑장 ↔ 아레나)
// 한 대가 정해진 시각표대로 오간다 (shared/config.js balloonState). 승강장에 내려앉아 있을 때만 탈 수 있고,
// 출발하면 바구니에 탄 사람은 함께 날아가 도착한 쪽 승강장 옆에 내린다
const riders = Array.from({ length: BALLOON.fleet }, () => Array(BALLOON.cap).fill(null)); // 열기구마다 · 자리마다 player id
const zoneBounds = (p) => (p.zone === 'arena' ? ARENA.bounds : BOUNDS);
function clampZone(p) {
  if (p.zone === 'arena') { clampArena(p); return; } // 🕺 무대 · 계단 · 옆 통로까지 (v1.24)
  if (p.boat) { clampLake(p); return; } // 🛶 캠핑장 호수 위 (v1.34)
  const b = zoneBounds(p);
  p.x = Math.min(b.maxX, Math.max(b.minX, p.x));
  p.z = Math.min(b.maxZ, Math.max(b.minZ, p.z));
}
function unride(p, land) {
  if (p.ride == null) return;
  const rr = rideOf(p.ride);
  if (riders[rr.k]?.[rr.slot] === p.id) riders[rr.k][rr.slot] = null;
  p.ride = null; p.rideOff = null;
  p.anim = 'idle';
  if (land) { // 승강장 옆 (바구니 자리 방향으로 조금 떨어져) 에 내린다
    const st = BALLOON[land], a = Math.random() * Math.PI * 2, r = 3.4 + Math.random() * 0.8;
    p.zone = land;
    p.x = st.x + Math.sin(a) * r; p.z = st.z + Math.cos(a) * r;
    clampZone(p);
  }
  broadcast({ t: 'ride', id: p.id, slot: null, x: p.x, z: p.z, zone: p.zone });
}
const balloonWas = Array(BALLOON.fleet).fill(null);
let festLast = 0, festCombo = 0; // ✦ 페스티벌 가루 콤보 (30초 안에 이어 뿌리기)
function balloonTick(now) {
  for (let k = 0; k < BALLOON.fleet; k++) {
    const b = balloonState(now, k);
    const key = b.at || `${b.from}>${b.to}`;
    if (key !== balloonWas[k]) {
      const prev = balloonWas[k];
      balloonWas[k] = key;
      if (prev && prev.includes('>') && b.at) { // 막 도착: 탄 사람은 내린다
        for (const id of riders[k]) { const q = id && players.get(id); if (q) { unride(q, b.at); if (q.ws) send(q.ws, { t: 'arrive', zone: b.at }); } }
      } else if (prev && !prev.includes('>') && !b.at) { // 막 출발
        if (riders[k].some(Boolean)) broadcast({ t: 'sys', text: `🎈 열기구가 ${b.to === 'arena' ? '불멍 아레나로' : '캠핑장으로'} 출발했어요` });
      }
    }
    // 탄 사람은 바구니와 함께 움직인다 (스냅샷 · 거리 계산용)
    riders[k].forEach((id, i) => { const q = id && players.get(id); if (!q) return; const sl = q.rideOff || basketSlot(i); q.x = b.x + sl.x; q.z = b.z + sl.z; });
  }
}
// 🏮 소원 등불: 하늘에 떠 있는 동안(WISH.life)만 메모리에 둔다 (따로 저장하지 않음). 늦게 온 사람도 떠 있는 등불을 본다
const wishes = [];
let wishSeq = 1;
/** 받는 사람(q)에게 보낼 등불: 「나만 읽기」 등불은 쓴 사람만 글씨를 본다 */
const wishFor = (w, q) => { const see = !w.priv || q?.id === w.by; return { id: w.id, by: w.by, tag: w.tag, x: w.x, z: w.z, ry: w.ry, y0: w.y0 || 0, at: w.at, color: w.color, priv: w.priv, text: see ? w.text : '', draw: see ? w.draw : [] }; };
const liveWishes = (now) => { while (wishes.length && now - wishes[0].at > WISH.life) wishes.shift(); return wishes; };

/** 지금 이 승강장(zone)에 내려앉아 있는 열기구 (없으면 null) */
function dockedAt(zone, now) {
  for (let k = 0; k < BALLOON.fleet; k++) { const b = balloonState(now, k); if (b.at === zone) return { k, b }; }
  return null;
}

// ---------------------------------------------------------------- 🎤 아레나 무대
/** 무대에 올릴 수 있는 영상인지 (외부 재생 허용 · 라이브 아님) + 제목 · 길이 */
async function checkStageVideo(vid) {
  let info = known.get(vid);
  if (!info && hasKey()) info = (await videoInfo([vid]).catch(() => []))[0];
  if (info) {
    if (!info.embeddable) return { ok: false, why: '이 곡은 업로더가 외부 재생을 막아 뒀어요 😢' };
    if (info.live) return { ok: false, why: '라이브 방송은 무대에 올릴 수 없어요' };
    return { ok: true, ...info };
  }
  const o = await lookupVideo(vid);
  return o.ok ? { ok: true, vid, title: o.title, channel: '', duration: 0 } : o;
}
/** 관리실 「무대 바로 올리기」 */
async function adminAddShow(body) {
  const vid = parseYouTubeId(body?.url);
  if (!vid) throw new Error('잘못된 링크: 유튜브 링크를 확인해 주세요');
  const info = await checkStageVideo(vid);
  if (!info.ok) throw new Error(`잘못된 곡: ${info.why}`);
  return arena.addByAdmin({ vid, title: info.title || body.title, channel: info.channel, dur: info.duration || 0, by: body.by, msg: body.msg, at: Number(body.at) });
}
let showWas = '';
const arenaState = () => ({ show: arena.current(), table: arena.timetable() });
arena.setOnChange(() => broadcast({ t: 'arena', ...arenaState() }));
// 🚨 관리실에서 접속 제한 → 지금 접속해 있으면 바로 내보낸다
mod.setOnBan((tag, until) => {
  for (const [w, c] of ctxs) if (c.me?.tag === tag) { send(w, { t: 'banned', until: until === Infinity ? 0 : until }); setTimeout(() => w.close(), 300); }
});
// 🐾 펫 바구니가 가득 찼다는 알림 (알림을 켠 기기만). 접속 중이면 게임 안에서 알린다
setInterval(() => {
  petPush.tick(Date.now(), (tag) => {
    const p = [...players.values()].find((q) => q.tag === tag && q.ws);
    if (!p) return false;
    sendPets(p); // 게임 화면이 바구니가 찬 걸 보고 알려 준다
    return true;
  }).catch((e) => console.error('[pet-push]', e.message));
}, 30e3).unref?.();
function showTick(now) {
  arena.tick();
  mod.tick(); // 🚨 접속 제한 목록 (노션에서 바꿔도 5분 안에)
  const cur = arena.current(now);
  const key = cur ? `${cur.id}|${cur.startedAt}|${cur.endsAt}` : '';
  if (key === showWas) return;
  const started = cur && !showWas.startsWith(cur.id);
  showWas = key;
  broadcast({ t: 'arena', ...arenaState() });
  if (started) broadcast({ t: 'sys', text: `🎤 불멍 아레나 무대: ${cur.byName}님의 「${cur.title}」가 시작됐어요! (광장 열기구 승강장에서 1분마다 출발)` });
}

// ---------------------------------------------------------------- 글램핑 텐트
// 위치로 「텐트 안」을 판정한다. 한 동에 최대 5명. 텐트 안 채팅은 같은 텐트 안 사람에게만 간다
const tentCount = (id) => { let n = 0; for (const q of players.values()) if (q.tent === id) n++; return n; };
function updateTent(p, ws) {
  const t = tentAt(p.x, p.z);
  const id = t?.id || null;
  if (id === p.tent) return;
  const prev = p.tent && tentRooms.get(p.tent);
  if (prev?.music?.by === p.id) { clearMusic(prev, 'left'); syncRoom(prev); } // 스피커로 노래를 튼 사람이 나가면 멈춘다
  if (id && tentCount(id) >= CFG.TENT_CAP) {
    // 꽉 찬 텐트: 문 밖으로 내보낸다 (보통은 기기에서 먼저 막는다)
    const out = tentLocal(t, 0, CFG.TENT_R + 1.1);
    p.x = out.x; p.z = out.z;
    p.tent = null;
    send(ws, { t: 'tentFull', x: p.x, z: p.z, cap: CFG.TENT_CAP });
    return;
  }
  p.tent = id;
  if (id) send(ws, { t: 'tentIn', tent: id, n: tentCount(id) });
}
// 「장작 N개」 부탁: 손에 든 장작 수를 그대로 진행으로 쓴다 (부탁을 받기 전에 모아 둔 장작도 인정)
function syncWoodQuest(p) {
  const q = p.quest;
  if (!q || q.done || !q.met) return;
  const def = QUESTS[q.i];
  if (def.type !== 'wood') return;
  q.p = Math.min(def.goal, p.wood);
  if (q.p >= def.goal) {
    q.done = true;
    if (p.ws) send(p.ws, { t: 'questDone', title: def.title });
  }
}
// ---------------------------------------------------------------- 🪄 불씨 도깨비 · 마법 지팡이 (v1.29)
// 도깨비 자리는 시각만으로 정해져서(spritePos) 서버는 「남은 톡 횟수 · 다시 나오는 시각」만 들고 있다
const sprites = new Map(SPRITES.map((s) => [s.id, { id: s.id, hp: WAND.hp, back: 0, lastHit: 0 }]));
const spriteOut = (st) => ({ id: st.id, hp: st.hp, back: st.back });
const spritesMsg = () => ({ t: 'sprites', list: [...sprites.values()].filter((s) => s.back || s.hp < WAND.hp).map(spriteOut) }); // 맞았거나 잡힌 것만 (나머지는 처음 상태)
function spriteTick(now) {
  for (const st of sprites.values()) {
    if (st.back && now >= st.back) { st.back = 0; st.hp = WAND.hp; broadcast({ t: 'sprite', ...spriteOut(st) }); }
    else if (!st.back && st.hp < WAND.hp && now - st.lastHit > WAND.heal) { st.hp = WAND.hp; broadcast({ t: 'sprite', ...spriteOut(st) }); }
  }
}
/** 지팡이 불꽃 길(3D 선분) 가까이에 장작만 쌓인 모닥불이 있으면 가장 먼저 닿는 것 */
function wandTarget(me, path) {
  let best = null, bestT = Infinity;
  for (const def of FIRES) {
    if (def.kind === 'stove' ? me.tent !== def.tent : !!me.tent) continue; // 텐트 안 화로는 그 텐트 안에서만 (밖에서 벽 너머로 붙이지 않게)
    if ((def.kind === 'arena') !== (me.zone === 'arena')) continue;
    const pit = pits.get(def.id);
    if (!pit || pit.state !== 'stacked') continue;
    const rx = def.x - path.sx, ry = 0.5 - path.sy, rz = def.z - path.sz;
    const t = Math.max(0, Math.min(path.len, rx * path.dx + ry * path.dy + rz * path.dz));
    const cx = path.sx + path.dx * t - def.x, cy = path.sy + path.dy * t - 0.5, cz = path.sz + path.dz * t - def.z;
    if (Math.hypot(cx, cy, cz) > WAND.lightW) continue;
    if (t < bestT) { bestT = t; best = { pit, def }; }
  }
  return best;
}

function inv(p) {
  refreshCoins(p);
  settlePets(p);
  syncWoodQuest(p);
  remember(p);
  // 품에 안은 장작 더미가 다른 사람에게도 보이도록
  if (p._carry !== p.wood) { p._carry = p.wood; broadcast({ t: 'carry', id: p.id, n: p.wood }); }
  const msg = { t: 'inv', ...snapshotOf(p) };
  if (p.pid) {
    const data = JSON.stringify({ ...snapshotOf(p), at: Date.now() });
    msg.save = { data, sig: sign(p.pid, data) };
  }
  return msg;
}
function send(ws, msg) {
  if (ws.readyState === 1) ws.send(JSON.stringify(msg));
}
function broadcast(msg, except) {
  const data = JSON.stringify(msg);
  for (const ws of sockets) if (ws !== except && ws.readyState === 1) ws.send(data);
}
function dist(p, x, z) {
  return Math.hypot(p.x - x, p.z - z);
}
// ---------------------------------------------------------------- 모닥불 음악 (유튜브)
// 규칙: 불 붙은 모닥불에 앉은 사람만 틀 수 있고, 곡이 끝나기 전에는 아무도 바꿀 수 없다.
//       영상 끝 / 연주자가 일어나거나 나감 / 불 꺼짐 / 재생 불가 영상 이면 멈춘다.
const YT_ID = /^[A-Za-z0-9_-]{11}$/;
export function parseYouTubeId(input) {
  const s = String(input || '').trim();
  if (YT_ID.test(s)) return s;
  let u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v');
    const m = u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/?#]+)/);
    if (!id && m) id = m[1];
  }
  return id && YT_ID.test(id) ? id : null;
}
/** 유튜브 oEmbed로 제목 확인 + 외부 재생이 막힌 영상 걸러내기 */
async function lookupVideo(id) {
  try {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`,
      { signal: AbortSignal.timeout(4000) });
    if (r.status === 401 || r.status === 403) return { ok: false, why: '이 영상은 업로더가 외부 재생을 막아 뒀어요 😢' };
    if (r.status === 404 || r.status === 400) return { ok: false, why: '영상을 찾을 수 없어요. 링크를 확인해 주세요' };
    if (!r.ok) return { ok: true, title: '' };
    const j = await r.json();
    return { ok: true, title: String(j.title || '').slice(0, 80) };
  } catch {
    return { ok: true, title: '' }; // 유튜브 확인이 안 되면 일단 틀어 본다 (재생 오류는 클라이언트가 알려줌)
  }
}
function clearMusic(pit, reason) {
  if (!pit.music) return;
  const by = players.get(pit.music.by);
  if (by?.anim === 'guitar' && (by.seat?.pit === pit.id || by.tent === pit.id)) by.anim = 'sit';
  pit.music = null;
  broadcast({ t: 'musicStop', pit: pit.id, reason });
}

function leaveSeat(p) {
  if (!p.seat) return;
  const pit = pits.get(p.seat.pit);
  if (pit?.music?.by === p.id) clearMusic(pit, 'left');
  if (pit && pit.seats[p.seat.idx] === p.id) pit.seats[p.seat.idx] = null;
  p.seat = null;
  p.anim = 'idle';
  if (pit) broadcast({ t: 'pit', pit });
}

// ---------------------------------------------------------------- 루미의 부탁 진행
/** 지금 부탁이 type 행동이면 n 만큼 진행. 다 채우면 「루미에게 가 보세요」 */
function bump(p, type, n = 1) {
  const q = p.quest;
  if (!q || q.done || !q.met) return; // 루미에게 부탁을 듣기 전에는 세지 않는다
  const def = QUESTS[q.i];
  if (def.type !== type) return;
  q.p = Math.min(def.goal, q.p + n);
  if (q.p >= def.goal) {
    q.done = true;
    if (p.ws) send(p.ws, { t: 'questDone', title: def.title });
  }
  if (p.ws) send(p.ws, inv(p));
}
// 앉아 있는 시간: 불 붙은 모닥불에 앉아 있으면 5초마다 5초씩
setInterval(() => {
  for (const p of players.values()) {
    if (!p.seat) continue;
    const pit = pits.get(p.seat.pit);
    if (pit?.state === 'lit') bump(p, 'sitSec', 5);
  }
}, 5000);

function handle(ws, ctx, m) {
  if (!m || typeof m.t !== 'string') return;
  const now = Date.now();
  if (m.t === 'ping') { send(ws, { t: 'pong' }); return; } // 화면을 다시 켰을 때 연결 확인용

  if (m.t === 'join') {
    if (ctx.me) return;
    let name = String(m.name || '').trim().slice(0, 12) || `캠퍼${nextId}`;
    if (mod.isBad(name)) name = `캠퍼${nextId}`; // 🚨 욕설 이름은 「캠퍼N」으로
    const L = m.look || {};
    const look = {
      skin: pickColor(L.skin, LOOKS.skin),
      hair: pickColor(L.hair, LOOKS.hair),
      shirt: pickColor(L.shirt, LOOKS.shirt),
      pants: pickColor(L.pants, LOOKS.pants),
      hat: LOOKS.hat.some((h) => h.id === L.hat) ? L.hat : 'none',
    };
    const pid = typeof m.pid === 'string' && PID.test(m.pid) ? m.pid : null;
    const until = mod.bannedUntil(tagOf(pid)); // 🚨 접속 제한된 기기
    if (until) { send(ws, { t: 'banned', until: until === Infinity ? 0 : until }); setTimeout(() => ws.close(), 300); return; }
    // 같은 기기로 다시 들어오면(다른 탭 등) 예전 접속은 정리한다
    if (pid) {
      for (const [otherWs, otherCtx] of ctxs) {
        if (otherCtx.me?.pid === pid && otherWs !== ws) {
          remember(otherCtx.me);
          otherCtx.replaced = true;
          send(otherWs, { t: 'replaced' });
          otherWs.close();
        }
      }
    }
    const saved = pid ? restore(pid, m.save) : null;
    restoreQuotaFrom(m.quota);
    const p = {
      id: nextId++, pid, name, look,
      x: SPAWN.x + (Math.random() - 0.5) * 6, z: SPAWN.z + (Math.random() - 0.5) * 2, ry: Math.PI,
      anim: 'idle', seat: null, ly: null, lp: 0, // ly · lp: 보는 방향(월드 기준 좌우 · 위아래). 다른 사람 화면에서 고개를 돌리는 데 쓴다
      wood: saved?.wood ?? 0, stored: saved?.stored ?? 0, chops: saved?.chops ?? 0, powders: saved?.powders ?? [], quest: saved?.quest ?? validQuest(null),
      coins: saved?.coins ?? 0, coinDay: saved?.coinDay ?? '', shareDay: saved?.shareDay ?? '', eggDay: saved?.eggDay ?? '',
      resDay: saved?.resDay ?? '', resMet: saved?.resMet ?? [], food: saved?.food ?? null,
      pets: saved?.pets ?? [], petOn: onList(saved?.petOn), wands: saved?.wands ?? 0, gear: saved?.gear ?? [], gearOn: saved?.gearOn ?? 'hand', lanterns: saved?.lanterns ?? 0,
      lastTap: 0, lastCast: 0,
      tag: tagOf(pid), tent: null,
      lastChop: 0, lastChat: 0, joinedAt: Date.now(),
    };
    refreshCoins(p);
    settlePets(p); // 🐾 나가 있는 동안 펫이 모은 장작
    // 방금 전까지 있던 자리로 (새로고침)
    if (saved?.fresh && Number.isFinite(saved.x)) {
      p.x = Math.min(BOUNDS.maxX, Math.max(BOUNDS.minX, saved.x));
      p.z = Math.min(BOUNDS.maxZ, Math.max(BOUNDS.minZ, saved.z));
    }
    if (inLake(p.x, p.z, 0.4) && Math.hypot(p.x - LAKE_DECK.x, p.z - LAKE_DECK.z) > LAKE_DECK.len / 2 + 1) { p.x = SPAWN.x; p.z = SPAWN.z; } // 예전 숲길 자리가 지금은 호수
    if (tentAt(p.x, p.z)) { p.x = SPAWN.x; p.z = SPAWN.z; } // 다시 들어올 때 텐트 안이면 광장에서 (인원 확인을 건너뛰지 않게)
    p.zone = 'camp';
    if (saved?.fresh && Number.isFinite(saved.x) && inArena(saved.x, saved.z)) { p.zone = 'arena'; p.x = saved.x; p.z = saved.z; } // 아레나에서 새로고침하면 아레나에서
    else if (saved?.fresh && Number.isFinite(saved.x) && !inArena(saved.x, saved.z) && (saved.x > BOUNDS.maxX + 5 || saved.z > BOUNDS.maxZ + 5)) { p.x = SPAWN.x; p.z = SPAWN.z; } // 열기구를 타던 중이면 광장에서
    clampZone(p);
    ctx.me = p;
    p.ws = ws; // 퀘스트 진행을 이 사람에게 바로 알려 주려고 (저장 · 공개되지 않음)
    players.set(p.id, p);
    daily.join(pid, players.size);
    // 내가 쌓아둔 장작더미는 다시 내 것으로
    if (pid) {
      for (const [pitId, key] of pitOwnerKey) {
        const pit = pits.get(pitId);
        if (key === pid && pit.state !== 'empty') { pit.owner = p.id; broadcast({ t: 'pit', pit }); }
      }
    }
    send(ws, { t: 'welcome', id: p.id, zone: p.zone, me: publicPlayer(p), restored: saved ? { wood: p.wood, stored: p.stored, powders: p.powders.length } : null, pushKey: push.publicKey() });
    send(ws, inv(p));
    sendPets(p);
    send(ws, spritesMsg(Date.now()));
    send(ws, quotaMsg());
    send(ws, { t: 'wishes', list: liveWishes(Date.now()).map((w) => wishFor(w, p)) });
    broadcast({ t: 'join', player: publicPlayer(p) }, ws);
    broadcast({ t: 'sys', text: `${p.name}님이 캠핑장에 도착했어요 🏕️` });
    return;
  }

  const me = ctx.me;
  if (!me) return;

  switch (m.t) {
    case 'move': {
      if (me.seat || me.ride != null) return;
      const x = Number(m.x), z = Number(m.z), ry = Number(m.ry);
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(ry)) return;
      me.x = x; me.z = z;
      clampZone(me); // 캠핑장 · 아레나 사이는 열기구로만 오간다
      me.ry = ry;
      me.anim = ['idle', 'walk', 'run'].includes(m.anim) ? m.anim : 'idle';
      if (me.boat) me.anim = m.anim === 'row' ? 'row' : 'boat'; // 🛶 노 젓기 · 가만히 앉아 있기
      if (m.anim === 'sit' && LOUNGE_SEATS.some((st) => dist(me, st.x, st.z) < 1.0)) me.anim = 'sit'; // 흔들의자 · 벤치
      updateTent(me, ws);
      if ((m.anim === 'sit' || m.anim === 'guitar') && me.tent) { // 텐트 안 의자에 앉기 (보여 주기만). 스피커로 노래를 틀었으면 기타
        me.anim = m.anim === 'guitar' && tentRooms.get(me.tent)?.music?.by === me.id ? 'guitar' : 'sit';
      }
      break;
    }
    case 'look': { // 보는 방향 (앉아 있어도 받는다)
      const y = Number(m.y), lp = Number(m.p);
      if (!Number.isFinite(y) || !Number.isFinite(lp)) return;
      me.ly = Math.atan2(Math.sin(y), Math.cos(y));
      me.lp = Math.min(0.6, Math.max(-0.6, lp));
      break;
    }
    case 'chop': {
      const stump = STUMPS[m.stump | 0];
      if (!stump || dist(me, stump.x, stump.z) > RANGE.stump + 1.5) return;
      if (now - me.lastChop < CFG.CHOP_COOLDOWN) return;
      me.lastChop = now;
      if (me.wood >= CFG.MAX_WOOD) {
        broadcast({ t: 'act', id: me.id, a: 'chop', stump: m.stump | 0 }, ws);
        send(ws, { t: 'toast', text: '장작을 더 들 수 없어요! 창고지기 보리에게 맡겨 보세요 📦' });
        return;
      }
      me.chops += 1;
      let gained = 0;
      if (me.chops >= CFG.CHOPS_PER_WOOD) {
        me.chops = 0;
        me.wood += 1;
        gained = 1;
        // 🐾 데리고 다니는 펫도 옆에서 같이 패며 경험치 +1 (레벨이 오르면 장작을 더 빨리 모은다)
        const team = (me.petOn || []).map((k) => petOf(me, k)).filter(Boolean); // v1.32.1: 데리고 다니는 펫 모두
        if (team.length) settlePets(me, now);
        let up = false;
        for (const pet of team) {
          const before = petLevel(pet.xp).lv;
          pet.xp += 1;
          const after = petLevel(pet.xp).lv;
          if (after > before) { up = true; send(ws, { t: 'petLevel', k: pet.k, lv: after }); }
        }
        if (up) { petChanged(me); sendPets(me); }
      }
      // split: 이번 도끼질로 통나무가 갈라졌는지 (다른 사람 화면에서도 쪼개지는 연출)
      broadcast({ t: 'act', id: me.id, a: 'chop', stump: m.stump | 0, split: !!gained }, ws);
      send(ws, { ...inv(me), gained });
      break;
    }
    case 'place': { // 그루터기에 새 통나무 올리기 (연출만 공유)
      const stump = STUMPS[m.stump | 0];
      if (!stump || dist(me, stump.x, stump.z) > RANGE.stump + 1.5) return;
      broadcast({ t: 'act', id: me.id, a: 'place', stump: m.stump | 0 }, ws);
      break;
    }
    case 'npc': {
      if (dist(me, NPC.x, NPC.z) > RANGE.npc + 1.5) return;
      const q = me.quest;
      const first = !q.met;
      q.met = true;
      // 1) 마친 부탁이 있으면 ✦ 특별한 가루 (가방에 자리가 있어야)
      let reward = null, rewardBlocked = false, finished = null;
      if (q.done) {
        if (me.powders.length < CFG.MAX_POWDERS) {
          finished = QUESTS[q.i];
          reward = legendPowder(finished.reward);
          me.powders.push(reward);
          q.i = (q.i + 1) % QUESTS.length;
          if (q.i === 0) q.lap += 1;
          q.p = 0;
          q.done = false;
        } else rewardBlocked = true;
      }
      // 2) 기본 가루: 가방에 3개보다 적으면 3개까지 (장작은 필요 없다)
      const basic = [];
      while (me.powders.length < CFG.BASE_POWDERS) { const pw = randomPowder(); basic.push(pw); me.powders.push(pw); }
      syncWoodQuest(me); // 새로 받은 부탁이 「장작 N개」면 지금 든 장작부터 바로 반영
      const cur = QUESTS[q.i];
      send(ws, {
        t: 'npc', first, basic, reward, rewardBlocked, finished: finished && { title: finished.title },
        quest: { ...q, title: cur.title, desc: cur.desc, goal: cur.goal, type: cur.type, reward: cur.reward, rewardName: LEGEND_POWDERS[cur.reward].name },
        full: me.powders.length >= CFG.MAX_POWDERS,
      });
      send(ws, inv(me));
      if (finished) broadcast({ t: 'sys', text: `✨ ${me.name}님이 루미의 부탁 「${finished.title}」을(를) 들어주고 ${reward.name}를 받았어요` });
      break;
    }
    case 'quest': { // 서버가 직접 볼 수 없는 행동 (하늘 보기, 링크 공유)은 기기가 알려 준다
      if (!['stargaze', 'share'].includes(m.ev) || now - (me.lastQuestEv || 0) < 2000) return;
      me.lastQuestEv = now;
      bump(me, m.ev);
      // 💌 공유 보너스: 하루 한 번 +5 코인
      if (m.ev === 'share') {
        refreshCoins(me);
        const today = kstDay();
        if (me.shareDay !== today) {
          me.shareDay = today;
          me.coins = Math.min(CFG.MAX_COINS, me.coins + CFG.SHARE_BONUS);
          send(ws, { t: 'coinBonus', n: CFG.SHARE_BONUS });
        } else send(ws, { t: 'coinBonus', n: 0 });
        send(ws, inv(me));
      }
      break;
    }
    case 'egg': { // 숨겨진 가루병 (이스터에그): 기기마다 하루 한 번 ✦ 특별한 가루 하나
      if (dist(me, EGG.x, EGG.z) > EGG.range + 1) return;
      const today = kstDay();
      if (me.eggDay === today) { send(ws, { t: 'toast', text: '오늘은 이미 찾았어요. 내일 밤 다시 와 봐요 ✨' }); return; }
      if (me.powders.length >= CFG.MAX_POWDERS) { send(ws, { t: 'toast', text: '가방이 가루로 꽉 찼어요. 모닥불에 좀 뿌리고 와요' }); return; }
      const keys = SHOP_LEGENDS;
      const powder = legendPowder(keys[Math.floor(Math.random() * keys.length)]);
      me.eggDay = today;
      me.powders.push(powder);
      send(ws, { t: 'eggFound', powder });
      send(ws, inv(me));
      break;
    }
    case 'talk': { // 🏡 캠핑장 주민에게 말 걸기: 주민마다 하루 한 번 그 주민의 가루, 늘 있는 주민 6명 · 12명을 만나면 ✦ 특별한 가루
      const r = RESIDENTS.find((x) => x.id === m.id);
      if (!r || !residentActive(r, weather.currentTheme(), now)) return;
      const at = residentPos(r, now);
      if (dist(me, at.x, at.z) > RESIDENT_RANGE + 2) return;
      if (now - (me.lastTalk || 0) < 600) return;
      me.lastTalk = now;
      const today = kstDay(now);
      if (me.resDay !== today) { me.resDay = today; me.resMet = []; }
      const already = me.resMet.includes(r.id);
      let reward = null, full = false;
      const bonus = [];
      const md = MOODS.find((x) => x.id === m.mood);
      if (r.kind === 'comfort') { // 찻집 할머니: 기분을 고를 때마다 (하루 제한 없이) 힘든 마음엔 ✦ 위로의 풍등, 좋은 마음엔 ✦ 축하의 팡팡
        if (!md) return;
        if (me.powders.length >= CFG.MAX_POWDERS) full = true;
        else { reward = legendPowder(md.pos ? 'cheers' : 'lanterns'); me.powders.push(reward); }
        if (!already) me.resMet.push(r.id);
      } else if (!already) {
        if (me.powders.length >= CFG.MAX_POWDERS) full = true;
        else {
          reward = residentPowder(r, randomPowder);
          me.powders.push(reward);
          me.resMet.push(r.id);
          const n = ALWAYS.filter((a) => me.resMet.includes(a.id)).length;
          if (r.kind === 'always' && STAMP_GOALS.includes(n) && me.powders.length < CFG.MAX_POWDERS) {
            const keys = SHOP_LEGENDS;
            const pw = legendPowder(keys[Math.floor(Math.random() * keys.length)]);
            me.powders.push(pw);
            bonus.push(pw);
            if (n === ALWAYS.length) broadcast({ t: 'sys', text: `🏅 ${me.name}님이 오늘 캠핑장 주민 ${n}명을 모두 만났어요` });
          }
        }
      }
      const mood = md ? md.id : null;
      send(ws, { t: 'talk', id: r.id, reward, bonus, already, full, met: me.resMet, mood });
      send(ws, inv(me));
      break;
    }
    case 'buy': { // 루미 상점: ✦ 특별한 가루를 코인으로
      if (dist(me, NPC.x, NPC.z) > RANGE.npc + 2.5) return;
      if (!SHOP_LEGENDS.includes(m.effect) || now - (me.lastBuy || 0) < 300) return;
      me.lastBuy = now;
      refreshCoins(me);
      if (me.coins < CFG.LEGEND_PRICE) { send(ws, { t: 'buyFail', reason: 'coins' }); return; }
      if (me.powders.length >= CFG.MAX_POWDERS) { send(ws, { t: 'buyFail', reason: 'full' }); return; }
      me.coins -= CFG.LEGEND_PRICE;
      const powder = legendPowder(m.effect);
      me.powders.push(powder);
      send(ws, { t: 'bought', powder });
      send(ws, inv(me));
      break;
    }
    case 'store': { // 장작 창고: op 'put' 맡기기 / 'take' 찾기 (캠핑장 보리 · 아레나 콩이: 같은 창고)
      const kp = me.zone === 'arena' ? ARENA.keeper : KEEPER;
      if (dist(me, kp.x, kp.z) > RANGE.keeper + 1.5) return;
      const want = Math.max(1, Math.min(CFG.MAX_STORED, m.n | 0));
      let n = 0, reason = '';
      if (m.op === 'put') {
        n = Math.min(want, me.wood, CFG.MAX_STORED - me.stored);
        if (n > 0) { me.wood -= n; me.stored += n; bump(me, 'store', n); } else reason = me.wood ? 'storeFull' : 'noWood';
      } else if (m.op === 'take') {
        n = Math.min(want, me.stored, CFG.MAX_WOOD - me.wood);
        if (n > 0) { me.stored -= n; me.wood += n; } else reason = me.stored ? 'handsFull' : 'empty';
      } else return;
      send(ws, { t: 'stored', op: m.op, n, reason });
      send(ws, inv(me));
      break;
    }
    case 'build': {
      const pit = pits.get(m.pit);
      const def = pitDef.get(m.pit);
      if (!pit || !nearFire(me, def, 1.5)) return;
      if (pit.state !== 'empty') return;
      if (me.wood < CFG.WOOD_PER_FIRE) {
        send(ws, { t: 'toast', text: `장작이 ${CFG.WOOD_PER_FIRE}개 필요해요` });
        return;
      }
      me.wood -= CFG.WOOD_PER_FIRE;
      pit.state = 'stacked';
      pit.owner = me.id;
      if (me.pid) pitOwnerKey.set(pit.id, me.pid);
      broadcast({ t: 'pit', pit });
      send(ws, inv(me));
      break;
    }
    case 'light': {
      const pit = pits.get(m.pit);
      const def = pitDef.get(m.pit);
      if (!pit || !nearFire(me, def, 1.5)) return;
      if (pit.state !== 'stacked') return;
      pit.state = 'lit';
      pit.litAt = now;
      pit.endsAt = now + CFG.FIRE_DURATION;
      daily.light();
      broadcast({ t: 'pit', pit });
      broadcast({ t: 'act', id: me.id, a: 'light', pit: pit.id }, ws);
      bump(me, 'light');
      break;
    }
    case 'tap': { // 🔥 불씨 도깨비 공격: 든 장비의 거리 · 데미지 (치명타 15%). 체력이 0이 되면 펑! 지팡이
      const S = SPRITE_BY_ID[m.id], st = S && sprites.get(S.id);
      if (!st || st.back || S.zone !== me.zone || me.ride != null || me.seat) return;
      const G = GEAR_BY_ID[me.gearOn] || GEAR_BY_ID.hand;
      if (now - me.lastTap < G.cd - 60) return;
      const sp = spritePos(S, now);
      if (dist(me, sp.x, sp.z) > G.range + (G.kind === 'ranged' ? 1.8 : 1.2)) return; // 움직이는 중이라 조금 넉넉하게
      me.lastTap = now;
      const crit = Math.random() < WAND.crit;
      const dmg = Math.round((G.dmg[0] + Math.random() * (G.dmg[1] - G.dmg[0])) * (crit ? WAND.critMul : 1));
      st.hp = Math.max(0, st.hp - dmg); st.lastHit = now;
      const hit = { hit: me.id, dmg, crit, w: G.id, fx: me.x, fz: me.z };
      if (st.hp > 0) { broadcast({ t: 'sprite', ...spriteOut(st), ...hit }); return; }
      st.back = now + WAND.respawn;
      const full = me.wands >= WAND.max;
      if (!full) me.wands += 1;
      broadcast({ t: 'sprite', ...spriteOut(st), ...hit, caught: me.id, name: me.name, full, x: sp.x, z: sp.z });
      send(ws, inv(me));
      break;
    }
    case 'gearBuy': { // ⚔️ 장비 공방: 코인으로 장비 사기 (한 번 사면 계속, 산 장비를 바로 든다)
      const G = GEAR_BY_ID[m.id];
      const shop = GEAR_SHOPS[me.zone];
      if (!G || G.price <= 0 || !shop || me.ride != null) return;
      const f = gearFront(shop);
      if (dist(me, f.x, f.z) > RANGE.npc + 2.5) return;
      if (me.gear.includes(G.id)) return;
      refreshCoins(me);
      if (me.coins < G.price) { send(ws, { t: 'toast', text: `🪙 코인이 ${G.price}개 필요해요 (지금 ${me.coins}개)` }); return; }
      me.coins -= G.price;
      me.gear.push(G.id);
      me.gearOn = G.id;
      send(ws, { t: 'gearBought', id: G.id });
      send(ws, inv(me));
      break;
    }
    case 'gearOn': { // 가방에서 장비 바꿔 들기
      const id = m.id === 'hand' || me.gear.includes(m.id) ? m.id : null;
      if (!id || id === me.gearOn) return;
      me.gearOn = id;
      send(ws, inv(me));
      break;
    }
    case 'cast': { // 🪄 지팡이 휘두르기: 지팡이 1개 (+ 고른 가루 1개)를 쓴다
      if (me.wands < 1) { send(ws, { t: 'toast', text: '마법 지팡이가 없어요. 돌아다니는 도깨비를 톡톡 잡아 봐요 🪄' }); return; }
      if (me.seat || me.ride != null) return;
      if (now - me.lastCast < WAND.cooldown) return;
      const ry = Number(m.ry);
      if (!Number.isFinite(ry)) return;
      let powder = null;
      if (m.idx != null && m.idx >= 0) {
        powder = me.powders[m.idx | 0];
        if (!powder) return;
        if (powder.effect === 'festival') { send(ws, { t: 'toast', text: '✦ 페스티벌 가루는 아레나 객석 모닥불에 앉아 뿌려 주세요 🎤' }); return; }
        me.powders.splice(m.idx | 0, 1);
      }
      me.lastCast = now;
      me.wands -= 1;
      me.ry = ry;
      const path = wandPath(me.x, me.z, ry, m.el, m.reach);
      const hit = wandTarget(me, path);
      let end = { x: path.x, y: path.y, z: path.z }, lit = null;
      if (hit) {
        const pit = hit.pit;
        pit.state = 'lit'; pit.litAt = now; pit.endsAt = now + CFG.FIRE_DURATION;
        daily.light();
        bump(me, 'light');
        lit = pit.id; end = { x: hit.def.x, y: 0.7, z: hit.def.z };
        setTimeout(() => broadcast({ t: 'pit', pit }), 650); // 불꽃이 닿을 때 불이 붙는다
      }
      broadcast({ t: 'cast', id: me.id, name: me.name, x: me.x, z: me.z, ry, tx: end.x, ty: end.y, tz: end.z, powder, lit, zone: me.zone });
      send(ws, inv(me));
      break;
    }
    case 'feed': { // 타는 불에 장작 1개 더 넣기: 2분 연장 (남은 시간은 2시간까지)
      const pit = pits.get(m.pit);
      const def = pitDef.get(m.pit);
      if (!pit || !nearFire(me, def, 2)) return;
      if (pit.state !== 'lit') return;
      if (me.wood < 1) { send(ws, { t: 'toast', text: '넣을 장작이 없어요 🪵 (장작 패는 곳 · 창고에서 가져와요)' }); return; }
      // 언제든 장작 1개 = 2분 (10분 → 12분 → 14분…). 남은 시간은 2시간까지
      if (pit.endsAt - now + CFG.FEED_MS > CFG.FIRE_MAX) { send(ws, { t: 'toast', text: `불이 이미 넉넉하게 타고 있어요 🔥 (남은 시간은 ${CFG.FIRE_MAX / 3_600_000}시간까지 늘릴 수 있어요)` }); return; }
      const ends = pit.endsAt + CFG.FEED_MS;
      me.wood -= 1;
      pit.endsAt = ends;
      broadcast({ t: 'pit', pit, fed: me.id });
      send(ws, inv(me));
      break;
    }
    case 'sit': {
      const pit = pits.get(m.pit);
      const def = pitDef.get(m.pit);
      if (!pit || !nearFire(me, def, 2)) return;
      // 불이 없어도(빈 화로 · 쌓아 둔 장작) 의자에 앉아 쉴 수 있다. 가루 · 음악은 불이 붙어 있어야 한다
      leaveSeat(me);
      let best = -1;
      let bestD = Infinity;
      pit.seats.forEach((occ, i) => {
        if (occ !== null) return;
        const s = seatPos(def, i);
        const d = dist(me, s.x, s.z);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best < 0) {
        send(ws, { t: 'toast', text: '자리가 모두 찼어요' });
        return;
      }
      const s = seatPos(def, best);
      pit.seats[best] = me.id;
      me.seat = { pit: pit.id, idx: best };
      me.x = s.x; me.z = s.z; me.ry = s.ry; me.anim = 'sit';
      updateTent(me, ws);
      send(ws, { t: 'sat', pit: pit.id, idx: best, x: s.x, z: s.z, ry: s.ry });
      broadcast({ t: 'pit', pit });
      // 함께 불멍: 같은 모닥불에 두 사람 이상이면 앉아 있는 모두에게
      const sitters = pit.seats.filter((id) => id !== null).map((id) => players.get(id)).filter(Boolean);
      if (sitters.length >= 2) for (const sp of sitters) bump(sp, 'together');
      break;
    }
    case 'stand': {
      leaveSeat(me);
      break;
    }
    case 'throw': {
      if (!me.seat) return;
      const pit = pits.get(me.seat.pit);
      if (!pit || pit.state !== 'lit') {
        send(ws, { t: 'toast', text: '불이 붙어 있어야 가루를 뿌릴 수 있어요 🔥' });
        return;
      }
      const idx = m.idx | 0;
      const powder = me.powders[idx];
      if (!powder) return;
      if (powder.effect === 'festival' && pitDef.get(pit.id)?.kind !== 'arena') { send(ws, { t: 'toast', text: '✦ 페스티벌 가루는 불멍 아레나 객석 모닥불에서만 뿌릴 수 있어요 🎤' }); return; }
      me.powders.splice(idx, 1);
      if (powder.effect === 'festival') { // ✦ 페스티벌 쇼 (v1.25): 4가지 중 하나 (모두 같은 쇼를 본다) · 30초 안에 또 뿌리면 콤보
        festCombo = now - festLast < 30000 ? festCombo + 1 : 1; festLast = now;
        broadcast({ t: 'fx', pit: pit.id, powder, by: me.id, name: me.name, show: (Math.random() * 4) | 0, combo: festCombo });
      } else broadcast({ t: 'fx', pit: pit.id, powder, by: me.id, name: me.name });
      send(ws, inv(me));
      break;
    }
    case 'musicOpen': { // 곡 고르기 창을 열 때: 최근 곡 + 오늘 남은 검색 횟수
      send(ws, { t: 'musicMenu', recent: recentList(), left: searchesLeft(), hasKey: hasKey(), resetAt: nextReset() });
      break;
    }
    case 'search': {
      if (now - (me.lastSearch || 0) < 2500) { send(ws, { t: 'searchFail', text: '조금만 천천히 검색해 주세요' }); return; }
      me.lastSearch = now;
      search(m.q, me.pid || me.name).then((r) => {
        if (!r.cached) broadcast(quotaMsg()); // 사용량이 바뀌었으니 모두에게 새 기록을 맡긴다
        if (r.ok) send(ws, { t: 'searchResult', q: m.q, items: r.items, left: r.left, cached: r.cached });
        else send(ws, { t: 'searchFail', text: r.text, exhausted: !!r.exhausted, resetAt: r.resetAt, left: searchesLeft() });
      }).catch((e) => { console.error('[search]', e.message); send(ws, { t: 'searchFail', text: '검색하지 못했어요. 잠시 후 다시 시도해 주세요', left: searchesLeft() }); });
      break;
    }
    case 'music': {
      // 모닥불: 그 모닥불에 앉아 있어야 / 텐트: 그 텐트 안에 있어야 (블루투스 스피커)
      const inTent = !!me.tent && m.pit === me.tent;
      const pit = inTent ? tentRooms.get(me.tent) : me.seat && pits.get(me.seat.pit);
      if (!pit || pit.id !== m.pit) { send(ws, { t: 'toast', text: '모닥불이나 텐트 의자에 앉아서 음악을 틀 수 있어요' }); return; }
      if (!inTent && pit.state !== 'lit') { send(ws, { t: 'toast', text: '불이 붙어 있어야 음악을 틀 수 있어요' }); return; }
      if (pitDef.get(pit.id)?.kind === 'arena') { send(ws, { t: 'toast', text: '아레나에선 무대 음악을 함께 들어요 🎤 (무대 신청은 승강장 앞 부스에서)' }); return; }
      if (pit.music) { send(ws, { t: 'toast', text: '지금 곡이 끝나면 다른 곡을 틀 수 있어요 🎵' }); return; }
      if (now - (me.lastMusic || 0) < 3000 || ctx.musicPending) return;
      const vid = parseYouTubeId(m.vid || m.url);
      if (!vid) { send(ws, { t: 'musicFail', text: '곡을 찾지 못했어요. 다시 골라 주세요' }); return; }
      me.lastMusic = now;
      ctx.musicPending = true;
      (async () => {
        // 검색/최근 곡이면 이미 정보가 있고, 링크면 API(1유닛) 또는 oEmbed로 확인
        let info = known.get(vid);
        if (!info && hasKey()) info = (await videoInfo([vid]).catch(() => []))[0];
        if (info) {
          if (!info.embeddable) return { ok: false, why: '이 곡은 업로더가 외부 재생을 막아 뒀어요 😢' };
          if (info.live) return { ok: false, why: '라이브 방송은 틀 수 없어요' };
          if (info.duration > MAX_MUSIC_SEC) return { ok: false, why: `${MAX_MUSIC_SEC / 60}분이 넘는 영상은 모닥불에서 틀 수 없어요 ⏱️` };
          return { ok: true, ...info };
        }
        const o = await lookupVideo(vid);
        return o.ok ? { ok: true, vid, title: o.title, channel: '', thumb: '', duration: 0 } : o;
      })().then((info) => {
        ctx.musicPending = false;
        if (!info.ok) { send(ws, { t: 'musicFail', text: info.why }); return; }
        // 확인하는 사이 상황이 바뀌었을 수 있다
        if (ctx.me !== me || pit.music) return;
        if (inTent ? me.tent !== pit.id : me.seat?.pit !== pit.id || pit.state !== 'lit') return;
        const startedAt = Date.now() + 1500;
        pit.music = {
          vid, title: info.title, channel: info.channel || '', by: me.id, byName: me.name, startedAt,
          endsAt: info.duration ? startedAt + info.duration * 1000 + 2000 : 0,
        };
        me.anim = 'guitar';
        if (info.title) addRecent({ vid, title: info.title, channel: info.channel || '', thumb: info.thumb || '', duration: info.duration || 0 });
        syncRoom(pit);
        if (inTent) { // 텐트 안 일은 텐트 안 사람에게만
          for (const q of tentMembers(pit.id)) send(q.ws, { t: 'sys', text: `🔊 ${me.name}님이 스피커로 ${info.title ? `「${info.title}」` : '노래'}를 틀었어요` });
        } else {
          broadcast({ t: 'sys', text: `🎸 ${me.name}님이 ${info.title ? `「${info.title}」` : '음악'} 연주를 시작했어요` });
          bump(me, 'music');
        }
        send(ws, { t: 'musicOk' });
      }).catch((e) => { ctx.musicPending = false; console.error(e); });
      break;
    }
    case 'musicInfo': { // 클라이언트가 알려주는 영상 길이 → 끝나는 시각
      if (m.pit === 'arena') { const cur = arena.current(now); if (cur && cur.vid === m.vid) arena.setDuration(cur.id, Number(m.duration)); return; }
      const pit = roomOf(m.pit);
      const d = Number(m.duration);
      if (!pit?.music || pit.music.vid !== m.vid || pit.music.endsAt || !Number.isFinite(d)) return;
      if (d < 3 || d > 6 * 3600) return;
      if (d > MAX_MUSIC_SEC + 5) { // 링크로 넣어 길이를 미리 몰랐던 긴 영상: 재생해 보니 20분이 넘으면 멈춘다
        const dj = players.get(pit.music.by);
        if (dj?.ws) send(dj.ws, { t: 'toast', text: `⏱️ ${MAX_MUSIC_SEC / 60}분이 넘는 영상이라 멈췄어요 · 모닥불에서는 ${MAX_MUSIC_SEC / 60}분 이하 곡만 틀 수 있어요` });
        clearMusic(pit, 'long');
        syncRoom(pit);
        return;
      }
      pit.music.endsAt = pit.music.startedAt + d * 1000 + 2000;
      break;
    }
    case 'musicEnd': { // 영상 끝 / 재생 오류 보고
      if (m.pit === 'arena') return; // 아레나 무대는 시각표대로 (한 사람 기기의 재생 오류로 끝내지 않는다)
      const pit = roomOf(m.pit);
      if (!pit?.music || pit.music.vid !== m.vid) return;
      const isDJ = pit.music.by === me.id;
      if (m.reason === 'error' && isDJ) {
        const code = m.code | 0;
        const text = code === 101 || code === 150 ? '이 영상은 업로더가 외부 재생을 막아 뒀어요 😢' : '이 영상은 재생할 수 없어요';
        send(ws, { t: 'toast', text });
        clearMusic(pit, 'error');
        syncRoom(pit);
      } else if (m.reason === 'ended' && (isDJ || (pit.music.endsAt && now >= pit.music.endsAt - 8000))) {
        clearMusic(pit, 'ended');
        syncRoom(pit);
      }
      break;
    }
    case 'row': { // 🛶 노 젓는 배: 호수 나루터 잔교 옆 배 자리에서 타고(on), 잔교 · 호숫가 데크 가까이에서 내린다 (v1.34)
      if (me.zone !== 'camp' || me.seat || me.ride != null || me.tent) return;
      if (m.on) {
        const sp = ROWBOAT.camp[m.spot | 0];
        if (me.boat || !sp || dist(me, sp.land.x, sp.land.z) > 3.5) return;
        me.boat = true; me.x = sp.x; me.z = sp.z; me.ry = sp.ry; me.anim = 'boat';
        broadcast({ t: 'boat', id: me.id, on: true, x: me.x, z: me.z, ry: me.ry, zone: me.zone });
      } else {
        if (!me.boat) return;
        const L = landingOf(me.x, me.z);
        if (L.d > ROWBOAT.land + 1.5) { send(ws, { t: 'toast', text: '🛶 나루터 잔교나 호숫가 데크 가까이 가야 내릴 수 있어요' }); return; }
        me.boat = false; me.x = L.x; me.z = L.z; me.anim = 'idle';
        broadcast({ t: 'boat', id: me.id, on: false, x: me.x, z: me.z, ry: me.ry, zone: me.zone });
      }
      break;
    }
    case 'lantern': { // 🏮 호수 나루터의 등불지기에게서 등불 받기 (코인 1개, 손에 3개까지). 글씨 · 그림은 내 기기에만 두었다가 날릴 때 보낸다
      const K = LANTERN.keeper;
      if (me.zone !== 'camp' || me.boat || dist(me, K.x, K.z) > LANTERN.range + 1.5) return;
      if (now - (me.lastBuy || 0) < 400) return;
      me.lastBuy = now;
      refreshCoins(me);
      if ((me.lanterns | 0) >= LANTERN.max) { send(ws, { t: 'lanternFail', text: `등불은 ${LANTERN.max}개까지 들 수 있어요 · 먼저 호수에서 날려 보세요 🏮` }); return; }
      if (me.coins < LANTERN.price) { send(ws, { t: 'lanternFail', text: `코인이 모자라요 · 등불은 🪙${LANTERN.price}개예요` }); return; }
      me.coins -= LANTERN.price; me.lanterns = (me.lanterns | 0) + 1;
      send(ws, { t: 'lanternGot', n: me.lanterns, k: m.k | 0 });
      send(ws, inv(me));
      break;
    }
    case 'wish': { // 🏮 들고 온 등불 날리기 (호수 위 배에서 · 호숫가 가까이에서). 글씨 · 그림은 나루터에서 적어 둔 것, 40자까지, 거친 말은 가린다
      if (me.zone !== 'camp' || me.ride != null || me.tent) return;
      if (!me.boat && !inLake(me.x, me.z, 11)) { send(ws, { t: 'wishFail', text: '🏮 등불은 호숫가나 🛶 배 위에서 날릴 수 있어요' }); return; }
      if ((me.lanterns | 0) < 1) { send(ws, { t: 'wishFail', text: `등불이 없어요 · 캠핑장 호수 나루터의 등불지기 ${LANTERN.keeper.name}에게 받아 와요 (🪙${LANTERN.price})` }); return; }
      const raw = String(m.text || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, WISH.max);
      const draw = cleanDrawing(m.draw);
      if (!raw && !draw.length) { send(ws, { t: 'wishFail', text: '등불에 글씨를 적거나 그림을 그려 주세요' }); return; }
      if (now - (me.lastWish || 0) < WISH.gap) { send(ws, { t: 'wishFail', text: `등불은 ${Math.ceil((WISH.gap - (now - me.lastWish)) / 1000)}초 뒤에 또 날릴 수 있어요` }); return; }
      me.lastWish = now;
      me.lanterns -= 1;
      mod.noteChat(me.tag, `🏮 ${raw}${draw.length ? ` (그림 ${draw.length}획)` : ''}`.trim(), now); // 🚨 신고 근거 (채팅처럼 15분만 메모리에, 그림은 획 수만)
      const w = { id: wishSeq++, by: me.id, tag: me.tag, x: +me.x.toFixed(2), z: +me.z.toFixed(2), ry: +(Number(m.ry) || me.ry || 0).toFixed(2), y0: me.boat ? 0.5 : 0, at: now, color: Math.max(0, Math.min(WISH.colors.length - 1, m.color | 0)), priv: !!m.priv, text: raw ? mod.clean(raw) : '', draw };
      liveWishes(now).push(w);
      if (wishes.length > WISH.keep) wishes.shift();
      for (const q of players.values()) if (q.ws?.readyState === 1) send(q.ws, { t: 'wish', w: wishFor(w, q) });
      send(ws, inv(me));
      break;
    }
    case 'rideOn': { // 🎈 열기구 타기: 승강장에 내려앉아 있을 때, 바구니 가까이에서
      if (me.ride != null || me.seat || me.tent) return;
      const dk = dockedAt(me.zone, now, me);
      if (!dk) { send(ws, { t: 'toast', text: '🎈 열기구가 아직 도착하지 않았어요. 승강장 전광판을 확인해 주세요' }); return; }
      const { k, b } = dk;
      if (dist(me, b.x, b.z) > BALLOON.range + 1.5) return;
      if (b.next < 2) { send(ws, { t: 'toast', text: '🎈 막 출발하는 중이에요. 다음 열기구를 타 주세요' }); return; }
      const slot = riders[k].indexOf(null);
      if (slot < 0) { send(ws, { t: 'toast', text: `🎈 바구니가 꽉 찼어요 (${BALLOON.cap}명). 1분 뒤 다음 열기구를 타 주세요` }); return; }
      riders[k][slot] = me.id;
      me.ride = k * BALLOON.cap + slot; me.rideOff = null;
      me.anim = 'idle';
      const sl = basketSlot(slot);
      me.x = b.x + sl.x; me.z = b.z + sl.z;
      broadcast({ t: 'ride', id: me.id, slot: me.ride, x: me.x, z: me.z, zone: me.zone });
      break;
    }
    case 'rideMove': { // 🎈 바구니 안에서 돌아다니기 (v1.28): 바구니 기준 자리 · 방향. 가운데 버너 기둥과 가장자리 사이에서만
      if (me.ride == null) return;
      let x = Number(m.x), z = Number(m.z);
      const ry = Number(m.ry);
      if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(ry)) return;
      const d = Math.hypot(x, z) || 1e-6, rr = Math.max(0.5, Math.min(1.5, d));
      x = (x / d) * rr; z = (z / d) * rr;
      me.rideOff = { x: +x.toFixed(2), z: +z.toFixed(2), ry: +ry.toFixed(2), anim: m.anim === 'walk' ? 'walk' : 'idle' };
      broadcast({ t: 'rideMove', id: me.id, ...me.rideOff }, ws);
      break;
    }
    case 'rideOff': { // 출발 전에 내리기
      const st = me.ride != null && balloonState(now, rideOf(me.ride).k).at;
      if (!st) return;
      unride(me, st);
      break;
    }
    case 'festBuy': { // 🎤 아레나 부스: 🪙5 → ✦ 페스티벌 가루 (v1.25: 장작 → 코인)
      if (me.zone !== 'arena' || dist(me, ARENA.booth.x, ARENA.booth.z) > RANGE.npc + 2) return;
      if (now - (me.lastBuy || 0) < 400) return;
      me.lastBuy = now;
      refreshCoins(me);
      if (me.coins < CFG.FESTIVAL_PRICE) { send(ws, { t: 'festFail', reason: 'coins' }); return; }
      if (me.powders.length >= CFG.MAX_POWDERS) { send(ws, { t: 'festFail', reason: 'full' }); return; }
      me.coins -= CFG.FESTIVAL_PRICE;
      const powder = legendPowder('festival');
      me.powders.push(powder);
      send(ws, { t: 'festBought', powder });
      send(ws, inv(me));
      break;
    }
    case 'petOpen': { // 🐾 펫 창 열기: 지금까지 모은 장작으로 새로 셈
      settlePets(me, now);
      sendPets(me);
      break;
    }
    case 'petBuy': { // 🐾 펫분양소 포포: 코인으로 분양 (종류마다 한 마리)
      const D = PET_BY_ID[m.k];
      if (!D || me.zone !== 'camp' || me.ride != null || dist(me, PET_SHOP.x, PET_SHOP.z) > RANGE.npc + 2.5) return;
      if (now - (me.lastBuy || 0) < 400) return;
      me.lastBuy = now;
      refreshCoins(me);
      if (petOf(me, D.id)) { send(ws, { t: 'petFail', reason: 'owned' }); return; }
      if (me.coins < D.price) { send(ws, { t: 'petFail', reason: 'coins', price: D.price }); return; }
      me.coins -= D.price;
      settlePets(me, now);
      me.pets = [...(me.pets || []), { k: D.id, xp: 0, w: 0, at: now }];
      const first = !(me.petOn || []).length;
      me.petOn = [...(me.petOn || []), D.id]; // 새로 분양받은 펫도 바로 데리고 다닌다 (여러 마리)
      petChanged(me);
      send(ws, { t: 'petBought', k: D.id, first });
      send(ws, inv(me));
      sendPets(me);
      break;
    }
    case 'petPick': { // 데리고 다닐 펫 넣고 빼기 (v1.32.1 여러 마리, k 가 null 이면 모두 쉬게)
      const k = m.k == null ? null : String(m.k);
      if (k && !petOf(me, k)) return;
      if (now - (me.lastPetPick || 0) < 300) return;
      me.lastPetPick = now;
      settlePets(me, now); // 빠르기(자동 장작 패기)가 바뀌기 전까지 모은 것부터
      const cur = me.petOn || [], on = k && (typeof m.on === 'boolean' ? m.on : !cur.includes(k));
      me.petOn = !k ? [] : on ? [...new Set([...cur, k])] : cur.filter((x) => x !== k);
      if (!me.petOn.length) me.petHunt = false;
      petChanged(me);
      send(ws, inv(me));
      sendPets(me);
      break;
    }
    case 'petHunt': { // 🪓 자동 장작 패기 스위치 (게임 중에만): 데리고 다니는 펫이 장작터에서 혼자 빨리 모은다
      const on = !!m.on && !!(me.petOn || []).length;
      if (on === !!me.petHunt || now - (me.lastPetHunt || 0) < 500) { sendPets(me); return; }
      me.lastPetHunt = now;
      settlePets(me, now);
      me.petHunt = on;
      petChanged(me);
      sendPets(me);
      break;
    }
    case 'petTake': { // 펫들이 모은 장작 받기: 손(30개)까지, 넘치면 창고로, 그래도 남으면 바구니에 그대로
      if (now - (me.lastPetTake || 0) < 600) return;
      me.lastPetTake = now;
      settlePets(me, now);
      let hand = 0, store = 0, left = 0;
      for (const q of me.pets || []) {
        if (m.k && q.k !== m.k) continue;
        const wasFull = q.w >= PET_BY_ID[q.k].cap;
        const h = Math.min(q.w, CFG.MAX_WOOD - me.wood); me.wood += h; q.w -= h; hand += h;
        const st = Math.min(q.w, CFG.MAX_STORED - me.stored); me.stored += st; q.w -= st; store += st;
        left += q.w;
        if (wasFull && q.w < PET_BY_ID[q.k].cap) q.at = now; // 가득 차서 멈춰 있던 펫은 지금부터 다시 모은다
      }
      send(ws, { t: 'petTook', hand, store, left, k: m.k && petOf(me, m.k) ? m.k : null });
      send(ws, inv(me));
      sendPets(me);
      break;
    }
    case 'petBell': { // 바구니가 차면 알림 켜기 · 끄기
      if (!me.tag || now - (me.lastPetBell || 0) < 1500) return;
      me.lastPetBell = now;
      settlePets(me, now);
      petPush.setSub(me.tag, m.sub || null, petDue(me))
        .then((ok) => { send(ws, { t: 'petBellSet', on: ok, asked: !!m.sub }); sendPets(me); })
        .catch((e) => { console.error('[pet-push]', e.message); send(ws, { t: 'petBellSet', on: false, asked: !!m.sub, err: true }); });
      break;
    }
    case 'exchange': { // 💱 환전 (v1.25): 사용자가 넣은 장작 수만큼 5개 단위로 코인으로 (한도 없음, 최대 보유량까지만)
      const ex = EXCHANGE[me.zone];
      if (!ex || me.ride != null || dist(me, ex.x, ex.z) > RANGE.npc + 2) return;
      if (now - (me.lastEx || 0) < 600) return;
      me.lastEx = now;
      refreshCoins(me);
      if (m.dir === 'wood') { // 🔁 역환전 (v1.26.2): 코인 → 장작 (같은 비율 🪙1 = 장작 5개, 손에 들 수 있는 만큼만)
        const wantC = Number.isFinite(m.coins) ? Math.max(0, Math.floor(m.coins)) : 0;
        const k = Math.min(wantC, me.coins, Math.floor((CFG.MAX_WOOD - me.wood) / CFG.EXCHANGE_WOOD));
        if (k < 1) { send(ws, { t: 'exchanged', dir: 'wood', n: 0, reason: me.coins < 1 ? 'coins' : 'hands' }); return; }
        me.coins -= k; me.wood += k * CFG.EXCHANGE_WOOD;
        send(ws, { t: 'exchanged', dir: 'wood', n: k, wood: k * CFG.EXCHANGE_WOOD });
        send(ws, inv(me));
        break;
      }
      // 바꿀 장작 수는 사용자가 직접 넣는다 (m.wood · 5개 단위로 내림). 없으면 예전처럼 전부
      const want = Number.isFinite(m.wood) ? Math.max(0, Math.floor(m.wood)) : me.wood;
      const n = Math.min(Math.floor(Math.min(want, me.wood) / CFG.EXCHANGE_WOOD), CFG.MAX_COINS - me.coins);
      if (n < 1) { send(ws, { t: 'exchanged', n: 0, reason: me.coins >= CFG.MAX_COINS ? 'full' : 'wood' }); return; }
      me.wood -= n * CFG.EXCHANGE_WOOD; me.coins += n;
      send(ws, { t: 'exchanged', n, wood: n * CFG.EXCHANGE_WOOD });
      send(ws, inv(me));
      break;
    }
    case 'foodBuy': { // 🍢 푸드코트 (v1.25): 가게 앞에서 E 한 번 → 코인이 빠지고 손에 든다 (한 번에 하나)
      const shop = FOOD_SHOPS.find((q) => q.id === m.shop), F = shop && FOODS[shop.id];
      if (!F || me.zone !== 'arena' || me.ride != null || dist(me, shop.buy.x, shop.buy.z) > 3.4) return;
      if (now - (me.lastBuy || 0) < 400) return;
      me.lastBuy = now;
      refreshCoins(me);
      if (me.food) { send(ws, { t: 'foodFail', reason: 'holding' }); return; }
      if (me.coins < F.price) { send(ws, { t: 'foodFail', reason: 'coins', price: F.price }); return; }
      me.coins -= F.price;
      me.food = { id: shop.id, left: F.bites };
      broadcast({ t: 'food', id: me.id, food: me.food, buy: true });
      send(ws, inv(me));
      break;
    }
    case 'foodBite': { // 한 입 (비쌀수록 여러 입)
      if (!me.food || now - (me.lastBite || 0) < CFG.FOOD_BITE_MS - 400) return;
      me.lastBite = now;
      me.food.left -= 1;
      const done = me.food.left <= 0;
      const id = me.food.id;
      if (done) me.food = null;
      broadcast({ t: 'food', id: me.id, food: me.food, bite: id, done });
      remember(me);
      break;
    }
    case 'arenaOpen': { // 🎤 무대 신청 부스: 타임테이블 + 내 신청
      send(ws, { t: 'arenaMenu', ...arenaState(), mine: arena.mine(me.tag, now), held: arena.held(now), pushKey: push.publicKey(), slotMin: arena.SLOT_MIN, maxDays: arena.MAX_DAYS, perDevice: arena.PER_DEVICE, hasKey: hasKey(), left: searchesLeft() });
      break;
    }
    case 'arenaApply': {
      if (dist(me, ARENA.apply.x, ARENA.apply.z) > RANGE.npc + 3 || me.zone !== 'arena') return; // 무대 신청은 아레나 부스에서
      if (ctx.arenaPending || now - (me.lastApply || 0) < 5000) { send(ws, { t: 'arenaFail', text: '조금만 천천히 신청해 주세요' }); return; }
      const vid = parseYouTubeId(m.vid || m.url);
      if (!vid) { send(ws, { t: 'arenaFail', text: '유튜브 링크를 다시 확인해 주세요' }); return; }
      if (!me.tag) { send(ws, { t: 'arenaFail', text: '이 기기에서는 신청할 수 없어요 (저장 공간을 확인해 주세요)' }); return; }
      const at = Number(m.at);
      me.lastApply = now;
      ctx.arenaPending = true;
      checkStageVideo(vid).then(async (info) => {
        if (!info.ok) { ctx.arenaPending = false; send(ws, { t: 'arenaFail', text: info.why }); return; }
        const r = await arena.apply({ vid, title: info.title || m.title, channel: info.channel, dur: info.duration || 0, by: me.name, msg: mod.clean(m.msg), at, tag: me.tag, sub: m.sub });
        ctx.arenaPending = false;
        if (!r.ok) { send(ws, { t: 'arenaFail', text: r.why, taken: !!r.taken }); return; }
        adminPush.notify({ title: '🎤 새 무대가 올라갔어요', body: `${r.item.by} · ${arena.kstLabel(r.item.at)} · ${r.item.title} (이상하면 관리실에서 내려요)`, url: '/admin#arena', tag: 'admin-arena' });
        send(ws, { t: 'arenaApplied', item: { id: r.item.id, title: r.item.title, at: r.item.at, status: r.item.status, vid: r.item.vid, by: r.item.by, msg: r.item.msg, shared: false }, mine: arena.mine(me.tag), held: arena.held() });
      }).catch((e) => { ctx.arenaPending = false; console.error('[arena]', e.message); send(ws, { t: 'arenaFail', text: '신청하지 못했어요. 잠시 후 다시 시도해 주세요' }); });
      break;
    }
    case 'stageShare': { // 📣 내 무대 포스터를 공유했다 (v1.35): 무대마다 한 번 코인
      if (now - (me.lastStageShare || 0) < 2000) return;
      me.lastStageShare = now;
      const e = arena.markShared(String(m.id || ''), me.tag, now);
      if (e) {
        refreshCoins(me);
        me.coins = Math.min(CFG.MAX_COINS, me.coins + CFG.STAGE_SHARE_BONUS);
        bump(me, 'share');
        send(ws, { t: 'stageShared', id: e.id, n: CFG.STAGE_SHARE_BONUS, mine: arena.mine(me.tag) });
        send(ws, inv(me));
      } else send(ws, { t: 'stageShared', id: m.id, n: 0, why: e === false ? 'again' : 'gone' });
      break;
    }
    case 'stageReport': { // 🚨 지금 무대 신고 (v1.35): 신청 없이 바로 올라가니 이상한 영상은 캠퍼들이 함께 내린다
      if (now - (me.lastStageReport || 0) < 3000 || me.zone !== 'arena') return;
      me.lastStageReport = now;
      arena.reportShow(me.tag, now).then((r) => {
        if (!r) { send(ws, { t: 'toast', text: '지금 신고할 무대가 없어요' }); return; }
        if (r.again) { send(ws, { t: 'toast', text: '이미 신고했어요. 운영자가 확인하고 있어요' }); return; }
        adminPush.notify({ title: r.stopped ? '🚨 무대가 신고로 내려갔어요' : '🚨 무대 신고', body: `「${r.e.title}」 · ${r.e.by} · 신고 ${r.n}명`, url: '/admin#arena', tag: 'admin-arena' });
        send(ws, { t: 'toast', text: r.stopped ? '🚨 신고가 모여 이 무대를 내렸어요. 알려 줘서 고마워요' : '🚨 신고했어요. 운영자가 확인할게요 · 다른 캠퍼도 신고하면 바로 내려가요' });
      }).catch(() => {});
      break;
    }
    case 'boardGet': { // 캠핑장 소식 게시판
      board.snapshot()
        .then((items) => send(ws, { t: 'board', items, players: players.size }))
        .catch((e) => console.error('[board]', e.message));
      break;
    }
    case 'gbOpen': { // 방명록 펼치기
      guestbook.list()
        .then((items) => send(ws, { t: 'gbList', items: items.slice(0, 300), saved: guestbook.notionOn() }))
        .catch((e) => console.error('[guestbook]', e.message));
      break;
    }
    case 'gbWrite': {
      const text = String(m.text || '').replace(/\r/g, '').replace(/[\u0000-\u0009\u000b-\u001f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, guestbook.MAX_LEN);
      if (!text) { send(ws, { t: 'gbFail', text: '방명록에 남길 말을 적어 주세요' }); return; }
      if (now - (me.lastGb || 0) < 5000 || me.gbPending) { send(ws, { t: 'gbFail', text: '방금 남겼어요. 잠시 후에 다시 남길 수 있어요' }); return; }
      me.lastGb = now;
      me.gbPending = true;
      guestbook.write(me.name, mod.clean(text))
        .then((entry) => {
          send(ws, { t: 'gbWrote', entry });
          bump(me, 'guestbook');
          broadcast({ t: 'gbNew', entry, by: me.id }, ws);
        })
        .catch((e) => {
          console.error('[guestbook] 노션 저장 실패:', e.message);
          me.lastGb = 0;
          send(ws, { t: 'gbFail', text: '방명록을 저장하지 못했어요. 잠시 후 다시 시도해 주세요' });
        })
        .finally(() => { me.gbPending = false; });
      break;
    }
    case 'jump': { // 🦘 점프 (v1.23.4): 근처 사람들 화면에도 뛰어오르게. 텐트 안이면 그 텐트 안에만. 0.5초에 한 번
      if (now - (me.lastJump || 0) < 500 || me.ride != null) return;
      me.lastJump = now;
      updateTent(me, ws);
      const msg = { t: 'jump', id: me.id };
      if (me.tent) {
        const data = JSON.stringify(msg);
        for (const q of players.values()) if (q !== me && q.tent === me.tent && q.ws?.readyState === 1) q.ws.send(data);
      } else broadcast(msg, ws);
      break;
    }
    case 'emote': { // 감정 표현: 채팅처럼 텐트 안이면 그 텐트 안에만. 1.2초에 한 번
      const e = EMOTES.find((x) => x.id === m.e);
      if (!e || now - (me.lastEmote || 0) < 1200) return;
      me.lastEmote = now;
      updateTent(me, ws);
      const msg = { t: 'emote', id: me.id, e: e.id };
      if (me.tent) {
        const data = JSON.stringify(msg);
        for (const q of players.values()) if (q !== me && q.tent === me.tent && q.ws?.readyState === 1) q.ws.send(data);
      } else broadcast(msg, ws);
      break;
    }
    case 'report': { // 🚨 채팅에서 이름을 눌러 신고
      if (ctx.reportPending || now - (me.lastReport || 0) < 3000) { send(ws, { t: 'reported', ok: false, why: '조금만 천천히 신고해 주세요' }); return; }
      const tag = typeof m.tag === 'string' ? m.tag.slice(0, 32) : '';
      const target = [...players.values()].find((q) => q.tag && q.tag === tag);
      me.lastReport = now; ctx.reportPending = true;
      mod.report({ by: me.name, byTag: me.tag, name: target?.name || String(m.name || '').slice(0, 24), tag, reason: m.reason, note: m.note }, now)
        .then((r) => {
          send(ws, { t: 'reported', ...r });
          if (r.ok) adminPush.notify({ title: '🚨 새 신고 접수', body: `「${target?.name || String(m.name || '').slice(0, 24) || '이름 없는 캠퍼'}」 · ${m.reason}`, url: '/admin#report', tag: 'admin-report' });
        })
        .catch((e) => { console.error('[report]', e.message); send(ws, { t: 'reported', ok: false, why: '신고하지 못했어요. 잠시 후 다시 시도해 주세요' }); })
        .finally(() => { ctx.reportPending = false; });
      break;
    }
    case 'chat': {
      const raw = String(m.text || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!raw || now - me.lastChat < 400) return;
      me.lastChat = now;
      mod.noteChat(me.tag, raw, now); // 🚨 신고 근거 (15분만 메모리에)
      const text = mod.clean(raw);
      updateTent(me, ws);
      if (me.tent) {
        // 텐트 안 대화: 같은 텐트 안 사람에게만
        const msg = JSON.stringify({ t: 'chat', id: me.id, name: me.name, text, tag: me.tag, tent: me.tent });
        for (const q of players.values()) if (q.tent === me.tent && q.ws?.readyState === 1) q.ws.send(msg);
      } else broadcast({ t: 'chat', id: me.id, name: me.name, text, tag: me.tag });
      break;
    }
    default:
  }
}

// ---------------------------------------------------------------- WebSocket
const wss = new WebSocketServer({ noServer: true, maxPayload: 32768 }); // 가루를 많이 가진 사람의 저장 백업도 들어오게
server.on('upgrade', (req, socket, head) => {
  if (req.url && req.url.startsWith('/ws')) {
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  }
});

const ctxs = new Map(); // ws -> ctx
wss.on('connection', (ws) => {
  sockets.add(ws);
  const ctx = { me: null };
  ctxs.set(ws, ctx);
  // 한 사람의 연결 오류(너무 큰 메시지, 깨진 프레임, 이상한 종료 코드 등)가 서버 전체를 죽이지 않게.
  // 'error' 처리기가 없으면 Node가 프로세스를 끝내 버려서, 접속한 모두가 끊기고 광장에서 다시 시작했다 (v1.16.1)
  ws.on('error', (e) => console.warn('[ws] 연결 오류:', e.code || e.message));
  send(ws, {
    t: 'hello',
    now: Date.now(),
    pits: [...pits.values()],
    tentMusic: [...tentRooms.values()].filter((r) => r.music).map((r) => ({ tent: r.id, music: r.music })),
    theme: weather.currentTheme(),
    arena: arenaState(),
    players: [...players.values()].map(publicPlayer),
  });
  ws.on('message', (raw) => {
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    try { handle(ws, ctx, m); } catch (e) { console.error(e); }
  });
  ws.on('close', () => {
    sockets.delete(ws);
    ctxs.delete(ws);
    const me = ctx.me;
    if (!me) return;
    if (me.petHunt) { settlePets(me); me.petHunt = false; if (me.tag) petPush.schedule(me.tag, petDue(me)); } // 🪓 나가면 자동 장작 패기는 멈춘다
    remember(me);
    daily.leave(Date.now() - me.joinedAt);
    leaveSeat(me);
    if (me.ride != null) { const rr = rideOf(me.ride); if (riders[rr.k][rr.slot] === me.id) riders[rr.k][rr.slot] = null; }
    const tr = me.tent && tentRooms.get(me.tent);
    if (tr?.music?.by === me.id) { clearMusic(tr, 'left'); syncRoom(tr); }
    players.delete(me.id);
    broadcast({ t: 'leave', id: me.id });
    if (!ctx.replaced) broadcast({ t: 'sys', text: `${me.name}님이 캠핑장을 떠났어요` });
  });
});

// 위치 스냅샷 10Hz
setInterval(() => {
  if (!players.size) return;
  const list = [];
  for (const p of players.values()) {
    list.push([p.id, Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100, Math.round(p.ry * 100) / 100, p.anim,
      p.ly == null ? null : Math.round(p.ly * 100) / 100, Math.round(p.lp * 100) / 100]);
  }
  broadcast({ t: 'snap', now: Date.now(), p: list });
}, 100);

// 00시(한국 시간): 접속해 있는 사람에게도 코인을 다시 채워 준다
let coinDayNow = kstDay();
setInterval(() => {
  const today = kstDay();
  if (today === coinDayNow) return;
  coinDayNow = today;
  for (const p of players.values()) {
    if (!refreshCoins(p) || !p.ws) continue;
    send(p.ws, { t: 'coinReset', n: p.coins });
    send(p.ws, inv(p));
  }
}, 15_000);

// 모닥불 수명 체크
setInterval(() => {
  const now = Date.now();
  for (const tr of tentRooms.values()) {
    if (tr.music?.endsAt && now >= tr.music.endsAt + 5000) { clearMusic(tr, 'ended'); syncRoom(tr); }
  }
  balloonTick(now);
  showTick(now);
  spriteTick(now);
  for (const pit of pits.values()) {
    if (pit.music?.endsAt && now >= pit.music.endsAt + 5000) {
      clearMusic(pit, 'ended');
      broadcast({ t: 'pit', pit });
    }
    if (pit.state === 'lit' && now >= pit.endsAt) {
      clearMusic(pit, 'fire');
      pit.state = 'empty';
      pit.owner = null;
      pitOwnerKey.delete(pit.id);
      broadcast({ t: 'pit', pit, burnedOut: true });
    }
  }
}, 500);

server.listen(PORT, HOST, () => {
  console.log(`\n🔥 불멍 캠핑장 서버 실행 중 (${isProd ? 'production' : 'dev'})`);
  console.log(`   이 컴퓨터:      http://localhost:${PORT}`);
  const lan = lanAddresses();
  console.log(`   곡 검색:        ${hasKey() ? `켜짐 (오늘 남은 검색 ${searchesLeft()}번)` : '꺼짐 — .env 또는 환경변수에 YT_API_KEY 를 넣으면 켜져요'}`);
  console.log(`   관리자 페이지:  ${adminOn() ? `켜짐 (/admin)` : '꺼짐 — ADMIN_PASSWORD(8자 이상)를 넣으면 켜져요'}`);
  if (PUBLIC_URL) {
    console.log(`   공개 주소:      ${PUBLIC_URL}\n`);
  } else if (lan.length) {
    console.log('   같은 네트워크:  ' + lan.join('\n                   '));
    console.log('   → 같은 와이파이에 연결된 기기에서 위 주소로 접속하면 같은 서버에서 함께 놀 수 있어요.\n');
  } else {
    console.log('   (네트워크 연결을 찾지 못했어요. 와이파이를 확인하세요)\n');
  }
});

// ---------------------------------------------------------------- 캠핑장 테마 (서울 날씨 · 관리자 선택)
weather.start((theme) => broadcast({ t: 'theme', theme }));
daily.start({ secret: SAVE_SECRET });
dailyReport.start(); // 매일 00:05 전날 숫자 확정 · 일일 리포트 (12:00 재집계)
// 배포 · 재시작으로 서버가 꺼질 때 오늘 숫자를 노션에 남기고 끈다 (Render는 SIGTERM을 보낸다)
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.once(sig, () => {
    const t = setTimeout(() => process.exit(0), 5000);
    daily.flush().finally(() => { clearTimeout(t); process.exit(0); });
  });
}

// 마지막 안전망: 어디선가 놓친 오류가 있어도 서버(= 모두의 모닥불 · 자리)가 통째로 내려가지 않게 기록만 남긴다
process.on('uncaughtException', (e) => console.error('[uncaught]', e));
process.on('unhandledRejection', (e) => console.error('[unhandled]', e));
