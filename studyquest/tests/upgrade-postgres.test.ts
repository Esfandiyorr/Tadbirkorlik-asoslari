import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* ⬆️ 14–16.1 dan oldingi (0009 gacha) to'la bazani yangilash: hech bir yozuv yo'qolmaydi, guruhli o'quvchi asosiy
   kursda qoladi, kutayotgan guruh so'rovi va uning vaqti yangi jadvalga ko'chadi. Ma'lumotlar sun'iy. */
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const run = OWNER_URL ? describe : describe.skip;

run('0009 → yangi ko‘chirmalar: mavjud ma’lumot saqlanadi', () => {
  let c: pg.Client;
  let before: Record<string, number>;
  const rows = async (sql: string) => (await c.query(sql)).rows;
  const tables = async () =>
    (await rows(`select tablename t from pg_tables where schemaname = 'public'`)).map(
      (r) => r.t as string,
    );
  const counts = async () => {
    const out: Record<string, number> = {};
    for (const t of await tables())
      out[t] = Number((await rows(`select count(*) n from "${t}"`))[0].n);
    return out;
  };
  beforeAll(async () => {
    c = new pg.Client({ connectionString: OWNER_URL });
    await c.connect();
    for (const t of await tables()) await c.query(`drop table if exists "${t}" cascade`);
    await migrate(c, { upTo: 9 });
    await c.query(`insert into groups (id, title) values ('YN-1', 'YN-1'), ('YN-2', 'YN-2')`);
    // guruhli (a'zolik yozuvi yo'q), guruhli va boshqasiga so'ragan, faqat so'ragan, guruhsiz, o'qituvchi
    await c.query(`insert into users (id, login, display_name, role, group_id, learner_type, status, data) values
      ('yn-a', 'yn.a', 'Yangilash A', 'student', 'YN-1', 'university', 'active', '{}'),
      ('yn-b', 'yn.b', 'Yangilash B', 'student', 'YN-1', 'university', 'active', '{}'),
      ('yn-c', 'yn.c', 'Yangilash C', 'student', null, 'independent', 'active', '{}'),
      ('yn-d', 'yn.d', 'Yangilash D', 'student', null, 'independent', 'active', '{}'),
      ('yn-t', 'yn.t', 'Yangilash T', 'teacher', null, 'independent', 'active', '{}')`);
    await c.query(`insert into course_members (user_id, group_request, requested_at) values
      ('yn-b', 'YN-2', '2026-12-01T05:00:00Z'), ('yn-c', 'YN-1', '2026-12-02T05:00:00Z'), ('yn-d', null, null)`);
    await c.query(
      `insert into documents (collection, id, data) values ('site', 'root', '{"serviceOrders":{"yn-d":{"o1":{"n":7}}}}')`,
    );
    before = await counts();
    await migrate(c);
  });
  afterAll(async () => {
    await c?.end();
  });

  it('hech bir jadvaldan yozuv yo‘qolmaydi', async () => {
    const after = await counts();
    for (const [t, n] of Object.entries(before)) expect(after[t], t).toBeGreaterThanOrEqual(n);
    expect(after.users).toBe(before.users);
    expect(
      (await rows(`select data from documents where collection = 'site' and id = 'root'`))[0].data,
    ).toEqual({ serviceOrders: { 'yn-d': { o1: { n: 7 } } } });
  });

  it('kursga yozilish: guruhli o‘quvchi asosiy kursda qoladi, o‘qituvchi yozilmaydi', async () => {
    expect(
      await rows(`select user_id, course_id, with_group from course_members order by user_id`),
    ).toEqual([
      { user_id: 'yn-a', course_id: 'tad-asoslari', with_group: true },
      { user_id: 'yn-b', course_id: 'tad-asoslari', with_group: true },
      { user_id: 'yn-c', course_id: 'tad-asoslari', with_group: true },
      { user_id: 'yn-d', course_id: 'tad-asoslari', with_group: false },
    ]);
    expect(
      await rows(`select id, group_id from users where group_id is not null order by id`),
    ).toEqual([
      { id: 'yn-a', group_id: 'YN-1' },
      { id: 'yn-b', group_id: 'YN-1' },
    ]);
  });

  it('kutayotgan guruh so‘rovi vaqti bilan ko‘chadi', async () => {
    expect(
      await rows(
        `select user_id, group_id, course_id, requested_at from group_requests order by user_id`,
      ),
    ).toEqual([
      {
        user_id: 'yn-b',
        group_id: 'YN-2',
        course_id: 'tad-asoslari',
        requested_at: new Date('2026-12-01T05:00:00Z'),
      },
      {
        user_id: 'yn-c',
        group_id: 'YN-1',
        course_id: 'tad-asoslari',
        requested_at: new Date('2026-12-02T05:00:00Z'),
      },
    ]);
  });

  it('pul va ariza jadvallari bo‘sh boshlanadi: eski yozuvdan sun’iy to‘lov yasalmaydi', async () => {
    const after = await counts();
    for (const t of ['purchases', 'pay_claims', 'ledger', 'payouts', 'promo_uses', 'bonuses'])
      expect(after[t], t).toBe(0);
  });
});
