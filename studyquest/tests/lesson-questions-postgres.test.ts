import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setLearnConfig } from '@/lib/server/learn-config';
import { askAct, askFeed, askThread, askView } from '@/lib/server/lesson-questions';
import { repository } from '@/lib/server/repository';
import { closePool } from '@/lib/server/unistay/db';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { joinActors } from './joined';

/* 💬 08: «Savol berish» mustaqil rejimda (PostgreSQL): modul ro'yxatda yoqilmaguncha yopiq, murojaat bazada saqlanadi,
   «server qayta ishga tushgach» ham o'sha yozishma, bir vaqtda ikki marta yuborish bitta murojaat ochadi, guruh
   o'qituvchisiga yo'naltiriladi, boshqa talaba ko'rmaydi. Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov bazasi:
   UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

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
const NOW = Date.UTC(2026, 11, 20, 9, 0);

async function owner<T>(f: (c: pg.Client) => Promise<T>) {
  const c = new pg.Client({ connectionString: OWNER_URL });
  await c.connect();
  try {
    return await f(c);
  } finally {
    await c.end();
  }
}
const who = (id: string, role = 'student', name = 'Sinov Talaba') =>
  ({ id, uid: id, role, name, classId: 'SN-101', learnerType: 'university' }) as unknown as Actor;

describe.skipIf(!APP_URL || !OWNER_URL)('08: dars savollari (PostgreSQL)', () => {
  const admin = who('sinov_admin', 'admin', 'Sinov Admin');
  const ali = who('sinov_ali');
  const vali = who('sinov_vali');
  const teacher = who('sinov_ustoz', 'teacher', 'Sinov Ustoz');

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    delete process.env.UNISTAY_MODULES;
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    await owner(async (c) => {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c);
    });
  });
  afterAll(async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('stays closed until the module is enabled, then keeps one conversation across a restart', async () => {
    await setLearnConfig(admin, { part: 'ask', mode: 'pilot', groups: ['SN-101'] }, NOW);
    // mustaqil rejimda modul ro'yxatda yoqilmagan — sozlama ochiq bo'lsa ham yopiq
    await expect(askView(ali)).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
    process.env.UNISTAY_MODULES = '+lesson-questions';
    await joinActors(ali, vali);

    const repo = await repository();
    await repo.transaction(async (tx) => {
      tx.set('users', teacher.id, { ...teacher });
      tx.set('classes', 'SN-101', { id: 'SN-101', title: 'SN-101', teacherId: teacher.id });
    });
    const body = {
      op: 'ask',
      lesson: 'm2',
      slide: 5,
      text: 'Mijoz muammosini qanday aniqlayman?',
      rid: 'pgdraft01',
    };
    const [x, y] = await Promise.all([askAct(ali, body, NOW), askAct(ali, body, NOW)]);
    expect(x.item.ref).toBe(y.item.ref);
    expect([x.created, y.created].filter(Boolean)).toHaveLength(1);
    expect(x.item).toMatchObject({ route: 'group', topic: 2, slide: 5, status: 'sent' });

    // «server qayta ishga tushdi»: yozuv bazadan
    await closePool();
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    expect((await askView(teacher)).items.map((i) => i.ref)).toEqual([x.item.ref]);
    await askAct(
      teacher,
      { op: 'reply', ref: x.item.ref, text: 'Suhbat savollarini yozing.', k: 'pgans0001' },
      NOW + 1,
    );
    expect(await askFeed(ali)).toMatchObject({ replies: 1 });
    expect((await askThread(ali, x.item.ref)).status).toBe('answered');
    await expect(askThread(vali, x.item.ref)).rejects.toMatchObject({ status: 404 });
  });
});
