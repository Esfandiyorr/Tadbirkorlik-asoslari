import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { query } from '@/lib/server/unistay/db';
import { anonymize } from '@/lib/server/unistay/accounts';
import { sweepGrants } from '@/lib/server/grants';
import { homeMine } from '@/lib/server/home-facts';
import { ruleId, type GrantData, type GrantProfile } from '@/lib/grants';
import { GET as grantsGet, POST as grantsPost } from '@/app/api/grants/route';
import { GET as tasksGet } from '@/app/api/admin/tasks/route';
import { GET as staffGet, POST as staffPost } from '@/app/api/admin/staff/route';
import { GET as noticesGet } from '@/app/api/notices/route';
import { GET as cabinetGet } from '@/app/api/cabinet/route';
import { POST as searchPost } from '@/app/api/search/route';
import { GET as healthGet } from '@/app/api/health/route';
import { sampleGrant } from './fixtures/grants';
import { APP_URL, OWNER_URL, account, call, start, stop, type Person } from './commerce-app';

/* 🌍 17: grantlar katalogi — haqiqiy PostgreSQL va API, sun'iy hisoblar. Tashkilot va havolalar o'ylab topilgan. */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const run = APP_URL && OWNER_URL ? describe : describe.skip;
const DAY = 86400_000;
const CHECKS = ['official', 'deadline', 'needs', 'money'];
const dayIn = (n: number) =>
  new Date(Date.now() + 5 * 3600_000 + n * DAY).toISOString().slice(0, 10);
const grant = (over: Partial<GrantData> = {}): GrantData => ({
  ...sampleGrant,
  deadline: { state: 'date', day: dayIn(20), time: '18:00', tz: 'Asia/Tashkent' },
  ...over,
});
const full: GrantProfile = {
  level: 'bachelor',
  fields: ['business'],
  gpa: { value: 4.6, scale: '5' },
  langs: [{ lang: 'en', level: 'B2', test: 'ielts', score: 6.5 }],
};
const act = (p: Person | null, body: unknown) => call(grantsPost, p, '/api/grants', body);
const get = (p: Person | null, q = '') => call(grantsGet, p, '/api/grants' + q);
const one = async (p: Person, id: string) => (await get(p, '?view=one&id=' + id)).json;
const list = async (p: Person | null) =>
  (await get(p)).json.list as { id: string; saved?: true; match?: { state: string } }[];
const notices = async (p: Person) =>
  (await call(noticesGet, p, '/api/notices')).json.list as {
    title: string;
    body: string;
    url: string;
  }[];
const tasks = async (p: Person) => {
  const r = await call(tasksGet, p, '/api/admin/tasks');
  return ((r.json.tasks || []) as { key: string; status: string }[])
    .filter((t) => t.key.startsWith('g:'))
    .map((t) => [t.key.slice(2), t.status]);
};

run('17: grantlar katalogi (PostgreSQL)', () => {
  let admin: Person,
    editor: Person,
    checker: Person,
    publisher: Person,
    anvar: Person,
    malika: Person;
  /** Vakolatni egasi beradi — oddiy yo'l orqali (Xodimlar va vakolatlar). */
  const give = async (p: Person, duties: string[]) => {
    const people = (await call(staffGet, admin, '/api/admin/staff')).json.people as {
      id: string;
      v: number;
    }[];
    const r = await call(staffPost, admin, '/api/admin/staff', {
      op: 'duties',
      uid: p.id,
      duties,
      v: people.find((x) => x.id === p.id)!.v,
    });
    expect(r.status, r.text).toBe(200);
  };
  const write = async (over: Partial<GrantData> = {}, sample = false, by = editor) => {
    const r = await act(by, { op: 'write', id: null, v: 0, sample, data: grant(over) });
    expect(r.status, r.text).toBe(200);
    return r.json.row.id as string;
  };
  const step = async (p: Person, op: string, id: string, extra = {}) =>
    act(p, { op, id, v: (await one(admin, id)).v, ...extra });
  const go = async (p: Person, op: string, id: string, extra = {}) => {
    const r = await step(p, op, id, extra);
    expect(r.status, r.text).toBe(200);
    return r.json;
  };
  const live = async (over: Partial<GrantData> = {}) => {
    const id = await write(over);
    await go(editor, 'submit', id);
    await go(checker, 'check', id, { seen: CHECKS });
    await go(publisher, 'publish', id);
    return id;
  };
  beforeAll(async () => {
    await start('+grant-ai,+admin-tasks,+staff-duties,+my-cabinet,+smart-search');
    admin = await account('Sinov Administrator', 'admin');
    editor = await account('Sinov Kirituvchi', 'moderator');
    checker = await account('Sinov Tekshiruvchi', 'moderator');
    publisher = await account('Sinov Nashrchi', 'moderator');
    anvar = await account('Anvar Sinovov');
    malika = await account('Malika Sinovova');
    await give(editor, ['grant-editor']);
    await give(checker, ['grant-checker']);
    await give(publisher, ['grant-publisher']);
  });
  afterAll(stop);

  it('modul o‘chiq bo‘lsa API umuman ochilmaydi', async () => {
    const on = process.env.UNISTAY_MODULES;
    process.env.UNISTAY_MODULES = '+admin-tasks';
    try {
      for (const p of [null, anvar, admin]) {
        const r = await get(p);
        expect(r.status).toBe(404);
        expect(r.json.code).toBe('MODULE_DISABLED');
        expect((await act(p, { op: 'forget' })).status).toBe(404);
      }
    } finally {
      process.env.UNISTAY_MODULES = on;
    }
  });

  it('kiritish, tekshirish va nashr — uch xil huquq; tekshirilmagani ommaga chiqmaydi', async () => {
    // huquqi yo'q odam boshqaruvga kira olmaydi, mehmon esa faqat katalogni ko'radi
    expect((await get(null, '?view=desk')).status).toBe(401);
    expect((await get(anvar, '?view=desk')).status).toBe(403);
    expect(
      (await act(anvar, { op: 'write', id: null, v: 0, sample: false, data: grant() })).status,
    ).toBe(403);
    expect(
      (await act(checker, { op: 'write', id: null, v: 0, sample: false, data: grant() })).status,
    ).toBe(403);

    const id = await write();
    expect(await list(null)).toEqual([]);
    // kirituvchi tekshira ham, nashr qila ham olmaydi
    await go(editor, 'submit', id);
    expect((await step(editor, 'check', id, { seen: CHECKS })).status).toBe(403);
    expect((await step(editor, 'publish', id)).status).toBe(403);
    // tekshirilmagan yozuvni nashr qiluvchi ham chiqara olmaydi
    expect((await step(publisher, 'publish', id)).status).toBe(409);
    expect((await step(checker, 'check', id, { seen: ['official'] })).status).toBe(400);
    expect(await tasks(checker)).toEqual([[id, 'Rasmiy manbani tekshirish kerak']]);
    expect(await tasks(editor)).toEqual([]);

    // qaytarildi → kirituvchining ishi bo'ladi
    await go(checker, 'return', id, { text: 'Muddat rasmiy sahifadagidan farq qiladi.' });
    expect(await tasks(editor)).toEqual([[id, 'Tuzatishga qaytarildi']]);
    await go(editor, 'submit', id);
    await go(checker, 'check', id, { seen: CHECKS });
    expect((await step(checker, 'publish', id)).status).toBe(403);
    expect(await tasks(publisher)).toEqual([[id, 'Tekshirildi — nashr qilish kerak']]);
    expect(await list(null)).toEqual([]);
    await go(publisher, 'publish', id);

    // mehmon ham ko'radi: manba va oxirgi tekshiruv sanasi bilan, xodim ismisiz
    expect((await list(null)).map((x) => x.id)).toEqual([id]);
    const page = await get(null, '?id=' + id);
    expect(page.json).toMatchObject({ place: 'live', data: { url: sampleGrant.url } });
    expect(page.json.checkedAt).toBeGreaterThan(Date.now() - 60_000);
    expect(page.json.me).toBeUndefined();
    expect(page.text).not.toContain('Tekshiruvchi');
    // tarixda hammasi bor
    expect((await one(admin, id)).log.map((x: { action: string }) => x.action).reverse()).toEqual([
      'grant.created',
      'grant.submitted',
      'grant.returned',
      'grant.submitted',
      'grant.checked',
      'grant.published',
    ]);
    await go(publisher, 'hide', id, { text: 'Sinov tugadi, olib qo‘yildi.' });
    expect((await get(null, '?id=' + id)).status).toBe(404);
  });

  it('administrator o‘zi kiritganini faqat alohida belgi bilan tekshiradi; bazadagi qoida ham ushlaydi', async () => {
    const id = await write({}, false, admin);
    await go(admin, 'submit', id);
    const plain = await step(admin, 'check', id, { seen: CHECKS });
    expect(plain.status).toBe(403);
    await go(admin, 'check', id, { seen: CHECKS, self: true });
    expect(await one(admin, id)).toMatchObject({ selfChecked: true, own: true });
    // boshqa tekshiruvchiga «o'zim» belgisi yordam bermaydi: kirituvchi vakolati ham bor bo'lsa ham o'zinikini tekshirolmaydi
    await give(checker, ['grant-checker', 'grant-editor']);
    const mine = await write({}, false, checker);
    await go(checker, 'submit', mine);
    expect((await step(checker, 'check', mine, { seen: CHECKS, self: true })).status).toBe(403);
    await give(checker, ['grant-checker']);
    await expect(
      query(
        `update grants set stage = 'checked', checked_by = edited_by, checked_at = now() where id = $1`,
        [mine],
      ),
    ).rejects.toThrow();
    await go(admin, 'drop', id);
    await go(admin, 'drop', mine);
  });

  it('namuna yozuv hech qanday yo‘l bilan ommaga chiqmaydi', async () => {
    const id = await write({ title: 'Namuna: ko‘rib chiqish uchun' }, true);
    await go(editor, 'submit', id);
    await go(checker, 'check', id, { seen: CHECKS });
    const r = await step(publisher, 'publish', id);
    expect(r.status).toBe(409);
    expect(r.json.error).toContain('namuna');
    await expect(
      query(
        `update grants set pub = data, place = 'live', rev = 1, pub_at = now(), pub_checked_at = now() where id = $1`,
        [id],
      ),
    ).rejects.toThrow();
    expect(await list(null)).toEqual([]);
    expect((await get(anvar, '?id=' + id)).status).toBe(404);
    // xodimlarning kunlik ishlarini ham to'ldirmaydi
    expect(await tasks(admin)).toEqual([]);
  });

  it('muddat noma’lum bo‘lsa shundayligicha chiqadi; muddati tugagani arxivga o‘tadi', async () => {
    const soon = await live({ title: 'Muddati yaqin stipendiya' });
    const unknown = await live({
      title: 'Muddati e’lon qilinmagan',
      deadline: { state: 'unknown', day: '', time: '', tz: '' },
    });
    expect((await list(null)).map((x) => x.id)).toEqual([soon, unknown]);
    await act(anvar, { op: 'save', id: soon });
    await act(anvar, { op: 'save', id: unknown });
    const none = await act(anvar, { op: 'remind', id: unknown, days: [7] });
    expect(none.status).toBe(409);
    expect(none.json.error).toContain('noma’lum');

    // muddat o'tdi: supurish ishlamagan bo'lsa ham ro'yxatda ko'rinmaydi, ishlagach — arxivda
    const later = Date.now() + 21 * DAY;
    await query(`update grants set deadline_at = now() - interval '1 minute' where id = $1`, [
      soon,
    ]);
    expect((await list(null)).map((x) => x.id)).toEqual([unknown]);
    expect((await get(null, '?id=' + soon)).json.place).toBe('archive');
    expect(await sweepGrants(true)).toMatchObject({ archived: 1 });
    expect(await sweepGrants(true)).toMatchObject({ archived: 0 });
    expect((await one(admin, soon)).row.place).toBe('archive');
    // noma'lum muddat hech qachon «tugadi» bo'lmaydi
    expect(
      (
        await query<{ d: Date | null }>('select deadline_at as d from grants where id = $1', [
          unknown,
        ])
      )[0].d,
    ).toBeNull();
    expect(later).toBeGreaterThan(Date.now());
    const saved = (await get(anvar, '?view=saved')).json.list as { id: string; place: string }[];
    expect(saved.map((x) => [x.id, x.place])).toEqual([
      [unknown, 'live'],
      [soon, 'archive'],
    ]);
    // tugaganini endi saqlab bo'lmaydi
    expect((await act(malika, { op: 'save', id: soon })).status).toBe(409);
    // yangi qabul: eski sana ko'chirilmaydi
    await go(editor, 'renew', soon);
    expect((await one(admin, soon)).data.deadline).toEqual({
      state: 'unknown',
      day: '',
      time: '',
      tz: '',
    });
    expect((await get(null, '?id=' + soon)).json.place).toBe('archive');
    await go(publisher, 'hide', unknown, { text: 'Sinov tugadi, olib qo‘yildi.' });
  });

  it('manbasi eskirgani saytdan olinib, «Bugungi ishlar»ga tushadi; qayta tekshirilsa qaytadi', async () => {
    const id = await live({ title: 'Eskiradigan stipendiya' });
    await query(`update grants set pub_checked_at = now() - interval '24 days' where id = $1`, [
      id,
    ]);
    // muddatidan bir hafta oldin ishlarga chiqadi, lekin saytda turibdi
    expect(await tasks(checker)).toEqual([[id, 'Manbani yangilash kerak']]);
    expect((await list(null)).map((x) => x.id)).toEqual([id]);
    await query(`update grants set pub_checked_at = now() - interval '31 days' where id = $1`, [
      id,
    ]);
    expect(await list(null)).toEqual([]);
    expect(await sweepGrants(true)).toMatchObject({ stale: 1 });
    expect((await one(admin, id)).row.place).toBe('recheck');
    expect(await tasks(admin)).toEqual([[id, 'Manbani yangilash kerak']]);
    expect((await step(checker, 'recheck', id, { seen: ['official', 'deadline'] })).status).toBe(
      400,
    );
    expect((await step(editor, 'recheck', id, { seen: CHECKS })).status).toBe(403);
    await go(checker, 'recheck', id, { seen: CHECKS });
    expect((await list(null)).map((x) => x.id)).toEqual([id]);
    expect(await tasks(checker)).toEqual([]);
    // muddatni faqat administrator o'zgartiradi
    expect((await act(checker, { op: 'rules', days: 60 })).status).toBe(403);
    expect((await act(admin, { op: 'rules', days: 60 })).json.recheckDays).toBe(60);
    expect((await act(admin, { op: 'rules', days: 3 })).status).toBe(400);
    await act(admin, { op: 'rules', days: 30 });
    await go(publisher, 'hide', id, { text: 'Sinov tugadi, olib qo‘yildi.' });
  });

  it('moslik: rozilik bilan, bandma-band; roziliksiz va ortiqcha ma’lumot qabul qilinmaydi', async () => {
    const id = await live({
      title: 'Moslik stipendiyasi',
      rules: ['O‘zbekiston fuqarosi bo‘lish'],
    });
    expect((await get(anvar)).json).toMatchObject({ me: true, profile: null });
    expect((await list(anvar))[0].match).toBeUndefined();
    expect((await act(anvar, { op: 'profile', v: null, agree: false, data: full })).status).toBe(
      400,
    );
    expect(
      (await act(anvar, { op: 'profile', v: null, agree: true, data: { ...full, phone: '+998' } }))
        .status,
    ).toBe(400);
    const saved = await act(anvar, { op: 'profile', v: null, agree: true, data: full });
    expect(saved.status, saved.text).toBe(200);
    // boshqa shartga o'zi javob bermaguncha «mos» deyilmaydi
    expect((await list(anvar))[0].match).toEqual({ state: 'missing', must: 5, ok: 4 });
    const rule = ruleId('O‘zbekiston fuqarosi bo‘lish');
    const answered = await act(anvar, { op: 'answer', id, rule, yes: true });
    expect(answered.json.me.match).toMatchObject({ state: 'ok', must: 5, ok: 5 });
    // til talabi bajarilmagan: yashirilmaydi
    const low = { ...full, langs: [{ lang: 'en', level: 'B1', test: '', score: null }] };
    await act(anvar, { op: 'profile', v: saved.json.profile.v, agree: true, data: low });
    const page = (await get(anvar, '?id=' + id)).json;
    expect(page.me.match.state).toBe('no');
    expect(page.me.match.items.find((x: { on: string }) => x.on === 'lang')).toMatchObject({
      state: 'no',
      why: 'low',
      must: true,
    });
    // ikki oynada yozilsa ustiga yozilmaydi
    expect((await act(anvar, { op: 'profile', v: 0, agree: true, data: full })).json.code).toBe(
      'STALE',
    );
    // boshqa odam hech narsani ko'rmaydi
    expect((await get(malika)).json.profile).toBeNull();
    expect((await get(malika, '?id=' + id)).json.me).toEqual({
      save: null,
      match: null,
      changed: [],
    });
    // rozilik qaytarib olindi — ma'lumot shu zahoti o'chdi
    await act(anvar, { op: 'forget' });
    expect(await query('select 1 from grant_profiles where user_id = $1', [anvar.id])).toEqual([]);
    expect((await list(anvar))[0].match).toBeUndefined();
    await act(anvar, { op: 'profile', v: null, agree: true, data: full });
  });

  it('manba o‘zgarsa: sayt eski tekshirilgan nusxani ko‘rsatadi, nashrdan keyin moslik va xabar yangilanadi', async () => {
    const id = (await list(anvar))[0].id;
    await act(malika, { op: 'save', id });
    const before = (await get(anvar, '?id=' + id)).json;
    expect(before.me.match.state).toBe('ok');
    const cur = await one(admin, id);
    const next = { ...cur.data, gpa: { min: 4.8, scale: '5' }, rules: ['35 yoshgacha bo‘lish'] };
    const edited = await act(editor, { op: 'write', id, v: cur.v, sample: false, data: next });
    expect(edited.json).toMatchObject({
      row: { stage: 'draft', place: 'live' },
      changed: ['needs'],
    });
    // tekshirilmagan tahrir ko'rinmaydi
    expect((await get(anvar, '?id=' + id)).json.data.gpa.min).toBe(4);
    expect(await notices(anvar)).toEqual([]);
    await go(editor, 'submit', id);
    await go(checker, 'check', id, { seen: CHECKS });
    await go(publisher, 'publish', id);
    const after = (await get(anvar, '?id=' + id)).json;
    // eski javob («fuqaroman») yangi shartga o'tmadi, GPA qayta solishtirildi
    expect(after.me.match).toMatchObject({ state: 'no', must: 5, ok: 3 });
    expect(after.me.changed).toEqual(['needs']);
    expect(await notices(anvar)).toMatchObject([
      { body: '«Moslik stipendiyasi» — o‘zgardi: talablar.', url: '/#grantlar/' + id },
    ]);
    expect(await notices(malika)).toHaveLength(1);
    await act(anvar, { op: 'seen', id });
    expect((await get(anvar, '?id=' + id)).json.me.changed).toEqual([]);
    // o'zgarishsiz saqlash tekshiruvni bekor qilmaydi
    const same = await one(admin, id);
    await act(editor, { op: 'write', id, v: same.v, sample: false, data: same.data });
    expect((await one(admin, id)).row.stage).toBe('done');
  });

  it('saqlash, hujjatlar ro‘yxati va qoralama — faqat egasiga; «yubordim» belgisini o‘zi qo‘yadi', async () => {
    const id = (await list(anvar))[0].id;
    const page = (await get(anvar, '?id=' + id)).json;
    const plan = {
      op: 'plan',
      id,
      v: page.me.save.v,
      have: ['passport', 'begona-kalit'],
      own: [{ id: 'abcd1', title: 'Ish joyidan ma’lumotnoma', done: false }],
      draft: 'Nega aynan shu dastur: …',
      sentOn: '',
    };
    const r = await act(anvar, plan);
    expect(r.json.me.save).toMatchObject({ have: ['passport'], draft: 'Nega aynan shu dastur: …' });
    expect((await act(anvar, plan)).json.code).toBe('STALE');
    expect((await act(malika, plan)).status).toBe(409);
    expect((await get(malika, '?id=' + id)).text).not.toContain('Nega aynan');
    expect((await one(admin, id)).saves).toBe(2);
    expect(JSON.stringify(await one(admin, id))).not.toContain('Nega aynan');
    const saved = (await get(anvar, '?view=saved')).json.list[0];
    expect(saved).toMatchObject({ id, docs: { all: 4, have: 1 }, sentOn: '' });
    // kabinet va bosh sahifa: eng yaqin muddat
    const cab = (await call(cabinetGet, anvar, '/api/cabinet')).json;
    expect(cab.grants).toMatchObject({ ok: true, v: { next: { id, days: 20, left: 3 } } });
    expect(await homeMine({ id: anvar.id, role: 'student' } as never)).toMatchObject({
      grant: { id, days: 20 },
    });
    expect((await call(cabinetGet, admin, '/api/cabinet')).json.grants).toMatchObject({
      ok: true,
      v: { n: 0 },
    });
    // qidiruvda bor
    const found = await call(searchPost, malika, '/api/search', {
      q: 'moslik stipendiya',
      ui: 'uz',
    });
    expect(found.text).toContain(id);
  });

  it('eslatma: belgilangan kuni bir marta, muddat o‘zgarsa — yangi sanaga', async () => {
    const id = (await list(anvar))[0].id;
    const before = (await notices(anvar)).length;
    // 30 kun oldingi eslatma vaqti o'tib ketgan
    expect((await act(anvar, { op: 'remind', id, days: [30] })).status).toBe(409);
    const r = await act(anvar, { op: 'remind', id, days: [7, 3] });
    expect(r.json.me.save.remind).toEqual([7, 3]);
    await sweepGrants(true);
    expect(await notices(anvar)).toHaveLength(before);
    // 13 kun o'tdi: 7 kunlik eslatma vaqti keldi. Bir vaqtda ikki nusxa ishlasa ham bitta xabar
    const at = Date.now() + 13 * DAY + 12 * 3600_000;
    await query(`update grants set pub_checked_at = now() + interval '10 days' where id = $1`, [
      id,
    ]);
    await Promise.all([sweepGrants(true, at), sweepGrants(true, at + 1)]);
    await sweepGrants(true, at + 3600_000);
    const got = await notices(anvar);
    expect(got).toHaveLength(before + 1);
    expect(got[0]).toMatchObject({ url: '/#grantlar/' + id });
    expect(got[0].title).toMatch(/Muddatiga \d kun qoldi/);
    // eslatma so'ramagan odamga hech narsa kelmaydi
    expect(await notices(malika)).toHaveLength(1);
    // «yubordim» dan keyin eslatma ham to'xtaydi
    const v = (await get(anvar, '?id=' + id)).json.me.save.v;
    const sent = await act(anvar, {
      op: 'plan',
      id,
      v,
      have: [],
      own: [],
      draft: '',
      sentOn: dayIn(0),
    });
    expect(sent.json.me.save.sentOn).toBe(dayIn(0));
    await sweepGrants(true, Date.now() + 17 * DAY + 12 * 3600_000);
    expect(await notices(anvar)).toHaveLength(before + 1);
  });

  it('hisob o‘chirilsa ma’lumoti va saqlaganlari ham o‘chadi; sog‘liq so‘rovi ishlaydi', async () => {
    expect((await call(healthGet as never, null, '/api/health')).status).toBe(200);
    await anonymize(anvar.id);
    for (const t of ['grant_profiles', 'grant_saves'])
      expect(await query(`select 1 from ${t} where user_id = $1`, [anvar.id])).toEqual([]);
  });
});
