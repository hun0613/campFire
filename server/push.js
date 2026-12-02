// 🔔 푸시 알림 (v1.27): 웹 푸시(VAPID) — 크롬 · 안드로이드 앱(TWA) · 아이폰 홈 화면 앱에서 받는다
// - 키는 .env (VAPID_PUBLIC_KEY · VAPID_PRIVATE_KEY · VAPID_SUBJECT). 없으면 알림 기능이 꺼진다 (게임 화면에서도 알림 받기 칸을 숨김)
// - 지금은 「내가 신청한 무대」 안내만 보낸다: 승인됐을 때 · 시작 10분 전 (광고성 알림은 보내지 않는다)
import webpush from 'web-push';

const PUB = process.env.VAPID_PUBLIC_KEY || '';
const PRIV = process.env.VAPID_PRIVATE_KEY || '';
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:enjoycampfire@gmail.com';
let on = false;
if (PUB && PRIV) {
  try { webpush.setVapidDetails(SUBJECT, PUB, PRIV); on = true; } catch (e) { console.error('[push] VAPID 키를 확인해 주세요:', e.message); }
}
export const pushOn = () => on;
export const publicKey = () => (on ? PUB : '');

/** 게임에서 받은 구독 정보 검사 → 저장할 JSON 문자열 (잘못되면 '') */
export function cleanSub(s) {
  if (!on || !s || typeof s !== 'object') return '';
  const endpoint = String(s.endpoint || ''), k = s.keys || {};
  if (!/^https:\/\/[^\s]{10,600}$/.test(endpoint)) return '';
  const b64 = /^[A-Za-z0-9_-]{16,200}={0,2}$/;
  if (!b64.test(String(k.p256dh || '')) || !b64.test(String(k.auth || ''))) return '';
  return JSON.stringify({ endpoint, keys: { p256dh: k.p256dh, auth: k.auth } });
}

/**
 * 알림 하나 보내기
 * @returns {Promise<'ok'|'gone'|'fail'>} gone = 구독이 끝났다 (알림을 끄거나 앱을 지움 → 구독 정보를 지운다)
 */
export async function send(subJson, { title, body, url = '/', tag = 'campfire' }) {
  if (!on || !subJson) return 'fail';
  let sub;
  try { sub = JSON.parse(subJson); } catch { return 'gone'; }
  try {
    await webpush.sendNotification(sub, JSON.stringify({ title, body, url, tag }), { TTL: 3600, urgency: 'high', timeout: 8000 });
    return 'ok';
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) return 'gone';
    console.error('[push] 보내기 실패:', e.statusCode || '', e.body || e.message);
    return 'fail';
  }
}
