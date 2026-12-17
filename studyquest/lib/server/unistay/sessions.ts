import 'server-only';
import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import type { Actor } from '../../types';
import { ApiError, check } from '../auth';
import { query } from './db';
import { verifyPassword } from './password';
import { audit } from './audit';

/* 🔐 Mustaqil rejimdagi kirish: login + parol (Argon2id) → seans. Brauzerga faqat tasodifiy 32 baytlik kalit
   HttpOnly cookie'da beriladi; bazada uning SHA-256 xeshi saqlanadi (baza ko'chirmasidan seansni o'g'irlab
   bo'lmaydi). Seans 14 kun yashaydi, chiqishda yoki administrator to'xtatganda darhol bekor bo'ladi.
   Ketma-ket noto'g'ri urinishlar login va IP bo'yicha cheklanadi (bitta ilova nusxasi uchun xotirada). */

import { SESSION_COOKIE } from './session-cookie';
export { SESSION_COOKIE };
export const SESSION_DAYS = 14;
const LIFETIME_MS = SESSION_DAYS * 86_400_000;
const TOUCH_MS = 5 * 60_000;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const digest = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export const loginFailedMessage = 'Login yoki parol noto‘g‘ri.';
export const tooManyMessage = 'Urinishlar juda ko‘p. 15 daqiqadan keyin qayta urinib ko‘ring.';

/* ---------- noto'g'ri urinishlar cheklovi ---------- */
const WINDOW_MS = 15 * 60_000;
const LIMITS = { login: 8, ip: 40 } as const;
type Bucket = { count: number; until: number };
const buckets = ((
  globalThis as { __unistayLoginBuckets?: Map<string, Bucket> }
).__unistayLoginBuckets ??= new Map());
function bucketKey(kind: keyof typeof LIMITS, value: string) {
  return kind + ':' + crypto.createHash('sha256').update(value).digest('hex').slice(0, 32);
}
function blocked(kind: keyof typeof LIMITS, value: string, now: number) {
  const b = buckets.get(bucketKey(kind, value));
  return !!b && b.until > now && b.count >= LIMITS[kind];
}
function fail(kind: keyof typeof LIMITS, value: string, now: number) {
  const k = bucketKey(kind, value),
    b = buckets.get(k);
  if (!b || b.until <= now) buckets.set(k, { count: 1, until: now + WINDOW_MS });
  else b.count++;
  if (buckets.size > 10_000)
    for (const [key, v] of buckets) if (v.until <= now) buckets.delete(key);
}
/** Sinovlar uchun. */
export function resetLoginLimits() {
  buckets.clear();
}

/** Caddy/Nginx ortida: X-Forwarded-For ning eng o'ng qiymati — bizning proksi qo'shgan manzil. */
export function clientIp(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-for');
  const last = forwarded?.split(',').pop()?.trim();
  return last || req.headers.get('x-real-ip') || 'local';
}

export const normalizeLogin = (login: string) => login.trim().toLowerCase();

type UserRow = {
  id: string;
  display_name: string;
  role: Actor['role'] | string;
  group_id: string | null;
  learner_type: Actor['learnerType'] | null;
  status: string;
  data: Record<string, unknown> | null;
};

export async function login(loginName: string, password: string, ip: string) {
  const name = normalizeLogin(loginName),
    now = Date.now();
  if (blocked('login', name, now) || blocked('ip', ip, now)) {
    await audit('auth.login_limited');
    throw new ApiError(429, tooManyMessage);
  }
  const [user] = await query<{ id: string; password_hash: string | null; status: string }>(
    'select id, password_hash, status from users where login = $1',
    [name],
  );
  const ok = await verifyPassword(user?.password_hash, password);
  if (!ok || !user) {
    fail('login', name, now);
    fail('ip', ip, now);
    await audit('auth.login_failed');
    throw new ApiError(401, loginFailedMessage);
  }
  check(user.status === 'active', 403, 'Hisob bloklangan. Administratorga murojaat qiling.');
  buckets.delete(bucketKey('login', name));
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(now + LIFETIME_MS);
  await query('delete from sessions where user_id = $1 and expires_at < now()', [user.id]);
  await query('insert into sessions (id, user_id, expires_at) values ($1, $2, $3)', [
    digest(token),
    user.id,
    expires,
  ]);
  await audit('auth.login', user.id);
  return { token, expires, userId: user.id };
}

export function actorFromRow(row: UserRow): Actor & Record<string, unknown> {
  const data = row.data || {};
  const classId = row.group_id || '';
  return {
    ...data,
    id: row.id,
    uid: row.id,
    name: row.display_name || String(data.name || 'O‘quvchi'),
    role: row.role as Actor['role'],
    classId,
    learnerType: row.learner_type || (classId ? 'university' : 'independent'),
  };
}

/** Cookie'dagi seans egasi. Seans yo'q, tugagan yoki bekor qilingan bo'lsa — 401. */
export async function sessionActor(req: NextRequest): Promise<Actor> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  check(token && TOKEN.test(token), 401, 'Hisobingizga kiring');
  const id = digest(token!);
  const [row] = await query<UserRow & { last_seen_at: Date }>(
    `select u.id, u.display_name, u.role, u.group_id, u.learner_type, u.status, u.data, s.last_seen_at
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.revoked_at is null and s.expires_at > now()`,
    [id],
  );
  check(row, 401, 'Seans tugagan. Qayta kiring.');
  check(row!.status === 'active', 403, 'Hisob bloklangan');
  if (Date.now() - new Date(row!.last_seen_at).getTime() > TOUCH_MS)
    await query('update sessions set last_seen_at = now() where id = $1', [id]).catch(() => {});
  return actorFromRow(row!);
}

/** Joriy seansni bekor qiladi (chiqish). */
export async function logout(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token || !TOKEN.test(token)) return;
  const [row] = await query<{ user_id: string }>(
    'update sessions set revoked_at = now() where id = $1 and revoked_at is null returning user_id',
    [digest(token)],
  );
  if (row) await audit('auth.logout', row.user_id);
}

/** Foydalanuvchining barcha seanslarini bekor qiladi (parol o'zgarganda, bloklanganda). */
export async function revokeUserSessions(userId: string, by: string | null = null) {
  const rows = await query(
    'update sessions set revoked_at = now() where user_id = $1 and revoked_at is null returning id',
    [userId],
  );
  await audit('auth.sessions_revoked', by, userId, { count: rows.length });
  return rows.length;
}

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};
export function setSessionCookie(res: NextResponse, token: string, expires: Date) {
  res.cookies.set(SESSION_COOKIE, token, { ...cookieBase, expires });
}
export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', { ...cookieBase, maxAge: 0 });
}
