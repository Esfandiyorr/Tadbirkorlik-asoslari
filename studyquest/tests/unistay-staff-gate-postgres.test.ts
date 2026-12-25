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
import { MAIN_COURSE_ID } from '@/lib/course-access';
import { extraCourses, extraLessons } from '@/lib/seed';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { GET as platformGet, POST as platformPost } from '@/app/api/platform/route';
import { GET as supportGet, POST as supportPost } from '@/app/api/support/route';
import { GET as askGet, POST as askPost } from '@/app/api/lesson-questions/route';
import { GET as learnGet, POST as learnPost } from '@/app/api/learn/route';
import { GET as servicesGet } from '@/app/api/services/route';
import { GET as announceGet } from '@/app/api/announcements/route';
import { GET as examGet, POST as examPost } from '@/app/api/exam/route';
import { GET as staffListGet } from '@/app/api/admin/staff/route';
import { GET as systemGet } from '@/app/api/admin/system/route';
import { joinCourseRow } from './joined';

/* 🔐 Bo'limlar yoqilganda ham xodim himoyasi (mustaqil rejim, PostgreSQL):
   - ikki bosqichli kirishi yo'q administrator va o'qituvchi foydalanuvchilar ma'lumotini ocholmaydi va xodim amalini
     bajara olmaydi, lekin o'z darslari va bosh sahifasi ochiq qoladi;
   - «Adminga xabar» yozishmalarini o'qituvchi ko'rmaydi; darsdan savol esa guruhga biriktirilgan o'qituvchiga boradi.
   BAZA TOZALANADI — faqat sinov bazasi. */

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
const PAID = extraCourses.find((c) => c.paid)!;
const PAID_LESSON = extraLessons.find((l) => l.courseId === PAID.id && !l.draft)!;
type Handler = (r: NextRequest) => Promise<Response>;

async function call(h: Handler, token: string, url: string, body?: unknown) {
  const r = await h(
    new NextRequest(BASE + url, {
      method: body ? 'POST' : 'GET',
      headers: {
        cookie: SESSION_COOKIE + '=' + token,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }),
  );
  const text = await r.text();
  return { status: r.status, text, json: JSON.parse(text || 'null') };
}
async function account(name: string, role: string, group: string | null, mfa: boolean) {
  const id = 'u_' + crypto.randomBytes(9).toString('base64url');
  const loginName = 'sinov.' + name.toLowerCase();
  await query(
    `insert into users (id, login, display_name, role, group_id, learner_type, password_hash, data)
     values ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      id,
      loginName,
      name,
      role,
      group,
      group ? 'university' : 'independent',
      await hashPassword(PASSWORD),
      JSON.stringify({ id, name, role, classId: group || '', createdAt: 1 }),
    ],
  );
  if (role === 'student' && group) await joinCourseRow(id);
  const s = await login(loginName, PASSWORD, '198.51.100.7');
  if (mfa) {
    const actor = await sessionActor(
      new NextRequest(BASE, { headers: { cookie: SESSION_COOKIE + '=' + s.token } }),
    );
    await enableMfa(id, totp(base32Decode((await beginSetup(id, name)).secret)));
    await markSessionMfa(actor.sessionId);
  }
  return { id, token: s.token };
}

describe.skipIf(!APP_URL || !OWNER_URL)('xodim himoyasi (PostgreSQL)', () => {
  let admin: string, teacher: string, other: string, ali: string;

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES =
      '+support,+lesson-questions,+services,+announcements,+exam,+admin,+staff-duties,+system-status,+library';
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    const c = new pg.Client({ connectionString: OWNER_URL });
    await c.connect();
    try {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    } finally {
      await c.end();
    }
    resetLoginLimits();
    admin = (await account('Admin', 'admin', null, true)).token;
    const t1 = await account('Ustoz', 'teacher', null, true);
    const t2 = await account('Boshqa', 'teacher', null, true);
    [teacher, other] = [t1.token, t2.token];
    ali = (await account('Ali', 'student', 'AP-1', false)).token;
    await query(`insert into group_staff (group_id, user_id) values ('AP-1', $1), ('BX-9', $2)`, [
      t1.id,
      t2.id,
    ]);
  });
  afterAll(async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('ikki bosqichli kirishsiz xodimga foydalanuvchi ma’lumoti va xodim amali yopiq, o‘z sahifasi ochiq', async () => {
    const sent = await call(supportPost, ali, '/api/support', {
      action: 'send',
      input: { text: 'maxfiy-belgi yordam' },
    });
    expect(sent.status).toBe(200);
    for (const role of ['admin', 'teacher']) {
      const { token } = await account('Yangi' + role, role, null, false);
      for (const [h, url] of [
        [supportGet, '/api/support?view=inbox'],
        [askGet, '/api/lesson-questions'],
        [servicesGet, '/api/services?admin=1'],
        [announceGet, '/api/announcements?view=admin'],
        [announceGet, '/api/announcements?view=people&q=ali'],
        [examGet, '/api/exam?admin=1'],
        [staffListGet, '/api/admin/staff'],
        [systemGet, '/api/admin/system'],
        [platformGet, '/api/platform?view=appAdmin'],
        [platformGet, '/api/platform?view=topicAccess'],
      ] as [Handler, string][]) {
        const r = await call(h, token, url);
        expect([role, url, r.status, r.json.code]).toEqual([role, url, 403, 'MFA_REQUIRED']);
        expect(r.text).not.toMatch(/maxfiy-belgi|Ali/);
      }
      for (const [h, url, body] of [
        [learnPost, '/api/learn', { part: 'ask', mode: 'all' }],
        [
          platformPost,
          '/api/platform',
          { action: 'topicMode', input: { topic: 'm1', mode: 'open' } },
        ],
        [platformPost, '/api/platform', { action: 'role', input: {} }],
      ] as [Handler, string, unknown][])
        expect((await call(h, token, url, body)).json.code).toBe('MFA_REQUIRED');
      // o'z sahifasi, darsi va umumiy ko'rinish ishlaydi
      expect((await call(platformGet, token, '/api/platform')).status).toBe(200);
      expect(
        (await call(platformGet, token, '/api/platform?view=legacyLesson&lesson=m1')).status,
      ).toBe(200);
      expect((await call(learnGet, token, '/api/learn')).status).toBe(200);
      expect((await call(announceGet, token, '/api/announcements')).status).toBe(200);
    }
  });

  it('«Adminga xabar» yozishmalari: administrator ko‘radi, o‘qituvchi va boshqa foydalanuvchi — yo‘q', async () => {
    expect((await call(supportGet, admin, '/api/support?view=inbox')).text).toContain(
      'maxfiy-belgi',
    );
    const t = await call(supportGet, teacher, '/api/support?view=inbox');
    expect(t.status).toBe(403);
    expect(t.text).not.toContain('maxfiy-belgi');
    expect((await call(supportGet, ali, '/api/support?view=inbox')).status).toBe(403);
  });

  it('darsdan savol guruhga biriktirilgan o‘qituvchiga boradi, boshqa o‘qituvchi ko‘rmaydi', async () => {
    expect((await call(learnPost, admin, '/api/learn', { part: 'ask', mode: 'all' })).status).toBe(
      200,
    );
    const asked = await call(askPost, ali, '/api/lesson-questions', {
      op: 'ask',
      lesson: 'm1',
      slide: 2,
      text: 'Bu slaydni tushuntirib bera olasizmi?',
      rid: 'sinovsavol01',
    });
    expect(asked.json.item).toMatchObject({ route: 'group' });
    expect((await call(askGet, teacher, '/api/lesson-questions')).json.items).toHaveLength(1);
    expect((await call(askGet, admin, '/api/lesson-questions')).json.items).toHaveLength(1);
    expect((await call(askGet, other, '/api/lesson-questions')).json.items).toHaveLength(0);
    const ref = encodeURIComponent(asked.json.item.ref);
    expect((await call(askGet, other, '/api/lesson-questions?ref=' + ref)).status).toBe(404);
  });

  it('pullik kurs: foydalanuvchi so‘raydi, faqat administrator ochadi va yopadi (to‘lov moduli yopiq)', async () => {
    const lesson = '/api/platform?view=legacyLesson&lesson=' + PAID_LESSON.id;
    const admin2 = (await account('Kassir', 'admin', null, true)).token;
    const user = await account('Oshpaz', 'student', null, false);
    const post = (token: string, action: string, input: unknown) =>
      call(platformPost, token, '/api/platform', { action, input });
    expect((await call(platformGet, user.token, lesson)).status).toBe(403);
    const asked = await post(user.token, 'courseRequest', { op: 'request', course: PAID.id });
    expect(asked.status, asked.text).toBe(200);
    expect(asked.json.pending).toBeGreaterThan(0);

    const view = '/api/platform?view=courseAccessAdmin&course=' + PAID.id;
    expect((await call(platformGet, teacher, view)).status).toBe(403);
    expect(
      (await post(teacher, 'courseAccessAdmin', { op: 'approve', uid: user.id, course: PAID.id }))
        .status,
    ).toBe(403);
    const seen = await call(platformGet, admin2, view);
    expect(seen.json.requests.map((r: { uid: string }) => r.uid)).toEqual([user.id]);
    const open = await post(admin2, 'courseAccessAdmin', {
      op: 'approve',
      uid: user.id,
      course: PAID.id,
      paymentId: null,
    });
    expect(open.status, open.text).toBe(200);
    expect((await call(platformGet, user.token, lesson)).status).toBe(200);
    await post(admin2, 'courseAccessAdmin', { op: 'revoke', uid: user.id, course: PAID.id });
    expect((await call(platformGet, user.token, lesson)).status).toBe(403);
    // to'lovga oid oynalar yopiq
    expect((await call(platformGet, admin2, '/api/platform?view=premiumAdmin')).status).toBe(404);
  });

  it('kurslar va narxlar: asosiy kurs pullik qilinadi, tanlangan odam va guruhga bepul; pullik kurs bepulga o‘tadi', async () => {
    const boss = (await account('Kurschi', 'admin', null, true)).token;
    const post = (token: string, action: string, input: unknown) =>
      call(platformPost, token, '/api/platform', { action, input });
    const lesson = (token: string, id = 'm1') =>
      call(platformGet, token, '/api/platform?view=legacyLesson&lesson=' + id).then(
        (r) => r.status,
      );
    const free = await account('Bepul', 'student', null, false),
      paying = await account('Pulli', 'student', null, false),
      member = await account('Azo', 'student', 'AP-1', false),
      outside = await account('Tashqi', 'student', 'BX-9', false);
    await query(
      `insert into groups (id, title, data) values ('AP-1', 'AP-1', '{}'), ('BX-9', 'BX-9', '{}')`,
    );
    // hammasi kursda o'qiyapti (guruhsizlari «Guruhim yo'q» ni bosgan)
    for (const u of [free, paying]) await joinCourseRow(u.id, false);
    for (const u of [free, paying, member, outside]) expect(await lesson(u.token)).toBe(200);

    const board = await call(platformGet, boss, '/api/platform?view=courseAccessAdmin&list=1');
    expect(board.status, board.text).toBe(200);
    const row = (id: string) => board.json.list.find((c: { id: string }) => c.id === id);
    expect(row(MAIN_COURSE_ID)).toMatchObject({ paid: false });
    expect(row(PAID.id)).toMatchObject({ paid: true });
    expect(board.json.groups).toEqual(['AP-1', 'BX-9']);
    expect(
      (await call(platformGet, teacher, '/api/platform?view=courseAccessAdmin&list=1')).status,
    ).toBe(403);
    expect(
      (
        await post(teacher, 'courseAccessAdmin', {
          op: 'shop',
          course: MAIN_COURSE_ID,
          price: '',
          how: '',
          paid: true,
        })
      ).status,
    ).toBe(403);

    // pullik: narx, shart va bitta bepul guruh (yo'q guruh nomi tashlab yuboriladi)
    const set = await post(boss, 'courseAccessAdmin', {
      op: 'shop',
      course: MAIN_COURSE_ID,
      price: '450 000 so‘m',
      how: 'Kartaga o‘tkazing',
      paid: true,
      groups: ['AP-1', 'YOQ-7'],
    });
    expect(set.status, set.text).toBe(200);
    expect(set.json).toMatchObject({ paid: true, groups: ['AP-1'] });
    await post(boss, 'courseAccessAdmin', {
      op: 'grantUser',
      uid: free.id,
      name: 'Bepul',
      course: MAIN_COURSE_ID,
    });
    expect(await lesson(member.token)).toBe(200);
    expect(await lesson(free.token)).toBe(200);
    expect(await lesson(paying.token)).toBe(403);
    expect(await lesson(outside.token)).toBe(403);
    expect(await lesson(teacher)).toBe(200); // o'qituvchi o'z kursini ko'radi

    // ruxsatsiz odam: narx va so'rov ko'rinadi, ball va yakuniy test yopiq
    const mine = await call(platformGet, paying.token, '/api/platform');
    expect(mine.json.course).toMatchObject({ ok: false, paid: true });
    expect(mine.json.paid[MAIN_COURSE_ID]).toMatchObject({
      ok: false,
      price: '450 000 so‘m',
      how: 'Kartaga o‘tkazing',
      groups: ['AP-1'],
    });
    expect(mine.json.courses.find((c: { id: string }) => c.id === MAIN_COURSE_ID).paid).toBe(true);
    const exam = await call(examPost, paying.token, '/api/exam', {
      input: { op: 'start', mode: 'final' },
    });
    expect(exam.status, exam.text).toBe(403);
    const ask = await post(paying.token, 'courseRequest', {
      op: 'request',
      course: MAIN_COURSE_ID,
      note: 'To‘ladim',
    });
    expect(ask.json.pending, ask.text).toBeGreaterThan(0);
    await post(boss, 'courseAccessAdmin', {
      op: 'approve',
      uid: paying.id,
      course: MAIN_COURSE_ID,
      paymentId: null,
    });
    expect(await lesson(paying.token)).toBe(200);

    // narxni o'zgartirish guruhlar va pullik belgisini o'chirmaydi
    const again = await post(boss, 'courseAccessAdmin', {
      op: 'shop',
      course: MAIN_COURSE_ID,
      price: '500 000 so‘m',
      how: '',
    });
    expect(again.json).toMatchObject({ paid: true, groups: ['AP-1'] });

    // yana bepul: hamma qaytadi; pullik kurs esa hammaga bepul qilinadi
    await post(boss, 'courseAccessAdmin', {
      op: 'shop',
      course: MAIN_COURSE_ID,
      price: '',
      how: '',
      paid: false,
    });
    expect(await lesson(outside.token)).toBe(200);
    expect(await lesson(outside.token, PAID_LESSON.id)).toBe(403);
    await post(boss, 'courseAccessAdmin', {
      op: 'shop',
      course: PAID.id,
      price: '',
      how: '',
      paid: false,
    });
    // bepul bo'ldi: kurs ichida guruh yoki «Guruhim yo'q» tanlangach ochiladi
    expect(await lesson(outside.token, PAID_LESSON.id)).toBe(403);
    await joinCourseRow(outside.id, null, PAID.id);
    expect(await lesson(outside.token, PAID_LESSON.id)).toBe(200);
    expect(
      (
        await post(boss, 'courseAccessAdmin', {
          op: 'shop',
          course: 'yoq-kurs',
          price: '',
          how: '',
          paid: true,
        })
      ).status,
    ).toBe(404);
  });
});
