// 불멍 캠핑장 서비스워커
// - 빌드된 정적 파일(/assets/*)은 캐시 우선 → 두 번째 실행부터 빠르게 로딩
// - 페이지는 네트워크 우선 (멀티플레이 게임이라 항상 최신 서버에 붙도록)
// - 서버가 꺼져 있으면 안내 화면
const CACHE = 'campfire-v5';
const PRECACHE = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/icon.svg', '/badge-96.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const OFFLINE_HTML = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>불멍 캠핑장</title><style>body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0b0e24;font-family:system-ui,sans-serif;color:#fff3dc;text-align:center}
.c{background:#fff8e8;color:#6b4a2b;border-radius:28px;padding:28px 30px;max-width:320px}b{font-size:22px}button{margin-top:16px;border:0;border-radius:16px;padding:12px 22px;font-size:16px;color:#fff;background:#f0782a}</style></head>
<body><div class="c"><div style="font-size:44px">🌙</div><b>캠핑장 서버에 연결할 수 없어요</b><p>인터넷 연결을 확인하고,<br>잠시 후 다시 시도해 주세요.<br><small>(서버가 잠들어 있었다면 깨어나는 데 30초~1분 걸려요)</small></p><button onclick="location.reload()">다시 시도</button></div></body></html>`;

// 🔔 푸시 알림 (v1.27): 내가 신청한 무대가 승인됐을 때 · 시작 10분 전 / 관리실: 새 무대 신청 · 새 신고 (v1.27.3)
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || '🔥 불멍 캠핑장', {
    body: d.body || '', icon: '/icon-192.png', badge: '/badge-96.png', tag: d.tag || 'campfire', renotify: true, data: { url: d.url || '/' }, lang: 'ko',
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || '/', self.location.origin);
  const isAdmin = (u) => u.pathname.startsWith('/admin');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    // 같은 화면(게임 · 관리실)이 이미 열려 있으면 그 창으로, 없으면 새로 연다
    const open = list.find((c) => { const u = new URL(c.url); return u.origin === self.location.origin && isAdmin(u) === isAdmin(target); });
    if (!open) return self.clients.openWindow(target.href);
    return open.focus().then((c) => (c || open).postMessage({ type: 'notify-open', hash: target.hash }));
  }));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/ws') || url.pathname.startsWith('/api')) return;
  if (url.pathname.startsWith('/admin')) return; // 관리자 페이지는 캐시하지 않는다 (게임 첫 화면 캐시를 덮어쓰지 않게)

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => { if (url.pathname === '/') caches.open(CACHE).then((c) => c.put('/', res.clone())); return res; }) // 게임 첫 화면만 (개인정보처리방침 등은 덮어쓰지 않게)
        .catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })),
    );
    return;
  }

  // 해시가 붙은 빌드 파일 & 아이콘 & 폰트: 캐시 우선
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/fonts/') || PRECACHE.includes(url.pathname)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
        return res;
      })),
    );
  }
});
