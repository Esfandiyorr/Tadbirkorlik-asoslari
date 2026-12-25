import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { closePool, query } from '@/lib/server/unistay/db';
import { hashPassword } from '@/lib/server/unistay/password';
import {
  SESSION_COOKIE,
  login,
  markSessionMfa,
  resetLoginLimits,
  sessionActor,
} from '@/lib/server/unistay/sessions';
import { beginSetup, enableMfa } from '@/lib/server/unistay/mfa';
import { base32Decode, totp } from '@/lib/server/unistay/totp';
import {
  chooseGroup,
  decideGroupRequest,
  setCourseGroup,
} from '@/lib/server/unistay/course-groups';
import { anonymize } from '@/lib/server/unistay/accounts';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { GET as pointsGet, POST as pointsPost } from '@/app/api/lesson-points/route';
import { GET as staffGet, POST as staffPost } from '@/app/api/lesson-points/staff/route';
import { GET as platformGet, POST as platformPost } from '@/app/api/platform/route';
import { joinCourseRow } from './joined';

/* 🏅 Taqdimotli darslar bali (mustaqil rejim, PostgreSQL):
   - ball faqat mavzu ball uchun ochiq paytda qo'shiladi, umumiy ballni server hisoblaydi, hech narsa kamaymaydi;
   - guruh tasdig'ini kutayotgan ham, guruhsiz ham ball yig'adi; reytingda faqat o'z guruhi ko'rinadi;
   - o'qituvchi faqat o'z guruhini ko'radi va baholaydi (ikki bosqichli kirish bilan).
   BAZA TOZALANADI — faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_MODULES',
];
const saved: Record<string, string | undefined> = {};
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');
const BASE = 'https://example.test';
type Who = { id: string; token: string };

const seq = (n: number, k: string) =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [k + i, 1]));
const get = async (
  h: (r: NextRequest) => Promise<Response>,
  who: Who,
  url: string,
): Promise<{ status: number; json: any }> => {
  const r = await h(
    new NextRequest(BASE + url, { headers: { cookie: SESSION_COOKIE + '=' + who.token } }),
  );
  return { status: r.status, json: await r.json() };
};
const post = async (
  h: (r: NextRequest) => Promise<Response>,
  who: Who,
  url: string,
  body: unknown,
): Promise<{ status: number; json: any }> => {
  const r = await h(
    new NextRequest(BASE + url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: SESSION_COOKIE + '=' + who.token },
      body: JSON.stringify(body),
    }),
  );
  return { status: r.status, json: await r.json() };
};
const open = (who: Who, lesson: string) =>
  get(pointsGet, who, `/api/lesson-points?lesson=${lesson}&open=1`);
const save = (who: Who, lesson: string, data: unknown) =>
  post(pointsPost, who, '/api/lesson-points', { lesson, data });
const mode = (who: Who, topic: string, m: string) =>
  post(platformPost, who, '/api/platform', { action: 'topicMode', input: { topic, mode: m } });
const board = async (who: Who) =>
  (await get(platformGet, who, '/api/platform?view=academic')).json.leaderboard as {
    id: string;
    academicPoints: number;
    today: number;
    week: number;
  }[];

async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
async function account(name: string, role: string, group: string | null = null, mfa = true) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  await query(
    `insert into users (id, login, display_name, role, group_id, learner_type, password_hash, data)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      'sinov.' + name.toLowerCase(),
      name,
      role,
      group,
      group ? 'university' : 'independent',
      await hashPassword(PASSWORD),
      JSON.stringify({ id, name, role, classId: group || '' }),
    ],
  );
  if (role === 'student' && group) await joinCourseRow(id);
  const s = await login('sinov.' + name.toLowerCase(), PASSWORD, '198.51.100.7');
  const who = { id, token: s.token };
  if (role !== 'student' && mfa) {
    const actor = await sessionActor(
      new NextRequest(BASE, { headers: { cookie: SESSION_COOKIE + '=' + s.token } }),
    );
    const setup = await beginSetup(id, name);
    await enableMfa(id, totp(base32Decode(setup.secret)));
    await markSessionMfa(actor.sessionId);
  }
  return who;
}
const actorOf = (who: Who) =>
  sessionActor(new NextRequest(BASE, { headers: { cookie: SESSION_COOKIE + '=' + who.token } }));

describe.skipIf(!APP_URL || !OWNER_URL)('darslar bali (PostgreSQL)', () => {
  let admin: Who, teacher: Who, other: Who, ali: Who, vali: Who, zarina: Who, begona: Who;

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    delete process.env.UNISTAY_MODULES;
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
    resetLoginLimits();
    admin = await account('Admin', 'admin');
    teacher = await account('Ustoz', 'teacher');
    other = await account('Boshqa', 'teacher');
    ali = await account('Ali', 'student', 'AP-1');
    vali = await account('Vali', 'student', 'AP-1');
    begona = await account('Begona', 'student', 'BX-9');
    zarina = await account('Zarina', 'student');
    await query(`insert into group_staff (group_id, user_id) values ('AP-1', $1), ('BX-9', $2)`, [
      teacher.id,
      other.id,
    ]);
    await setCourseGroup(await actorOf(admin), 'AP-1', true);
  });
  afterAll(async () => {
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('mavzu ball uchun ochilmaguncha hech narsa qo‘shilmaydi; o‘quvchi mavzu holatini o‘zgartira olmaydi', async () => {
    expect((await open(ali, 'm1')).status).toBe(200);
    expect((await save(ali, 'm1', { sl: seq(5, 'slide') })).json).toEqual({ saved: false });
    expect((await mode(ali, 'm1', 'open')).status).toBe(403);
    // yopiq mavzu umuman ochilmaydi
    expect((await open(ali, 'm9')).status).toBe(403);
    expect((await save(ali, 'm9', { sl: seq(5, 'slide') })).status).toBe(403);
    // ikki bosqichli kirishi yoqilmagan xodim ham ocholmaydi
    const yangi = await account('Yangi', 'teacher', null, false);
    expect((await mode(yangi, 'm1', 'open')).json.code).toBe('MFA_REQUIRED');
    expect((await get(staffGet, yangi, '/api/lesson-points/staff')).json.code).toBe('MFA_REQUIRED');
  });

  it('ochiq mavzuda ball server hisobida yig‘iladi va sahifada ko‘rinadi', async () => {
    const r = await mode(teacher, 'm1', 'open');
    expect(r.status).toBe(200);
    expect(r.json.topics.find((t: { id: string }) => t.id === 'm1').state).toBe('open');
    const boot = (await open(ali, 'm1')).json;
    expect(boot.student).toEqual({ id: ali.id, name: 'Ali', group: 'AP-1' });
    expect(boot.access.m1.m).toBe('open');
    // 9/18 slayd = 15 ball; 3 ta to'g'ri javob (15 tadan) = 10 ball. Brauzer yuborgan «total» e'tiborsiz.
    const first = await save(ali, 'm1', {
      sl: seq(9, 'slide'),
      ac: seq(3, 'test'),
      qa: 1,
      total: 100,
      points: 100,
    });
    expect(first.json).toEqual({ saved: true, points: 25 });
    // qayta yuborish ballni oshirmaydi, kamroq yuborish kamaytirmaydi
    expect((await save(ali, 'm1', { sl: seq(2, 'slide'), qa: 1 })).json.points).toBe(25);
    // vaqt: bir soat o'qidim desa ham, haqiqiy o'tgan vaqtdan ko'p yozilmaydi
    await save(ali, 'm1', { tm: { d1: 3600 } });
    const [row] = await query<{ sec: string }>(
      `select data->'tm'->>'d1' as sec from lesson_points where user_id = $1 and lesson_id = 'm1'`,
      [ali.id],
    );
    expect(Number(row.sec)).toBeLessThan(60);
    // yarim soat haqiqatan o'tgan bo'lsa — yoziladi
    await query(
      `update lesson_points set seen_at = now() - interval '30 minutes' where user_id = $1`,
      [ali.id],
    );
    expect((await save(ali, 'm1', { tm: { d1: 1800 } })).json.points).toBe(35);
    const state = (await get(platformGet, ali, '/api/platform')).json;
    expect(state.user.academicPoints).toBe(35);
    expect(state.user.readingHistory.m1).toMatchObject({
      seenSlides: 9,
      correctAnswers: 3,
      score: 35,
      status: 'started',
    });
    expect(state.lessonAccess.m1.state).toBe('score');
    expect(state.lessonAccess.m9.state).toBe('locked');
  });

  it('guruhsiz va tasdiq kutayotgan o‘quvchi ham ball yig‘adi; guruhga qo‘shilgach ball saqlanib qoladi', async () => {
    // kursga yozilmaguncha dars yopiq
    expect((await open(zarina, 'm1')).status).toBe(403);
    await chooseGroup(await actorOf(zarina), 'AP-1');
    await open(zarina, 'm1');
    expect((await save(zarina, 'm1', { sl: seq(18, 'slide') })).json.points).toBe(30);
    // hali guruhda emas: reytingda yo'q va hech kimni ko'rmaydi
    expect(await board(zarina)).toEqual([]);
    expect((await board(ali)).map((r) => r.id)).toEqual([ali.id, vali.id]);
    await decideGroupRequest(await actorOf(teacher), zarina.id, 'AP-1', true);
    expect((await board(ali)).map((r) => [r.id, r.academicPoints, r.today, r.week])).toEqual([
      [ali.id, 35, 35, 35],
      [zarina.id, 30, 30, 30],
      [vali.id, 0, 0, 0],
    ]);
  });

  it('reyting: har kim faqat o‘z doirasini ko‘radi', async () => {
    expect((await board(begona)).map((r) => r.id)).toEqual([begona.id]);
    expect((await board(teacher)).map((r) => r.id)).toEqual([ali.id, zarina.id, vali.id]);
    expect((await board(other)).map((r) => r.id)).toEqual([begona.id]);
    expect((await board(admin)).length).toBe(4);
  });

  it('o‘qituvchi: faqat o‘z guruhi; amaliy baho +2 dan, ikkinchi urinish, tuzatishlar tarixi', async () => {
    const list = (await get(staffGet, teacher, '/api/lesson-points/staff')).json.students;
    expect(list.map((s: { name: string }) => s.name).sort()).toEqual(['Ali', 'Vali', 'Zarina']);
    expect(list.find((s: { id: string }) => s.id === ali.id)).toMatchObject({
      total: 35,
      topics: { m1: { points: 35, slides: 9, correct: 3 } },
    });
    expect((await get(staffGet, ali, '/api/lesson-points/staff')).status).toBe(403);
    const mark = (who: Who, id: string, m: number) =>
      post(staffPost, who, '/api/lesson-points/staff', { id, topic: 'm1', mark: m });
    expect((await mark(other, ali.id, 5)).status).toBe(404);
    expect((await mark(ali, ali.id, 5)).status).toBe(403);
    expect((await mark(teacher, ali.id, 5)).status).toBe(200);
    expect((await board(ali))[0]).toMatchObject({ id: ali.id, academicPoints: 45, today: 45 });
    expect((await mark(teacher, ali.id, 3)).status).toBe(200);
    expect((await board(ali))[0]).toMatchObject({ academicPoints: 41, today: 41 });
    // 2 ta urinishdan keyin o'qituvchi qayta ochadi: dvigatel qa − qx ni sanaydi
    await save(ali, 'm1', { qa: 2 });
    expect(
      (await post(staffPost, teacher, '/api/lesson-points/staff', { id: ali.id, reopen: 'm1' }))
        .status,
    ).toBe(200);
    const boot = (await open(ali, 'm1')).json;
    expect(boot.record.prog.m1).toMatchObject({ qa: 2, qx: 2 });
    expect(boot.record.manual).toEqual({ m1: 3 });
    // brauzer qx ni o'zi yoza olmaydi
    await save(ali, 'm1', { qx: 50, qa: 2 });
    expect((await open(ali, 'm1')).json.record.prog.m1.qx).toBe(2);
    const log = await query<{ target: string; reason: string }>(
      'select target, reason from corrections where user_id = $1 order by id',
      [ali.id],
    );
    expect(log.map((x) => x.reason)).toEqual([
      'Amaliy mashg‘ulot bahosi',
      'Amaliy mashg‘ulot bahosi',
      'Testga ikkinchi urinish berildi',
    ]);
  });

  it('darsni ochmasdan yuborilgan yozuv va begona maydonlar o‘tmaydi', async () => {
    expect((await save(vali, 'm1', { sl: seq(18, 'slide') })).status).toBe(409);
    expect((await save(vali, 'm99', {})).status).toBe(400);
    expect((await save(teacher, 'm1', {})).status).toBe(403);
    await open(vali, 'm1');
    // test boshlanmagan — javoblar hisoblanmaydi
    expect((await save(vali, 'm1', { ac: seq(15, 'test') })).json.points).toBe(0);
  });

  it('mavzu yopilsa yoki o‘qish rejimiga o‘tsa — yangi ball yo‘q, eski ball qoladi', async () => {
    await mode(teacher, 'm1', 'read');
    expect((await save(ali, 'm1', { sl: seq(18, 'slide') })).json).toEqual({ saved: false });
    await mode(teacher, 'm1', 'lock');
    expect((await open(ali, 'm1')).status).toBe(403);
    expect((await board(ali))[0].academicPoints).toBe(41);
  });

  it('o‘chirilgan hisob reytingdan chiqadi, ballari ismsiz qoladi', async () => {
    await anonymize(vali.id);
    expect((await board(teacher)).map((r) => r.id)).toEqual([ali.id, zarina.id]);
  });
});
