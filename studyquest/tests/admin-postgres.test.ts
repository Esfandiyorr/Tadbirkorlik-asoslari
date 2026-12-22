import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tasksAct, tasksView } from '@/lib/server/admin/tasks';
import { supportAct } from '@/lib/server/support';
import { closePool } from '@/lib/server/unistay/db';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* 🛠 10: boshqaruv bo'limlari mustaqil rejimda (PostgreSQL): vazifalar, xizmatlar, kutubxona, e'lonlar bazada saqlanadi,
   «server qayta ishga tushgach» ham turadi, ikki administrator bir vaqtda o'zgartirsa bittasi 409 oladi.
   Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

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

describe.skipIf(!APP_URL || !OWNER_URL)('10: boshqaruv (PostgreSQL)', () => {
  const admin = who('sinov_admin', 'admin', 'Sinov Admin');
  const ali = who('sinov_ali');
  const admin2 = who('sinov_admin2', 'admin', 'Sinov Admin Ikki');
  for (const a of [admin, admin2]) (a as Actor & { mfaReady?: boolean }).mfaReady = true;

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES =
      '+admin,+admin-tasks,+staff-duties,+support,+services,+library,+lesson-questions,+payments,+content';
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

  const restart = async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
  };

  it('keeps staff tasks across a restart and refuses the second of two parallel edits', async () => {
    const add = {
      op: 'add',
      rid: 'sinov00001',
      title: 'Hisobot tayyorlash',
      section: 'manual',
      due: null,
      urgent: false,
      who: '',
    };
    await Promise.allSettled([tasksAct(admin, add, NOW), tasksAct(admin, add, NOW)]);
    await restart();
    let v = await tasksView(admin, NOW);
    expect(v.failed).toEqual([]);
    const mine = v.tasks.filter((t) => t.manual);
    expect(mine).toHaveLength(1); // ikki marta yuborilsa ham bitta vazifa
    const edit = (title: string) => ({
      op: 'edit',
      section: 'manual',
      due: null,
      urgent: false,
      who: '',
      key: mine[0].key,
      v: mine[0].v,
      title,
    });
    const r = await Promise.allSettled([
      tasksAct(admin, edit('Birinchi nom'), NOW + 1),
      tasksAct(admin2, edit('Ikkinchi nom'), NOW + 1),
    ]);
    expect(r.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected']);
    v = await tasksView(admin, NOW + 2);
    expect(['Birinchi nom', 'Ikkinchi nom']).toContain(v.tasks.find((t) => t.manual)!.title);
    await expect(tasksView(ali, NOW)).rejects.toMatchObject({ status: 403 });
    // «Adminga xabar» ham PostgreSQL'da: suhbat vazifaga aylanadi, modul o'chirilsa bo'lim ko'rinmaydi
    await supportAct(ali, 'send', { text: 'Yordam kerak' }, NOW + 3);
    await restart();
    v = await tasksView(admin, NOW + 4);
    expect(v.tasks.find((t) => t.section === 'messages')).toMatchObject({ tag: 'unanswered' });
    process.env.UNISTAY_MODULES += ',-support';
    v = await tasksView(admin, NOW + 4);
    expect(v.sections).not.toContain('messages');
    expect(v.failed).toEqual([]);
  });
});
