import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { anonymize } from '@/lib/server/unistay/accounts';
import { query } from '@/lib/server/unistay/db';
import { homeMine } from '@/lib/server/home-facts';
import { repository } from '@/lib/server/repository';
import { course, lessons as seedLessons } from '@/lib/seed';
import {
  EMPTY_ITEM,
  EMPTY_PASSPORT,
  SHARE_TOKEN,
  newPick,
  newSetup,
  type ItemKind,
  type PassportView,
  type Pick,
} from '@/lib/passport';
import { QUESTIONS } from '@/lib/answers';
import { GET as passGet, POST as passPost } from '@/app/api/passport/route';
import { GET as deskGet, POST as deskPost } from '@/app/api/passport/desk/route';
import { GET as examGet, POST as examPost } from '@/app/api/exam/route';
import { GET as grantsGet } from '@/app/api/grants/route';
import { GET as noticesGet } from '@/app/api/notices/route';
import { GET as cabinetGet } from '@/app/api/cabinet/route';
import { POST as searchPost } from '@/app/api/search/route';
import { APP_URL, BASE, OWNER_URL, account, call, start, stop, type Person } from './commerce-app';
import { dense, pdfPages } from './fixtures/pdf';

/* 🪪 19: yutuqlar pasporti, CV va havola — haqiqiy PostgreSQL va API, sun'iy hisoblar. */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const run = APP_URL && OWNER_URL ? describe : describe.skip;
const API = '/api/passport';
const act = (p: Person | null, body: unknown) => call(passPost, p, API, body);
const get = (p: Person | null, q = '') => call(passGet, p, API + q);
const mine = async (p: Person) => (await get(p)).json as PassportView;
const done = async (p: Person, body: unknown) => {
  const r = await act(p, body);
  expect(r.status, r.text).toBe(200);
  return r.json as PassportView;
};
const add = async (p: Person, kind: ItemKind, title: string, over = {}) => {
  const v = await done(p, {
    op: 'item',
    id: null,
    v: 0,
    kind,
    data: { ...EMPTY_ITEM, title, ...over },
  });
  return v.items.find((i) => i.data.title === title)!;
};
/** Mehmon so'rovi: kalit sarlavhada, cookie yo'q. */
async function visit(token: string) {
  const r = await passGet(
    new NextRequest(BASE + API + '?view=public', { headers: { 'x-share': token } }),
  );
  return { status: r.status, headers: r.headers, text: await r.text() };
}
const onlyOf = (v: PassportView, ...keys: string[]): Pick => {
  const p = newPick(v);
  return { ...p, sections: p.sections.map((s) => ({ ...s, on: keys.includes(s.key) })) };
};
async function share(p: Person, pick: Pick, days = 0, v: number | null = null) {
  const pre = await act(p, { op: 'preview', pick });
  expect(pre.status, pre.text).toBe(200);
  return act(p, { op: 'share', v, pick, days, sign: pre.json.sign });
}
const notices = async (p: Person) =>
  (await call(noticesGet, p, '/api/notices')).json.list as { title: string; url: string }[];

run('19: yutuqlar pasporti (PostgreSQL)', () => {
  let admin: Person, staff: Person, anvar: Person, malika: Person;
  beforeAll(async () => {
    await start('+passport,+exam,+grant-ai,+admin-tasks,+staff-duties,+my-cabinet,+smart-search');
    admin = await account('Sinov Administrator', 'admin');
    staff = await account('Sinov Xodim', 'moderator');
    anvar = await account('Anvar Sinovov');
    malika = await account('Malika Sinovova', 'student', { group: 'SN-777' });
  });
  afterAll(stop);

  it('modul o‘chiq bo‘lsa API umuman ochilmaydi, havola ham', async () => {
    const on = process.env.UNISTAY_MODULES;
    process.env.UNISTAY_MODULES = '+admin-tasks';
    try {
      for (const p of [null, anvar, admin]) {
        const r = await get(p);
        expect([r.status, r.json.code]).toEqual([404, 'MODULE_DISABLED']);
        expect((await act(p, { op: 'close' })).status).toBe(404);
        expect((await call(deskGet, p, API + '/desk')).json.code).toBe('MODULE_DISABLED');
        expect((await call(deskPost, p, API + '/desk', {})).status).toBe(404);
      }
      expect((await visit('A'.repeat(43))).status).toBe(404);
    } finally {
      process.env.UNISTAY_MODULES = on;
    }
    expect((await get(null)).status).toBe(401);
  });

  it('kursi yo‘q odam yozuvlarini qo‘shadi va CV’ni PDF qiladi; aloqa ma’lumoti o‘zi yoqmaguncha chiqmaydi', async () => {
    const empty = await mine(anvar);
    expect(empty).toMatchObject({ items: [], certs: [], courses: [], learning: null, lost: [] });
    expect(
      (await homeMine({ id: anvar.id, uid: anvar.id, role: 'student', name: anvar.name } as never))
        .passport,
    ).toBeUndefined();
    await done(anvar, {
      op: 'profile',
      v: 0,
      data: {
        ...EMPTY_PASSPORT,
        name: 'Anvar‑Shukrullo Ғайратов O‘g‘li',
        headline: 'Sotuvchi-maslahatchi',
        about: 'Savdo sohasida ikki yil ishlaganman.',
        phone: '+998 00 000 00 01',
        email: 'anvar@example.uz',
      },
    });
    await add(anvar, 'job', 'Sotuvchi', { org: 'Namuna do‘kon', from: '2024-01', now: true });
    await add(anvar, 'skill', 'Excel', { level: 'good' });
    await add(anvar, 'volunteer', 'Tarjimon', { org: 'Sinov tadbiri', from: '2025' });
    await add(anvar, 'language', 'Ingliz tili', { level: 'B2' });
    // turga tegishli bo'lmagan maydon saqlanmaydi
    const doc = await add(anvar, 'document', 'Tashqi guvohnoma', { level: 'C2', now: true });
    expect(doc.data).toMatchObject({ level: '', now: false });
    const v = await mine(anvar);
    const setup = newSetup(v, 'job', 'uz');
    const pdf = await act(anvar, { op: 'pdf', setup });
    expect([pdf.status, pdf.type]).toEqual([200, 'application/pdf']);
    const text = dense((await pdfPages(pdf.body)).join(''));
    for (const x of ['Ғайратов', 'Sotuvchi', 'Namunado‘kon', 'Excel—yaxshi', 'Tashqiguvohnoma'])
      expect(text).toContain(x);
    // yashirin turgan narsalar: telefon, e-pochta, login, ichki belgi; o'chiq bo'lim (volontyorlik)
    for (const x of ['+998', 'example.uz', 'sinov.', anvar.id, 'Tarjimon'])
      expect(text).not.toContain(x);
    // bosh sahifa va kabinet: foiz
    const fact = await homeMine({
      id: anvar.id,
      uid: anvar.id,
      role: 'student',
      name: anvar.name,
    } as never);
    // 5 ta banddan 3 tasi (o'zi haqida, aloqa, tajriba) bor, 13 ta savol javobsiz
    expect(fact.passport).toBe(17);
    const cab = await call(cabinetGet, anvar, '/api/cabinet');
    expect(cab.json.passport).toEqual({
      ok: true,
      v: { percent: fact.passport, left: 13 },
    });
  });

  it('noto‘g‘ri kiritilgan ma’lumot rad etiladi, eski oynadagi saqlash yangisini bosib ketmaydi', async () => {
    const bad = async (data: object, kind: ItemKind = 'job') =>
      (
        await act(malika, {
          op: 'item',
          id: null,
          v: 0,
          kind,
          data: { ...EMPTY_ITEM, title: 'Sinov', ...data },
        })
      ).status;
    expect(await bad({ link: 'javascript:alert(1)' })).toBe(400);
    expect(await bad({ from: '2024', to: '2023' })).toBe(400);
    expect(await bad({ to: '2023' })).toBe(400);
    expect(await bad({ from: '2024-13' })).toBe(400);
    expect(await bad({ title: ' ' })).toBe(400);
    expect(await bad({ begona: 1 })).toBe(400);
    const i = await add(malika, 'job', 'Yordamchi');
    const edit = (v: number, title: string) =>
      act(malika, { op: 'item', id: i.id, v, kind: 'job', data: { ...EMPTY_ITEM, title } });
    expect((await edit(i.v, 'Katta yordamchi')).status).toBe(200);
    const late = await edit(i.v, 'Eski oyna');
    expect([late.status, late.json.code]).toEqual([409, 'STALE']);
    expect((await mine(malika)).items[0].data.title).toBe('Katta yordamchi');
  });

  const answer = (p: Person | null, key: string, value: unknown, text?: string) =>
    act(p, { op: 'answer', key, value, ...(text === undefined ? {} : { text }) });
  const read = (p: Person | null, q = '') => call(deskGet, p, API + '/desk' + q);
  const desk = async (q = '') => {
    const r = await read(admin, q);
    expect(r.status, r.text).toBe(200);
    return r.json;
  };
  const manage = (p: Person | null, body: unknown) => call(deskPost, p, API + '/desk', body);
  const logged = (action: string) =>
    query<{ actor_id: string; target: string; meta: object }>(
      'select actor_id, target, meta from audit_log where action = $1 order by id',
      [action],
    );
  const IDEA = 'Maktab uchun kutubxona ilovasi';

  it('savollar: rozilik bo‘lmasa javob saqlanmaydi; har javob alohida saqlanadi, o‘zgaradi va o‘chadi', async () => {
    const first = await mine(malika);
    expect(first).toMatchObject({ answers: {}, texts: {}, agreed: null });
    expect(first.questions.map((q) => q.id)).toEqual([...QUESTIONS]);
    const early = await answer(malika, 'time', '5');
    expect([early.status, early.json.code]).toEqual([409, 'CONSENT']);
    expect(await query('select 1 from passport_answers')).toHaveLength(0);
    const at = (await done(malika, { op: 'agree' })).agreed;
    expect(at).toBeGreaterThan(Date.now() - 60_000);
    // qayta bosilsa rozilik vaqti o'zgarmaydi
    expect((await done(malika, { op: 'agree' })).agreed).toBe(at);
    expect(await logged('passport.agreed')).toEqual([
      { actor_id: malika.id, target: malika.id, meta: {} },
    ]);

    await done(malika, { op: 'answer', key: 'goals', value: ['grant', 'business'] });
    await done(malika, { op: 'answer', key: 'level', value: 'bachelor' });
    await done(malika, { op: 'answer', key: 'gpa', value: { value: 4.6, scale: '5' } });
    await done(malika, {
      op: 'answer',
      key: 'langs',
      value: [{ lang: 'en', level: 'B2', test: 'ielts', score: 6.5 }],
    });
    // ikki oynadan bir vaqtda berilgan javoblar bir-birini o'chirmaydi
    const both = await Promise.all([
      answer(malika, 'time', '5'),
      answer(malika, 'idea', '  Maktab uchun\u0000kutubxona ilovasi  '),
    ]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    // «Boshqa, o'zim yozaman»: matnsiz o'tmaydi
    expect((await answer(malika, 'block', ['time', 'other'])).status).toBe(400);
    expect((await answer(malika, 'block', ['time', 'other'], '   ')).status).toBe(400);
    expect((await answer(malika, 'block', ['time', 'other'], 'x'.repeat(201))).status).toBe(400);
    expect((await answer(malika, 'block', ['time', 'other'], ' Uyda internet yo‘q ')).status).toBe(
      200,
    );
    const v = await mine(malika);
    expect(v.answers).toEqual({
      goals: ['grant', 'business'],
      level: 'bachelor',
      gpa: { value: 4.6, scale: '5' },
      langs: [{ lang: 'en', level: 'B2', test: 'ielts', score: 6.5 }],
      time: '5',
      idea: IDEA,
      block: ['time', 'other'],
    });
    expect(v.texts).toEqual({ block: 'Uyda internet yo‘q' });
    // noto'g'ri javob saqlanmaydi, eskisi joyida qoladi
    for (const [k, x] of [
      ['goals', ['begona']],
      ['goals', ['grant', 'abroad', 'job', 'skill']],
      ['gpa', { value: 9, scale: '5' }],
      ['idea', 'x'.repeat(1001)],
      ['idea', '   '],
      ['level', undefined],
    ] as const)
      expect((await answer(malika, k, x)).status, k).toBe(400);
    expect((await answer(malika, 'jins', 'x')).status).toBe(409);
    expect((await mine(malika)).answers).toEqual(v.answers);
    expect((await answer(null, 'time', '5')).status).toBe(401);
    // o'z sahifasi API'sida hech kim boshqaning javobini olmaydi — administrator ham
    for (const p of [anvar, staff, admin]) {
      const r = await get(p);
      expect(r.json.answers).toEqual({});
      expect(r.text).not.toContain(IDEA);
    }
    const cv = await act(malika, { op: 'pdf', setup: newSetup(v, 'grant', 'uz') });
    expect(dense((await pdfPages(cv.body)).join(''))).not.toMatch(
      /kutubxona|internet|IELTS|4[.,]6/,
    );
    // kabinet: qolgan savollar soni
    const cab = await call(cabinetGet, malika, '/api/cabinet');
    expect(cab.json.passport.v.left).toBe(7);
    // grantlar: moslik oynasi javoblar bilan ochiladi, lekin rozilik berilmaguncha hech narsa saqlanmaydi
    const list = await call(grantsGet, malika, '/api/grants');
    expect(list.json.profile).toBeNull();
    expect(list.json.hint).toMatchObject({ level: 'bachelor', gpa: { value: 4.6, scale: '5' } });
    expect(await query('select 1 from grant_profiles')).toHaveLength(0);
    expect((await call(grantsGet, anvar, '/api/grants')).json.hint).toBeUndefined();
  });

  it('administrator javoblarni o‘qiydi: faqat rozilik berilgani, faqat admin va 2FA bilan, har ochish jurnalda', async () => {
    const half = await account('Sinov Kodsiz Admin', 'admin', { mfa: false });
    const urls = ['', '?view=people', '?view=texts&id=idea', '?view=person&id=' + malika.id];
    for (const [p, want] of [
      [null, 401],
      [anvar, 403],
      [malika, 403],
      [staff, 403],
      [half, 403],
    ] as const)
      for (const u of urls) {
        const r = await read(p, u);
        expect([r.status, r.text.includes(IDEA), r.text.includes('Malika')]).toEqual([
          want,
          false,
          false,
        ]);
      }
    expect((await read(half)).json.code).toBe('MFA_REQUIRED');
    expect(await logged('passport.answers_read')).toEqual([]);

    // sonlar: ism ko'rinmaydi, jurnalga ham yozilmaydi
    const view = await desk();
    const row = (id: string) => view.list.find((q: { id: string }) => q.id === id);
    expect(view.people).toBe(1);
    expect(row('goals')).toMatchObject({ n: 1, picks: { grant: 1, business: 1 } });
    expect(row('langs')).toMatchObject({ n: 1, picks: { en: 1 } });
    expect(row('block')).toMatchObject({ n: 1, picks: { time: 1, other: 1 } });
    expect(row('gpa')).toMatchObject({ n: 1, picks: {} });
    expect(row('idea')).toMatchObject({ n: 1, picks: {} });
    expect(row('money')).toMatchObject({ n: 0, picks: {} });
    expect(JSON.stringify(view)).not.toMatch(/Malika|kutubxona|internet/);

    // odamlar: qidiruv, bitta variantni tanlaganlar
    expect((await desk('?view=people')).list).toMatchObject([
      { id: malika.id, name: 'Malika Sinovova', n: 7 },
    ]);
    const find = async (q: string) =>
      (await desk('?view=people&q=' + encodeURIComponent(q))).total as number;
    expect([
      await find('MALIKA'),
      await find('anvar'),
      await find('%'),
      await find("' or 1=1"),
    ]).toEqual([1, 0, 0, 0]);
    const by = async (k: string, x: string) => (await desk(`?view=people&by=${k}&pick=${x}`)).total;
    expect([
      await by('goals', 'grant'),
      await by('goals', 'job'),
      await by('time', '5'),
      await by('langs', 'en'),
      await by('langs', 'ru'),
    ]).toEqual([1, 0, 1, 1, 0]);

    // o'zi yozgan javoblar va bitta odamning hamma javobi
    expect((await desk('?view=texts&id=idea')).list).toMatchObject([
      { id: malika.id, name: 'Malika Sinovova', text: IDEA },
    ]);
    expect((await desk('?view=texts&id=block')).list[0].text).toBe('Uyda internet yo‘q');
    expect((await desk('?view=texts&id=money')).list).toEqual([]);
    expect((await read(admin, '?view=texts&id=begona')).status).toBe(404);
    const one = await desk('?view=person&id=' + malika.id);
    expect(one).toMatchObject({ name: 'Malika Sinovova', texts: { block: 'Uyda internet yo‘q' } });
    expect(one.answers).toEqual((await mine(malika)).answers);
    expect(one.agreed).toBeGreaterThan(0);
    // CV, yozuv va aloqa ma'lumoti bu yerda yo'q
    expect(Object.keys(one).sort()).toEqual(
      ['agreed', 'answers', 'at', 'id', 'login', 'name', 'questions', 'texts'].sort(),
    );
    expect((await read(admin, '?view=person&id=' + anvar.id)).status).toBe(404);

    // jurnal: kim va kimniki — mazmunsiz
    expect(await logged('passport.answers_read')).toEqual([
      { actor_id: admin.id, target: malika.id, meta: {} },
    ]);
    expect((await logged('passport.texts_read')).map((r) => r.target)).toEqual(['idea', 'block']);
    expect((await logged('passport.picks_read')).map((r) => r.target)).toContain('goals:grant');
    const all = await query('select * from audit_log');
    expect(JSON.stringify(all)).not.toMatch(/kutubxona|internet yo/);

    // rozilik so'ralmasdan oldingi yozuv administratorga ko'rinmaydi, egasiga ko'rinadi
    await query(`insert into passport_answers (user_id, data) values ($1, '{"time": "2"}')`, [
      anvar.id,
    ]);
    expect((await mine(anvar)).answers).toEqual({ time: '2' });
    expect((await desk()).people).toBe(1);
    expect((await desk('?view=people&by=time&pick=2')).total).toBe(0);
    expect((await read(admin, '?view=person&id=' + anvar.id)).status).toBe(404);
    expect((await answer(anvar, 'time', '10')).json.code).toBe('CONSENT');
    await done(anvar, { op: 'agree' });
    expect((await desk('?view=person&id=' + anvar.id)).answers).toEqual({ time: '2' });

    // roziligini qaytarib oladi: javob ham, administratordagi ko'rinish ham yo'qoladi
    await done(anvar, { op: 'answers-drop' });
    expect((await read(admin, '?view=person&id=' + anvar.id)).status).toBe(404);
    expect((await desk()).people).toBe(1);
    expect((await mine(anvar)).agreed).toBeNull();
    expect((await logged('passport.withdrawn')).map((r) => r.target)).toEqual([anvar.id]);
  });

  it('administrator savol qo‘shadi, tartiblaydi, yashiradi; javob berilgan savol va variant yo‘qolmaydi', async () => {
    const three = (t: string) => ({ uz: t, en: t + ' EN', ru: t + ' RU' });
    const body = (over: object = {}) => ({
      kind: 'one',
      max: 0,
      other: true,
      title: three('Qaysi vaqt qulay?'),
      hint: null,
      options: [
        { id: '', ...three('Ertalab') },
        { id: '', ...three('Kechqurun') },
      ],
      ...over,
    });
    const write = (p: Person | null, own: object, id: string | null = null, v = 0) =>
      manage(p, { op: 'write', id, v, shown: true, own });
    for (const [p, want] of [
      [null, 401],
      [malika, 403],
      [staff, 403],
    ] as const)
      expect((await write(p, body())).status).toBe(want);
    expect(
      (await write(admin, body({ title: { uz: 'Faqat o‘zbekcha', en: '', ru: '' } }))).status,
    ).toBe(400);
    expect(await query('select 1 from passport_questions')).toHaveLength(0);

    type Q = { id: string; v: number; shown: boolean; n: number; own: any };
    const made = await write(admin, body());
    expect(made.status, made.text).toBe(200);
    const list = made.json.list as Q[];
    const id = made.json.done.id as string;
    // «Yana nima qo'shmoqchisiz?» oxirida qoladi
    expect(list.map((q) => q.id).slice(-2)).toEqual([id, 'more']);
    const q = list.find((x) => x.id === id)!;
    const [am, pm] = q.own.options.map((o: { id: string }) => o.id);
    expect((await mine(malika)).questions.map((x) => x.id)).toContain(id);

    // javob: variant, begona variant, «Boshqa»
    expect((await answer(malika, id, 'o_begona0')).status).toBe(400);
    expect((await answer(malika, id, 'other')).status).toBe(400);
    expect((await answer(malika, id, 'other', 'Dam olish kuni')).status).toBe(200);
    expect((await mine(malika)).texts[id as 'more']).toBe('Dam olish kuni');
    expect((await answer(malika, id, am)).status).toBe(200);
    // variant tanlangach eski «Boshqa» matni bazada ham qolmaydi
    expect((await mine(malika)).texts).toEqual({ block: 'Uyda internet yo‘q' });
    expect((await desk()).list.find((x: Q) => x.id === id)).toMatchObject({
      n: 1,
      picks: { [am]: 1 },
    });

    // javob berilgan: turi o'zgarmaydi, o'chmaydi; olib tashlangan variantning nomi eski javobda qoladi
    expect((await write(admin, body({ kind: 'text', options: [] }), id, q.v)).status).toBe(409);
    expect((await manage(admin, { op: 'remove', id })).status).toBe(409);
    const next = await write(
      admin,
      body({
        options: [
          { id: pm, ...three('Kechqurun') },
          { id: '', ...three('Tushda') },
        ],
      }),
      id,
      q.v,
    );
    expect(next.status, next.text).toBe(200);
    const after = (next.json.list as Q[]).find((x) => x.id === id)!;
    expect(after.own.options.map((o: any) => [o.uz, !!o.off])).toEqual([
      ['Kechqurun', false],
      ['Tushda', false],
      ['Ertalab', true],
    ]);
    expect((await mine(malika)).answers[id as 'more']).toBe(am);
    const old = await answer(malika, id, am);
    expect([old.status, old.json.code]).toEqual([409, 'STALE']);
    // eski oynadagi saqlash yangisini bosib ketmaydi; begona variant belgisi o'tmaydi
    const late = await write(admin, body(), id, q.v);
    expect([late.status, late.json.code]).toEqual([409, 'STALE']);
    expect(
      (await write(admin, body({ options: [{ id: 'o_begona0', ...three('x') }] }), id, after.v))
        .status,
    ).toBe(409);

    // tartib: to'liq ro'yxat kerak; bir vaqtda ikki amal bir-birini buzmaydi
    const now = (await desk()).list.map((x: Q) => x.id) as string[];
    expect((await manage(admin, { op: 'order', ids: now.slice(1) })).json.code).toBe('STALE');
    const moved = [id, ...now.filter((x) => x !== id)];
    const pair = await Promise.all([
      manage(admin, { op: 'order', ids: moved }),
      manage(admin, { op: 'show', id: 'money', shown: false }),
    ]);
    expect(pair.map((r) => r.status)).toEqual([200, 200]);
    const seen = await mine(malika);
    expect(seen.questions[0].id).toBe(id);
    expect(seen.questions.find((x) => x.id === 'money')!.shown).toBe(false);
    // yashirilgan savolga javob qabul qilinmaydi, oldingi javob esa egasida qoladi va o'chadi
    expect((await answer(malika, 'money', 'free')).json.code).toBe('STALE');
    expect((await manage(admin, { op: 'show', id: 'time', shown: false })).status).toBe(200);
    expect((await mine(malika)).answers.time).toBe('5');
    expect((await answer(malika, 'time', '10')).status).toBe(409);
    expect((await answer(malika, 'time', null)).status).toBe(200);
    expect((await mine(malika)).answers).not.toHaveProperty('time');
    for (const k of ['money', 'time'])
      expect((await manage(admin, { op: 'show', id: k, shown: true })).status).toBe(200);
    // tayyor savol o'chmaydi va shu yerda tahrirlanmaydi
    expect((await manage(admin, { op: 'remove', id: 'goals' })).status).toBe(400);
    expect((await write(admin, body(), 'goals', 1)).status).toBe(400);

    // javob yo'q bo'lsa o'chadi
    expect((await answer(malika, id, null)).status).toBe(200);
    const gone = await manage(admin, { op: 'remove', id });
    expect(gone.status, gone.text).toBe(200);
    expect((await mine(malika)).questions.map((x) => x.id)).toEqual([...QUESTIONS]);
    const kept = await query<{ action: string }>(
      `select distinct action, target from audit_log where action like 'about.%'`,
    );
    expect(kept.map((x) => x.action.split(':')[1])).toEqual(
      expect.arrayContaining(['add', 'edit', 'order', 'hide', 'show', 'remove']),
    );
    expect(JSON.stringify(kept)).not.toMatch(/Qaysi vaqt|kutubxona/);
  });

  it('savollar: bosqich o‘zgarsa eski baho qolmaydi; bitta javob va hammasi o‘chadi', async () => {
    await done(malika, { op: 'answer', key: 'level', value: 'work' });
    const [row] = await query<{ data: object }>('select data from passport_answers');
    expect(row.data).toMatchObject({ level: 'work' });
    expect(row.data).not.toHaveProperty('gpa');
    await done(malika, { op: 'answer', key: 'idea', value: null });
    await done(malika, { op: 'answer', key: 'block', value: null });
    const v = await mine(malika);
    expect(v.answers).not.toHaveProperty('idea');
    expect(v.texts).toEqual({});
    expect((await done(malika, { op: 'answers-drop' })).answers).toEqual({});
    expect(await query('select 1 from passport_answers')).toHaveLength(0);
    await done(malika, { op: 'agree' });
    await done(malika, { op: 'answer', key: 'time', value: '10' });
  });

  it('boshqa akkaunt yozuv va qoralamani na ko‘ra, na o‘zgartira oladi; fayl yuklash yo‘li yo‘q', async () => {
    const v = await mine(anvar);
    const setup = newSetup(v, 'grant', 'ru');
    const saved = await done(anvar, { op: 'cv', id: null, v: 0, title: 'Grant uchun', setup });
    const cv = saved.cvs[0];
    expect(cv).toMatchObject({ title: 'Grant uchun', setup: { purpose: 'grant', lang: 'ru' } });
    const doc = v.items.find((i) => i.kind === 'document')!;
    for (const p of [malika, staff, admin]) {
      expect(JSON.stringify((await get(p)).json)).not.toContain('Grant uchun');
      expect(
        (await act(p, { op: 'cv', id: cv.id, v: cv.v, title: 'O‘g‘irlangan', setup })).status,
      ).toBe(404);
      expect((await act(p, { op: 'cv-drop', id: cv.id })).status).toBe(404);
      expect((await act(p, { op: 'drop', id: doc.id })).status).toBe(404);
      for (const op of ['send', 'approve', 'return', 'file'])
        expect((await act(p, { op, id: doc.id, v: doc.v })).status).toBe(400);
      // begona yozuv belgisi bilan PDF so'ralsa, u chiqmaydi
      const pdf = await act(p, { op: 'pdf', setup });
      expect(pdf.status).toBe(200);
      const text = dense((await pdfPages(pdf.body)).join(''));
      for (const x of ['Ғайратов', 'Sotuvchi', 'guvohnoma']) expect(text).not.toContain(x);
    }
    // egasi ham hech narsa yuklay olmaydi
    const up = await call(
      passPost,
      anvar,
      API,
      { op: 'file', id: doc.id },
      { field: 'file', bytes: Buffer.from('%PDF-1.4'), name: 'hujjat.pdf' },
    );
    expect(up.status).toBe(400);
    expect(await query(`select 1 from files where owner_id = $1`, [anvar.id])).toHaveLength(0);
    expect((await mine(anvar)).cvs[0].title).toBe('Grant uchun');
  });

  it('havola: ko‘rib chiqmasdan ochilmaydi; faqat tanlangani ko‘rinadi; yopilgach darhol hech narsa chiqmaydi', async () => {
    const v = await mine(anvar);
    expect(v.share).toBeNull();
    const pick = onlyOf(v, 'job', 'skill');
    // hech narsa tanlanmagan yoki nusxa ko'rilmagan
    expect((await act(anvar, { op: 'preview', pick: newPick(v) })).status).toBe(400);
    const blind = await act(anvar, { op: 'share', v: null, pick, days: 7, sign: 'x' });
    expect([blind.status, blind.json.code]).toEqual([409, 'PREVIEW']);
    expect((await mine(anvar)).share).toBeNull();
    const made = await share(anvar, pick, 7);
    expect(made.status, made.text).toBe(200);
    const link = (made.json as PassportView).share!;
    expect(link.token).toMatch(SHARE_TOKEN);
    expect(Math.round((link.until! - Date.now()) / 86400_000)).toBe(7);
    // kalit bazada ochiq turmaydi
    const rows = await query('select * from passport_links');
    expect(JSON.stringify(rows)).not.toContain(link.token);

    const seen = await visit(link.token);
    expect(seen.status).toBe(200);
    expect(seen.headers.get('cache-control')).toBe('private, no-store');
    expect(seen.headers.get('x-robots-tag')).toContain('noindex');
    const view = JSON.parse(seen.text);
    expect(view.sections.map((s: { key: string }) => s.key)).toEqual(['job', 'skill']);
    for (const x of [
      '+998',
      'example.uz',
      anvar.id,
      'pi_',
      'pl_',
      'guvohnoma',
      'Tarjimon',
      'answers',
      'percent',
      'points',
    ])
      expect(seen.text).not.toContain(x);

    // keyin qo'shilgan yozuv o'zi chiqib qolmaydi
    await add(anvar, 'job', 'Maxfiy yangi ish');
    expect((await visit(link.token)).text).not.toContain('Maxfiy yangi ish');
    // tahrir ko'rinadigan yozuvga darhol tushadi (nusxa saqlanmaydi)
    const now = await mine(anvar);
    // ikkinchi havola ochilmaydi, eski oynadan almashtirib ham bo'lmaydi
    expect((await share(anvar, pick, 0)).status).toBe(409);
    // yangilash: eski manzil shu zahoti yopiladi, ro'yxat o'zgarmaydi
    const fresh = (await done(anvar, { op: 'renew', v: now.share!.v, days: 0 })).share!;
    expect(fresh.token).not.toBe(link.token);
    expect(fresh.until).toBeNull();
    expect((await visit(link.token)).status).toBe(404);
    expect((await visit(fresh.token)).status).toBe(200);
    // muddati tugasa
    await query(
      `update passport_links set expires_at = now() - interval '1 second' where closed_at is null`,
    );
    expect((await visit(fresh.token)).status).toBe(404);
    expect((await mine(anvar)).share!.over).toBe(true);
    await query(`update passport_links set expires_at = null where closed_at is null`);
    expect((await visit(fresh.token)).status).toBe(200);
    // hisob bloklansa
    await query(`update users set status = 'blocked' where id = $1`, [anvar.id]);
    expect((await visit(fresh.token)).status).toBe(404);
    await query(`update users set status = 'active' where id = $1`, [anvar.id]);
    // bekor qilish
    expect((await done(anvar, { op: 'close' })).share).toBeNull();
    const shut = await visit(fresh.token);
    expect(shut.status).toBe(404);
    expect(shut.headers.get('cache-control')).toBe('private, no-store');
    expect(shut.text).not.toContain('Sotuvchi');
    expect(await query('select 1 from passport_links where token_box is not null')).toHaveLength(0);
    for (const bad of ['', 'x', 'A'.repeat(43), "' or 1=1 --"])
      expect((await visit(bad)).status).toBe(404);
  });

  it('sertifikat: savollar to‘liq bo‘lmasa berilmaydi; pasport nusxa yaratmaydi; QR bekor qilinganini ko‘rsatadi', async () => {
    const exam = (p: Person, scope: 'me' | 'admin', input: unknown) =>
      call(examPost, p, '/api/exam', { scope, input });
    const block = (t: number) =>
      [1, 2, 3].map((i) => `${i}. ${t}-mavzu ${i}-savol?\nA) yo‘q\n*B) ha ${i}`).join('\n\n');
    const load = async (from: number, to: number) => {
      for (let t = from; t <= to; t++)
        expect(
          (
            await exam(admin, 'admin', {
              op: 'import',
              topic: 'm' + t,
              text: block(t),
              replace: true,
            })
          ).status,
        ).toBe(200);
    };
    const pass = async (p: Person) => {
      const s = (await exam(p, 'me', { op: 'start', mode: 'final' })).json;
      const r = await exam(p, 'me', {
        op: 'finish',
        run: s.run,
        answers: Object.fromEntries(s.items.map((x: { id: string }) => [x.id, 1])),
      });
      expect(r.status, r.text).toBe(200);
      return r.json;
    };
    const check = (p: Person | null, id: string) => call(examGet, p, '/api/exam?cert=' + id);
    await load(1, 14);
    // 14 mavzudan 42 savol: hammasi to'g'ri, lekin sertifikat yo'q
    const early = await pass(malika);
    expect(early).toMatchObject({ score: 42, total: 42, passed: true, partial: true });
    expect(early.cert).toBeUndefined();
    expect((await mine(malika)).certs).toEqual([]);
    await load(15, 15);
    const good = await pass(malika);
    expect(good.cert).toMatch(/^TA-/);
    const v = await mine(malika);
    expect(v.certs).toEqual([
      { id: good.cert, course: 'Tadbirkorlik asoslari', at: expect.any(Number) },
    ]);
    // pasport bazasida sertifikat nusxasi yo'q
    expect(
      await query(`select 1 from passport_items where user_id = $1 and data::text like '%TA-%'`, [
        malika.id,
      ]),
    ).toHaveLength(0);

    // ommaviy tekshiruv: faqat ism, kurs, sana (va holat)
    const pub = await check(null, good.cert);
    expect(Object.keys(pub.json).sort()).toEqual(['at', 'course', 'id', 'name']);
    expect(pub.text).not.toContain('SN-777');
    expect(Object.keys((await check(anvar, good.cert)).json)).not.toContain('own');
    expect((await check(malika, good.cert)).json.own).toMatchObject({ group: 'SN-777', score: 45 });

    // CV va havolaga tushadi: ball va guruhsiz
    const cvText = async () => {
      const now = await mine(malika);
      const r = await act(malika, { op: 'pdf', setup: newSetup(now, 'grant', 'uz') });
      return dense((await pdfPages(r.body)).join(''));
    };
    const text = await cvText();
    expect(text).toContain(good.cert);
    expect(text).not.toMatch(/SN-777|45/);
    const token = ((await share(malika, onlyOf(v, 'cert'))).json as PassportView).share!.token;
    expect((await visit(token)).text).toContain(good.cert);
    // QR portfolioni ochmaydi, havola kaliti sertifikat o'rniga o'tmaydi
    expect((await visit(good.cert)).status).toBe(404);
    expect((await check(null, token)).status).toBe(404);

    // bekor qilish faqat administratorga, sababi bilan
    const off = { op: 'cert-off', id: good.cert, why: 'Sinov: boshqa odam topshirgan' };
    for (const p of [malika, staff]) expect((await exam(p, 'admin', off)).status).toBe(403);
    expect((await exam(admin, 'admin', { ...off, why: '' })).status).toBe(400);
    const r = await exam(admin, 'admin', off);
    expect(r.status, r.text).toBe(200);
    expect((await exam(admin, 'admin', off)).status).toBe(409);
    const dead = await check(null, good.cert);
    expect(dead.json.off).toBeGreaterThan(0);
    // sababini begona odam ko'rmaydi, egasi ko'radi
    expect(dead.text).not.toContain('boshqa odam');
    expect((await check(malika, good.cert)).json.own.why).toContain('boshqa odam');
    expect((await notices(malika))[0]).toMatchObject({
      title: 'Sertifikatingiz bekor qilindi',
      url: '/#sertifikat/' + good.cert,
    });
    // pasport, CV va ochiq havoladan darhol tushadi
    expect((await mine(malika)).certs[0].off).toBeGreaterThan(0);
    expect(await cvText()).not.toContain(good.cert);
    expect((await visit(token)).text).not.toContain(good.cert);
    // qayta amalga kiritish
    expect((await exam(admin, 'admin', { op: 'cert-on', id: good.cert })).status).toBe(200);
    expect((await check(null, good.cert)).json.off).toBeUndefined();
    // havola yopilsa ham sertifikat tekshiruvi ishlayveradi
    await done(malika, { op: 'close' });
    expect((await visit(token)).status).toBe(404);
    expect((await check(null, good.cert)).status).toBe(200);
  });

  it('kurs, yutuq va ball o‘z manbasidan o‘qiladi: kurs hamma dars o‘qilgandagina yakunlangan; ball faqat egasiga', async () => {
    await query(
      `insert into lesson_points (user_id, lesson_id, points, data) values ($1, 'm1', 64, $2)`,
      [malika.id, JSON.stringify({ sl: { slide0: true, slide1: true } })],
    );
    const lessons = seedLessons.filter((l) => l.courseId === course.id && !l.draft);
    const read = (ids: string[]) =>
      repository().then((r) =>
        r.transaction(async (tx) => {
          for (const id of ids)
            tx.set('progress', malika.id + '_' + id, {
              id: malika.id + '_' + id,
              userId: malika.id,
              lessonId: id,
              courseId: course.id,
              completed: true,
              seen: [0],
            });
        }),
      );
    await read(lessons.slice(1).map((l) => l.id));
    let v = await mine(malika);
    // bitta dars qolgan — kurs hali yakunlanmagan
    expect(v.courses).toEqual([]);
    expect(v.learning).toMatchObject({ points: 64 });
    await read([lessons[0].id]);
    v = await mine(malika);
    expect(v.courses).toEqual([{ id: course.id, title: course.title }]);
    expect(v.awards.map((x) => x.id)).toContain('start');
    expect(v.awards.length).toBeLessThanOrEqual(15);
    // nusxa saqlanmaydi: pasport jadvallarida kurs va yutuq yo'q
    expect(
      await query('select 1 from passport_items where user_id = $1 and data::text like $2', [
        malika.id,
        `%${course.title}%`,
      ]),
    ).toHaveLength(0);
    // havolada kurs va yutuq ko'rinadi, ball va guruh — hech qachon
    const token = ((await share(malika, onlyOf(v, 'course', 'award'))).json as PassportView).share!
      .token;
    const seen = await visit(token);
    expect(seen.text).toContain(course.title);
    expect(seen.text).toContain('Birinchi qadam');
    expect(seen.text).not.toMatch(/"64"|:64|SN-777|points|group/);
    await done(malika, { op: 'close' });
    // administrator yutuqlarni yopsa — pasportda ham chiqmaydi
    expect((await mine(admin)).awards).toEqual([]);
  });

  it('qidiruvda faqat kirgan odamga; hisob o‘chirilsa hammasi o‘chadi', async () => {
    const find = async (p: Person | null) =>
      JSON.stringify((await call(searchPost, p, '/api/search', { q: 'rezyume', ui: 'uz' })).json);
    expect(await find(anvar)).toContain('#pasport');
    expect(await find(null)).not.toContain('#pasport');
    const v = await mine(anvar);
    const token = ((await share(anvar, onlyOf(v, 'job'))).json as PassportView).share!.token;
    await done(anvar, { op: 'agree' });
    await done(anvar, { op: 'answer', key: 'money', value: 'free' });
    await anonymize(anvar.id);
    expect((await visit(token)).status).toBe(404);
    for (const t of [
      'passports',
      'passport_items',
      'passport_answers',
      'passport_cvs',
      'passport_links',
    ])
      expect(await query(`select 1 from ${t} where user_id = $1`, [anvar.id]), t).toHaveLength(0);
  });
});
