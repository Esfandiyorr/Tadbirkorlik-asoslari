import { existsSync } from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '@/lib/server/unistay/db';
import { anonymize } from '@/lib/server/unistay/accounts';
import { sweepDocs } from '@/lib/server/teacher-apply';
import { extraCourses } from '@/lib/seed';
import { EMPTY_APPLY, applyGaps } from '@/lib/teacher-apply';
import { GET as applyGet, POST as applyPost } from '@/app/api/teacher-apply/route';
import { GET as tasksGet } from '@/app/api/admin/tasks/route';
import { GET as worksGet, POST as worksPost } from '@/app/api/teacher-courses/route';
import { GET as accountsGet } from '@/app/api/accounts/route';
import { GET as cabinetGet } from '@/app/api/cabinet/route';
import { GET as servicesGet } from '@/app/api/services/route';
import { GET as skinGet } from '@/app/api/skin/route';
import { GET as platformGet } from '@/app/api/platform/route';
import { GET as noticesGet } from '@/app/api/notices/route';
import { GET as fileGet } from '@/app/api/files/[id]/route';
import {
  APP_URL,
  OWNER_URL,
  account,
  buy,
  call,
  finance,
  financeView,
  picture,
  requisites,
  setCourse,
  start,
  status,
  stop,
  sure,
  type Person,
} from './commerce-app';

/* 🎓 16.1-7: «O'qituvchi bo'lish» arizasi (qabul sinovlarining 5-holati). Haqiqiy PostgreSQL va API, sun'iy hisoblar. */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const run = APP_URL && OWNER_URL ? describe : describe.skip;
const PAID = extraCourses.find((c) => c.paid)!.id;
const DAY = 86400_000;
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n');

const act = (p: Person | null, body: unknown) => call(applyPost, p, '/api/teacher-apply', body);
const mine = async (p: Person) => (await call(applyGet, p, '/api/teacher-apply')).json;
const upload = (p: Person, kind: string, bytes: Buffer, name: string) =>
  call(applyPost, p, '/api/teacher-apply', { op: 'file', kind }, { field: 'file', bytes, name });
const doc = (p: Person | null, id: string) =>
  call(applyGet, p, '/api/teacher-apply?file=' + encodeURIComponent(id));
const desk = (p: Person, q = '') => call(applyGet, p, '/api/teacher-apply?view=desk' + q);
const one = (p: Person, id: string) => call(applyGet, p, '/api/teacher-apply?view=one&id=' + id);
const tasks = async (p: Person) =>
  (
    (await call(tasksGet, p, '/api/admin/tasks')).json.tasks as { key: string; href: string }[]
  ).filter((t) => t.key.startsWith('a:'));
const roleOf = async (p: Person) =>
  (await query<{ role: string }>('select role from users where id = $1', [p.id]))[0].role;
const data = (over = {}) => ({
  ...EMPTY_APPLY,
  specialty: 'Buxgalteriya hisobi',
  years: 6,
  experience: 'Kichik korxonada olti yil buxgalter bo‘lib ishlaganman.',
  direction: 'Soliq va hisobot asoslari',
  lesson: 'Birinchi dars: daromad, xarajat va foyda qanday hisoblanadi.',
  ...over,
});
const save = async (p: Person, over = {}) => {
  const v = await mine(p);
  const open = ['draft', 'question'].includes(v.app?.state) ? v.app.v : null;
  return act(p, { op: 'save', v: open, data: data(over) });
};
const send = async (p: Person, extra = {}) => {
  const v = await mine(p);
  return act(p, { op: 'send', v: v.app.v, docDays: v.docDays, agree: true, ...extra });
};

run('16.1-7: o‘qituvchilik arizasi (PostgreSQL)', () => {
  let admin: Person, second: Person, anvar: Person, codes: string[];
  const term = (days: number) => act(admin, { op: 'term', days, ...sure(admin) });
  const ready = async (name: string, role = 'student', o = {}) => {
    const p = await account(name, role, o);
    await save(p);
    return p;
  };
  const judge = async (op: string, id: string, text = '', by = admin, extra = {}) =>
    act(by, {
      op,
      id,
      v: (await one(by, id)).json.app.v,
      text,
      ...(op === 'approve' ? sure(by) : {}),
      ...extra,
    });

  beforeAll(async () => {
    await start(
      '+admin,+admin-tasks,+files,+finance,+teaching,+teacher-courses,+teacher-apply,+services,+my-cabinet,+skins',
    );
    admin = await account('Admin Birinchi', 'admin');
    second = await account('Admin Ikkinchi', 'admin');
    codes = [...admin.codes];
    anvar = await account('Anvar Sinovov');
  });
  afterAll(stop);
  beforeEach(async () => {
    await query('update mfa_recovery_codes set used_at = null');
    admin.codes = [...codes];
  });

  it('muddat belgilanmaguncha: qoralama saqlanadi, lekin hujjat va ariza qabul qilinmaydi', async () => {
    const empty = await mine(anvar);
    expect(empty).toMatchObject({ docDays: null, already: false, app: null });
    expect((await save(anvar, { experience: '' })).json.app).toMatchObject({ state: 'draft' });
    const file = await upload(anvar, 'diploma', PDF, 'diplom.pdf');
    expect(file.status).toBe(409);
    expect(file.json.error).toContain('saqlash muddati hali belgilanmagan');
    const v = await mine(anvar);
    expect((await act(anvar, { op: 'send', v: v.app.v, docDays: 30, agree: true })).json.code).toBe(
      'NO_TERM',
    );
    // administratorga bitta sozlash ishi chiqadi, belgilangach yo'qoladi
    expect((await tasks(admin)).map((t) => t.key)).toEqual(['a:muddat']);
    // muddatni faqat moliyaviy vakolatli administrator, parol va 2FA kodi bilan belgilaydi
    expect((await act(second, { op: 'term', days: 30, ...sure(second) })).status).toBe(403);
    expect(
      (await act(admin, { op: 'term', days: 30, password: 'xato', code: '1' })).json.code,
    ).toBe('PASSWORD');
    expect((await term(30)).json.docDays).toBe(30);
    expect((await mine(anvar)).docDays).toBe(30);
    expect(await tasks(admin)).toEqual([]);
    // moliya bo'limidagi sozlama bilan bitta joy
    expect((await financeView(admin, 'view=desk')).json.data.docDays).toBe(30);
  });

  it('to‘liq bo‘lmagan ariza ketmaydi; rozilik va ko‘rsatilgan muddat shart; ikki oyna bir-birini bosmaydi', async () => {
    expect(applyGaps(data(), [])).toEqual([]);
    expect(applyGaps({ ...EMPTY_APPLY }, [])).toEqual([
      'specialty',
      'years',
      'experience',
      'direction',
      'lesson',
    ]);
    expect(applyGaps(data({ link: 'http://bad' }), [])).toEqual(['link']);
    expect((await send(anvar)).status).toBe(400);
    const v = (await mine(anvar)).app.v;
    const [a, b] = await Promise.all([
      act(anvar, { op: 'save', v, data: data() }),
      act(anvar, { op: 'save', v, data: data({ specialty: 'Boshqa oyna' }) }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    await save(anvar);
    expect((await send(anvar, { agree: false })).status).toBe(400);
    const old = await send(anvar, { docDays: 90 });
    expect(old).toMatchObject({ status: 409, json: { code: 'TERM' } });
    expect((await save(anvar, { experience: 'Kartam 8600 0000 0000 0007 shu' })).status).toBe(400);
    // qo'shimcha maydon (masalan, rol) qabul qilinmaydi
    expect(
      (
        await act(anvar, {
          op: 'save',
          v: (await mine(anvar)).app.v,
          data: { ...data(), role: 'admin' },
        })
      ).status,
    ).toBe(400);
  });

  let diploma = '',
    id = '';
  it('fayl turi baytlardan aniqlanadi; hajm, son va soxta fayl tekshiriladi', async () => {
    expect((await upload(anvar, 'diploma', Buffer.from('<script>'), 'diplom.pdf')).status).toBe(
      415,
    );
    expect(
      (await upload(anvar, 'diploma', Buffer.concat([Buffer.from('MZ'), PDF]), 'a.pdf')).status,
    ).toBe(415);
    expect(
      (await upload(anvar, 'boshqa', PDF, 'a.pdf')).status,
      'noma’lum tur qabul qilinmaydi',
    ).toBe(400);
    const ok = await upload(anvar, 'diploma', PDF, 'mening "diplomim".exe');
    expect(ok.status, ok.text).toBe(200);
    expect(ok.json.app.files[0]).toMatchObject({ kind: 'diploma', type: 'application/pdf' });
    for (let i = 0; i < 5; i++)
      expect((await upload(anvar, 'certificate', await picture(40, 40), 's.png')).status).toBe(200);
    expect((await upload(anvar, 'lesson', PDF, 'yettinchi.pdf')).status).toBe(409);
    const extra = (await mine(anvar)).app.files[5].id;
    const gone = await act(anvar, { op: 'unfile', file: extra });
    expect(gone.json.app.files).toHaveLength(5);
    expect((await doc(anvar, extra)).status).toBe(404);
    diploma = gone.json.app.files[0].id;
  });

  it('hujjatni faqat egasi va administrator ochadi; begona odam, o‘qituvchi va umumiy fayl yo‘li — yo‘q', async () => {
    const other = await account('Bobur Sinovov'),
      teacher = await account('Ustoz Sinovov', 'teacher'),
      weak = await account('Admin Kodsiz', 'admin', { mfa: false });
    const own = await doc(anvar, diploma);
    expect([own.status, own.type]).toEqual([200, 'application/pdf']);
    // qoralamadagi hujjatni administrator ham ko'rmaydi
    expect((await doc(admin, diploma)).status).toBe(404);
    expect((await send(anvar)).status).toBe(200);
    id = (await mine(anvar)).app.id;
    expect((await doc(admin, diploma)).status).toBe(200);
    for (const p of [other, teacher]) {
      expect((await doc(p, diploma)).status).toBe(404);
      expect((await one(p, id)).status).toBe(403);
      expect((await desk(p)).status).toBe(403);
    }
    expect((await doc(null, diploma)).status).toBe(401);
    expect((await doc(weak, diploma)).json.code).toBe('MFA_REQUIRED');
    const signed = await call(fileGet, other, `/api/files/${diploma}?exp=9999999999&sig=x`);
    expect([403, 404]).toContain(signed.status);
    const seen = await query<{ n: string }>(
      `select count(*) as n from audit_log where action = 'application.file' and target = $1`,
      [id],
    );
    expect(Number(seen[0].n)).toBe(1);
  });

  it('ariza yuborish hech qanday huquq bermaydi; o‘ziga o‘zi vakolat ololmaydi', async () => {
    expect(await roleOf(anvar)).toBe('student');
    expect((await call(worksGet, anvar, '/api/teacher-courses')).status).toBe(403);
    expect((await call(accountsGet, anvar, '/api/accounts')).status).toBe(403);
    expect((await tasks(admin)).length).toBe(1);
    expect((await tasks(admin))[0].href).toBe('#ishlar/ariza/' + id);
    const v = (await mine(anvar)).app.v;
    for (const op of ['approve', 'reject', 'ask'])
      expect(
        (
          await act(anvar, {
            op,
            id,
            v,
            text: 'o‘zim tasdiqladim',
            ...(op === 'approve' ? { password: 'x', code: '1' } : {}),
          })
        ).status,
      ).toBe(403);
    // yuborilgan ariza va hujjat o'zgarmaydi: avval qaytarib olinadi
    expect((await save(anvar)).status).toBe(409);
    expect((await upload(anvar, 'lesson', PDF, 'a.pdf')).status).toBe(409);
    expect((await act(anvar, { op: 'unfile', file: diploma })).status).toBe(409);
    expect(await roleOf(anvar)).toBe('student');
  });

  it('qo‘shimcha ma’lumot so‘raladi, egasi javob beradi; xabar bir marta va shu bitta ishda', async () => {
    const asked = await judge('ask', id, 'Diplomning ikkinchi sahifasini ham yuboring.');
    expect(asked.json.app.state).toBe('question');
    const list = (await call(noticesGet, anvar, '/api/notices')).json.list;
    expect(list[0]).toMatchObject({ title: '❓ Arizangiz bo‘yicha savol bor', url: '/#ariza' });
    expect((await mine(anvar)).app.thread[0].text).toContain('ikkinchi sahifasini');
    expect((await send(anvar)).status, 'javobsiz ketmaydi').toBe(400);
    expect((await upload(anvar, 'diploma', PDF, 'ikkinchi.pdf')).status).toBe(200);
    expect((await send(anvar, { text: 'Ikkinchi sahifani qo‘shdim.' })).json.app).toMatchObject({
      state: 'sent',
      docDays: 30,
    });
    expect((await tasks(admin)).map((t) => t.key)).toEqual(['a:' + id]);
    const c = (await one(admin, id)).json;
    expect(c.app.files).toHaveLength(6);
    expect(c.log.map((x: any) => x.action)).toEqual([
      'apply.answered',
      'apply.asked',
      'apply.sent',
    ]);
    expect(JSON.stringify(c.log)).not.toContain('Ikkinchi sahifani');
  });

  it('tasdiq bir marta o‘qituvchi vakolatini qo‘shadi; xarid, guruh va ballar saqlanadi', async () => {
    await requisites(admin);
    await setCourse(PAID, '100 000');
    const learner = await account('Malika Sinovova', 'student', { group: 'SINOV-1' });
    await account('Guruhdosh Sinovov', 'student', { group: 'SINOV-1' });
    expect(
      (
        await finance(admin, {
          op: 'share',
          scope: 'platform',
          kind: 'course',
          ref: '',
          percent: 0,
          by: 'platform',
          from: '',
          reason: 'Sinov kelishuvi',
          ...sure(admin),
        })
      ).status,
    ).toBe(200);
    await buy(learner, admin, 'course', PAID);
    await query(`insert into lesson_points (user_id, lesson_id, points) values ($1, 'm1', 7.5)`, [
      learner.id,
    ]);
    await save(learner);
    await send(learner);
    const aid = (await mine(learner)).app.id;
    // parolsiz va kodsiz tasdiq yo'q
    expect(
      (await judge('approve', aid, '', admin, { password: 'xato', code: '000000' })).json.code,
    ).toBe('PASSWORD');
    expect(await roleOf(learner)).toBe('student');
    const v = (await one(admin, aid)).json.app.v;
    const both = await Promise.all([
      act(admin, { op: 'approve', id: aid, v, text: 'Xush kelibsiz', ...sure(admin) }),
      act(second, { op: 'approve', id: aid, v, text: '', ...sure(second) }),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await roleOf(learner)).toBe('teacher');
    const fixes = await query<{ field: string }>(
      `select field from corrections where user_id = $1`,
      [learner.id],
    );
    expect(fixes.map((x) => x.field)).toEqual(['role']);
    // guruh, xarid va ball joyida
    const view = await mine(learner);
    expect(view).toMatchObject({
      already: true,
      mfa: false,
      app: { state: 'approved' },
      kept: { group: 'SINOV-1', points: 7.5, purchases: 1 },
    });
    // qayta to'lov so'ralmaydi
    expect(await status(learner, 'course', PAID)).toMatchObject({ can: false, why: 'owned' });
    const st = (await call(platformGet, learner, '/api/platform')).json;
    expect(st.user).toMatchObject({ role: 'teacher', classId: 'SINOV-1' });
    expect(st.paid[PAID].ok).toBe(true);
    // ikki bosqichli kirishsiz o'qituvchi bo'limi ham ochilmaydi
    expect((await call(worksGet, learner, '/api/teacher-courses')).json.code).toBe('MFA_REQUIRED');
    // o'z kabineti, buyurtmalari va dizayni esa yopilmaydi; xodim ko'rinishi — ikkinchi bosqichdan keyin
    expect((await call(cabinetGet, learner, '/api/cabinet')).json.pays).toMatchObject({
      ok: true,
      v: [{ state: 'paid' }],
    });
    expect((await call(skinGet, learner, '/api/skin')).status).toBe(200);
    expect((await call(servicesGet, learner, '/api/services')).status).toBe(200);
    for (const q of ['work=1', 'maker=me', 'admin=1'])
      expect((await call(servicesGet, learner, '/api/services?' + q)).json.code).toBe(
        'MFA_REQUIRED',
      );
    expect(
      (await query('select 1 from group_staff where user_id = $1', [learner.id])).length,
      'guruh o‘zi biriktirilmaydi',
    ).toBe(0);
    const notes = (await call(noticesGet, learner, '/api/notices')).json.list;
    expect(notes.filter((n: any) => n.title === '🎓 Arizangiz tasdiqlandi')).toHaveLength(1);
    expect((await act(learner, { op: 'save', v: null, data: data() })).status).toBe(409);
  });

  it('yangi o‘qituvchi: kursni o‘zi nashr qila olmaydi, guruh ro‘yxatini ko‘rmaydi', async () => {
    const p = await ready('Dilnoza Sinovova', 'student', { group: 'SINOV-1' });
    await send(p);
    await judge('approve', (await mine(p)).app.id);
    await query(`update sessions set mfa_at = now() where user_id = $1`, [p.id]);
    const made = await call(worksPost, p, '/api/teacher-courses', {
      op: 'create',
      title: 'Sinov kursi',
    });
    expect(made.status, made.text).toBe(200);
    const kurs = made.json.id || made.json.work?.id;
    expect(
      (
        await call(worksPost, p, '/api/teacher-courses', {
          op: 'publish',
          id: kurs,
          version: 1,
          trial: {},
        })
      ).status,
    ).toBe(403);
    const people = await call(accountsGet, p, '/api/accounts');
    expect(people.text).not.toContain('Guruhdosh Sinovov');
  });

  it('ijrochi o‘qituvchi bo‘lsa, ijrochilik vakolati ham qoladi', async () => {
    const p = await ready('Ijrochi Sinovov', 'executor');
    await send(p);
    await judge('approve', (await mine(p)).app.id);
    expect(await roleOf(p)).toBe('teacher');
    const { dutiesOf } = await import('@/lib/server/admin/duties');
    expect(await dutiesOf({ id: p.id, role: 'teacher' })).toEqual(['executor']);
  });

  it('rad etish sabab bilan; egasi sababni ko‘radi va qaytadan yuboradi; o‘z arizasi bo‘yicha qaror yo‘q', async () => {
    const p = await ready('Jasur Sinovov');
    await send(p);
    const first = (await mine(p)).app.id;
    expect((await judge('reject', first, 'yo')).status).toBe(400);
    expect((await judge('reject', first, 'Tajriba bu yo‘nalishga mos emas.')).status).toBe(200);
    expect((await mine(p)).app).toMatchObject({
      state: 'rejected',
      answer: 'Tajriba bu yo‘nalishga mos emas.',
    });
    expect(await roleOf(p)).toBe('student');
    expect((await judge('approve', first)).status).toBe(409);
    expect((await save(p, { direction: 'Marketing' })).json.app).toMatchObject({
      state: 'draft',
      answer: '',
    });
    await send(p);
    const again = (await mine(p)).app.id;
    expect(again).not.toBe(first);
    expect((await one(admin, again)).json.person.before).toHaveLength(1);
    // administrator bo'lib qolgan odam o'z arizasini tasdiqlay olmaydi
    await query(`update users set role = 'admin' where id = $1`, [p.id]);
    await query(`update sessions set mfa_at = now() where user_id = $1`, [p.id]);
    const v = (await one(admin, again)).json.app.v;
    expect((await act(p, { op: 'reject', id: again, v, text: 'O‘zim yopdim' })).status).toBe(403);
    await query(`update users set role = 'student' where id = $1`, [p.id]);
  });

  it('qaytarib olish: tuzatish uchun yoki butunlay — hujjatlar darhol o‘chadi', async () => {
    const p = await ready('Nodira Sinovova');
    const f = (await upload(p, 'diploma', PDF, 'd.pdf')).json.app.files[0].id;
    await send(p);
    const sent = (await mine(p)).app;
    const queued = async () => (await tasks(admin)).some((t) => t.key === 'a:' + sent.id);
    expect(await queued()).toBe(true);
    expect((await act(p, { op: 'edit', v: sent.v })).json.app.state).toBe('draft');
    expect(await queued()).toBe(false);
    await send(p);
    const app = (await mine(p)).app;
    expect((await act(p, { op: 'withdraw', v: app.v })).json.app.state).toBe('withdrawn');
    expect((await one(admin, app.id)).status).toBe(404);
    expect((await doc(p, f)).status).toBe(404);
    expect(existsSync(path.join(process.env.UNISTAY_FILES_DIR!, f))).toBe(false);
    const [row] = await query<{ data: object; deleted: boolean }>(
      `select t.data, f.deleted_at is not null as deleted from teacher_applications t, files f
        where t.id = $1 and f.id = $2`,
      [app.id, f],
    );
    expect(row).toEqual({ data: {}, deleted: true });
  });

  it('saqlash muddati: qarordan keyin hujjat o‘chadi; muddat o‘zgarsa eski kelishuv saqlanadi', async () => {
    const p = await ready('Sardor Sinovov');
    const f = (await upload(p, 'diploma', PDF, 'd.pdf')).json.app.files[0].id;
    await send(p);
    expect((await term(90)).json.docDays).toBe(90);
    const aid = (await mine(p)).app.id;
    await judge('reject', aid, 'Hozircha bu yo‘nalish yopiq.');
    const app = (await mine(p)).app;
    expect(app.docDays).toBe(30);
    expect(Math.round((app.docsUntil - Date.now()) / DAY)).toBe(30);
    expect(await sweepDocs(true)).toBe(0);
    expect((await doc(p, f)).status).toBe(200);
    // muddat o'tdi: avval ochilmaydi, keyin ombordan ham o'chadi
    await query(
      `update teacher_applications set docs_until = now() - interval '1 minute' where id = $1`,
      [aid],
    );
    expect((await doc(p, f)).status).toBe(404);
    expect((await doc(admin, f)).status).toBe(404);
    expect((await mine(p)).app.files).toEqual([]);
    expect(await sweepDocs(true)).toBe(1);
    expect(
      (await query('select 1 from files where id = $1 and deleted_at is null', [f])).length,
    ).toBe(0);
    // tashlab ketilgan qoralama
    const lazy = await ready('Kamola Sinovova');
    await upload(lazy, 'diploma', PDF, 'd.pdf');
    await query(
      `update teacher_applications set updated_at = now() - interval '91 days' where user_id = $1`,
      [lazy.id],
    );
    expect(await sweepDocs(true)).toBe(1);
    expect((await mine(lazy)).app).toMatchObject({ state: 'draft', files: [] });
  });

  it('hisob o‘chirilsa arizadagi shaxsiy ma’lumot va hujjatlar ham o‘chadi', async () => {
    const p = await ready('Umida Sinovova');
    const f = (await upload(p, 'diploma', PDF, 'd.pdf')).json.app.files[0].id;
    await send(p);
    const aid = (await mine(p)).app.id;
    await anonymize(p.id);
    const [row] = await query<{ data: object; files: unknown[]; state: string }>(
      'select data, files, state from teacher_applications where id = $1',
      [aid],
    );
    expect(row).toEqual({ data: {}, files: [], state: 'withdrawn' });
    expect((await doc(admin, f)).status).toBe(404);
  });

  it('ilova roli arizani o‘chira olmaydi; modul o‘chiq bo‘lsa hammasi yopiq', async () => {
    await expect(query('delete from teacher_applications')).rejects.toThrow();
    const on = process.env.UNISTAY_MODULES!;
    process.env.UNISTAY_MODULES = on.replace(',+teacher-apply', ',-teacher-apply');
    try {
      expect((await call(applyGet, anvar, '/api/teacher-apply')).status).toBe(404);
      expect((await act(anvar, { op: 'save', v: null, data: data() })).status).toBe(404);
      expect((await tasks(admin)).length).toBe(0);
    } finally {
      process.env.UNISTAY_MODULES = on;
    }
  });
});
