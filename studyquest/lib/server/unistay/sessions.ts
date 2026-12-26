import 'server-only';
import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import type { Actor } from '../../types';
import { isStaffRole } from '../../unistay/permissions';
import { ApiError, check } from '../auth';
import { query, transaction } from './db';
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN, verifyPassword } from './password';
import { audit } from './audit';

/* 🔐 Mustaqil rejimdagi kirish: login + parol (Argon2id) → seans. Brauzerga faqat tasodifiy 32 baytlik kalit
   HttpOnly cookie'da beriladi; bazada uning SHA-256 xeshi saqlanadi (baza ko'chirmasidan seansni o'g'irlab
   bo'lmaydi). Seans 14 kun yashaydi, chiqishda, boshqa qurilmadan chiqarilganda, parol almashganda yoki
   administrator to'xtatganda darhol bekor bo'ladi.
   Ikki bosqichli kirish yoqilgan hisobda parol to'g'ri bo'lsa seans «kutilmoqda» holatida ochiladi va faqat
   autentifikator kodi (yoki zaxira kod) bilan to'liq bo'ladi. Xodim ikkinchi bosqichni yoqmaguncha xodim
   amallari yopiq (access.ts). Ketma-ket noto'g'ri urinishlar cheklanadi (bitta ilova nusxasi xotirasida). */

import { SESSION_COOKIE } from './session-cookie';
export { SESSION_COOKIE };
export const SESSION_DAYS = 14;
const LIFETIME_MS = SESSION_DAYS * 86_400_000;
const PENDING_MS = 10 * 60_000;
const TOUCH_MS = 5 * 60_000;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const digest = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

export const loginFailedMessage = 'Login yoki parol noto‘g‘ri.';
export const tooManyMessage = 'Urinishlar juda ko‘p. Birozdan keyin qayta urinib ko‘ring.';
export const mfaFailedMessage = 'Kod noto‘g‘ri yoki eskirgan.';

/* ---------- noto'g'ri urinishlar cheklovi ---------- */
const LIMITS = {
  login: { max: 8, windowMs: 15 * 60_000 },
  ip: { max: 40, windowMs: 15 * 60_000 },
  mfa: { max: 5, windowMs: 15 * 60_000 },
  forgot: { max: 3, windowMs: 60 * 60_000 },
  forgotIp: { max: 20, windowMs: 60 * 60_000 },
  token: { max: 20, windowMs: 15 * 60_000 },
  password: { max: 5, windowMs: 15 * 60_000 },
  // o'zi ro'yxatdan o'tish: bitta manzildan soatiga (sinf bitta tarmoqdan kirishi mumkin — chegara keng)
  signup: { max: 100, windowMs: 60 * 60_000 },
  // 11: jamlangan foydalanish sonlari — bitta odam sonlarni sun'iy ko'paytira olmasin
  usage: { max: 60, windowMs: 10 * 60_000 },
  // kabinetdagi profil rasmi: rasmni qayta ishlash qimmat
  portrait: { max: 20, windowMs: 60 * 60_000 },
  // Arena: blanka muqovasi va savol rasmlari (bitta blankada 51 tagacha)
  arenaImage: { max: 120, windowMs: 60 * 60_000 },
  // 16.1: noto'g'ri promokodni ko'p marta sinash va taklif havolasini qayta-qayta bog'lash
  promo: { max: 20, windowMs: 10 * 60_000 },
  invite: { max: 20, windowMs: 60 * 60_000 },
} as const;
export type LimitKind = keyof typeof LIMITS;
type Bucket = { count: number; until: number };
const buckets = ((
  globalThis as { __unistayLoginBuckets?: Map<string, Bucket> }
).__unistayLoginBuckets ??= new Map());
function bucketKey(kind: LimitKind, value: string) {
  return kind + ':' + crypto.createHash('sha256').update(value).digest('hex').slice(0, 32);
}
export function limited(kind: LimitKind, value: string, now = Date.now()) {
  const b = buckets.get(bucketKey(kind, value));
  return !!b && b.until > now && b.count >= LIMITS[kind].max;
}
export function hit(kind: LimitKind, value: string, now = Date.now()) {
  const k = bucketKey(kind, value),
    b = buckets.get(k);
  if (!b || b.until <= now) buckets.set(k, { count: 1, until: now + LIMITS[kind].windowMs });
  else b.count++;
  if (buckets.size > 10_000)
    for (const [key, v] of buckets) if (v.until <= now) buckets.delete(key);
}
export const clearLimit = (kind: LimitKind, value: string) =>
  buckets.delete(bucketKey(kind, value));
/** Sinovlar uchun. */
export function resetLoginLimits() {
  buckets.clear();
}
export function requireNotLimited(...checks: [LimitKind, string][]) {
  if (checks.some(([kind, value]) => limited(kind, value))) throw new ApiError(429, tooManyMessage);
}

/** Caddy/Nginx ortida: X-Forwarded-For ning eng o'ng qiymati — bizning proksi qo'shgan manzil. */
export function clientIp(req: NextRequest) {
  const forwarded = req.headers.get('x-forwarded-for');
  const last = forwarded?.split(',').pop()?.trim();
  return last || req.headers.get('x-real-ip') || 'local';
}

/** Seanslar ro'yxatida ko'rinadigan qurilma nomi: faqat brauzer va tizim (IP va to'liq User-Agent saqlanmaydi). */
export function deviceLabel(userAgent: string | null) {
  const ua = userAgent || '';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /YaBrowser/.test(ua)
        ? 'Yandex'
        : /Firefox\//.test(ua)
          ? 'Firefox'
          : /Chrome\//.test(ua)
            ? 'Chrome'
            : /Safari\//.test(ua)
              ? 'Safari'
              : 'Brauzer';
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad|iPod/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : '';
  return (os ? browser + ' · ' + os : browser).slice(0, 80);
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

async function mfaEnabled(userId: string) {
  const [row] = await query<{ on: boolean }>(
    'select enabled_at is not null as on from user_mfa where user_id = $1',
    [userId],
  );
  return !!row?.on;
}

/** Yangi seans: ikki bosqichli kirish yoqilgan bo'lsa — «kutilmoqda» (10 daqiqa ichida kod kiritiladi). */
export async function createSession(userId: string, device: string) {
  const token = crypto.randomBytes(32).toString('base64url');
  const pending = await mfaEnabled(userId);
  const expires = new Date(Date.now() + (pending ? PENDING_MS : LIFETIME_MS));
  await query('delete from sessions where user_id = $1 and expires_at < now()', [userId]);
  await query(
    'insert into sessions (id, user_id, expires_at, device, mfa_pending) values ($1, $2, $3, $4, $5)',
    [digest(token), userId, expires, device, pending],
  );
  return { token, expires, userId, mfa: pending };
}

export async function login(loginName: string, password: string, ip: string, device = '') {
  const name = normalizeLogin(loginName);
  if (limited('login', name) || limited('ip', ip)) {
    await audit('auth.login_limited');
    throw new ApiError(429, tooManyMessage);
  }
  const [user] = await query<{ id: string; password_hash: string | null; status: string }>(
    'select id, password_hash, status from users where login = $1',
    [name],
  );
  const ok = await verifyPassword(user?.password_hash, password);
  if (!ok || !user) {
    hit('login', name);
    hit('ip', ip);
    await audit('auth.login_failed');
    throw new ApiError(401, loginFailedMessage);
  }
  check(user.status === 'active', 403, 'Hisob bloklangan. Administratorga murojaat qiling.');
  clearLimit('login', name);
  const session = await createSession(user.id, device);
  await audit(session.mfa ? 'auth.login_mfa_pending' : 'auth.login', user.id);
  return session;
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

type SessionRow = UserRow & {
  last_seen_at: Date;
  mfa_pending: boolean;
  mfa_at: Date | null;
  public_id: string;
  session_id: string;
};

async function sessionRow(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  check(token && TOKEN.test(token), 401, 'Hisobingizga kiring');
  const [row] = await query<SessionRow>(
    `select u.id, u.display_name, u.role, u.group_id, u.learner_type, u.status, u.data,
            s.last_seen_at, s.mfa_pending, s.mfa_at, s.public_id, s.id as session_id
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.revoked_at is null and s.expires_at > now()`,
    [digest(token!)],
  );
  check(row, 401, 'Seans tugagan. Qayta kiring.');
  check(row!.status === 'active', 403, 'Hisob bloklangan');
  return row!;
}

export type SessionActor = Actor &
  Record<string, unknown> & { sessionId: string; mfaReady: boolean; mfaRequired: boolean };

/** Cookie'dagi seans egasi. Seans yo'q, tugagan, bekor qilingan yoki ikkinchi bosqich kutilmoqda — 401. */
export async function sessionActor(req: NextRequest): Promise<SessionActor> {
  const row = await sessionRow(req);
  if (row.mfa_pending) throw new ApiError(401, 'Autentifikator kodini kiriting.', 'MFA_PENDING');
  if (Date.now() - new Date(row.last_seen_at).getTime() > TOUCH_MS)
    await query('update sessions set last_seen_at = now() where id = $1', [row.session_id]).catch(
      () => {},
    );
  return {
    ...actorFromRow(row),
    sessionId: row.public_id,
    mfaReady: !!row.mfa_at,
    // xodim ikkinchi bosqichni hali yoqmagan — profil uni so'raydi
    mfaRequired: isStaffRole(row.role) && !row.mfa_at,
  };
}

/* ---------- ikkinchi bosqich ---------- */

/** «Kutilmoqda» seansni kod bilan to'liq qiladi. 5 ta xato — seans bekor. */
export async function completeMfa(req: NextRequest, code: string) {
  const row = await sessionRow(req);
  check(row.mfa_pending, 409, 'Seans allaqachon tasdiqlangan.');
  if (limited('mfa', row.session_id)) {
    await query('update sessions set revoked_at = now() where id = $1', [row.session_id]);
    throw new ApiError(429, tooManyMessage);
  }
  const { checkSecondFactor } = await import('./mfa');
  const ok = await checkSecondFactor(row.id, code);
  if (!ok) {
    hit('mfa', row.session_id);
    await audit('auth.mfa_failed', row.id);
    throw new ApiError(401, mfaFailedMessage);
  }
  await query(
    `update sessions set mfa_pending = false, mfa_at = now(), expires_at = $2 where id = $1`,
    [row.session_id, new Date(Date.now() + LIFETIME_MS)],
  );
  clearLimit('mfa', row.session_id);
  await audit('auth.login', row.id, null, { mfa: ok });
  return { userId: row.id };
}

/** Joriy seansni ikkinchi bosqichdan o'tgan deb belgilaydi (kalit endi yoqilganda). */
export async function markSessionMfa(sessionPublicId: string) {
  await query('update sessions set mfa_at = now() where public_id = $1', [sessionPublicId]);
}

/* ---------- seanslar ro'yxati ---------- */

export async function listSessions(userId: string, current: string) {
  const rows = await query<{
    public_id: string;
    device: string;
    created_at: Date;
    last_seen_at: Date;
  }>(
    `select public_id, device, created_at, last_seen_at from sessions
      where user_id = $1 and revoked_at is null and expires_at > now() and not mfa_pending
      order by last_seen_at desc limit 50`,
    [userId],
  );
  return rows.map((r) => ({
    id: r.public_id,
    device: r.device || 'Brauzer',
    createdAt: new Date(r.created_at).getTime(),
    lastSeenAt: new Date(r.last_seen_at).getTime(),
    current: r.public_id === current,
  }));
}

/** Bitta seansni (o'zinikini) bekor qiladi. Boshqa odamning seans id si — 404. */
export async function revokeSession(userId: string, publicId: string) {
  const rows = await query(
    `update sessions set revoked_at = now()
      where user_id = $1 and public_id = $2 and revoked_at is null returning public_id`,
    [userId, publicId],
  );
  check(rows.length, 404, 'Topilmadi.');
  await audit('auth.session_revoked', userId);
}

/** Joriy seansdan boshqa barcha seanslarni bekor qiladi. */
export async function revokeOtherSessions(userId: string, keepPublicId: string) {
  const rows = await query(
    `update sessions set revoked_at = now()
      where user_id = $1 and public_id <> $2 and revoked_at is null returning public_id`,
    [userId, keepPublicId],
  );
  await audit('auth.sessions_revoked', userId, userId, { count: rows.length });
  return rows.length;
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

/* ---------- parol ---------- */

export function checkNewPassword(password: string) {
  check(
    password.length >= PASSWORD_MIN && password.length <= PASSWORD_MAX,
    400,
    `Parol ${PASSWORD_MIN}–${PASSWORD_MAX} belgidan iborat bo‘lsin.`,
  );
}

/** O'z parolini almashtirish: joriy parol shart; boshqa qurilmalardagi seanslar bekor qilinadi. */
export async function changePassword(
  a: { id: string; sessionId: string },
  current: string,
  next: string,
) {
  requireNotLimited(['password', a.id]);
  checkNewPassword(next);
  const [user] = await query<{ password_hash: string | null }>(
    'select password_hash from users where id = $1',
    [a.id],
  );
  if (!(await verifyPassword(user?.password_hash, current))) {
    hit('password', a.id);
    throw new ApiError(400, 'Joriy parol noto‘g‘ri.');
  }
  const hash = await hashPassword(next);
  await transaction(async (c) => {
    await c.query(
      'update users set password_hash = $2, password_changed_at = now(), updated_at = now() where id = $1',
      [a.id, hash],
    );
    await c.query(
      'update sessions set revoked_at = now() where user_id = $1 and public_id <> $2 and revoked_at is null',
      [a.id, a.sessionId],
    );
  });
  await audit('auth.password_changed', a.id);
}

const cookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict' as const,
  path: '/',
};
export function setSessionCookie(res: NextResponse, token: string, expires: Date) {
  // «kutilmoqda» seans cookie'si ham to'liq muddatga qo'yiladi: tasdiqlangach muddat bazada uzayadi
  res.cookies.set(SESSION_COOKIE, token, {
    ...cookieBase,
    expires: new Date(Math.max(expires.getTime(), Date.now() + LIFETIME_MS)),
  });
}
export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', { ...cookieBase, maxAge: 0 });
}
