// 🚨 운영 도구 (v1.27.1): 금칙어 가리기 · 이용자 신고 · 접속 제한
// - 금칙어: 채팅 · 이름 · 방명록 · 무대 한마디에서 욕설을 ***로 가린다 (글자 사이 공백 · 숫자 · 기호를 넣은 변형도)
// - 신고: 채팅에서 이름을 눌러 신고 → 노션 「🚨 이용자 신고」에 한 줄 (대상의 최근 채팅 몇 줄을 함께, 최근 채팅은 15분만 메모리에)
// - 접속 제한: 관리실에서 신고를 「접속 제한」(1일 · 7일 · 영구)으로 바꾸면 그 기기(표식)는 입장할 수 없다. 노션에 남겨 서버를 다시 켜도 이어진다
const TOKEN = process.env.NOTION_TOKEN || '';
const DB = (process.env.NOTION_REPORT_DB || '42afcf3f621081e68bfaefc6c930f739').replace(/-/g, '');
const VERSION = '2022-06-28';

// ---------------------------------------------------------------- 금칙어
// 글자마다 비슷한 글자를 묶는다. 단어 사이엔 공백 · 숫자 · 기호가 2개까지 끼어도 잡는다
const WORDS = [
  ['[시쉬]', '[발빨벌펄팔뻘]'], ['[씨쒸씌]', '[발빨벌펄팔뻘]'], ['[시씨]', '[바빠]', '[알랄]'], ['ㅅ', 'ㅂ'], ['ㅆ', 'ㅂ'], ['[시씨]', '[부뷰]', '[랄럴]'],
  ['[병븅빙]', '[신시딱]'], ['ㅂ', 'ㅅ'],
  ['[좆좃]'], ['[존졸]', '[나라]'], ['ㅈ', 'ㄴ'],
  ['개', '[새쌔섀세쉐]', '[끼기키꺄]'], ['개', '[색섹쉑]'], ['쌔', '끼'],
  ['미', '친', '[놈년넘새]'], ['미', '[친췬]', 'ㄴ'],
  ['[엠앰]', '창'], ['[애에]', '미', '[없뒤]'], ['니', '[애에]', '미'], ['느', '[금그]'], ['니', '미'], ['느', '[개검]', '비'], ['[애에]', '비', '없'],
  ['지', '랄'], ['[염얌]', '병'], ['씹'], ['[걸]', '레', '[년같]'], ['창', '[녀년]'], ['섹', '스'], ['야', '동'],
  ['한', '남', '충'], ['김', '치', '녀(?!석)'], ['틀', '딱'], ['급', '식', '충'],
  ['f', '[u*]', 'c', 'k'], ['s', 'h', '[i1!]', 't'], ['b', '[i1!]', 't', 'c', 'h'],
];
const GAP = '[0-9_.,\\-*~!@#$%^&()+=?/\\\\|\'"`·ㆍ]{0,2}'; // 글자 사이 숫자 · 기호 (띄어쓰기는 아래 센 욕설만)
const GAP_SP = '[\\s0-9_.,\\-*~!@#$%^&()+=?/\\\\|\'"`·ㆍ]{0,2}';
const SPACED = new Set([1, 3, 4, 6, 7]); // 「씨 발」 · 「ㅅ ㅂ」 · 「병 신」처럼 띄어 써도 잡는 말 (WORDS 번호)
const BAD = new RegExp(WORDS.map((w, i) => w.join(SPACED.has(i) ? GAP_SP : GAP)).join('|'), 'gi');

/** 욕설을 ***로 가린 문장 */
export function clean(text) {
  return String(text || '').replace(BAD, (s) => '*'.repeat(Math.min(6, Math.max(2, s.replace(/\s/g, '').length))));
}
export const isBad = (text) => { BAD.lastIndex = 0; const r = BAD.test(String(text || '')); BAD.lastIndex = 0; return r; };

// ---------------------------------------------------------------- 최근 채팅 (신고 근거, 15분만 메모리에)
const recent = new Map(); // tag → [{ at, text }]
export function noteChat(tag, text, now = Date.now()) {
  if (!tag) return;
  const list = (recent.get(tag) || []).filter((c) => now - c.at < 15 * 60e3);
  list.push({ at: now, text: String(text).slice(0, 120) });
  recent.set(tag, list.slice(-6));
}
setInterval(() => { const now = Date.now(); for (const [k, v] of recent) if (!v.some((c) => now - c.at < 15 * 60e3)) recent.delete(k); }, 5 * 60e3).unref?.();
const kstHM = (ms) => { const d = new Date(ms + 9 * 3600e3); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

// ---------------------------------------------------------------- 노션
export const notionOn = () => !!TOKEN;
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
const kstIso = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 19) + '+09:00';

export const REASONS = ['욕설 · 비하', '괴롭힘 · 위협', '음란 · 폭력', '광고 · 도배', '개인정보 노출', '기타'];
let reports = []; // [{ id, name, reason, note, chat, tag, by, byTag, status, until, created }]
const bans = new Map(); // tag → 제한 끝 (ms, 영구는 Infinity)
let onBan = () => {};
export const setOnBan = (f) => { onBan = f; };

function fromPage(pg) {
  const p = pg.properties || {};
  const untilS = p['제한 끝']?.date?.start;
  return {
    id: pg.id, name: plain(p['대상']?.title).slice(0, 24), reason: p['이유']?.select?.name || '기타',
    note: plain(p['내용']?.rich_text).slice(0, 300), chat: plain(p['최근 채팅']?.rich_text).slice(0, 1200),
    tag: plain(p['대상 표식']?.rich_text).trim(), by: plain(p['신고자']?.rich_text).slice(0, 24), byTag: plain(p['신고자 표식']?.rich_text).trim(),
    status: p['상태']?.select?.name || '접수', until: untilS ? Date.parse(untilS) || 0 : 0, created: Date.parse(pg.created_time) || 0,
  };
}
function rebuildBans() {
  bans.clear();
  const now = Date.now();
  for (const r of reports) if (r.status === '접속 제한' && r.tag) {
    const end = r.until || Infinity;
    if (end > now && end > (bans.get(r.tag) || 0)) bans.set(r.tag, end);
  }
}
async function reload() {
  const out = [];
  let cursor;
  do {
    const j = await notion(`databases/${DB}/query`, { page_size: 100, sorts: [{ timestamp: 'created_time', direction: 'descending' }], ...(cursor ? { start_cursor: cursor } : {}) });
    for (const pg of j.results || []) if (!pg.archived && !pg.in_trash) out.push(fromPage(pg));
    cursor = j.has_more ? j.next_cursor : null;
  } while (cursor && out.length < 500);
  reports = out;
  rebuildBans();
}
let loadedAt = 0, loading = null;
export function tick() {
  if (notionOn() && Date.now() - loadedAt > 5 * 60e3 && !loading) {
    loadedAt = Date.now();
    loading = reload().catch((e) => console.error('[report] 노션 읽기 실패:', e.message)).finally(() => { loading = null; });
  }
}
if (notionOn()) {
  loadedAt = Date.now();
  loading = reload().then(() => console.log(`[report] 신고 ${reports.length}개 · 접속 제한 ${bans.size}개 불러옴`))
    .catch((e) => console.error('[report] 노션 연결 실패 — 「🚨 이용자 신고」 데이터베이스에 통합(연결)을 추가했는지 확인하세요:', e.message))
    .finally(() => { loading = null; });
}

/** 접속 제한 중이면 제한 끝 (ms, 영구는 Infinity), 아니면 0 */
export function bannedUntil(tag, now = Date.now()) {
  if (!tag) return 0;
  const end = bans.get(tag) || 0;
  return end > now ? end : 0;
}

// ---------------------------------------------------------------- 신고
const sentBy = new Map(); // 신고한 기기 → [시각] (도배 막기)
/**
 * 게임에서 신고
 * @returns {{ok:boolean, why?:string}}
 */
export async function report({ by, byTag, name, tag, reason, note }, now = Date.now()) {
  if (!byTag) return { ok: false, why: '이 기기에서는 신고할 수 없어요 (저장 공간을 확인해 주세요)' };
  if (!tag || tag === byTag) return { ok: false, why: '신고할 캠퍼를 다시 골라 주세요' };
  if (!REASONS.includes(reason)) return { ok: false, why: '신고 이유를 골라 주세요' };
  const mine = (sentBy.get(byTag) || []).filter((t) => now - t < 86400e3);
  if (mine.length >= 10) return { ok: false, why: '오늘은 신고를 더 할 수 없어요. 급한 일은 문의 메일로 알려 주세요' };
  if (reports.some((r) => r.byTag === byTag && r.tag === tag && now - r.created < 10 * 60e3)) return { ok: false, why: '이 캠퍼는 방금 신고했어요. 운영자가 확인할게요' };
  const chat = (recent.get(tag) || []).filter((c) => now - c.at < 15 * 60e3).map((c) => `[${kstHM(c.at)}] ${c.text}`).join('\n');
  const r = { id: '', name: String(name || '').slice(0, 24) || '이름 없는 캠퍼', reason, note: String(note || '').replace(/\s+/g, ' ').trim().slice(0, 300), chat, tag, by: String(by || '').slice(0, 24), byTag, status: '접수', until: 0, created: now };
  if (notionOn()) {
    const pg = await notion('pages', { parent: { database_id: DB }, properties: {
      대상: { title: rt(r.name) }, 이유: { select: { name: r.reason } }, 내용: { rich_text: rt(r.note) }, '최근 채팅': { rich_text: rt(r.chat) },
      '대상 표식': { rich_text: rt(r.tag) }, 신고자: { rich_text: rt(r.by) }, '신고자 표식': { rich_text: rt(r.byTag) }, 상태: { select: { name: '접수' } },
    } });
    r.id = pg.id;
  } else r.id = `local-${now}-${Math.random().toString(36).slice(2, 7)}`;
  reports.unshift(r);
  mine.push(now); sentBy.set(byTag, mine);
  console.log(`[report] 「${r.name}」 ${r.reason}`);
  return { ok: true };
}

// ---------------------------------------------------------------- 관리실
export async function list() {
  if (notionOn()) await reload();
  return reports;
}
const validId = (id) => typeof id === 'string' && /^[0-9a-f-]{32,36}$|^local-/.test(id);
/** 상태 바꾸기. status 「접속 제한」이면 days (1 · 7 · 0=영구) */
export async function update(id, { status, days }) {
  if (!validId(id)) throw new Error('잘못된 신고 ID');
  const r = reports.find((x) => x.id === id);
  if (!r) throw new Error('잘못된 신고 ID (목록을 새로 고쳐 주세요)');
  if (!['접수', '처리', '무시', '접속 제한'].includes(status)) throw new Error('잘못된 상태');
  const until = status === '접속 제한' && Number(days) > 0 ? Date.now() + Math.min(365, Number(days)) * 86400e3 : 0;
  if (notionOn() && !id.startsWith('local-')) await notion(`pages/${id}`, { properties: { 상태: { select: { name: status } }, '제한 끝': { date: until ? { start: kstIso(until) } : null } } }, 'PATCH');
  r.status = status; r.until = until;
  rebuildBans();
  if (status === '접속 제한' && r.tag) onBan(r.tag, until || Infinity);
  return r;
}
