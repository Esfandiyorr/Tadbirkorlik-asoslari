import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { chooseGroup } from '@/lib/server/unistay/course-groups';
import { changeGroup } from '@/lib/server/unistay/accounts';
import { adminServices, manageServices } from '@/lib/server/services';
import { manageAnnouncements } from '@/lib/server/announce';
import {
  courseOpen,
  joinCourse,
  manageCourseAccess,
  openCourses,
} from '@/lib/server/course-access';
import { manageLibraryItems } from '@/lib/server/library';
import { manageLimits } from '@/lib/server/student-limits';
import { setLearnConfig } from '@/lib/server/learn-config';
import { askAct } from '@/lib/server/lesson-questions';
import { supportAct } from '@/lib/server/support';
import { setTopicMode } from '@/lib/server/topic-access';
import { siteUpdate } from '@/lib/server/site-content';
import { grantPremium } from '@/lib/server/premium';
import { repository } from '@/lib/server/repository';
import { Platform, withExtraCourses } from '@/lib/server/platform';
import { publishedCatalog } from '@/lib/server/search-store';
import { search, searchAllowed, type SearchSource } from '@/lib/server/search';
import { foldWord, tokens } from '@/lib/search-match';
import type { SearchAnswer, SearchHit } from '@/lib/search';
import { extraLessons, lessons } from '@/lib/seed';
import { ABOUT, BRAND, CONTACT, PARTNERS, TEAM } from '@/lib/info-pages';
import { LIBRARY_CATALOG } from '@/lib/library-catalog';
import texts from '@/lib/lesson-text.generated.json';
import banks from '@/lib/topic-quiz.generated.json';
import { migrate } from '../scripts/unistay-migrate.mjs';
import { POST as searchPost } from '@/app/api/search/route';
import { joinCourseRow } from './joined';

/* 🔎 13: bitta aqlli qidiruv mustaqil rejimda (PostgreSQL). Har odam faqat o'ziga ochiq narsani topadi: begona guruh
   e'loni, pullik dars matni, test javobi, nashr qilinmagan kurs, shaxsiy buyurtma va o'chiq modul natijada ham, sonda
   ham, taklifda ham chiqmaydi. Ma'lumotlar sun'iy. BAZA TOZALANADI — faqat sinov bazasi: UNISTAY_TEST_DATABASE_URL va
   UNISTAY_TEST_MIGRATE_URL. */
const broken = vi.hoisted(() => ({ library: false }));
vi.mock('@/lib/server/library', async (load) => {
  const real = await load<typeof import('@/lib/server/library')>();
  return {
    ...real,
    readLibrary: (a: Parameters<typeof real.readLibrary>[0]) =>
      broken.library ? Promise.reject(new Error('sinov uzilishi')) : real.readLibrary(a),
  };
});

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
const ALL =
  '+library,+services,+content,+announcements,+exam,+arena,+cms,+lesson-questions,+support,+my-cabinet,+teaching,+admin';
const ON = '+smart-search,' + ALL;
type Who = { id: string; token: string } | null;
const request = (who: Who, url: string, body?: unknown, headers: Record<string, string> = {}) =>
  new NextRequest(BASE + url, {
    ...(body === undefined ? {} : { method: 'POST', body: JSON.stringify(body) }),
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json', origin: BASE }),
      ...(who ? { cookie: SESSION_COOKIE + '=' + who.token } : {}),
      ...headers,
    },
  });
const post = (who: Who, body: unknown, headers?: Record<string, string>) =>
  searchPost(request(who, '/api/search', body, headers));
const find = async (who: Who, q: string, more: object = {}): Promise<SearchAnswer> => {
  const r = await post(who, { q, ui: 'uz', ...more });
  expect(r.status, q).toBe(200);
  return r.json();
};
const ids = (r: SearchAnswer) => r.hits.map((h) => h.id);
/** Hech qanday iz yo'q: natija ham, son ham, filtr ham. */
const nothing = { hits: [], total: 0, more: false, kinds: {}, langs: {}, states: {} };
const again = async (who: Who, id: string): Promise<SearchHit | null> =>
  (await (await post(who, { open: id, ui: 'uz' })).json()).hit;
const actorOf = (who: Who) => sessionActor(request(who, '/'));

async function account(name: string, role = 'student', group: string | null = null) {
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
  if (role !== 'student') {
    const a = await sessionActor(request({ id, token: s.token }, '/'));
    const setup = await beginSetup(id, name);
    await enableMfa(id, totp(base32Decode(setup.secret)));
    await markSessionMfa(a.sessionId);
  }
  return { id, token: s.token };
}
/** Faqat bitta darsning matnida uchraydigan so'z (nomlarda ham yo'q). */
function onlyIn(id: string) {
  const all = texts as unknown as Record<string, { slides: string[] }>;
  const words = (s: string) => tokens(s).map((t) => t.f);
  const other = new Set(
    Object.entries(all).flatMap(([k, v]) => (k === id ? [] : v.slides.flatMap(words))),
  );
  for (const l of [...lessons, ...extraLessons]) for (const w of words(l.title)) other.add(w);
  for (const w of words(JSON.stringify([LIBRARY_CATALOG, ABOUT, BRAND, CONTACT, PARTNERS, TEAM])))
    other.add(w);
  const rest = [...other];
  const word = all[id].slides
    .flatMap(words)
    .find((w) => /^[a-z]{9,14}$/.test(w) && !rest.some((o) => o.startsWith(w.slice(0, 4))));
  if (!word) throw new Error(id + ': noyob so‘z topilmadi');
  return word;
}

describe.skipIf(!APP_URL || !OWNER_URL)('bitta aqlli qidiruv (PostgreSQL)', () => {
  let admin: Who, ustoz: Who, boshqaUstoz: Who, bir: Who, ikki: Who, yangi: Who;
  const PRIVATE = 'Shaffoftulki';

  beforeAll(async () => {
    for (const k of ENV) saved[k] = process.env[k];
    process.env.UNISTAY_BACKEND = 'postgres';
    process.env.DATABASE_URL = APP_URL;
    process.env.PLATFORM_ACCESS_SECRET = 'sinov-kaliti-' + crypto.randomBytes(16).toString('hex');
    delete process.env.STUDYQUEST_DEMO;
    process.env.UNISTAY_MODULES = ON;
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
    resetLoginLimits();
    await query(`insert into groups (id, title) values ('SN-1', 'SN-1'), ('SN-2', 'SN-2')`);
    admin = await account('Boshqaruvchi', 'admin');
    ustoz = await account('Ustoz', 'teacher');
    boshqaUstoz = await account('Boshqaustoz', 'teacher');
    bir = await account('Bir', 'student', 'SN-1');
    ikki = await account('Ikki', 'student', 'SN-2');
    yangi = await account('Yangi');
    const boss = await actorOf(admin);
    await adminServices(boss, { op: 'show', shown: true });
    await adminServices(boss, { op: 'launch', open: true });
    await setLearnConfig(boss, { part: 'ask', mode: 'all' });
    for (const [h, extra] of [
      ['O‘qituvchi uchun qo‘llanma', { kind: 'guide', t: 'Guruh bilan ishlash tartibi' }],
      ['Biznes reja', { kind: 'textbook', a: 'Sinov muallifi', language: 'uz' }],
      ['Бизнес-план за один день', { kind: 'textbook', language: 'ru' }],
      ['Yopiq to‘plam', { kind: 'textbook', access: 'premium', t: 'Ichida: oltinqirgoq usuli' }],
      ['Qoralama kitob', { kind: 'textbook', state: 'draft' }],
    ] as const)
      await manageLibraryItems(boss, {
        op: 'add',
        link: 'https://example.uz/' + crypto.randomBytes(3).toString('hex'),
        h,
        state: 'published',
        ...extra,
      });
  });
  beforeEach(() => {
    broken.library = false;
    process.env.UNISTAY_MODULES = ON;
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(async () => {
    (globalThis as { studyquestRepository?: unknown }).studyquestRepository = undefined;
    await closePool();
    for (const k of ENV)
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
  });

  it('stays closed until switched on and refuses foreign or malformed requests', async () => {
    process.env.UNISTAY_MODULES = ALL;
    const shut = await post(bir, { q: 'biznes', ui: 'uz' });
    expect(shut.status).toBe(404);
    expect(await shut.json()).toMatchObject({ code: 'MODULE_DISABLED' });
    process.env.UNISTAY_MODULES = ON;
    const ok = await post(null, { q: 'biznes', ui: 'uz' });
    expect(ok.status).toBe(200);
    expect(ok.headers.get('cache-control')).toBe('private, no-store');
    expect(
      (await post(bir, { q: 'a', ui: 'uz' }, { origin: 'https://boshqa.example' })).status,
    ).toBe(403);
    for (const bad of [
      { q: 'x'.repeat(200), ui: 'uz' },
      { q: 'biznes', ui: 'de' },
      { q: 'biznes', ui: 'uz', user: 'u_boshqa' },
      { q: 'biznes', ui: 'uz', role: 'admin' },
      { q: 'biznes', ui: 'uz', from: -1 },
      { open: '../../etc', ui: 'uz' },
    ])
      expect((await post(bir, bad)).status, JSON.stringify(bad)).toBe(400);
    expect(await find(bir, ' . ')).toEqual(nothing);
  });

  it('understands «biznes reja» and «o‘qituvchi» in Latin, Cyrillic and with a typo', async () => {
    const want = ids(await find(bir, 'biznes reja'));
    // aynan shu nomlilar (xizmat va kitob) — birinchi, nomida shu ibora bor mavzu — keyin
    expect(want.slice(0, 3).map((x) => x.split(':')[0])).toEqual(['service', 'book', 'lesson']);
    expect(want[2]).toBe('lesson:m14');
    for (const q of ['бизнес режа', 'BIZNES  REJA', 'biznes reia', 'biznesreja'])
      expect(ids(await find(bir, q)).slice(0, 4), q).toContain('lesson:m14');
    for (const q of ['O‘qituvchi', "o'qituvchi", 'ўқитувчи', 'oqituvchi', 'oqtuvchi'])
      expect(ids(await find(bir, q, { kind: 'guide' })), q).toHaveLength(1);
    const cyr = await find(bir, 'бизнес режа');
    const [, book] = cyr.hits;
    expect(book.title).toBe('Biznes reja');
    expect(book.marks!.map(([s, e]) => book.title.slice(s, e))).toEqual(['Biznes', 'reja']);
  });

  it('reads the same published catalogue as the site itself', async () => {
    const site = await new Platform(await repository()).publicData();
    const own = await publishedCatalog();
    const sorted = (x: { id: string }[]) => x.map((v) => v.id).sort();
    expect(sorted(own.lessons as { id: string }[])).toEqual(
      sorted(
        (site.lessons as unknown as { id: string; courseId: string }[]).filter(
          (l) => l.courseId !== 'restoran',
        ),
      ),
    );
    expect(sorted(own.quizzes as { id: string }[])).toEqual(
      sorted(site.quizzes as { id: string }[]),
    );
  });

  it('shows an announcement only to its audience, until it is withdrawn', async () => {
    const boss = await actorOf(admin);
    const v = (await manageAnnouncements(boss, {
      op: 'add',
      h: 'Kumushqayiq uchrashuvi',
      t: 'Birinchi guruh uchun yig‘ilish',
      aud: { kind: 'group', id: 'SN-1' },
      publish: true,
    })) as { id: string; items: { id: string; v: number }[] };
    const seen = await find(bir, 'kumushqayiq');
    expect(ids(seen)).toEqual(['news:' + v.id]);
    expect(seen.hits[0]).toMatchObject({ kind: 'news', href: '#yangiliklar/' + v.id });
    for (const [who, name] of [
      [ikki, 'ikki'],
      [yangi, 'yangi'],
      [ustoz, 'ustoz'],
      [boshqaUstoz, 'boshqa ustoz'],
      [null, 'mehmon'],
    ] as const) {
      for (const q of ['kumushqayiq', 'кумушқайиқ', 'kumushqayiq uchrashuvi', 'kumushqayq'])
        expect(await find(who, q), name + ' ' + q).toEqual(nothing);
      expect(await again(who, 'news:' + v.id), name).toBeNull();
    }
    const item = v.items.find((x) => x.id === v.id)!;
    await manageAnnouncements(boss, { op: 'state', id: v.id, v: item.v, to: 'off' });
    expect(await find(bir, 'kumushqayiq')).toEqual(nothing);
    expect(await again(bir, 'news:' + v.id)).toBeNull();
  });

  /** Ro'yxat uchun bitta o'qishli qoida (openCourses) — har kurs uchun alohida courseOpen bilan bir xil. */
  const sameRule = async () => {
    const { courses } = withExtraCourses(await publishedCatalog(), 'admin') as unknown as {
      courses: { id: string; ownerId?: string }[];
    };
    expect(courses.length).toBeGreaterThan(1);
    const seen: Record<string, string[]> = {};
    for (const [name, who] of Object.entries({ admin, ustoz, boshqaUstoz, bir, ikki, yangi })) {
      const a = await actorOf(who);
      const one: string[] = [];
      for (const c of courses) if (await courseOpen(a, c.id)) one.push(c.id);
      expect([...(await openCourses(a, courses))].sort(), name).toEqual(one.sort());
      seen[name] = one;
    }
    return seen;
  };

  it('gives a paid lesson by its name only, and its text the moment access is granted', async () => {
    const word = onlyIn('r3'),
      title = extraLessons.find((l) => l.id === 'r3')!.title;
    const boss = await actorOf(admin);
    for (const who of [bir, ikki, null]) {
      expect(await find(who, word)).toEqual(nothing);
      const [hit] = (await find(who, title)).hits;
      expect(hit).toMatchObject({ id: 'lesson:r3', state: 'locked', href: '#course/restoran' });
      expect(hit).not.toHaveProperty('text');
      expect(hit).not.toHaveProperty('slide');
    }
    await manageCourseAccess(boss, {
      op: 'grantUser',
      course: 'restoran',
      uid: bir!.id,
      name: 'Bir',
    });
    const rule = await sameRule();
    expect(rule.bir).toContain('restoran');
    expect(rule.ikki).not.toContain('restoran');
    const open = await find(bir, word);
    expect(open.hits[0]).toMatchObject({ id: 'lesson:r3', state: 'open' });
    expect(open.hits[0].href).toMatch(/^#lesson\/r3\/\d+$/);
    expect(foldWord(open.hits[0].text!.slice(...open.hits[0].textMarks![0]))).toContain(word);
    expect(await find(ikki, word)).toEqual(nothing);
    // huquq olib qo'yildi: eski natija bosilganda ham faqat kurs sahifasi
    await manageCourseAccess(boss, { op: 'revoke', course: 'restoran', uid: bir!.id });
    expect(await find(bir, word)).toEqual(nothing);
    expect(await again(bir, 'lesson:r3')).toMatchObject({
      state: 'locked',
      why: 'paid',
      href: '#course/restoran',
    });
  });

  it('opens the text of a topic only after joining and only while the topic is open', async () => {
    const word = onlyIn('m1'),
      later = onlyIn('m8');
    expect((await find(bir, word)).hits[0]).toMatchObject({ id: 'lesson:m1', state: 'open' });
    // m8 hali ochilmagan: nomi chiqadi, matni topilmaydi
    expect(await find(bir, later)).toEqual(nothing);
    expect(await again(bir, 'lesson:m8')).toMatchObject({ state: 'locked', why: 'closed' });
    await setTopicMode({ topic: 'm8', mode: 'read' });
    expect((await find(bir, later)).hits[0]).toMatchObject({ id: 'lesson:m8' });
    await setTopicMode({ topic: 'm8', mode: 'lock' });
    expect(await find(bir, later)).toEqual(nothing);
    // kursga qo'shilmagan odam va mehmon
    for (const who of [yangi, null]) expect(await find(who, word)).toEqual(nothing);
    expect(await again(yangi, 'lesson:m1')).toMatchObject({ state: 'locked', why: 'join' });
    expect(await again(null, 'lesson:m1')).toMatchObject({ state: 'locked', why: 'signed' });
    await chooseGroup(await actorOf(yangi), '');
    expect((await find(yangi, word)).hits[0]).toMatchObject({ id: 'lesson:m1' });
  });

  it('never returns a test question or an answer, not even to an administrator', async () => {
    const all = banks as unknown as Record<string, { q: string; a?: string[]; o?: string[] }[]>;
    const slides = JSON.stringify(texts);
    for (const id of ['m1', 'm7', 'r1'].filter((k) => all[k]))
      for (const x of all[id].slice(0, 4))
        for (const phrase of [x.q, ...(x.a || x.o || [])]) {
          if (slides.includes(phrase)) continue;
          for (const who of [admin, bir]) {
            const r = await find(who, phrase.slice(0, 80));
            expect(JSON.stringify(r), phrase).not.toContain(phrase);
            expect(r.hits.every((h) => h.kind !== 'test' || !h.text)).toBe(true);
          }
        }
    // test natijasi: faqat nomi va boshlanadigan joyi
    const [test] = (await find(bir, '1-mavzu testi', { kind: 'test' })).hits;
    expect(test).toMatchObject({ id: 'test:m1', kind: 'test' });
    expect(Object.keys(test)).not.toEqual(expect.arrayContaining(['text']));
    // savolga kiritilgan maxfiy matn ham chiqmaydi
    const repo = await repository();
    await repo.transaction(async (tx) => {
      const q = (await tx.list('quizzes'))[0];
      tx.set('quizzes', String(q.id), { ...q, questions: [{ id: 'x', prompt: PRIVATE }] });
    });
    for (const who of [admin, ustoz, bir]) expect(await find(who, PRIVATE)).toEqual(nothing);
  });

  it('hides an unpublished course, and opens a new one by name first and by text after joining', async () => {
    const repo = await repository();
    const id = 'zumrad-kurs',
      made = { id: 'zumrad-dars' };
    const save = (course: object, lesson: object) =>
      repo.transaction(async (tx) => {
        tx.set('courses', id, {
          id,
          title: 'Zumradqoya kursi',
          description: 'Sinov tavsifi',
          ownerId: ustoz!.id,
          difficulty: 'Boshlang‘ich',
          category: 'Sinov',
          ...course,
        });
        tx.set('modules', 'zumrad-bolim', {
          id: 'zumrad-bolim',
          courseId: id,
          title: 'Birinchi bo‘lim',
          order: 0,
        });
        tx.set('lessons', made.id, {
          id: made.id,
          courseId: id,
          moduleId: 'zumrad-bolim',
          title: 'Zumradqoya darsi',
          order: 0,
          minSeconds: 30,
          slides: [
            { title: 'Kirish', body: 'Salom' },
            { title: 'Asosiy', body: 'Bu yerda binafshatosh haqida gapiriladi.' },
          ],
          ...lesson,
        });
      });
    await save({ published: false }, { published: true });
    for (const who of [admin, ustoz, boshqaUstoz, bir, null])
      for (const q of ['zumradqoya', 'binafshatosh', 'zumradqoy'])
        expect(await find(who, q), q).toEqual(nothing);
    await save({ published: true }, { published: true });
    expect(ids(await find(bir, 'zumradqoya')).sort()).toEqual([
      'course:' + id,
      'lesson:' + made.id,
    ]);
    // bepul kurs: hali kurs ichida tanlov qilmagan odam matnidan topolmaydi
    expect(await find(bir, 'binafshatosh')).toEqual(nothing);
    expect(await find(null, 'binafshatosh')).toEqual(nothing);
    await joinCourse(await actorOf(bir), '', id);
    expect((await find(bir, 'бинафшатош')).hits[0]).toMatchObject({
      id: 'lesson:' + made.id,
      slide: 2,
    });
    expect(await find(ikki, 'binafshatosh')).toEqual(nothing);
    const rule = await sameRule();
    expect([rule.ustoz, rule.bir].every((x) => x.includes(id))).toBe(true);
    expect([rule.boshqaUstoz, rule.ikki, rule.yangi].some((x) => x.includes(id))).toBe(false);
    // dars qoralamaga qaytarildi — yozilgan odamga ham ko'rinmaydi
    await save({ published: true }, { published: false });
    expect(await find(bir, 'binafshatosh')).toEqual(nothing);
    expect(await again(bir, 'lesson:' + made.id)).toBeNull();
    await save({ published: false }, { published: false });
    expect(await find(bir, 'zumradqoya')).toEqual(nothing);
  });

  it('keeps private orders, questions and messages out of the search, for staff too', async () => {
    const me = await actorOf(bir);
    const text = 'Sinov uchun yetarli uzun matn ' + PRIVATE;
    await manageServices(me, {
      op: 'order',
      kind: 'taqdimot',
      title: PRIVATE + ' buyurtmasi',
      text,
      due: '2099-01-15',
    });
    await askAct(me, { op: 'ask', lesson: 'm1', text, rid: 'qidiruv0001' });
    await supportAct(me, 'send', { text });
    // uchala yozuv ham haqiqatan bazada turibdi
    const stored = await query<{ t: string }>(`select data::text as t from documents`);
    expect(
      stored
        .map((r) => r.t)
        .join('')
        .split(PRIVATE).length,
    ).toBeGreaterThan(3);
    for (const who of [bir, ikki, ustoz, admin, null])
      expect(await find(who, PRIVATE)).toEqual(nothing);
  });

  it('leaves no trace of a module that is switched off', async () => {
    const kinds = async (off = '') => {
      process.env.UNISTAY_MODULES =
        '+smart-search,' +
        ALL.split(',')
          .filter((m) => m !== off)
          .join(',');
      const out = new Set<string>();
      for (const q of [
        'taqdimot',
        'biznes',
        'kutubxona',
        'xizmat',
        'yakuniy test',
        'arena',
        'yangiliklar',
      ]) {
        const r = await find(admin, q);
        for (const k of Object.keys(r.kinds)) out.add(k);
        for (const h of r.hits) out.add(h.id);
      }
      return out;
    };
    const full = await kinds();
    for (const k of ['service', 'book', 'page:library', 'page:services', 'page:arena', 'test:exam'])
      expect(full.has(k), k).toBe(true);
    const noServices = await kinds('+services');
    for (const k of ['service', 'page:services', 'page:orders'])
      expect(noServices.has(k), k).toBe(false);
    const noLibrary = await kinds('+library');
    for (const k of ['book', 'guide', 'page:library']) expect(noLibrary.has(k), k).toBe(false);
    expect((await kinds('+arena')).has('page:arena')).toBe(false);
    expect((await kinds('+exam')).has('test:exam')).toBe(false);
    expect((await kinds('+content')).has('page:news')).toBe(false);
    // xizmatlar bo'limi vaqtincha yopilgan
    process.env.UNISTAY_MODULES = ON;
    const boss = await actorOf(admin);
    await adminServices(boss, { op: 'show', shown: false });
    expect((await find(bir, 'taqdimot')).kinds).not.toHaveProperty('service');
    await adminServices(boss, { op: 'show', shown: true });
    expect((await find(bir, 'taqdimot')).kinds).toHaveProperty('service');
    // Play Market ilovasida pullik xizmat yo'q
    expect((await find(bir, 'taqdimot', { play: true })).kinds).not.toHaveProperty('service');
  });

  it('follows a section closed for a group', async () => {
    const boss = await actorOf(admin);
    await manageLimits(boss, { op: 'set', scope: 'g', key: 'SN-1', f: { library: false } });
    const shut = await find(bir, 'biznes reja');
    expect(shut.kinds).not.toHaveProperty('book');
    expect((await find(ikki, 'biznes reja')).kinds).toHaveProperty('book');
    await manageLimits(boss, { op: 'set', scope: 'g', key: 'SN-1', f: { lessons: false } });
    const none = await find(bir, 'biznes reja');
    for (const k of ['lesson', 'course', 'test']) expect(none.kinds).not.toHaveProperty(k);
    await manageLimits(boss, { op: 'set', scope: 'g', key: 'SN-1', f: { arena: false } });
  });

  it('shows a premium book by its name until the subscription starts', async () => {
    expect(await find(bir, 'oltinqirgoq')).toEqual(nothing);
    expect((await find(bir, 'yopiq to‘plam')).hits[0]).toMatchObject({
      kind: 'book',
      state: 'locked',
      why: 'premium',
    });
    expect(await find(bir, 'qoralama kitob', { kind: 'book' })).toMatchObject({ total: 0 });
    const a = await actorOf(bir);
    await grantPremium(a.id, a.name, 'SN-1', Date.now() + 86400000, 'Sinov');
    expect((await find(bir, 'oltinqirgoq')).hits[0]).toMatchObject({ kind: 'book', state: 'open' });
    expect(await find(ikki, 'oltinqirgoq')).toEqual(nothing);
  });

  it('reads the price from the database every time', async () => {
    const price = async () => (await find(bir, 'taqdimot', { kind: 'service' })).hits[0].price;
    await siteUpdate({ 'serviceCatalog/taqdimot/price': { mode: 'fixed', amount: 50000 } });
    expect(await price()).toMatch(/50\D?000/);
    await siteUpdate({ 'serviceCatalog/taqdimot/price': { mode: 'fixed', amount: 75000 } });
    expect(await price()).toMatch(/75\D?000/);
    expect((await again(bir, 'service:taqdimot'))!.price).toMatch(/75\D?000/);
    await siteUpdate({ 'serviceCatalog/taqdimot/state': 'archived' });
    expect(await again(bir, 'service:taqdimot')).toBeNull();
    await siteUpdate({ 'serviceCatalog/taqdimot/state': null });
  });

  it('filters by type, language and state, and pages without repeats', async () => {
    const all = await find(bir, 'biznes');
    expect(all.total).toBeGreaterThan(8);
    expect(all.more).toBe(true);
    const seen = new Set<string>();
    for (let from = 0; from < all.total; from += 8)
      for (const id of ids(await find(bir, 'biznes', { from }))) {
        expect(seen.has(id), id).toBe(false);
        seen.add(id);
      }
    expect(seen.size).toBe(all.total);
    expect(Object.values(all.kinds).reduce((n, v) => n + v!, 0)).toBe(all.total);
    for (const kind of Object.keys(all.kinds)) {
      const part = await find(bir, 'biznes', { kind });
      expect(part.total, kind).toBe(all.kinds[kind as 'book']);
      expect(part.hits.every((h) => h.kind === kind)).toBe(true);
    }
    const ru = await find(bir, 'biznes plan', { lang: 'ru' });
    expect(ru.hits.map((h) => h.title)).toContain('Бизнес-план за один день');
    expect(ru.hits.some((h) => h.kind === 'lesson')).toBe(false);
    const locked = await find(bir, 'biznes', { state: 'locked' });
    expect(locked.total).toBe(all.states.locked);
    expect(locked.hits.every((h) => h.state === 'locked')).toBe(true);
    const open = await find(bir, 'biznes', { state: 'open' });
    expect(open.total + locked.total).toBe(all.total);
  });

  it('says which part could not be read instead of showing zero', async () => {
    broken.library = true;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = await find(bir, 'biznes maxfiysorov');
    const more = await find(bir, 'biznes');
    expect(more.failed?.sort()).toEqual(['book', 'guide']);
    expect(more.total).toBeGreaterThan(0);
    expect(r.failed?.sort()).toEqual(['book', 'guide']);
    // qidirilgan so'z jurnalga yozilmaydi
    expect(log).toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/maxfiysorov|biznes/i);
  });

  it('does not write the searched words anywhere', async () => {
    const word = 'izqoldirmasin' + crypto.randomBytes(3).toString('hex');
    await find(bir, word);
    await find(null, word);
    const tables = await query<{ tablename: string }>(
      `select tablename from pg_tables where schemaname = 'public'`,
    );
    for (const { tablename } of tables) {
      const [row] = await query<{ n: string }>(
        `select count(*) as n from "${tablename}" x where x::text ilike $1`,
        ['%' + word + '%'],
      );
      expect(Number(row.n), tablename).toBe(0);
    }
  });

  it('lets a later module plug in its own source, behind its own switch', async () => {
    const market: SearchSource = {
      kind: 'service',
      module: 'marketplace',
      docs: async (c) => [
        {
          id: 'service:sinov',
          kind: 'service',
          title: 'Yangi modul e’loni',
          state: c.a ? 'open' : 'locked',
          href: '#home',
          parts: [{ text: 'Ichidagi qimmatbahosir matni' }],
        },
      ],
    };
    const a = await actorOf(bir);
    const ask = (who: typeof a | null, q: string) => search(who, { q, ui: 'uz' }, [market]);
    expect(await ask(a, 'yangi modul')).toEqual(nothing);
    process.env.UNISTAY_MODULES = ON + ',+marketplace';
    expect((await ask(a, 'qimmatbahosir')).hits[0]).toMatchObject({ id: 'service:sinov' });
    expect(await ask(null, 'qimmatbahosir')).toEqual(nothing);
    expect((await ask(null, 'yangi modul')).total).toBe(1);
  });

  it('follows a change of group at once', async () => {
    const boss = await actorOf(admin);
    const v = (await manageAnnouncements(boss, {
      op: 'add',
      h: 'Oltinbaliq safari',
      t: 'Ikkinchi guruh uchun',
      aud: { kind: 'group', id: 'SN-2' },
      publish: true,
    })) as { id: string };
    expect((await find(ikki, 'oltinbaliq')).total).toBe(1);
    await changeGroup(boss, ikki!.id, 'SN-1', 'Sinov: guruh almashdi');
    expect(await find(ikki, 'oltinbaliq')).toEqual(nothing);
    expect(await again(ikki, 'news:' + v.id)).toBeNull();
  });

  it('limits a flood of requests per person, not per question', () => {
    const now = Date.now();
    for (let i = 0; i < 120; i++) expect(searchAllowed('u:sinov', 120, now)).toBe(true);
    expect(searchAllowed('u:sinov', 120, now)).toBe(false);
    expect(searchAllowed('u:boshqa', 120, now)).toBe(true);
    expect(searchAllowed('u:sinov', 120, now + 61_000)).toBe(true);
  });
});
