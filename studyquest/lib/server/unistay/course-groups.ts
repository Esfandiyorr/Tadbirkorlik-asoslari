import 'server-only';
import type { Actor } from '../../types';
import type { CourseEntry } from '../../course-access';
import { ApiError, check } from '../auth';
import { permit, staffGroups } from './access';
import { audit } from './audit';
import { query, transaction } from './db';

/* 🎓 Mustaqil (UZCLOUD) rejim: «Tadbirkorlik asoslari» kursini o'qimoqchi bo'lgan foydalanuvchi kurs ichida
   guruhini tanlaydi yoki «Guruhim yo'q» deydi — darslar shu zahoti ochiladi (course-access.ts, courseEntry).
   Guruh so'rovi o'sha guruh o'qituvchisi (yoki administrator) tasdiqlagach users.group_id ga yoziladi: shundan
   keyingina foydalanuvchi guruh ro'yxati, guruh reytingi va o'qituvchi jurnalida ko'rinadi. Rad etilsa — kursda
   guruhsiz davom etadi. Tanlanadigan guruhlar ro'yxatini administrator yuritadi (groups.data.selectable).
   Yozuvlar: course_members (db/migrations/0007_course_groups.sql). */

const GROUP_NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._/()-]{0,39}$/u;
const clean = (s: string) => s.normalize('NFC').replace(/\s+/g, ' ').trim();
const notAllowed = 'Bu amal uchun ruxsat yo‘q.';

/* ---------- kursda tanlanadigan guruhlar (administrator) ---------- */

/** Kursda tanlanadigan guruhlar (faqat nomi). */
export async function courseGroups() {
  return (
    await query<{ id: string }>(
      `select id from groups where coalesce((data->>'selectable')::boolean, false) order by id`,
    )
  ).map((g) => g.id);
}

/** Hamma guruhlar nomi (kursni guruhga bepul ochish uchun). */
export const allGroups = async () =>
  (await query<{ id: string }>('select id from groups order by id')).map((g) => g.id);

const adminOnly = (a: Actor) => check(permit(a, 'groups', 'update') === 'all', 403, notAllowed);

/** Hamma guruhlar va kursda tanlanadimi (faqat administrator). */
export async function courseGroupList(a: Actor) {
  adminOnly(a);
  return query<{ id: string; selectable: boolean }>(
    `select id, coalesce((data->>'selectable')::boolean, false) as selectable from groups order by id`,
  );
}

/** Guruhni kursdagi ro'yxatga qo'shish (yo'q bo'lsa yaratiladi) yoki olib tashlash. */
export async function setCourseGroup(a: Actor, group: string, on: boolean) {
  adminOnly(a);
  const id = clean(group);
  check(GROUP_NAME.test(id), 400, 'Guruh nomi: 1–40 belgi (harf, raqam, bo‘shliq, . _ / ( ) -).');
  await query(
    `insert into groups (id, title, data)
     values ($1, $1, jsonb_build_object('id', $1::text, 'title', $1::text, 'selectable', $2::boolean))
     on conflict (id) do update
       set data = groups.data || jsonb_build_object('selectable', $2::boolean), updated_at = now()`,
    [id, on],
  );
  await audit('group.selectable', a.id, id, { on });
  return { id, selectable: on };
}

/* ---------- foydalanuvchi: kursga yozilish ---------- */

/** Asosiy kurs holati: yozilganmi (guruh tanlagan yoki «Guruhim yo'q») va tasdiq kutayotgan guruh. */
export async function joinedEntry(userId: string): Promise<CourseEntry | null> {
  const [m] = await query<{ group_request: string | null }>(
    'select group_request from course_members where user_id = $1',
    [userId],
  );
  if (!m) return null;
  return { ok: true, via: 'grant', ...(m.group_request ? { group: m.group_request } : {}) };
}
/** Kursga yozilganlar (e'lon auditoriyasi uchun). */
export async function joinedIds() {
  return new Set(
    (await query<{ user_id: string }>('select user_id from course_members')).map((r) => r.user_id),
  );
}

/** Kurs ichida tanlov: guruh (o'qituvchi tasdig'iga yuboriladi) yoki '' — «Guruhim yo'q» / so'rovni bekor qilish. */
export async function chooseGroup(a: Actor, raw: string) {
  check(a.role === 'student', 403, notAllowed);
  const group = clean(raw);
  if (group) check((await courseGroups()).includes(group), 400, 'Guruh ro‘yxatda topilmadi.');
  const [u] = await query<{ group_id: string | null }>('select group_id from users where id = $1', [
    a.id,
  ]);
  check(u, 404, 'Topilmadi.');
  check(!u.group_id, 409, 'Siz allaqachon guruhga qo‘shilgansiz.');
  await query(
    `insert into course_members (user_id, group_request, requested_at)
     values ($1, $2::text, case when $2::text is null then null else now() end)
     on conflict (user_id) do update
       set group_request = excluded.group_request,
           requested_at = case
             when excluded.group_request is null then null
             when course_members.group_request is not distinct from excluded.group_request
               then course_members.requested_at
             else now() end`,
    [a.id, group || null],
  );
  await audit(group ? 'course.group_requested' : 'course.joined', a.id, a.id);
  return (await joinedEntry(a.id))!;
}

/* ---------- o'qituvchi va administrator: guruhga qo'shilish so'rovlari ---------- */

/** Qaysi guruhlar so'rovlarini ko'ra oladi: administrator — hammasi (null), o'qituvchi — o'z guruhlari. */
async function reviewScope(a: Actor) {
  const scope = permit(a, 'students', 'create');
  check(scope === 'all' || scope === 'group', 403, notAllowed);
  return scope === 'all' ? null : await staffGroups(a.id);
}

export async function groupRequests(a: Actor) {
  const groups = await reviewScope(a);
  const rows = await query<{
    id: string;
    display_name: string;
    login: string | null;
    group_request: string;
    requested_at: Date;
  }>(
    `select u.id, u.display_name, u.login, m.group_request, m.requested_at
       from course_members m join users u on u.id = m.user_id
      where m.group_request is not null and u.status = 'active'
        and ($1::text[] is null or m.group_request = any($1::text[]))
      order by m.requested_at, u.id
      limit 500`,
    [groups],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.display_name,
    login: r.login || '',
    group: r.group_request,
    at: r.requested_at.getTime(),
  }));
}

/** So'rovni tasdiqlash (foydalanuvchi guruhga yoziladi) yoki rad etish (kursda guruhsiz qoladi).
 *  `shown` — xodim ekranda ko'rgan guruh: foydalanuvchi shu orada so'rovini almashtirgan bo'lsa, qaror o'tmaydi. */
export async function decideGroupRequest(
  a: Actor,
  userId: string,
  shown: string,
  approve: boolean,
) {
  const groups = await reviewScope(a);
  const group = await transaction(async (c) => {
    const { rows } = await c.query<{ group_request: string; group_id: string | null }>(
      `select m.group_request, u.group_id from course_members m join users u on u.id = m.user_id
        where m.user_id = $1 and m.group_request is not null and u.status = 'active'
        for update of m, u`,
      [userId],
    );
    const r = rows[0];
    // boshqa guruh so'rovi ham «topilmadi»: kim qaysi guruhga yozilgani oshkor bo'lmaydi
    if (!r || (groups && !groups.includes(r.group_request))) throw new ApiError(404, 'Topilmadi.');
    check(r.group_request === shown, 409, 'So‘rov o‘zgargan. Sahifani yangilab, qayta ko‘ring.');
    await c.query(
      'update course_members set group_request = null, requested_at = null where user_id = $1',
      [userId],
    );
    if (!approve) return r.group_request;
    check(!r.group_id, 409, 'Foydalanuvchi allaqachon guruhda.');
    await c.query(
      `update users set group_id = $2, learner_type = 'university',
              data = data || jsonb_build_object('classId', $2::text, 'learnerType', 'university'),
              updated_at = now()
        where id = $1`,
      [userId, r.group_request],
    );
    await c.query(
      `insert into corrections (user_id, field, old_value, new_value, reason, actor_id)
       values ($1, 'group', 'null'::jsonb, $2::jsonb, $3, $4)`,
      [userId, JSON.stringify(r.group_request), 'Guruhga qo‘shilish so‘rovi tasdiqlandi', a.id],
    );
    return r.group_request;
  });
  await audit(approve ? 'course.group_approved' : 'course.group_rejected', a.id, userId, {
    group,
  });
}
