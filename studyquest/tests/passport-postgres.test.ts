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
import { GET as passGet, POST as passPost } from '@/app/api/passport/route';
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
    // 5 ta banddan 3 tasi (o'zi haqida, aloqa, tajriba) bor, 12 ta savol javobsiz
    expect(fact.passport).toBe(18);
    const cab = await call(cabinetGet, anvar, '/api/cabinet');
    expect(cab.json.passport).toEqual({
      ok: true,
      v: { percent: fact.passport, left: 12 },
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

  it('savollar: har javob alohida saqlanadi, o‘zgaradi va o‘chadi; faqat egasiga ko‘rinadi', async () => {
    const answer = (p: Person | null, key: string, value: unknown) =>
      act(p, { op: 'answer', key, value });
    expect((await mine(malika)).answers).toEqual({});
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
    const v = await mine(malika);
    expect(v.answers).toEqual({
      goals: ['grant', 'business'],
      level: 'bachelor',
      gpa: { value: 4.6, scale: '5' },
      langs: [{ lang: 'en', level: 'B2', test: 'ielts', score: 6.5 }],
      time: '5',
      idea: 'Maktab uchun kutubxona ilovasi',
    });
    // noto'g'ri javob saqlanmaydi, eskisi joyida qoladi
    for (const [k, x] of [
      ['goals', ['begona']],
      ['goals', ['grant', 'abroad', 'job', 'skill']],
      ['gpa', { value: 9, scale: '5' }],
      ['idea', 'x'.repeat(1001)],
      ['idea', '   '],
      ['jins', 'x'],
      ['level', undefined],
    ] as const)
      expect((await answer(malika, k, x)).status, k).toBe(400);
    expect((await mine(malika)).answers).toEqual(v.answers);
    expect((await answer(null, 'time', '5')).status).toBe(401);
    // boshqalar: na odam, na xodim, na administrator, na CV
    for (const p of [anvar, staff, admin]) {
      const r = await get(p);
      expect(r.json.answers).toEqual({});
      expect(r.text).not.toContain('kutubxona ilovasi');
    }
    const cv = await act(malika, { op: 'pdf', setup: newSetup(v, 'grant', 'uz') });
    expect(dense((await pdfPages(cv.body)).join(''))).not.toMatch(/kutubxona|IELTS|4[.,]6/);
    // kabinet: qolgan savollar soni
    const cab = await call(cabinetGet, malika, '/api/cabinet');
    expect(cab.json.passport.v.left).toBe(7);
    // grantlar: moslik oynasi javoblar bilan ochiladi, lekin rozilik berilmaguncha hech narsa saqlanmaydi
    const list = await call(grantsGet, malika, '/api/grants');
    expect(list.json.profile).toBeNull();
    expect(list.json.hint).toMatchObject({ level: 'bachelor', gpa: { value: 4.6, scale: '5' } });
    expect(await query('select 1 from grant_profiles')).toHaveLength(0);
    expect((await call(grantsGet, anvar, '/api/grants')).json.hint).toBeUndefined();
    // bosqichi «ishlaydigan» bo'lsa GPA so'ralmaydi — ko'rinmaydigan eski baho bazada ham qolmaydi
    await done(malika, { op: 'answer', key: 'level', value: 'work' });
    const [row] = await query<{ data: object }>('select data from passport_answers');
    expect(row.data).toMatchObject({ level: 'work' });
    expect(row.data).not.toHaveProperty('gpa');
    // bittasini, keyin hammasini o'chirish
    await done(malika, { op: 'answer', key: 'idea', value: null });
    expect((await mine(malika)).answers).not.toHaveProperty('idea');
    expect((await done(malika, { op: 'answers-drop' })).answers).toEqual({});
    expect(await query('select 1 from passport_answers')).toHaveLength(0);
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
