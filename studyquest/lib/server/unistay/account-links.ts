import 'server-only';
import crypto from 'node:crypto';
import { ApiError, check } from '../auth';
import { query, transaction } from './db';
import { audit } from './audit';
import { hashPassword } from './password';
import { checkNewPassword, digest } from './sessions';

/* 🔗 Bir martalik havolalar (auth_tokens):
     invite — o'qituvchi yoki admin yaratgan hisob uchun birinchi parol (72 soat);
     reset  — parolni tiklash: o'qituvchi/admin bergan (24 soat) yoki e-pochtaga yuborilgan (30 daqiqa);
     email  — e-pochta manzilini tasdiqlash (24 soat).
   Havola kaliti URL'ning # qismida (serverga va jurnallarga tushmaydi), bazada faqat SHA-256 xeshi.
   Har kalit bir marta ishlaydi; yangi havola shu turdagi eskisini bekor qiladi. */

export type LinkKind = 'invite' | 'reset' | 'email';
export const LINK_TTL = {
  invite: 72 * 3_600_000,
  reset: 24 * 3_600_000,
  resetByEmail: 30 * 60_000,
  email: 24 * 3_600_000,
};
export const LINK_HASH: Record<LinkKind, string> = {
  invite: 'taklif',
  reset: 'tiklash',
  email: 'email',
};
export const linkExpiredMessage = 'Havola eskirgan yoki allaqachon ishlatilgan. Yangisini so‘rang.';

export async function createLink(
  kind: LinkKind,
  userId: string,
  opts: { by?: string | null; ttlMs?: number; email?: string } = {},
) {
  const token = crypto.randomBytes(32).toString('base64url');
  const ttl = opts.ttlMs ?? (kind === 'reset' ? LINK_TTL.reset : LINK_TTL[kind]);
  await transaction(async (c) => {
    await c.query('delete from auth_tokens where user_id = $1 and kind = $2 and used_at is null', [
      userId,
      kind,
    ]);
    await c.query(
      `insert into auth_tokens (id, kind, user_id, email, created_by, expires_at)
       values ($1, $2, $3, $4, $5, $6)`,
      [
        digest(token),
        kind,
        userId,
        opts.email ?? null,
        opts.by ?? null,
        new Date(Date.now() + ttl),
      ],
    );
  });
  await audit('auth.link_created', opts.by ?? userId, userId, { kind });
  return { token, path: '/#' + LINK_HASH[kind] + '=' + token, expiresAt: Date.now() + ttl };
}

const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** Havola hali ishlaydimi (parol formasini ko'rsatishdan oldin). Kim uchunligini oshkor qilmaydi. */
export async function linkKind(token: string): Promise<LinkKind | null> {
  if (!TOKEN.test(token)) return null;
  const [row] = await query<{ kind: LinkKind }>(
    'select kind from auth_tokens where id = $1 and used_at is null and expires_at > now()',
    [digest(token)],
  );
  return row?.kind ?? null;
}

/** Taklif yoki tiklash havolasi bilan yangi parol: barcha eski seanslar bekor, havola ishlatilgan. */
export async function redeemPasswordLink(token: string, password: string) {
  checkNewPassword(password);
  if (!TOKEN.test(token)) throw new ApiError(400, linkExpiredMessage);
  const hash = await hashPassword(password);
  const userId = await transaction(async (c) => {
    const { rows } = await c.query<{ user_id: string; kind: LinkKind }>(
      `update auth_tokens set used_at = now()
        where id = $1 and kind in ('invite', 'reset') and used_at is null and expires_at > now()
        returning user_id, kind`,
      [digest(token)],
    );
    if (!rows.length) throw new ApiError(400, linkExpiredMessage);
    const { user_id, kind } = rows[0];
    const updated = await c.query(
      `update users set password_hash = $2, password_changed_at = now(), updated_at = now()
        where id = $1 and status = 'active' returning id`,
      [user_id, hash],
    );
    if (!updated.rowCount) throw new ApiError(400, linkExpiredMessage);
    await c.query(
      'update sessions set revoked_at = now() where user_id = $1 and revoked_at is null',
      [user_id],
    );
    await c.query(
      `delete from auth_tokens where user_id = $1 and kind in ('invite', 'reset') and used_at is null`,
      [user_id],
    );
    return { user_id, kind };
  });
  await audit('auth.link_used', userId.user_id, null, { kind: userId.kind });
  return userId.user_id;
}

/** E-pochtani tasdiqlash havolasi. Manzil boshqa hisobda tasdiqlangan bo'lsa — 409. */
export async function confirmEmailLink(token: string) {
  if (!TOKEN.test(token)) throw new ApiError(400, linkExpiredMessage);
  const userId = await transaction(async (c) => {
    const { rows } = await c.query<{ user_id: string; email: string }>(
      `update auth_tokens set used_at = now()
        where id = $1 and kind = 'email' and used_at is null and expires_at > now()
        returning user_id, email`,
      [digest(token)],
    );
    if (!rows.length || !rows[0].email) throw new ApiError(400, linkExpiredMessage);
    const taken = await c.query('select 1 from users where email = $1 and id <> $2', [
      rows[0].email,
      rows[0].user_id,
    ]);
    check(!taken.rowCount, 409, 'Bu e-pochta boshqa hisobga biriktirilgan.');
    await c.query(
      'update users set email = $2, email_verified_at = now(), updated_at = now() where id = $1',
      [rows[0].user_id, rows[0].email],
    );
    return rows[0].user_id;
  });
  await audit('account.email_verified', userId);
  return userId;
}
