// 🐾 펫 알림 (v1.28): 펫 바구니가 장작으로 가득 차면 웹 푸시
// - 펫 창에서 「바구니가 차면 알림」을 켠 기기만. 기기 표식(tag) · 알림 구독 · 펫마다 가득 차는 시각을 노션 「🐾 펫 알림」에 한 줄로
//   (접속하지 않은 동안에도, 배포 · 서버 재시작 뒤에도 제때 보내려고)
// - 접속 중이면 푸시 대신 게임 안 알림(onOnline). 보낸 시각은 지운다. 끝난 구독(404 · 410)은 줄째 지운다
import * as push from './push.js';

const TOKEN = process.env.NOTION_TOKEN || '';
const DB = (process.env.NOTION_PET_PUSH_DB || '42afcf3f621081a48820f6988a1126d4').replace(/-/g, '');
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

/** tag → { id, sub, due: [{ k, at, name, cap }] } */
const rows = new Map();
let loaded = null;
async function reload() {
  if (!notionOn()) return;
  let cursor;
  do {
    const j = await notion(`databases/${DB}/query`, { page_size: 100, ...(cursor ? { start_cursor: cursor } : {}) });
    for (const pg of j.results || []) {
      if (pg.archived || pg.in_trash) continue;
      const p = pg.properties || {};
      const tag = plain(p['기기']?.title).trim();
      if (!tag) continue;
      let due = [];
      try { due = JSON.parse(plain(p['예정']?.rich_text) || '[]'); } catch { /* 비워 둔다 */ }
      rows.set(tag, { id: pg.id, sub: plain(p['구독']?.rich_text), due: Array.isArray(due) ? due : [] });
    }
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor && rows.size < 5000);
}
const ready = () => (loaded ||= reload().catch((e) => { loaded = null; console.error('[pet-push] 노션 읽기 실패 — 「🐾 펫 알림」 데이터베이스에 통합(연결)을 추가했는지 확인하세요:', e.message); }));
if (notionOn() && push.pushOn()) ready().then(() => console.log(`[pet-push] 펫 알림 기기 ${rows.size}대`));

const props = (r, tag) => ({ 기기: { title: rt(tag) }, 구독: { rich_text: rt(r.sub) }, 예정: { rich_text: rt(JSON.stringify(r.due)) } });
const saving = new Map(); // tag → 진행 중인 쓰기 (같은 줄을 겹쳐 쓰지 않게)
function save(tag) {
  const r = rows.get(tag);
  if (!r || !notionOn()) return;
  const prev = saving.get(tag) || Promise.resolve();
  const next = prev.then(async () => {
    if (!rows.has(tag)) return;
    if (r.id) await notion(`pages/${r.id}`, { properties: props(r, tag) }, 'PATCH');
    else r.id = (await notion('pages', { parent: { database_id: DB }, properties: props(r, tag) })).id;
  }).catch((e) => console.error('[pet-push] 저장 실패:', e.message));
  saving.set(tag, next);
}
async function drop(tag) {
  const r = rows.get(tag);
  rows.delete(tag);
  await (saving.get(tag) || Promise.resolve());
  if (r?.id && notionOn()) await notion(`pages/${r.id}`, { archived: true }, 'PATCH').catch((e) => console.error('[pet-push] 지우기 실패:', e.message));
}

export const on = () => push.pushOn();
export function isOn(tag) { return rows.has(tag); }

/** 알림 켜기 (sub = 브라우저 구독) · 끄기 (sub = null) */
export async function setSub(tag, rawSub, due) {
  if (!tag) return false;
  await ready();
  if (!rawSub) { if (rows.has(tag)) await drop(tag); return false; }
  const sub = push.cleanSub(rawSub);
  if (!sub) return false;
  const r = rows.get(tag) || { id: '', sub: '', due: [] };
  r.sub = sub; r.due = due || r.due;
  rows.set(tag, r);
  save(tag);
  return true;
}

/** 펫마다 가득 차는 시각을 새로 알려 준다 (알림을 켠 기기만, 1분 넘게 바뀌었을 때만 노션에 쓴다) */
export function schedule(tag, due) {
  const r = rows.get(tag);
  if (!r) return;
  const key = (d) => d.map((x) => `${x.k}:${Math.round(x.at / 60e3)}`).sort().join(',');
  if (key(r.due) === key(due)) return;
  r.due = due;
  save(tag);
}

/** 30초마다: 때가 된 알림 보내기. online(tag) 이면 게임 안 알림으로 */
let busy = false;
export async function tick(now, online) {
  if (busy || !push.pushOn() || !rows.size) return;
  busy = true;
  try {
    for (const [tag, r] of [...rows]) {
      const ready = r.due.filter((d) => d.at <= now);
      if (!ready.length) continue;
      r.due = r.due.filter((d) => d.at > now);
      save(tag);
      for (const d of ready) {
        const msg = { title: `🐾 ${d.name}의 바구니가 가득 찼어요!`, body: `장작 ${d.cap}개를 모아 놓고 기다리고 있어요. 받으러 와요 🪵`, url: '/?utm_source=push&utm_medium=notification&utm_campaign=pet_full', tag: `pet-${d.k}` };
        if (online(tag, d)) continue; // 접속 중이면 게임 안에서 알린다
        if ((await push.send(r.sub, msg)) === 'gone') { await drop(tag); break; }
      }
    }
  } finally { busy = false; }
}
