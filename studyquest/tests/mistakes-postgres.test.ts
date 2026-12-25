import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setLearnConfig } from '@/lib/server/learn-config';
import { mistakesAct, mistakesFeed } from '@/lib/server/mistakes';
import type { MistakesView } from '@/lib/learn';
import banks from '@/lib/topic-quiz.generated.json';
import { closePool } from '@/lib/server/unistay/db';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { joinActors } from './joined';

/* 📕 08: «Xatolarim daftari» mustaqil rejimda (PostgreSQL): modul ro'yxatda yoqilmaguncha yozilmaydi, xatolar bazada
   saqlanadi, «server qayta ishga tushgach» ham o'sha daftar va o'sha mashq, javob bir marta. Ma'lumotlar sun'iy. BAZA TOZALANADI —
   faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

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
const who = (id: string, role = 'student') =>
  ({
    id,
    uid: id,
    role,
    name: 'Sinov',
    classId: 'SN-101',
    learnerType: 'university',
  }) as unknown as Actor;

describe.skipIf(!APP_URL || !OWNER_URL)('08: xatolarim daftari (PostgreSQL)', () => {
  const admin = who('sinov_admin', 'admin');
  const ali = who('sinov_ali');
  const vali = who('sinov_vali');

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    delete process.env.UNISTAY_MODULES;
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
  });
  afterAll(async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('stays closed until the module is enabled, then keeps the notebook and the practice across a restart', async () => {
    const bank = (banks as Record<string, { c?: number }[]>).m1;
    const wrong = (qi: number) => ((bank[qi].c ?? 0) + 1) % 4;
    const DAY = 86_400_000;
    await setLearnConfig(admin, { part: 'mistakes', mode: 'all' }, NOW);
    await expect(
      mistakesAct(ali, { op: 'answer', t: 'm1', qi: 0, ai: wrong(0), v: '' }, NOW - DAY),
    ).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
    expect(await mistakesFeed(ali)).toBeNull();

    process.env.UNISTAY_MODULES = '+mistakes';
    await joinActors(ali, vali);
    for (const qi of [0, 1, 2])
      await mistakesAct(ali, { op: 'answer', t: 'm1', qi, ai: wrong(qi), v: '' }, NOW - DAY);
    await closePool(); // «server qayta ishga tushdi»
    expect(await mistakesFeed(ali, NOW)).toMatchObject({ due: 3, when: 'kecha', total: 3 });
    expect(await mistakesFeed(vali, NOW)).toMatchObject({ due: 0, total: 0 });

    const v = (await mistakesAct(ali, { op: 'start' }, NOW)) as MistakesView;
    const sid = v.session!.id;
    await mistakesAct(ali, { op: 'pick', sid, i: 0, ai: 1 }, NOW);
    await mistakesAct(ali, { op: 'pick', sid, i: 0, ai: 2 }, NOW); // ikkinchisi olinmaydi
    await closePool();
    const again = (await mistakesAct(ali, { op: 'start' }, NOW + 1000)) as MistakesView;
    expect(again.session!.id).toBe(sid);
    expect(again.session!.items[0].pick).toBe(1);

    process.env.UNISTAY_MODULES = '-mistakes';
    expect(await mistakesFeed(ali, NOW)).toBeNull();
  });
});
