import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { tasksAct, tasksView } from '@/lib/server/admin/tasks';
import { staffAct, staffView } from '@/lib/server/admin/duties';
import { systemAct, systemCheck, systemView } from '@/lib/server/admin/system';
import { manageAnnouncements, myAnnouncements } from '@/lib/server/announce';
import { recordError } from '@/lib/server/error-log';
import {
  bookChunk,
  libraryAdmin,
  manageLibraryItems,
  readLibrary,
  saveBookChunk,
  viewerOf,
} from '@/lib/server/library';
import { repository } from '@/lib/server/repository';
import {
  adminServices,
  keyOf,
  manageServices,
  servicesAdmin,
  servicesView,
} from '@/lib/server/services';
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
      '+admin,+admin-tasks,+staff-duties,+announcements,+system-status,+news,+support,+services,+library,+lesson-questions,+payments,+content';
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

  it('keeps the agreed price of an order when the service price changes', async () => {
    await adminServices(admin, { op: 'show', shown: true });
    await adminServices(admin, { op: 'launch', open: true });
    const save = async (by: Actor, amount: number, v?: number) => {
      const k = (await servicesAdmin(admin, NOW)).catalog.find((x) => x.id === 'dizayn')!;
      return adminServices(
        by,
        {
          op: 'service',
          id: k.id,
          v,
          name: k.name[0],
          text: k.text[0],
          result: 'Logotip (PNG)',
          price: { mode: 'fixed', amount },
          days: '2 kun',
          exec: '',
          dirs: k.dirs || [],
        },
        NOW,
      );
    };
    const version = async () =>
      (await servicesAdmin(admin, NOW)).catalog.find((x) => x.id === 'dizayn')!.v;
    await save(admin, 80000, await version());
    const { id } = (await manageServices(
      ali,
      { op: 'order', kind: 'dizayn', title: 'Logotip', text: 'Do‘kon uchun logotip kerak' },
      NOW,
    )) as { id: string };
    // ikki administrator bir vaqtda: bittasi saqlaydi, ikkinchisi 409 oladi
    const v = await version();
    const r = await Promise.allSettled([save(admin, 120000, v), save(admin2, 150000, v)]);
    expect(r.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected']);
    await restart();
    const mine = (await servicesView(ali, NOW)).orders!.find((o) => o.id === id)!;
    expect(JSON.stringify(mine)).toContain('80000');
    expect(JSON.stringify(mine)).not.toMatch(/120000|150000/);
    // ichki izoh talabaga chiqmaydi, begona talaba buyurtmani ko'rmaydi
    await adminServices(admin, { op: 'note', uk: keyOf(ali.id), id, text: 'ichki-belgi' }, NOW);
    expect(JSON.stringify(await servicesView(ali, NOW))).not.toContain('ichki-belgi');
    expect((await servicesView(who('sinov_vali'), NOW)).orders || []).toEqual([]);
  });

  it('keeps library files and never gives a closed one', async () => {
    const pdf = readFileSync('tests/fixtures/book.pdf');
    const up = async (access: string) => {
      const r = await manageLibraryItems(
        admin,
        {
          op: 'add',
          kind: 'textbook',
          h: 'Darslik ' + access,
          rights: 'own',
          state: 'published',
          access,
          upload: { size: pdf.length },
        },
        undefined,
        NOW,
      );
      await saveBookChunk(admin, r.id!, 0, pdf, r.up);
      await manageLibraryItems(admin, { op: 'finish', id: r.id }, undefined, NOW);
      return r.id!;
    };
    const open = await up('all'),
      closed = await up('premium');
    await restart();
    const items = (await libraryAdmin(admin, NOW)).items;
    expect(items.filter((x) => [open, closed].includes(x.id))).toHaveLength(2);
    const seen = await readLibrary(viewerOf(ali, false));
    expect(seen.find((x) => x.id === open)?.locked).toBeFalsy();
    expect(seen.find((x) => x.id === closed)?.locked).toBeTruthy();
    const no = async () => false;
    const bytes = await bookChunk(ali, open, 0, no);
    expect(bytes.bytes.equals(pdf)).toBe(true);
    await expect(bookChunk(ali, closed, 0, no)).rejects.toMatchObject({ status: 403 });
  });

  it('delivers an announcement only to its group, also after a restart', async () => {
    const vali = { ...who('sinov_vali'), classId: 'SN-102' } as Actor;
    await (
      await repository()
    ).transaction(async (tx) => {
      for (const u of [ali, vali]) tx.set('users', u.id, { ...u });
    });
    const v = await manageAnnouncements(
      admin,
      {
        op: 'add',
        h: 'Seminar',
        t: 'Ertaga soat 14:00',
        aud: { kind: 'group', id: 'SN-101' },
        publish: true,
      },
      undefined,
      NOW,
    );
    await restart();
    const has = async (a: Actor) => (await myAnnouncements(a, NOW + 1)).some((x) => x.id === v.id);
    expect([await has(ali), await has(vali), await has(admin2)]).toEqual([true, false, false]);
  });

  it('gives a duty to staff only, and once when two administrators save together', async () => {
    const chief = { ...admin, owner: true } as Actor;
    const doer = who('sinov_ijrochi', 'executor', 'Sinov Ijrochi');
    await (
      await repository()
    ).transaction(async (tx) => {
      for (const u of [ali, doer]) tx.set('users', u.id, { ...u });
    });
    const give = (uid: string, duties: string[], v = 0, by = chief) =>
      staffAct(by, { op: 'duties', uid, duties, v }, NOW);
    const p = async () => (await staffView(chief)).people.find((x) => x.id === doer.id)!;
    // ikki bosqichli kirishi yo'q talabaga vakolat berilmaydi; oddiy administrator ham bera olmaydi
    await expect(give(ali.id, ['library'])).rejects.toMatchObject({ status: 409 });
    await expect(give(doer.id, ['library'], 0, admin2)).rejects.toMatchObject({ status: 403 });
    const r = await Promise.allSettled([give(doer.id, ['library']), give(doer.id, ['moderator'])]);
    expect(r.map((x) => x.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((r.find((x) => x.status === 'rejected') as PromiseRejectedResult).reason).toMatchObject({
      status: 409,
      code: 'STALE',
    });
    await restart();
    const now = await p();
    expect(now.duties.filter((d) => d === 'library' || d === 'moderator')).toHaveLength(1);
    await give(doer.id, [], now.v);
    expect((await p()).duties).not.toContain('library');
    expect((await p()).duties).not.toContain('moderator');
  });

  it('measures the real database and says so when something is not set up', async () => {
    const at = (v: Awaited<ReturnType<typeof systemView>>, id: string) =>
      v.checks.find((x) => x.id === id);
    let v = await systemView(admin, NOW);
    expect(at(v, 'database')).toMatchObject({ state: 'ok' });
    expect(at(v, 'accounts')).toBeUndefined(); // Firebase tekshiruvi bu rejimda yo'q
    for (const id of ['files', 'mail', 'restore'])
      expect(at(v, id), id).toMatchObject({ state: 'none' });
    expect(at(v, 'backup')?.facts).toBeUndefined();
    expect(at(v, 'worker')?.state).toBe('ok');
    await expect(systemView(ali, NOW)).rejects.toMatchObject({ status: 403 });
    await expect(systemAct(admin, { op: 'restore', ok: true }, NOW)).rejects.toMatchObject({
      status: 400,
    });
    await recordError(new TypeError('maxfiy matn'), undefined, NOW);
    await restart();
    v = await systemView(admin, NOW + 1);
    expect(v.errors).toEqual([{ where: 'server', kind: 'TypeError', n: 1, last: NOW }]);
    // baza ulanmasa: javob baribir keladi, qolgan tekshiruvlar turadi
    const url = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgres://yoq:yoq@127.0.0.1:1/yoq';
    await restart();
    v = await systemView(admin, NOW + 2);
    expect(at(v, 'database')).toMatchObject({ state: 'down' });
    expect(at(v, 'server')).toMatchObject({ state: 'ok' });
    expect(v.errors).toBeNull();
    expect(JSON.stringify(v)).not.toContain('127.0.0.1');
    process.env.DATABASE_URL = url;
    await restart();
    expect((await systemCheck(admin, 'database', NOW + 3)).state).toBe('ok');
  });
});
