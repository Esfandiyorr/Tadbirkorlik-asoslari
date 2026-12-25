import crypto from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { anonymize, changeGroup } from '@/lib/server/unistay/accounts';
import { deleteFile, fileLink, myFiles } from '@/lib/server/unistay/private-files';
import { staffRoster } from '@/lib/server/unistay/lesson-points';
import { adminServices, manageServices, servicesView } from '@/lib/server/services';
import { setLearnConfig } from '@/lib/server/learn-config';
import { askAct } from '@/lib/server/lesson-questions';
import { supportAct } from '@/lib/server/support';
import { saveProgress } from '@/lib/server/library';
import { siteGet } from '@/lib/server/site-content';
import { LIBRARY_CATALOG } from '@/lib/library-catalog';
import type { CabinetFeed } from '@/lib/cabinet';
import type { Data } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { GET as cabinetGet, POST as cabinetPost } from '@/app/api/cabinet/route';
import {
  DELETE as photoDelete,
  GET as photoGet,
  POST as photoPost,
} from '@/app/api/cabinet/photo/route';
import { GET as platformGet } from '@/app/api/platform/route';
import { joinCourseRow } from './joined';

/* 🗂 12: shaxsiy kabinet va «Bugun» mustaqil rejimda (PostgreSQL): yangi hisob, faqat buyurtmasi bor odam, guruhsiz
   o'quvchi, javob kutayotgan odam va ikki kursi bor odam — har biri faqat o'zinikini ko'radi. Administrator guruhni
   almashtirsa eski guruh ma'lumoti yo'qoladi, shaxsiy ball qoladi. Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov
   bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */
const broken = vi.hoisted(() => ({ books: false }));
vi.mock('@/lib/server/library', async (load) => {
  const real = await load<typeof import('@/lib/server/library')>();
  return {
    ...real,
    myBooks: (a: Parameters<typeof real.myBooks>[0]) =>
      broken.books ? Promise.reject(new Error('sinov uzilishi')) : real.myBooks(a),
  };
});

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = [
  'UNISTAY_BACKEND',
  'DATABASE_URL',
  'PLATFORM_ACCESS_SECRET',
  'STUDYQUEST_DEMO',
  'UNISTAY_MODULES',
  'UNISTAY_FILES_DIR',
];
const files = mkdtempSync(join(tmpdir(), 'unistay-kabinet-'));
const saved: Record<string, string | undefined> = {};
const PASSWORD = 'sinov-parol-' + crypto.randomBytes(4).toString('hex');
const BASE = 'https://example.test';
const ON = '+my-cabinet,+library,+services,+lesson-questions,+support,+exam,+extra-courses';
type Who = { id: string; token: string };
const request = (who: Who | null, url: string, init: { method?: string; body?: string } = {}) =>
  new NextRequest(BASE + url, {
    ...init,
    headers: {
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(who ? { cookie: SESSION_COOKIE + '=' + who.token } : {}),
    },
  });
const cabinet = async (who: Who | null) => {
  const r = await cabinetGet(request(who, '/api/cabinet'));
  return { status: r.status, json: (await r.json()) as CabinetFeed & { code?: string } };
};
const seen = (who: Who, what: string) =>
  cabinetPost(
    request(who, '/api/cabinet', { method: 'POST', body: JSON.stringify({ seen: what }) }),
  );
const platform = async (who: Who, q = '') =>
  (await platformGet(request(who, '/api/platform' + q))).json();
const photo = {
  get: (who: Who | null, etag = '') =>
    photoGet(
      new NextRequest(BASE + '/api/cabinet/photo', {
        headers: {
          ...(who ? { cookie: SESSION_COOKIE + '=' + who.token } : {}),
          ...(etag ? { 'if-none-match': etag } : {}),
        },
      }),
    ),
  put: (who: Who | null, body: Buffer) =>
    photoPost(
      new NextRequest(BASE + '/api/cabinet/photo', {
        method: 'POST',
        body: new Uint8Array(body),
        headers: {
          'content-type': 'image/png',
          'content-length': String(body.length),
          ...(who ? { cookie: SESSION_COOKIE + '=' + who.token } : {}),
        },
      }),
    ),
  drop: (who: Who) => photoDelete(request(who, '/api/cabinet/photo', { method: 'DELETE' })),
};
const picture = (background: string, size = 300) =>
  sharp({ create: { width: size, height: size, channels: 3, background } })
    .withExif({ IFD0: { Copyright: 'sinov-maxfiy' } })
    .png()
    .toBuffer();
const actorOf = (who: Who) => sessionActor(request(who, '/'));

async function account(name: string, role = 'student', group: string | null = null): Promise<Who> {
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
  if (role !== 'student') {
    const a = await sessionActor(request({ id, token: s.token }, '/'));
    const setup = await beginSetup(id, name);
    await enableMfa(id, totp(base32Decode(setup.secret)));
    await markSessionMfa(a.sessionId);
  }
  return { id, token: s.token };
}

describe.skipIf(!APP_URL || !OWNER_URL)('shaxsiy kabinet (PostgreSQL)', () => {
  let admin: Who, yangi: Who, mijoz: Who, guruhsiz: Who, kutuvchi: Who, ikki: Who, dost: Who;

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES = ON;
    process.env.UNISTAY_FILES_DIR = files;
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
    await query(`insert into groups (id, title) values ('SN-1', 'SN-1'), ('SN-2', 'SN-2')`);
    admin = await account('Boshqaruvchi', 'admin');
    yangi = await account('Yangi');
    mijoz = await account('Mijoz');
    guruhsiz = await account('Guruhsiz');
    kutuvchi = await account('Kutuvchi');
    ikki = await account('Ikki', 'student', 'SN-1');
    dost = await account('Dost', 'student', 'SN-1');
    const a = await actorOf(admin);
    await adminServices(a, { op: 'show', shown: true });
    await adminServices(a, { op: 'launch', open: true });
    await setLearnConfig(a, { part: 'ask', mode: 'all' });
    await setCourseGroup(a, 'SN-2', true);
  });
  beforeEach(() => {
    broken.books = false;
    process.env.UNISTAY_MODULES = ON;
  });
  afterAll(async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    rmSync(files, { recursive: true, force: true });
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('stays closed until switched on, and then only for a signed-in person', async () => {
    process.env.UNISTAY_MODULES = '';
    expect(await cabinet(yangi)).toMatchObject({ status: 404, json: { code: 'MODULE_DISABLED' } });
    expect((await seen(yangi, 'chat')).status).toBe(404);
    expect(await platform(yangi)).not.toHaveProperty('cabinet');
    process.env.UNISTAY_MODULES = ON;
    expect((await cabinet(null)).status).toBe(401);
    expect(await platform(yangi)).toMatchObject({ cabinet: true });
    expect((await seen(yangi, 'boshqa')).status).toBe(400);
  });

  it('gives a new account empty lists, no course and no group', async () => {
    const { json } = await cabinet(yangi);
    expect(json).toEqual({
      orders: { ok: true, v: [] },
      asks: { ok: true, v: [] },
      chat: { ok: true, v: null },
      books: { ok: true, v: [] },
      certs: { ok: true, v: [] },
      // tepadagi ma'lumot: faqat o'zining logini va sanasi; e-pochta va rasm yo'q
      me: { ok: true, v: { login: 'sinov.yangi', since: expect.any(Number) } },
    });
    const d = (await platform(yangi)) as Data;
    expect(d.course).toMatchObject({ ok: false, join: true });
    expect(d.user?.classId).toBeFalsy();
  });

  it('shows an order only to its owner and drops a message once it was read', async () => {
    const me = await actorOf(mijoz),
      boss = await actorOf(admin);
    const text = 'Sinov uchun yetarli uzun matn';
    await manageServices(me, {
      op: 'order',
      kind: 'taqdimot',
      title: 'Sinov ishi',
      text,
      due: '2099-01-15',
      contact: '@x',
    });
    const id = (await servicesView(me)).orders![0].id;
    let list = (await cabinet(mijoz)).json.orders;
    expect(list).toMatchObject({
      ok: true,
      v: [{ id, title: 'Sinov ishi', stage: 'new', active: true, due: '2099-01-15' }],
    });
    expect(JSON.stringify(list)).not.toContain('need');
    // buyurtma matni va aloqa ma'lumoti kabinetga chiqmaydi
    expect(JSON.stringify(list)).not.toContain(text);
    await adminServices(boss, { op: 'msg', uk: mijoz.id, id, text: 'Hajmi nechta slayd?' });
    list = (await cabinet(mijoz)).json.orders;
    expect(list).toMatchObject({ v: [{ need: 'message' }] });
    expect((await seen(mijoz, 'orders')).status).toBe(200);
    expect(JSON.stringify((await cabinet(mijoz)).json.orders)).not.toContain('need');
    // boshqa odam uning buyurtmasini ko'rmaydi
    expect((await cabinet(kutuvchi)).json.orders).toEqual({ ok: true, v: [] });
  });

  it('keeps group, enrolment and paid access apart for a learner without a group', async () => {
    const me = await actorOf(guruhsiz);
    await chooseGroup(me, 'SN-2');
    const d = (await platform(guruhsiz)) as Data;
    // darslar ochiq, guruh hali tasdiqlanmagan; pullik kursga huquq bundan kelib chiqmaydi
    expect(d.course).toMatchObject({ ok: true, group: 'SN-2' });
    expect(d.user?.classId).toBeFalsy();
    for (const p of Object.values(d.paid || {})) expect(p.ok).toBe(false);
    // guruh reytingi yopiq: server birorta ham qator bermaydi
    expect((await platform(guruhsiz, '?view=academic')).leaderboard).toEqual([]);
  });

  it('shows waiting questions and chat, and marks answers as read', async () => {
    const me = await actorOf(kutuvchi),
      boss = await actorOf(admin);
    await chooseGroup(me, '');
    const { item } = await askAct(me, {
      op: 'ask',
      lesson: 'm1',
      text: 'Bu mavzuda savolim bor',
      rid: 'kabinet0001',
    });
    await supportAct(me, 'send', { text: 'Salom, yordam kerak' });
    let f = (await cabinet(kutuvchi)).json;
    expect(f.asks).toMatchObject({ ok: true, v: [{ ref: item.ref, wait: true }] });
    expect(f.chat).toMatchObject({ ok: true, v: { wait: true } });
    expect(JSON.stringify(f)).not.toContain('savolim bor');
    await askAct(boss, { op: 'reply', ref: item.ref, text: 'Javob shu yerda', k: 'javob00001' });
    await supportAct(boss, 'reply', { uid: kutuvchi.id, text: 'Yordam beramiz' });
    f = (await cabinet(kutuvchi)).json;
    expect(f.asks).toMatchObject({ v: [{ reply: true }] });
    expect(f.chat).toMatchObject({ v: { reply: true } });
    await askAct(me, { op: 'seen', ref: item.ref });
    await seen(kutuvchi, 'chat');
    f = (await cabinet(kutuvchi)).json;
    expect(JSON.stringify([f.asks, f.chat])).not.toMatch(/reply|wait/);
    expect((await cabinet(dost)).json).toMatchObject({ asks: { v: [] }, chat: { v: null } });
    // administratorga kelgan savol va xabarlar uning kabinetiga aralashmaydi («Bugungi ishlar»da)
    const own = (await cabinet(admin)).json;
    expect(own).not.toHaveProperty('asks');
    expect(own).not.toHaveProperty('chat');
  });

  it('tells a failed source from a closed one and still gives the rest', async () => {
    // sayt ichida o'qiladigan birinchi kitob
    let book = '';
    for (const b of LIBRARY_CATALOG) {
      const at = { id: b.id, p: 3, n: 40, dt: 5 };
      if (!(await saveProgress(await actorOf(ikki), at).catch(() => null))) continue;
      book = b.id;
      break;
    }
    expect(book).not.toBe('');
    expect((await cabinet(ikki)).json.books).toMatchObject({
      ok: true,
      v: [{ id: book, page: 3, pages: 40 }],
    });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    broken.books = true;
    const f = (await cabinet(ikki)).json;
    expect(f.books).toEqual({ ok: false });
    expect(f.orders).toEqual({ ok: true, v: [] });
    // jurnalga xato matni va shaxsiy ma'lumot emas, faqat manba nomi yoziladi
    expect(log.mock.calls).toEqual([['Cabinet source failed:', 'books']]);
    log.mockRestore();
    broken.books = false;
    process.env.UNISTAY_MODULES = ON.replace('+library', '-library');
    expect((await cabinet(ikki)).json).not.toHaveProperty('books');
  });

  it('drops the old group’s data when the administrator moves a person, and keeps the points', async () => {
    const boss = await actorOf(admin);
    await query(
      `insert into lesson_points (user_id, lesson_id, points) values ($1, 'm1', 64), ($2, 'm1', 40)`,
      [ikki.id, dost.id],
    );
    const names = async (w: Who) =>
      ((await platform(w, '?view=academic')).leaderboard as { name: string }[])
        .map((r) => r.name)
        .sort();
    const points = async (w: Who) => ((await platform(w)) as Data).user?.academicPoints;
    expect(await names(ikki)).toEqual(['Dost', 'Ikki']);
    expect(await points(ikki)).toBe(64);
    await changeGroup(boss, ikki.id, 'SN-2', 'Boshqa guruhga o‘tdi');
    expect(await names(ikki)).toEqual(['Ikki']);
    expect(await names(dost)).toEqual(['Dost']);
    expect(await points(ikki)).toBe(64);
    expect(((await platform(ikki)) as Data).user?.classId).toBe('SN-2');
    // guruhdan chiqarilsa — reyting yopiladi, kurs va ball qoladi
    await changeGroup(boss, ikki.id, '', 'Guruhdan chiqdi');
    expect(await names(ikki)).toEqual([]);
    expect((await platform(ikki)) as Data).toMatchObject({
      course: { ok: true },
      user: { academicPoints: 64 },
    });
    // bitta odamda bitta tasdiqlangan guruh: so'rov tasdiqlangach avvalgisi o'rniga yoziladi
    await chooseGroup(await actorOf(ikki), 'SN-2');
    await decideGroupRequest(boss, ikki.id, 'SN-2', true);
    expect((await query('select group_id from users where id = $1', [ikki.id]))[0]).toEqual({
      group_id: 'SN-2',
    });
    // reytingda ko'rinmaslik sozlamasi guruh almashganda ham saqlanadi
    await query(
      `update users set data = jsonb_set(data, '{leaderboardVisible}', 'false') where id = $1`,
      [ikki.id],
    );
    await changeGroup(boss, ikki.id, 'SN-1', 'Eski guruhiga qaytdi');
    expect(await names(dost)).toEqual(['Dost']);
    expect((await staffRoster(boss)).find((u) => u.id === ikki.id)?.classId).toBe('SN-1');
  });

  it('shows only a confirmed e-mail in the header', async () => {
    await query(`update users set email = 'dost@example.test' where id = $1`, [dost.id]);
    expect(JSON.stringify((await cabinet(dost)).json.me)).not.toContain('example.test');
    await query(`update users set email_verified_at = now() where id = $1`, [dost.id]);
    expect((await cabinet(dost)).json.me).toMatchObject({ v: { email: 'dost@example.test' } });
    expect(JSON.stringify((await cabinet(yangi)).json)).not.toContain('example.test');
  });

  it('keeps the profile photo for its owner only', async () => {
    expect((await photo.get(null)).status).toBe(401);
    expect((await photo.put(null, await picture('#aa3355'))).status).toBe(401);
    expect((await photo.get(yangi)).status).toBe(404);
    // rasm bo'lmagan, juda kichik va SVG fayllar rad etiladi
    for (const bad of [
      Buffer.from('bu rasm emas'),
      Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'),
      await picture('#aa3355', 40),
    ])
      expect((await photo.put(yangi, bad)).status).toBe(400);
    expect((await photo.put(yangi, Buffer.alloc(4 * 1024 * 1024 + 1))).status).toBe(413);

    const r = await photo.put(yangi, await picture('#aa3355'));
    expect(r.status).toBe(200);
    const first = (await r.json()).photo as string;
    expect((await cabinet(yangi)).json.me).toMatchObject({ v: { photo: first } });
    const mine = await photo.get(yangi);
    expect(mine.headers.get('content-type')).toBe('image/webp');
    expect(mine.headers.get('cache-control')).toBe('private, no-cache');
    const bytes = Buffer.from(await mine.arrayBuffer());
    expect(await sharp(bytes).metadata()).toMatchObject({ width: 512, height: 512 });
    expect(bytes.includes('sinov-maxfiy')).toBe(false);
    expect((await photo.get(yangi, mine.headers.get('etag')!)).status).toBe(304);

    // boshqa foydalanuvchi ham, administrator ham ko'rmaydi: o'z rasmi so'raladi, u yo'q
    for (const other of [mijoz, admin]) {
      expect((await photo.get(other, mine.headers.get('etag')!)).status).toBe(404);
      await expect(fileLink(await actorOf(other), first)).rejects.toMatchObject({ status: 404 });
      expect(JSON.stringify(await platform(other))).not.toContain(first);
    }
    // umumiy fayllar bo'limida ko'rinmaydi va u yerdan o'chirilmaydi
    const me = await actorOf(yangi);
    expect(JSON.stringify(await myFiles(me))).not.toContain(first);
    await expect(deleteFile(me, first)).rejects.toMatchObject({ status: 404 });

    // yangisi qo'yilsa eskisi o'chadi; «O'chirish» hammasini oladi
    const second = (await (await photo.put(yangi, await picture('#2255aa'))).json()).photo;
    expect(second).not.toBe(first);
    const left = () =>
      query(
        `select id from files where owner_id = $1 and purpose = 'portrait' and deleted_at is null`,
        [yangi.id],
      );
    expect(await left()).toEqual([{ id: second }]);
    expect((await photo.drop(yangi)).status).toBe(200);
    expect(await left()).toEqual([]);
    expect((await photo.get(yangi)).status).toBe(404);
    expect((await cabinet(yangi)).json.me).not.toHaveProperty('v.photo');
  });

  it('closes the photo address with the module and limits uploads', async () => {
    const body = await picture('#118855');
    process.env.UNISTAY_MODULES = '';
    for (const r of [
      await photo.get(mijoz),
      await photo.put(mijoz, body),
      await photo.drop(mijoz),
    ]) {
      expect(r.status).toBe(404);
      expect(await r.json()).toMatchObject({ code: 'MODULE_DISABLED' });
    }
    process.env.UNISTAY_MODULES = ON;
    let last = 200;
    for (let i = 0; i < 21; i++) last = (await photo.put(mijoz, Buffer.from('rasm emas'))).status;
    expect(last).toBe(429);
  });

  it('removes the photo together with the account', async () => {
    expect((await photo.put(dost, await picture('#777711'))).status).toBe(200);
    await anonymize(dost.id);
    expect(
      await query(`select id from files where owner_id = $1 and deleted_at is null`, [dost.id]),
    ).toEqual([]);
  });

  it('forgets the “read” marks together with the account', async () => {
    const { forgetCabinet } = await import('@/lib/server/cabinet');
    expect(await siteGet('cabinetSeen/' + kutuvchi.id)).toMatchObject({ chat: expect.any(Number) });
    expect(forgetCabinet(kutuvchi.id)).toEqual({ ['cabinetSeen/' + kutuvchi.id]: null });
  });
});
