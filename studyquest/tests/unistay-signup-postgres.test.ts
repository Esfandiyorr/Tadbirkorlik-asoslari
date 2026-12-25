import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { ApiError } from '@/lib/server/auth';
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
import { changeGroup, listStudents } from '@/lib/server/unistay/accounts';
import {
  courseGroupList,
  decideGroupRequest,
  groupRequests,
  setCourseGroup,
} from '@/lib/server/unistay/course-groups';
import { COURSE_JOIN_FIRST, courseMembers, requireCourse } from '@/lib/server/course-access';
import { boardFilter, pointsBoard } from '@/lib/server/unistay/lesson-points';
import { Platform } from '@/lib/server/platform';
import { repository } from '@/lib/server/repository';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { POST as registerPost } from '@/app/api/auth/register/route';
import { GET as groupGet, POST as groupPost } from '@/app/api/course-group/route';

/* 🙋 O'zi ro'yxatdan o'tish va kursda guruh tanlash (mustaqil rejim, PostgreSQL):
   - istalgan odam ro'yxatdan o'tadi va darhol kiradi (guruhsiz oddiy foydalanuvchi);
   - kursga yozilmaguncha darslar yopiq; guruh tanlasa yoki «Guruhim yo'q» desa — darhol ochiladi;
   - guruh so'rovini o'sha guruh o'qituvchisi (yoki admin) tasdiqlaydi, boshqa guruh o'qituvchisi — 404;
     tasdiqlanmaguncha guruh ro'yxati va o'qituvchi ro'yxatida ko'rinmaydi;
   - tanlanadigan guruhlarni faqat administrator belgilaydi.
   BAZA TOZALANADI — faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = ['UNISTAY_BACKEND', 'DATABASE_URL', 'PLATFORM_ACCESS_SECRET', 'STUDYQUEST_DEMO'];
const saved: Record<string, string | undefined> = {};
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');
const USER_PASSWORD = 'foydalanuvchi-' + crypto.randomBytes(4).toString('hex');

const req = (token: string, url = 'https://example.test/api/account') =>
  new NextRequest(url, { headers: { cookie: SESSION_COOKIE + '=' + token } });
const json = (url: string, body: unknown, ip: string, token?: string) =>
  new NextRequest('https://example.test' + url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-forwarded-for': ip,
      ...(token ? { cookie: SESSION_COOKIE + '=' + token } : {}),
    },
    body: JSON.stringify(body),
  });
const form = (over: Record<string, string> = {}) => ({
  firstName: 'Ali',
  lastName: 'Valiyev',
  login: 'ali.valiyev',
  password: USER_PASSWORD,
  ...over,
});
/** Ro'yxatdan o'tadi va seans cookie qiymatini qaytaradi. */
async function signUp(over: Record<string, string> = {}, ip = '203.0.113.50') {
  const r = await registerPost(json('/api/auth/register', form(over), ip));
  expect(r.status).toBe(200);
  const cookie = r.headers.get('set-cookie') || '';
  const token = new RegExp(SESSION_COOKIE + '=([^;]+)').exec(cookie)?.[1];
  expect(token).toBeTruthy();
  return token!;
}
const choose = (token: string, group: string) =>
  groupPost(json('/api/course-group', { group }, '203.0.113.60', token));
const state = async (token: string) =>
  (await (await groupGet(req(token, 'https://example.test/api/course-group'))).json()) as {
    groups: string[];
    group: string;
    entry: { ok: boolean; join?: boolean; group?: string };
  };

async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
async function staff(loginName: string, role: string) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  await query(
    `insert into users (id, login, display_name, role, learner_type, password_hash, data)
     values ($1, $2, $3, $4, 'independent', $5, $6)`,
    [id, loginName, loginName, role, await hashPassword(PASSWORD), JSON.stringify({ id, role })],
  );
  const s = await login(loginName, PASSWORD, '198.51.100.7');
  const actor = await sessionActor(req(s.token));
  const setup = await beginSetup(actor.id, loginName);
  await enableMfa(actor.id, totp(base32Decode(setup.secret)));
  await markSessionMfa(actor.sessionId);
  return { id, actor: await sessionActor(req(s.token)) };
}
async function failure(p: Promise<unknown>) {
  const e = await p.then(
    () => null,
    (x) => x,
  );
  expect(e).toBeInstanceOf(ApiError);
  return e as ApiError;
}
const idOf = async (loginName: string) =>
  (await query<{ id: string }>('select id from users where login = $1', [loginName]))[0]?.id;

describe.skipIf(!APP_URL || !OWNER_URL)('ro‘yxatdan o‘tish va kursda guruh (PostgreSQL)', () => {
  let admin: Awaited<ReturnType<typeof staff>>,
    teacher: Awaited<ReturnType<typeof staff>>,
    other: Awaited<ReturnType<typeof staff>>,
    ali = '',
    aliId = '';

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
    resetLoginLimits();
    admin = await staff('sinov.admin', 'admin');
    teacher = await staff('sinov.ustoz', 'teacher');
    other = await staff('sinov.boshqa', 'teacher');
    await query(
      `insert into group_staff (group_id, user_id) values ('AP-223', $1), ('BX-101', $2)`,
      [teacher.id, other.id],
    );
  });
  afterAll(async () => {
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('kursdagi guruhlar ro‘yxatini faqat administrator belgilaydi', async () => {
    expect((await failure(setCourseGroup(teacher.actor, 'AP-223', true))).status).toBe(403);
    expect((await failure(courseGroupList(teacher.actor))).status).toBe(403);
    expect((await failure(setCourseGroup(admin.actor, '<b>x</b>', true))).status).toBe(400);
    await setCourseGroup(admin.actor, 'AP-223', true);
    await setCourseGroup(admin.actor, '  BX-101 ', true);
    await setCourseGroup(admin.actor, 'ESKI-1', true);
    await setCourseGroup(admin.actor, 'ESKI-1', false);
    expect(await courseGroupList(admin.actor)).toEqual([
      { id: 'AP-223', selectable: true },
      { id: 'BX-101', selectable: true },
      { id: 'ESKI-1', selectable: false },
    ]);
  });

  it('istalgan odam ro‘yxatdan o‘tadi va darhol kiradi (guruhsiz oddiy foydalanuvchi)', async () => {
    ali = await signUp();
    const me = await sessionActor(req(ali));
    aliId = me.id;
    expect(me).toMatchObject({ role: 'student', classId: '', learnerType: 'independent' });
    const [row] = await query<{ status: string; password_hash: string; data: unknown }>(
      'select status, password_hash, data from users where id = $1',
      [aliId],
    );
    expect(row.status).toBe('active');
    expect(row.password_hash).toMatch(/^\$argon2id\$/);
    expect(JSON.stringify(row.data)).not.toContain(USER_PASSWORD);
    // o'z paroli bilan qayta kira oladi
    expect((await login('ali.valiyev', USER_PASSWORD, '198.51.100.8')).token).toBeTruthy();
  });

  it('noto‘g‘ri ma’lumot va band login rad etiladi', async () => {
    const bad = async (over: Record<string, string>, status = 400) => {
      const r = await registerPost(json('/api/auth/register', form(over), '203.0.113.51'));
      expect(r.status).toBe(status);
      expect(r.headers.get('set-cookie')).toBeNull();
      return (await r.json()) as { error: string };
    };
    await bad({ login: 'boshqa.1', firstName: 'A1' });
    await bad({ login: 'boshqa.2', lastName: '' });
    await bad({ login: 'Bo shqa' });
    await bad({ login: 'boshqa.3', password: 'qisqa' });
    expect((await bad({}, 409)).error).toBe('Bu login band. Boshqasini tanlang.');
    await bad({ login: 'ALI.Valiyev' }, 409);
    for (const l of ['boshqa.1', 'boshqa.2', 'boshqa.3']) expect(await idOf(l)).toBeUndefined();
  });

  it('kursga yozilmaguncha darslar yopiq; guruh tanlasa — darhol ochiladi', async () => {
    const before = await state(ali);
    expect(before).toEqual({
      groups: ['AP-223', 'BX-101'],
      group: '',
      entry: { ok: false, pending: null, join: true },
    });
    const me = await sessionActor(req(ali));
    expect((await failure(requireCourse(me))).message).toBe(COURSE_JOIN_FIRST);
    // ro'yxatda yo'q yoki yopilgan guruh — 400
    expect((await choose(ali, 'ESKI-1')).status).toBe(400);
    expect((await choose(ali, 'YOQ-999')).status).toBe(400);
    const r = await choose(ali, 'AP-223');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true, via: 'grant', group: 'AP-223' });
    expect(await requireCourse(me)).toBeTruthy();
    expect((await courseMembers('tad-asoslari'))({ id: aliId })).toBe(true);
    // lekin hali guruhda emas: guruh ro'yxati va o'qituvchi ro'yxatida yo'q
    expect((await sessionActor(req(ali))).classId).toBe('');
    expect(
      (await listStudents(teacher.actor)).students.find((s) => s.id === aliId),
    ).toBeUndefined();
  });

  it('so‘rovni faqat o‘sha guruh o‘qituvchisi yoki admin ko‘radi va tasdiqlaydi', async () => {
    const mine = await groupRequests(teacher.actor);
    expect(mine).toEqual([
      expect.objectContaining({
        id: aliId,
        name: 'Ali Valiyev',
        login: 'ali.valiyev',
        group: 'AP-223',
      }),
    ]);
    expect(await groupRequests(other.actor)).toEqual([]);
    expect((await groupRequests(admin.actor)).map((r) => r.id)).toEqual([aliId]);
    const e = await failure(decideGroupRequest(other.actor, aliId, 'AP-223', true));
    expect(e.status).toBe(404);
    expect(e.message).not.toMatch(/Ali|valiyev|AP-223/);
    await decideGroupRequest(teacher.actor, aliId, 'AP-223', true);
    const me = await sessionActor(req(ali));
    expect(me).toMatchObject({ classId: 'AP-223', learnerType: 'university' });
    expect((await listStudents(teacher.actor)).students.find((s) => s.id === aliId)).toMatchObject({
      group: 'AP-223',
    });
    const [c] = await query<{
      field: string;
      new_value: unknown;
      reason: string;
      actor_id: string;
    }>('select field, new_value, reason, actor_id from corrections where user_id = $1', [aliId]);
    expect(c).toEqual({
      field: 'group',
      new_value: 'AP-223',
      reason: 'Guruhga qo‘shilish so‘rovi tasdiqlandi',
      actor_id: teacher.id,
    });
    expect(await groupRequests(teacher.actor)).toEqual([]);
    expect((await failure(decideGroupRequest(teacher.actor, aliId, 'AP-223', true))).status).toBe(
      404,
    );
    // guruhga qo'shilgan foydalanuvchi boshqa guruh tanlay olmaydi (o'zgartirishni xodim qiladi)
    expect((await choose(ali, 'BX-101')).status).toBe(409);
    expect((await state(ali)).entry).toEqual({ ok: true, via: 'student' });
  });

  it('«Guruhim yo‘q»: kurs ochiq, guruh so‘rovi yo‘q; rad etilgan so‘rovdan keyin ham kurs ochiq', async () => {
    const zarina = await signUp({ firstName: 'Zarina', lastName: 'Karimova', login: 'zarina' });
    const zid = (await sessionActor(req(zarina))).id;
    expect((await choose(zarina, '')).status).toBe(200);
    expect((await state(zarina)).entry).toEqual({ ok: true, via: 'grant' });
    expect((await groupRequests(admin.actor)).map((r) => r.id)).not.toContain(zid);
    // keyin guruh tanlaydi — so'rov; o'qituvchi rad etadi — kursda guruhsiz qoladi
    await choose(zarina, 'BX-101');
    expect((await state(zarina)).entry).toEqual({ ok: true, via: 'grant', group: 'BX-101' });
    await decideGroupRequest(other.actor, zid, 'BX-101', false);
    expect((await state(zarina)).entry).toEqual({ ok: true, via: 'grant' });
    expect((await sessionActor(req(zarina))).classId).toBe('');
    // guruhsiz foydalanuvchi guruh a'zolarining ismi va balini ko'rmaydi, guruhdagi — faqat o'z guruhini
    const seen = async (token: string) => {
      const [board, mine] = [
        await pointsBoard(),
        await boardFilter(await sessionActor(req(token))),
      ];
      return board.filter(mine).map((u) => u.id);
    };
    expect(await seen(zarina)).toEqual([]);
    expect(await seen(ali)).toEqual([aliId]);
    // hamma hisobni yuklaydigan eski umumiy reyting mustaqil rejimda hech kimga berilmaydi
    const service = new Platform(await repository());
    expect(await service.leaderboard(await sessionActor(req(ali)), 'all', '')).toEqual([]);
    // o'qituvchi ko'rib turganida so'rov almashtirilsa — eski ko'rinish bo'yicha qaror o'tmaydi
    await choose(zarina, 'AP-223');
    const stale = await failure(decideGroupRequest(admin.actor, zid, 'BX-101', true));
    expect(stale.status).toBe(409);
    expect((await sessionActor(req(zarina))).classId).toBe('');
    // o'zi bekor qilishi ham mumkin
    await choose(zarina, 'AP-223');
    await choose(zarina, '');
    expect(await groupRequests(teacher.actor)).toEqual([]);
  });

  it('xodim guruhni o‘zi belgilasa so‘rov bekor bo‘ladi', async () => {
    const t = await signUp({ firstName: 'Bobur', lastName: 'Toshev', login: 'bobur' });
    const bid = (await sessionActor(req(t))).id;
    await choose(t, 'BX-101');
    await changeGroup(admin.actor, bid, 'AP-223', 'Administrator guruhga qo‘shdi');
    expect(await groupRequests(admin.actor)).toEqual([]);
    expect((await sessionActor(req(t))).classId).toBe('AP-223');
    // guruhdan chiqarilsa — kursda guruhsiz davom etadi
    await changeGroup(admin.actor, bid, '', 'Guruhdan chiqarildi');
    expect((await state(t)).entry).toEqual({ ok: true, via: 'grant' });
  });

  it('bir manzildan soatiga 100 tadan ortiq ro‘yxatdan o‘tish urinishi — 429', async () => {
    resetLoginLimits();
    const ip = '203.0.113.77';
    for (let i = 0; i < 100; i++)
      expect((await registerPost(json('/api/auth/register', form(), ip))).status).toBe(409);
    const r = await registerPost(json('/api/auth/register', form({ login: 'yangi.login' }), ip));
    expect(r.status).toBe(429);
    expect(await idOf('yangi.login')).toBeUndefined();
    await signUp({ login: 'yangi.login' }, '203.0.113.78');
  });
});
