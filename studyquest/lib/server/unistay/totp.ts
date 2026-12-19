import crypto from 'node:crypto';

/* 🔢 Ikki bosqichli kirish kodi — TOTP (RFC 6238, HMAC-SHA1, 6 raqam, 30 soniya). Google Authenticator,
   Microsoft Authenticator va boshqa ilovalar bilan ishlaydi. Tashqi xizmat kerak emas. */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const STEP_SECONDS = 30;
export const DIGITS = 6;

export function base32Encode(buf: Buffer) {
  let bits = 0,
    value = 0,
    out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string) {
  const clean = text.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0,
    value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const i = ALPHABET.indexOf(ch);
    if (i < 0) throw new Error('Noto‘g‘ri base32 belgi');
    value = (value << 5) | i;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** HOTP (RFC 4226). */
export function hotp(secret: Buffer, counter: number, digits = DIGITS) {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac('sha1', secret).update(msg).digest();
  const offset = h[h.length - 1] & 15;
  const code = (h.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(code).padStart(digits, '0');
}

export const stepAt = (ms: number) => Math.floor(ms / 1000 / STEP_SECONDS);
export const totp = (secret: Buffer, ms = Date.now()) => hotp(secret, stepAt(ms));

/**
 * Kodni tekshiradi (soat farqi uchun ±1 qadam). Mos kelgan qadamni qaytaradi; u `lastStep` dan katta bo'lishi
 * shart — bir kodni ikki marta ishlatib bo'lmaydi.
 */
export function verifyTotp(secret: Buffer, code: string, ms = Date.now(), lastStep = 0) {
  const clean = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(clean)) return null;
  const now = stepAt(ms);
  for (const step of [now - 1, now, now + 1]) {
    if (step <= lastStep) continue;
    const expected = Buffer.from(hotp(secret, step));
    if (crypto.timingSafeEqual(expected, Buffer.from(clean))) return step;
  }
  return null;
}

export const newSecret = () => crypto.randomBytes(20);

/** Autentifikator ilovasi uchun havola (QR kod shu matndan chiziladi). */
export function otpauthUri(secretBase32: string, account: string, issuer = 'UniStay') {
  const label = encodeURIComponent(issuer) + ':' + encodeURIComponent(account);
  return (
    'otpauth://totp/' +
    label +
    '?secret=' +
    secretBase32 +
    '&issuer=' +
    encodeURIComponent(issuer) +
    '&algorithm=SHA1&digits=6&period=30'
  );
}

/** Zaxira kodlar: 10 ta, «abcde-fghij» ko'rinishida; bazaga faqat SHA-256 xeshi yoziladi. */
const RECOVERY_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export function newRecoveryCodes(count = 10) {
  return Array.from({ length: count }, () => {
    const s = Array.from(
      { length: 10 },
      () => RECOVERY_ALPHABET[crypto.randomInt(RECOVERY_ALPHABET.length)],
    ).join('');
    return s.slice(0, 5) + '-' + s.slice(5);
  });
}
export const normalizeRecovery = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, '');
export const recoveryHash = (code: string) =>
  crypto
    .createHash('sha256')
    .update('unistay-recovery:' + normalizeRecovery(code))
    .digest('hex');
