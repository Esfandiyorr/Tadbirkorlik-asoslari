import 'server-only';
import type { PoolClient } from 'pg';
import type { Actor, User } from '../../types';
import {
  LESSON_ID,
  mergeTopic,
  pointsDay,
  topicScore,
  type TopicData,
  type TopicMeta,
} from '../../unistay/lesson-score';
import { catalog, course as mainCourse } from '../../seed';
import { academicRecord, weekStart } from '../academic';
import { ApiError, check } from '../auth';
import { permit, reachableLearners, requireUser, staffGroups } from './access';
import { audit } from './audit';
import { groupedIn, joinsOf } from './course-groups';
import { query, transaction } from './db';
import { pgSiteGet, pgSiteUpdate } from './site-store';

/* 🏅 Mustaqil (UZCLOUD) rejim: taqdimotli darslar bali PostgreSQL'da.
   Dars dvigateli (public/legacy/rt-engine.js) o'zgarmagan: u avvalgidek students/<id> yozuviga yozadi, lekin so'rov
   Firebase o'rniga shu yerga keladi (scripts/legacy-points.js → /api/lesson-points). Server:
     - brauzer hisoblagan umumiy ballni olmaydi — slayd, vaqt va javoblardan o'zi hisoblaydi;
     - ball faqat mavzu ball uchun ochiq paytda qo'shiladi («Mavzular holati»), o'qish rejimida — yo'q;
     - vaqt bali haqiqiy o'tgan vaqtdan tez o'smaydi.
   Ball guruhdan qat'i nazar har bir kurs o'quvchisiga yoziladi (guruh tasdig'ini kutayotgan ball yo'qotmaydi);
   reytingda esa faqat guruhga qo'shilganlar ko'rinadi. */

type Topic = TopicMeta & { id: string };
const topics = catalog.topics as Topic[];
const topicOf = (id: string) => {
  const t = LESSON_ID.test(id) ? topics.find((x) => x.id === id) : undefined;
  check(t, 404, 'Mavzu topilmadi.');
  return t!;
};
const MAIN = mainCourse.id;
const MANUAL = Number(catalog.manualPts) || 2;
/** Mavzu yopilgan paytda yo'lda turgan so'rov uchun muhlat. */
const GRACE = 2 * 60_000;
const round1 = (v: number) => Math.round(v * 10) / 10;

/* ---------- «Mavzular holati» (asl bazadagi meta/access o'rnida) ---------- */

export type AccessTree = Record<string, Record<string, unknown>>;
export const topicAccessTree = async () => (await pgSiteGet<AccessTree>('topicAccess')) || {};
export const saveTopicAccess = (topic: string, value: Record<string, unknown>) =>
  pgSiteUpdate({ ['topicAccess/' + topic]: value });

/* ---------- yozuvlar ---------- */

type Row = { user_id: string; lesson_id: string; data: TopicData; points: string; manual: number };

/** Asl bazadagi students/<id> ko'rinishi: academicRecord va dvigatel shu shaklni o'qiydi. */
function recordOf(name: string, group: string, rows: Row[]) {
  const prog: Record<string, TopicData> = {},
    manual: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    if (r.data && Object.keys(r.data).length) prog[r.lesson_id] = r.data;
    if (r.manual) manual[r.lesson_id] = r.manual;
    total += Number(r.points) + r.manual * MANUAL;
  }
  return {
    name,
    surname: '',
    group,
    status: 'ok',
    learnerType: 'university',
    total: round1(total),
    prog,
    manual,
  };
}
const rowsOf = (userId: string) =>
  query<Row>(
    'select user_id, lesson_id, data, points, manual from lesson_points where user_id = $1',
    [userId],
  );

/** Profil, kurs sahifasi va o'qituvchi ko'rinishi uchun maydonlar (hisobning o'z maydonlariga tegmaydi). */
function pointsView(id: string, record: ReturnType<typeof recordOf>) {
  const r = academicRecord(id, record);
  return {
    academicPoints: record.total,
    academicTopics: r.academicTopics,
    manualMarks: r.manualMarks,
    readingHistory: r.readingHistory,
    ...('reopened' in r ? { reopened: r.reopened } : {}),
  };
}
export const ownPoints = async (a: Actor) =>
  pointsView(a.id, recordOf(a.name, a.classId || '', await rowsOf(a.id)));

/** Hamma o'quvchilarning ballari (id → maydonlar) — ro'yxatlar uchun bitta o'qish bilan. */
export async function allPoints() {
  const by = new Map<string, Row[]>();
  for (const r of await query<Row>(
    'select user_id, lesson_id, data, points, manual from lesson_points',
  ))
    by.set(r.user_id, [...(by.get(r.user_id) || []), r]);
  return new Map([...by].map(([id, rows]) => [id, pointsView(id, recordOf('-', '', rows))]));
}

/* ---------- dars oynasi ---------- */

/** Dvigatelga beriladigan boshlang'ich holat. open — dars hozir ochildi: vaqt hisobi shu paytdan boshlanadi. */
export async function lessonState(a: Actor, lesson: string, open: boolean) {
  check(a.role === 'student', 403, 'Bu amal uchun ruxsat yo‘q.');
  topicOf(lesson);
  if (open)
    await query(
      `insert into lesson_points (user_id, lesson_id) values ($1, $2)
       on conflict (user_id, lesson_id) do update set seen_at = now()`,
      [a.id, lesson],
    );
  const [rows, access] = await Promise.all([rowsOf(a.id), topicAccessTree()]);
  return {
    lesson,
    student: { id: a.id, name: a.name, group: a.classId || '' },
    record: recordOf(a.name, a.classId || '', rows),
    access,
  };
}

async function addDay(c: PoolClient, userId: string, delta: number, now: number) {
  if (!delta) return;
  await c.query(
    `insert into lesson_point_days (user_id, day, points) values ($1, $2, $3)
     on conflict (user_id, day) do update set points = lesson_point_days.points + excluded.points`,
    [userId, pointsDay(now), round1(delta)],
  );
}

/** Dvigateldan kelgan mavzu yozuvi. `scoring` — mavzu hozir ball uchun ochiqmi (chaqiruvchi hisoblaydi). */
export async function saveLessonPoints(
  a: Actor,
  lesson: string,
  sent: TopicData,
  scoring: (now: number) => boolean,
  now = Date.now(),
) {
  check(a.role === 'student', 403, 'Bu amal uchun ruxsat yo‘q.');
  const topic = topicOf(lesson);
  // o'qish rejimi yoki yopiq mavzu: hech narsa qo'shilmaydi, saqlangan ball o'zgarmaydi
  if (!scoring(now) && !scoring(now - GRACE)) return { saved: false };
  return transaction(async (c) => {
    const { rows } = await c.query<{ data: TopicData; points: string; elapsed: string }>(
      `select data, points, extract(epoch from (now() - seen_at)) as elapsed
         from lesson_points where user_id = $1 and lesson_id = $2 for update`,
      [a.id, lesson],
    );
    const row = rows[0];
    // dars ochilmasdan yuborilgan yozuv (qo'lda yasalgan so'rov) qabul qilinmaydi
    check(row, 409, 'Avval darsni oching.');
    const data = mergeTopic(topic, row.data, sent, Number(row.elapsed));
    const { points } = topicScore(topic, data);
    await c.query(
      `update lesson_points set data = $3, points = $4, seen_at = now(), updated_at = now()
        where user_id = $1 and lesson_id = $2`,
      [a.id, lesson, JSON.stringify(data), points],
    );
    await addDay(c, a.id, points - Number(row.points), now);
    return { saved: true, points };
  });
}

/* ---------- reyting ---------- */

export type BoardRow = {
  id: string;
  name: string;
  classId: string;
  academicPoints: number;
  today: number;
  week: number;
};
/** To'liq reyting: guruhga qo'shilgan, reytingda ko'rinishni o'chirmagan faol o'quvchilar. */
export async function pointsBoard(now = Date.now()): Promise<BoardRow[]> {
  const rows = await query<{
    id: string;
    name: string;
    group_id: string;
    total: string;
    today: string;
    week: string;
  }>(
    `select u.id, u.display_name as name, u.group_id,
            coalesce(p.total, 0) as total, coalesce(d.today, 0) as today, coalesce(d.week, 0) as week
       from users u
       left join (select user_id, sum(points + manual * $3::int) as total from lesson_points group by user_id) p
         on p.user_id = u.id
       left join (select user_id, sum(points) filter (where day = $1::date) as today, sum(points) as week
                    from lesson_point_days where day >= $2::date group by user_id) d
         on d.user_id = u.id
       join course_members m on m.user_id = u.id and m.course_id = $4 and m.with_group
      where u.status = 'active' and u.role = 'student' and u.group_id is not null
        and coalesce(u.data->>'leaderboardVisible', 'true') <> 'false'`,
    [pointsDay(now), weekStart(now), MANUAL, MAIN],
  );
  return rows
    .map((r) => ({
      id: r.id,
      name: r.name,
      classId: r.group_id,
      academicPoints: round1(Number(r.total)),
      today: Math.max(0, round1(Number(r.today))),
      week: Math.max(0, round1(Number(r.week))),
    }))
    .sort((x, y) => y.academicPoints - x.academicPoints || x.name.localeCompare(y.name));
}
/** Kim kimni ko'radi: administrator — hamma, o'qituvchi — o'z guruhlari, o'quvchi — o'z guruhi (guruhsiz yoki shu
 *  kursda «Guruhim yo'q» degan — hech kim). */
export async function boardFilter(a: Actor) {
  if (a.role === 'student') {
    const group = a.classId && (await joinsOf(a.id)).courses[MAIN] ? a.classId : '';
    return (r: { classId: string }) => !!group && r.classId === group;
  }
  if (permit(a, 'students', 'read') === 'all') return () => true;
  const groups = new Set(await staffGroups(a.id));
  return (r: { classId: string }) => groups.has(r.classId);
}

/* ---------- o'qituvchi ---------- */

/** «Talabalar bilan ishlash» ro'yxati: faqat xodimga ruxsat berilgan o'quvchilar, ballari bilan. */
export async function staffRoster(a: Actor): Promise<User[]> {
  // ruxsat — so'rovlardan oldin: rad etilsa yarim yo'lda qolgan so'rov ham bo'lmaydi
  const scope = permit(a, 'students', 'read');
  const [all, points, journal] = await Promise.all([
    reachableLearners(a),
    allPoints(),
    // o'qituvchi: guruhidagi, lekin shu kursda guruhsiz o'qiyotgan (yoki kursga yozilmagan) odam jurnalda yo'q
    scope === 'all' ? null : groupedIn(MAIN),
  ]);
  const list = journal ? all.filter((u) => journal.has(u.id)) : all;
  await audit('grades.roster', a.id);
  return list.map((u) => {
    const grouped = u.role === 'student' && !!u.group_id;
    return {
      id: u.id,
      name: u.display_name,
      role: 'student',
      classId: u.group_id || '',
      learnerType: grouped ? 'university' : 'independent',
      legacyId: u.id,
      legacyStatus: u.status === 'active' ? 'ok' : 'blocked',
      ...(points.get(u.id) || pointsView(u.id, recordOf('-', '', []))),
    } as unknown as User;
  });
}

/** Amaliy baho (1–5, har biri +2 ball; 0 — olib tashlash) yoki testga ikkinchi urinish. */
export async function gradeLesson(
  a: Actor,
  p: { id: string; topic?: string; mark?: number; reopen?: string },
  now = Date.now(),
) {
  const lesson = p.reopen || p.topic || '';
  topicOf(lesson);
  const u = await requireUser(a, p.id, 'grades', 'update');
  check(u.role === 'student', 404, 'Topilmadi.');
  if (permit(a, 'grades', 'update') !== 'all')
    check((await groupedIn(MAIN)).has(u.id), 404, 'Topilmadi.');
  await transaction(async (c) => {
    await c.query(
      `insert into lesson_points (user_id, lesson_id) values ($1, $2) on conflict do nothing`,
      [u.id, lesson],
    );
    const { rows } = await c.query<{ data: TopicData; manual: number }>(
      'select data, manual from lesson_points where user_id = $1 and lesson_id = $2 for update',
      [u.id, lesson],
    );
    const row = rows[0];
    if (!row) throw new ApiError(404, 'Topilmadi.');
    let old: unknown = row.manual,
      next: unknown = p.mark ?? row.manual,
      reason = 'Amaliy mashg‘ulot bahosi';
    if (p.reopen) {
      // 2 ta yangi hisoblanadigan urinish: dvigatel qa − qx ni sanaydi
      const qx = Number(row.data.qa) || 0;
      old = Number(row.data.qx) || 0;
      next = qx;
      reason = 'Testga ikkinchi urinish berildi';
      await c.query(
        `update lesson_points set data = data || jsonb_build_object('qx', $3::int, 'fx', $4::bigint)
          where user_id = $1 and lesson_id = $2`,
        [u.id, lesson, qx, now + 3 * 86_400_000],
      );
    } else {
      check(p.mark !== undefined, 400, 'Bahoni kiriting.');
      await c.query('update lesson_points set manual = $3 where user_id = $1 and lesson_id = $2', [
        u.id,
        lesson,
        p.mark,
      ]);
      await addDay(c, u.id, (p.mark! - row.manual) * MANUAL, now);
    }
    await c.query(
      `insert into corrections (user_id, field, target, old_value, new_value, reason, actor_id)
       values ($1, 'points', $2, $3::jsonb, $4::jsonb, $5, $6)`,
      [u.id, lesson, JSON.stringify(old), JSON.stringify(next), reason, a.id],
    );
  });
  await audit(p.reopen ? 'grades.test_reopened' : 'grades.practical_mark', a.id, u.id, { lesson });
}
