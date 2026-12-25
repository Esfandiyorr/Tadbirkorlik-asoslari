import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { closePool, query } from '@/lib/server/unistay/db';
import { emptyDraft, newQuiz, type WorkDraft, type WorkLesson } from '@/lib/courses/draft';
import { GET as worksGet, POST as worksPost } from '@/app/api/teacher-courses/route';
import { GET as fileGet } from '@/app/api/course-file/route';
import { GET as trialGet } from '@/app/api/trial-lesson/route';
import { GET as platformGet, POST as platformPost } from '@/app/api/platform/route';
import { GET as groupGet, POST as groupPost } from '@/app/api/course-group/route';
import { GET as accountsGet, POST as accountsPost } from '@/app/api/accounts/route';
import { GET as learnGet, POST as learnPost } from '@/app/api/learn/route';
import { migrate } from '../scripts/unistay-migrate.mjs';
import {
  APP_URL,
  OWNER_URL,
  account,
  buy,
  call,
  finance,
  pay,
  picture,
  requisites,
  setCourse,
  start,
  status,
  stop,
  sure,
  type Person,
} from './commerce-app';

/* 📚 16: o'qituvchi kurslari — qoralama, ko'rik, nashr, arxiv; har kursda guruh tanlovi; jurnal; bepul sinov darsi.
   Haqiqiy PostgreSQL va haqiqiy API, sun'iy hisoblar. */
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

const works = (p: Person | null, body: unknown) => call(worksPost, p, '/api/teacher-courses', body);
const worksView = (p: Person | null, q = '') => call(worksGet, p, '/api/teacher-courses' + q);
const act = (p: Person, action: string, input: unknown) =>
  call(platformPost, p, '/api/platform', { action, input });
const state = async (p: Person | null) => (await call(platformGet, p, '/api/platform')).json;
/** Sayt darsni shunday ochadi: avval kursga ro'yxat, keyin dars. */
const open = async (p: Person, lessonId: string) => {
  const e = await act(p, 'enroll', { courseId: lessonId.split('-')[0] });
  return e.status === 200 ? act(p, 'getLesson', { lessonId }) : e;
};
const join = (p: Person, course: string, group: string) =>
  call(groupPost, p, '/api/course-group', { course, group });
const fileOf = (p: Person | null, id: string, dl = false) =>
  call(fileGet, p, `/api/course-file?id=${id}${dl ? '&dl=1' : ''}`);
const trialOf = (p: Person | null, lesson: string) =>
  call(trialGet, p, '/api/trial-lesson?id=' + lesson);
const upload = async (p: Person, id: string, kind: string, bytes: Buffer, name: string) =>
  call(
    worksPost,
    p,
    '/api/teacher-courses',
    { op: 'upload', id, kind, name },
    {
      field: 'file',
      bytes,
      name,
    },
  );

const lesson = (id: string, title: string, over: Partial<WorkLesson> = {}): WorkLesson => ({
  id,
  title,
  about: 'Qisqa izoh',
  minutes: 5,
  pages: [{ id: 'p1', title: 'Kirish', body: title + ' matni — yopiq mazmun' }],
  files: [],
  ...over,
});
const quiz = () => ({
  ...newQuiz(),
  questions: [
    {
      id: 'q1',
      type: 'choice' as const,
      prompt: 'Foyda nima?',
      options: ['Daromad minus xarajat', 'Soliq'],
      answer: 'Daromad minus xarajat',
      explanation: 'Tushum emas.',
    },
  ],
});
const draftOf = (
  title: string,
  lessons: WorkLesson[],
  over: Partial<WorkDraft> = {},
): WorkDraft => ({
  ...emptyDraft(title),
  about: 'Bu kurs kichik biznesni boshlash haqida, amaliy misollar bilan.',
  lessons,
  ...over,
});
/** Qoralama → ko'rik → tasdiq → nashr. */
async function release(author: Person, admin: Person, id: string, draft: WorkDraft, trial = {}) {
  const now = (await worksView(author, '?id=' + id)).json;
  const saved = await works(author, { op: 'save', id, rev: now.rev, draft });
  expect(saved.status, saved.text).toBe(200);
  const sent = await works(author, { op: 'submit', id, rev: saved.json.rev });
  expect(sent.status, sent.text).toBe(200);
  const version = sent.json.versions[0].version;
  const ok = await works(admin, { op: 'decide', id, version, approve: true, note: '' });
  expect(ok.status, ok.text).toBe(200);
  const live = await works(admin, { op: 'publish', id, version, trial });
  expect(live.status, live.text).toBe(200);
  return version as number;
}

describe.skipIf(!APP_URL || !OWNER_URL)('16: o‘qituvchi kurslari (PostgreSQL)', () => {
  let admin: Person, dilnoza: Person, karim: Person, anvar: Person, malika: Person, bobur: Person;
  let A = '',
    B = '';

  beforeAll(async () => {
    await start(
      '+admin,+admin-tasks,+files,+finance,+teaching,+teacher-courses,+trial-lessons,+lesson-resume',
    );
    admin = await account('Bosh Admin', 'admin');
    dilnoza = await account('Dilnoza Ustoz', 'teacher');
    karim = await account('Karim Ustoz', 'teacher');
    anvar = await account('Anvar Sinov');
    malika = await account('Malika Sinova');
    bobur = await account('Bobur Sinov');
    for (const g of ['G-1', 'G-2'])
      await query(
        `insert into groups (id, title, data) values ($1, $1, jsonb_build_object('selectable', true))`,
        [g],
      );
    // Dilnoza — G-1, Karim — G-2 o'qituvchisi
    await query(`insert into group_staff (group_id, user_id) values ('G-1', $1), ('G-2', $2)`, [
      dilnoza.id,
      karim.id,
    ]);
    expect((await requisites(admin)).status).toBe(200);
    const learn = { part: 'resume', mode: 'all', groups: [] };
    expect((await call(learnPost, admin, '/api/learn', learn)).status).toBe(200);
  });
  afterAll(stop);

  it('oddiy foydalanuvchi kurs yarata olmaydi; o‘qituvchi qoralama yaratadi va uni boshqa o‘qituvchi ko‘rmaydi', async () => {
    expect((await works(anvar, { op: 'create', title: 'Mening kursim' })).status).toBe(403);
    expect((await worksView(anvar)).status).toBe(403);
    expect((await works(null, { op: 'create', title: 'Mening kursim' })).status).toBe(401);
    const made = await works(dilnoza, { op: 'create', title: 'Kurs A' });
    expect(made.status).toBe(200);
    A = made.json.id;
    B = (await works(karim, { op: 'create', title: 'Kurs B' })).json.id;
    expect((await worksView(dilnoza)).json.works.map((w: any) => w.id)).toEqual([A]);
    expect((await worksView(karim)).json.works.map((w: any) => w.id)).toEqual([B]);
    expect((await worksView(admin)).json.works).toHaveLength(2);
    // begona o'qituvchi: ko'rish, saqlash, fayl, o'chirish — hammasi «topilmadi»
    for (const q of ['?id=' + A, `?id=${A}&stats=1`, `?id=${A}&version=1`])
      expect((await worksView(karim, q)).status).toBe(404);
    expect(
      (await works(karim, { op: 'save', id: A, rev: 1, draft: draftOf('X', []) })).status,
    ).toBe(404);
    expect((await upload(karim, A, 'file', PDF, 'a.pdf')).status).toBe(404);
    expect((await works(karim, { op: 'remove', id: A })).status).toBe(404);
    // qoralama saytda ko'rinmaydi
    expect((await state(anvar)).courses.some((c: any) => c.id === A)).toBe(false);
  });

  it('to‘liq bo‘lmagan kurs ko‘rikka ketmaydi; ikki oynadan eski nusxa yangisini bosib ketmaydi', async () => {
    const v = (await worksView(dilnoza, '?id=' + A)).json;
    expect((await works(dilnoza, { op: 'submit', id: A, rev: v.rev })).json.code).toBe('DRAFT');
    const d = draftOf('Kurs A', [lesson('l1', 'Birinchi dars')]);
    const s = await works(dilnoza, { op: 'save', id: A, rev: v.rev, draft: d });
    expect(s.status).toBe(200);
    expect((await works(dilnoza, { op: 'save', id: A, rev: v.rev, draft: d })).json.code).toBe(
      'STALE',
    );
    // HTML va begona fayl id si qabul qilinmaydi
    const other = (await upload(karim, B, 'file', PDF, 'b.pdf')).json.file;
    const bad = draftOf('Kurs A', [lesson('l1', 'Birinchi dars', { files: [other] })]);
    expect((await works(dilnoza, { op: 'save', id: A, rev: s.json.rev, draft: bad })).status).toBe(
      400,
    );
    expect(
      (await upload(dilnoza, A, 'file', Buffer.from('<html><script>1</script>'), 'x.pdf')).status,
    ).toBe(415);
  });

  it('ko‘rikdagi nusxa o‘zgarmaydi; admin izoh bilan qaytaradi, tasdiqlaydi, nashr qiladi; o‘qituvchi o‘zi nashr qila olmaydi', async () => {
    const cover = (await upload(dilnoza, A, 'cover', await picture(2400, 1200), 'muqova.png')).json
      .file;
    const pdf = (await upload(dilnoza, A, 'file', PDF, 'Qo‘llanma.pdf')).json.file;
    expect(cover.type).toBe('image/webp');
    let v = (await worksView(dilnoza, '?id=' + A)).json;
    const d = draftOf(
      'Kurs A',
      [
        lesson('l1', 'Birinchi dars', { files: [pdf], quiz: quiz() }),
        lesson('l2', 'Ikkinchi dars'),
      ],
      { cover: cover.id },
    );
    v = { ...v, ...(await works(dilnoza, { op: 'save', id: A, rev: v.rev, draft: d })).json };
    const sent = (await works(dilnoza, { op: 'submit', id: A, rev: v.rev })).json;
    expect(sent.state).toBe('review');
    // ko'rikda tahrir yopiq
    expect((await works(dilnoza, { op: 'save', id: A, rev: sent.rev, draft: d })).status).toBe(409);
    // administrator «Bugungi ishlar»da ko'radi, o'qituvchi o'zi qaror chiqara olmaydi
    const decide = { op: 'decide', id: A, version: 1, approve: true, note: '' };
    expect((await works(dilnoza, decide)).status).toBe(403);
    expect((await works(dilnoza, { op: 'publish', id: A, version: 1 })).status).toBe(403);
    expect((await works(admin, { op: 'publish', id: A, version: 1 })).status).toBe(409);
    expect((await works(admin, { ...decide, approve: false })).status).toBe(400);
    const back = await works(admin, {
      ...decide,
      approve: false,
      note: 'Maqsadni aniqroq yozing.',
    });
    expect(back.json.state).toBe('returned');
    expect((await worksView(dilnoza)).json.works[0].note).toBe('Maqsadni aniqroq yozing.');
    // takror qaror o'tmaydi
    expect((await works(admin, decide)).status).toBe(409);
    await release(dilnoza, admin, A, d);
    const c = (await state(anvar)).courses.find((x: any) => x.id === A);
    expect(c).toMatchObject({ title: 'Kurs A', made: true, author: 'Dilnoza Ustoz', lang: 'uz' });
    // xabarlar o'qituvchiga boradi
    const notes = await query<{ title: string }>('select title from notices where user_id = $1', [
      dilnoza.id,
    ]);
    expect(notes.length).toBe(3);
  });

  it('bitta odam ikki kursda: bitta guruh, ikkita yozuv; bir kursdagi tanlov boshqasini o‘zgartirmaydi', async () => {
    await release(karim, admin, B, draftOf('Kurs B', [lesson('l1', 'B darsi')]));
    // yozilmaguncha dars yopiq, tanlagach darhol ochiq
    expect((await open(anvar, A + '-l1')).status).toBe(403);
    expect((await join(anvar, A, 'G-1')).status).toBe(200);
    expect((await open(anvar, A + '-l1')).status).toBe(200);
    // B kursda ham o'sha kutayotgan so'rov ishlatiladi — ikkinchi so'rov yaratilmaydi
    expect((await join(anvar, B, 'G-1')).status).toBe(200);
    expect((await join(anvar, B, 'G-2')).status).toBe(409);
    expect(
      await query('select user_id from group_requests where user_id = $1', [anvar.id]),
    ).toHaveLength(1);
    // tasdiqqacha jurnalda yo'q
    expect((await worksView(dilnoza, '?journal=' + A)).json.rows).toEqual([]);
    // so'rovni begona guruh o'qituvchisi ko'rmaydi
    const list = async (p: Person) =>
      (await call(accountsGet, p, '/api/accounts?view=groupRequests')).json.requests;
    expect(await list(karim)).toEqual([]);
    expect(await list(dilnoza)).toMatchObject([{ id: anvar.id, group: 'G-1', course: A }]);
    const approve = await call(accountsPost, dilnoza, '/api/accounts', {
      action: 'groupRequest',
      userId: anvar.id,
      group: 'G-1',
      approve: true,
    });
    expect(approve.status, approve.text).toBe(200);
    const rows = await query<{ course_id: string; with_group: boolean }>(
      'select course_id, with_group from course_members where user_id = $1 order by course_id',
      [anvar.id],
    );
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.with_group)).toBe(true);
    // Malika tasdiqlangan guruhini takror so'ramaydi
    await call(accountsPost, admin, '/api/accounts', {
      action: 'group',
      userId: malika.id,
      group: 'G-2',
      reason: 'sinov',
    });
    const m = (await call(groupGet, malika, '/api/course-group?course=' + A)).json;
    expect(m.group).toBe('G-2');
    expect((await join(malika, A, 'G-2')).status).toBe(200);
    expect(await query('select 1 from group_requests')).toHaveLength(0);
    // Bobur — «Guruhim yo'q»
    expect((await join(bobur, A, '')).status).toBe(200);
    expect((await open(bobur, A + '-l1')).status).toBe(200);
  });

  it('jurnal: har o‘qituvchi faqat o‘z guruhini ko‘radi — mualliflik begona guruhni ochmaydi', async () => {
    const names = async (p: Person, c: string) =>
      (await worksView(p, '?journal=' + c)).json.rows.map((r: any) => r.name);
    expect(await names(dilnoza, A)).toEqual(['Anvar Sinov']);
    // A kursni Dilnoza yozgan, lekin G-2 o'quvchisini faqat Karim ko'radi
    expect(await names(karim, A)).toEqual(['Malika Sinova']);
    // B kursni Karim yozgan: unda faqat Anvar (G-1) o'qiydi — Karimga ko'rinmaydi
    expect(await names(karim, B)).toEqual([]);
    expect((await names(admin, A)).sort()).toEqual(['Anvar Sinov', 'Bobur Sinov', 'Malika Sinova']);
    expect((await worksView(anvar, '?journal=' + A)).status).toBe(403);
    // muallifga — faqat sonlar, ismsiz
    const stats = await worksView(dilnoza, `?id=${A}&stats=1`);
    expect(stats.json.learners).toBe(3);
    for (const n of ['Malika', 'Bobur', 'Anvar']) expect(stats.text).not.toContain(n);
  });

  it('dars, test va ball; guruhdan chiqarilsa ball o‘chmaydi; davom etish joyi saqlanadi', async () => {
    const id = A + '-l1';
    await act(anvar, 'beginLesson', { lessonId: id });
    await act(anvar, 'slide', { lessonId: id, index: 0 });
    await query(`update progress set data = data || '{"startedAt": 1}'::jsonb where user_id = $1`, [
      anvar.id,
    ]);
    const done = await act(anvar, 'completeLesson', { lessonId: id });
    expect(done.status, done.text).toBe(200);
    const t = await act(anvar, 'beginQuiz', { quizId: id + '-q' });
    expect(t.status, t.text).toBe(200);
    expect(t.text).not.toContain('"answer"');
    const attempt = t.json.attempt || t.json;
    const q = (t.json.questions || attempt.questions)[0];
    const res = await act(anvar, 'submitQuiz', {
      attemptId: attempt.id,
      answers: { [q.id]: 'Daromad minus xarajat' },
    });
    expect(res.status, res.text).toBe(200);
    const mine = async () =>
      (await worksView(admin, '?journal=' + A)).json.rows.find((r: any) => r.id === anvar.id);
    expect(await mine()).toMatchObject({ read: 1, scores: { [id]: 100 }, group: 'G-1' });
    const place = await call(learnPost, anvar, '/api/learn', {
      op: 'place',
      lesson: A + '-l2',
      slide: 0,
    });
    expect(place.status, place.text).toBe(200);
    expect((await call(learnGet, anvar, '/api/learn')).text).toContain(A + '-l2');

    await call(accountsPost, admin, '/api/accounts', {
      action: 'group',
      userId: anvar.id,
      group: '',
      reason: 'boshqa guruh ekan',
    });
    expect(await mine()).toMatchObject({ read: 1, scores: { [id]: 100 }, group: '' });
    // eski guruh o'qituvchisi keyingi so'rovdayoq ko'rmaydi, darslar esa ochiq qoladi
    expect((await worksView(dilnoza, '?journal=' + A)).json.rows).toEqual([]);
    expect((await open(anvar, id)).status).toBe(200);
    // baho: faqat o'qigan odam, bitta
    expect((await works(bobur, { op: 'review', id: A, stars: 5, text: '' })).status).toBe(403);
    expect((await works(anvar, { op: 'review', id: A, stars: 5, text: 'Foydali' })).status).toBe(
      200,
    );
    expect((await works(anvar, { op: 'review', id: A, stars: 4, text: 'Foydali' })).status).toBe(
      200,
    );
    expect(await query('select stars from course_reviews')).toEqual([{ stars: 4 }]);
  });

  it('nashrdan keyingi qoralama saytni buzmaydi; yangi nusxada natija saqlanadi, olib tashlangan dars yashiriladi', async () => {
    let v = (await worksView(dilnoza, '?id=' + A)).json;
    const next: WorkDraft = {
      ...v.draft,
      title: 'Kurs A — yangilangan',
      lessons: [v.draft.lessons[0], lesson('l3', 'Uchinchi dars')],
    };
    v = { ...v, ...(await works(dilnoza, { op: 'save', id: A, rev: v.rev, draft: next })).json };
    expect((await state(anvar)).courses.find((c: any) => c.id === A).title).toBe('Kurs A');
    expect((await worksView(dilnoza)).json.works[0].changed).toBe(true);
    await release(dilnoza, admin, A, next);
    const s = await state(anvar);
    expect(s.courses.find((c: any) => c.id === A).title).toBe('Kurs A — yangilangan');
    expect(s.lessons.filter((l: any) => l.courseId === A).map((l: any) => l.id)).toEqual([
      A + '-l1',
      A + '-l3',
    ]);
    expect((await open(anvar, A + '-l2')).status).toBe(403);
    expect(
      (await worksView(admin, '?journal=' + A)).json.rows.find((r: any) => r.id === anvar.id),
    ).toMatchObject({ read: 1, scores: { [A + '-l1']: 100 } });
  });

  it('pullik kurs: guruh so‘rovi darsni bepul ochmaydi; to‘lovdan keyin dars, fayl ochiladi va guruh almashsa ham qoladi', async () => {
    const d = (await worksView(dilnoza, '?id=' + A)).json.draft as WorkDraft;
    const pdf = d.lessons[0].files[0].id;
    await setCourse(A, '100 000');
    const board = (await call(platformGet, admin, '/api/platform?view=courseAccessAdmin&list=1'))
      .json;
    expect(board.list.find((c: any) => c.id === A)).toMatchObject({ paid: true, price: '100 000' });
    const yangi = await account('Yangi Sinov');
    const lessonId = A + '-l1';
    const shut = async () => {
      expect((await open(yangi, lessonId)).status).toBeGreaterThanOrEqual(400);
      expect(
        (await act(yangi, 'beginQuiz', { quizId: lessonId + '-q' })).status,
      ).toBeGreaterThanOrEqual(400);
      expect((await fileOf(yangi, pdf)).status).toBeGreaterThanOrEqual(400);
      expect((await fileOf(yangi, pdf, true)).body.includes(PDF)).toBe(false);
    };
    await shut();
    await join(yangi, A, 'G-1');
    await shut();
    // ro'yxatda mazmun ham, fayl id si ham yo'q
    const seen = JSON.stringify(await state(yangi));
    expect(seen).not.toContain('yopiq mazmun');
    expect(seen).not.toContain(pdf);
    // ulush belgilanmaguncha sotuv ochilmaydi; 80% faqat sinov misoli
    expect((await pay(yangi, { op: 'open', kind: 'course', product: A })).status).toBe(409);
    const share = await finance(admin, {
      op: 'share',
      scope: 'person',
      kind: 'course',
      ref: dilnoza.id,
      percent: 80,
      by: 'platform',
      from: '',
      reason: 'Sinov kelishuvi',
      ...sure(admin),
    });
    expect(share.status, share.text).toBe(200);
    await buy(yangi, admin, 'course', A);
    const [sold] = await query<{ payee_id: string; payee_bps: number }>(
      'select payee_id, payee_bps from purchases where product = $1',
      [A],
    );
    expect(sold).toEqual({ payee_id: dilnoza.id, payee_bps: 8000 });
    expect((await open(yangi, lessonId)).status).toBe(200);
    expect((await fileOf(yangi, pdf)).body.equals(PDF)).toBe(true);
    await call(accountsPost, admin, '/api/accounts', {
      action: 'group',
      userId: yangi.id,
      group: 'G-2',
      reason: 'sinov',
    });
    expect((await fileOf(yangi, pdf)).status).toBe(200);
    // mehmon: fayl yo'q, muqova bor
    expect((await fileOf(null, pdf)).status).toBe(404);
    expect((await fileOf(null, d.cover!)).status).toBe(200);
    // guruhga bepul: faqat tasdiqlangan guruh, guruhdan chiqsa — yopiladi, xarid esa qoladi
    await setCourse(A, '100 000', true, ['G-2']);
    expect((await open(malika, lessonId)).status).toBe(200);
    await call(accountsPost, admin, '/api/accounts', {
      action: 'group',
      userId: malika.id,
      group: 'G-1',
      reason: 'sinov',
    });
    expect((await open(malika, lessonId)).status).toBeGreaterThanOrEqual(400);
    expect((await open(yangi, lessonId)).status).toBe(200);
  });

  it('bepul sinov darsi: faqat admin tasdiqlagan dars va ilova; test, qolgan darslar va natija yopiq', async () => {
    const mehmon = await account('Mehmon Sinov');
    const v = (await worksView(dilnoza, '?id=' + A)).json;
    const hidden = (await upload(dilnoza, A, 'file', PDF, 'Yopiq.pdf')).json.file,
      shown = v.draft.lessons[0].files[0];
    const next: WorkDraft = {
      ...v.draft,
      lessons: [
        { ...v.draft.lessons[0], files: [shown, hidden], trial: true },
        ...v.draft.lessons.slice(1),
      ],
    };
    // o'qituvchi belgilamagan darsni admin sinovga ocholmaydi
    const saved = (await works(dilnoza, { op: 'save', id: A, rev: v.rev, draft: next })).json;
    const sent = (await works(dilnoza, { op: 'submit', id: A, rev: saved.rev })).json;
    const version = sent.versions[0].version;
    await works(admin, { op: 'decide', id: A, version, approve: true, note: '' });
    expect((await works(admin, { op: 'publish', id: A, version, trial: { l3: [] } })).status).toBe(
      400,
    );
    expect(
      (await works(admin, { op: 'publish', id: A, version, trial: { l1: ['begona_fayl_id'] } }))
        .status,
    ).toBe(400);
    expect(
      (await works(admin, { op: 'publish', id: A, version, trial: { l1: [shown.id] } })).status,
    ).toBe(200);
    for (const p of [null, mehmon]) {
      const t = await trialOf(p, A + '-l1');
      expect(t.status, t.text).toBe(200);
      expect(t.json).toMatchObject({ sample: true, hidden: 1, price: '100 000' });
      expect(t.json.files.map((f: any) => f.id)).toEqual([shown.id]);
      expect((await trialOf(p, A + '-l3')).status).toBe(404);
      expect((await fileOf(p, shown.id)).status).toBe(200);
      expect((await fileOf(p, hidden.id)).status).toBeGreaterThanOrEqual(400);
    }
    expect((await open(mehmon, A + '-l1')).status).toBeGreaterThanOrEqual(400);
    expect((await act(mehmon, 'beginQuiz', { quizId: A + '-l1-q' })).status).toBeGreaterThanOrEqual(
      400,
    );
    expect(await query('select 1 from progress where user_id = $1', [mehmon.id])).toHaveLength(0);
    expect(
      await query('select 1 from course_members where user_id = $1', [mehmon.id]),
    ).toHaveLength(0);
    // ro'yxatda «Bepul» belgisi; kurs bepul bo'lsa belgi ham, sinov ham yo'q
    const l1 = async () => (await state(mehmon)).lessons.find((l: any) => l.id === A + '-l1');
    expect((await l1()).trial).toBe(true);
    await setCourse(A, '', false);
    expect((await l1()).trial).toBeUndefined();
    expect((await trialOf(null, A + '-l1')).status).toBe(404);
    await setCourse(A, '100 000');
  });

  it('5-holat: ikkita sinov darsi ochiq, uchinchisi yopiq; almashsa ham xaridorning huquqi qoladi', async () => {
    const xaridor = await account('Xaridor Sinov'),
      mehmon = await account('Sinovchi Mehmon');
    // o'qituvchi belgilaydi → admin aynan shu darslarni tasdiqlab nashr qiladi
    const release = async (trials: string[]) => {
      const v = (await worksView(dilnoza, '?id=' + A)).json;
      const now = (v.draft as WorkDraft).lessons;
      const full = now.some((l) => l.id === 'l4') ? now : [...now, lesson('l4', 'To‘rtinchi')];
      const lessons = full.map((l) => ({
        ...l,
        trial: trials.includes(l.id),
      }));
      const saved = await works(dilnoza, {
        op: 'save',
        id: A,
        rev: v.rev,
        draft: { ...v.draft, lessons },
      });
      expect(saved.status, saved.text).toBe(200);
      const sent = await works(dilnoza, { op: 'submit', id: A, rev: saved.json.rev });
      if (sent.status !== 200) return sent;
      const version = sent.json.versions[0].version;
      await works(admin, { op: 'decide', id: A, version, approve: true, note: '' });
      return works(admin, {
        op: 'publish',
        id: A,
        version,
        trial: Object.fromEntries(trials.map((t) => [t, []])),
      });
    };
    const [one, two, three] = ['l1', 'l3', 'l4'];
    // uchta sinov darsi yoki hamma dars — mumkin emas
    expect((await release([one, two, three])).status).toBe(400);
    expect((await release([one, two])).status).toBe(200);
    const codes = async (p: Person | null) =>
      Promise.all([one, two, three].map(async (l) => (await trialOf(p, `${A}-${l}`)).status));
    expect(await codes(mehmon)).toEqual([200, 200, 404]);
    expect(await codes(null)).toEqual([200, 200, 404]);
    expect((await open(mehmon, `${A}-${three}`)).status).toBeGreaterThanOrEqual(400);
    // sinov javobi hech qayerda saqlanmaydi (oflayn nusxa ham qolmaydi) va test javobini bermaydi
    const raw = await trialOf(mehmon, `${A}-${one}`);
    expect(raw.text).not.toMatch(/Daromad minus xarajat|"answer"/);
    await buy(xaridor, admin, 'course', A);
    const rights = async () => {
      for (const l of [one, two, three])
        expect((await open(xaridor, `${A}-${l}`)).status, l).toBe(200);
      expect(await status(xaridor, 'course', A)).toMatchObject({ can: false, why: 'owned' });
      expect((await state(xaridor)).paid[A].ok).toBe(true);
    };
    await rights();
    // almashdi: endi faqat uchinchi dars sinov; xaridorga hammasi avvalgidek ochiq
    expect((await release([three])).status).toBe(200);
    expect(await codes(mehmon)).toEqual([404, 404, 200]);
    await rights();
    const seen = (await state(mehmon)).lessons
      .filter((l: any) => l.courseId === A && l.trial)
      .map((l: any) => l.id);
    expect(seen).toEqual([`${A}-${three}`]);
  });

  it('arxiv: ro‘yxatdan chiqadi, yangi yozilish yo‘q, sotib olgan davom etadi; modul o‘chiq bo‘lsa hammasi 404', async () => {
    const xaridor = await account('Xaridor Sinov');
    await buy(xaridor, admin, 'course', A);
    expect((await works(dilnoza, { op: 'archive', id: A, on: true })).status).toBe(403);
    expect((await works(admin, { op: 'archive', id: A, on: true })).status).toBe(200);
    const yangi = await account('Kechikkan Sinov');
    expect((await state(yangi)).courses.some((c: any) => c.id === A)).toBe(false);
    expect((await trialOf(null, A + '-l1')).status).toBe(404);
    expect((await join(yangi, A, '')).status).toBeGreaterThanOrEqual(400);
    expect((await open(xaridor, A + '-l1')).status).toBe(200);
    expect((await state(xaridor)).courses.some((c: any) => c.id === A)).toBe(true);
    await works(admin, { op: 'archive', id: A, on: false });
    // B kurs va asosiy kurs joyida
    expect((await state(yangi)).courses.some((c: any) => c.id === B)).toBe(true);

    const on = process.env.UNISTAY_MODULES!;
    process.env.UNISTAY_MODULES = on.replace(',+teacher-courses', ',-teacher-courses');
    try {
      expect((await worksView(dilnoza)).status).toBe(404);
      expect((await trialOf(null, A + '-l1')).status).toBe(404);
      expect((await state(yangi)).courses.some((c: any) => c.id === B)).toBe(false);
      expect((await open(xaridor, A + '-l1')).status).toBeGreaterThanOrEqual(400);
    } finally {
      process.env.UNISTAY_MODULES = on;
    }
  });
});

describe.skipIf(!APP_URL || !OWNER_URL)('16: 0011 migratsiyasi eski ma’lumot nusxasida', () => {
  it('asosiy kursga yozilganlar, kutayotgan so‘rov va tasdiqlangan guruh yo‘qolmaydi', async () => {
    await closePool();
    const c = new pg.Client({ connectionString: OWNER_URL });
    await c.connect();
    try {
      const t = await c.query(`select tablename from pg_tables where schemaname = 'public'`);
      for (const r of t.rows) await c.query(`drop table if exists "${r.tablename}" cascade`);
      await migrate(c, { upTo: 10 });
      await c.query(`insert into groups (id, title) values ('E-1', 'E-1'), ('E-2', 'E-2')`);
      const user = (id: string, group: string | null, status = 'active') =>
        c.query(
          `insert into users (id, login, display_name, role, group_id, learner_type, status, data)
           values ($1, $1, $1, 'student', $2, $3, $4, '{}')`,
          [id, group, group ? 'university' : 'independent', status],
        );
      await user('guruhsiz', null);
      await user('kutmoqda', null);
      await user('guruhli', 'E-1');
      await user('yozilgan-guruhli', 'E-2');
      await user('begona', null);
      await user('ochirilgan', 'E-1', 'deleted');
      await c.query(
        `insert into course_members (user_id, group_request, requested_at) values
           ('guruhsiz', null, null), ('kutmoqda', 'E-1', '2026-11-01'), ('yozilgan-guruhli', null, null)`,
      );
      await migrate(c);
      const { rows } = await c.query(
        'select user_id, course_id, with_group from course_members order by user_id',
      );
      expect(rows).toEqual([
        { user_id: 'guruhli', course_id: 'tad-asoslari', with_group: true },
        { user_id: 'guruhsiz', course_id: 'tad-asoslari', with_group: false },
        { user_id: 'kutmoqda', course_id: 'tad-asoslari', with_group: true },
        { user_id: 'yozilgan-guruhli', course_id: 'tad-asoslari', with_group: true },
      ]);
      const req = await c.query('select user_id, group_id, course_id from group_requests');
      expect(req.rows).toEqual([
        { user_id: 'kutmoqda', group_id: 'E-1', course_id: 'tad-asoslari' },
      ]);
      // bir odam bir kursga ikki marta yozilmaydi, ikkinchi kurs esa alohida qator
      await expect(
        c.query(
          `insert into course_members (user_id, course_id) values ('guruhli', 'tad-asoslari')`,
        ),
      ).rejects.toThrow();
      await c.query(`insert into course_members (user_id, course_id) values ('guruhli', 'k2')`);
    } finally {
      await c.end();
    }
  });
});
