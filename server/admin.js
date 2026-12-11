// 관리자 API (/api/admin/*)
// - 비밀번호는 환경 변수 ADMIN_PASSWORD 에만 둔다. 비어 있으면 관리자 기능 전체가 꺼진다
// - 로그인하면 12시간짜리 서명 토큰을 준다. 이후 요청은 Authorization: Bearer <토큰>
// - 비밀번호를 틀리면 IP마다 10분에 5번까지만 다시 시도할 수 있다
import crypto from 'node:crypto';
import fs from 'node:fs';
import * as guestbook from './guestbook.js';
import * as arena from './arena.js';
import * as mod from './moderation.js';
import * as adminPush from './adminPush.js';
import * as ga from './analytics.js';
import * as board from './board.js';
import { releaseNotes } from './releases.js';
import * as weather from './weather.js';
import * as daily from './daily.js';
import * as dailyReport from './dailyReport.js';
import { renderReport } from './reportHtml.js';

const PASSWORD = process.env.ADMIN_PASSWORD || '';
const SECRET = crypto.createHash('sha256').update(`admin:${PASSWORD}:${process.env.SAVE_SECRET || ''}`).digest();
const TOKEN_TTL = 12 * 60 * 60 * 1000;
const MAX_FAILS = 5;
const FAIL_WINDOW = 10 * 60 * 1000;
const VERSION = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

export const adminOn = () => PASSWORD.length >= 8;

const fails = new Map(); // ip -> { n, until }

const sign = (exp) => crypto.createHmac('sha256', SECRET).update(String(exp)).digest('base64url');
function issueToken() {
  const exp = Date.now() + TOKEN_TTL;
  return `${exp}.${sign(exp)}`;
}
function validToken(tok) {
  const [exp, sig] = String(tok || '').split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function samePassword(input) {
  const a = crypto.createHash('sha256').update(String(input)).digest();
  const b = crypto.createHash('sha256').update(PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}

function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '';
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > 16 * 1024) { reject(new Error('too large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('bad json')); }
    });
    req.on('error', reject);
  });
}

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

/**
 * /api/admin/* 요청을 처리한다. 처리했으면 true
 * @param {() => {players:number}} getStats
 */
export async function handleAdmin(req, res, getStats, hooks = {}) {
  const url = new URL(req.url || '/', 'http://x');
  if (!url.pathname.startsWith('/api/admin/')) return false;
  const route = url.pathname.slice('/api/admin/'.length);

  if (!adminOn()) { send(res, 503, { error: '관리자 기능이 꺼져 있어요. 서버 환경 변수 ADMIN_PASSWORD(8자 이상)를 설정하세요.' }); return true; }

  try {
    if (route === 'login' && req.method === 'POST') {
      const ip = clientIp(req);
      const f = fails.get(ip);
      if (f && f.n >= MAX_FAILS && f.until > Date.now()) {
        send(res, 429, { error: `비밀번호를 여러 번 틀렸어요. ${Math.ceil((f.until - Date.now()) / 60000)}분 뒤에 다시 시도하세요.` });
        return true;
      }
      const { password } = await readJson(req);
      if (typeof password === 'string' && samePassword(password)) {
        fails.delete(ip);
        send(res, 200, { token: issueToken(), ttl: TOKEN_TTL });
      } else {
        const n = f && f.until > Date.now() ? f.n + 1 : 1;
        fails.set(ip, { n, until: Date.now() + FAIL_WINDOW });
        send(res, 401, { error: '비밀번호가 맞지 않아요.' });
      }
      return true;
    }

    const auth = String(req.headers.authorization || '');
    if (!validToken(auth.replace(/^Bearer\s+/i, ''))) { send(res, 401, { error: '다시 로그인해 주세요.' }); return true; }

    if (route === 'stats' && req.method === 'GET') {
      send(res, 200, { version: VERSION, notion: guestbook.notionOn(), releases: releaseNotes(), ...getStats() });
      return true;
    }
    if (route === 'analytics' && req.method === 'GET') {
      const status = ga.analyticsStatus();
      if (!status.on) { send(res, 200, { status }); return true; }
      const range = url.searchParams.get('range') || '7d';
      const [report, realtime] = await Promise.allSettled([ga.report(range), ga.realtime()]);
      send(res, 200, {
        status,
        report: report.status === 'fulfilled' ? report.value : null,
        realtime: realtime.status === 'fulfilled' ? realtime.value : null,
        error: [report, realtime].find((x) => x.status === 'rejected')?.reason?.message || null,
      });
      return true;
    }
    // 캠핑장 소식 (게임 속 게시판 공지)
    if (route === 'daily' && req.method === 'GET') { send(res, 200, await daily.recent(14)); return true; }
    if (route === 'report-html' && req.method === 'GET') { // 일일 리포트 HTML (?day=YYYY-MM-DD)
      const day = url.searchParams.get('day') || '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) { send(res, 400, { error: '잘못된 날짜' }); return true; }
      const snap = await dailyReport.getSnapshot(day);
      if (!snap) { send(res, 404, { error: '그날 리포트가 아직 없어요' }); return true; }
      send(res, 200, { day, html: renderReport(snap) });
      return true;
    }
    if (route === 'report' && req.method === 'POST') { // 일일 리포트를 지금 다시 만들기 (?day=YYYY-MM-DD)
      const day = url.searchParams.get('day') || '';
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) { send(res, 400, { error: '잘못된 날짜' }); return true; }
      send(res, 200, await dailyReport.build(day, '수동'));
      return true;
    }
    if (route === 'theme' && req.method === 'GET') { send(res, 200, weather.status()); return true; }
    if (route === 'theme' && req.method === 'POST') {
      const { mode } = await readJson(req);
      if (!weather.setMode(mode)) { send(res, 400, { error: '알 수 없는 테마예요.' }); return true; }
      send(res, 200, weather.status());
      return true;
    }
    if (route === 'notices' && req.method === 'GET') { send(res, 200, { items: await board.listAll() }); return true; }
    if (route === 'notices' && req.method === 'POST') {
      const item = await board.create(await readJson(req));
      hooks.onBoardChange?.();
      send(res, 200, { item });
      return true;
    }
    const nm = route.match(/^notices\/([^/]+)$/);
    if (nm && req.method === 'PATCH') {
      const item = await board.update(nm[1], await readJson(req));
      hooks.onBoardChange?.();
      send(res, 200, { item });
      return true;
    }
    if (nm && req.method === 'DELETE') {
      await board.remove(nm[1]);
      hooks.onBoardChange?.();
      send(res, 200, { ok: true });
      return true;
    }
    // 🔔 관리자 알림 기기 (v1.27.3): 새 무대 신청 · 새 신고를 이 기기로
    if (route === 'push' && req.method === 'GET') { send(res, 200, await adminPush.status(url.searchParams.get('endpoint') || '')); return true; }
    if (route === 'push' && req.method === 'POST') {
      const { sub, name } = await readJson(req);
      await adminPush.add(sub, name);
      send(res, 200, await adminPush.status(sub?.endpoint));
      return true;
    }
    if (route === 'push' && req.method === 'DELETE') {
      const { endpoint } = await readJson(req);
      await adminPush.remove(String(endpoint || ''));
      send(res, 200, await adminPush.status());
      return true;
    }
    // 🚨 이용자 신고: 목록 · 처리 · 무시 · 접속 제한 (v1.27.1). 표식(기기 값)은 같은 사람 신고를 묶어 보는 데만 쓴다
    if (route === 'reports' && req.method === 'GET') {
      const items = await mod.list();
      const count = new Map(); for (const r of items) if (r.tag) count.set(r.tag, (count.get(r.tag) || 0) + 1);
      send(res, 200, { items: items.map(({ byTag, tag, ...r }) => ({ ...r, who: tag ? tag.slice(0, 4) : '', times: count.get(tag) || 1 })), notion: mod.notionOn(), now: Date.now() });
      return true;
    }
    const rm = route.match(/^reports\/([^/]+)$/);
    if (rm && req.method === 'PATCH') {
      const { status, days } = await readJson(req);
      const item = await mod.update(rm[1], { status, days });
      send(res, 200, { item: { ...item, tag: undefined, byTag: undefined } });
      return true;
    }
    // 🎤 아레나 무대 신청: 목록 · 승인/거절/대기 · 시각 바꾸기 · 지우기
    if (route === 'arena' && req.method === 'GET') {
      const items = await arena.refresh();
      send(res, 200, { items: items.map(({ tag, push, sent, ...e }) => ({ ...e, admin: tag === 'admin', bell: !!push, shared: arena.isShared({ sent }), reports: String(sent || '').split(',').filter((k) => k.startsWith('신고:')).length })), notion: arena.notionOn(), now: Date.now(), defaultDur: arena.DEFAULT_DUR });
      return true;
    }
    if (route === 'arena' && req.method === 'POST') { // 관리실에서 무대 바로 올리기
      const item = await hooks.arenaAdd(await readJson(req));
      send(res, 200, { item: { ...item, tag: undefined } });
      return true;
    }
    const am = route.match(/^arena\/([^/]+)$/);
    if (am && req.method === 'PATCH') {
      const { status, at } = await readJson(req);
      const item = await arena.update(am[1], { status, at });
      send(res, 200, { item: { ...item, tag: undefined, push: undefined, sent: undefined, bell: !!item.push, shared: arena.isShared(item), reports: String(item.sent || '').split(',').filter((k) => k.startsWith('신고:')).length } });
      return true;
    }
    if (am && req.method === 'DELETE') {
      await arena.remove(am[1]);
      send(res, 200, { ok: true });
      return true;
    }
    if (route === 'guestbook' && req.method === 'GET') {
      const items = await guestbook.refresh();
      send(res, 200, { items, notion: guestbook.notionOn() });
      return true;
    }
    const m = route.match(/^guestbook\/([^/]+)(\/reply)?$/);
    if (m && m[2] && req.method === 'POST') {
      const { reply } = await readJson(req);
      const entry = await guestbook.setReply(m[1], reply);
      hooks.onBoardChange?.();
      send(res, 200, { entry });
      return true;
    }
    if (m && !m[2] && req.method === 'DELETE') {
      await guestbook.remove(m[1]);
      send(res, 200, { ok: true });
      return true;
    }
    send(res, 404, { error: '없는 기능이에요.' });
  } catch (e) {
    console.error('[admin]', e.message);
    const bad = e.message.startsWith('잘못된') || e.message === 'bad json' || e.message === 'too large';
    send(res, bad ? 400 : 500, { error: bad ? e.message : `처리하지 못했어요: ${e.message}` });
  }
  return true;
}
