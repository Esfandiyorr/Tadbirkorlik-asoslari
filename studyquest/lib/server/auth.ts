import 'server-only';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { authAdmin, legacyDb, repository, demo, configured } from './repository';
import { catalog, demoUsers } from '../seed';
import type { Actor, User } from '../types';
import { isOwnerIdentity, ownerName } from './admin-access';
import { sitePolicy } from './site-policy';
import { quotaExceeded } from './quota';
import { standalone } from './unistay/mode';
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** brauzer ajrata oladigan qisqa kod (masalan MFA_REQUIRED); xabarda shaxsiy ma'lumot bo'lmaydi */
    public code?: string,
  ) {
    super(message);
  }
}
export const check = (value: unknown, status: number, message: string) => {
  if (!value) throw new ApiError(status, message);
};
const demoKey = globalThis as unknown as { studyquestDemoKey?: string };
function key() {
  return (demoKey.studyquestDemoKey ??= crypto.randomBytes(32).toString('hex'));
}
export function demoCookie(id: string) {
  const value = Buffer.from(JSON.stringify({ id, exp: Date.now() + 86400000 })).toString(
    'base64url',
  );
  return value + '.' + crypto.createHmac('sha256', key()).update(value).digest('hex');
}
function readDemo(cookie: string) {
  const [value, sig] = cookie.split('.'),
    expected = crypto
      .createHmac('sha256', key())
      .update(value || '')
      .digest('hex');
  check(
    sig &&
      sig.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)),
    401,
    'Kirish talab qilinadi',
  );
  const x = JSON.parse(Buffer.from(value, 'base64url').toString());
  check(x.exp > Date.now() && demoUsers.some((u) => u.id === x.id), 401, 'Seans tugagan');
  return x.id as string;
}
export async function actor(
  req: NextRequest,
  readOnly = false,
  /* own: so'rov faqat shu odamning o'z yozuviga tegadi — xodimdan ham ikkinchi bosqich so'ralmaydi */
  options: { allowPendingLegacy?: boolean; own?: boolean } = {},
): Promise<Actor> {
  if (standalone()) {
    // 🔐 mustaqil rejim: o'z seansimiz (lib/server/unistay/sessions.ts), Firebase tokeni qabul qilinmaydi
    const { sessionActor } = await import('./unistay/sessions');
    const a = await sessionActor(req);
    check(
      !(await sitePolicy()).maintenance || a.role === 'admin',
      403,
      'Platforma vaqtincha faqat administrator uchun ochiq.',
    );
    // xodim ikkinchi bosqichni yoqmaguncha faqat o'z darslari va profili (unistay/access.ts)
    const { mfaReady, mfaRequiredMessage, openWithoutMfa } = await import('./unistay/access');
    if (!options.own && !mfaReady(a) && !openWithoutMfa(req))
      throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
    return a;
  }
  check(
    demo() || configured(),
    503,
    'Unistay xizmatlari hali sozlanmagan. Mavjud darslardan foydalanishingiz mumkin.',
  );
  const repo = await repository();
  if (demo()) {
    const cookie = req.cookies.get('sq-demo')?.value;
    check(cookie, 401, 'Demo hisobni tanlang');
    const u = await repo.get('users', readDemo(cookie!));
    check(u, 401, 'Hisob topilmadi');
    return u as Actor;
  }
  check(
    configured(),
    503,
    'Unistay xizmatlari hali sozlanmagan. Mavjud darslardan foydalanishingiz mumkin.',
  );
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  check(token, 401, 'Hisobingizga kiring');
  let decoded;
  try {
    decoded = await authAdmin().verifyIdToken(token!, true);
  } catch {
    throw new ApiError(401, 'Seans tugagan. Qayta kiring.');
  }
  // 🔐 arena bazasi kaliti (lib/server/rt-token.ts) platforma hisobi emas — API uni qabul qilmaydi
  check(!decoded.sq, 401, 'Hisobingizga kiring');
  check(
    !(await sitePolicy()).maintenance || isOwnerIdentity(decoded),
    403,
    'Platforma vaqtincha faqat administrator uchun ochiq.',
  );
  const legacyId = req.headers.get('x-legacy-student');
  check(!legacyId || /^[A-Za-z0-9_-]{1,100}$/.test(legacyId), 400, 'Hisob noto‘g‘ri');
  let academicPoints: number | undefined;
  let id = decoded.uid,
    name = decoded.name || decoded.email?.split('@')[0] || 'O‘quvchi',
    classId = '',
    learnerType: Actor['learnerType'] = 'independent';
  if (legacyId) {
    const [owner, record] = await Promise.all([
      legacyDb().ref(`owners/${legacyId}/${decoded.uid}`).get(),
      legacyDb().ref(`students/${legacyId}`).get(),
    ]);
    const s = record.val();
    check(
      owner.exists() &&
        s &&
        s.status !== 'blocked' &&
        (s.status === 'ok' ||
          s.learnerType === 'independent' ||
          (options.allowPendingLegacy === true && (!s.status || s.status === 'pending'))),
      403,
      'Hisob tasdig‘i yoki darsga ruxsat talab qilinadi',
    );
    academicPoints = Number.isFinite(s.total) ? s.total : 0;
    id = 'legacy_' + legacyId;
    name = s.name + ' ' + s.surname;
    classId = s.learnerType === 'independent' ? '' : s.group || '';
    learnerType = s.learnerType === 'independent' ? 'independent' : 'university';
  }
  const stored = readOnly ? null : await repo.get('users', id);
  check(!stored?.blocked || isOwnerIdentity(decoded), 403, 'Hisob bloklangan');
  const owner = isOwnerIdentity(decoded);
  const emailTeacher =
    decoded.email_verified &&
    crypto
      .createHash('sha256')
      .update((decoded.email || '').toLowerCase())
      .digest('hex') === catalog.teacherH;
  const role = owner
    ? 'admin'
    : stored?.role ||
      (!readOnly && decoded.role === 'admin'
        ? 'admin'
        : (!readOnly && decoded.role === 'teacher') || emailTeacher
          ? 'teacher'
          : 'student');
  const u: User = {
    id,
    uid: decoded.uid,
    name: owner && decoded.email_verified === true ? ownerName : stored?.name || name,
    email: decoded.email,
    classId: legacyId ? classId : stored?.classId || classId,
    learnerType: legacyId ? learnerType : stored?.learnerType || learnerType,
    role,
    xp: stored?.xp || 0,
    streak: stored?.streak || 0,
    leaderboardVisible: stored?.leaderboardVisible !== false,
    createdAt: stored?.createdAt || Date.now(),
  };
  if (
    !readOnly &&
    (!stored ||
      stored.uid !== decoded.uid ||
      stored.role !== role ||
      stored.classId !== u.classId ||
      stored.learnerType !== u.learnerType ||
      stored.authLinkedUid !== decoded.uid ||
      (owner && stored.name !== u.name))
  )
    await repo.transaction(async (tx) => {
      const current = await tx.get('users', id);
      tx.set('users', id, {
        ...u,
        ...current,
        uid: decoded.uid,
        role,
        name: u.name,
        classId: u.classId,
        learnerType: u.learnerType,
        authLinkedUid: decoded.uid,
      });
      tx.set('authLinks', decoded.uid, { id: decoded.uid, actorId: id });
    });
  return {
    ...u,
    ...(academicPoints !== undefined ? { academicPoints } : {}),
    ...(owner ? { owner: true as const } : {}),
  };
}
/** Boshqaruv so'rovlari uchun: tejamkor seansda (readOnly) bazada berilgan xodim roli ko'rinmaydi — sayt egasidan
    boshqa administrator va o'qituvchi uchun rol to'liq tekshiriladi. Shu bilan ikkinchi administrator ham ishlaydi. */
export async function staffActor(req: NextRequest): Promise<Actor> {
  const a = await actor(req, true);
  if (a.role === 'admin' || demo() || standalone()) return a;
  try {
    return await actor(req);
  } catch (e) {
    // kvota tugagan: berilgan rolni tekshirib bo'lmaydi — ruxsat qo'shilmaydi, tasdiqlangan tejamkor seans qoladi
    if (quotaExceeded(e)) return a;
    throw e;
  }
}
export function staff(a: Actor) {
  check(a.role === 'teacher' || a.role === 'admin', 403, 'O‘qituvchi ruxsati talab qilinadi');
}
export function administrator(a: Actor) {
  check(a.role === 'admin', 403, 'Administrator ruxsati talab qilinadi');
}
export function sameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin) return;
  let source: URL;
  try {
    source = new URL(origin);
  } catch {
    throw new ApiError(403, 'So‘rov manbasi noto‘g‘ri');
  }
  const host = req.headers.get('host') || req.nextUrl.host;
  check(
    source.host === host && source.protocol === req.nextUrl.protocol,
    403,
    'So‘rov manbasi noto‘g‘ri',
  );
}
