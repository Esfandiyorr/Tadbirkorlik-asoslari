import 'server-only';
import type { Actor } from '../../types';
import { ApiError } from '../auth';
import {
  allows,
  isStaffRole,
  type Action,
  type Resource,
  type Scope,
} from '../../unistay/permissions';
import { query } from './db';

/* 🛡 Ruxsatni amalda tekshirish (mustaqil rejim). Jadval — lib/unistay/permissions.ts.
   - Qamrov har so'rovda bazadan hisoblanadi: o'qituvchi guruhdan olinsa yoki talaba boshqa guruhga o'tsa, eski
     ruxsat keyingi so'rovdayoq tugaydi (seans yoki keshda saqlanmaydi).
   - Boshqa foydalanuvchining yozuviga ruxsat bo'lmasa — 404 «Topilmadi», xuddi yozuv yo'qdek: javobda uning ismi,
     bahosi yoki mavjudligi oshkor bo'lmaydi.
   - Xodim (o'qituvchi, mentor, ijrochi, moderator, admin) ikki bosqichli kirishni yoqmaguncha xodim amallari yopiq. */

export const notFoundMessage = 'Topilmadi.';
export const forbiddenMessage = 'Bu amal uchun ruxsat yo‘q.';
export const mfaRequiredMessage =
  'Xodim amallari uchun avval ikki bosqichli kirishni yoqing (Profil → Xavfsizlik).';

export const notFound = () => new ApiError(404, notFoundMessage);

/** Xodim seansida ikkinchi bosqich bajarilganmi (sessions.ts belgilaydi). */
export const mfaReady = (a: Actor) =>
  !isStaffRole(a.role) || (a as Actor & { mfaReady?: boolean }).mfaReady === true;

/** Rolga shu amal umuman ochiqmi. Yopiq bo'lsa — 403 (ma'lumotsiz). Xodim — ikkinchi bosqichsiz 403 MFA_REQUIRED. */
export function permit(a: Actor, resource: Resource, action: Action): Scope {
  const scope = allows(a.role, resource, action);
  if (!scope) throw new ApiError(403, forbiddenMessage);
  if (scope !== 'own' && scope !== 'public' && !mfaReady(a)) {
    throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
  }
  return scope;
}

/** Xodimga biriktirilgan guruhlar. */
export async function staffGroups(userId: string) {
  return (
    await query<{ group_id: string }>(
      'select group_id from group_staff where user_id = $1 order by group_id',
      [userId],
    )
  ).map((r) => r.group_id);
}

/** Guruhga biriktirilgan faol o'qituvchi (bir nechta bo'lsa — birinchi biriktirilgani): savollar unga boradi. */
export async function groupTeacher(group: string) {
  const [t] = await query<{ id: string; name: string }>(
    `select u.id, u.display_name as name from group_staff g join users u on u.id = g.user_id
      where g.group_id = $1 and u.role = 'teacher' and u.status = 'active'
      order by g.created_at, u.id limit 1`,
    [group],
  );
  return t || null;
}

/* 🔐 Ikki bosqichli kirishi yoqilmagan xodimga faqat o'z darslari va profili ochiq: dars va asosiy holat so'rovlari.
   Ro'yxat — RUXSAT berilganlar; yangi bo'lim qo'shilsa, u avtomatik himoyada bo'ladi (lib/server/auth.ts, actor). */
const OPEN_VIEWS = new Set(['', 'legacyLesson', 'newsSeen']);
const OPEN_ACTIONS = new Set([
  'profile',
  'enroll',
  'getLesson',
  'beginLesson',
  'slide',
  'completeLesson',
  'beginQuiz',
  'submitQuiz',
]);
export function openWithoutMfa(req: { method: string; nextUrl: URL }) {
  const { pathname: path, searchParams: q } = req.nextUrl;
  // POST /api/platform amali so'rov ichida — uni yo'l o'zi requireStaffMfa bilan tekshiradi
  if (path === '/api/platform') return req.method === 'POST' || OPEN_VIEWS.has(q.get('view') || '');
  if (req.method !== 'GET') return false;
  // o'z kabineti, dizayni va buyurtmalari: yangi tasdiqlangan o'qituvchi oldingi xaridlarini yo'qotmasin (16.1-7)
  if (path === '/api/cabinet' || path === '/api/skin') return true;
  if (path === '/api/services') return !q.get('admin') && !q.get('work') && q.get('maker') !== 'me';
  return path === '/api/learn' || (path === '/api/announcements' && !q.get('view'));
}
/** /api/platform POST: xodim amali ikki bosqichli kirishsiz bajarilmaydi. */
export function requireStaffMfa(a: Actor, action: unknown) {
  if (!mfaReady(a) && !OPEN_ACTIONS.has(String(action)))
    throw new ApiError(403, mfaRequiredMessage, 'MFA_REQUIRED');
}

const LEARNERS = ['student', 'independent'];

/** Qamrov bo'yicha foydalanuvchiga yetib bo'ladimi (SQL sharti, $1 — actor id, $2 — qamrov). */
const REACH = `(
  $2 = 'all'
  or u.id = $1
  or ($2 = 'group' and u.role = any($3::text[]) and u.group_id is not null
      and exists (select 1 from group_staff g where g.user_id = $1 and g.group_id = u.group_id))
)`;

export type ReachableUser = {
  id: string;
  display_name: string;
  login: string | null;
  role: string;
  group_id: string | null;
  status: string;
};

/** Boshqa foydalanuvchining ma'lumotiga murojaat: ruxsat yo'q yoki yozuv yo'q — bir xil 404. */
export async function requireUser(
  a: Actor,
  userId: string,
  resource: Resource,
  action: Action,
): Promise<ReachableUser> {
  const scope = permit(a, resource, action);
  if (scope === 'public' || (scope === 'own' && userId !== a.id)) throw notFound();
  const [row] = await query<ReachableUser>(
    `select u.id, u.display_name, u.login, u.role, u.group_id, u.status
       from users u
      where u.id = $4 and u.status <> 'deleted' and ${REACH}`,
    [a.id, scope, LEARNERS, userId],
  );
  if (!row) throw notFound();
  return row;
}

/** Qamrovdagi talabalar (o'qituvchi — o'z guruhlari, admin — hammasi). */
export async function reachableLearners(a: Actor, group = '') {
  const scope = permit(a, 'students', 'read');
  return query<ReachableUser>(
    `select u.id, u.display_name, u.login, u.role, u.group_id, u.status
       from users u
      where u.status <> 'deleted' and u.role = any($3::text[]) and u.id <> $1 and ${REACH}
        and ($4 = '' or u.group_id = $4)
      order by u.group_id nulls last, u.display_name
      limit 2000`,
    [a.id, scope, LEARNERS, group],
  );
}

/** Buyurtma: talaba — o'ziniki, ijrochi — o'ziga biriktirilgani, admin — hammasi. */
export function canReachOrder(
  a: Actor,
  order: { userId: string; executorId?: string | null },
  action: Action = 'read',
) {
  const scope = allows(a.role, 'orders', action);
  if (!scope) return false;
  if (scope === 'all') return mfaReady(a);
  if (scope === 'own') return order.userId === a.id;
  if (scope === 'assigned') return !!order.executorId && order.executorId === a.id && mfaReady(a);
  return false;
}
