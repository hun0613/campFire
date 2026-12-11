// 캠핑장 관리실: 방명록 답글 · 삭제, UTM 링크와 채널별 안내 문구 만들기
import { drawPoster, parseTitle, kstDay, hhmm, dateLabel } from './poster.js';
import { QUESTS, EMOTES, SPOTS } from '../../shared/config.js';
const $ = (id) => document.getElementById(id);
const BASE = 'https://campfire-game.onrender.com/';
const TOKEN_KEY = 'campfire-admin-token';

// ---------------------------------------------------------------- 공통
function getToken() { try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } }
function setToken(t) { try { t ? sessionStorage.setItem(TOKEN_KEY, t) : sessionStorage.removeItem(TOKEN_KEY); } catch { /* 저장 못 해도 이번 화면에서는 동작 */ } memToken = t; }
let memToken = getToken();

async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(`/api/admin/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(memToken ? { Authorization: `Bearer ${memToken}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== 'login') { setToken(''); showLogin('로그인이 만료됐어요. 다시 들어와 주세요.'); throw new Error('unauthorized'); }
  if (!r.ok) throw new Error(j.error || `요청 실패 (${r.status})`);
  return j;
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('on'), 2200);
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------------------------------------------------------------- 로그인
function showLogin(msg = '') {
  $('app').classList.add('hidden');
  $('login').classList.remove('hidden');
  $('loginErr').textContent = msg;
  $('pw').focus();
}
$('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('loginBtn').disabled = true;
  $('loginErr').textContent = '';
  try {
    const { token } = await api('login', { method: 'POST', body: { password: $('pw').value } });
    setToken(token);
    $('pw').value = '';
    await start();
  } catch (err) {
    $('loginErr').textContent = err.message;
  } finally {
    $('loginBtn').disabled = false;
  }
});
$('logout').onclick = () => { setToken(''); showLogin(); };

let stats = null;
async function start() {
  stats = await api('stats');
  $('login').classList.add('hidden');
  $('app').classList.remove('hidden');
  renderStats();
  initGenerator();
  loadStats(); // 첫 화면은 통계
  loadGuestbook(); // 방명록은 미리 불러 두고 답글 대기 수를 탭에 표시
  loadArena(); // 무대 신청 대기 수도 탭에 표시
  loadReports(); // 처리할 신고 수도 탭에 표시
  initPush();
  openHashTab();
}

// ---------------------------------------------------------------- 🔔 관리자 알림 (v1.27.3): 새 무대 신청 · 새 신고를 이 기기로
const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64u8 = (s) => { const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
const push$ = { key: '', mine: false, count: 0, busy: false };
function deviceName() {
  const ua = navigator.userAgent;
  const os = /iPhone/.test(ua) ? 'iPhone' : /iPad|Macintosh.*Mobile/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : '기기';
  const br = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? '삼성 인터넷' : /CriOS|Chrome\//.test(ua) ? 'Chrome' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : '';
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone ? ' 앱' : '';
  return `${os}${br ? ` · ${br}` : ''}${app}`;
}
async function swReg() {
  try { await navigator.serviceWorker.register('/sw.js'); } catch { return null; }
  return Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 5000))]);
}
async function currentSub() { try { return await (await swReg())?.pushManager.getSubscription(); } catch { return null; } }
function renderPush() {
  const b = $('pushBtn');
  b.classList.toggle('hidden', !push$.key);
  b.textContent = push$.mine ? `🔔 알림 켜짐${push$.count > 1 ? ` · ${push$.count}대` : ''}` : '🔕 알림 받기';
  b.classList.toggle('on', push$.mine);
  b.title = push$.mine ? '이 기기로 새 무대 신청 · 새 신고 알림을 받고 있어요. 누르면 이 기기 알림을 꺼요' : '새 무대 신청 · 새 신고가 들어오면 이 기기로 알림을 받아요';
}
async function initPush() {
  const b = $('pushBtn');
  if (!canPush()) {
    // 아이폰 · 아이패드 사파리 탭은 웹 푸시를 받을 수 없다 → 홈 화면 앱 안내
    if (/iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) {
      b.classList.remove('hidden'); b.textContent = '🔕 알림 받기';
      b.onclick = () => alert('아이폰 · 아이패드는 사파리 공유 버튼 → 「홈 화면에 추가」로 관리실을 추가한 뒤, 홈 화면 아이콘으로 열어야 알림을 받을 수 있어요.');
    }
    return;
  }
  try {
    const sub = await currentSub();
    const st = await api(`push${sub ? `?endpoint=${encodeURIComponent(sub.endpoint)}` : ''}`);
    if (!st.on) return; // 서버에 알림 키가 없다
    Object.assign(push$, { key: st.publicKey, mine: st.mine, count: st.count });
    if (!st.store) toast('⚠️ 관리자 알림 저장소(노션)가 없어 서버를 다시 켜면 등록이 풀려요');
    renderPush();
  } catch (e) { if (e.message !== 'unauthorized') console.warn('[push]', e.message); }
  b.onclick = togglePush;
}
async function togglePush() {
  if (push$.busy) return;
  push$.busy = true; $('pushBtn').disabled = true;
  try {
    if (push$.mine) {
      const sub = await currentSub();
      const st = await api('push', { method: 'DELETE', body: { endpoint: sub?.endpoint || '' } });
      Object.assign(push$, { mine: false, count: st.count });
      toast('이 기기 알림을 껐어요');
    } else {
      const perm = await Notification.requestPermission(); // 누른 순간에 묻기
      if (perm !== 'granted') { toast('알림이 막혀 있어요. 브라우저 · 기기 설정에서 이 사이트 알림을 허용해 주세요'); return; }
      const reg = await swReg();
      if (!reg) throw new Error('서비스워커를 준비하지 못했어요');
      const opts = { userVisibleOnly: true, applicationServerKey: b64u8(push$.key) };
      let sub = await reg.pushManager.getSubscription();
      try { if (!sub) sub = await reg.pushManager.subscribe(opts); } catch { await sub?.unsubscribe?.(); sub = await reg.pushManager.subscribe(opts); }
      const st = await api('push', { method: 'POST', body: { sub: sub.toJSON(), name: deviceName() } });
      Object.assign(push$, { mine: st.mine, count: st.count });
      toast('🔔 이제 새 무대 신청 · 새 신고가 오면 이 기기로 알려 드려요');
    }
  } catch (e) { if (e.message !== 'unauthorized') toast(`알림을 설정하지 못했어요: ${e.message}`); }
  finally { push$.busy = false; $('pushBtn').disabled = false; renderPush(); }
}
// 알림을 눌러 들어오면 그 탭으로 (#arena · #report)
function openHashTab(hash = location.hash) {
  const t = String(hash || '').replace('#', '');
  const btn = t && document.querySelector(`.tab[data-tab="${t}"]`);
  if (btn) btn.click();
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'notify-open') openHashTab(e.data.hash); });

function renderStats() {
  $('stats').innerHTML = [
    `v${esc(stats.version)}`,
    `지금 접속 ${stats.players}명`,
    stats.notion ? '노션 연결됨' : '⚠️ 노션 미연결 (메모리 저장)',
  ].map((s) => `<span class="stat">${s}</span>`).join('');
}

// ---------------------------------------------------------------- 탭
document.querySelectorAll('.tab').forEach((b) => {
  b.onclick = () => {
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('on', x === b));
    for (const t of ['gb', 'stats', 'notice', 'arena', 'report', 'theme', 'gen']) $(`tab-${t}`).classList.toggle('hidden', b.dataset.tab !== t);
    if (b.dataset.tab === 'arena') loadArena();
    if (b.dataset.tab === 'report') loadReports();
    if (b.dataset.tab === 'theme') loadTheme();
    if (b.dataset.tab === 'notice' && !notice$.loaded) loadNotices();
    if (b.dataset.tab === 'stats' && !statsState.loaded) loadStats();
  };
});

// ---------------------------------------------------------------- 방명록
const gb = { items: [], filter: 'all', q: '' };
const fmtDate = (t) => new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });

async function loadGuestbook() {
  $('gbHint').textContent = '노션에서 불러오는 중…';
  try {
    const { items, notion } = await api('guestbook');
    gb.items = items;
    $('gbHint').textContent = notion
      ? '답글과 삭제는 노션과 게임에 바로 반영돼요. 지운 글은 노션 휴지통에서 30일 안에 되살릴 수 있어요.'
      : '노션이 연결되지 않아 서버 메모리의 방명록만 보여요. 서버를 다시 켜면 사라져요.';
    renderGuestbook();
  } catch (e) {
    if (e.message !== 'unauthorized') $('gbHint').textContent = `불러오지 못했어요: ${e.message}`;
  }
}

function renderGuestbook() {
  const todo = gb.items.filter((e) => !e.reply).length;
  $('cAll').textContent = gb.items.length;
  $('cTodo').textContent = todo;
  $('gbBadge').textContent = todo;
  $('gbBadge').classList.toggle('hidden', !todo);
  $('cDone').textContent = gb.items.length - todo;
  const q = gb.q.trim().toLowerCase();
  const list = gb.items.filter((e) =>
    (gb.filter === 'all' || (gb.filter === 'todo' ? !e.reply : !!e.reply))
    && (!q || e.name.toLowerCase().includes(q) || e.text.toLowerCase().includes(q)));
  if (!list.length) {
    $('gbList').innerHTML = `<div class="empty">${gb.items.length ? '조건에 맞는 방명록이 없어요.' : '아직 방명록이 없어요. 🏕️'}</div>`;
    return;
  }
  $('gbList').innerHTML = list.map((e) => `
    <article class="gb ${e.reply ? '' : 'todo'}" data-id="${esc(e.id)}">
      <div class="gb-head">
        <span class="gb-name">${esc(e.name)}</span>
        <span class="gb-date">${esc(fmtDate(e.at))}</span>
        <span class="badge ${e.reply ? 'done' : 'todo'}">${e.reply ? '답글 완료' : '답글 대기'}</span>
      </div>
      <div class="gb-text">${esc(e.text)}</div>
      <div class="gb-reply">
        <textarea maxlength="1000" placeholder="🔥 캠핑장 주인장으로 답글 달기">${esc(e.reply || '')}</textarea>
        <div class="gb-actions">
          <button class="btn small" data-act="save">${e.reply ? '답글 고치기' : '답글 달기'}</button>
          ${e.reply ? '<button class="btn ghost small" data-act="clear">답글 지우기</button>' : ''}
          <span class="spacer"></span>
          <span class="gb-count">${(e.reply || '').length} / 1000</span>
          <button class="btn danger small" data-act="delete">방명록 삭제</button>
        </div>
      </div>
    </article>`).join('');
}

$('gbList').addEventListener('input', (ev) => {
  if (ev.target.tagName !== 'TEXTAREA') return;
  ev.target.closest('.gb').querySelector('.gb-count').textContent = `${ev.target.value.length} / 1000`;
});
$('gbList').addEventListener('click', async (ev) => {
  const btn = ev.target.closest('button[data-act]');
  if (!btn) return;
  const card = btn.closest('.gb');
  const id = card.dataset.id;
  const entry = gb.items.find((e) => e.id === id);
  const act = btn.dataset.act;
  if (act === 'delete' && !confirm(`「${entry.name}」님의 방명록을 지울까요?\n\n${entry.text.slice(0, 80)}`)) return;
  if (act === 'clear' && !confirm('답글을 지울까요?')) return;
  card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  try {
    if (act === 'delete') {
      await api(`guestbook/${encodeURIComponent(id)}`, { method: 'DELETE' });
      gb.items = gb.items.filter((e) => e.id !== id);
      toast('방명록을 지웠어요');
    } else {
      const reply = act === 'clear' ? '' : card.querySelector('textarea').value.trim();
      if (act === 'save' && !reply) { toast('답글 내용을 적어 주세요'); card.querySelectorAll('button').forEach((b) => { b.disabled = false; }); return; }
      await api(`guestbook/${encodeURIComponent(id)}/reply`, { method: 'POST', body: { reply } });
      entry.reply = reply;
      toast(reply ? '답글을 달았어요 🔥' : '답글을 지웠어요');
    }
    renderGuestbook();
  } catch (e) {
    if (e.message !== 'unauthorized') toast(e.message);
    card.querySelectorAll('button').forEach((b) => { b.disabled = false; });
  }
});
document.querySelectorAll('#gbFilter button').forEach((b) => {
  b.onclick = () => {
    gb.filter = b.dataset.f;
    document.querySelectorAll('#gbFilter button').forEach((x) => x.classList.toggle('on', x === b));
    renderGuestbook();
  };
});
$('gbSearch').addEventListener('input', (e) => { gb.q = e.target.value; renderGuestbook(); });
$('gbReload').onclick = loadGuestbook;

// ---------------------------------------------------------------- 캠핑장 소식 (게임 속 게시판 공지)
const notice$ = { items: [], loaded: false };
async function loadNotices() {
  notice$.loaded = true;
  $('noticeList').innerHTML = '<div class="empty">불러오는 중…</div>';
  try {
    notice$.items = (await api('notices')).items;
    renderNotices();
  } catch (e) { if (e.message !== 'unauthorized') $('noticeList').innerHTML = `<div class="card err">불러오지 못했어요: ${esc(e.message)}</div>`; }
}
function renderNotices() {
  if (!notice$.items.length) { $('noticeList').innerHTML = '<div class="empty">아직 붙인 공지가 없어요. 왼쪽에서 첫 공지를 붙여 보세요 📌</div>'; return; }
  $('noticeList').innerHTML = notice$.items.map((n) => `
    <article class="gb ${n.published ? '' : 'off'}" data-id="${esc(n.id)}">
      <div class="gb-head">
        <input class="n-title" maxlength="40" value="${esc(n.title)}" aria-label="제목" />
        <span class="badge ${n.published ? 'done' : 'todo'}">${n.published ? '게시 중' : '내림'}</span>
      </div>
      <textarea class="n-text" maxlength="200" rows="3" aria-label="내용">${esc(n.text)}</textarea>
      <div class="gb-actions">
        <button class="btn small" data-act="save">고치기</button>
        <button class="btn ghost small" data-act="toggle">${n.published ? '게시 내리기' : '다시 게시'}</button>
        <span class="spacer"></span>
        <span class="gb-count">${esc(fmtDate(n.at))}</span>
        <button class="btn danger small" data-act="delete">삭제</button>
      </div>
    </article>`).join('');
}
$('noticeForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('nTitle').value.trim(), text = $('nText').value.trim();
  if (!title && !text) { toast('제목이나 내용을 적어 주세요'); return; }
  $('nSave').disabled = true;
  try {
    const { item } = await api('notices', { method: 'POST', body: { title, text, published: $('nPub').checked } });
    notice$.items.unshift(item);
    $('nTitle').value = ''; $('nText').value = '';
    renderNotices();
    toast(item.published ? '게시판에 붙였어요 📌' : '저장했어요 (게시 안 함)');
  } catch (err) { if (err.message !== 'unauthorized') toast(err.message); } finally { $('nSave').disabled = false; }
});
$('noticeList').addEventListener('click', async (ev) => {
  const btn = ev.target.closest('button[data-act]');
  if (!btn) return;
  const card = btn.closest('.gb');
  const id = card.dataset.id;
  const n = notice$.items.find((x) => x.id === id);
  const act = btn.dataset.act;
  if (act === 'delete' && !confirm(`「${n.title || n.text.slice(0, 20)}」 공지를 지울까요?`)) return;
  card.querySelectorAll('button').forEach((b) => { b.disabled = true; });
  try {
    if (act === 'delete') {
      await api(`notices/${encodeURIComponent(id)}`, { method: 'DELETE' });
      notice$.items = notice$.items.filter((x) => x.id !== id);
      toast('공지를 지웠어요');
    } else {
      const body = act === 'toggle' ? { published: !n.published } : { title: card.querySelector('.n-title').value, text: card.querySelector('.n-text').value };
      const { item } = await api(`notices/${encodeURIComponent(id)}`, { method: 'PATCH', body });
      Object.assign(n, item);
      toast(act === 'toggle' ? (n.published ? '다시 게시했어요' : '게시를 내렸어요') : '고쳤어요');
    }
    renderNotices();
  } catch (e) {
    if (e.message !== 'unauthorized') toast(e.message);
    card.querySelectorAll('button').forEach((b) => { b.disabled = false; });
  }
});
$('nReload').onclick = loadNotices;

// ---------------------------------------------------------------- 통계 (GA4)
const statsState = { range: '7d', loaded: false, timer: null };
const EVENT_LABEL = {
  game_join: '🏕️ 입장', wood_chop: '🪓 장작 패기', wood_store: '📦 장작 창고', fire_light: '🔥 불 붙이기', fire_sit: '🪵 모닥불 앉기', fire_stand: '🚶 일어나기',
  powder_use: '✨ 마법 가루', guestbook_write: '📖 방명록', music_play: '🎶 노래 틀기', view_toggle: '👁️ 시점 전환', stargaze: '🌌 하늘 보기', board_open: '📌 게시판 열기', quest_done: '💜 루미의 부탁', share: '💌 친구 초대',
  shop_open: '✨ 루미 공방 열기', powder_buy: '🪙 가루 사기', coin_share_bonus: '🪙 공유 보너스', tent_enter: '🏕️ 텐트 들어가기', tent_sit: '🛋️ 텐트 소파', block: '🚫 차단', fire_feed: '🪵 장작 더 넣기', emote: '😊 감정 표현', trail_enter: '🌊 호수 산책로 들어가기', trail_spot: '⭐ 산책로 쉼터', npc_talk: '🏡 주민과 이야기', gfx_set: '🖥️ 화질 고르기', gfx_auto: '🖥️ 자동 화질 낮춤', balloon_board: '🎈 열기구 타기', balloon_arrive: '🎈 열기구 도착', arena_timetable: '🎤 타임테이블 팻말', arena_booth: '🎤 무대 신청 부스', arena_apply: '🎤 무대 신청', festival_buy: '✦ 페스티벌 가루', jump: '🦘 점프', coin_exchange: '💱 장작 환전', food_buy: '🍢 음식 사기', food_eat: '😋 음식 다 먹기', exchange_open: '💱 환전 창 열기', festival_show: '✦ 페스티벌 쇼', push_subscribe: '🔔 알림 받기', report: '🚨 신고', pet_open: '🐾 펫 창 열기', pet_adopt: '🐾 펫 분양', pet_take: '🐾 펫 장작 받기', pet_pick: '🐾 데리고 다닐 펫', pet_level: '🐾 펫 레벨 업', pet_bell: '🐾 펫 알림', pet_hunt: '🪓 자동 장작 패기', push_join: '🔔 입장 때 알림 동의', sprite_catch: '🔥 불씨 도깨비 잡기', wand_cast: '🪄 지팡이 휘두르기', gear_open: '⚔️ 장비 공방 열기', gear_buy: '⚔️ 장비 사기', gear_equip: '⚔️ 장비 바꿔 들기', yard_enter: '🎪 부스 마당 들어가기',
};
Object.assign(EVENT_LABEL, { lantern_open: '🏮 등불 종이 열기', lantern_get: '🏮 등불 받기', lantern_release: '🏮 등불 날리기', lantern_read: '🏮 하늘 등불 읽기', row_start: '🛶 배 타기', row_end: '⚓ 배에서 내리기', map_nav: '🧭 지도 길 안내', news_open: '✨ 업데이트 소식 열기', news_close: '✨ 업데이트 소식 닫기' }); // v1.34
const DEVICE_LABEL = { mobile: '📱 모바일', desktop: '💻 PC', tablet: '📟 태블릿' };
const NVR_LABEL = { new: '🌱 처음 온 사람', returning: '🔁 다시 온 사람' };
const RANGE_LABEL = { today: '오늘', '7d': '최근 7일', '28d': '최근 28일', '90d': '최근 90일', all: '전체 (11/06~)' };
const num = (n) => Number(n || 0).toLocaleString('ko-KR');
const pct = (r) => `${Math.round((r || 0) * 100)}%`;
const dur = (sec) => {
  sec = Math.round(sec || 0);
  if (sec < 60) return `${sec}초`;
  const m = Math.floor(sec / 60), s = sec % 60;
  return m < 60 ? `${m}분${s ? ` ${s}초` : ''}` : `${Math.floor(m / 60)}시간 ${m % 60}분`;
};

// 서버가 직접 센 일별 기록 (노션 「일별 이용 기록」). GA와 따로라 GA가 빠지거나 실패해도 보인다
// 일일 리포트 HTML을 새 창으로 연다 (관리실 로그인 토큰이 필요해서 받아 온 HTML을 새 창에 쓴다)
async function openReport(day) {
  const w = window.open('', '_blank'); // 팝업 차단을 피하려고 누르는 순간 먼저 연다
  if (!w) { alert('팝업이 차단됐어요. 이 사이트의 팝업을 허용해 주세요.'); return; }
  w.document.write('<p style="font-family:sans-serif;padding:24px">리포트를 불러오는 중…</p>');
  try {
    const { html } = await api(`report-html?day=${encodeURIComponent(day)}`);
    w.document.open(); w.document.write(html); w.document.close();
  } catch (e) {
    w.document.body.innerHTML = `<p style="font-family:sans-serif;padding:24px">리포트를 열지 못했어요: ${esc(e.message)}</p>`;
  }
}
document.addEventListener('click', (e) => { const b = e.target.closest?.('.rep-open'); if (b) openReport(b.dataset.day); });

async function loadDaily() {
  try {
    const d = await api('daily');
    if (!d.on) { $('dailyBody').innerHTML = ''; return; }
    const rows = d.rows || [];
    const avg = (r) => (r.joins ? dur(Math.round((r.stayMin * 60) / r.joins)) : '–');
    const dayLabel = (s) => { const [y, m, dd] = s.split('-').map(Number); const w = '일월화수목금토'[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]; return `${m}/${dd} (${w})`; }; // 날짜 글자 그대로의 요일 (한국 0시를 UTC 로 바꾸면 하루 앞 요일이 나온다)
    $('dailyBody').innerHTML = `<div class="card">
      <h2>🗒️ 서버 기록 <small>최근 14일 · 한국 날짜</small>${help('게임 서버가 직접 센 숫자예요. GA4와 따로 세기 때문에 광고 차단 앱을 쓰는 사람도 빠지지 않고, GA4가 하루를 놓쳐도 남아요. 노션 「일별 이용 기록」에 10분마다 저장돼요. 방문자는 같은 기기를 하루 1명으로, 입장은 새로 고침 · 재접속까지 모두 세요. 이 기록은 v1.16.3부터 쌓여요. 매일 00:05에 전날 숫자를 GA4 숫자 · 방명록 수와 함께 확정하고, 「보기」를 누르면 하루 리포트가 HTML 새 창으로 열려요 (그 창에서 「HTML 저장」으로 파일도 받을 수 있어요). 12:00에 GA4를 한 번 더 집계하는데 숫자가 줄면 먼저 찍어 둔 값을 유지해요.')}</h2>
      ${rows.length ? `<div class="daily-wrap"><table class="daily">
        <thead><tr><th>날짜</th><th>방문자</th><th>입장</th><th>최대 동시</th><th>1회 머문 시간</th><th>불 붙이기</th><th>GA 방문자</th><th>방명록</th><th>리포트</th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr${i === 0 ? ' class="today"' : ''}><td>${esc(dayLabel(r.day))}${i === 0 ? ' <small>오늘</small>' : ''}</td>${r.hasServer === false ? '<td>–</td><td>–</td><td>–</td><td>–</td><td>–</td>' : `<td>${num(r.visitors)}명</td><td>${num(r.joins)}번</td><td>${num(r.peak)}명</td><td>${avg(r)}</td><td>${num(r.lights)}번</td>`}<td>${r.ga ? `${num(r.ga.users)}명` : '–'}</td><td>${r.guestbook != null ? `${num(r.guestbook)}개` : '–'}</td><td>${r.stamp ? `<button type="button" class="rep-open" data-day="${esc(r.day)}">보기</button>` : '–'}</td></tr>`).join('')}</tbody>
      </table></div>` : '<p class="hint">아직 쌓인 기록이 없어요.</p>'}
    </div>`;
  } catch (e) {
    if (e.message !== 'unauthorized') $('dailyBody').innerHTML = `<div class="card err">서버 기록을 불러오지 못했어요: ${esc(e.message)}</div>`;
  }
}

async function loadStats() {
  statsState.loaded = true;
  loadDaily();
  $('statsBody').innerHTML = '<div class="empty">GA4에서 불러오는 중…</div>';
  try {
    const [d, st] = await Promise.all([api(`analytics?range=${statsState.range}`), api('stats').catch(() => null)]);
    if (st) { stats = st; renderStats(); }
    renderStats$(d);
  } catch (e) {
    if (e.message !== 'unauthorized') $('statsBody').innerHTML = `<div class="card err">불러오지 못했어요: ${esc(e.message)}</div>`;
  }
  // 통계 탭을 보고 있는 동안 1분마다 실시간 숫자를 새로 고침
  clearInterval(statsState.timer);
  statsState.timer = setInterval(() => { if (!$('tab-stats').classList.contains('hidden')) loadStats(); }, 60_000);
}

function setupGuide(st) {
  const step = (ok, text) => `<li class="${ok ? 'ok' : ''}">${ok ? '✅' : '⬜️'} ${text}</li>`;
  return `<div class="card setup">
    <h2>📊 GA4 통계를 연결해 주세요</h2>
    <p class="hint">관리실 서버가 GA4를 읽을 수 있게 구글 서비스 계정을 연결해야 해요.</p>
    <ol>
      ${step(st.property, '서버 환경 변수 <code>GA_PROPERTY_ID</code> (GA4 속성 ID, 숫자)')}
      ${step(st.key, '서버 환경 변수 <code>GA_SA_KEY</code> (서비스 계정 키)')}
      ${step(false, `GA4 관리 → 속성 액세스 관리에 ${st.email ? `<code>${esc(st.email)}</code>` : '서비스 계정 이메일'}을 「뷰어」로 추가`)}
    </ol>
    <p class="hint">로컬은 <code>node scripts/set-ga-key.mjs &lt;키파일&gt; &lt;속성ID&gt;</code>, Render는 Environment에 같은 값을 넣고 다시 배포하면 켜져요.</p>
  </div>`;
}

// 지표 이름 옆 ? 아이콘 (마우스를 올리거나 누르면 설명)
const help = (text) => `<button type="button" class="help" aria-label="설명 보기" data-help="${esc(text)}">?</button>`;

function kpi(label, value, sub = '', tip = '') {
  return `<div class="kpi-tile"><span>${label}${tip ? help(tip) : ''}</span><b>${value}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
}

// 한 가지 색의 가로 막대 목록 (값 순서대로)
function barList(items, { valueFmt = num, sub } = {}) {
  const max = Math.max(1, ...items.map((x) => x.value));
  if (!items.length) return '<p class="hint">아직 데이터가 없어요.</p>';
  return `<ul class="bars">${items.map((x) => `
    <li title="${esc(x.label)}: ${valueFmt(x.value)}${sub ? ` · ${sub(x)}` : ''}">
      <span class="bar-label">${esc(x.label)}</span>
      <span class="bar-track"><span class="bar-fill${x.value ? '' : ' zero'}" style="width:${(x.value / max) * 100}%"></span></span>
      <span class="bar-val">${valueFmt(x.value)}${sub ? `<small>${sub(x)}</small>` : ''}</span>
    </li>`).join('')}</ul>`;
}

// 일별 방문자 선 그래프 (14일~전체, 한 줄, 마우스를 올리면 그날 숫자)
function trendChart(trend) {
  const W = 1100, H = 280, P = { l: 40, r: 16, t: 16, b: 30 };
  const max = Math.max(4, ...trend.map((d) => d.users));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const x = (i) => P.l + (i * (W - P.l - P.r)) / (trend.length - 1);
  const y = (v) => H - P.b - (v / top) * (H - P.t - P.b);
  const pts = trend.map((d, i) => `${x(i).toFixed(1)},${y(d.users).toFixed(1)}`).join(' ');
  const grid = [0, 0.5, 1].map((f) => {
    const v = Math.round(top * f);
    return `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${P.l - 6}" y="${y(v) + 4}" class="axis" text-anchor="end">${v}</text>`;
  }).join('');
  const lab = (d) => `${Number(d.date.slice(4, 6))}/${Number(d.date.slice(6))}`;
  const every = Math.max(2, Math.ceil(trend.length / 14)); // 날짜 글자는 14개 안팎만
  const dotR = trend.length > 40 ? 2.5 : 4;
  const xl = trend.map((d, i) => ((trend.length - 1 - i) % every === 0 ? `<text x="${x(i)}" y="${H - 8}" class="axis" text-anchor="middle">${lab(d)}</text>` : '')).join('');
  const hits = trend.map((d, i) => `<g class="pt" data-tip="${lab(d)} · 방문자 ${d.users}명 · 처음 온 사람 ${d.newUsers}명 · 입장 ${d.joins}번">
      <rect x="${x(i) - (W - P.l - P.r) / (trend.length - 1) / 2}" y="${P.t}" width="${(W - P.l - P.r) / (trend.length - 1)}" height="${H - P.t - P.b}" fill="transparent"/>
      <circle cx="${x(i)}" cy="${y(d.users)}" r="${dotR}" class="dot"/></g>`).join('');
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" class="trend" role="img" aria-label="일별 방문자">
    ${grid}${xl}<polyline points="${pts}" class="line"/>${hits}</svg><div class="tip" hidden></div></div>`;
}

// 시간대별 방문자 세로 막대 (0~23시, 마우스를 올리면 그 시간 숫자)
const BANDS = [
  { name: '새벽', from: 0, to: 6 },
  { name: '오전', from: 6, to: 12 },
  { name: '오후', from: 12, to: 18 },
  { name: '저녁 · 밤', from: 18, to: 24 },
];
const hourLabel = (h) => `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}시`;
function hourChart(hours) {
  const narrow = innerWidth < 640; // 휴대폰에서는 좁은 그림으로 그려 글자가 읽히게
  const W = narrow ? 480 : 1100, H = narrow ? 230 : 240, P = { l: narrow ? 30 : 40, r: 8, t: 26, b: 30 };
  const max = Math.max(4, ...hours.map((d) => d.users));
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  const top = Math.ceil(max / step) * step;
  const cw = (W - P.l - P.r) / 24, bw = Math.max(6, cw - 6);
  const y = (v) => H - P.b - (v / top) * (H - P.t - P.b);
  const grid = [0, 0.5, 1].map((f) => {
    const v = Math.round(top * f);
    return `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${P.l - 6}" y="${y(v) + 4}" class="axis" text-anchor="end">${v}</text>`;
  }).join('');
  // 시간대 구분선과 이름
  const bands = BANDS.map((b) => `${b.from ? `<line x1="${P.l + b.from * cw}" x2="${P.l + b.from * cw}" y1="${P.t - 14}" y2="${H - P.b}" class="band-line"/>` : ''}
    <text x="${P.l + ((b.from + b.to) / 2) * cw}" y="${P.t - 10}" class="band-name" text-anchor="middle">${b.name}</text>`).join('');
  const xl = hours.map((d) => (d.hour % 3 === 0 ? `<text x="${P.l + (d.hour + 0.5) * cw}" y="${H - 8}" class="axis" text-anchor="middle">${d.hour}시</text>` : '')).join('');
  const bars = hours.map((d) => {
    const bh = Math.max(d.users ? 3 : 0, H - P.b - y(d.users));
    const avg = d.users ? ` · 1인당 ${dur(Math.round(d.engagementSec / d.users))}` : '';
    const r = Math.min(4, bw / 2, bh);
    const x0 = P.l + d.hour * cw + (cw - bw) / 2, y0 = H - P.b - bh;
    // 위쪽만 둥근 막대
    const path = bh ? `M${x0},${H - P.b} V${y0 + r} Q${x0},${y0} ${x0 + r},${y0} H${x0 + bw - r} Q${x0 + bw},${y0} ${x0 + bw},${y0 + r} V${H - P.b} Z` : '';
    return `<g class="pt" data-tip="${hourLabel(d.hour)}~${(d.hour + 1) % 12 || 12}시 · 방문자 ${num(d.users)}명 · 입장 ${num(d.joins)}번${avg}">
      <rect x="${P.l + d.hour * cw}" y="${P.t}" width="${cw}" height="${H - P.t - P.b}" fill="transparent"/>
      ${path ? `<path d="${path}" class="col"/>` : ''}</g>`;
  }).join('');
  return `<div class="chart-wrap"><svg viewBox="0 0 ${W} ${H}" class="trend hours${narrow ? ' narrow' : ''}" role="img" aria-label="시간대별 방문자">
    ${grid}${bands}${xl}${bars}</svg><div class="tip" hidden></div></div>`;
}

function hourSection(r) {
  if (!r.hours) return `<div class="card"><h2>언제 많이 오나요</h2><p class="hint">시간대 조회에 실패했어요${r.hourError ? `: ${esc(r.hourError)}` : ''}</p></div>`;
  const total = r.hours.reduce((s, d) => s + d.users, 0);
  const sums = BANDS.map((b) => ({ ...b, users: r.hours.slice(b.from, b.to).reduce((s, d) => s + d.users, 0) }));
  const best = total ? sums.reduce((a, b) => (b.users > a.users ? b : a)) : null;
  const peak = total ? r.hours.reduce((a, b) => (b.users > a.users ? b : a)) : null;
  const DAY = ['일', '월', '화', '수', '목', '금', '토'];
  const days = [1, 2, 3, 4, 5, 6, 0].map((i) => r.weekdays[i]); // 월요일부터
  const tz = r.timeZone && r.timeZone !== 'Asia/Seoul'
    ? `<p class="hint">⚠️ GA4 속성 시간대가 <code>${esc(r.timeZone)}</code> 이라서 시간이 한국 시간과 달라요. GA4 관리 → 속성 세부정보에서 시간대를 대한민국으로 바꾸세요.</p>` : '';
  return `<div class="card">
      <h2>언제 많이 오나요 <small>${RANGE_LABEL[r.range]}</small>${help('하루를 새벽(0~6시) · 오전(6~12시) · 오후(12~18시) · 저녁·밤(18~24시)으로 나눠 방문자를 세요 (한국 시간). 한 사람이 오전과 밤에 두 번 오면 양쪽에 다 세서, 합치면 위의 방문자 수보다 커요. 막대에 마우스를 올리면 그 시간의 입장 횟수와 1인당 머문 시간도 보여요.')}</h2>
      ${total ? `<p class="peak">가장 붐비는 때는 <b>${best.name}</b>, 그중에서도 <b>${hourLabel(peak.hour)}</b>대예요.</p>` : '<p class="hint">아직 데이터가 없어요.</p>'}
      <div class="bands">${sums.map((b) => `<div class="band${b === best ? ' best' : ''}"><span>${b.name} <small>${b.from}~${b.to}시</small></span><b>${num(b.users)}명</b><small>${total ? pct(b.users / total) : '–'}</small></div>`).join('')}</div>
      <div class="hours-2">
        ${hourChart(r.hours)}
        <div><p class="hint" style="margin:0">요일별 방문자${help('요일마다 방문자 수예요. 「최근 7일」에서는 요일마다 하루씩, 「최근 28일」에서는 4번씩 더한 값이에요.')}</p>
        ${barList(days.map((d) => ({ label: `${DAY[d.day]}요일`, value: d.users })), { valueFmt: (v) => `${num(v)}명` })}</div>
      </div>
      ${tz}
    </div>`;
}

// 💜 루미의 부탁: 부탁 10개를 순서대로, 각각 몇 명이 해냈는지 (어디서 멈추는지 보이게)
const EMOTE_LABEL = Object.fromEntries(EMOTES.map((e) => [e.id, `${e.e} ${e.label}`]));
const SPOT_LABEL = Object.fromEntries(SPOTS.map((s) => [s.id, `${s.icon} ${s.name}`]));
function questSection(r) {
  const ev = (n) => r.events.find((e) => e.name === n) || { count: 0, users: 0 };
  const done = ev('quest_done'), store = ev('wood_store'), share = ev('share'), emo = ev('emote'), trailIn = ev('trail_enter'), spotEv = ev('trail_spot');
  const x = r.extras || {};
  const waiting = '<p class="hint">⏳ 세부 정보는 GA4에 맞춤 측정기준을 등록한 뒤 들어온 데이터부터 보여요. 하루쯤 지나면 채워져요.</p>';
  let body;
  if (x.error) body = `<p class="hint">세부 조회에 실패했어요: ${esc(x.error)}</p>`;
  else if (!x.quests?.length) body = done.count ? waiting : '<p class="hint">아직 루미의 부탁을 해낸 사람이 없어요.</p>';
  else {
    const by = new Map(x.quests.map((q) => [q.name, q]));
    const max = Math.max(1, ...x.quests.map((q) => q.users));
    body = `<ol class="quest-funnel">${QUESTS.map((q, i) => {
      const v = by.get(q.title) || { users: 0, count: 0 };
      return `<li title="${esc(q.title)}: ${num(v.users)}명 · ${num(v.count)}번">
        <span class="qf-no">${i + 1}</span><span class="bar-label">${esc(q.title)}</span>
        <span class="bar-track"><span class="bar-fill${v.users ? '' : ' zero'}" style="width:${(v.users / max) * 100}%"></span></span>
        <span class="bar-val">${num(v.users)}명</span></li>`;
    }).join('')}</ol>`;
  }
  const STORE = { put: '📥 맡기기', take: '📤 찾기' }, SHARE = { share: '📱 공유 창', copy: '📋 링크 복사' };
  const mini = (list, labels, unit) => (list?.length ? barList(list.map((v) => ({ label: labels[v.name] || v.name, value: v.count, users: v.users })), { valueFmt: (n) => `${num(n)}번`, sub: (v) => `${num(v.users)}명` }) : `<p class="hint">${unit}</p>`);
  return `<div class="card">
      <h2>💜 루미의 부탁 <small>${RANGE_LABEL[r.range]}</small>${help('부탁 10개를 순서대로 놓고, 각 부탁을 해낸 사람 수를 보여 줘요. 막대가 갑자기 짧아지는 곳이 사람들이 멈추는 부탁이에요. 「함께 불멍」은 다른 사람이 있어야 해서 낮게 나올 수 있어요.')}</h2>
      <p class="peak">부탁 완료 <b>${num(done.count)}번</b> · ${num(done.users)}명 &nbsp;·&nbsp; 💌 친구 초대 <b>${num(share.count)}번</b> · 📦 창고 이용 <b>${num(store.count)}번</b></p>
      <div class="hours-2">
        <div>${body}</div>
        <div>
          <p class="hint" style="margin:0">📦 창고 맡기기 · 찾기${help('창고지기 보리에게 장작을 맡긴 횟수와 찾아간 횟수예요. 맡기기만 많으면 장작을 쌓아 두고 잘 쓰지 않는다는 뜻이에요.')}</p>
          ${mini(x.error ? [] : x.store, STORE, x.error ? '–' : store.count ? '⏳ 데이터가 쌓이는 중이에요' : '아직 창고를 쓴 사람이 없어요')}
          <p class="hint" style="margin:14px 0 0">💌 친구 초대 방식${help('💌 버튼을 눌러 휴대폰 공유 창으로 보냈는지, PC에서 링크를 복사했는지예요. 실제로 들어온 친구 수는 「유입 경로」의 friend / share 에서 봐요.')}</p>
          ${mini(x.error ? [] : x.share, SHARE, x.error ? '–' : share.count ? '⏳ 데이터가 쌓이는 중이에요' : '아직 초대 링크를 보낸 사람이 없어요')}
          <p class="hint" style="margin:14px 0 0">😊 감정 표현 <b>${num(emo.count)}번</b> · ${num(emo.users)}명${help('캠퍼들이 어떤 감정 표현을 많이 썼는지예요. 맞춤 측정기준(emote)을 등록한 날부터 쌓여요.')}</p>
          ${mini(x.emotes || [], EMOTE_LABEL, x.emoteError ? '⏳ GA4에 방금 등록한 측정기준이라 하루쯤 지나면 보여요' : emo.count ? '⏳ 데이터가 쌓이는 중이에요' : '아직 감정 표현을 쓴 사람이 없어요')}
          <p class="hint" style="margin:14px 0 0">🌊 호수 산책로 <b>${num(trailIn.users)}명</b> 산책 · 쉼터 도착 ${num(spotEv.count)}번${help('호수 산책로에 나간 사람 수와, 쉼터 · 들판마다 도착한 횟수 · 사람 수예요 (같은 접속에서는 곳마다 한 번만 세요). 막대가 긴 곳이 많이 들르는 곳이에요. 맞춤 측정기준(spot)을 등록한 날부터 쌓여요.')}</p>
          ${mini(x.spots || [], SPOT_LABEL, x.spotError ? '⏳ GA4에 spot 측정기준을 등록하면 하루쯤 지나 보여요' : spotEv.count ? '⏳ 데이터가 쌓이는 중이에요' : '아직 산책로 쉼터에 도착한 사람이 없어요')}
        </div>
      </div>
    </div>`;
}

// 🎤 불멍 아레나 (v1.23.4): 어디서 시간을 보내는지 · 열기구 → 아레나 → 무대 신청까지 어디서 멈추는지
function arenaSection(r) {
  const ev = (n) => r.events.find((e) => e.name === n) || { count: 0, users: 0 };
  const x = r.extras || {};
  const ZONE = { camp: '🏕️ 캠핑장', arena: '🎤 아레나', sky: '🎈 열기구 (하늘길)' }, FROM = { camp: '🏕️ 캠핑장에서', arena: '🎤 아레나에서' };
  const zones = (x.zones || []).filter((z) => ZONE[z.name]);
  const totalMin = zones.reduce((t, z) => t + z.count, 0);
  const zoneBody = zones.length
    ? barList(zones.sort((a, b) => b.count - a.count).map((z) => ({ label: ZONE[z.name], value: z.count, users: z.users })), { valueFmt: (n) => `${num(n)}분 (${pct(totalMin ? n / totalMin : 0)})`, sub: (v) => `${num(v.users)}명` })
    : `<p class="hint">${x.arenaError ? '⏳ GA4 맞춤 측정기준(zone)이 막 등록돼 하루쯤 지나면 보여요' : '⏳ 데이터가 쌓이는 중이에요 (v1.23 이후 접속부터)'}</p>`;
  const steps = [['balloon_board', '🎈 열기구 타기'], ['balloon_arrive', '🛬 아레나 도착'], ['arena_booth', '🎤 무대 신청 부스 열기'], ['arena_apply', '✅ 무대 신청']].map(([n, label]) => ({ label, ...ev(n) }));
  const max = Math.max(1, ...steps.map((v) => v.users));
  const funnel = `<ol class="quest-funnel">${steps.map((v, i) => `<li title="${esc(v.label)}: ${num(v.users)}명 · ${num(v.count)}번">
      <span class="qf-no">${i + 1}</span><span class="bar-label">${esc(v.label)}</span>
      <span class="bar-track"><span class="bar-fill${v.users ? '' : ' zero'}" style="width:${(v.users / max) * 100}%"></span></span>
      <span class="bar-val">${num(v.users)}명</span></li>`).join('')}</ol>`;
  const from = (x.balloonFrom || []).map((f) => ({ label: FROM[f.name] || f.name, value: f.count, users: f.users }));
  const tt = ev('arena_timetable'), fest = ev('festival_buy'), jump = ev('jump');
  // 🍢 메뉴별 · ✦ 쇼별 (v1.26 맞춤 측정기준 menu · show)
  const MENU = { tteok: '🍢 떡볶이', skewer: '🍗 닭꼬치', bungeo: '붕어빵', goguma: '🍠 군고구마', cotton: '🍭 솜사탕', lemonade: '🍋 레몬에이드', coffee: '☕ 코코아', hotdog: '🌭 핫도그', potato: '🍟 회오리 감자', pizza: '🍕 피자' };
  const SHOWN = { fire: '🔥 파이어 쇼', fireworks: '🎆 불꽃놀이', confetti: '🎊 콘페티', light: '🌈 빛의 쇼' };
  const wait = (err) => `<p class="hint">${err ? '⏳ GA4 맞춤 측정기준이 막 등록돼 하루쯤 지나면 보여요' : '⏳ 데이터가 쌓이는 중이에요 (v1.26 이후부터)'}</p>`;
  const menus = (x.menus || []).filter((m) => MENU[m.name]).map((m) => ({ label: MENU[m.name], value: m.count, users: m.users })).sort((a, b) => b.value - a.value);
  const foodBody = menus.length ? barList(menus, { valueFmt: (n) => `${num(n)}개`, sub: (v) => `${num(v.users)}명` }) : wait(x.foodError);
  const shows = (x.shows || []).filter((m) => SHOWN[m.name]).map((m) => ({ label: SHOWN[m.name], value: m.count, users: m.users })).sort((a, b) => b.value - a.value);
  const showBody = shows.length ? barList(shows, { valueFmt: (n) => `${num(n)}번`, sub: (v) => `${num(v.users)}명` }) : wait(x.foodError);
  return `<div class="card">
      <h2>🎤 불멍 아레나 <small>${RANGE_LABEL[r.range]}</small>${help('아레나가 실제로 쓰이는지 보는 칸이에요. 왼쪽은 열기구를 타고 아레나에 가서 무대 신청까지 몇 명이 가는지(막대가 갑자기 짧아지는 곳에서 멈춰요), 오른쪽은 캠핑장 · 아레나 · 하늘길에서 머문 시간이에요 (1분마다 남기는 기록이라 분 단위).')}</h2>
      <p class="peak">🎈 열기구 <b>${num(ev('balloon_board').count)}번</b> · 📋 광장 팻말에서 타임테이블 ${num(tt.count)}번 · ✦ 페스티벌 가루 ${num(fest.count)}번 · 🦘 점프 ${num(jump.count)}번</p>
      <p class="peak">💱 환전 창 ${num(ev('exchange_open').count)}번 → 환전 <b>${num(ev('coin_exchange').count)}번</b> (${num(ev('coin_exchange').users)}명) · 🍢 음식 사기 <b>${num(ev('food_buy').count)}번</b> (${num(ev('food_buy').users)}명) · 😋 다 먹기 ${num(ev('food_eat').count)}번 · ✦ 쇼 ${num(ev('festival_show').count)}번</p>
      <div class="hours-2">
        <div><p class="hint" style="margin:0">아레나까지 가는 길 (사람 수)</p>${funnel}</div>
        <div>
          <p class="hint" style="margin:0">어디서 시간을 보내나요${help('캠핑장 · 아레나 · 열기구(하늘길)에 있는 동안 1분마다 남긴 기록 수예요. 화면을 보고 있을 때만 세요.')}</p>
          ${zoneBody}
          <p class="hint" style="margin:14px 0 0">열기구를 어디서 탔나요</p>
          ${from.length ? barList(from, { valueFmt: (n) => `${num(n)}번`, sub: (v) => `${num(v.users)}명` }) : '<p class="hint">⏳ 데이터가 쌓이는 중이에요</p>'}
        </div>
      </div>
      <div class="hours-2" style="margin-top:14px">
        <div><p class="hint" style="margin:0">🍢 메뉴별 판매${help('푸드코트에서 산 횟수예요 (사람 수는 아래 작은 글씨). 많이 팔리는 메뉴 · 안 팔리는 메뉴를 보고 가격이나 자리를 바꿔 볼 수 있어요.')}</p>${foodBody}</div>
        <div><p class="hint" style="margin:0">✦ 페스티벌 쇼별${help('페스티벌 가루를 뿌려 터진 쇼 종류예요 (서버가 무작위로 고른다). 콤보는 30초 안에 이어 뿌린 경우예요.')}</p>${showBody}</div>
      </div>
    </div>`;
}

// 🐾 마시멜로 펫 (v1.28): 분양소 → 분양 → 장작 받기 · 자동 장작 패기까지, 펫별 분양 수, 알림 동의
function petSection(r) {
  const ev = (n) => r.events.find((e) => e.name === n) || { count: 0, users: 0 };
  const x = r.extras || {};
  const PET = { plain: '🤍 말랑이 (🪙15)', berry: '🩷 딸기말랑 (🪙40)', choco: '🤎 초코말랑 (🪙80)', toast: '🔥 노릇말랑 (🪙150)' };
  const pets = (x.pets || []).filter((p) => PET[p.name]).map((p) => ({ label: PET[p.name], value: p.count, users: p.users })).sort((a, b) => b.value - a.value);
  const petBody = pets.length ? barList(pets, { valueFmt: (n) => `${num(n)}마리`, sub: (v) => `${num(v.users)}명` })
    : `<p class="hint">${x.petError ? '⏳ GA4 맞춤 측정기준(pet)이 막 등록돼 하루쯤 지나면 보여요' : '⏳ 데이터가 쌓이는 중이에요 (v1.28 이후)'}</p>`;
  const steps = [['pet_open', '🐾 펫 창 · 분양소 열기'], ['pet_adopt', '🏠 분양받기'], ['pet_take', '🪵 모은 장작 받기'], ['pet_hunt', '🪓 자동 장작 패기 켜기/끄기']].map(([n, label]) => ({ label, ...ev(n) }));
  const max = Math.max(1, ...steps.map((v) => v.users));
  const funnel = `<ol class="quest-funnel">${steps.map((v, i) => `<li title="${esc(v.label)}: ${num(v.users)}명 · ${num(v.count)}번">
      <span class="qf-no">${i + 1}</span><span class="bar-label">${esc(v.label)}</span>
      <span class="bar-track"><span class="bar-fill${v.users ? '' : ' zero'}" style="width:${(v.users / max) * 100}%"></span></span>
      <span class="bar-val">${num(v.users)}명</span></li>`).join('')}</ol>`;
  return `<div class="card">
      <h2>🐾 마시멜로 펫 <small>${RANGE_LABEL[r.range]}</small>${help('펫 기능이 쓰이는지 보는 칸이에요. 왼쪽은 펫 창을 연 사람 → 분양 → 장작 받기 → 자동 장작 패기까지 몇 명이 가는지, 오른쪽은 어떤 펫이 많이 분양됐는지예요.')}</h2>
      <p class="peak">🏠 분양 <b>${num(ev('pet_adopt').count)}번</b> (${num(ev('pet_adopt').users)}명) · 🪵 장작 받기 ${num(ev('pet_take').count)}번 · ✨ 레벨 업 ${num(ev('pet_level').count)}번 · 🔔 펫 알림 설정 ${num(ev('pet_bell').count)}번 · 🔔 입장 알림 동의 ${num(ev('push_join').count)}번 · 🎤 무대 알림 ${num(ev('push_subscribe').count)}번 · 🚨 신고 ${num(ev('report').count)}번</p>
      <div class="hours-2">
        <div><p class="hint" style="margin:0">펫까지 가는 길 (사람 수)</p>${funnel}</div>
        <div><p class="hint" style="margin:0">펫별 분양${help('분양소에서 분양받은 펫 종류예요 (사람 수는 아래 작은 글씨). 비싼 펫이 잘 안 팔리면 값이나 바구니 크기를 조정해 볼 수 있어요.')}</p>${petBody}</div>
      </div>
    </div>`;
}

// 🏮 호수 · 등불 · ✨ 업데이트 소식 (v1.34): 종이 열기 → 받기 → 배 타기 → 날리기, 배 위 · 호숫가 비율, 소식 창을 어디까지 봤는지
function lakeSection(r) {
  const ev = (n) => r.events.find((e) => e.name === n) || { count: 0, users: 0 };
  const x = r.extras || {};
  const steps = [['lantern_open', '🏮 하랑의 등불 종이 열기'], ['lantern_get', '🪙 등불 받기'], ['row_start', '🛶 작은 배 타기'], ['lantern_release', '🏮 등불 날리기'], ['lantern_read', '👀 하늘 등불 읽기']].map(([n, label]) => ({ label, ...ev(n) }));
  const max = Math.max(1, ...steps.map((v) => v.users));
  const funnel = `<ol class="quest-funnel">${steps.map((v, i) => `<li title="${esc(v.label)}: ${num(v.users)}명 · ${num(v.count)}번">
      <span class="qf-no">${i + 1}</span><span class="bar-label">${esc(v.label)}</span>
      <span class="bar-track"><span class="bar-fill${v.users ? '' : ' zero'}" style="width:${(v.users / max) * 100}%"></span></span>
      <span class="bar-val">${num(v.users)}명</span></li>`).join('')}</ol>`;
  const wait = (err) => `<p class="hint">${err ? '⏳ GA4 맞춤 측정기준이 막 등록돼 하루쯤 지나면 보여요' : '⏳ 데이터가 쌓이는 중이에요 (v1.34 이후)'}</p>`;
  const WHERE = { on: '🛶 배 위에서', off: '🌊 호숫가 · 잔교에서' };
  const where = (x.releaseBoat || []).filter((v) => WHERE[v.name]).map((v) => ({ label: WHERE[v.name], value: v.count, users: v.users }));
  const whereBody = where.length ? barList(where, { valueFmt: (n) => `${num(n)}번`, sub: (v) => `${num(v.users)}명` }) : wait(x.lakeError);
  // 소식 창: 몇 번째 장에서 닫았나 (마지막 장 = 끝까지 봄)
  const at = new Map();
  for (const v of x.newsAt || []) at.set(v.at, { at: v.at, of: v.of, count: (at.get(v.at)?.count || 0) + v.count });
  const ats = [...at.values()].sort((a, b) => a.at - b.at);
  const closes = ats.reduce((n, v) => n + v.count, 0), full = ats.filter((v) => v.of && v.at >= v.of).reduce((n, v) => n + v.count, 0);
  const newsBody = ats.length ? barList(ats.map((v) => ({ label: `${v.at}번째 장${v.of && v.at >= v.of ? ' (끝까지)' : ''}`, value: v.count })), { valueFmt: (n) => `${num(n)}번` }) : wait(x.lakeError);
  return `<div class="card">
      <h2>🏮 호수 · 등불 · ✨ 소식 창 <small>${RANGE_LABEL[r.range]}</small>${help('v1.34 호수 · 등불 기능과 업데이트 소식 창이 쓰이는지 보는 칸이에요. 왼쪽은 하랑의 등불 종이를 연 사람 → 등불 받기 → 배 타기 → 날리기 → 하늘 등불 읽기까지 몇 명이 가는지, 오른쪽 위는 등불을 어디서 날렸는지, 아래는 업데이트 소식 창을 몇 번째 장에서 닫았는지예요 (마지막 장이면 끝까지 본 것).')}</h2>
      <p class="peak">🏮 날린 등불 <b>${num(ev('lantern_release').count)}개</b> (${num(ev('lantern_release').users)}명) · 🪙 받은 등불 ${num(ev('lantern_get').count)}개 · 🛶 배 타기 ${num(ev('row_start').count)}번 · 🧭 지도 길 안내 ${num(ev('map_nav').count)}번 · ✨ 소식 창 ${num(ev('news_open').count)}번 열림${closes ? ` · 끝까지 본 비율 <b>${pct(full / closes)}</b>` : ''}</p>
      <div class="hours-2">
        <div><p class="hint" style="margin:0">등불을 날리기까지 (사람 수)</p>${funnel}</div>
        <div><p class="hint" style="margin:0">어디서 날렸나</p>${whereBody}
          <p class="hint" style="margin:12px 0 0">✨ 소식 창을 닫은 장${help('업데이트 뒤 처음 들어오면 뜨는 소식 창을 몇 번째 장에서 닫았는지예요. 앞 장에서 많이 닫으면 장 수를 줄이거나 첫 장을 더 끌리게 바꿔 볼 수 있어요.')}</p>${newsBody}</div>
      </div>
    </div>`;
}

function renderStats$(d) {
  if (!d.status?.on) { $('statsBody').innerHTML = setupGuide(d.status || {}); $('statsUpdated').textContent = ''; return; }
  const r = d.report, rt = d.realtime;
  if (!r) { $('statsBody').innerHTML = `<div class="card err">GA4 조회에 실패했어요: ${esc(d.error || '알 수 없는 오류')}</div>`; return; }
  $('statsUpdated').textContent = `${RANGE_LABEL[r.range]} · ${new Date(r.updatedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} 기준 (5분마다 갱신)`;
  const s = r.summary;
  const joins = r.events.find((e) => e.name === 'game_join');
  const joinRate = s.users ? Math.min(1, (joins?.users || 0) / s.users) : 0;

  $('statsBody').innerHTML = `
    <div class="stats-grid">
      <div class="card live">
        <h2><span class="pulse"></span>지금</h2>
        <div class="live-two">
          <div><div class="live-num">${num(stats?.players)}<small>명</small></div><p class="hint">접속 중${help('지금 이 순간 게임에 접속해 있는 사람 수예요. 게임 서버가 직접 세서 광고 차단 앱을 쓰는 사람도 빠지지 않아요. 1분마다 새로 고쳐요.')}</p></div>
          <div><div class="live-num sub">${rt ? num(rt.users) : '–'}<small>명</small></div><p class="hint">최근 30분${help('최근 30분 동안 한 번이라도 다녀간 사람 수예요 (GA4 기준). 나간 사람도 30분 동안은 숫자에 남아 있어요. 광고 차단 앱을 쓰는 사람은 빠질 수 있어요.')}</p></div>
        </div>
        <p class="hint" style="margin-top:12px">최근 30분 게임 행동${help('사람 수가 아니라 횟수예요. 한 사람이 장작을 10번 패면 10으로 세요. 입장도 새로 고침이나 재접속을 하면 다시 세요.')}</p>
        ${rt?.events?.length ? barList(rt.events.slice(0, 5).map((e) => ({ label: EVENT_LABEL[e.name] || e.name, value: e.count }))) : '<p class="hint">최근 30분 동안 게임 행동이 없어요.</p>'}
      </div>
      <div class="kpis">
        ${kpi('방문자', `${num(s.users)}명`, `처음 온 사람 ${num(s.newUsers)}명`, '고른 기간 동안 게임 페이지를 연 사람 수예요. 같은 기기에서 여러 번 와도 1명으로 세요.')}
        ${kpi('입장률', pct(joinRate), '', '방문자 중 이름을 넣고 실제로 캠핑장에 들어온 사람의 비율이에요. 낮으면 첫 화면에서 많이 떠난다는 뜻이에요.')}
        ${kpi('1인당 머문 시간', dur(s.avgEngagementSec), '', '방문자 한 명이 게임 화면을 실제로 보고 있던 시간의 평균이에요. 다른 탭이나 앱으로 가 있던 시간은 빼요. 광고 수익과 가장 가까운 지표예요.')}
        ${kpi('앉아 있던 시간', r.sitting ? dur(r.sitting.avgSeconds) : '–', r.sitting ? `${num(r.sitting.count)}번 앉음` : '', '모닥불에 한 번 앉았다 일어날 때까지의 평균 시간이에요. 불멍에 얼마나 빠져드는지 보여 줘요. 데이터가 쌓이면 보여요.')}
        ${kpi('1인칭 비율', r.viewShare ? pct(r.viewShare.fp) : '–', r.viewShare ? `머문 시간 ${num(r.viewShare.minutes)}분 중` : '', '게임 안에서 보낸 시간 중 1인칭 시점으로 본 시간의 비율이에요. v1.14부터는 걸을 때 늘 3인칭이고 모닥불에 앉으면 1인칭으로 바뀌어서, 앉아서 보낸 시간과 거의 같아요. 1분마다 남기는 기록으로 계산해요.')}
        ${kpi('방문', `${num(s.sessions)}번`, `몰입 ${pct(s.engagedRate)}`, '들어왔다 나가기까지를 한 번의 방문으로 세요. 몰입은 10초 넘게 머물렀거나 화면을 2번 이상 본 방문의 비율이에요 (GA4 기준).')}
      </div>
    </div>

    <div class="card">
      <h2>${r.trend.length > 14 ? `${RANGE_LABEL[r.range]} 방문자` : '최근 14일 방문자'}${help('날짜별 방문자 수예요. 점에 마우스를 올리면 그날 처음 온 사람과 입장 횟수도 보여요. 오늘 숫자는 GA4가 처리하는 동안 늦게 채워져요.')}</h2>
      ${trendChart(r.trend)}
    </div>

    ${hourSection(r)}

    ${questSection(r)}
    ${arenaSection(r)}
    ${petSection(r)}
    ${lakeSection(r)}

    <div class="stats-2">
      <div class="card">
        <h2>게임 행동 <small>${RANGE_LABEL[r.range]}</small>${help('고른 기간 동안 각 행동을 한 횟수(굵은 숫자)와 그 행동을 한 사람 수(옆 작은 숫자)예요.')}</h2>
        ${barList(r.events.filter((e) => e.count).map((e) => ({ label: EVENT_LABEL[e.name] || e.name, value: e.count, users: e.users })), { sub: (x) => `${num(x.users)}명` })}
      </div>
      <div class="card">
        <h2>유입 경로${help('어디서 들어왔는지예요 (utm_source / utm_medium). 굵은 숫자는 방문 수, 옆 숫자는 그 경로로 와서 입장한 횟수예요. 「직접 방문」은 UTM 없이 주소를 바로 열었거나 북마크로 온 경우예요.')}</h2>
        ${barList(r.sources.map((x) => ({ label: x.source === '(direct) / (none)' ? '직접 방문' : x.source, value: x.sessions, joins: x.joins })), { valueFmt: (v) => `${num(v)}번`, sub: (x) => `입장 ${num(x.joins)}` })}
      </div>
    </div>

    <div class="stats-2">
      <div class="card">
        <h2>캠페인${help('공지나 게시물별 효과예요 (utm_campaign). 예: v1.7.0은 그 버전 업데이트 공지, intro는 첫 소개 문구로 들어온 방문이에요. 굵은 숫자는 방문 수, 옆 숫자는 사람 수예요.')}</h2>
        ${barList(r.campaigns.map((c) => ({ label: c.name, value: c.sessions, users: c.users })), { valueFmt: (v) => `${num(v)}번`, sub: (x) => `${num(x.users)}명` })}
      </div>
      <div class="card">
        <h2>기기 · 재방문${help('어떤 기기로 왔는지와, 처음 온 사람인지 전에 와 본 사람인지예요. 다시 온 사람이 많을수록 단골이 늘고 있다는 뜻이에요.')}</h2>
        ${barList(r.devices.map((x) => ({ label: DEVICE_LABEL[x.name] || x.name, value: x.users })), { valueFmt: (v) => `${num(v)}명` })}
        ${barList(r.newVsReturning.map((x) => ({ label: NVR_LABEL[x.name] || x.name, value: x.users })), { valueFmt: (v) => `${num(v)}명` })}
      </div>
    </div>
    ${!s.sessions ? '<p class="hint">⏳ GA4는 기간 보고서를 만드는 데 몇 시간에서 하루쯤 걸려요. 「지금」 숫자는 바로 반영돼요.</p>' : ''}
    ${d.error ? `<p class="hint">실시간 조회 실패: ${esc(d.error)}</p>` : ''}
  `;
}

// ? 도움말 툴팁 (마우스 올리기 · 키보드 포커스 · 터치로 누르기)
const helpTip = document.createElement('div');
helpTip.className = 'help-tip';
helpTip.hidden = true;
document.body.appendChild(helpTip);
let helpFor = null;
function showHelp(btn) {
  helpFor = btn;
  helpTip.textContent = btn.dataset.help;
  helpTip.hidden = false;
  const b = btn.getBoundingClientRect();
  const w = helpTip.offsetWidth, h = helpTip.offsetHeight;
  const left = Math.min(innerWidth - w - 12, Math.max(12, b.left + b.width / 2 - w / 2));
  const above = b.top - h - 8;
  helpTip.style.left = `${left}px`;
  helpTip.style.top = `${above > 8 ? above : b.bottom + 8}px`;
}
function hideHelp() { helpFor = null; helpTip.hidden = true; }
document.addEventListener('mouseover', (e) => { const b = e.target.closest('.help'); if (b) showHelp(b); });
document.addEventListener('mouseout', (e) => { if (e.target.closest('.help') && !e.relatedTarget?.closest?.('.help')) hideHelp(); });
document.addEventListener('focusin', (e) => { const b = e.target.closest('.help'); if (b) showHelp(b); });
document.addEventListener('focusout', (e) => { if (e.target.closest('.help')) hideHelp(); });
document.addEventListener('click', (e) => {
  const b = e.target.closest('.help');
  if (b) { e.preventDefault(); helpFor === b && !helpTip.hidden ? hideHelp() : showHelp(b); } else hideHelp();
});
addEventListener('scroll', hideHelp, { passive: true });

// 선 그래프 툴팁
$('statsBody').addEventListener('mousemove', (e) => {
  const g = e.target.closest('.pt');
  const wrap = e.target.closest('.chart-wrap');
  if (!wrap) return;
  const tip = wrap.querySelector('.tip');
  wrap.querySelectorAll('.pt.on').forEach((x) => { if (x !== g) x.classList.remove('on'); });
  if (!g) { tip.hidden = true; return; }
  g.classList.add('on');
  tip.textContent = g.dataset.tip;
  tip.hidden = false;
  const b = wrap.getBoundingClientRect();
  tip.style.left = `${Math.min(b.width - tip.offsetWidth - 4, Math.max(4, e.clientX - b.left - tip.offsetWidth / 2))}px`;
  tip.style.top = `${e.clientY - b.top - 44}px`;
});
$('statsBody').addEventListener('mouseleave', () => document.querySelectorAll('.chart-wrap .tip').forEach((t) => { t.hidden = true; }), true);
document.querySelectorAll('#rangeSeg button').forEach((b) => {
  b.onclick = () => {
    statsState.range = b.dataset.r;
    document.querySelectorAll('#rangeSeg button').forEach((x) => x.classList.toggle('on', x === b));
    loadStats();
  };
});
$('statsReload').onclick = loadStats;

// ---------------------------------------------------------------- 안내 문구 만들기
// 노션 「UTM 링크 규칙 · 채널별 안내 문구」와 같은 규칙
const CHANNELS = [
  { key: 'kakao_notice', label: '카톡 공지', source: 'kakao', medium: 'message', campaign: 'version', content: '', tpl: 'kakaoNotice' },
  { key: 'kakao_share', label: '카톡 친구 초대', source: 'kakao', medium: 'share', campaign: 'always_on', content: '', tpl: 'kakaoShare' },
  { key: 'ig_bio', label: '인스타 프로필', source: 'instagram', medium: 'profile', campaign: 'always_on', content: 'bio', tpl: 'igBio' },
  { key: 'ig_story', label: '인스타 스토리', source: 'instagram', medium: 'social', campaign: 'version', content: 'story', tpl: 'igStory' },
  { key: 'ig_feed', label: '인스타 게시물', source: 'instagram', medium: 'profile', campaign: 'always_on', content: 'bio', tpl: 'igFeed' },
  { key: 'threads', label: '스레드', source: 'threads', medium: 'social', campaign: 'version', content: '', tpl: 'threads' },
  { key: 'blog', label: '블로그', source: 'blog', medium: 'post', campaign: 'always_on', content: '', tpl: 'post' },
  { key: 'community', label: '커뮤니티', source: 'community', medium: 'post', campaign: 'version', content: 'naver_cafe', tpl: 'post' },
  { key: 'qr', label: 'QR 코드', source: 'qr', medium: 'offline', campaign: 'version', content: 'place', tpl: 'qr' },
];

const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);

// 게임 소개에 공통으로 쓰는 문장
const PITCH = '밤의 글램핑장에서 장작 패고, 모닥불 피우고, 별 보면서 다 같이 불멍하는 3D 힐링 게임이에요.';
const FEATURE_LIST = [
  '🪓 장작을 패서 모닥불을 피우고',
  '✨ 루미에게 받은 마법 가루로 불 색을 바꾸고',
  '🎶 같은 모닥불에 앉은 사람과 노래를 듣고',
  '🌌 고개를 들면 은하수와 별똥별이 보여요',
  '📖 광장 방명록에 한마디 남기고 가요',
];
const HASHTAGS = '#불멍 #불멍캠핑장 #힐링게임 #캠핑 #모닥불 #웹게임 #ASMR';

// 문구 종류(첫 소개 / 업데이트 소식) × 채널
const TEMPLATES = {
  intro: {
    kakaoNotice: (f, link) => [
      '🔥 불멍 캠핑장에 놀러 오세요 🔥',
      '',
      PITCH,
      '설치 없이 링크만 누르면 바로 들어와요.',
      '',
      ...FEATURE_LIST,
      '',
      'PC · 모바일 모두 돼요. 오늘 밤 같이 불멍해요 🏕️',
      `👉 ${link}`,
    ].join('\n'),
    kakaoShare: (f, link) => [
      '요즘 자기 전에 하는 거 있는데 같이 해 볼래? 🔥',
      '밤 캠핑장에서 장작 패고 모닥불 피워서 불멍하는 게임이야.',
      '설치 없이 링크로 바로 들어가져!',
      '',
      `👉 ${link}`,
      '같은 모닥불에 앉으면 노래도 같이 들을 수 있어 🎶',
    ].join('\n'),
    igBio: () => [
      '🔥 밤의 글램핑장에서 함께 불멍하는 3D 힐링 게임',
      '🪵 장작 패기 · ✨ 마법 가루 · 🌌 별 보기',
      '👇 설치 없이 바로 입장',
    ].join('\n'),
    igStory: () => ['설치 없이 바로 하는 불멍 게임 🔥', '오늘 밤 같이 모닥불 앞에 앉아요'].join('\n'),
    igFeed: () => [
      '타닥타닥… 오늘 하루도 고생했어요 🔥',
      '',
      PITCH,
      '',
      ...FEATURE_LIST,
      '',
      '🔗 프로필 링크에서 설치 없이 바로 입장',
      '',
      HASHTAGS,
    ].join('\n'),
    threads: (f, link) => [
      '잠 안 오는 밤에 만든 게임이 있어요 🔥',
      '',
      PITCH,
      '설치 없이 링크로 바로 들어와요. 같은 모닥불에 앉으면 노래도 같이 들어요.',
      '',
      `👉 ${link}`,
    ].join('\n'),
    post: (f, link) => [
      '제목: 설치 없이 하는 불멍 게임, 「불멍 캠핑장」을 만들었어요 🔥',
      '',
      '밤의 글램핑장에서 다른 사람들과 함께 모닥불을 피우고 쉬어 가는 3D 웹 게임이에요.',
      '',
      '- 🪓 동쪽 장작 패는 곳에서 장작을 모아요',
      '- 🔥 화로에 장작을 쌓고 불을 붙여요',
      '- ✨ 루미에게 받은 마법 가루로 불 색을 바꿔요',
      '- 🎶 모닥불 TV로 같이 노래를 들어요',
      '- 🌌 고개를 들면 은하수와 별똥별이 보여요',
      '- 📖 광장 방명록에 한마디 남겨요',
      '',
      'PC · 모바일 모두 브라우저로 바로 들어갈 수 있어요.',
      `👉 ${link}`,
    ].join('\n'),
    qr: () => ['🔥 불멍 캠핑장', '휴대폰 카메라로 QR을 찍으면 바로 입장해요', '밤의 캠핑장에서 함께 불멍해요'].join('\n'),
  },
  update: {
    kakaoNotice: (f, link) => [
      `🔥 불멍 캠핑장 ${f.version} 업데이트 🔥`,
      '',
      f.headline,
      '',
      ...lines(f.features),
      '',
      '오늘 밤엔 모닥불 앞에서 쉬어 가요 🏕️',
      `👉 ${link}`,
    ].join('\n'),
    kakaoShare: (f, link) => [
      `내가 하는 불멍 게임에 새로운 게 생겼어 🔥 ${f.headline}`,
      '',
      ...lines(f.features),
      '',
      '설치 없이 링크로 바로 들어가져! 같이 불멍하자',
      `👉 ${link}`,
    ].join('\n'),
    igBio: () => TEMPLATES.intro.igBio(),
    igStory: (f) => [`${f.headline} 🔥`, `불멍 캠핑장 ${f.version}`, '오늘 밤 같이 불멍해요'].join('\n'),
    igFeed: (f) => [
      '타닥타닥… 오늘 하루도 고생했어요 🔥',
      '',
      `불멍 캠핑장 ${f.version} — ${f.headline}`,
      ...lines(f.features),
      '',
      '장작을 패고, 모닥불을 피우고, 별을 보며 쉬어 가요.',
      '🔗 프로필 링크에서 바로 입장',
      '',
      HASHTAGS,
    ].join('\n'),
    threads: (f, link) => [
      `불멍 캠핑장 ${f.version} 업데이트 🔥`,
      '',
      f.headline,
      ...lines(f.features),
      '',
      '밤의 글램핑장에서 다 같이 불멍하는 3D 게임이에요. 설치 없이 바로 들어와요.',
      `👉 ${link}`,
    ].join('\n'),
    post: (f, link) => [
      `제목: 불멍 캠핑장 ${f.version} 업데이트 — ${f.headline} 🔥`,
      '',
      '밤의 글램핑장에서 함께 모닥불을 피우고 쉬어 가는 3D 웹 게임 「불멍 캠핑장」이 업데이트됐어요.',
      '',
      ...lines(f.features).map((x) => `- ${x}`),
      '',
      'PC · 모바일 모두 브라우저로 바로 들어갈 수 있어요.',
      `👉 ${link}`,
    ].join('\n'),
    qr: () => TEMPLATES.intro.qr(),
  },
};

const MODE_HINT = {
  intro: '게임을 처음 알리는 문구예요. 버전과 상관없이 언제든 쓸 수 있어요. 고친 문구는 채널마다 기본으로 저장해 둘 수 있어요.',
  update: '새 버전을 알리는 문구예요. 아래에서 고른 릴리즈 노트 버전의 내용으로 채워져요. 새 기능이 없는 버전은 개선 · 고침 항목을 써요.',
};

const slug = (s) => String(s).toLowerCase().trim().replace(/\s+/g, '_').replace(/[^a-z0-9._-]/g, '');
let channel = CHANNELS[0];
let mode = 'intro';

// 첫 소개 문구는 운영자가 고쳐서 채널마다 저장해 둘 수 있다 (이 브라우저에만 저장)
const SAVE_PREFIX = 'campfire-admin-intro:';
const LINK_TOKEN = '{링크}';
function savedIntro(key) { try { return localStorage.getItem(SAVE_PREFIX + key); } catch { return null; } }
function storeIntro(key, text) { try { text == null ? localStorage.removeItem(SAVE_PREFIX + key) : localStorage.setItem(SAVE_PREFIX + key, text); return true; } catch { return false; } }

function initGenerator() {
  if ($('channels').childElementCount) return;
  $('channels').innerHTML = CHANNELS.map((c) => `<button type="button" class="chip" data-key="${c.key}">${c.label}</button>`).join('');
  $('channels').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (b) pickChannel(CHANNELS.find((c) => c.key === b.dataset.key));
  });
  document.querySelectorAll('#genMode button').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
  const rels = stats?.releases || [];
  $('relSelect').innerHTML = rels.map((r, i) => `<option value="${i}">${esc(r.version)}${r.date ? ` · ${esc(r.date.slice(5).replace('-', '/'))}` : ''} — ${esc((r.features[0] || r.others[0])?.title || '')}</option>`).join('');
  $('relSelect').onchange = () => { fillRelease(rels[$('relSelect').value]); if (mode === 'update' && channel.campaign === 'version') $('uCampaign').value = slug($('fVersion').value); render(); };
  fillRelease(rels[0]);
  setMode('intro');
  ['fVersion', 'fHeadline', 'fFeatures', 'uCampaign', 'uContent'].forEach((id) => $(id).addEventListener('input', () => {
    if (id === 'fVersion' && mode === 'update' && channel.campaign === 'version') $('uCampaign').value = slug($('fVersion').value);
    render();
  }));
  ['uCampaign', 'uContent'].forEach((id) => $(id).addEventListener('blur', () => { $(id).value = slug($(id).value); render(); }));
  $('saveIntro').onclick = () => {
    const text = $('outMsg').value.split(buildLink()).join(LINK_TOKEN);
    if (storeIntro(channel.key, text)) { toast(`「${channel.label}」 첫 소개 문구를 저장했어요`); render(); } else toast('이 브라우저에서는 저장할 수 없어요');
  };
  $('resetIntro').onclick = () => {
    if (!confirm(`「${channel.label}」 첫 소개 문구를 기본 문구로 되돌릴까요?`)) return;
    storeIntro(channel.key, null);
    render();
    toast('기본 문구로 되돌렸어요');
  };
}

function setMode(m) {
  mode = m;
  document.querySelectorAll('#genMode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
  $('modeHint').textContent = MODE_HINT[m];
  $('updateFields').classList.toggle('hidden', m !== 'update');
  pickChannel(channel);
}

// 고른 버전의 릴리즈 노트로 업데이트 내용을 채운다 (새 기능이 없으면 개선 · 고침 항목)
function fillRelease(rel) {
  $('fVersion').value = rel?.version || `v${stats?.version || ''}`;
  const isNew = !!rel?.features?.length;
  const feats = (isNew ? rel.features : rel?.others || []).slice(0, 6);
  // 항목이 하나면 그 설명 첫 문장, 여러 개면 「첫 항목 외 N가지」
  const firstSentence = (t) => (t.match(/^.*?[.!?요](?=\s|$)/) || [t])[0];
  $('fHeadline').value = !feats.length ? ''
    : !isNew && feats.length > 1 ? `${feats.length}가지를 고치고 다듬었어요`
    : feats.length === 1 ? (feats[0].desc ? firstSentence(feats[0].desc) : firstSentence(stripEmoji(feats[0].title)))
      : `${stripEmoji(feats[0].title).split(/[:：]/)[0].trim()} 외 ${feats.length - 1}가지`;
  $('fFeatures').value = feats.map((x) => {
    const t = x.title.length > 60 ? firstSentence(x.title) : x.title;
    return /^\p{Extended_Pictographic}/u.test(t) ? t : `✨ ${t}`;
  }).join('\n');
}
const stripEmoji = (s) => s.replace(/^[\p{Extended_Pictographic}️\s]+/u, '').trim();

function defaultCampaign(c) {
  if (c.campaign !== 'version') return c.campaign;
  return mode === 'intro' ? 'intro' : slug($('fVersion').value);
}

function pickChannel(c) {
  channel = c;
  document.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', b.dataset.key === c.key));
  $('uSource').value = c.source;
  $('uMedium').value = c.medium;
  $('uCampaign').value = defaultCampaign(c);
  $('uContent').value = c.content;
  render();
}

function buildLink() {
  const p = new URLSearchParams({ utm_source: $('uSource').value, utm_medium: $('uMedium').value, utm_campaign: slug($('uCampaign').value) || 'always_on' });
  const content = slug($('uContent').value);
  if (content) p.set('utm_content', content);
  return `${BASE}?${p.toString()}`;
}

function render() {
  const link = buildLink();
  const f = { version: $('fVersion').value.trim() || '{버전}', headline: $('fHeadline').value.trim() || '{한 줄 요약}', features: $('fFeatures').value };
  $('outLink').textContent = link;
  const saved = mode === 'intro' ? savedIntro(channel.key) : null;
  $('outMsg').value = saved != null ? saved.split(LINK_TOKEN).join(link) : TEMPLATES[mode][channel.tpl](f, link);
  $('introSave').classList.toggle('hidden', mode !== 'intro');
  $('resetIntro').classList.toggle('hidden', saved == null);
  $('msgHint').textContent = mode === 'intro'
    ? (saved != null ? '💾 저장해 둔 문구를 쓰고 있어요. 링크는 현재 UTM 값으로 자동으로 바뀌어요.' : '미리보기를 고친 뒤 「기본으로 저장」하면 다음부터 이 문구로 시작해요. 저장은 이 브라우저에만 돼요.')
    : '미리보기를 직접 고쳐도 돼요. 복사하면 고친 내용이 그대로 복사돼요.';
  const notes = {
    ig_bio: '인스타 프로필의 「링크」 칸에 넣어요. 소개 문구는 아래를 프로필 소개에 붙여 넣어요.',
    ig_story: '스토리의 「링크 스티커」에 이 링크를 넣어요.',
    ig_feed: '게시물 캡션의 링크는 눌리지 않아요. 프로필 링크(이 링크)로 유도해요.',
    qr: 'QR 코드 생성기에 이 링크를 넣어요. utm_content에 장소 이름을 영어로 적어 주세요.',
  };
  $('outLinkNote').textContent = notes[channel.key] || '';
}

// 복사 버튼
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-copy]');
  if (!b) return;
  const el = $(b.dataset.copy);
  const text = el.value ?? el.textContent;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast('복사했어요');
});

// ---------------------------------------------------------------- 시작
if (memToken) start().catch(() => showLogin()); else showLogin();

// ---------------------------------------------------------------- 🌦️ 캠핑장 테마 (날씨 자동 · 이벤트용 직접 선택)
function renderTheme(st) {
  const w = st.weather || {};
  const cur = st.themes.find((t) => t.id === st.theme) || {};
  const when = w.at ? new Date(w.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) : '-';
  $('themeNow').innerHTML = `<div class="theme-big">${esc(cur.icon || '')} <b>${esc(cur.name || st.theme)}</b> <span class="hint" style="margin:0">${st.mode === 'auto' ? '자동 (날씨)' : '직접 고름'}</span></div>
    <div class="hint" style="margin:6px 0 0">${esc(st.place)} 날씨: <b>${esc(w.label || '알 수 없음')}</b>${w.temp != null ? ` · ${Math.round(w.temp)}°C` : ''} · ${when} 확인${w.source ? ` (${esc(w.source)})` : ''}${w.error ? ` · ⚠️ 확인 실패(${esc(w.error)}), 지난 날씨를 써요` : ''}</div>`;
  const items = [{ id: 'auto', icon: '🌤️', name: '자동', desc: '서울 날씨를 따라 바뀌어요 (비 → 우중, 눈 → 설산, 그 밖에는 기본)' }, ...st.themes];
  $('themeList').innerHTML = items.map((t) => `<button class="theme-item${st.mode === t.id ? ' on' : ''}" data-mode="${esc(t.id)}">
      <span class="ti-icon">${esc(t.icon)}</span><span><b>${esc(t.name)}</b><small>${esc(t.desc)}</small></span></button>`).join('');
}
async function loadTheme() {
  try { renderTheme(await api('theme')); $('themeHint').textContent = ''; } catch (e) { if (e.message !== 'unauthorized') $('themeHint').textContent = `불러오지 못했어요: ${e.message}`; }
}
$('themeList').addEventListener('click', async (e) => {
  const b = e.target.closest('.theme-item');
  if (!b) return;
  try { const st = await api('theme', { method: 'POST', body: { mode: b.dataset.mode } }); renderTheme(st); toast(`테마를 「${b.querySelector('b').textContent}」(으)로 바꿨어요`); }
  catch (err) { if (err.message !== 'unauthorized') toast(err.message); }
});

// ---------------------------------------------------------------- 🚨 이용자 신고 (v1.27.1)
const report$ = { items: [], filter: '접수' };
async function loadReports() {
  try { const r = await api('reports'); report$.items = r.items; renderReports(); }
  catch (e) { if (e.message !== 'unauthorized') $('reportList').innerHTML = `<p class="hint">불러오지 못했어요: ${esc(e.message)}</p>`; }
}
function renderReports() {
  const now = Date.now(), all = report$.items;
  const todo = all.filter((r) => r.status === '접수'), ban = all.filter((r) => r.status === '접속 제한' && (!r.until || r.until > now));
  $('rTodo').textContent = todo.length; $('rBan').textContent = ban.length; $('rAll').textContent = all.length;
  const badge = $('reportBadge'); badge.textContent = todo.length; badge.classList.toggle('hidden', !todo.length);
  const list = report$.filter === '접수' ? todo : report$.filter === '접속 제한' ? ban : all;
  const pill = { 접수: '<span class="pill todo">접수</span>', 처리: '<span class="pill ok">처리</span>', 무시: '<span class="pill">무시</span>', '접속 제한': '<span class="pill no">접속 제한</span>' };
  $('reportList').innerHTML = list.length ? list.map((r) => `<div class="gb-item report-item" data-id="${esc(r.id)}">
      <div>${pill[r.status] || ''} <b>${esc(r.name)}</b> <span class="hint" style="margin:0">· ${esc(r.reason)}${r.who ? ` · 기기 ${esc(r.who)}… · 받은 신고 ${r.times}번` : ''}</span></div>
      ${r.note ? `<div style="margin:4px 0">📝 ${esc(r.note)}</div>` : ''}
      <pre class="report-chat">${r.chat ? esc(r.chat) : '(신고 직전 15분 동안 보낸 채팅이 없어요)'}</pre>
      <div class="hint" style="margin:2px 0">신고 ${r.created ? kstLabel(r.created) : '-'} · 신고자 ${esc(r.by || '-')}${r.status === '접속 제한' ? ` · ${r.until ? `${kstLabel(r.until)}까지 제한` : '영구 제한'}` : ''}</div>
      <div class="arena-act">
        ${r.status !== '처리' ? '<button class="btn small" data-s="처리">✅ 처리 완료</button>' : ''}
        ${r.status !== '무시' ? '<button class="btn ghost small" data-s="무시">무시</button>' : ''}
        <button class="btn ghost small" data-s="접속 제한" data-d="1">🚫 1일 제한</button>
        <button class="btn ghost small" data-s="접속 제한" data-d="7">🚫 7일 제한</button>
        <button class="btn ghost small" data-s="접속 제한" data-d="0">⛔ 영구 제한</button>
        ${r.status === '접속 제한' ? '<button class="btn ghost small" data-s="처리">🔓 제한 풀기</button>' : ''}
      </div>
    </div>`).join('') : `<p class="hint">${report$.filter === '접수' ? '처리할 신고가 없어요 🙌' : '아직 없어요.'}</p>`;
}
$('reportFilter').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  report$.filter = b.dataset.f;
  $('reportFilter').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  renderReports();
});
$('reportReload').onclick = loadReports;
$('reportList').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-s]'); if (!b) return;
  const id = b.closest('.report-item').dataset.id, status = b.dataset.s, days = Number(b.dataset.d || 0);
  if (status === '접속 제한' && !confirm(`이 캠퍼를 ${days ? `${days}일 동안` : '영구히'} 접속 제한할까요? 지금 접속해 있으면 바로 내보내져요`)) return;
  try {
    const { item } = await api(`reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status, days } });
    const r = report$.items.find((x) => x.id === id); if (r) Object.assign(r, { status: item.status, until: item.until });
    renderReports();
    toast(status === '접속 제한' ? '접속 제한했어요' : `「${status}」(으)로 바꿨어요`);
  } catch (err) { if (err.message !== 'unauthorized') toast(err.message); }
});

// ---------------------------------------------------------------- 🎤 불멍 아레나 무대 신청 · 타임테이블
const arena$ = { items: [], filter: '승인', now: Date.now(), dur: 600 };
const kstInput = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 16); // datetime-local 값 (한국 시간)
const fromKstInput = (v) => Date.parse(`${v}:00+09:00`);
const kstLabel = (ms) => new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' });
const fmtSec = (s) => (s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : '길이 모름 (10분으로 잡아요)');
async function loadArena() {
  try {
    const r = await api('arena');
    arena$.items = r.items; arena$.now = r.now; arena$.dur = r.defaultDur;
    if (!r.notion) $('arenaHint').dataset.local = '1';
    renderArena();
    renderPoster(); // 포스터가 펼쳐져 있으면 새 타임테이블로
  } catch (e) { if (e.message !== 'unauthorized') $('arenaList').innerHTML = `<p class="hint">불러오지 못했어요: ${esc(e.message)}</p>`; }
}
function renderArena() {
  const now = Date.now();
  const live = (e) => e.at + (e.dur || arena$.dur) * 1000 > now;
  const todo = arena$.items.filter((e) => e.status === '대기');
  const ok = arena$.items.filter((e) => e.status === '승인' && live(e)).sort((a, b) => a.at - b.at);
  const rep = arena$.items.filter((e) => e.reports > 0 && (live(e) || e.status === '거절')).sort((a, b) => b.at - a.at);
  $('aTodo').textContent = todo.length; $('aOk').textContent = ok.length; $('aAll').textContent = arena$.items.length; $('aRep').textContent = rep.length;
  $('aTodoBtn').classList.toggle('hidden', !todo.length && arena$.filter !== '대기'); // v1.35 전 「승인 대기」로 남은 신청만
  const liveRep = rep.filter((e) => e.status === '승인').length; // 아직 무대에 있는데 신고된 곡
  const badge = $('arenaBadge'); badge.textContent = todo.length + liveRep; badge.classList.toggle('hidden', !(todo.length + liveRep));
  const list = arena$.filter === '대기' ? todo.sort((a, b) => a.at - b.at) : arena$.filter === '승인' ? ok : arena$.filter === '신고' ? rep : arena$.items;
  const tag = { 대기: '<span class="pill todo">확인 중</span>', 승인: '<span class="pill ok">무대</span>', 거절: '<span class="pill no">내림</span>' };
  const shareN = ok.filter((e) => e.shared).length;
  const head = arena$.filter === '승인' && ok.length ? `<p class="hint" style="margin:0 0 8px">앞으로 무대 ${ok.length}개 · 📣 포스터 공유 ${shareN}개 (${Math.round((shareN / ok.length) * 100)}%)</p>` : '';
  $('arenaList').innerHTML = list.length ? head + list.map((e) => `<div class="gb-item arena-item" data-id="${esc(e.id)}">
      <div class="arena-row">
        <img class="arena-thumb" src="https://i.ytimg.com/vi/${esc(e.vid)}/mqdefault.jpg" alt="" loading="lazy" />
        <div class="arena-main">
          <div>${tag[e.status] || ''} ${e.admin ? '' : e.shared ? '<span class="pill ok" title="신청자가 무대 포스터를 공유하고 코인을 받았어요">📣 공유함</span>' : '<span class="pill" title="아직 포스터를 공유하지 않았어요">공유 안 함</span>'}${e.reports ? ` <span class="pill no">🚨 신고 ${e.reports}</span>` : ''} <b>${esc(e.title)}</b>${e.bell ? ' <span title="신청자가 알림을 받기로 했어요 (시작 10분 전)">🔔</span>' : ''}</div>
          <div class="hint" style="margin:2px 0">${esc(e.channel || '')} · ${fmtSec(e.dur)} · <a href="https://www.youtube.com/watch?v=${esc(e.vid)}" target="_blank" rel="noopener">유튜브에서 듣기 ↗</a></div>
          <div>🎤 <b>${esc(e.by)}</b>${e.msg ? ` — 「${esc(e.msg)}」` : ''}</div>
          <div class="hint" style="margin:2px 0">신청 ${e.created ? kstLabel(e.created) : '-'}${e.at && !live(e) ? ' · 이미 지난 시각' : ''}</div>
        </div>
      </div>
      <div class="arena-act">
        <label>공연 시각 <input type="datetime-local" step="900" value="${e.at ? kstInput(e.at) : ''}" class="arena-at" /></label>
        ${e.status !== '승인' ? `<button class="btn small" data-a="승인">${e.status === '거절' ? '⬆ 다시 올리기' : '✅ 올리기'}</button>` : '<button class="btn small" data-a="save">💾 시각 바꾸기</button>'}
        ${e.status !== '거절' ? '<button class="btn ghost small" data-a="거절">⬇ 내리기</button>' : ''}
        <button class="btn ghost small" data-a="del">🗑 지우기</button>
      </div>
    </div>`).join('') : `<p class="hint">${arena$.filter === '대기' ? '확인을 기다리는 신청이 없어요.' : arena$.filter === '신고' ? '신고된 무대가 없어요.' : '아직 없어요.'}</p>`;
}
$('arenaFilter').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  arena$.filter = b.dataset.f;
  $('arenaFilter').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  renderArena();
});
$('arenaReload').onclick = loadArena;

// ---------------------------------------------------------------- 🖼️ 타임테이블 포스터 (v1.23.3)
const poster$ = { edits: {}, day: '', busy: false, again: false };
function posterRows(day) {
  return arena$.items.filter((e) => e.status === '승인' && e.at && kstDay(e.at) === day).sort((a, b) => a.at - b.at).map((e) => ({
    id: e.id, raw: e.title,
    time: e.dur ? `${hhmm(e.at)} – ${hhmm(e.at + e.dur * 1000)}` : hhmm(e.at),
    ...(poster$.edits[e.id] || parseTitle(e.title)),
  }));
}
async function drawPosterNow() {
  if (poster$.busy) { poster$.again = true; return; }
  poster$.busy = true;
  try {
    const day = $('posterDay').value || kstDay(Date.now());
    const { height } = await drawPoster($('posterCv'), { date: dateLabel(day, kstDay(Date.now())), rows: posterRows(day) });
    $('posterSize').textContent = `1080 × ${height} (내려받는 파일은 2배 해상도)`;
  } finally { poster$.busy = false; if (poster$.again) { poster$.again = false; drawPosterNow(); } }
}
function renderPoster() {
  if (!$('posterBox').open) return;
  if (!$('posterDay').value) $('posterDay').value = kstDay(Date.now());
  const rows = posterRows($('posterDay').value);
  // 무대가 있는 날 (오늘부터): 눌러서 바로 그 날 포스터로
  const today = kstDay(Date.now()), days = new Map();
  for (const e of arena$.items) if (e.status === '승인' && e.at && kstDay(e.at) >= today) days.set(kstDay(e.at), (days.get(kstDay(e.at)) || 0) + 1);
  const dayBtns = [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, c]) => {
    const w = '일월화수목금토'[new Date(`${d}T00:00:00Z`).getUTCDay()];
    return `<button type="button" data-day="${d}" class="${d === $('posterDay').value ? 'on' : ''}">${Number(d.slice(5, 7))}/${Number(d.slice(8))} ${w} · ${c}곡</button>`;
  }).join('');
  $('posterDays').innerHTML = dayBtns ? `<span class="hint">무대 있는 날</span>${dayBtns}` : '<span class="hint">앞으로 잡힌 무대가 없어요</span>';
  $('posterRows').innerHTML = rows.length ? rows.map((r) => `<div class="poster-row" data-id="${esc(r.id)}">
      <b>${esc(r.time)}</b><input data-k="artist" value="${esc(r.artist)}" placeholder="가수 · 무대 이름" /><input data-k="song" value="${esc(r.song)}" placeholder="곡 (비워 두면 한 줄)" />
      <small title="${esc(r.raw)}">${esc(r.raw)}</small></div>`).join('') : '<p class="hint" style="margin:0">이 날은 승인된 무대가 없어요. 포스터에는 「아직 잡힌 무대가 없어요」로 나와요.</p>';
  drawPosterNow();
}
// 펼칠 때 · 날짜를 바꿀 때마다 서버에서 최신 타임테이블을 다시 받아 그린다 (관리실을 열어 둔 사이 바뀐 무대도 바로)
$('posterBox').addEventListener('toggle', () => { if ($('posterBox').open) loadArena(); });
$('posterDay').addEventListener('change', loadArena);
$('posterDays').addEventListener('click', (e) => { const b = e.target.closest('button[data-day]'); if (!b) return; $('posterDay').value = b.dataset.day; loadArena(); });
$('posterRows').addEventListener('input', (e) => {
  const inp = e.target.closest('input'); if (!inp) return;
  const row = inp.closest('.poster-row'), id = row.dataset.id;
  poster$.edits[id] = { artist: row.querySelector('[data-k="artist"]').value, song: row.querySelector('[data-k="song"]').value };
  drawPosterNow();
});
$('posterDown').addEventListener('click', () => {
  const day = $('posterDay').value || kstDay(Date.now());
  $('posterCv').toBlob((b) => {
    if (!b) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = `불멍아레나_타임테이블_${day}.png`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }, 'image/png');
});
$('arenaList').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-a]'); if (!b) return;
  const row = b.closest('.arena-item'), id = row.dataset.id, a = b.dataset.a;
  const atV = row.querySelector('.arena-at').value, at = atV ? fromKstInput(atV) : undefined;
  try {
    if (a === 'del') {
      if (!confirm('이 신청을 지울까요? (노션에서는 휴지통으로 옮겨져요)')) return;
      await api(`arena/${encodeURIComponent(id)}`, { method: 'DELETE' });
      arena$.items = arena$.items.filter((x) => x.id !== id);
      toast('지웠어요');
    } else {
      const body = a === 'save' ? { at } : { status: a, ...(at ? { at } : {}) };
      const { item } = await api(`arena/${encodeURIComponent(id)}`, { method: 'PATCH', body });
      Object.assign(arena$.items.find((x) => x.id === id), item);
      toast(a === '승인' ? `올렸어요 · ${kstLabel(item.at)} 무대` : a === 'save' ? '시각을 바꿨어요' : a === '거절' ? '무대에서 내렸어요' : '확인 중으로 돌렸어요');
    }
    renderArena();
  } catch (err) { if (err.message !== 'unauthorized') toast(err.message.replace(/^잘못된 시각: /, '')); }
});

// 무대 바로 올리기 (관리실)
$('aaAt').value = kstInput(Math.ceil((Date.now() + 10 * 60e3) / 1800e3) * 1800e3);
$('arenaAdd').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('aaSend').disabled = true;
  try {
    const { item } = await api('arena', { method: 'POST', body: { url: $('aaUrl').value.trim(), at: fromKstInput($('aaAt').value), by: $('aaBy').value.trim(), msg: $('aaMsg').value.trim() } });
    arena$.items.unshift(item);
    $('aaUrl').value = ''; $('aaMsg').value = '';
    toast(`무대를 올렸어요 · ${kstLabel(item.at)} 「${item.title}」`);
    renderArena();
  } catch (err) { if (err.message !== 'unauthorized') toast(err.message.replace(/^잘못된 (시각|곡|링크): /, '')); }
  finally { $('aaSend').disabled = false; }
});
