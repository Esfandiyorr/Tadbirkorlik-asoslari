import 'server-only';
import { ApiError, check } from '../auth';
import { query, transaction } from './db';
import { audit } from './audit';
import { open, seal } from './secret-box';
import {
  base32Decode,
  base32Encode,
  newRecoveryCodes,
  newSecret,
  otpauthUri,
  recoveryHash,
  verifyTotp,
} from './totp';

/* 🔢 Ikki bosqichli kirishni yoqish, tekshirish va o'chirish. Kalit bazada shifrlangan (secret-box.ts), zaxira
   kodlar — faqat xeshi. Bir kod ikki marta qabul qilinmaydi (last_step). */

const PURPOSE = 'mfa-secret';

export async function mfaStatus(userId: string) {
  const [row] = await query<{ enabled: boolean; left: string }>(
    `select m.enabled_at is not null as enabled,
            (select count(*) from mfa_recovery_codes r where r.user_id = m.user_id and r.used_at is null) as left
       from user_mfa m where m.user_id = $1`,
    [userId],
  );
  return { enabled: !!row?.enabled, recoveryLeft: Number(row?.left || 0) };
}

/** Yangi kalit (hali yoqilmagan). Ilovaga qo'shish uchun havola va qo'lda kiritish kaliti qaytadi. */
export async function beginSetup(userId: string, account: string) {
  check(!(await mfaStatus(userId)).enabled, 409, 'Ikki bosqichli kirish allaqachon yoqilgan.');
  const secret = base32Encode(newSecret());
  await query(
    `insert into user_mfa (user_id, secret_enc) values ($1, $2)
       on conflict (user_id) do update set secret_enc = excluded.secret_enc, last_step = 0, created_at = now()
       where user_mfa.enabled_at is null`,
    [userId, seal(PURPOSE, secret)],
  );
  return { secret, uri: otpauthUri(secret, account) };
}

async function secretOf(userId: string) {
  const [row] = await query<{ secret_enc: string; last_step: string; enabled_at: Date | null }>(
    'select secret_enc, last_step, enabled_at from user_mfa where user_id = $1',
    [userId],
  );
  return row ? { ...row, secret: base32Decode(open(PURPOSE, row.secret_enc)) } : null;
}

/** Ilovadagi birinchi kod bilan yoqadi; 10 ta zaxira kod bir marta ko'rsatiladi. */
export async function enableMfa(userId: string, code: string) {
  const m = await secretOf(userId);
  check(m && !m.enabled_at, 409, 'Avval sozlashni boshlang.');
  const step = verifyTotp(m!.secret, code, Date.now(), Number(m!.last_step));
  check(step, 400, 'Kod noto‘g‘ri. Ilovadagi yangi kodni kiriting.');
  const codes = newRecoveryCodes();
  await transaction(async (c) => {
    await c.query(
      'update user_mfa set enabled_at = now(), last_step = $2 where user_id = $1 and enabled_at is null',
      [userId, step],
    );
    await c.query('delete from mfa_recovery_codes where user_id = $1', [userId]);
    for (const code of codes)
      await c.query('insert into mfa_recovery_codes (user_id, code_hash) values ($1, $2)', [
        userId,
        recoveryHash(code),
      ]);
  });
  await audit('auth.mfa_enabled', userId);
  return codes;
}

/** Ikkinchi bosqich: 6 raqamli kod yoki zaxira kod. Qaysi biri ishlaganini qaytaradi (yoki null). */
export async function checkSecondFactor(userId: string, code: string) {
  const m = await secretOf(userId);
  if (!m?.enabled_at) return null;
  const clean = code.trim();
  if (/^\d{3}\s?\d{3}$/.test(clean)) {
    const step = verifyTotp(m.secret, clean, Date.now(), Number(m.last_step));
    if (!step) return null;
    const moved = await query(
      'update user_mfa set last_step = $2 where user_id = $1 and last_step < $2 returning user_id',
      [userId, step],
    );
    return moved.length ? ('totp' as const) : null;
  }
  const used = await query(
    `update mfa_recovery_codes set used_at = now()
      where user_id = $1 and code_hash = $2 and used_at is null returning user_id`,
    [userId, recoveryHash(clean)],
  );
  if (!used.length) return null;
  await audit('auth.mfa_recovery_used', userId);
  return 'recovery' as const;
}

/** O'chirish ham kod talab qiladi (telefon o'g'irlangan seansdan o'chirib bo'lmasin). */
export async function disableMfa(userId: string, code: string) {
  if (!(await checkSecondFactor(userId, code))) throw new ApiError(400, 'Kod noto‘g‘ri.');
  await transaction(async (c) => {
    await c.query('delete from user_mfa where user_id = $1', [userId]);
    await c.query('delete from mfa_recovery_codes where user_id = $1', [userId]);
    await c.query('update sessions set mfa_at = null where user_id = $1', [userId]);
  });
  await audit('auth.mfa_disabled', userId);
}
