import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
import { usageWeek } from '@/lib/server/usage';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { HANDLERS } from '../scripts/unistay-worker.mjs';
import { POST as count } from '@/app/api/usage/route';
import { GET as view } from '@/app/api/admin/usage/route';
import { joinCourseRow } from './joined';

/* 📈 11: «Foydalanish statistikasi» (modul usage-stats) — server va baza:
   - faqat jamlangan son saqlanadi: jadvalda odamga tegishli ustun yo'q, hech qayerda kimligi qolmaydi;
   - faqat kirgan foydalanuvchi sanaladi, xodim sanalmaydi; ko'rish — faqat administrator (ikki bosqichli kirish bilan);
   - modul o'chiq bo'lsa ikkala manzil ham yopiq.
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
const NOBODY: Who = { id: '', token: 'yoq' };

const send = async (who: Who, body: unknown) => {
  const r = await count(
    new NextRequest(BASE + '/api/usage', {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: SESSION_COOKIE + '=' + who.token },
      body: JSON.stringify(body),
    }),
  );
  return { status: r.status, json: await r.json() };
};
const step = (who: Who, ...e: [string, string][]) =>
  send(who, { e: e.map(([p, s]) => [p, s, 'step']) });
const see = async (who: Who, days = '30') => {
  const r = await view(
    new NextRequest(BASE + '/api/admin/usage?days=' + days, {
      headers: { cookie: SESSION_COOKIE + '=' + who.token },
    }),
  );
  return { status: r.status, json: (await r.json()) as any };
};
const rows = () =>
  query<{ path: string; step: string; kind: string; n: number }>(
    'select path, step, kind, n from usage_counts order by path, step, kind',
  );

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

describe.skipIf(!APP_URL || !OWNER_URL)('foydalanish statistikasi (PostgreSQL)', () => {
  let admin: Who, teacher: Who, helper: Who, ali: Who, vali: Who;

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES = '+usage-stats';
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
    resetLoginLimits();
    admin = await account('Admin', 'admin');
    teacher = await account('Ustoz', 'teacher');
    helper = await account('Ijrochi', 'executor');
    ali = await account('Ali', 'student');
    vali = await account('Vali', 'student', 'AP-1');
  });
  beforeEach(async () => {
    resetLoginLimits();
    process.env.UNISTAY_MODULES = '+usage-stats';
    await query('delete from usage_counts');
  });
  afterAll(async () => {
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('guruhsiz ham, guruhli ham bir xil sanaladi; bazada faqat son qoladi', async () => {
    expect((await step(ali, ['service', 'look'], ['service', 'pick'])).status).toBe(200);
    // bitta so'rovda takrorlangan hodisa — bitta
    expect((await step(vali, ['service', 'look'], ['service', 'look'])).status).toBe(200);
    expect((await send(vali, { e: [['book', 'read', 'error']] })).status).toBe(200);
    expect(await rows()).toEqual([
      { path: 'book', step: 'read', kind: 'error', n: 1 },
      { path: 'service', step: 'look', kind: 'step', n: 2 },
      { path: 'service', step: 'pick', kind: 'step', n: 1 },
    ]);
    // jadvalda odamni ko'rsatadigan ustun yo'q, jurnalga ham yozilmaydi
    const cols = await query<{ column_name: string }>(
      `select column_name from information_schema.columns
        where table_name = 'usage_counts' order by column_name`,
    );
    expect(cols.map((c) => c.column_name)).toEqual(['day', 'kind', 'n', 'path', 'step']);
    const audit = await query(
      `select 1 from audit_log where row_to_json(audit_log)::text ~ 'usage'`,
    );
    expect(audit).toHaveLength(0);
  });

  it('kirmagan odam yubora olmaydi; xodim sanalmaydi', async () => {
    expect((await step(NOBODY, ['book', 'look'])).status).toBe(401);
    expect((await step(admin, ['book', 'look'])).status).toBe(200);
    expect((await step(teacher, ['book', 'look'])).status).toBe(200);
    expect((await step(helper, ['book', 'look'])).status).toBe(200);
    expect(await rows()).toEqual([]);
  });

  it('noma’lum hodisa, ortiqcha maydon va haddan ko‘p so‘rov rad etiladi', async () => {
    expect((await step(ali, ['book', 'fill'])).status).toBe(400);
    expect((await step(ali, ['parol', 'look'])).status).toBe(400);
    expect((await send(ali, { e: [['book', 'look', 'step']], name: 'Ali' })).status).toBe(400);
    expect((await send(ali, { e: [] })).status).toBe(400);
    // bittasi noma'lum bo'lsa qolgani ham yozilmaydi
    expect((await step(ali, ['book', 'look'], ['book', 'fill'])).status).toBe(400);
    expect(await rows()).toEqual([]);
    resetLoginLimits();
    let last = 200;
    for (let i = 0; i < 61; i++) last = (await step(ali, ['book', 'look'])).status;
    expect(last).toBe(429);
    expect((await rows())[0].n).toBe(60);
  });

  it('faqat administrator ko‘radi; davrlar Toshkent kuni bo‘yicha', async () => {
    expect((await see(NOBODY)).status).toBe(401);
    expect((await see(ali)).status).toBe(403);
    expect((await see(teacher)).status).toBe(403);
    expect((await see(admin, '9999')).status).toBe(400);
    const empty = (await see(admin)).json;
    // hali hech narsa yo'q: «0 kishi» emas, «ma'lumot yig'ilmagan»
    expect(empty.since).toBeNull();
    expect(await usageWeek(await actorOf(admin))).toBeNull();
    await step(ali, ['lesson', 'look'], ['lesson', 'pick'], ['lesson', 'open']);
    await query(
      `insert into usage_counts (day, path, step, kind, n)
       values ((now() at time zone 'Asia/Tashkent')::date - 7, 'lesson', 'pick', 'step', 5),
              ((now() at time zone 'Asia/Tashkent')::date - 6, 'lesson', 'done', 'step', 1)`,
    );
    const week = (await see(admin, '7')).json;
    const lesson = week.paths.find((p: { id: string }) => p.id === 'lesson');
    expect(lesson).toMatchObject({ browsed: 0, started: 1, finished: 1 });
    const month = (await see(admin, '30')).json;
    expect(month.paths.find((p: { id: string }) => p.id === 'lesson').started).toBe(6);
    expect(await usageWeek(await actorOf(admin))).toEqual({ done: 1, started: 1 });
    expect(await usageWeek(await actorOf(teacher))).toBeNull();
  });

  it('modul o‘chiq bo‘lsa ikkala manzil ham yopiq', async () => {
    process.env.UNISTAY_MODULES = '';
    expect((await step(ali, ['book', 'look'])).status).toBe(404);
    expect((await see(admin)).status).toBe(404);
    expect(await rows()).toEqual([]);
  });

  it('400 kundan eski sonlar kundalik tozalashda o‘chadi', async () => {
    await query(
      `insert into usage_counts (day, path, step, kind, n)
       values (current_date - 401, 'book', 'look', 'step', 3), (current_date - 399, 'book', 'look', 'step', 4)`,
    );
    const c = new pg.Client({ connectionString: APP_URL });
    await c.connect();
    await (HANDLERS as any)['usage.cleanup'](c).finally(() => c.end());
    expect((await rows()).map((r) => r.n)).toEqual([4]);
  });
});
