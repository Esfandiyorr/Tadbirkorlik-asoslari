import crypto from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import pg from 'pg';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setLearnConfig } from '@/lib/server/learn-config';
import { arenaAct, arenaHome, arenaView, resetArenaMemory } from '@/lib/server/arena/engine';
import { bankDraft, bankList, bankSet } from '@/lib/server/arena/bank';
import { putArenaImage, readArenaImage } from '@/lib/server/arena/images';
import { siteGet } from '@/lib/server/site-content';
import { anonymize } from '@/lib/server/unistay/accounts';
import type { ArenaRoomView } from '@/lib/arena/types';
import { closePool } from '@/lib/server/unistay/db';
import type { Actor } from '@/lib/types';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { joinActors } from './joined';

/* 🏟 09: Arena mustaqil rejimda (PostgreSQL, UZCLOUD): alohida jadvallar (0005_arena.sql), bir vaqtda 40 kishi
   qo'shiladi va javob beradi, ikki qurilmadan bir vaqtda kelgan javob bitta qator, takroriy yakunlashda ball bir
   marta, «server qayta ishga tushgach» holat saqlanadi, ilova roli berilgan ballni o'zgartira olmaydi.
   Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va UNISTAY_TEST_MIGRATE_URL. */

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
const files = mkdtempSync(join(tmpdir(), 'unistay-arena-'));
const saved: Record<string, string | undefined> = {};
const NOW = Date.now();
const SEC = 1000;
const who = (id: string, role = 'student', classId = 'SN-101') =>
  ({
    id,
    uid: id,
    role,
    name: 'Sinov Ishtirokchi',
    classId,
    learnerType: 'university',
  }) as unknown as Actor;

describe.skipIf(!APP_URL || !OWNER_URL)('09: Arena (PostgreSQL)', () => {
  const admin = who('sinov_admin', 'admin', '');
  const teacher = who('sinov_oqituvchi', 'teacher', '');
  const teacher2 = who('sinov_oqituvchi2', 'teacher', '');
  const students = Array.from({ length: 40 }, (_, i) =>
    who('sinov_p' + String(i + 1).padStart(2, '0')),
  );
  const app = () => new pg.Client({ connectionString: APP_URL });
  const sql = async <T extends pg.QueryResultRow>(text: string, values: unknown[] = []) => {
    const c = app();
    await c.connect();
    try {
      return (await c.query<T>(text, values)).rows;
    } finally {
      await c.end();
    }
  };

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    delete process.env.UNISTAY_MODULES;
    process.env.UNISTAY_FILES_DIR = files;
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    resetArenaMemory();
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
    resetArenaMemory();
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    rmSync(files, { recursive: true, force: true });
  });

  it('stays closed until the module is enabled, then runs 40 players with one answer each', async () => {
    await setLearnConfig(admin, { part: 'arena', mode: 'all' }, NOW).catch(() => null);
    await expect(
      arenaAct(teacher, {
        op: 'create',
        mode: 'classic',
        source: 'topics',
        topics: ['m1'],
        count: 3,
        perQ: 20,
      }),
    ).rejects.toMatchObject({ code: 'MODULE_DISABLED' });

    process.env.UNISTAY_MODULES = '+arena,+mistakes';
    await joinActors(...students);
    await setLearnConfig(admin, { part: 'arena', mode: 'all' }, NOW);
    await setLearnConfig(admin, { part: 'mistakes', mode: 'all' }, NOW);
    resetArenaMemory();
    const A = (await arenaAct(
      teacher,
      { op: 'create', mode: 'classic', source: 'topics', topics: ['m1', 'm3'], count: 3, perQ: 20 },
      '',
      NOW,
    )) as { room: string; code: string };
    const B = (await arenaAct(
      teacher2,
      {
        op: 'create',
        mode: 'race',
        source: 'topics',
        topics: ['m2'],
        count: 3,
        perQ: 20,
        teams: 2,
      },
      '',
      NOW,
    )) as { room: string; code: string };
    expect(A.code).not.toBe(B.code);

    // 40 kishi bir vaqtda qo'shiladi (ba'zilari ikki marta bosadi)
    const t0 = performance.now();
    await Promise.all(
      [...students, students[0], students[1]].map((s) =>
        arenaAct(s, { op: 'join', code: A.code }, '', NOW + SEC),
      ),
    );
    const joinMs = performance.now() - t0;
    expect(
      (await sql('select count(*)::int as n from arena_players where room_id = $1', [A.room]))[0],
    ).toEqual({ n: 40 });
    await arenaAct(teacher, { op: 'start', room: A.room }, '', NOW + 2 * SEC);
    const [{ data }] = await sql<{ data: { qs: { c: number }[] } }>(
      'select data from arena_rooms where id = $1',
      [A.room],
    );
    const right = data.qs[0].c;

    // 40 javob bir vaqtda + har birining «ikkinchi qurilmasi» boshqa variant bilan
    const t1 = performance.now();
    const res = (await Promise.all(
      students.flatMap((s, i) => [
        arenaAct(s, { op: 'answer', room: A.room, qi: 0, choice: right }, '', NOW + 3 * SEC + i),
        arenaAct(
          s,
          { op: 'answer', room: A.room, qi: 0, choice: (right + 1) % 4 },
          '',
          NOW + 3 * SEC + i,
        ),
      ]),
    )) as { choice: number; again: boolean }[];
    const answerMs = performance.now() - t1;
    expect(res.filter((r) => !r.again)).toHaveLength(40);
    const rows = await sql<{ n: number; u: number }>(
      'select count(*)::int as n, count(distinct user_id)::int as u from arena_answers where room_id = $1',
      [A.room],
    );
    expect(rows[0]).toEqual({ n: 40, u: 40 });
    // ikkinchi xonaga javob yozilmagan
    expect(
      (await sql('select count(*)::int as n from arena_answers where room_id = $1', [B.room]))[0],
    ).toEqual({ n: 0 });

    // «server qayta ishga tushdi»: hovuz va jarayon keshi tozalanadi — holat bazada
    await closePool();
    resetArenaMemory();
    const v = (await arenaView(students[3], A.room, '', NOW + 10 * SEC)) as ArenaRoomView;
    expect(v).toMatchObject({ status: 'question', qi: 0, endsIn: 12 * SEC });
    expect(v.me!.answer).toMatchObject({ choice: expect.any(Number) });

    // yakunlash ikki marta bir vaqtda — ball bir marta
    await arenaAct(teacher, { op: 'close', room: A.room }, '', NOW + 11 * SEC);
    for (const qi of [1, 2]) {
      await arenaAct(teacher, { op: 'next', room: A.room }, '', NOW + (11 + qi * 2) * SEC);
      await arenaAct(teacher, { op: 'close', room: A.room }, '', NOW + (12 + qi * 2) * SEC);
    }
    await Promise.all([
      arenaAct(teacher, { op: 'finish', room: A.room }, '', NOW + 20 * SEC),
      arenaAct(teacher, { op: 'finish', room: A.room }, '', NOW + 20 * SEC),
    ]);
    const pts = await sql<{ n: number; s: number }>(
      'select count(*)::int as n, coalesce(sum(points), 0)::int as s from arena_points where room_id = $1',
      [A.room],
    );
    expect(pts[0].n).toBe(40);
    // ikki qurilmadan qaysi javob birinchi yetgani oldindan noma'lum — Arena bali bazadagi yozuv bilan bir xil
    const mine = await sql<{ p: number }>(
      'select points as p from arena_points where room_id = $1 and user_id = $2',
      [A.room, students[0].id],
    );
    const ans = await sql<{ s: number }>(
      'select coalesce(sum(points), 0)::int as s from arena_answers where room_id = $1',
      [A.room],
    );
    expect(pts[0].s).toBe(ans[0].s);
    expect(pts[0].s).toBeGreaterThan(0);
    const home = await arenaHome(students[0], NOW + 21 * SEC);
    expect(home.points).toBe(mine[0].p);
    expect(home.recent[0]).toMatchObject({ id: A.room, mine: { total: 3 } });
    // kod bo'shadi va boshqa xonada qayta ishlatilishi mumkin (qisman indeks)
    expect((await sql(`select status from arena_rooms where id = $1`, [A.room]))[0]).toEqual({
      status: 'done',
    });

    // ilova roli berilgan ballni o'zgartira olmaydi
    await expect(sql('update arena_points set points = 99999')).rejects.toMatchObject({
      code: '42501',
    });
    await expect(sql('update arena_answers set points = 99999')).rejects.toMatchObject({
      code: '42501',
    });

    console.info(
      `Arena PostgreSQL: 42 ta qo'shilish (40 kishi) ${Math.round(joinMs)} ms, 80 ta javob (40 + ikkinchi qurilma) ${Math.round(answerMs)} ms`,
    );
  });

  it('savollar blankasi: modul yopiq — faqat shaxsiy; ochiq — kutubxona, rasm, yakka o‘yin va hisob o‘chirilishi', async () => {
    const [ali, bek] = students;
    const q = (n: number, img?: string) => ({
      q: `Sinov savoli ${n}`,
      a: [`To‘g‘ri ${n}`, `Xato ${n}`, `Yana xato ${n}`],
      c: 0,
      ...(img && { img }),
    });
    const save = async (x: Record<string, unknown> = {}, now = NOW) =>
      (
        (await arenaAct(
          ali,
          {
            op: 'saveSet',
            title: 'Zakovat savollari 7',
            cat: 'zakovat',
            shared: true,
            by: 'Lochin',
            qs: [q(1), q(2), q(3)],
            ...x,
          },
          '',
          now,
        )) as { set: string }
      ).set;
    const missing = { status: 404 };

    // modul yopiq: kutubxonaga qo'yib bo'lmaydi, shaxsiy blanka ishlaydi
    process.env.UNISTAY_MODULES = '+arena,+files';
    await expect(save()).rejects.toMatchObject({ code: 'MODULE_DISABLED' });
    const own = await save({ shared: false });
    expect((await bankDraft(ali, own)).title).toBe('Zakovat savollari 7');

    process.env.UNISTAY_MODULES = '+arena,+files,+question-bank';
    const png = await sharp({
      create: { width: 640, height: 400, channels: 3, background: '#0f766e' },
    })
      .png()
      .toBuffer();
    const [cover, pic] = [await putArenaImage(ali, png, NOW), await putArenaImage(ali, png, NOW)];
    await expect(
      arenaAct(bek, {
        op: 'saveSet',
        title: 'Begona rasm',
        cat: 'other',
        shared: false,
        by: '',
        cover,
        qs: [q(1)],
      }),
    ).rejects.toMatchObject({ status: 400 });
    const id = await save({ cover, qs: [q(1, pic), q(2), q(3)] }, NOW + SEC);
    const row = (
      await sql(
        'select category, cover, shared, author, staff, uses, hidden from arena_sets where id = $1',
        [id],
      )
    )[0];
    expect(row).toEqual({
      category: 'zakovat',
      cover,
      shared: true,
      author: 'Lochin',
      staff: false,
      uses: 0,
      hidden: null,
    });
    const l = await bankList(bek, { who: 'all', cat: 'zakovat' });
    expect(l.items[0]).toMatchObject({ id, by: 'Lochin', n: 3, cover });
    expect(JSON.stringify([l, await bankSet(bek, id)])).not.toMatch(/To‘g‘ri 1|sinov_p01/);
    await expect(bankSet(bek, own)).rejects.toMatchObject(missing);
    await expect(bankDraft(bek, id)).rejects.toMatchObject(missing);

    // ikkinchi odam yakka o'ynaydi: sanoq va foydalanish soni bazada, Arena bali yo'q
    const before = await sql('select count(*)::int as n from arena_points');
    const { room } = (await arenaAct(
      bek,
      { op: 'create', mode: 'classic', source: 'set', set: id, count: 3, perQ: 20, solo: true },
      '',
      NOW + 2 * SEC,
    )) as { room: string };
    for (let qi = 0; qi < 3; qi++) {
      const t = NOW + (3 + qi * 3) * SEC;
      const v = (await arenaView(bek, room, '', t)) as ArenaRoomView;
      expect(v).toMatchObject({ solo: true, status: 'question', qi, code: '' });
      const choice = v.question!.a.findIndex((x) => x.startsWith('To‘g‘ri'));
      await arenaAct(bek, { op: 'answer', room, qi, choice }, '', t + SEC);
      await arenaAct(bek, { op: qi < 2 ? 'next' : 'finish', room }, '', t + 2 * SEC);
    }
    const h = await arenaHome(bek, NOW + 20 * SEC);
    expect(h.stats).toMatchObject({ perfect: 1, hosted: 0 });
    expect(await sql('select count(*)::int as n from arena_points')).toEqual(before);
    expect((await sql('select uses from arena_sets where id = $1', [id]))[0]).toEqual({ uses: 1 });

    // moderator yashiradi: boshqalarga yo'q, jurnalda sababi bor
    const hide = { op: 'hideSet', id, why: 'Savolda xato bor' };
    await expect(arenaAct(admin, hide)).rejects.toMatchObject({ status: 403 }); // ikki bosqichli kirishsiz
    const chief = { ...admin, mfaReady: true } as unknown as Actor;
    await arenaAct(chief, hide);
    await expect(bankSet(bek, id)).rejects.toMatchObject(missing);
    const log = Object.values((await siteGet<Record<string, unknown>>('staffActivity')) || {});
    expect(log).toContainEqual(
      expect.objectContaining({
        action: 'arena:hide-set',
        target: 'arena-set:' + id,
        by: admin.id,
      }),
    );
    await arenaAct(chief, { ...hide, why: null });

    // rasm olib tashlandi: muqova o'chadi, o'ynalgan savolning rasmi hisobot uchun qoladi
    await save({ id, cover: undefined, qs: [q(1), q(2), q(3)] }, NOW + 30 * SEC);
    expect(await readArenaImage(cover)).toBeNull();
    expect((await sharp((await readArenaImage(pic))!).metadata()).format).toBe('webp');

    // modul qayta yopildi: birovning blankasi ko'rinmaydi, o'ziniki qoladi
    process.env.UNISTAY_MODULES = '+arena,+files';
    await expect(bankSet(bek, id)).rejects.toMatchObject(missing);
    expect((await bankDraft(ali, id)).title).toBe('Zakovat savollari 7');
    process.env.UNISTAY_MODULES = '+arena,+files,+question-bank';

    // hisob o'chirildi: blankalari va rasmlari ham
    await anonymize(ali.id);
    expect(
      (await sql('select count(*)::int as n from arena_sets where owner_id = $1', [ali.id]))[0],
    ).toEqual({ n: 0 });
    expect(await readArenaImage(pic)).toBeNull();
    await expect(bankSet(bek, id)).rejects.toMatchObject(missing);
  });
});
