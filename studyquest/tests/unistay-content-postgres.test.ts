import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Actor } from '@/lib/types';
import { sectionsFor } from '@/lib/admin/duties';
import { limitBoard, manageAvatars, pickAvatar, readAvatars } from '@/lib/server/avatars';
import { avatarLibrary, resetAvatarLibraryCache, uploadAvatar } from '@/lib/server/avatar-library';
import {
  forgetVapid,
  pushAdmin,
  pushHostOk,
  pushUrl,
  setPushSender,
  subscribePush,
  topicPush,
  vapidKeys,
} from '@/lib/server/push';
import { journalPlatform } from '@/lib/server/admin/journal';
import { readImage, siteGet, siteUpdate, storeBlob } from '@/lib/server/site-content';
import {
  forgetContacts,
  manageContacts,
  siteContacts,
  teamPhoto,
} from '@/lib/server/site-contacts';
import { closePool, query } from '@/lib/server/unistay/db';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* 🎨 Sayt kontenti mustaqil rejimda (PostgreSQL): avatar egaligi, bildirishnoma kalitlari va «bir marta yuborish»
   belgisi Firebase'siz ishlaydi; rasm baytlari sozlamalar yozuvidan alohida saqlanadi. Ma'lumotlar sun'iy.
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
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const who = (id: string, role = 'student', classId = 'AP-1') =>
  ({ id, uid: id, role, name: id, classId, learnerType: 'university' }) as unknown as Actor;
const [admin, ali, vali, guest] = [
  who('u_admin', 'admin', ''),
  who('u_ali'),
  who('u_vali', 'student', 'BX-9'),
  who('u_chet'),
];
const row = (a: Actor, points: number) => ({
  id: a.id,
  name: a.name,
  classId: String(a.classId),
  academicPoints: points,
});
const board = [row(ali, 30), row(vali, 20)];
const status = (p: Promise<unknown>) =>
  p.then(
    () => 200,
    (e: { status?: number }) => e.status || 500,
  );
const root = async () =>
  (
    await query<{ data: Record<string, unknown> }>(
      `select data from documents where collection = 'site' and id = 'root'`,
    )
  )[0]?.data || {};
const files = async () =>
  (
    await query<{ id: string }>(
      `select id from documents where collection = 'site_file' order by id`,
    )
  ).map((r) => r.id);

describe.skipIf(!APP_URL || !OWNER_URL)('sayt kontenti (PostgreSQL)', () => {
  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES = '+content,+admin';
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
    resetAvatarLibraryCache();
    forgetVapid();
  });
  afterAll(async () => {
    setPushSender(null);
    forgetVapid();
    resetAvatarLibraryCache();
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('rasm baytlari alohida qatorda; umumiy yozuvda qolgan eski rasm o‘zi ko‘chadi va o‘chirish ishlaydi', async () => {
    // avvalgi versiya yozgan holat: rasm va buyurtma fayli sozlamalar bilan bitta yozuvda
    const old = { t: 'image/png', d: PNG.toString('base64'), v: 'a1' };
    await query(`insert into documents (collection, id, data) values ('site', 'root', $1)`, [
      JSON.stringify({
        promo: { x: { h: 'Eski' } },
        blob: { 'pr-eski': old },
        serviceFiles: { u1: { f1: { 0: 'AAAA', 1: 'BBBB' }, f2: { 0: 'CCCC' } } },
      }),
    ]);
    expect((await readImage('pr-eski'))?.bytes.equals(PNG)).toBe(true); // ko'chishdan oldin ham o'qiladi
    await storeBlob('pr-yangi', PNG);
    expect(Object.keys(await root())).toEqual(['promo']);
    expect(await files()).toEqual([
      'blob/pr-eski',
      'blob/pr-yangi',
      'serviceFiles/u1/f1/0',
      'serviceFiles/u1/f1/1',
      'serviceFiles/u1/f2/0',
    ]);
    expect((await readImage('pr-eski'))?.bytes.equals(PNG)).toBe(true);
    expect(await siteGet('serviceFiles/u1/f1/1')).toBe('BBBB');
    expect(await siteGet('serviceFiles/u1')).toEqual({
      f1: { 0: 'AAAA', 1: 'BBBB' },
      f2: { 0: 'CCCC' },
    });
    // papkani o'chirish — ichidagi hamma bo'lak; boshqa sozlamalar joyida
    await siteUpdate({ 'serviceFiles/u1': null, 'blob/pr-eski': null, 'promo/x/h': 'Yangi' });
    expect(await files()).toEqual(['blob/pr-yangi']);
    expect(await readImage('pr-eski')).toBeNull();
    expect(await siteGet('promo/x')).toEqual({ h: 'Yangi' });
  });

  it('aloqa va jamoa: PostgreSQLda saqlanadi, rasm alohida qatorda, o‘chirilsa izi qolmaydi', async () => {
    const one = (await manageContacts(admin, {
      op: 'member',
      name: 'Namuna Birinchi',
      role: { uz: 'Dizayner' },
    })) as { id: string };
    await manageContacts(admin, {
      op: 'contacts',
      links: { telegram: '@namuna' },
      email: '',
      phone: '',
      address: '',
      hours: '',
    });
    await teamPhoto(admin, one.id, PNG);
    await manageContacts(admin, { op: 'travel', on: true, style: 'sun' });
    forgetContacts();
    const v = await siteContacts();
    expect(v.travel).toEqual({ on: true, style: 'sun' });
    expect(v.contacts.links).toEqual({ telegram: 'https://t.me/namuna' });
    expect(v.team[0]).toMatchObject({ name: 'Namuna Birinchi', role: { uz: 'Dizayner' } });
    expect(v.team[0].img).toContain('/api/site/img/tm-');
    expect(await files()).toContain('blob/tm-' + one.id);
    expect(JSON.stringify(await root())).not.toContain(PNG.toString('base64'));
    expect(await status(manageContacts(ali, { op: 'remove', id: one.id }))).toBe(403);
    await manageContacts(admin, { op: 'remove', id: one.id });
    expect((await siteContacts()).team).toEqual([]);
    expect(await files()).not.toContain('blob/tm-' + one.id);
  });
  it('administrator amallari o‘chirib bo‘lmaydigan jurnalga tushadi, nomida katta harf bo‘lsa ham', async () => {
    await journalPlatform(admin, 'siteContacts', { op: 'member', id: 'abc-1', name: 'Namuna Ism' });
    await journalPlatform(admin, 'siteSettings', { brand: 'x' });
    await journalPlatform(admin, 'legacyResetPassword', { uid: 'u_1', password: 'maxfiy-qiymat' });
    const rows = await query<{ action: string; target: string; meta: object }>(
      `select action, target, meta from audit_log where actor_id = $1 order by id`,
      [admin.id],
    );
    expect(rows.map((r) => r.action)).toEqual(
      expect.arrayContaining([
        'content.site_contacts:member',
        'settings.site_settings',
        'accounts.legacy_reset_password',
      ]),
    );
    // faqat maydon nomlari: ism va parolning o'zi yozilmaydi
    expect(JSON.stringify(rows)).not.toMatch(/Namuna Ism|maxfiy-qiymat/);
  });
  it('avatar bir vaqtda faqat bitta odamda; boshqa guruhga egasi aytilmaydi; sotuv yopiq', async () => {
    const lib = await avatarLibrary();
    const [a, b] = lib;
    const both = await Promise.all([
      status(pickAvatar(ali, board, { avatar: a.id }, lib)),
      status(pickAvatar(vali, board, { avatar: a.id }, lib)),
    ]);
    expect([...both].sort()).toEqual([200, 409]);
    const winner = both[0] === 200 ? ali : vali,
      loser = winner === ali ? vali : ali;
    expect((await readAvatars()).own[a.id].s).toBe(winner.id);
    expect((await readAvatars()).shop?.on).toBe(false); // to'lov moduli yopiq
    expect(await status(pickAvatar(guest, board, { avatar: b.id }, lib))).toBe(403);

    const view = await pickAvatar(loser, board, { avatar: b.id }, lib);
    const own = limitBoard(view, (r) => r.classId === loser.classId, loser.id);
    expect(own.leaderboard.map((r) => r.id)).toEqual([loser.id]);
    expect(own.avatars.owners).toEqual({ [a.id]: 'band', [b.id]: loser.id });
    expect(JSON.stringify(own)).not.toContain(winner.id);

    await manageAvatars(admin, board, { op: 'release', avatar: a.id }, lib);
    expect(Object.keys((await readAvatars()).own)).toEqual([b.id]);
    await manageAvatars(admin, board, { op: 'allow', student: guest.id, allow: true }, lib);
    expect(await status(pickAvatar(guest, board, { avatar: a.id }, lib))).toBe(200);
    // yangi avatar: rasmi alohida saqlanadi
    const more = await uploadAvatar(admin, { name: 'Sinov' }, PNG);
    const fresh = more.find((x) => !lib.some((y) => y.id === x.id))!;
    expect(await files()).toContain('blob/av-' + fresh.id);
    expect(await status(uploadAvatar(ali, { name: 'Yo‘q' }, PNG))).toBe(403);
  });

  it('bildirishnoma: kalit bitta, bir xabar bir marta ketadi', async () => {
    const keys = await Promise.all([vapidKeys(), vapidKeys(), vapidKeys()]);
    expect(new Set(keys.map((k) => k.pub)).size).toBe(1);
    forgetVapid(); // server qayta ishga tushdi
    expect((await vapidKeys()).pub).toBe(keys[0].pub);

    const sent: string[] = [];
    setPushSender(async (s) => {
      sent.push(s.uid);
      return 201;
    });
    const ecdh = crypto.createECDH('prime256v1');
    ecdh.generateKeys();
    await subscribePush(ali, {
      endpoint: 'https://fcm.googleapis.com/fcm/send/sinov',
      keys: {
        p256dh: ecdh.getPublicKey().toString('base64url'),
        auth: crypto.randomBytes(16).toString('base64url'),
      },
    });
    const topic = { id: 'm1', order: 0, title: 'Sinov', state: 'open' };
    const now = Date.now();
    await topicPush(topic, now);
    forgetVapid(); // xotiradagi belgi ham yo'q — bazadagisi to'xtatadi
    expect(await topicPush(topic, now)).toBeNull();
    expect(sent).toEqual([ali.id]);
    expect((await pushAdmin(admin)).stats.devices).toBe(1);
    expect(await status(pushAdmin(who('u_ustoz', 'teacher')))).toBe(403);
  });

  it('o‘qituvchiga hamma guruhning yozishmasi va kirish so‘rovlari berilmaydi', () => {
    expect(sectionsFor('teacher', [], true)).toEqual(['questions', 'reports', 'manual']);
    expect(sectionsFor('teacher', ['support'], true)).toContain('messages');
    expect(sectionsFor('teacher', [])).toContain('messages'); // Firebase rejimi — avvalgidek
  });
});

/* 🔔 Bildirishnomalar yo'li (bazasiz): ilova internetga chiqmaydi, Caddy faqat push xizmatlariga uzatadi. */
describe('bildirishnomalar yo‘li', () => {
  const relay = 'http://caddy:8081';
  const allowed = [
    'https://fcm.googleapis.com/fcm/send/a:b-c',
    'https://android.googleapis.com/gcm/send/x',
    'https://updates.push.services.mozilla.com/wpush/v2/x',
    'https://web.push.apple.com/Qx',
    'https://wns2-par02p.notify.windows.com/w/?token=AB%2bCD',
  ];
  const other = ['https://evil.example.com/x', 'https://fcm.googleapis.com.evil.com/x'];
  it('manzil Caddy orqali quriladi va ikkala ro‘yxat bir xil', () => {
    const before = process.env.UNISTAY_BACKEND;
    process.env.UNISTAY_BACKEND = 'postgres';
    try {
      expect(pushUrl(allowed[4], relay)).toBe(
        'http://caddy:8081/wns2-par02p.notify.windows.com/w/?token=AB%2bCD',
      );
      expect(pushUrl(allowed[0], '')).toBe(allowed[0]);
      const caddy = readFileSync('../deploy/uzcloud/Caddyfile', 'utf8');
      const rule = new RegExp(/path_regexp host (\S+)/.exec(caddy)![1]);
      for (const url of [...allowed, ...other]) {
        const path = pushUrl(url, relay).slice(relay.length);
        expect(rule.test(path), url).toBe(pushHostOk(url));
        expect(pushHostOk(url)).toBe(allowed.includes(url));
      }
    } finally {
      if (before === undefined) delete process.env.UNISTAY_BACKEND;
      else process.env.UNISTAY_BACKEND = before;
    }
  });
});
