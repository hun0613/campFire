// 🔔 관리자 알림 (v1.27.3): 새 무대 신청 · 새 신고가 들어오면 관리실에서 등록한 기기로 웹 푸시
// - 관리실 「🔔 이 기기로 알림 받기」 → 구독 정보를 노션 「🔔 관리자 알림」에 한 줄 (배포 · 재시작에도 유지)
// - 여러 기기 등록 가능. 끝난 구독(404 · 410)은 자동으로 지운다
import * as push from './push.js';

const TOKEN = process.env.NOTION_TOKEN || '';
const DB = (process.env.NOTION_ADMIN_PUSH_DB || '42afcf3f621081b691bcce2bdfe847e2').replace(/-/g, '');
const VERSION = '2022-06-28';
const notionOn = () => !!(TOKEN && DB);

async function notion(path, body, method = 'POST') {
  const r = await fetch(`https://api.notion.com/v1/${path}`, {
    method, headers: { Authorization: `Bearer ${TOKEN}`, 'Notion-Version': VERSION, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${r.status} ${j.code || ''} ${j.message || ''}`.trim());
  return j;
}
const plain = (arr) => (arr || []).map((t) => t.plain_text || '').join('');
const rt = (s) => (s ? [{ text: { content: String(s).slice(0, 1900) } }] : []);

let devices = []; // [{ id, name, sub, endpoint }]
let loaded = null;
async function reload() {
  if (!notionOn()) return;
  const out = [];
  let cursor;
  do {
    const j = await notion(`databases/${DB}/query`, { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
    for (const pg of j.results || []) {
      if (pg.archived || pg.in_trash) continue;
      const p = pg.properties || {};
      const sub = plain(p['구독']?.rich_text);
      let endpoint = '';
      try { endpoint = JSON.parse(sub).endpoint || ''; } catch { /* 잘못된 줄은 건너뜀 */ }
      if (endpoint) out.push({ id: pg.id, name: plain(p['기기']?.title) || '관리자 기기', sub, endpoint });
    }
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor && out.length < 50);
  devices = out;
}
const ready = () => (loaded ||= reload().catch((e) => { loaded = null; console.error('[admin-push] 노션 읽기 실패 — 「🔔 관리자 알림」 데이터베이스에 통합(연결)을 추가했는지 확인하세요:', e.message); }));
if (notionOn() && push.pushOn()) ready().then(() => console.log(`[admin-push] 관리자 알림 기기 ${devices.length}대`));

/** 관리실에 보여 줄 상태 */
export async function status(endpoint = '') {
  await ready();
  return { on: push.pushOn(), store: notionOn(), publicKey: push.publicKey(), count: devices.length, mine: !!endpoint && devices.some((d) => d.endpoint === endpoint), names: devices.map((d) => d.name) };
}

/** 이 기기 등록 (같은 기기는 한 번만) */
export async function add(rawSub, name) {
  const sub = push.cleanSub(rawSub);
  if (!sub) throw new Error('잘못된 알림 구독 정보');
  await ready();
  const endpoint = JSON.parse(sub).endpoint;
  if (devices.some((d) => d.endpoint === endpoint)) return;
  const nm = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40) || '관리자 기기';
  let id = `local-${Date.now()}`;
  if (notionOn()) id = (await notion('pages', { parent: { database_id: DB }, properties: { 기기: { title: rt(nm) }, 구독: { rich_text: rt(sub) } } })).id;
  devices.push({ id, name: nm, sub, endpoint });
}

async function drop(d) {
  devices = devices.filter((x) => x !== d);
  if (notionOn() && !d.id.startsWith('local-')) await notion(`pages/${d.id}`, { archived: true }, 'PATCH').catch((e) => console.error('[admin-push] 지우기 실패:', e.message));
}
/** 이 기기 해제 */
export async function remove(endpoint) {
  await ready();
  for (const d of devices.filter((x) => x.endpoint === endpoint)) await drop(d);
}

/** 등록된 관리자 기기 모두에 알림 (실패해도 게임은 그대로) */
export function notify(msg) {
  if (!push.pushOn()) return;
  ready().then(() => Promise.all(devices.map(async (d) => {
    const r = await push.send(d.sub, msg);
    if (r === 'gone') await drop(d);
  }))).catch((e) => console.error('[admin-push]', e.message));
}
