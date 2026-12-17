import 'server-only';
import crypto from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

/* 🔑 Parollar — Argon2id (OWASP tavsiyasi: 19 MiB xotira, 2 o'tish, 1 oqim). Bazada faqat xesh saqlanadi
   ($argon2id$v=19$m=19456,t=2,p=1$…). scripts/unistay-user.mjs ham AYNAN shu sozlamalarni ishlatadi.
   Mavjud bo'lmagan login uchun ham xuddi shunday tekshiruv bajariladi — javob vaqtidan hisob bor-yo'qligini
   bilib bo'lmaydi. */

export const PASSWORD_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32,
} as const;
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;

const normalize = (p: string) => p.normalize('NFC');

export function hashPassword(password: string) {
  return hash(normalize(password), PASSWORD_OPTIONS);
}

let dummy: Promise<string> | null = null;
/** stored bo'lmasa ham (hisob yo'q) bir xil vaqt sarflanadi va false qaytadi. */
export async function verifyPassword(stored: string | null | undefined, password: string) {
  const target =
    stored && stored.startsWith('$argon2id$')
      ? stored
      : await (dummy ??= hashPassword(crypto.randomBytes(24).toString('base64url')));
  try {
    const ok = await verify(target, normalize(password));
    return target === stored && ok;
  } catch {
    return false;
  }
}
