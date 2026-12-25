import 'server-only';
import type { Actor } from '../../types';
import type { CourseEntry, Joins } from '../../course-access';
import type { PoolClient } from 'pg';
import { course as mainCourse } from '../../seed';
import { ApiError, check } from '../auth';
import { permit, staffGroups } from './access';
import { audit } from './audit';
import { query, transaction } from './db';

/* 🎓 Mustaqil (UZCLOUD) rejim: kurs ichida foydalanuvchi guruhini tanlaydi yoki «Guruhim yo'q» deydi — bepul
   kursda darslar shu zahoti ochiladi (course-access.ts). Uch narsa alohida turadi:
     - kursga yozilish  — course_members, har (foydalanuvchi, kurs) juftligi uchun bitta qator;
     - guruh            — users.group_id: butun sayt uchun bitta, faqat xodim tasdig'i bilan o'zgaradi;
     - pullik kirish    — ruxsat yoki xarid (course-access.ts); guruh so'rovi uni ochmaydi.
   with_group = true — odam shu kursda guruhi bilan o'qiydi: guruh tasdiqlangan bo'lsa jurnal, guruh ro'yxati va
   reytingda ko'rinadi. Guruh so'rovi (group_requests) odamda ko'pi bilan bitta: tasdiqlangan guruhi borga so'rov
   yuborilmaydi, boshqa kursda esa kutayotgan so'rovning o'zi ishlatiladi. Bir kursdagi tanlov boshqa kurs
   yozuvini va tasdiqlangan guruhni o'zgartirmaydi.
   Guruhlar ro'yxatini administrator «Hisoblar»da yuritadi (groups.data.selectable). db/migrations/0007, 0011. */

const MAIN = mainCourse.id;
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

export type { Joins } from '../../course-access';

/** Qaysi kurslarga yozilgan (kurs → guruhi bilanmi) va tasdiq kutayotgan guruh so'rovi. */
export async function joinsOf(userId: string): Promise<Joins> {
  const [rows, [r]] = await Promise.all([
    query<{ course_id: string; with_group: boolean | null }>(
      'select course_id, with_group from course_members where user_id = $1',
      [userId],
    ),
    query<{ group_id: string; course_id: string }>(
      'select group_id, course_id from group_requests where user_id = $1',
      [userId],
    ),
  ]);
  return {
    courses: Object.fromEntries(rows.map((x) => [x.course_id, x.with_group])),
    ...(r ? { request: { group: r.group_id, course: r.course_id } } : {}),
  };
}
/** Kursdagi holat: yozilganmi va shu kursda tasdiq kutayotgan guruh. Yozilmagan bo'lsa — null. */
export function joinedIn(joins: Joins, course = MAIN): CourseEntry | null {
  const own = joins.courses[course];
  if (own === undefined) return null;
  return {
    ok: true,
    via: 'grant',
    ...(own && joins.request ? { group: joins.request.group } : {}),
  };
}
/** Kursga yozilganlar (e'lon auditoriyasi uchun). */
export async function joinedIds(course = MAIN) {
  return new Set(
    (
      await query<{ user_id: string }>('select user_id from course_members where course_id = $1', [
        course,
      ])
    ).map((r) => r.user_id),
  );
}
/** Shu kursda guruhi bilan o'qiydiganlar: jurnal va reytingda faqat ular ko'rinadi (guruhi tasdiqlangan bo'lsa). */
export async function groupedIn(course = MAIN) {
  return new Set(
    (
      await query<{ user_id: string }>(
        `select m.user_id from course_members m join users u on u.id = m.user_id
          where m.course_id = $1 and m.with_group and u.group_id is not null`,
        [course],
      )
    ).map((r) => r.user_id),
  );
}
/** Kursga kirish ochildi (xarid, bepul ruxsat): yozuv qo'shiladi, guruh tanlovi — odamning o'zida. */
export const enrol = (c: Pick<PoolClient, 'query'>, userId: string, course: string) =>
  c.query(
    `insert into course_members (user_id, course_id)
     select id, $2 from users where id = $1 on conflict (user_id, course_id) do nothing`,
    [userId, course],
  );
/** Xodim guruhni belgiladi yoki olib tashladi (hisob yaratish, «Hisoblar → Guruhi»). Kutayotgan so'rov o'z
 *  kuchini yo'qotadi; hech bir kursga yozilmagan odam asosiy kursga yoziladi. Ball va kurs yozuvlari qoladi.
 *  Guruhi almashsa (moved) — kurslardagi «guruhim bilan / guruhsiz» tanlovi o'zgarmaydi. */
export async function groupAssigned(
  c: Pick<PoolClient, 'query'>,
  userId: string,
  group: string | null,
  moved = false,
) {
  await c.query('delete from group_requests where user_id = $1', [userId]);
  if (!group || !moved)
    await c.query('update course_members set with_group = $2 where user_id = $1', [
      userId,
      !!group,
    ]);
  await c.query(
    `insert into course_members (user_id, course_id, with_group)
     select $1, $2, $3 where not exists (select 1 from course_members where user_id = $1)`,
    [userId, MAIN, !!group],
  );
}

const setChoice = (c: PoolClient, userId: string, course: string, withGroup: boolean) =>
  c.query(
    `insert into course_members (user_id, course_id, with_group) values ($1, $2, $3)
     on conflict (user_id, course_id) do update set with_group = excluded.with_group`,
    [userId, course, withGroup],
  );

/** Kurs ichida tanlov: guruh yoki '' — «Guruhim yo'q» / so'rovni bekor qilish. Tasdiqlangan guruhi bor odam shu
 *  guruhini tanlaydi (so'rovsiz); yangi guruh o'qituvchi tasdig'iga yuboriladi. Kursning o'zi mavjudligini va
 *  ochiqligini chaqiruvchi tekshiradi (course-access.ts, joinCourse). */
export async function chooseGroup(a: Actor, raw: string, course = MAIN) {
  const group = clean(raw);
  // xodim ham bepul kursni o'zi uchun o'qiy oladi — faqat guruhsiz (guruhlar unga biriktiriladi)
  check(a.role === 'student' || !group, 403, notAllowed);
  const what = await transaction(async (c) => {
    const {
      rows: [u],
    } = await c.query<{ group_id: string | null }>(
      'select group_id from users where id = $1 for update',
      [a.id],
    );
    check(u, 404, 'Topilmadi.');
    const { rows: mine } = await c.query<{ course_id: string; with_group: boolean | null }>(
      'select course_id, with_group from course_members where user_id = $1',
      [a.id],
    );
    const {
      rows: [pending],
    } = await c.query<{ group_id: string; course_id: string }>(
      'select group_id, course_id from group_requests where user_id = $1',
      [a.id],
    );
    const own = mine.find((m) => m.course_id === course);
    if (u.group_id) {
      // tasdiqlangan guruh: takroriy so'rov yo'q, almashtirish — faqat «Hisoblar → Guruhi» orqali
      check(
        (!group || group === u.group_id) && !own?.with_group,
        409,
        'Siz allaqachon guruhga qo‘shilgansiz.',
      );
      await setChoice(c, a.id, course, !!group);
      return 'course.joined';
    }
    if (group && group === pending?.group_id) {
      await setChoice(c, a.id, course, true);
      return 'course.joined';
    }
    // shu guruh so'rovini boshqa kursdagi yozuv ham kutyapti
    const waiting = mine.filter((m) => m.with_group && m.course_id !== course)[0];
    if (!group) {
      await setChoice(c, a.id, course, false);
      if (pending?.course_id === course)
        await (waiting
          ? c.query('update group_requests set course_id = $2 where user_id = $1', [
              a.id,
              waiting.course_id,
            ])
          : c.query('delete from group_requests where user_id = $1', [a.id]));
      return 'course.joined';
    }
    const { rowCount } = await c.query(
      `select 1 from groups where id = $1 and coalesce((data->>'selectable')::boolean, false)`,
      [group],
    );
    check(rowCount, 400, 'Guruh ro‘yxatda topilmadi.');
    check(
      !pending || (pending.course_id === course && !waiting),
      409,
      `«${pending?.group_id}» guruhiga so‘rovingiz ko‘rib chiqilmoqda. Boshqa guruh tanlash uchun avval o‘sha so‘rovni bekor qiling.`,
    );
    await setChoice(c, a.id, course, true);
    await c.query(
      `insert into group_requests (user_id, group_id, course_id) values ($1, $2, $3)
       on conflict (user_id) do update
         set group_id = excluded.group_id, course_id = excluded.course_id, requested_at = now()`,
      [a.id, group, course],
    );
    return 'course.group_requested';
  });
  await audit(what, a.id, a.id, { course });
  return joinedIn(await joinsOf(a.id), course)!;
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
    group_id: string;
    course_id: string;
    requested_at: Date;
  }>(
    `select u.id, u.display_name, u.login, r.group_id, r.course_id, r.requested_at
       from group_requests r join users u on u.id = r.user_id
      where u.status = 'active' and ($1::text[] is null or r.group_id = any($1::text[]))
      order by r.requested_at, u.id
      limit 500`,
    [groups],
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.display_name,
    login: r.login || '',
    group: r.group_id,
    course: r.course_id,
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
    const { rows } = await c.query<{ wanted: string; group_id: string | null }>(
      `select r.group_id as wanted, u.group_id from group_requests r join users u on u.id = r.user_id
        where r.user_id = $1 and u.status = 'active'
        for update of r, u`,
      [userId],
    );
    const r = rows[0];
    // boshqa guruh so'rovi ham «topilmadi»: kim qaysi guruhga yozilgani oshkor bo'lmaydi
    if (!r || (groups && !groups.includes(r.wanted))) throw new ApiError(404, 'Topilmadi.');
    check(r.wanted === shown, 409, 'So‘rov o‘zgargan. Sahifani yangilab, qayta ko‘ring.');
    await c.query('delete from group_requests where user_id = $1', [userId]);
    if (!approve) {
      // rad etildi: hamma kursda o'z natijasi bilan guruhsiz davom etadi
      if (!r.group_id)
        await c.query('update course_members set with_group = false where user_id = $1', [userId]);
      return r.wanted;
    }
    check(!r.group_id, 409, 'Foydalanuvchi allaqachon guruhda.');
    await c.query(
      `update users set group_id = $2, learner_type = 'university',
              data = data || jsonb_build_object('classId', $2::text, 'learnerType', 'university'),
              updated_at = now()
        where id = $1`,
      [userId, r.wanted],
    );
    await c.query(
      `insert into corrections (user_id, field, old_value, new_value, reason, actor_id)
       values ($1, 'group', 'null'::jsonb, $2::jsonb, $3, $4)`,
      [userId, JSON.stringify(r.wanted), 'Guruhga qo‘shilish so‘rovi tasdiqlandi', a.id],
    );
    return r.wanted;
  });
  await audit(approve ? 'course.group_approved' : 'course.group_rejected', a.id, userId, {
    group,
  });
}
