import 'server-only';
import crypto from 'node:crypto';

/* 🔒 Bazada saqlanadigan maxfiy qiymatlarni (masalan, ikki bosqichli kirish kaliti) shifrlash: AES-256-GCM.
   Kalit bazada emas, muhitda (PLATFORM_ACCESS_SECRET) — baza nusxasi o'g'irlansa ham kalitlarsiz foydasiz.
   Har maqsad uchun alohida kalit HKDF bilan chiqariladi. */

function key(purpose: string) {
  const secret = process.env.PLATFORM_ACCESS_SECRET || '';
  if (secret.length < 32) throw new Error('PLATFORM_ACCESS_SECRET kamida 32 belgi bo‘lishi kerak');
  return Buffer.from(crypto.hkdfSync('sha256', secret, 'unistay', 'secret-box:' + purpose, 32));
}

export function seal(purpose: string, plain: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(purpose), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return 'v1.' + Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}

export function open(purpose: string, sealed: string) {
  if (!sealed.startsWith('v1.')) throw new Error('Notanish shifr formati');
  const raw = Buffer.from(sealed.slice(3), 'base64url');
  const d = crypto.createDecipheriv('aes-256-gcm', key(purpose), raw.subarray(0, 12));
  d.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

/** Qisqa muddatli imzo (masalan, fayl havolasi): HMAC-SHA256, maqsad bo'yicha alohida kalit. */
export function sign(purpose: string, value: string) {
  return crypto
    .createHmac('sha256', key('sign:' + purpose))
    .update(value)
    .digest('base64url');
}
export function verifySignature(purpose: string, value: string, signature: string) {
  const expected = Buffer.from(sign(purpose, value));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
