import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import {
  grantPremium,
  managePremium,
  premiumAdmin,
  premiumState,
  premiumReceipt,
  premiumView,
  setPremiumLook,
  setPremiumMark,
  subscribe,
} from '../lib/server/premium';
import { avatarView, readAvatars } from '../lib/server/avatars';
import { BUILTIN_AVATARS } from '../lib/avatars';
import { manageLibraryItems, readLibrary } from '../lib/server/library';
import { readImage, resetSiteMemory, siteUpdate } from '../lib/server/site-content';

/* 💎 Obuna va 📚 kutubxona: kim nimani ocha oladi. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => resetSiteMemory());
const who = (id: string, role = 'student') =>
  ({
    id,
    uid: id,
    role,
    name: 'Ali Valiyev',
    classId: 'AP-223',
    learnerType: 'university',
  }) as unknown as Actor;
const admin = who('owner', 'admin');
const ali = who('legacy_ali');
const DAY = 86400000;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

it('the administrator gives, extends and removes Premium; staff always have it', async () => {
  const now = Date.UTC(2026, 10, 12, 9, 0);
  expect(await premiumState(ali, now)).toEqual({ active: false, until: 0, staff: false });
  expect(await premiumState(who('tc', 'teacher'), now)).toMatchObject({
    active: true,
    staff: true,
  });
  await expect(
    managePremium(ali, { op: 'grant', uid: 'legacy_ali', name: 'Ali', days: 30 }, now),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    managePremium(admin, { op: 'grant', uid: 'legacy_ali', name: 'Ali', days: 0 }, now),
  ).rejects.toThrow();
  let v = await managePremium(
    admin,
    { op: 'grant', uid: 'legacy_ali', name: 'Ali Valiyev', group: 'AP-223', days: 30 },
    now,
  );
  expect(v.active).toBe(1);
  expect(v.grants[0]).toMatchObject({
    uid: 'legacy_ali',
    until: now + 30 * DAY,
    by: 'Ali Valiyev',
  });
  expect(await premiumState(ali, now)).toEqual({
    active: true,
    look: 'oltin',
    until: now + 30 * DAY,
    staff: false,
  });
  // yana berilsa — muddat ustiga qo'shiladi
  v = await managePremium(
    admin,
    { op: 'grant', uid: 'legacy_ali', name: 'Ali', days: 7 },
    now + DAY,
  );
  expect(v.grants[0].until).toBe(now + 37 * DAY);
  // qo'lda berilgan muddatlar tarixda (to'lovsiz)
  expect(v.grants[0]).toMatchObject({ days: 37, paid: 0 });
  expect(v.grants[0].hist.map((t) => t.days)).toEqual([30, 7]);
  expect(v.grants[0].hist[0].amount).toBeUndefined();
  expect(v.pending).toEqual([]);
  // muddati o'tgach — o'zi tugaydi
  expect((await premiumState(ali, now + 38 * DAY)).active).toBe(false);
  expect((await premiumAdmin(admin, now + 38 * DAY)).active).toBe(0);
  // narx va yo'riqnoma talabaga ko'rinadi
  await managePremium(
    admin,
    { op: 'info', price: '25 000 so‘m / oy', how: 'Click orqali to‘lang' },
    now,
  );
  expect((await premiumView(ali, now)).info).toMatchObject({
    price: '25 000 so‘m / oy',
    how: 'Click orqali to‘lang',
    card: '',
  });
  v = await managePremium(admin, { op: 'revoke', uid: 'legacy_ali' }, now);
  expect(v.grants).toEqual([]);
  expect((await premiumState(ali, now)).active).toBe(false);
});

it('the library hides the link of a premium resource from people without Premium', async () => {
  const starter = await readLibrary(false);
  expect(starter).toHaveLength(20);
  expect(starter[0]).toMatchObject({
    id: 'popular-odam-bo-lish-qiyin',
    kind: 'book',
    popular: true,
    link: 'https://mutolaa.com/uz/book/odam-bo-lish-qiyin',
  });
  await expect(
    manageLibraryItems(ali, { op: 'add', kind: 'book', h: 'Kitob', link: 'https://example.uz/a' }),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    manageLibraryItems(admin, { op: 'add', kind: 'book', h: 'Kitob', link: 'javascript:alert(1)' }),
  ).rejects.toThrow();
  // yaroqsiz muqova bo'lsa manba ham yozilmaydi
  await expect(
    manageLibraryItems(
      admin,
      { op: 'add', kind: 'book', h: 'Kitob', link: 'https://example.uz/a' },
      Buffer.from('<svg/>'),
    ),
  ).rejects.toMatchObject({ status: 400 });
  expect(await readLibrary(true)).toEqual(starter);
  const free = await manageLibraryItems(
    admin,
    {
      op: 'add',
      kind: 'guide',
      h: 'Biznes-reja qo‘llanmasi',
      a: 'TerDU',
      link: 'https://example.uz/reja',
      state: 'published',
    },
    PNG,
    1000,
  );
  const pro = await manageLibraryItems(
    admin,
    {
      op: 'add',
      kind: 'template',
      h: 'Moliyaviy model',
      link: 'https://example.uz/model',
      access: 'premium',
      state: 'published',
    },
    undefined,
    2000,
  );
  const guest = await readLibrary(false);
  expect(guest.slice(0, 2).map((x) => [x.h, x.link, x.locked, x.pro])).toEqual([
    ['Moliyaviy model', undefined, true, true],
    ['Biznes-reja qo‘llanmasi', 'https://example.uz/reja', undefined, undefined],
  ]);
  expect(guest.slice(2)).toEqual(starter);
  expect(guest[1].img).toMatch(/^\/api\/site\/img\/lb-/);
  const sub = await readLibrary(true);
  expect(sub[0]).toMatchObject({ link: 'https://example.uz/model', pro: true });
  expect(sub[0].locked).toBeUndefined();
  // o'chirilsa — muqovasi ham
  const key = guest[1].img!.slice('/api/site/img/'.length).split('?')[0];
  expect(await readImage(key)).not.toBeNull();
  await manageLibraryItems(admin, { op: 'remove', id: free.id! });
  expect(await readImage(key)).toBeNull();
  expect((await readLibrary(true)).map((x) => x.id)).toEqual([pro.id, ...starter.map((x) => x.id)]);
  await manageLibraryItems(admin, { op: 'remove', id: starter[0].id });
  expect(await readLibrary(false)).toEqual([guest[0], ...starter.slice(1)]);
});

it('a subscriber picks one of 5 profile looks; the leaderboard shows it only while Premium is active', async () => {
  const now = Date.UTC(2026, 10, 24, 9, 0);
  await expect(setPremiumLook(ali, 'olov', now)).rejects.toThrow('Premium');
  await grantPremium(ali.id, 'Ali Valiyev', 'AP-223', 30, 'test', now);
  expect((await premiumState(ali, now)).look).toBe('oltin'); // tanlanmagan — «Oltin toj»
  await expect(setPremiumLook(ali, 'yoq', now)).rejects.toThrow('bezak');
  await setPremiumLook(ali, 'olov', now);
  expect((await premiumState(ali, now)).look).toBe('olov');
  const board = [
    { id: ali.id, name: 'Ali Valiyev', classId: 'AP-223', academicPoints: 90 },
    { id: 'legacy_vali', name: 'Vali Karimov', classId: 'AP-223', academicPoints: 80 },
  ];
  let rows = avatarView(board, await readAvatars(now), undefined, BUILTIN_AVATARS, now).leaderboard;
  expect(rows.map((r) => (r as { pm?: string }).pm)).toEqual(['olov', undefined]);
  // obuna tugagach — bezak ko'rinmaydi
  const later = now + 31 * DAY;
  rows = avatarView(board, await readAvatars(later), undefined, BUILTIN_AVATARS, later).leaderboard;
  expect(rows.map((r) => (r as { pm?: string }).pm)).toEqual([undefined, undefined]);
  expect((await premiumState(ali, later)).look).toBeUndefined();
});

it('a subscriber puts their own badge after the name (only while Premium); the original comes back on reset', async () => {
  const now = Date.UTC(2026, 10, 25, 9, 0);
  // obunasiz — yo'q
  await expect(setPremiumMark(ali, PNG.toString('base64'), now)).rejects.toThrow('Premium');
  await managePremium(
    admin,
    { op: 'grant', uid: 'legacy_ali', name: 'Ali Valiyev', group: 'AP-223', days: 30 },
    now,
  );
  expect((await premiumView(ali, now)).mark).toBeUndefined();
  // noto'g'ri yoki juda katta rasm — yo'q
  await expect(setPremiumMark(ali, 'not base64!', now)).rejects.toThrow();
  await expect(setPremiumMark(ali, Buffer.from('salom').toString('base64'), now)).rejects.toThrow(
    'PNG',
  );
  await expect(
    setPremiumMark(ali, Buffer.alloc(400 * 1024, 1).toString('base64'), now),
  ).rejects.toThrow('300 KB');
  const v = await setPremiumMark(ali, PNG.toString('base64'), now);
  expect(v.mark).toMatch(/^\/api\/site\/img\/pm-[0-9a-f]{20}\?v=/);
  const key = v.mark!.split('/').pop()!.split('?')[0];
  expect((await readImage(key))!.bytes.equals(PNG)).toBe(true);
  // obuna tugasa — belgi ham ko'rinmaydi
  expect((await premiumView(ali, now + 31 * DAY)).mark).toBeUndefined();
  // asl belgiga qaytarish
  expect((await setPremiumMark(ali, null, now)).mark).toBeUndefined();
  expect(await readImage(key)).toBeNull();
  // o'qituvchi va administratorga kerak emas
  await expect(setPremiumMark(admin, PNG.toString('base64'), now)).rejects.toThrow('Premium');
});

it('a student picks 1 month or 1 year and pays any amount: Premium opens only after the administrator confirms payment', async () => {
  const now = Date.UTC(2026, 10, 25, 9, 0);
  const vali = who('legacy_vali');
  await managePremium(
    admin,
    {
      op: 'info',
      how: 'Click yoki Payme orqali',
      card: '8600 1234 5678 9012',
      holder: 'I. Sayfiddinov',
    },
    now,
  );
  // talaba karta va yo'riqnomani ko'radi (narx yo'q — ixtiyoriy)
  expect((await premiumView(ali, now)).info).toMatchObject({
    card: '8600 1234 5678 9012',
    holder: 'I. Sayfiddinov',
    how: 'Click yoki Payme orqali',
  });
  // summa shart (kamida 1 000); to'lov vaqti yoki chek shart; vaqt oxirgi 3 kun ichida
  await expect(subscribe(ali, { plan: 'oy', paidAt: now }, now)).rejects.toThrow();
  await expect(subscribe(ali, { amount: 20000, paidAt: now }, now)).rejects.toThrow(); // muddat shart
  await expect(
    subscribe(ali, { plan: 'hafta', amount: 20000, paidAt: now }, now),
  ).rejects.toThrow();
  await expect(subscribe(ali, { plan: 'oy', amount: 500, paidAt: now }, now)).rejects.toThrow();
  await expect(subscribe(ali, { plan: 'oy', amount: 20000 }, now)).rejects.toMatchObject({
    status: 400,
  });
  await expect(
    subscribe(ali, { plan: 'oy', amount: 20000, paidAt: now - 4 * DAY }, now),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    subscribe(ali, { plan: 'oy', amount: 20000, paidAt: now + DAY }, now),
  ).rejects.toMatchObject({
    status: 400,
  });
  await expect(
    subscribe(
      ali,
      { plan: 'oy', amount: 20000, receipt: Buffer.from('salom').toString('base64') },
      now,
    ),
  ).rejects.toMatchObject({ status: 400 });
  await expect(
    subscribe(who('tc', 'teacher'), { plan: 'oy', amount: 20000, paidAt: now }, now),
  ).rejects.toMatchObject({ status: 400 });

  // Ariza yuborilgach obuna tasdiqni kutadi.
  let me = await subscribe(ali, { plan: 'oy', amount: 20000, paidAt: now - 600000 }, now);
  expect(me.state).toMatchObject({ active: false, until: 0 });
  expect(me.claim).toMatchObject({ amount: 20000, days: 30, status: 'new' });
  // tekshirilmagan to'lov turganda ikkinchisi yo'q (bepul muddat to'plab bo'lmaydi)
  await expect(
    subscribe(ali, { plan: 'oy', amount: 5000, paidAt: now }, now + 1000),
  ).rejects.toMatchObject({
    status: 409,
  });
  // 1 yil + chek bilan (vaqtsiz) — to‘lov tekshiruvda
  me = await subscribe(
    vali,
    { plan: 'yil', amount: 100000, receipt: PNG.toString('base64') },
    now + 2000,
  );
  expect(me.state.until).toBe(0);

  // administrator: yangi obunalar (eng yangisi birinchi), chek rasmi faqat unga
  let v = await premiumAdmin(admin, now + 3000);
  expect(v.fresh.map((c) => [c.uid, c.days, c.amount, !!c.receipt, !!c.paidAt])).toEqual([
    ['legacy_vali', 365, 100000, true, false],
    ['legacy_ali', 30, 20000, false, true],
  ]);
  const valiClaim = v.fresh[0];
  expect((await premiumReceipt(admin, 'legacy_vali', valiClaim.id)).bytes.equals(PNG)).toBe(true);
  await expect(premiumReceipt(ali, 'legacy_vali', valiClaim.id)).rejects.toMatchObject({
    status: 403,
  });
  const aliClaim = v.fresh[1];
  expect(v.grants).toEqual([]);
  expect(v.paid).toBe(0);

  // ✅ «To'lov keldi»: talaba tanlagan muddat o'zgarmaydi
  v = await managePremium(admin, { op: 'verify', uid: 'legacy_ali', id: aliClaim.id }, now + 4000);
  v = await managePremium(
    admin,
    { op: 'verify', uid: 'legacy_vali', id: valiClaim.id },
    now + 5000,
  );
  expect(v.fresh).toEqual([]);
  expect(v.grants.find((g) => g.uid === 'legacy_vali')).toMatchObject({
    since: now + 5000,
    until: now + 5000 + 365 * DAY,
    term: 365,
  });
  expect(v.grants.find((g) => g.uid === 'legacy_ali')).toMatchObject({
    until: now + 4000 + 30 * DAY,
  });
  await expect(
    managePremium(admin, { op: 'verify', uid: 'legacy_ali', id: aliClaim.id }, now),
  ).rejects.toMatchObject({ status: 409 });
  expect((await premiumView(ali, now + 4000)).claim?.status).toBe('ok');

  // 🔁 1 oylik obunani 1 yillikka o'zgartirish — boshlangan kunidan hisoblanadi
  v = await managePremium(admin, { op: 'term', uid: 'legacy_ali', days: 365 }, now + 5 * DAY);
  expect(v.grants.find((g) => g.uid === 'legacy_ali')).toMatchObject({
    since: now + 4000,
    until: now + 4000 + 365 * DAY,
    term: 365,
  });
  // tugab bo'lgan muddatni tanlab bo'lmaydi
  await expect(
    managePremium(admin, { op: 'term', uid: 'legacy_ali', days: 30 }, now + 40 * DAY),
  ).rejects.toMatchObject({ status: 400 });
  // tasdiqlangach yana to'lasa — 1 oy ustiga qo'shiladi, boshlanishi o'zgarmaydi
  me = await subscribe(ali, { plan: 'oy', amount: 15000, paidAt: now + 6 * DAY }, now + 6 * DAY);
  expect(me.state.until).toBe(now + 4000 + 365 * DAY);
  const approval = { op: 'verify', uid: ali.id, id: me.claim!.id };
  const approvals = await Promise.allSettled([
    managePremium(admin, approval, now + 6 * DAY),
    managePremium(admin, approval, now + 6 * DAY),
  ]);
  expect(approvals.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
  expect(
    (await premiumAdmin(admin, now + 6 * DAY)).grants.find((g) => g.uid === ali.id),
  ).toMatchObject({ since: now + 4000, until: now + 4000 + 395 * DAY, paid: 35000 });

  me = await subscribe(ali, { plan: 'oy', amount: 5000, paidAt: now + 7 * DAY }, now + 7 * DAY);
  await managePremium(admin, { op: 'reject', uid: ali.id, id: me.claim!.id }, now + 7 * DAY);
  expect(await premiumView(ali, now + 7 * DAY)).toMatchObject({
    state: { active: true, until: now + 4000 + 395 * DAY },
    claim: { status: 'removed' },
  });

  // ✖ noqonuniy obuna: chiqarib tashlanadi va o'zi qayta obuna bo'la olmaydi
  v = await managePremium(admin, { op: 'remove', uid: 'legacy_vali' }, now + 7 * DAY);
  expect(v.grants.some((g) => g.uid === 'legacy_vali')).toBe(false);
  expect(v.blocked).toMatchObject([{ key: 'legacy_vali', name: 'Ali Valiyev' }]);
  expect((await premiumState(vali, now + 7 * DAY)).active).toBe(false);
  expect(await premiumView(vali, now + 7 * DAY)).toMatchObject({ blocked: true });
  await expect(
    subscribe(vali, { plan: 'oy', amount: 5000, paidAt: now + 7 * DAY }, now + 7 * DAY),
  ).rejects.toMatchObject({ status: 403 });
  // blokdan chiqarilsa — yana o'zi obuna bo'la oladi
  v = await managePremium(admin, { op: 'unblock', key: 'legacy_vali' }, now + 8 * DAY);
  expect(v.blocked).toEqual([]);
  me = await subscribe(vali, { plan: 'oy', amount: 5000, paidAt: now + 8 * DAY }, now + 8 * DAY);
  expect(me.state.active).toBe(false);
  v = await managePremium(admin, { op: 'remove', uid: 'legacy_vali' }, now + 9 * DAY);
  expect((await premiumView(vali, now + 9 * DAY)).claim?.status).toBe('removed');
  // administrator qo'lda ochsa — blok olinadi
  await managePremium(
    admin,
    { op: 'grant', uid: 'legacy_vali', name: 'Vali', days: 30 },
    now + 9 * DAY,
  );
  expect((await premiumAdmin(admin, now + 9 * DAY)).blocked).toEqual([]);
  // talaba boshqaruv amallarini bajara olmaydi
  await expect(
    managePremium(ali, { op: 'term', uid: 'legacy_ali', days: 365 }, now),
  ).rejects.toMatchObject({ status: 403 });
});

it('withholds an old unverified renewal without removing an approved subscription', async () => {
  const now = Date.UTC(2026, 10, 25);
  await grantPremium(ali.id, ali.name, '', 30, 'Administrator', now);
  const submitted = now + DAY;
  const id = 'legacyclaim01';
  await grantPremium(ali.id, ali.name, '', 365, 'O‘zi (to‘lov)', submitted, 60000);
  await siteUpdate({
    ['premiumClaims/' + ali.id + '/' + id]: {
      id,
      uid: ali.id,
      name: ali.name,
      group: '',
      status: 'new',
      days: 365,
      amount: 60000,
      at: submitted,
    },
  });
  expect(await premiumState(ali, submitted)).toMatchObject({ active: true, until: now + 30 * DAY });
  const approved = now + 2 * DAY;
  await managePremium(admin, { op: 'verify', uid: ali.id, id }, approved);
  expect(await premiumState(ali, approved)).toMatchObject({ active: true, until: now + 395 * DAY });
});
