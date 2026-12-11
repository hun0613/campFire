// ✨ 업데이트 소식 캐러셀 (v1.34): 업데이트 뒤 처음 들어온 캠퍼에게 한 번, 스크린샷과 설명을 옆으로 넘겨 보여 준다
// - 게임 버전(package.json)이 바뀌면 다시 한 번 띄운다. 새 기능이 있는 업데이트는 아래 NEWS 를 바꾸고, 스크린샷은 public/news/v<NEWS.version>/ 에 webp 로 넣는다 (가로 1200 × 720 안팎, 장당 60KB 안팎)
// - 주소에 ?news 를 붙이면 본 적이 있어도 다시 띄운다 (확인용)
// - 처음 온 캠퍼는 캠핑 안내서를 먼저 보므로 띄우지 않는다 (본 것으로 기록). 안내서의 「✨ 이번 업데이트」로 다시 볼 수 있다
// - 휴대폰: 손가락으로 옆으로 밀기 (scroll-snap) · PC: 끌기 · 화살표 버튼 · 키보드 ← →
export const NEWS = {
  version: '1.35.0',
  slides: [
    { img: '1_stage.webp', title: '🎤 신청하면 바로 무대에', desc: '아레나 「무대 신청」 부스에서 곡과 시각을 고르면 <b>기다림 없이 바로 타임테이블에</b> 올라가요. 그 시각에 대형 전광판에서 모두 함께 들어요.' },
    { img: '2_poster.webp', title: '📣 내 무대 포스터 공유하기', desc: '신청하자마자 <b>내 무대 포스터</b>가 만들어져요. 친구에게 공유하면 <b>코인 5개</b> (무대마다 한 번). 링크로 온 친구는 아레나 가는 길을 안내받아요.' },
    { img: '3_mine.webp', title: '🙋 포스터는 언제든 다시', desc: '「내 신청」 줄의 <b>포스터</b> 버튼으로 다시 열어 또 알릴 수 있어요. 이상한 영상은 무대 중 <b>🚨 무대 신고</b>로 함께 내려요.' },
    { img: '4_wish.webp', title: '🏮 등불 종이 새 단장', desc: '버튼이 나무에 새긴 아이콘으로 바뀌고, <b>👁 모두 · 🔒 나만</b> 중 고르면 누구에게 어떻게 보이는지 한 줄로 알려 줘요.' },
  ],
};

const $ = (id) => document.getElementById(id);
/* global __APP_VERSION__ */
const APP_VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : NEWS.version; // vite.config.js 가 package.json 버전을 넣어 준다

export function createWhatsNew({ store, track = () => {} }) {
  const root = $('whatsNew'), track$ = $('wnTrack'), dots$ = $('wnDots');
  let built = false, idx = 0;
  const n = NEWS.slides.length;

  function build() {
    if (built) return;
    built = true;
    track$.innerHTML = NEWS.slides.map((s, i) => `<figure class="wn-slide" aria-roledescription="slide" aria-label="${i + 1} / ${n}">
        <div class="wn-shot"><img src="/news/v${NEWS.version}/${s.img}" alt="" ${i > 1 ? 'loading="lazy"' : ''} draggable="false"></div>
        <figcaption><b>${s.title}</b><p>${s.desc}</p></figcaption></figure>`).join('');
    dots$.innerHTML = NEWS.slides.map((_, i) => `<button type="button" aria-label="${i + 1}번째 소식"></button>`).join('');
    dots$.querySelectorAll('button').forEach((b, i) => { b.onclick = () => go(i); });
    // 넘길 때마다 지금 장을 맞춘다 (손가락으로 밀어도, 버튼을 눌러도)
    let raf = 0;
    track$.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setIdx(Math.round(track$.scrollLeft / track$.clientWidth))); }, { passive: true });
    // 🖱️ PC: 마우스로 끌어 넘기기
    let drag = null;
    track$.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; drag = { x: e.clientX, s: track$.scrollLeft }; track$.classList.add('dragging'); track$.setPointerCapture(e.pointerId); });
    track$.addEventListener('pointermove', (e) => { if (drag) track$.scrollLeft = drag.s - (e.clientX - drag.x); });
    const end = (e) => { if (!drag) return; const dx = e.clientX - drag.x; track$.classList.remove('dragging'); drag = null; go(idx + (dx < -40 ? 1 : dx > 40 ? -1 : 0)); };
    track$.addEventListener('pointerup', end); track$.addEventListener('pointercancel', end);
    $('wnPrev').onclick = () => (idx === 0 ? close() : go(idx - 1)); // 첫 장에선 「닫기」
    $('wnNext').onclick = () => (idx >= n - 1 ? close() : go(idx + 1));
    root.addEventListener('click', (e) => { if (e.target === root) close(); });
  }
  function setIdx(i) {
    idx = Math.max(0, Math.min(n - 1, i));
    dots$.querySelectorAll('button').forEach((b, k) => b.classList.toggle('on', k === idx));
    $('wnPrev').textContent = idx === 0 ? '닫기' : '‹ 이전';
    $('wnNext').textContent = idx >= n - 1 ? '시작할게요 🔥' : '다음 ›';
  }
  function go(i) {
    i = Math.max(0, Math.min(n - 1, i));
    track$.scrollTo({ left: i * track$.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    setIdx(i);
  }
  function open(from = 'auto') {
    build();
    root.classList.remove('hidden');
    track$.scrollLeft = 0; setIdx(0);
    store.set('newsSeen', APP_VERSION);
    track('news_open', { from, ver: APP_VERSION });
  }
  function close() {
    if (root.classList.contains('hidden')) return;
    root.classList.add('hidden');
    track('news_close', { ver: APP_VERSION, at: idx + 1, of: n });
  }
  // 키보드: ← → 넘기기, Esc · Enter 닫기 (열려 있는 동안 게임 조작으로 넘어가지 않게)
  addEventListener('keydown', (e) => {
    if (root.classList.contains('hidden')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') go(idx + (e.key === 'ArrowRight' ? 1 : -1));
    else if (e.key === 'Escape') close();
    else if (e.key === 'Enter' || e.code === 'Space') { if (idx >= n - 1) close(); else go(idx + 1); }
    if (e.key !== 'Tab') e.preventDefault();
    e.stopImmediatePropagation(); // 열려 있는 동안 다른 키(이동 · 장작 패기 등)는 게임으로 넘기지 않는다
  }, true);
  window.addEventListener('resize', () => { if (!root.classList.contains('hidden')) track$.scrollLeft = idx * track$.clientWidth; });

  return {
    open,
    close,
    isOpen: () => !root.classList.contains('hidden'),
    /** 업데이트 뒤 처음 들어왔는지 (마지막으로 본 게임 버전과 다르면) · ?news 면 늘 */
    unseen: () => /[?&]news\b/.test(location.search) || store.get('newsSeen', '') !== APP_VERSION,
    markSeen: () => store.set('newsSeen', APP_VERSION),
  };
}
