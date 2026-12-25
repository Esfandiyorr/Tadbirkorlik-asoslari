import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NextRequest } from 'next/server';
import { query } from '@/lib/server/unistay/db';
import { siteUpdate } from '@/lib/server/site-content';
import { sessionActor, SESSION_COOKIE } from '@/lib/server/unistay/sessions';
import { courseEntry, courseOpen } from '@/lib/server/course-access';
import { MAIN_COURSE_ID } from '@/lib/course-access';
import { extraCourses } from '@/lib/seed';
import { reviewQueue } from './finance-queue';
import { GET as platformGet } from '@/app/api/platform/route';
import { GET as filesGet } from '@/app/api/files/route';
import { GET as servicesGet } from '@/app/api/services/route';
import { POST as clickPost } from '@/app/api/provider/click/route';
import { POST as paymePost } from '@/app/api/provider/payme/route';
import { clickBody, paymeAuth, paymeBody } from '../scripts/pay-simulator.mjs';
import {
  APP_URL,
  BASE,
  OWNER_URL,
  account,
  approveBody,
  buy,
  call,
  claimBody,
  desk,
  finance,
  financeView,
  nowFields,
  pay,
  picture,
  receiptOf,
  requisites,
  services,
  setCourse,
  start,
  status,
  stop,
  sure,
  today,
  type Person,
} from './commerce-app';

/* 💳 15: to'lov, tasdiqlash, hisob va qaytarish — haqiqiy PostgreSQL'da, haqiqiy API orqali, sun'iy hisoblar bilan. */
const COURSE = extraCourses.find((c) => c.paid)!.id;
const CLICK = { service: '777', secret: 'sinov-click-kaliti' };
const PAYME_KEY = 'sinov-payme-kaliti';

const actorOf = (p: Person) =>
  sessionActor(new NextRequest(BASE, { headers: { cookie: SESSION_COOKIE + '=' + p.token } }));
const opens = async (p: Person, course = COURSE) => courseOpen(await actorOf(p), course);
const claimOf = async (admin: Person, purchase: string) =>
  (await desk(admin)).claims.find((c: any) => c.purchase === purchase);
const ledger = (purchase: string) =>
  query<{ kind: string; method: string; amount: string; surplus: string; platform_share: string }>(
    'select kind, method, amount, surplus, platform_share from ledger where purchase_id = $1 order by id',
    [purchase],
  );
const count = async (sql: string, v: unknown[] = []) =>
  Number((await query<{ n: string }>(sql, v))[0].n);

describe.skipIf(!APP_URL || !OWNER_URL)('15: to‘lov va moliya (PostgreSQL)', () => {
  let admin: Person, admin2: Person, plain: Person, aziz: Person, bek: Person;

  beforeAll(async () => {
    await start(
      '+services,+support,+admin,+admin-tasks,+staff-duties,+files,+finance,+pay-click,+pay-payme',
      {
        UNISTAY_CLICK_SERVICE_ID: CLICK.service,
        UNISTAY_CLICK_MERCHANT_ID: '888',
        UNISTAY_CLICK_SECRET: CLICK.secret,
        UNISTAY_PAYME_MERCHANT_ID: 'sinov-kassa',
        UNISTAY_PAYME_KEY: PAYME_KEY,
      },
    );
    admin = await account('Bosh Admin', 'admin');
    admin2 = await account('Ikkinchi Admin', 'admin');
    plain = await account('Vakolatsiz Admin', 'admin');
    aziz = await account('Aziz Sinov');
    bek = await account('Bek Sinov');
    await setCourse(COURSE, '100 000 so‘m');
  });
  afterAll(stop);

  it('rekvizit kiritilmagan bo‘lsa to‘lovga taklif qilinmaydi; uni faqat vakolatli administrator qayta tasdiq bilan kiritadi', async () => {
    const s = await status(aziz, 'course', COURSE);
    expect(s).toMatchObject({ can: false, methods: [], price: 100_000_00 });
    expect(s.to).toBeUndefined();
    const no = await pay(aziz, { op: 'open', kind: 'course', product: COURSE });
    expect(no.status).toBe(409);
    expect(no.json.error).toContain('Pul o‘tkazmang');

    // vakolat berilmagan administrator va oddiy foydalanuvchi bo'limni ko'rmaydi
    for (const p of [plain, admin2, aziz])
      expect((await financeView(p, 'view=desk')).status).toBe(403);
    // parol yoki kod noto'g'ri — saqlanmaydi
    const bad = await finance(admin, {
      op: 'requisites',
      receiver: 'SINOV',
      card: '8600000000000007',
      account: '',
      bank: '',
      mfo: '',
      inn: '',
      note: '',
      password: 'xato',
      code: '000000',
    });
    expect(bad.status).toBe(400);
    expect(await count('select count(*) n from pay_requisites')).toBe(0);
    expect((await requisites(admin)).status).toBe(200);
    // ikkinchi administratorga vakolatni bosh administrator beradi
    expect(
      (await finance(admin, { op: 'grant', user: admin2.id, on: true, ...sure(admin) })).status,
    ).toBe(200);
    expect((await financeView(admin2, 'view=desk')).status).toBe(200);
    expect(
      (await finance(admin2, { op: 'grant', user: plain.id, on: true, ...sure(admin2) })).status,
    ).toBe(403);
    // qarorlar tarixida to'liq karta raqami yo'q
    const log = JSON.stringify(await query('select * from decision_log'));
    expect(log).not.toContain('8600000000000007');
    expect((await status(aziz, 'course', COURSE)).can).toBe(true);
  });

  it('Aziz uchun Anvar 100 000 so‘m o‘tkazdi: chek yo‘q, bank tekshirilmaguncha yopiq, keyin faqat Azizga ochiladi', async () => {
    const o1 = await pay(aziz, { op: 'open', kind: 'course', product: COURSE });
    expect(o1.json.purchase).toMatchObject({ amount: 100_000_00, rest: 100_000_00, state: 'open' });
    expect(o1.json.to).toMatchObject({
      receiver: 'SINOV QABUL QILUVCHI',
      card: '8600000000000007',
    });
    // qayta bosish, ikki oyna: o'sha buyurtma va o'sha raqam
    const again = await Promise.all(
      [1, 2, 3].map(() => pay(aziz, { op: 'open', kind: 'course', product: COURSE })),
    );
    expect(new Set(again.map((r) => r.json.purchase.no))).toEqual(new Set([o1.json.purchase.no]));
    const id = o1.json.purchase.id as string;

    // «To'lov qildim» ikki marta bosildi — bitta so'rov
    const sent = await Promise.all([
      pay(aziz, claimBody(id, 100_000)),
      pay(aziz, claimBody(id, 100_000)),
    ]);
    expect(sent.map((r) => r.status)).toEqual([200, 200]);
    expect(sent[0].json.purchase.claim.state).toBe('checking');
    expect(await count('select count(*) n from pay_claims where purchase_id = $1', [id])).toBe(1);
    expect(await opens(aziz)).toBe(false);

    const c = await claimOf(admin, id);
    expect(c).toMatchObject({
      buyer: { name: 'Aziz Sinov' },
      payer: 'Anvar Sinovov',
      expected: 100_000_00,
      amount: 100_000_00,
      receipt: false,
    });
    // «Bankda tushumni tekshirdim» belgilanmasa yoki operatsiya raqami bo'lmasa — tasdiq yo'q
    expect(
      (await finance(admin, { ...approveBody(c, 100_000, 'BANK-1'), checked: false })).status,
    ).toBe(400);
    expect((await finance(admin, approveBody(c, 100_000, ' '))).status).toBe(400);
    expect((await finance(plain, approveBody(c, 100_000, 'BANK-1'))).status).toBe(403);
    expect(await opens(aziz)).toBe(false);

    // ikki administrator bir vaqtda: bitta tushum, bitta huquq, bitta xabar
    const both = await Promise.all([
      finance(admin, approveBody(c, 100_000, 'BANK-1')),
      finance(admin2, approveBody(c, 100_000, 'BANK-1')),
    ]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await ledger(id)).toEqual([
      {
        kind: 'income',
        method: 'bank',
        amount: '10000000',
        surplus: '0',
        platform_share: '10000000',
      },
    ]);
    expect(await count(`select count(*) n from notices where user_id = $1`, [aziz.id])).toBe(1);
    expect(await opens(aziz)).toBe(true);
    expect(await opens(bek)).toBe(false);
    const s = await status(aziz, 'course', COURSE);
    expect(s).toMatchObject({
      can: false,
      why: 'owned',
      purchase: { state: 'paid', access: true },
    });
    // guruh, ball va kursga yozilish o'z holicha
    const [u] = await query<{ group_id: string | null }>(
      'select group_id from users where id = $1',
      [aziz.id],
    );
    expect(u.group_id).toBeNull();
    // yana to'lashga urinish — yangi buyurtma ochilmaydi
    const more = await pay(aziz, { op: 'open', kind: 'course', product: COURSE });
    expect(more.json).toMatchObject({ why: 'owned', purchase: { id } });
    // qo'ng'iroqchada ko'rinadi
    const home = await call(platformGet, aziz, '/api/platform');
    expect(home.json.notices.list[0].title).toContain('tasdiqlandi');
    expect(home.json.finance).toBeUndefined();
  });

  it('bir xil ism va summali ikki tushum ajratiladi, bitta tushum ikki akkauntga ishlamaydi', async () => {
    const a = await account('Egizak Bir'),
      b = await account('Egizak Ikki');
    const ids: string[] = [];
    for (const p of [a, b]) {
      const o = await pay(p, { op: 'open', kind: 'course', product: COURSE });
      ids.push(o.json.purchase.id);
      await pay(p, claimBody(o.json.purchase.id, 100_000, 'Umumiy Ism'));
    }
    const [c1, c2] = [await claimOf(admin, ids[0]), await claimOf(admin, ids[1])];
    expect(c1.alike).toBe(1);
    expect((await finance(admin, approveBody(c1, 100_000, 'BANK 2'))).status).toBe(200);
    // bo'sh joy va kichik harf bilan yozilgani ham o'sha raqam
    const reuse = await finance(admin2, approveBody(c2, 100_000, 'bank2'));
    expect(reuse.status).toBe(409);
    expect(reuse.json.error).toContain('avval');
    expect(await opens(b)).toBe(false);
    // cheklov bazaning o'zida ham bor
    const [p2] = await query<{ id: string }>('select id from purchases where id = $1', [ids[1]]);
    await expect(
      query(
        `insert into ledger (kind, method, op_ref, op_at, purchase_id, amount, platform_share)
         values ('income', 'bank', 'BANK2', now(), $1, 10000000, 10000000)`,
        [p2.id],
      ),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    expect((await finance(admin2, approveBody(c2, 100_000, 'BANK-3'))).status).toBe(200);
    expect(await opens(b)).toBe(true);
  });

  it('aniqlik kiritish, rad etish va qayta yuborish — o‘sha buyurtmada', async () => {
    const id = (await pay(bek, { op: 'open', kind: 'course', product: COURSE })).json.purchase.id;
    await pay(bek, claimBody(id, 90_000));
    let c = await claimOf(admin, id);
    expect(
      (
        await finance(admin, {
          op: 'ask',
          id: c.id,
          v: c.v,
          text: 'Summa farq qiladi, qancha o‘tkazdingiz?',
        })
      ).status,
    ).toBe(200);
    expect((await status(bek, 'course', COURSE)).purchase.claim).toMatchObject({
      state: 'question',
    });
    // eski ko'rinishdan qaror — rad etiladi
    expect(
      (await finance(admin2, { op: 'reject', id: c.id, v: c.v, reason: 'Topilmadi' })).status,
    ).toBe(409);
    const a = await pay(bek, {
      op: 'answer',
      id: c.id,
      text: 'Adashibman, 100 000',
      fix: { payer: 'Bek Sinov', amount: 100_000, ...nowFields(), opNo: '' },
    });
    expect(a.json.purchase.claim).toMatchObject({ state: 'checking', amount: 100_000_00 });
    expect(await count('select count(*) n from pay_claims where purchase_id = $1', [id])).toBe(1);

    c = await claimOf(admin, id);
    expect((await finance(admin, { op: 'reject', id: c.id, v: c.v, reason: '' })).status).toBe(400);
    expect(
      (
        await finance(admin, {
          op: 'reject',
          id: c.id,
          v: c.v,
          reason: 'Bankda bunday tushum yo‘q',
        })
      ).status,
    ).toBe(200);
    const s = await status(bek, 'course', COURSE);
    expect(s.purchase.claim).toMatchObject({
      state: 'rejected',
      reason: 'Bankda bunday tushum yo‘q',
    });
    expect(s.can).toBe(true);
    expect(await opens(bek)).toBe(false);
    expect((await ledger(id)).length).toBe(0);
    // tuzatib qayta yuboradi, buyurtma raqami o'sha
    const back = await pay(bek, claimBody(id, 100_000, 'Bek Sinov'));
    expect(back.json.purchase).toMatchObject({ id, claim: { state: 'checking' } });
  });

  it('tasdiqlash o‘rtasida uzilish: na tushum, na huquq, na xabar yarim holatda qoladi', async () => {
    const p = await account('Uzilish Sinov');
    const id = (await pay(p, { op: 'open', kind: 'course', product: COURSE })).json.purchase.id;
    await pay(p, claimBody(id, 100_000));
    const c = await claimOf(admin, id);
    const owner = new pg.Client({ connectionString: OWNER_URL });
    await owner.connect();
    try {
      // oxirgi qadam (xabar navbati) yozilmay qoladi — butun qaror qaytariladi
      await owner.query(`create function sinov_uzilish() returns trigger language plpgsql as
        $f$ begin raise exception 'uzilish'; end $f$`);
      await owner.query(
        'create trigger sinov_uzilish before insert on notices for each row execute function sinov_uzilish()',
      );
      expect((await finance(admin, approveBody(c, 100_000, 'BANK-UZ'))).status).toBeGreaterThan(
        499,
      );
      expect(await ledger(id)).toEqual([]);
      expect(await opens(p)).toBe(false);
      expect((await claimOf(admin, id)).state).toBe('checking');
      expect(
        await count(
          `select count(*) n from decision_log where action = 'claim.approved' and target = any($1)`,
          [['p:' + id, 'c:' + c.id]],
        ),
      ).toBe(0);
    } finally {
      await owner.query('drop trigger if exists sinov_uzilish on notices');
      await owner.query('drop function if exists sinov_uzilish()');
      await owner.end();
    }
    // o'sha operatsiya raqami bilan qayta tasdiqlash ishlaydi
    expect((await finance(admin, approveBody(c, 100_000, 'BANK-UZ'))).status).toBe(200);
    expect(await opens(p)).toBe(true);
  });

  it('kam summa buyurtmani ochmaydi, qolgani to‘lansa ochiladi; ortiqchasi alohida ko‘rinadi', async () => {
    const [{ id }] = await query<{ id: string }>(
      `select id from purchases where user_id = $1 and state = 'open'`,
      [bek.id],
    );
    let c = await claimOf(admin, id);
    expect((await finance(admin, approveBody(c, 60_000, 'BANK-4'))).status).toBe(200);
    expect(await opens(bek)).toBe(false);
    let s = await status(bek, 'course', COURSE);
    expect(s.purchase).toMatchObject({ state: 'open', received: 60_000_00, rest: 40_000_00 });
    // qisman to'langan buyurtma bekor bo'lmaydi va narxi o'zgarmaydi
    expect((await pay(bek, { op: 'cancel', id })).status).toBe(409);
    await pay(bek, claimBody(id, 45_000, 'Bek Sinov'));
    c = await claimOf(admin, id);
    expect(c.expected).toBe(40_000_00);
    expect((await finance(admin, approveBody(c, 45_000, 'BANK-5'))).status).toBe(200);
    expect(await opens(bek)).toBe(true);
    s = await status(bek, 'course', COURSE);
    expect(s.purchase).toMatchObject({ state: 'paid', received: 105_000_00 });
    const d = await desk(admin);
    expect(d.surplus.find((x: any) => x.id === id)).toMatchObject({ surplus: 5_000_00 });
    // UniStay daromadiga ortiqcha 5 000 qo'shilmaydi
    const rows = await ledger(id);
    expect(rows.map((r) => Number(r.platform_share))).toEqual([60_000_00, 40_000_00]);
    expect(rows.map((r) => Number(r.surplus))).toEqual([0, 5_000_00]);
  });

  it('bitta buyurtmaga ikkinchi haqiqiy tushum — alohida tekshiruvga; qaytarish bank tekshirilgach bir marta yoziladi', async () => {
    const [{ id, no }] = await query<{ id: string; no: string }>(
      `select id, no from purchases where user_id = $1`,
      [aziz.id],
    );
    // to'langan buyurtmaga oddiy xabar yuborib bo'lmaydi, «ikkinchi marta o'tkazib yubordim» — mumkin
    expect((await pay(aziz, claimBody(id, 100_000))).status).toBe(409);
    expect(
      (
        await finance(admin, {
          op: 'income',
          no,
          amount: 100_000,
          opRef: 'BANK-6',
          ...nowFields(),
          checked: true,
        })
      ).status,
    ).toBe(200);
    expect((await desk(admin)).surplus.find((x: any) => x.id === id)).toMatchObject({
      surplus: 100_000_00,
      free: 200_000_00,
    });
    const tasks = await reviewQueue(admin);
    expect(tasks.some((t) => t.title.startsWith('Ortiqcha tushum'))).toBe(true);

    // qaytarishdan oldin ta'siri ko'rinadi: faqat ortiqcha qaytadi, huquq yopilmaydi
    const pre = (await financeView(admin, `view=refund&id=${id}&sum=100000`)).json;
    expect(pre).toMatchObject({
      ok: true,
      full: false,
      closes: false,
      surplus: 100_000_00,
      platform: 0,
    });
    expect(
      (
        await finance(admin, {
          op: 'refund',
          purchase: id,
          amount: 250_000,
          reason: 'Ortiqcha tushum',
          keep: false,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await finance(admin, {
          op: 'refund',
          purchase: id,
          amount: 100_000,
          reason: 'Ortiqcha tushum',
          keep: false,
        })
      ).status,
    ).toBe(200);
    // tasdiqlandi, lekin pul hali qaytmagan: hisobotda yo'q
    expect((await ledger(id)).filter((r) => r.kind === 'refund').length).toBe(0);
    const refund = (await desk(admin)).refunds[0];
    const done = {
      op: 'refundDone',
      id: refund.id,
      method: 'bank',
      amount: 100_000,
      opRef: 'QAYT-1',
      ...nowFields(),
      checked: true,
    };
    const both = await Promise.all([finance(admin, done), finance(admin2, done)]);
    expect(both.map((r) => r.status).sort()).toEqual([200, 409]);
    const rows = await ledger(id);
    expect(rows.filter((r) => r.kind === 'refund')).toHaveLength(1);
    expect(rows.filter((r) => r.kind === 'income')).toHaveLength(2);
    expect(await opens(aziz)).toBe(true);
  });

  it('to‘liq qaytarish faqat shu xaridni yopadi: boshqa kurs, bepul ruxsat, akkaunt va ball joyida', async () => {
    const [{ id }] = await query<{ id: string }>(`select id from purchases where user_id = $1`, [
      bek.id,
    ]);
    await query(`update users set data = data || '{"xp": 55}'::jsonb where id = $1`, [bek.id]);
    // bekda asosiy kursga qo'lda berilgan bepul ruxsat bor
    await siteUpdate({
      ['courseAccess/' + bek.id]: { uid: bek.id, name: bek.name, at: 1, by: 'admin' },
    });
    await finance(admin, {
      op: 'refund',
      purchase: id,
      amount: 105_000,
      reason: 'Nizo hal bo‘ldi',
      keep: false,
    });
    const r = (await desk(admin)).refunds.find((x: any) => x.amount === 105_000_00);
    await finance(admin, {
      op: 'refundDone',
      id: r.id,
      method: 'bank',
      amount: 105_000,
      opRef: 'QAYT-2',
      ...nowFields(),
      checked: true,
    });
    expect(await opens(bek)).toBe(false);
    expect((await courseEntry(await actorOf(bek))).ok).toBe(true);
    const [u] = await query<{ status: string; xp: number }>(
      `select status, (data->>'xp')::int xp from users where id = $1`,
      [bek.id],
    );
    expect(u).toEqual({ status: 'active', xp: 55 });
    // qayta sotib olish mumkin — yangi buyurtma raqami bilan
    const again = await pay(bek, { op: 'open', kind: 'course', product: COURSE });
    expect(again.json.purchase.id).not.toBe(id);
    await pay(bek, { op: 'cancel', id: again.json.purchase.id });
  });

  it('bepul kurs, guruh imtiyozi va qo‘lda berilgan ruxsatda pul so‘ralmaydi va tushum yaratilmaydi', async () => {
    const before = await count('select count(*) n from ledger');
    const guest = await account('Bepul Sinov');
    await setCourse(MAIN_COURSE_ID, '', false);
    expect(await status(guest, 'course', MAIN_COURSE_ID)).toMatchObject({
      can: false,
      why: 'free',
    });
    // guruhiga bepul
    const grouped = await account('Guruhli Sinov', 'student', { group: 'SN-101' });
    await setCourse(COURSE, '100 000 so‘m', true, ['SN-101']);
    expect(await status(grouped, 'course', COURSE)).toMatchObject({ can: false, why: 'owned' });
    // tasdiqlanmagan guruh so'rovi imtiyoz bermaydi
    await query(
      `insert into course_members (user_id, group_request, requested_at) values ($1, 'SN-101', now())`,
      [guest.id],
    );
    expect(await status(guest, 'course', COURSE)).toMatchObject({ can: true });
    // qo'lda bepul ruxsat
    await siteUpdate({
      [`courseAccess_${COURSE}/${guest.id}`]: { uid: guest.id, name: 'x', at: 1, by: 'admin' },
    });
    expect(await status(guest, 'course', COURSE)).toMatchObject({ can: false, why: 'owned' });
    expect((await pay(guest, { op: 'open', kind: 'course', product: COURSE })).status).toBe(409);
    expect(await count('select count(*) n from ledger')).toBe(before);
    await setCourse(COURSE, '100 000 so‘m');
  });

  it('chek: turi va hajmi tekshiriladi, yashirin ma’lumoti olinadi, faqat egasi va moliyaviy administrator ochadi', async () => {
    const p = await account('Chek Sinov');
    const id = (await pay(p, { op: 'open', kind: 'course', product: COURSE })).json.purchase.id;
    const fake = await pay(p, claimBody(id, 100_000), Buffer.from('<html>chek</html>'));
    expect(fake.status).toBe(400);
    expect(await count('select count(*) n from pay_claims where purchase_id = $1', [id])).toBe(0);
    // to'liq karta raqami yozilgan izoh qabul qilinmaydi
    expect((await pay(p, claimBody(id, 100_000, 'Anvar 8600 0000 0000 0007'))).status).toBe(400);
    // kelajakdagi vaqt ham
    expect(
      (await pay(p, claimBody(id, 100_000, 'Anvar', nowFields(Date.now() + 86400_000)))).status,
    ).toBe(400);
    const sent = await pay(p, claimBody(id, 100_000), await picture());
    expect(sent.json.purchase.claim.receipt).toBe(true);
    const claim = sent.json.purchase.claim.id as string;
    const mine = await receiptOf(p, claim);
    expect([mine.status, mine.type]).toEqual([200, 'image/webp']);
    expect((await receiptOf(admin, claim)).status).toBe(200);
    // boshqa foydalanuvchi, vakolatsiz administrator, o'qituvchi va mehmon — «topilmadi» yoki kirish so'raladi
    const teacher = await account('Ustoz Sinov', 'teacher');
    for (const other of [aziz, plain, teacher])
      expect((await receiptOf(other, claim)).status).toBe(404);
    expect((await receiptOf(null, claim)).status).toBe(401);
    // «Fayllarim» bo'limidan ham ochilmaydi
    const [f] = await query<{ id: string }>(
      `select id from files where purpose = 'pay-receipt' and owner_id = $1`,
      [p.id],
    );
    expect((await call(filesGet, p, '/api/files')).text).not.toContain(f.id);
    // takroriy yuborishda ortiqcha fayl qolmaydi
    await pay(p, claimBody(id, 100_000), await picture());
    expect(
      await count(
        `select count(*) n from files where purpose = 'pay-receipt' and owner_id = $1 and deleted_at is null`,
        [p.id],
      ),
    ).toBe(1);
  });

  it('guruhsiz xizmat buyurtmasi: haq to‘lash ishni «Bajarildi» qilmaydi, ijrochi pul ma’lumotini ko‘rmaydi', async () => {
    await siteUpdate({
      'serviceInfo/shown': true,
      'serviceInfo/open': true,
      'serviceInfo/trial': false,
      'serviceCatalog/taqdimot': { price: { mode: 'fixed', amount: 80_000 }, at: 1 },
    });
    const p = await account('Mijoz Sinov');
    const o = await services(p, 'me', {
      op: 'order',
      kind: 'taqdimot',
      title: 'Sinov taqdimoti',
      text: 'O‘n slayd, mavzu: savdo tarixi',
    });
    expect(o.status).toBe(200);
    const uk = p.id,
      product = uk + '/' + o.json.id;
    // ijrochi ishni qabul qilmaguncha pul so'ralmaydi
    expect(await status(p, 'service', product)).toMatchObject({ can: false, why: 'agree' });
    const accept = (u: string, id: string) =>
      services(admin, 'admin', { op: 'stage', uk: u, id, to: 'accepted', was: 'new' });
    expect((await accept(uk, o.json.id)).status).toBe(200);
    const s0 = await status(p, 'service', product);
    expect(s0).toMatchObject({ can: true, price: 80_000_00 });
    // boshqa odamning buyurtmasi — topilmadi
    expect(await status(aziz, 'service', product)).toMatchObject({ can: false, why: 'gone' });
    // eski «chek» yo'li yopiq
    expect(
      (await services(p, 'me', { op: 'paid', id: o.json.id, amount: 80_000, note: '' })).status,
    ).toBe(409);
    await buy(p, admin, 'service', product, { opRef: 'BANK-XIZMAT' });
    const view = (await call(servicesGet, p, '/api/services')).json;
    const mine = view.orders.find((x: any) => x.id === o.json.id);
    expect(mine).toMatchObject({
      status: 'work',
      stage: 'accepted',
      dl: true,
      bill: { state: 'paid', amount: 80_000_00 },
    });
    // pul olingan buyurtma jimgina bekor bo'lmaydi
    expect(
      (await services(admin, 'admin', { op: 'cancel', uk, id: o.json.id, reason: 'Sinov' })).status,
    ).toBe(409);
    expect((await services(p, 'me', { op: 'cancel', id: o.json.id })).status).toBe(409);
    // administrator «Bugungi ishlar»da bitta qator ko'radi
    const p2 = await account('Mijoz Ikki');
    const o2 = await services(p2, 'me', {
      op: 'order',
      kind: 'taqdimot',
      title: 'Ikkinchi ish',
      text: 'Besh slayd, mavzu: bozor',
    });
    const prod2 = p2.id + '/' + o2.json.id;
    await accept(p2.id, o2.json.id);
    const pp = (await pay(p2, { op: 'open', kind: 'service', product: prod2 })).json.purchase;
    await pay(p2, claimBody(pp.id, 80_000));
    const rows = (await reviewQueue(admin)).filter((t) => t.key === 'o:' + prod2);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      next: 'approve',
      href: expect.stringContaining('#ishlar/tolov/'),
    });
    // vakolatsiz administratorda to'lov qatori emas, oddiy buyurtma
    const other = (await reviewQueue(plain)).filter((t) => t.key === 'o:' + prod2);
    expect(other[0].href).not.toContain('tolov');
  });

  it('Click taqlidi: imzo, summa, takror va kechikkan xabar; qo‘lda tasdiqlangan xarid qayta hisoblanmaydi', async () => {
    const send = async (o: object) => {
      const r = await clickPost(
        new NextRequest(BASE + '/api/provider/click', {
          method: 'POST',
          headers: { 'content-type': 'application/x-www-form-urlencoded' },
          body: clickBody({ ...CLICK, ...o } as Parameters<typeof clickBody>[0]),
        }),
      );
      return r.json();
    };
    const p = await account('Klik Sinov');
    const x = (await pay(p, { op: 'open', kind: 'course', product: COURSE })).json.purchase;
    // usul administrator yoqmaguncha oynada chiqmaydi
    expect((await status(p, 'course', COURSE)).methods).toEqual(['bank']);
    expect((await pay(p, { op: 'checkout', id: x.id, method: 'click' })).status).toBe(409);
    const base = { tx: 5001, no: x.no, amount: '100000.00' };
    expect((await send({ ...base, action: 0, secret: 'boshqa' })).error).toBe(-1);
    expect((await send({ ...base, action: 0, amount: '99999' })).error).toBe(-2);
    expect((await send({ ...base, action: 0, no: 'US-YYYYYYYY' })).error).toBe(-5);
    const prep = await send({ ...base, action: 0 });
    expect(prep).toMatchObject({ error: 0, merchant_trans_id: x.no });
    expect((await send({ ...base, action: 0 })).merchant_prepare_id).toBe(prep.merchant_prepare_id);
    expect(await opens(p)).toBe(false);
    const full = { ...base, action: 1, prepare: prep.merchant_prepare_id };
    const done = await Promise.all([send(full), send(full), send(full)]);
    expect(done.map((r) => r.error).sort()).toEqual([-4, -4, 0]);
    expect(await opens(p)).toBe(true);
    expect((await ledger(x.id)).map((r) => [r.method, r.amount])).toEqual([['click', '10000000']]);

    // qo'lda tasdiqlangandan keyin kelgan xabar
    const q = await account('Kechikkan Sinov');
    const y = (await pay(q, { op: 'open', kind: 'course', product: COURSE })).json.purchase;
    const early = await send({ tx: 5002, no: y.no, amount: 100000, action: 0 });
    await pay(q, claimBody(y.id, 100_000, 'Kechikkan Sinov'));
    const c = await claimOf(admin, y.id);
    expect((await finance(admin, approveBody(c, 100_000, 'BANK-QOL'))).status).toBe(200);
    const late = await send({
      tx: 5002,
      no: y.no,
      amount: 100000,
      action: 1,
      prepare: early.merchant_prepare_id,
    });
    expect(late.error).toBe(-4);
    expect(await ledger(y.id)).toHaveLength(1);
  });

  it('Payme taqlidi: kalit, tranzaksiya bosqichlari, takroriy tasdiq va qaytarish', async () => {
    const send = async (method: string, params: object, key = PAYME_KEY) => {
      const r = await paymePost(
        new NextRequest(BASE + '/api/provider/payme', {
          method: 'POST',
          headers: { authorization: paymeAuth(key) },
          body: paymeBody(method, params),
        }),
      );
      return r.json();
    };
    const p = await account('Peymi Sinov');
    const x = (await pay(p, { op: 'open', kind: 'course', product: COURSE })).json.purchase;
    const amount = 100_000_00,
      account_ = { order: x.no };
    expect(
      (await send('CheckPerformTransaction', { amount, account: account_ }, 'xato')).error.code,
    ).toBe(-32504);
    expect(
      (await send('CheckPerformTransaction', { amount: 1, account: account_ })).error.code,
    ).toBe(-31001);
    expect(
      (await send('CheckPerformTransaction', { amount, account: { order: 'US-YYYYYYYY' } })).error
        .code,
    ).toBe(-31050);
    expect((await send('CheckPerformTransaction', { amount, account: account_ })).result).toEqual({
      allow: true,
    });
    const make = { id: 'pm-1', time: Date.now(), amount, account: account_ };
    const c1 = await send('CreateTransaction', make);
    expect(c1.result.state).toBe(1);
    expect((await send('CreateTransaction', make)).result).toEqual(c1.result);
    expect((await send('CreateTransaction', { ...make, id: 'pm-2' })).error.code).toBe(-31054);
    const done = await Promise.all([1, 2].map(() => send('PerformTransaction', { id: 'pm-1' })));
    expect(done.map((r) => r.result?.state)).toEqual([2, 2]);
    expect(await ledger(x.id)).toHaveLength(1);
    expect(await opens(p)).toBe(true);
    expect((await send('CheckTransaction', { id: 'pm-1' })).result).toMatchObject({
      state: 2,
      reason: null,
    });
    // administrator tasdiqlamagan qaytarish — rad
    expect((await send('CancelTransaction', { id: 'pm-1', reason: 5 })).error.code).toBe(-31007);
    await finance(admin, {
      op: 'refund',
      purchase: x.id,
      amount: 100_000,
      reason: 'Xaridor so‘radi',
      keep: false,
    });
    expect((await send('CancelTransaction', { id: 'pm-1', reason: 5 })).result.state).toBe(-2);
    expect((await send('CancelTransaction', { id: 'pm-1', reason: 5 })).result.state).toBe(-2);
    expect((await ledger(x.id)).map((r) => r.kind)).toEqual(['income', 'refund']);
    expect(await opens(p)).toBe(false);
    expect(
      (await send('GetStatement', { from: 0, to: Date.now() + 1000 })).result.transactions,
    ).toHaveLength(1);
    expect((await send('Yoq', {})).error.code).toBe(-32601);
  });

  it('modul o‘chirilsa oyna va xabarlar yopiladi, sotib olingan kurs ochiq qoladi; provayder modulsiz — 404', async () => {
    const was = process.env.UNISTAY_MODULES!;
    process.env.UNISTAY_MODULES = was.replace(',+pay-click,+pay-payme', '');
    expect(
      (await clickPost(new NextRequest(BASE + '/api/provider/click', { method: 'POST', body: '' })))
        .status,
    ).toBe(404);
    expect(
      (
        await paymePost(
          new NextRequest(BASE + '/api/provider/payme', { method: 'POST', body: '{}' }),
        )
      ).status,
    ).toBe(404);
    process.env.UNISTAY_MODULES = '+services';
    expect(
      (await call((await import('@/app/api/pay/route')).GET, aziz, '/api/pay?my=1')).status,
    ).toBe(404);
    expect((await financeView(admin, 'view=desk')).status).toBe(404);
    expect(await opens(aziz)).toBe(true);
    process.env.UNISTAY_MODULES = was;
  });

  it('hisobot: faqat tasdiqlangan pul; jami, kunlar va operatsiyalar teng; provayder haqi va xarajat alohida', async () => {
    const [{ no }] = await query<{ no: string }>(
      `select p.no from purchases p join ledger l on l.purchase_id = p.id where l.method = 'click'`,
    );
    expect(
      (
        await finance(admin, {
          op: 'fee',
          kind: 'fee',
          no,
          method: 'click',
          amount: 1_000,
          opRef: 'HAQ-1',
          ...nowFields(),
          checked: true,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await finance(admin, {
          op: 'fee',
          kind: 'fee_back',
          no,
          method: 'click',
          amount: 1_500,
          opRef: 'HAQ-2',
          ...nowFields(),
          checked: true,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await finance(admin, {
          op: 'expense',
          note: 'Server ijarasi',
          amount: 50_000,
          opRef: 'XAR-1',
          ...nowFields(),
          checked: true,
        })
      ).status,
    ).toBe(200);
    const q = `view=report&from=${today()}&to=${today()}`;
    const r = (await financeView(admin, q)).json;
    const sum = async (kind: string) =>
      Math.abs(
        await count(`select coalesce(sum(amount), 0) n from ledger where kind = $1`, [kind]),
      );
    expect(r.total.income).toBe(await sum('income'));
    expect(r.total.refunds).toBe(await sum('refund'));
    expect(r.total.fees).toBe(1_000_00);
    expect(r.total.expenses).toBe(50_000_00);
    // tushum − qaytarish = ulushlar + provayder haqi + UniStay + ortiqcha
    const t = r.total;
    expect(t.income - t.refunds).toBe(t.teachers + t.executors + t.fees + t.platform + t.surplus);
    expect(r.days.reduce((n: number, d: any) => n + d.income, 0)).toBe(t.income);
    expect(
      r.ops.filter((o: any) => o.kind === 'income').reduce((n: number, o: any) => n + o.amount, 0),
    ).toBe(t.income);
    expect(r.today.income).toBe(t.income);
    // filtr: usul va mahsulot turi
    const click = (await financeView(admin, q + '&method=click')).json;
    expect(click.total.income).toBe(100_000_00);
    const service = (await financeView(admin, q + '&kind=service&item=taqdimot')).json;
    expect(service.total.income).toBe(80_000_00);
    // kutilayotgan so'rov daromadga kirmaydi, faqat eslatma
    expect(r.waiting.n).toBeGreaterThan(0);
    const csv = await financeView(admin, q.replace('report', 'csv'));
    expect(csv.text.split('\r\n').length).toBe(r.count + 1);
    expect((await financeView(plain, q)).status).toBe(403);
  });

  it('jurnallar: yozuvlar o‘zgarmaydi, ilova roli ularni o‘chira olmaydi; hisob o‘chirilsa ism va chek qolmaydi', async () => {
    for (const table of ['ledger', 'decision_log', 'share_rules'])
      await expect(query(`delete from ${table}`)).rejects.toThrow();
    await expect(query('update ledger set amount = 1')).rejects.toThrow();
    const { anonymize } = await import('@/lib/server/unistay/accounts');
    const [c] = await query<{ user_id: string }>(
      `select user_id from pay_claims where receipt is not null limit 1`,
    );
    await anonymize(c.user_id);
    const left = await query<{ payer: string; receipt: string | null }>(
      'select payer, receipt from pay_claims where user_id = $1',
      [c.user_id],
    );
    expect(left.every((x) => x.payer === '' && x.receipt === null)).toBe(true);
  });
});
