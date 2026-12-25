import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '@/lib/server/unistay/db';
import { repository } from '@/lib/server/repository';
import { extraCourses } from '@/lib/seed';
import { tashDay, tashTime } from '@/lib/commerce/time';
import { GET as promoGet, POST as promoPost } from '@/app/api/promo-codes/route';
import { GET as referralGet, POST as referralPost } from '@/app/api/referral/route';
import { reviewQueue } from './finance-queue';
import {
  APP_URL,
  OWNER_URL,
  account,
  approveBody,
  buy,
  call,
  claimBody,
  desk,
  finance,
  nowFields,
  pay,
  requisites,
  setCourse,
  start,
  status,
  stop,
  sure,
  type Person,
} from './commerce-app';

/* 🏷 16.1-4 va 🎁 16.1-6: promokod va taklif (qabul sinovlarining 2, 3, 4 va 6-holatlari). Haqiqiy PostgreSQL va API,
   sun'iy hisoblar; kod nomlari va foizlar — faqat sinov namunasi. */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const run = APP_URL && OWNER_URL ? describe : describe.skip;
const A = extraCourses.find((c) => c.paid)!.id,
  B = 'sinov-kurs-b',
  C = 'sinov-kurs-c';
const HOUR = 3600_000,
  DAY = 24 * HOUR;

const promo = (p: Person, body: unknown) => call(promoPost, p, '/api/promo-codes', body);
const promos = async (p: Person) => (await call(promoGet, p, '/api/promo-codes')).json;
const invite = (p: Person, body: unknown) => call(referralPost, p, '/api/referral', body);
const mine = async (p: Person) => (await call(referralGet, p, '/api/referral')).json;
const boss = async (p: Person) => (await call(referralGet, p, '/api/referral?view=desk')).json;
const open = (p: Person, product: string, pick: object = {}) =>
  pay(p, { op: 'open', kind: 'course', product, ...pick });
const check = (p: Person, code: string, product = A) =>
  promo(p, { op: 'check', kind: 'course', product, code });
const num = async (sql: string, v: unknown[] = []) =>
  Number((await query<{ n: string }>(sql, v))[0].n);
const claimOf = async (admin: Person, purchase: string) =>
  (await desk(admin)).claims.find((c: any) => c.purchase === purchase);
let op = 0;
const ref = () => 'SINOV' + ++op;

run('16.1-4/6: promokod va taklif mukofoti (PostgreSQL)', () => {
  let admin: Person, second: Person, plain: Person, codes: string[];
  const kod = async (code: string, percent: number, o: Record<string, unknown> = {}) => {
    const from = (o.from as number) ?? Date.now() - HOUR,
      to = o.to as number | undefined;
    const { from: _f, to: _t, ...rest } = o;
    const r = await promo(admin, {
      op: 'save',
      id: '',
      v: 0,
      code,
      percent,
      startDay: tashDay(from),
      startTime: tashTime(from),
      endDay: to ? tashDay(to) : '',
      endTime: to ? tashTime(to) : '',
      max: null,
      perUser: 1,
      first: false,
      courses: null,
      services: null,
      groups: [],
      by: null,
      note: '',
      ...(({ password, code }) => ({ password, code2: code }))(sure(admin)),
      ...rest,
    });
    expect(r.status, r.text).toBe(200);
    return (await promos(admin)).codes.find((k: any) => k.code === code);
  };
  const settings = async (referral: object | null, more: object = {}) => {
    const d = await desk(admin);
    const r = await finance(admin, {
      op: 'settings',
      v: d.v,
      data: { ...d.data, referral, ...more },
      ...sure(admin),
    });
    expect(r.status, r.text).toBe(200);
  };
  const TERMS = {
    percent: 10,
    days: 30,
    wait: 3,
    kinds: ['course'],
    min: 50_000,
    by: 'platform',
  };
  /** sinovdagi hisob «sinfdan ko'p vaqt o'tgan» bo'lsin */
  const older = (p: Person, days: number) =>
    query(`update users set created_at = now() - make_interval(days => $2) where id = $1`, [
      p.id,
      days,
    ]);
  /** qo'shimcha kurs yozuvi (B va C); muallifi — platforma yoki o'qituvchi */
  const owned = async (id: string, ownerId: string) =>
    (await repository()).transaction(async (tx) =>
      tx.set('courses', id, {
        id,
        title: 'Sinov kursi ' + id.slice(-1).toUpperCase(),
        description: '',
        published: true,
        ownerId,
      }),
    );
  const lapse = (purchase: string) =>
    query(`update purchases set price_until = now() - interval '1 minute' where id = $1`, [
      purchase,
    ]);
  const refund = async (purchase: string, sum: number, keep = false) => {
    const a = await finance(admin, {
      op: 'refund',
      purchase,
      amount: sum,
      reason: 'sinov qaytarish',
      keep,
    });
    expect(a.status, a.text).toBe(200);
    const [r] = await query<{ id: string }>(
      `select id from refunds where purchase_id = $1 and state = 'approved'`,
      [purchase],
    );
    const body = {
      op: 'refundDone',
      id: r.id,
      method: 'bank',
      amount: sum,
      opRef: ref(),
      ...nowFields(),
      checked: true,
    };
    const b = await finance(admin, body);
    expect(b.status, b.text).toBe(200);
    return body;
  };

  beforeAll(async () => {
    await start('+finance,+promo-codes,+referral,+admin,+admin-tasks,+staff-duties,+courses');
    admin = await account('Admin Sinov', 'admin');
    codes = [...admin.codes];
    second = await account('Ikkinchi Admin', 'admin');
    plain = await account('Oddiy Admin', 'admin');
    expect((await requisites(admin)).status).toBe(200);
    expect(
      (await finance(admin, { op: 'grant', user: second.id, on: true, ...sure(admin) })).status,
    ).toBe(200);
    for (const id of [B, C]) await owned(id, 'system');
    for (const id of [A, B, C]) await setCourse(id, '100 000 so‘m');
  });
  afterAll(stop);
  beforeEach(async () => {
    const { resetLoginLimits } = await import('@/lib/server/unistay/sessions');
    resetLoginLimits();
    // bir martalik zaxira kodlar har sinovda yangidan (haqiqiy hayotda — ilovadagi kod)
    await query('update mfa_recovery_codes set used_at = null');
    admin.codes = [...codes];
  });

  it('kodni faqat moliyaviy administrator yaratadi; ro‘yxat boshqalarga yopiq', async () => {
    const user = await account('Begona Sinov');
    for (const p of [plain, user]) {
      expect((await call(promoGet, p, '/api/promo-codes')).status).toBe(403);
      expect((await promo(p, { op: 'live', id: 'k_x', v: 0, on: false })).status).toBe(403);
      expect((await call(referralGet, p, '/api/referral?view=desk')).status).toBe(403);
    }
    // parol va kodsiz saqlanmaydi
    const bad = await promo(admin, {
      op: 'save',
      id: '',
      v: 0,
      code: 'SINOV1',
      percent: 20,
      startDay: tashDay(Date.now()),
      startTime: '00:00',
      endDay: '',
      endTime: '',
      max: null,
      perUser: 1,
      first: false,
      courses: null,
      services: null,
      groups: [],
      by: null,
      note: '',
      password: 'xato',
      code2: '000000',
    });
    expect(bad.status).toBe(400);
    expect(await num('select count(*) n from promo_codes')).toBe(0);
  });

  it('UNISTAY20: narx, chegirma va to‘lanadigan summa ko‘rinadi; ikkinchi pullik xaridda ishlamaydi', async () => {
    await kod('UNISTAY20', 20, { first: true, perUser: 5 });
    const p = await account('Birinchi Xaridor');
    expect((await check(p, 'unistay 20')).json).toEqual({
      code: 'UNISTAY20',
      percent: 20,
      list: 100_000_00,
      off: 20_000_00,
      amount: 80_000_00,
    });
    // tekshirish hech narsa band qilmaydi
    expect(await num('select count(*) n from promo_uses')).toBe(0);
    const s = (await open(p, A, { code: 'UNISTAY20' })).json;
    expect(s.purchase).toMatchObject({
      list: 100_000_00,
      discount: 20_000_00,
      amount: 80_000_00,
      disc: { kind: 'promo', label: 'UNISTAY20', percent: 20, held: true },
    });
    expect((await promos(admin)).codes[0]).toMatchObject({ used: 0, held: 1, left: null });
    // shu chegirma boshqa ochiq buyurtmaga ham tarqalmaydi
    const two = await open(p, B, { code: 'UNISTAY20' });
    expect(two.status).toBe(409);
    expect(two.json.code).toBe('PROMO_FIRST');
    expect(two.json.error).toContain('band');

    await buy(p, admin, 'course', A, { opRef: ref() });
    expect((await promos(admin)).codes[0]).toMatchObject({ used: 1, held: 0 });
    const late = await check(p, 'UNISTAY20', B);
    expect(late.status).toBe(409);
    expect(late.json).toMatchObject({ code: 'PROMO_FIRST' });
    expect(late.json.error).toContain('birinchi pullik xarid');
    // bepul ruxsat birinchi pullik xarid hisoblanmaydi
    const free = await account('Bepul Ruxsatli');
    await query(
      `insert into documents (collection, id, data) values ('courseAccess', $1, $2) on conflict do nothing`,
      [free.id + '__' + B, JSON.stringify({ userId: free.id, courseId: B, free: true })],
    );
    expect((await check(free, 'UNISTAY20')).status).toBe(200);
    // noto'g'ri kod
    const none = await check(p, 'YOQKOD', B);
    expect(none.json.code).toBe('PROMO_NONE');
  });

  it('noto‘g‘ri kodni ketma-ket sinash cheklangan', async () => {
    const p = await account('Taxminchi Sinov');
    for (let i = 0; i < 20; i++) expect((await check(p, 'XATO' + i)).status).toBe(409);
    expect((await check(p, 'XATO99')).status).toBe(429);
  });

  it('NAVROZ: faqat belgilangan kunlarda; tugagach yangi xaridda ishlamaydi, ochilgan buyurtma narxi saqlanadi', async () => {
    const soon = await kod('BAHOR', 30, { from: Date.now() + DAY });
    const p = await account('Bayram Xaridori');
    const early = await check(p, 'BAHOR');
    expect(early.json.code).toBe('PROMO_SOON');
    expect(early.json.error).toContain('Toshkent');
    expect(soon.state).toBe('soon');

    const k = await kod('NAVROZ', 30, { from: Date.now() - DAY, to: Date.now() + DAY });
    const s = (await open(p, A, { code: 'NAVROZ' })).json;
    expect(s.purchase.amount).toBe(70_000_00);
    // bayram tugadi
    await query(`update promo_codes set ends_at = now() - interval '1 minute' where id = $1`, [
      k.id,
    ]);
    const other = await account('Kechikkan Xaridor');
    expect((await check(other, 'NAVROZ')).json.code).toBe('PROMO_ENDED');
    const no = await open(other, A, { code: 'NAVROZ' });
    expect(no.status).toBe(409);
    expect(no.json.code).toBe('PROMO_ENDED');
    // chala xarid qolmaydi
    expect((await status(other, 'course', A)).purchase).toBeUndefined();
    // vaqtida ochilgan buyurtma o'z narxida
    expect((await status(p, 'course', A)).purchase.amount).toBe(70_000_00);
    await buy(p, admin, 'course', A, { opRef: ref() });
    expect((await status(p, 'course', A)).purchase).toMatchObject({
      state: 'paid',
      received: 70_000_00,
    });
  });

  it('TERDU: tasdiq kutayotgan guruh bilan ishlamaydi, tasdiqlangach ishlaydi', async () => {
    await query(
      `insert into groups (id, title, data) values ('SN-1', 'SN-1', '{"selectable": true}'), ('SN-2', 'SN-2', '{"selectable": true}')`,
    );
    await kod('TERDU', 15, { groups: ['SN-1'] });
    const p = await account('Guruhli Sinov');
    await query(
      `insert into group_requests (user_id, group_id, course_id, requested_at) values ($1, 'SN-1', $2, now())`,
      [p.id, A],
    );
    const wait = await check(p, 'TERDU');
    expect(wait.status).toBe(409);
    expect(wait.json).toMatchObject({ code: 'PROMO_GROUP' });
    const alien = await account('Boshqa Guruh', 'student', { group: 'SN-2' });
    expect((await check(alien, 'TERDU')).json.code).toBe('PROMO_GROUP');
    await query(`update users set group_id = 'SN-1' where id = $1`, [p.id]);
    expect((await check(p, 'TERDU')).json).toMatchObject({ off: 15_000_00, amount: 85_000_00 });
  });

  it('START: 99 marta ishlatilgan — oxirgi joyga ikki kishi bir vaqtda bossa, bittasi oladi', async () => {
    const k = await kod('START', 50, { max: 100 });
    const helper = await account('Oldingi Xaridorlar');
    // 99 ta alohida xaridor (sun'iy yozuvlar)
    await query(
      `insert into users (id, login, display_name, role) select 'u_sinov' || n, 'sinov.start' || n, 'Sinov ' || n, 'student'
         from generate_series(1, 99) n`,
    );
    await query(
      `insert into purchases (id, no, user_id, kind, product, item, title, list_amount, discount, amount, disc_kind,
                              disc_ref, state, received, access, price_until, paid_at)
       select 'p_sinovstart' || lpad(n::text, 4, '0'), 'US-' || lpad(n::text, 8, '0'), 'u_sinov' || n, 'course', $1, $1,
              'Sinov', 10000000, 5000000, 5000000, 'promo', $2, 'paid', 5000000, true, now(), now()
         from generate_series(1, 99) n`,
      [A, k.id],
    );
    await query(
      `insert into promo_uses (promo_id, user_id, purchase_id, bps, slot, nth, state, settled_at)
       select $1, 'u_sinov' || n, 'p_sinovstart' || lpad(n::text, 4, '0'), 5000, n, 1, 'used', now()
         from generate_series(1, 99) n`,
      [k.id],
    );
    const row = async () => (await promos(admin)).codes.find((x: any) => x.code === 'START');
    expect(await row()).toMatchObject({ used: 99, held: 0, left: 1 });

    const [x, y] = [await account('Oxirgi Bir'), await account('Oxirgi Ikki')];
    const both = await Promise.all([open(x, A, { code: 'START' }), open(y, A, { code: 'START' })]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const lost = both.find((r) => r.status === 409)!;
    expect(lost.json.code).toBe('PROMO_BUSY');
    expect(await row()).toMatchObject({ used: 99, held: 1, left: 0 });
    const [win, lose] = both[0].status === 200 ? [x, y] : [y, x];
    const p = (await status(win, 'course', A)).purchase;
    expect(p.amount).toBe(50_000_00);

    // to'lov xabari kelmadi — muddat tugagach joy bo'shaydi va ikkinchisi oladi
    await lapse(p.id);
    expect(await row()).toMatchObject({ used: 99, held: 0, left: 1 });
    expect((await open(lose, A, { code: 'START' })).status).toBe(200);
    // muddati o'tgan xarid qayta ochilsa — chegirmasiz narx
    expect((await open(win, A)).json.purchase).toMatchObject({
      amount: 100_000_00,
      discount: 0,
    });
    // vaqtida yuborilgan xabar qarorgacha joyni ham, narxni ham saqlaydi
    const q = (await status(lose, 'course', A)).purchase;
    expect((await pay(lose, claimBody(q.id, 50_000))).status).toBe(200);
    await lapse(q.id);
    expect(await row()).toMatchObject({ used: 99, held: 1, left: 0 });
    expect((await open(win, A, { code: 'START' })).json.code).toBe('PROMO_BUSY');
    const c = await claimOf(admin, q.id);
    expect(c.disc).toMatchObject({ ask: false, off: 50_000_00 });
    // ikki administrator bir vaqtda tasdiqlasa — bitta tushum, bitta ishlatish
    const done = await Promise.all([
      finance(admin, approveBody(c, 50_000, ref())),
      finance(second, approveBody(c, 50_000, ref())),
    ]);
    expect(done.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await row()).toMatchObject({ used: 100, held: 0, left: 0, state: 'full' });
    expect(await num(`select count(*) n from promo_uses where purchase_id = $1`, [q.id])).toBe(1);
    expect((await check(win, 'START')).json.code).toBe('PROMO_LIMIT');
    expect((await check(helper, 'START')).json.code).toBe('PROMO_LIMIT');
    // bazaning o'zi ham 101-joyni emas, band joyni ham qayta bermaydi
    await expect(
      query(
        `insert into promo_uses (promo_id, user_id, purchase_id, bps, slot, nth) values ($1, $2, $3, 5000, 100, 1)`,
        [k.id, win.id, (await status(win, 'course', A)).purchase.id],
      ),
    ).rejects.toThrow();
  });

  it('ko‘pchilik bir vaqtda bossa ham har kim o‘z joyini oladi, ortig‘i — aniq javob', async () => {
    await kod('TEZKOR', 10, { max: 5 });
    const people = await Promise.all(
      Array.from({ length: 8 }, (_, i) => account('Navbatdagi ' + i)),
    );
    const all = await Promise.all(people.map((p) => open(p, B, { code: 'TEZKOR' })));
    expect(all.filter((r) => r.status === 200)).toHaveLength(5);
    expect(all.filter((r) => r.json.code === 'PROMO_BUSY')).toHaveLength(3);
  });

  it('muddatidan keyin kelgan to‘lov: chegirmani saqlash yoki saqlamaslikni administrator tanlaydi', async () => {
    await kod('KECH', 20);
    for (const honor of [true, false]) {
      const p = await account('Kechikkan ' + honor);
      const s = (await open(p, C, { code: 'KECH' })).json.purchase;
      await lapse(s.id);
      const sent = (await pay(p, claimBody(s.id, 80_000))).json;
      expect(sent.purchase.claim).toMatchObject({ state: 'checking', late: true });
      const c = await claimOf(admin, s.id);
      expect(c.disc).toMatchObject({ ask: true, off: 20_000_00, list: 100_000_00 });
      const body = approveBody(c, 80_000, ref());
      const ask = await finance(admin, body);
      expect(ask.status).toBe(409);
      expect(ask.json.code).toBe('HONOR');
      expect((await finance(admin, { ...body, honor })).status).toBe(200);
      const now = (await status(p, 'course', C)).purchase;
      if (honor) expect(now).toMatchObject({ state: 'paid', amount: 80_000_00, rest: 0 });
      else
        expect(now).toMatchObject({
          state: 'open',
          amount: 100_000_00,
          discount: 0,
          received: 80_000_00,
          rest: 20_000_00,
        });
    }
    const k = (await promos(admin)).codes.find((x: any) => x.code === 'KECH');
    expect(k).toMatchObject({ used: 1, held: 0 });
  });

  it('taklif: havolada shaxsiy ma’lumot yo‘q, yangi hisob bitta taklifga bir marta bog‘lanadi, o‘zini taklif qilib bo‘lmaydi', async () => {
    const [ali, vali] = [await account('Ali Taklifchi'), await account('Vali Taklifchi')];
    await older(ali, 40);
    await older(vali, 40);
    // shartlar tasdiqlanmaguncha havola yo'q
    expect(await mine(ali)).toMatchObject({ terms: null, rewards: [] });
    expect((await mine(ali)).code).toBeUndefined();
    await settings(TERMS);
    const link = (await mine(ali)).code as string;
    expect(link).toMatch(/^[A-Za-z0-9]{12}$/);
    expect((await mine(ali)).code).toBe(link);
    const other = (await mine(vali)).code as string;

    const friend = await account('Yangi Dost');
    expect((await invite(ali, { op: 'join', code: link })).json).toEqual({
      joined: false,
      why: 'self',
    });
    expect((await invite(friend, { op: 'join', code: link })).json).toEqual({ joined: true });
    // ikkinchi havola hech narsani o'zgartirmaydi
    expect((await invite(friend, { op: 'join', code: other })).json).toEqual({
      joined: false,
      why: 'taken',
    });
    expect((await mine(ali)).joined).toBe(1);
    expect((await mine(vali)).joined).toBe(0);
    // eski hisob va bir-birini taklif qilish
    expect((await invite(vali, { op: 'join', code: link })).json.why).toBe('old');
    const back = (await mine(friend)).code as string;
    const peer = await account('Yangi Tengdosh');
    await older(peer, 1);
    expect((await invite(peer, { op: 'join', code: back })).json.why).toBe('old');
    // ko'p urinish cheklanadi
    for (let i = 0; i < 20; i++) await invite(peer, { op: 'join', code: 'YoqHavola' + 100 + i });
    expect((await invite(peer, { op: 'join', code: link })).status).toBe(429);
  });

  /** ali → do'st → do'st A kursni oladi */
  const pair = async (name: string, payer?: string) => {
    const inviter = await account(name);
    await older(inviter, 40);
    const code = (await mine(inviter)).code;
    const friend = await account('Dost ' + name);
    expect((await invite(friend, { op: 'join', code })).json.joined).toBe(true);
    if (!payer) return { inviter, friend, bought: await buy(friend, admin, 'course', A) };
    const s = (await open(friend, A)).json.purchase;
    await pay(friend, claimBody(s.id, 100_000, payer));
    const c = await claimOf(admin, s.id);
    expect((await finance(admin, approveBody(c, 100_000, ref()))).status).toBe(200);
    return { inviter, friend, bought: s };
  };
  const waited = (p: Person) =>
    query(`update bonuses set wait_until = now() - interval '1 minute' where user_id = $1`, [p.id]);

  it('do‘stning birinchi xaridi — bitta mukofot: avval kutiladi, keyin ochiladi va bir marta ishlatiladi', async () => {
    const { inviter, friend, bought } = await pair('Salim Taklifchi');
    let v = await mine(inviter);
    expect(v).toMatchObject({ joined: 1, rewards: [{ state: 'waiting', percent: 10 }] });
    // do'stning ismi, xaridi va summasi yo'q
    const text = JSON.stringify(v);
    for (const secret of [friend.name, friend.id, bought.no, bought.id, A])
      expect(text).not.toContain(secret);
    // ikkinchi xarid yangi mukofot bermaydi
    await buy(friend, admin, 'course', B);
    expect((await mine(inviter)).rewards).toHaveLength(1);
    expect((await status(inviter, 'course', A)).bonuses).toBeUndefined();

    await waited(inviter);
    v = await mine(inviter);
    expect(v.rewards[0].state).toBe('active');
    const bonus = v.rewards[0].id;
    expect((await status(inviter, 'course', A)).bonuses).toEqual([
      { id: bonus, percent: 10, until: v.rewards[0].until },
    ]);
    expect(
      await num(`select count(*) n from notices where user_id = $1 and key like 'bonus:%'`, [
        inviter.id,
      ]),
    ).toBe(1);

    // bitta xaridga bitta chegirma: ikkalasi birga yuborilsa — tanlash so'raladi
    await kod('IKKISI', 5);
    const two = await open(inviter, A, { code: 'IKKISI', bonus });
    expect(two.json.code).toBe('PROMO_ONE');
    const s = (await open(inviter, A, { bonus })).json.purchase;
    expect(s).toMatchObject({
      amount: 90_000_00,
      disc: { kind: 'bonus', percent: 10, held: true },
    });
    // band bonus boshqa xaridga o'tmaydi
    expect((await open(inviter, B, { bonus })).json.code).toBe('PROMO_BONUS');
    // tanlovni almashtirish: bonus bo'shaydi
    expect((await open(inviter, A, { code: 'IKKISI' })).json.purchase.amount).toBe(95_000_00);
    expect((await mine(inviter)).rewards[0].state).toBe('active');
    expect((await open(inviter, A, { bonus })).status).toBe(200);
    await buy(inviter, admin, 'course', A);
    expect((await mine(inviter)).rewards[0].state).toBe('used');
    expect((await open(inviter, B, { bonus })).json.code).toBe('PROMO_BONUS');

    // begona odam birovning bonusini ishlata olmaydi
    const alien = await account('Begona Dost');
    expect((await open(alien, A, { bonus })).json.code).toBe('PROMO_BONUS');

    // ishlatilgandan keyin do'st xaridi to'liq qaytarildi: qarz yozilmaydi, administratorga ish chiqadi
    await refund(bought.id, 100_000);
    const paid = (await status(inviter, 'course', A)).purchase;
    expect(paid).toMatchObject({ state: 'paid', amount: 90_000_00, rest: 0 });
    const task = (await reviewQueue(admin)).find((t) => t.key === 'b:' + bonus);
    expect(task).toBeTruthy();
    const d = await boss(admin);
    const row = d.tasks.find((t: any) => t.id === bonus);
    expect(row).toMatchObject({ state: 'used', revoked: true });
    expect(
      (await invite(admin, { op: 'decide', id: bonus, v: row.v, act: 'keep', reason: '' })).status,
    ).toBe(200);
    expect((await reviewQueue(admin)).some((t) => t.key === 'b:' + bonus)).toBe(false);
  });

  it('to‘liq qaytarilsa ishlatilmagan bonus bekor bo‘ladi, takror qaytarish hech narsani ikkinchi marta o‘zgartirmaydi', async () => {
    const { inviter, bought } = await pair('Nodir Taklifchi');
    await waited(inviter);
    expect((await mine(inviter)).rewards[0].state).toBe('active');
    const body = await refund(bought.id, 100_000);
    expect((await mine(inviter)).rewards[0].state).toBe('cancelled');
    const before = await query('select * from bonuses where user_id = $1', [inviter.id]);
    const ledger = await num('select count(*) n from ledger where purchase_id = $1', [bought.id]);
    expect((await finance(admin, body)).status).toBe(409);
    expect((await finance(admin, { ...body, opRef: ref() })).status).toBe(409);
    expect(await query('select * from bonuses where user_id = $1', [inviter.id])).toEqual(before);
    expect(await num('select count(*) n from ledger where purchase_id = $1', [bought.id])).toBe(
      ledger,
    );
    // o'sha do'st qayta sotib olsa ham ikkinchi mukofot yo'q
    expect((await mine(inviter)).rewards).toHaveLength(1);
  });

  it('qisman qaytarishda moslik qayta tekshiriladi; band bonus shu xaridda saqlanadi, bo‘shasa — bekor', async () => {
    const one = await pair('Olim Taklifchi');
    await waited(one.inviter);
    await refund(one.bought.id, 20_000, true);
    expect((await mine(one.inviter)).rewards[0].state).toBe('active'); // 80 000 ≥ 50 000
    await refund(one.bought.id, 40_000, true);
    expect((await mine(one.inviter)).rewards[0].state).toBe('cancelled'); // 40 000 < 50 000

    const two = await pair('Jasur Taklifchi');
    await waited(two.inviter);
    const bonus = (await mine(two.inviter)).rewards[0].id;
    const s = (await open(two.inviter, B, { bonus })).json.purchase;
    await refund(two.bought.id, 100_000);
    // to'lovga ketayotgan odamning narxi o'zgarmaydi
    expect((await status(two.inviter, 'course', B)).purchase.amount).toBe(90_000_00);
    expect((await pay(two.inviter, { op: 'drop', id: s.id })).json.purchase.amount).toBe(
      100_000_00,
    );
    expect((await mine(two.inviter)).rewards[0].state).toBe('cancelled');
  });

  it('shubhali mukofot bloklanmaydi — administrator ko‘rib chiqadi', async () => {
    // do'st uchun taklif qilgan odamning o'zi to'lagan
    const { inviter } = await pair('Zafar Taklifchi', 'TAKLIFCHI Zafar');
    expect((await mine(inviter)).rewards[0].state).toBe('review');
    await waited(inviter);
    expect((await mine(inviter)).rewards[0].state).toBe('review');
    const task = (await boss(admin)).tasks.find((t: any) => t.inviter === inviter.name);
    expect(task.flags).toEqual(['payer']);
    expect((await reviewQueue(admin)).some((t) => t.key === 'b:' + task.id)).toBe(true);
    expect((await reviewQueue(plain)).some((t) => t.key === 'b:' + task.id)).toBe(false);
    const act = (p: Person, v: object) =>
      invite(p, { op: 'decide', id: task.id, v: task.v, act: 'give', reason: '', ...v });
    expect((await act(plain, {})).status).toBe(403);
    expect((await act(admin, { act: 'stop' })).status).toBe(400); // sababsiz
    // ikki administrator bir vaqtda
    const both = await Promise.all([act(admin, {}), act(second, {})]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await mine(inviter)).rewards[0].state).toBe('active');
  });

  it('modul o‘chiq bo‘lsa API, maydon va eski tugma ishlamaydi', async () => {
    const old = process.env.UNISTAY_MODULES!;
    process.env.UNISTAY_MODULES = old.replace(',+promo-codes', '').replace(',+referral', '');
    try {
      const p = await account('Yopiq Sinov');
      expect((await call(promoGet, admin, '/api/promo-codes')).status).toBe(404);
      expect((await call(referralGet, p, '/api/referral')).status).toBe(404);
      const s = await status(p, 'course', A);
      expect(s.promo).toBeUndefined();
      expect((await open(p, A, { code: 'IKKISI' })).status).toBe(409);
      expect((await open(p, A)).json.purchase.amount).toBe(100_000_00);
    } finally {
      process.env.UNISTAY_MODULES = old;
    }
  });

  it('80/20 bilan UNISTAY20: 64 000 / 16 000; 20 000 qaytarilgach 48 000 / 12 000; 90/10 faqat yangi sotuvga', async () => {
    const teacher = await account('Ustoz Sinov', 'teacher');
    await owned(C, teacher.id);
    // ulush belgilanmagan — sotuv boshlanmaydi
    const first = await account('Ulushli Bir');
    expect((await open(first, C)).status).toBe(409);
    const share = async (percent: number, extra: object = {}) => {
      const r = await finance(admin, {
        op: 'share',
        scope: 'platform',
        kind: 'course',
        ref: '',
        percent,
        by: 'shared',
        from: '',
        reason: 'sinov sharti',
        ...extra,
        ...sure(admin),
      });
      expect(r.status, r.text).toBe(200);
    };
    await share(80);
    await kod('ULUSH20', 20, { first: true });
    const p1 = await buy(first, admin, 'course', C, { code: 'ULUSH20' });
    const parts = (id: string) =>
      query<{ kind: string; amount: string; payee_share: string; platform_share: string }>(
        `select kind, amount, payee_share, platform_share from ledger where purchase_id = $1 order by id`,
        [id],
      );
    expect(await parts(p1.id)).toEqual([
      { kind: 'income', amount: '8000000', payee_share: '6400000', platform_share: '1600000' },
    ]);
    await share(90);
    await refund(p1.id, 20_000, true);
    expect((await parts(p1.id))[1]).toEqual({
      kind: 'refund',
      amount: '-2000000',
      payee_share: '-1600000',
      platform_share: '-400000',
    });
    const p2 = await buy(await account('Ulushli Ikki'), admin, 'course', C);
    expect((await parts(p2.id))[0]).toMatchObject({
      payee_share: '9000000',
      platform_share: '1000000',
    });
    // platforma kursi 0/100
    const p3 = await buy(await account('Ulushli Uch'), admin, 'course', A);
    expect((await parts(p3.id))[0]).toMatchObject({
      payee_share: '0',
      platform_share: '10000000',
    });
    // promokod chegirmasini UniStay ko'tarsa: ustozga to'liq narxdan
    await kod('BIZDAN', 20, { by: 'platform' });
    const p4 = await buy(await account('Ulushli Tort'), admin, 'course', C, { code: 'BIZDAN' });
    expect((await parts(p4.id))[0]).toEqual({
      kind: 'income',
      amount: '8000000',
      payee_share: '8000000',
      platform_share: '0',
    });
  });

  it('ulush tartibi: kurs sharti → o‘qituvchi → platforma; 0% va 100% haqiqiy qiymat, jami doim 100%', async () => {
    const teacher = await account('Tartib Ustoz', 'teacher');
    await owned(C, teacher.id);
    let n = 0;
    const share = (scope: string, ref: string, percent: number | null, extra: object = {}) =>
      finance(admin, {
        op: 'share',
        scope,
        kind: 'course',
        ref,
        percent,
        by: 'shared',
        from: '',
        reason: 'sinov sharti',
        ...extra,
        ...sure(admin),
      });
    // keyingi sotuvda qaysi foiz ishlaydi: buyurtma ochilganda muzlatiladi
    const sale = async () => {
      const p = await account('Tartib Xaridor ' + ++n);
      const r = await open(p, C);
      expect(r.status, r.text).toBe(200);
      const [row] = await query<{ payee_bps: number; rule_id: string | null }>(
        'select payee_bps, rule_id from purchases where id = $1',
        [r.json.purchase.id],
      );
      expect(row!.rule_id, 'qoida versiyasi buyurtmada').toBeTruthy();
      return row!.payee_bps;
    };
    for (const [scope, ref, percent] of [
      ['platform', '', 70],
      ['person', teacher.id, 80],
      ['course', C, 90],
      ['course', C, 0],
      ['course', C, 100],
    ] as [string, string, number][]) {
      const r = await share(scope, ref, percent);
      expect(r.status, r.text).toBe(200);
      expect(await sale(), scope + ' ' + percent).toBe(percent * 100);
    }
    // olib tashlansa — keyingi darajadagi qoida; hammasi olib tashlansa sotuv boshlanmaydi
    expect((await share('course', C, null)).status).toBe(200);
    expect(await sale()).toBe(8000);
    expect((await share('person', teacher.id, null)).status).toBe(200);
    expect(await sale()).toBe(7000);
    // ertaga kuchga kiradigan shart bugungi sotuvga ta'sir qilmaydi; o'tgan kun va 0–100 dan tashqari son — yo'q
    const day = (d: number) => tashDay(Date.now() + d * 86400_000);
    expect((await share('platform', '', 55, { from: day(1) })).status).toBe(200);
    expect(await sale()).toBe(7000);
    expect((await share('platform', '', 60, { from: day(-1) })).status).toBe(400);
    for (const bad of [-1, 101, 33.333])
      expect((await share('platform', '', bad)).status, String(bad)).toBe(400);
    // qayta tasdiqsiz ham, sababsiz ham saqlanmaydi; kim va nega — tarixda
    expect(
      (
        await finance(admin, {
          op: 'share',
          scope: 'platform',
          kind: 'course',
          ref: '',
          percent: 60,
          by: 'shared',
          from: '',
          reason: 'sinov',
        })
      ).status,
    ).toBeGreaterThanOrEqual(400);
    expect((await share('platform', '', 60, { reason: '' })).status).toBe(400);
    const [last] = await query<{ reason: string; created_by: string }>(
      `select reason, created_by from share_rules where kind = 'course' order by id desc limit 1`,
    );
    expect(last).toEqual({ reason: 'sinov sharti', created_by: admin.id });
  });
});
