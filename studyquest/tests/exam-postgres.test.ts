import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FINAL } from '@/lib/exam';
import { examAct, examAdminAct, examView } from '@/lib/server/exam';
import { siteGet } from '@/lib/server/site-content';
import { closePool } from '@/lib/server/unistay/db';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* 🎯 08: yakuniy sinov mustaqil rejimda (PostgreSQL) ham server nazoratida — javoblar bazada saqlanadi, «server qayta
   ishga tushgach» (ulanishlar hovuzi yangidan) o'sha sinov o'sha vaqt bilan qaytadi, bir vaqtda ikki marta topshirish
   bitta natija beradi (qator qulfi bilan tranzaksiya). Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov bazasi:
   UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = ['UNISTAY_BACKEND', 'DATABASE_URL', 'PLATFORM_ACCESS_SECRET', 'STUDYQUEST_DEMO'];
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
const who = (id: string, role = 'student') =>
  ({ id, uid: id, role, name: 'Sinov Talaba', classId: 'SN-101' }) as unknown as Actor;
const block = (topic: number, n: number) =>
  Array.from(
    { length: n },
    (_, i) => `${i + 1}. ${topic}-mavzu ${i + 1}-savol?\nA) yo‘q\n*B) ha ${i + 1}\nC) bilmayman`,
  ).join('\n\n');
type Run = { run: string; end: number; items: { id: string }[]; resumed?: boolean };

describe.skipIf(!APP_URL || !OWNER_URL)('08: yakuniy sinov (PostgreSQL)', () => {
  const admin = who('sinov_admin', 'admin');
  const ali = who('sinov_ali');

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
  });
  afterAll(async () => {
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('answers are saved in the database, the run survives a restart, and two simultaneous submissions count once', async () => {
    for (let t = 1; t <= 15; t++)
      await examAdminAct(admin, { op: 'import', topic: 'm' + t, text: block(t, 3), replace: true });
    const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW)) as Run;
    expect(run.items).toHaveLength(15 * FINAL.perTopic);
    const ans = Object.fromEntries(run.items.slice(0, 30).map((x) => [x.id, 1]));
    await examAct(ali, { op: 'save', run: run.run, answers: ans }, NOW + 60000);

    // «server qayta ishga tushdi»: o'sha sinov, o'sha tugash vaqti, saqlangan javoblar bazadan
    await closePool();
    const back = (await examAct(ali, { op: 'start', mode: 'final' }, NOW + 10 * 60000)) as Run & {
      ans: Record<string, number>;
    };
    expect(back).toMatchObject({ run: run.run, end: run.end, resumed: true });
    expect(back.ans).toEqual(ans);
    expect((await examView(ali, NOW + 10 * 60000)).open?.ans).toEqual(ans);

    // ikki oynadan bir vaqtda «Topshirish» — bitta natija, bitta sertifikat
    const [x, y] = (await Promise.all([
      examAct(ali, { op: 'finish', run: run.run, answers: ans }, NOW + 20 * 60000),
      examAct(ali, { op: 'finish', run: run.run, answers: ans }, NOW + 20 * 60000),
    ])) as { score: number; passed: boolean; cert?: string; again?: boolean }[];
    expect([x.again, y.again].filter(Boolean)).toHaveLength(1);
    expect(x).toMatchObject({ score: 30, passed: true });
    expect(y.cert).toBe(x.cert);
    expect(Object.keys((await siteGet<Record<string, unknown>>('examCerts')) || {})).toEqual([
      x.cert,
    ]);
    const stats = (await siteGet<Record<string, { r?: number; w?: number }>>(
      'examStats/' + ali.id,
    ))!;
    expect(Object.values(stats).reduce((n, s) => n + (s.r || 0) + (s.w || 0), 0)).toBe(45);
  });
});
