import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closePool, query } from '@/lib/server/unistay/db';
import { search } from '@/lib/server/search';
import { siteUpdate } from '@/lib/server/site-content';
import type { Actor } from '@/lib/types';
import texts from '@/lib/lesson-text.generated.json';
import { migrate } from '../scripts/unistay-migrate.mjs';

/* ⏱ 13: katta sinov katalogida qidiruv tezligi (PostgreSQL). 300 kurs, 3000 dars (har birida 12 slayd), 1000 kitob,
   200 e'lon — hammasi sun'iy. O'lchov natijasi chiqariladi; sinov faqat qo'pol sekinlashishni ushlaydi (chegara
   ataylab keng: boshqa kompyuterda ham yiqilmasin). BAZA TOZALANADI — faqat sinov bazasi. */
const APP_URL = process.env.UNISTAY_TEST_DATABASE_URL;
const OWNER_URL = process.env.UNISTAY_TEST_MIGRATE_URL;
const ENV = ['UNISTAY_BACKEND', 'DATABASE_URL', 'STUDYQUEST_DEMO', 'UNISTAY_MODULES'];
const saved: Record<string, string | undefined> = {};
const COURSES = 300,
  LESSONS = 3000,
  BOOKS = 1000,
  NEWS = 200;

// takrorlanadigan «tasodif»: har safar bir xil katalog
let seed = 13;
const rnd = (n: number) => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed % n;
};
const WORDS = [
  ...new Set(
    Object.values(texts as unknown as Record<string, { slides: string[] }>).flatMap((t) =>
      t.slides.flatMap((s) => s.split(/[^\p{L}‘’']+/u).filter((w) => w.length > 3)),
    ),
  ),
];
const phrase = (n: number) => Array.from({ length: n }, () => WORDS[rnd(WORDS.length)]).join(' ');

describe.skipIf(!APP_URL || !OWNER_URL)('katta katalogda qidiruv tezligi', () => {
  const people: Record<string, Actor> = {};
  beforeAll(async () => {
    const t0 = performance.now();
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES = '+smart-search,+library,+services,+content,+announcements,+exam';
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
    for (const role of ['student', 'admin'] as const) {
      const id = 'u_' + role;
      await query(
        `insert into users (id, login, display_name, role, learner_type, data)
         values ($1, $1, $1, $2, 'independent', $3)`,
        [id, role, JSON.stringify({ id, name: id, role })],
      );
      people[role] = { id, name: id, role } as unknown as Actor;
    }
    const courses = Array.from({ length: COURSES }, (_, i) => ({
      id: 'k' + i,
      data: {
        id: 'k' + i,
        title: phrase(4),
        description: phrase(25),
        published: true,
        ownerId: 'u_boshqa',
        category: 'Sinov',
      },
    }));
    await query(
      `insert into documents (collection, id, data)
       select 'courses', x ->> 'id', x -> 'data' from jsonb_array_elements($1::jsonb) x`,
      [JSON.stringify(courses)],
    );
    for (let from = 0; from < LESSONS; from += 500)
      await query(
        `insert into lessons (id, course_id, title, position, published, data)
         select x ->> 'id', x ->> 'course', x -> 'data' ->> 'title', (x -> 'data' ->> 'order')::int, true, x -> 'data'
         from jsonb_array_elements($1::jsonb) x`,
        [
          JSON.stringify(
            Array.from({ length: 500 }, (_, j) => {
              const n = from + j,
                id = 'd' + n,
                course = 'k' + (n % COURSES);
              return {
                id,
                course,
                data: {
                  id,
                  courseId: course,
                  title: phrase(5),
                  order: Math.floor(n / COURSES),
                  published: true,
                  slides: Array.from({ length: 12 }, () => ({
                    title: phrase(4),
                    body: phrase(70) + (n === 1234 ? ' binafshatosh' : ''),
                  })),
                },
              };
            }),
          ),
        ],
      );
    // o'quvchi 12 ta kursga yozilgan (120 dars matni ochiq)
    await query(
      `insert into enrollments (id, user_id, course_id, data)
       select 'u_student_' || k, 'u_student', k, jsonb_build_object('id', 'u_student_' || k, 'userId', 'u_student', 'courseId', k)
       from unnest($1::text[]) k`,
      [Array.from({ length: 12 }, (_, i) => 'k' + (34 + i))],
    );
    const now = Date.now();
    await siteUpdate({
      library: Object.fromEntries(
        Array.from({ length: BOOKS }, (_, i) => [
          'kitob' + i,
          {
            kind: 'book',
            h: phrase(4),
            a: phrase(2),
            t: phrase(20),
            link: 'https://example.uz/' + i,
            at: now - i,
          },
        ]),
      ),
      news: Object.fromEntries(
        Array.from({ length: NEWS }, (_, i) => [
          'elon' + i,
          { h: phrase(4), t: phrase(40), at: now - i * 1000 },
        ]),
      ),
    });
    await query('analyze');
    console.info('tayyorlash', (performance.now() - t0).toFixed(0), 'ms');
  }, 60_000);
  afterAll(async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('answers quickly for a guest, a student and an administrator', async () => {
    const [size] = await query<{ mb: string }>(
      `select round(pg_total_relation_size('lessons') / 1048576.0, 1)::text as mb`,
    );
    const asks = [
      'biznes reja',
      'бизнес режа',
      'biznes reia',
      'binafshatosh',
      'mijoz muammosi',
      'zzqwx',
    ];
    const lines: string[] = [];
    const slow: Record<string, number> = {};
    for (const [name, a] of [
      ['guest', null],
      ['student', people.student],
      ['admin', people.admin],
    ] as const) {
      const t1 = performance.now();
      await search(a, { q: 'isitish', ui: 'uz' });
      console.info(name, 'birinchi', (performance.now() - t1).toFixed(0), 'ms');
      const times: number[] = [];
      for (let round = 0; round < 3; round++)
        for (const q of asks) {
          const t = performance.now();
          const r = await search(a, { q, ui: 'uz' });
          times.push(performance.now() - t);
          expect(r.failed, name).toBeUndefined();
          expect(r.hits.every((h) => !h.textMarks || h.text)).toBe(true);
          if (q === 'binafshatosh') expect(r.total, name).toBe(name === 'guest' ? 0 : 1);
        }
      times.sort((x, y) => x - y);
      slow[name] = times[Math.floor(times.length * 0.95)];
      lines.push(
        `${name}: o‘rtacha ${times[times.length >> 1].toFixed(0)} ms, 95% — ${slow[name].toFixed(0)} ms`,
      );
    }
    console.info(`darslar jadvali ${size.mb} MB · ` + lines.join(' · '));
    expect(crypto.randomUUID()).toBeTruthy();
    expect(slow.guest).toBeLessThan(3000);
    expect(slow.student).toBeLessThan(3000);
    expect(slow.admin).toBeLessThan(6000);
  }, 120_000);
});
