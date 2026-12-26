import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { BUILTIN_AVATARS } from '../lib/avatars';
import { FINAL, parseQuestions } from '../lib/exam';
import { pickAvatar } from '../lib/server/avatars';
import {
  examAct,
  examAdmin,
  examAdminAct,
  examCert,
  examView,
  keyOf,
  myCerts,
  passes,
} from '../lib/server/exam';
import {
  adminServices,
  manageServices,
  saveServiceChunk,
  servicesView,
} from '../lib/server/services';
import { premiumAdmin, premiumState } from '../lib/server/premium';
import { resetSiteMemory, siteGet } from '../lib/server/site-content';

/* 🎯 Yakuniy testga tayyorgarlik: savollarni yuklash (ikki format), bo'lim tizimga kirgan hamma uchun bepul (08),
   mashq va xatolar, yakuniy sinov va sertifikat; 08: aniq o'tish chegarasi, bitta ochiq sinov (vaqt qaytadan
   boshlanmaydi), javoblarni serverda saqlash, ikki marta topshirish bir marta hisoblanadi, javoblar sizib chiqmaydi,
   «faqat imtihon uchun» savollar. Premium obuna: istalgan summa + chek skrinshoti (administrator 1 oy yoki 1 yil
   tanlaydi); soxta chek → blok. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => resetSiteMemory());
const who = (id: string, role = 'student', name = 'Ali Valiyev') =>
  ({ id, uid: id, role, name, classId: 'AP-223', learnerType: 'university' }) as unknown as Actor;
const admin = who('owner', 'admin', 'Admin');
const ali = who('legacy_ali');
const vali = who('legacy_vali', 'student', 'Vali Karimov');
const NOW = Date.UTC(2026, 10, 24, 9, 0);

/** n ta savol: to'g'ri javob har doim B. */
const block = (topic: number, n: number, from = 1) =>
  Array.from({ length: n }, (_, i) => {
    const k = from + i;
    return `${k}. ${topic}-mavzu ${k}-savol?\nA) noto‘g‘ri\n*B) to‘g‘ri ${k}\nC) noto‘g‘ri\nD) noto‘g‘ri`;
  }).join('\n\n');

it('reads numbered and HEMIS formats and reports mistakes', () => {
  const numbered = parseQuestions(`1. Foyda nima?
a) Xarajat
b) Daromad minus xarajat
c) Soliq
Javob: b

2) Biznes-reja
kim uchun?
A) Bank uchun
B) Faqat davlat uchun *
3. Javobsiz savol
A) bir
B) ikki`);
  expect(numbered.items).toEqual([
    { q: 'Foyda nima?', o: ['Xarajat', 'Daromad minus xarajat', 'Soliq'], c: 1 },
    { q: 'Biznes-reja kim uchun?', o: ['Bank uchun', 'Faqat davlat uchun'], c: 1 },
  ]);
  expect(numbered.errors).toEqual(['3-savol: to‘g‘ri javob belgilanmagan («*» yoki «Javob: B»).']);
  const hemis = parseQuestions(`++++
Marketing nima?
====
Ishlab chiqarish
====
#Bozorni o‘rganish va sotish
====
Buxgalteriya
++++
Ikki to‘g‘ri javobli
====
#bir
====
#ikki`);
  expect(hemis.items).toEqual([
    {
      q: 'Marketing nima?',
      o: ['Ishlab chiqarish', 'Bozorni o‘rganish va sotish', 'Buxgalteriya'],
      c: 1,
    },
  ]);
  expect(hemis.errors[0]).toContain('2-savol');
});

it('the administrator uploads questions per topic; re-uploading the same text updates instead of duplicating', async () => {
  await expect(
    examAdminAct(ali, { op: 'import', topic: 'm1', text: block(1, 2), replace: false }),
  ).rejects.toThrow('Administrator');
  let r = await examAdminAct(admin, {
    op: 'import',
    topic: 'm1',
    text: block(1, 30),
    replace: false,
  });
  expect(r).toMatchObject({ added: 30, updated: 0 });
  r = await examAdminAct(admin, { op: 'import', topic: 'm1', text: block(1, 5), replace: false });
  expect(r).toMatchObject({ added: 0, updated: 5 });
  await examAdminAct(admin, { op: 'import', topic: 'm2', text: block(2, 3), replace: false });
  let v = await examAdmin(admin);
  expect(v.total).toBe(33);
  expect(v.topics.map((t) => t.count).slice(0, 3)).toEqual([30, 3, 0]);
  expect(v.topics[0].items[0]).toMatchObject({
    q: '1. 1-mavzu 1-savol?'.replace(/^1\. /, ''),
    c: 1,
  });
  // almashtirish va o'chirish
  await examAdminAct(admin, { op: 'import', topic: 'm2', text: block(2, 2, 10), replace: true });
  v = await examAdmin(admin);
  expect(v.topics[1].count).toBe(2);
  await examAdminAct(admin, { op: 'remove', topic: 'm2', id: v.topics[1].items[0].id });
  await examAdminAct(admin, { op: 'clear', topic: 'm1' });
  v = await examAdmin(admin);
  expect(v.total).toBe(1);
  await expect(
    examAdminAct(admin, { op: 'import', topic: 'm1', text: 'shunchaki matn', replace: false }),
  ).rejects.toThrow();
});
/** Sodda to'lov: xarid → chek skrinshoti (rasm) → «Chekni yuborish» (istalgan summa). */
const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
async function receipt(a: Actor, id: string) {
  const b = (await manageServices(a, {
    op: 'begin',
    id,
    name: 'chek.png',
    size: PNG.length,
    side: 'pay',
  })) as { fid: string };
  await saveServiceChunk(a, 'me', keyOf(a.id) + '/' + id, b.fid, 0, PNG);
  await manageServices(a, { op: 'finish', id, fid: b.fid });
}
async function pay(a: Actor, product: string, amount: number, now = NOW) {
  const { id } = (await manageServices(a, { op: 'buy', product }, now)) as { id: string };
  await receipt(a, id);
  await manageServices(a, { op: 'paid', id, amount, note: '' }, now);
  return id;
}

it('the exam section is free for every signed-in user; it is no longer sold; a receipt is still required for Premium', async () => {
  await examAdminAct(admin, { op: 'import', topic: 'm1', text: block(1, 4), replace: false });
  // mehmon: faqat nimalar borligi; tizimga kirgan talaba — to'lovsiz ochiq
  expect(await examView(null, NOW)).toMatchObject({ access: false, total: 4, signedIn: false });
  expect(await examView(ali, NOW)).toMatchObject({ access: true, total: 4, signedIn: true });
  const mix = (await examAct(ali, { op: 'start', mode: 'mix' }, NOW)) as { items: unknown[] };
  expect(mix.items).toHaveLength(4);
  // «Yakuniy testga tayyorgarlik» endi sotilmaydi
  await expect(manageServices(ali, { op: 'buy', product: 'yakuniy-test' }, NOW)).rejects.toThrow(
    'bepul',
  );
  // pullik xizmat (Premium) hali ham chek skrinshoti va kamida 1000 so'm bilan
  const { id } = (await manageServices(ali, { op: 'buy', product: 'premium' }, NOW)) as {
    id: string;
  };
  expect((await servicesView(ali, NOW)).orders!.find((o) => o.id === id)).toMatchObject({
    budget: 0,
    status: 'work',
  });
  await expect(manageServices(ali, { op: 'paid', id, amount: 7000, note: '' })).rejects.toThrow(
    'chek',
  );
  await receipt(ali, id);
  await expect(manageServices(ali, { op: 'paid', id, amount: 500, note: '' })).rejects.toThrow();
  await manageServices(ali, { op: 'paid', id, amount: 7000, note: 'Payme' }, NOW + 1000);
  expect((await servicesView(ali, NOW)).orders!.find((o) => o.id === id)).toMatchObject({
    status: 'work',
    budget: 7000,
    paidAt: NOW + 1000,
    paidNote: 'Payme',
  });
  // o'qituvchi va administratorga ham ochiq
  expect((await examView(who('t1', 'teacher', 'O‘qituvchi'), NOW)).access).toBe(true);
});

it('Premium: any amount and a receipt; the administrator opens it for 1 month or 1 year; old fixed plans are not sold', async () => {
  await expect(manageServices(vali, { op: 'buy', product: 'premium-oy' })).rejects.toThrow('yo‘q');
  const id = await pay(vali, 'premium', 3000);
  expect((await premiumState(vali, NOW)).active).toBe(false);
  await expect(pickAvatar(vali, [], { avatar: 'joy' }, BUILTIN_AVATARS, NOW)).rejects.toMatchObject(
    {
      status: 403,
    },
  );
  // «💎 Obuna» sahifasida: chek yuborganlar ro'yxati
  let pm = await premiumAdmin(admin, NOW);
  expect(pm.pending).toMatchObject([
    { id, uk: keyOf(vali.id), name: 'Vali Karimov', budget: 3000, paidAt: NOW },
  ]);
  expect(pm.pending[0].files.filter((f) => f.side === 'pay')).toHaveLength(1);
  await adminServices(admin, { op: 'confirm', uk: keyOf(vali.id), id, days: 365 }, NOW);
  const st = await premiumState(vali, NOW);
  expect(st.active).toBe(true);
  expect(st.until).toBe(NOW + 365 * 86400000);
  const view = await pickAvatar(vali, [], { avatar: 'joy' }, BUILTIN_AVATARS, NOW);
  expect(view.avatars.me).toMatchObject({ place: 0, via: 'premium', premium: true, avatar: 'joy' });
  expect((await servicesView(vali, NOW)).orders!.find((o) => o.id === id)!.days).toBe(365);
  // ikkinchi chek — 1 oy, muddat ustiga qo'shiladi
  const id2 = await pay(vali, 'premium', 5000, NOW + 1000);
  await adminServices(admin, { op: 'confirm', uk: keyOf(vali.id), id: id2, days: 30 }, NOW + 2000);
  expect((await premiumState(vali, NOW)).until).toBe(NOW + 395 * 86400000);
  // obunachilar: qancha muddatga va qancha to'lagani (tarix bilan)
  pm = await premiumAdmin(admin, NOW);
  expect(pm.pending).toEqual([]);
  expect(pm.paid).toBe(8000);
  expect(pm.grants).toMatchObject([
    {
      uid: vali.id,
      name: 'Vali Karimov',
      days: 395,
      paid: 8000,
      until: NOW + 395 * 86400000,
      hist: [
        { at: NOW, days: 365, amount: 3000, by: 'Admin' },
        { at: NOW + 2000, days: 30, amount: 5000, by: 'Admin' },
      ],
    },
  ]);
});

it('the administrator may not accept a receipt: the order closes, nothing opens, the user can send a new one', async () => {
  const id = await pay(ali, 'premium', 2000);
  await expect(adminServices(ali, { op: 'reject', uk: keyOf(ali.id), id })).rejects.toThrow(
    'Administrator',
  );
  await adminServices(
    admin,
    { op: 'reject', uk: keyOf(ali.id), id, reason: 'summa ko‘rinmaydi' },
    NOW + 1000,
  );
  expect((await servicesView(ali, NOW)).orders!.find((o) => o.id === id)).toMatchObject({
    status: 'cancel',
    reason: 'Chek qabul qilinmadi: summa ko‘rinmaydi',
    files: [],
  });
  expect((await premiumState(ali, NOW)).active).toBe(false);
  expect((await premiumAdmin(admin, NOW)).pending).toEqual([]);
  // blok yo'q — yangi chek yuborsa bo'ladi
  expect((await servicesView(ali, NOW)).banned).toBeUndefined();
  const again = await pay(ali, 'premium', 5000, NOW + 2000);
  await expect(
    adminServices(admin, { op: 'reject', uk: keyOf(ali.id), id: again + 'x' }),
  ).rejects.toThrow();
  await adminServices(admin, { op: 'confirm', uk: keyOf(ali.id), id: again, days: 30 });
  expect((await premiumState(ali, NOW)).active).toBe(true);
  await expect(
    adminServices(admin, { op: 'reject', uk: keyOf(ali.id), id: again }),
  ).rejects.toThrow('tasdiqlangan');
});

it('practice records mistakes; the final exam is graded at the end; an incomplete question set gives no certificate', async () => {
  for (let t = 1; t <= 3; t++)
    await examAdminAct(admin, { op: 'import', topic: 'm' + t, text: block(t, 5), replace: false });
  await examAdminAct(admin, { op: 'import', topic: 'm1', text: block(1, 1), replace: false });

  // mavzu bo'yicha mashq: javoblar darhol tekshiriladi, to'g'ri javob oldindan berilmaydi
  const topic = (await examAct(ali, { op: 'start', mode: 'topic', topic: 'm1' }, NOW)) as {
    items: { id: string; o: string[]; c?: number }[];
  };
  expect(topic.items).toHaveLength(5);
  expect(topic.items[0].c).toBeUndefined();
  expect(await examAct(ali, { op: 'answer', id: topic.items[0].id, choice: 0 }, NOW)).toEqual({
    ok: false,
    correct: 1,
  });
  expect(await examAct(ali, { op: 'answer', id: topic.items[1].id, choice: 1 }, NOW)).toEqual({
    ok: true,
    correct: 1,
  });
  let v = await examView(ali, NOW);
  expect(v.topics[0]).toMatchObject({ count: 5, seen: 2, right: 1, wrong: 1 });
  expect(v.mistakes).toBe(1);
  const mistakes = (await examAct(ali, { op: 'start', mode: 'mistakes' }, NOW)) as {
    items: { id: string }[];
  };
  expect(mistakes.items.map((x) => x.id)).toEqual([topic.items[0].id]);

  // yakuniy sinov: har mavzudan FINAL.perTopic tadan, vaqt chegarasi bilan
  const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW)) as {
    run: string;
    end: number;
    items: { id: string }[];
  };
  expect(run.items).toHaveLength(3 * FINAL.perTopic);
  expect(run.end).toBe(NOW + FINAL.minutes * 60000);
  // sahifa yangilansa — tugallanmagan sinov qaytadi
  expect((await examView(ali, NOW + 60000)).open?.id).toBe(run.run);
  // 9 tadan 5 tasi to'g'ri — 55 % (pastga yaxlitlanadi), o'tmadi
  const answers = (ok: number) =>
    Object.fromEntries(run.items.map((x, i) => [x.id, i < ok ? 1 : 2]));
  const fail = (await examAct(
    ali,
    { op: 'finish', run: run.run, answers: answers(5) },
    NOW + 60000,
  )) as {
    pct: number;
    passed: boolean;
    cert?: string;
  };
  expect(fail).toMatchObject({ score: 5, total: 9, pct: 55, passed: false });
  expect(fail.cert).toBeUndefined();
  // qayta yuborilsa — o'sha natija (ikkinchi marta hisoblanmaydi)
  expect(
    await examAct(ali, { op: 'finish', run: run.run, answers: answers(9) }, NOW + 60000),
  ).toMatchObject({ score: 5, pct: 55, passed: false, again: true });
  // keyingisida 6/9 — 66 %: o'tdi, lekin 15 mavzudan 3 tasining savoli bor — sertifikat berilmaydi (19)
  const run2 = (await examAct(ali, { op: 'start', mode: 'final' }, NOW + 120000)) as {
    run: string;
    items: { id: string }[];
  };
  const pass = (await examAct(
    ali,
    {
      op: 'finish',
      run: run2.run,
      answers: Object.fromEntries(run2.items.map((x, i) => [x.id, i < 6 ? 1 : 0])),
    },
    NOW + 180000,
  )) as { pct: number; passed: boolean; cert?: string };
  expect(pass).toMatchObject({ score: 6, total: 9, pct: 66, passed: true, partial: true });
  expect(pass.cert).toBeUndefined();
  expect(await siteGet('examCerts')).toBeFalsy();
  v = await examView(ali, NOW);
  expect(v.final.ready).toBe(false);
  expect(v.runs.map((r) => [r.pct, r.passed, !!r.cert])).toEqual([
    [66, true, false],
    [55, false, false],
  ]);
  // vaqt tugagach yuborilgan javoblar olinmaydi (serverda saqlanmagan bo'lsa — 0 ball)
  const late = (await examAct(ali, { op: 'start', mode: 'final' }, NOW + 200000)) as {
    run: string;
    items: { id: string }[];
  };
  expect(
    await examAct(
      ali,
      {
        op: 'finish',
        run: late.run,
        answers: Object.fromEntries(late.items.map((x) => [x.id, 1])),
      },
      NOW + 200000 + (FINAL.minutes + 5) * 60000,
    ),
  ).toMatchObject({ score: 0, total: 9, passed: false, late: true });
});

it('certificate: issued only from a complete question set, public check shows only name, course, date and status; revoked is never valid', async () => {
  await fullBank();
  expect((await examView(ali, NOW)).final.ready).toBe(true);
  const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW)) as Run;
  const pass = (await examAct(
    ali,
    { op: 'finish', run: run.run, answers: answersOf(run, 30) },
    NOW + 60000,
  )) as Done;
  expect(pass).toMatchObject({ score: 30, total: 45, passed: true });
  const id = pass.cert!;
  expect(id).toMatch(/^TA-[A-Z0-9]+-[A-Z0-9]{4}$/);
  const base = { id, name: 'Ali Valiyev', at: NOW + 60000, course: 'Tadbirkorlik asoslari' };
  // mehmon va boshqa foydalanuvchi: ball, guruh va o'qituvchi yo'q
  expect(await examCert(id)).toEqual(base);
  expect(await examCert(id, vali)).toEqual(base);
  expect((await examCert(id, ali)).own).toMatchObject({ group: 'AP-223', score: 30, pct: 66 });
  await expect(examCert('TA-NOPE-0000')).rejects.toThrow('topilmadi');

  // bekor qilish: faqat administrator, sababi bilan; yozuv o'chmaydi, holati o'zgaradi
  const off = { op: 'cert-off', id, why: 'Sinov uchun bekor qilindi' };
  await expect(examAdminAct(ali, off)).rejects.toThrow('Administrator');
  await expect(examAdminAct(admin, { ...off, why: 'x' })).rejects.toThrow();
  await expect(examAdminAct(admin, { ...off, id: 'TA-NOPE-0000' })).rejects.toThrow('topilmadi');
  await examAdminAct(admin, off, NOW + 90000);
  await expect(examAdminAct(admin, off)).rejects.toThrow('allaqachon');
  expect(await examCert(id, vali)).toEqual({ ...base, off: NOW + 90000 });
  expect((await examCert(id, ali)).own?.why).toBe(off.why);
  expect((await examView(ali, NOW)).runs[0]).toMatchObject({ cert: id, off: NOW + 90000 });
  expect(await myCerts(ali)).toMatchObject([{ id, off: NOW + 90000 }]);
  expect((await examAdmin(admin)).certList).toMatchObject([
    { id, name: 'Ali Valiyev', off: NOW + 90000 },
  ]);
  await examAdminAct(admin, { op: 'cert-on', id });
  expect(await examCert(id)).toEqual(base);
  await expect(examAdminAct(admin, { op: 'cert-on', id })).rejects.toThrow('amalda');

  // sinov paytida savol o'chirilsa — to'plam to'liq emas, sertifikat avtomatik berilmaydi
  const second = (await examAct(ali, { op: 'start', mode: 'final' }, NOW + 100000)) as Run;
  await examAdminAct(admin, {
    op: 'remove',
    topic: 'm1',
    id: second.items.find((x) => x.id.startsWith('m1-'))!.id,
  });
  const short = (await examAct(
    ali,
    { op: 'finish', run: second.run, answers: answersOf(second, 45) },
    NOW + 110000,
  )) as Done;
  expect(short).toMatchObject({ total: 44, passed: true, partial: true });
  expect(short.cert).toBeUndefined();
});

it('old runs are trimmed, but the run that earned a certificate is kept so the owner can still find it', async () => {
  await fullBank();
  const take = async (right: number, at: number) => {
    const run = (await examAct(ali, { op: 'start', mode: 'final' }, at)) as Run;
    return (await examAct(
      ali,
      { op: 'finish', run: run.run, answers: answersOf(run, right) },
      at + 1000,
    )) as Done;
  };
  const { cert } = await take(45, NOW);
  for (let i = 1; i <= 22; i++) await take(0, NOW + i * 10000);
  expect((await myCerts(ali)).map((c) => c.id)).toEqual([cert]);
});

it('a fake receipt: the administrator rejects and blocks — nothing opens and paid services are refused', async () => {
  await examAdminAct(admin, { op: 'import', topic: 'm1', text: block(1, 3), replace: false });
  const id = await pay(ali, 'premium', 10000);
  const r = (await adminServices(
    admin,
    { op: 'ban', uk: keyOf(ali.id), id, account: true },
    NOW + 9000,
  )) as { admin: { bans: { uid: string; account?: boolean; title?: string }[] } };
  expect(r.admin.bans).toMatchObject([{ uid: ali.id, account: true, title: 'Premium obuna' }]);
  expect((await premiumState(ali, NOW)).active).toBe(false);
  // yakuniy testga tayyorgarlik — bepul ta'lim, pullik xizmat blokiga bog'liq emas
  expect((await examView(ali, NOW)).access).toBe(true);
  expect((await servicesView(ali, NOW)).orders!.find((o) => o.id === id)).toMatchObject({
    status: 'cancel',
    reason: 'To‘lov topilmadi',
  });
  expect((await servicesView(ali, NOW)).banned).toBe(true);
  await expect(manageServices(ali, { op: 'buy', product: 'premium' })).rejects.toThrow('yopilgan');
  // blokdan chiqarish — yana sotib ola oladi
  await adminServices(admin, { op: 'unban', uk: keyOf(ali.id) });
  expect((await servicesView(ali, NOW)).banned).toBeUndefined();
  const p = await pay(ali, 'premium', 5000);
  await adminServices(admin, { op: 'confirm', uk: keyOf(ali.id), id: p, days: 30 });
  expect((await premiumState(ali, NOW)).active).toBe(true);
  // qabul qilingan to'lovni bloklab bo'lmaydi
  await expect(
    adminServices(admin, { op: 'ban', uk: keyOf(ali.id), id: p, account: false }),
  ).rejects.toThrow('tasdiqlangan');
});

/* ---------- 08: yakuniy sinov server nazoratida ---------- */
/** 15 mavzu × n savol (to'g'ri javob — B) — yakuniy sinovda 45 ta savol. */
async function fullBank(n = 3) {
  for (let t = 1; t <= 15; t++)
    await examAdminAct(admin, { op: 'import', topic: 'm' + t, text: block(t, n), replace: true });
}
type Run = { run: string; end: number; items: { id: string }[]; resumed?: boolean };
type Done = {
  score: number;
  total: number;
  pct: number;
  passed: boolean;
  cert?: string;
  again?: boolean;
  late?: boolean;
  review: { id: string; choice: number | null; ok: boolean; correct?: number }[];
};
const answersOf = (run: Run, right: number) =>
  Object.fromEntries(run.items.map((x, i) => [x.id, i < right ? 1 : 0]));

it('the pass mark is exact: 26 of 45 fails, 27 of 45 (60 %) and 28 of 45 pass', async () => {
  expect([passes(26, 45), passes(27, 45), passes(28, 45), passes(0, 0)]).toEqual([
    false,
    true,
    true,
    false,
  ]);
  await fullBank();
  const results: [number, boolean, number][] = [];
  for (const right of [26, 27, 28]) {
    const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW + right)) as Run;
    expect(run.items).toHaveLength(45);
    const r = (await examAct(
      ali,
      { op: 'finish', run: run.run, answers: answersOf(run, right) },
      NOW + right + 1,
    )) as Done;
    results.push([r.score, r.passed, r.pct]);
  }
  // foiz pastga yaxlitlanadi: 26/45 = 57,7 % → 57 (o'tmadi), 27/45 = 60 % → o'tdi
  expect(results).toEqual([
    [26, false, 57],
    [27, true, 60],
    [28, true, 62],
  ]);
});

it('one open final at a time: reload or a second start returns the same run, the timer does not restart, answers saved on the server come back', async () => {
  await fullBank();
  const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW)) as Run;
  expect(run.end).toBe(NOW + FINAL.minutes * 60000);
  expect(run.resumed).toBeUndefined();
  // javoblar serverda saqlanadi (faqat shu sinov savollari)
  const some = { [run.items[0].id]: 1, [run.items[1].id]: 0, 'm1-boshqa': 2 };
  expect(await examAct(ali, { op: 'save', run: run.run, answers: some }, NOW + 60000)).toEqual({
    saved: true,
    at: NOW + 60000,
  });
  // 20 daqiqadan keyin boshqa qurilmadan «Yakuniy sinov» — o'sha sinov, o'sha savollar tartibi va vaqt
  const again = (await examAct(ali, { op: 'start', mode: 'final' }, NOW + 20 * 60000)) as Run & {
    ans: Record<string, number>;
  };
  expect(again).toMatchObject({ run: run.run, end: run.end, resumed: true });
  expect(again.items.map((x) => x.id)).toEqual(run.items.map((x) => x.id));
  expect(again.ans).toEqual({ [run.items[0].id]: 1, [run.items[1].id]: 0 });
  const v = await examView(ali, NOW + 20 * 60000);
  expect(v.open).toMatchObject({ id: run.run, end: run.end, ans: again.ans });
  expect(v.open!.items.map((x) => x.id)).toEqual(run.items.map((x) => x.id));
  // boshqa talaba bu sinovga yoza olmaydi (o'z yo'li bo'yicha — topilmaydi)
  await expect(
    examAct(vali, { op: 'save', run: run.run, answers: some }, NOW + 60000),
  ).rejects.toThrow('topilmadi');
  await expect(
    examAct(vali, { op: 'finish', run: run.run, answers: {} }, NOW + 60000),
  ).rejects.toThrow('topilmadi');
  // vaqt (va 2 daqiqalik zaxira) tugagach saqlab bo'lmaydi; kech yuborilsa — serverda vaqtida saqlanganlar hisoblanadi
  const late = NOW + (FINAL.minutes + 5) * 60000;
  await expect(
    examAct(ali, { op: 'save', run: run.run, answers: answersOf(run, 45) }, late),
  ).rejects.toThrow('yopilgan');
  const r = (await examAct(
    ali,
    { op: 'finish', run: run.run, answers: answersOf(run, 45) },
    late,
  )) as Done;
  expect(r).toMatchObject({ score: 1, total: 45, passed: false, late: true });
  // vaqti tugagan sinov ochiq hisoblanmaydi — yangisini boshlasa bo'ladi
  const next = (await examAct(ali, { op: 'start', mode: 'final' }, late)) as Run;
  expect(next.run).not.toBe(run.run);
  expect(next.end).toBe(late + FINAL.minutes * 60000);
});

it('if the administrator clears the questions of an open final, it is not resumed empty — a new final starts', async () => {
  await fullBank();
  const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW)) as Run;
  // hamma mavzu tozalanib, boshqa savollar yuklandi
  for (let t = 1; t <= 15; t++)
    await examAdminAct(admin, {
      op: 'import',
      topic: 'm' + t,
      text: block(t, 2, 10),
      replace: true,
    });
  expect((await examView(ali, NOW + 60000)).open).toBeNull();
  const fresh = (await examAct(ali, { op: 'start', mode: 'final' }, NOW + 60000)) as Run;
  expect(fresh.run).not.toBe(run.run);
  expect(fresh.items).toHaveLength(30);
});

it('submitting twice (or from two tabs at once) counts once: one certificate, statistics added once', async () => {
  await fullBank();
  const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW)) as Run;
  const answers = answersOf(run, 40);
  const [x, y] = (await Promise.all([
    examAct(ali, { op: 'finish', run: run.run, answers }, NOW + 1000),
    examAct(ali, { op: 'finish', run: run.run, answers }, NOW + 1000),
  ])) as Done[];
  expect([x.again, y.again].filter(Boolean)).toHaveLength(1);
  expect(x).toMatchObject({ score: 40, total: 45, passed: true, cert: y.cert });
  expect(y.review).toEqual(x.review);
  // uchinchi marta (javob yo'lda yo'qolgan) — o'sha natija, boshqa javoblar hisobga olinmaydi
  const z = (await examAct(
    ali,
    { op: 'finish', run: run.run, answers: answersOf(run, 0) },
    NOW + 5000,
  )) as Done;
  expect(z).toMatchObject({ score: 40, passed: true, cert: x.cert, again: true });
  const certs = (await siteGet<Record<string, unknown>>('examCerts')) || {};
  expect(Object.keys(certs)).toEqual([x.cert]);
  const stats = (await siteGet<Record<string, { r?: number; w?: number }>>(
    'examStats/' + keyOf(ali.id),
  ))!;
  expect(Object.values(stats).reduce((n, s) => n + (s.r || 0) + (s.w || 0), 0)).toBe(45);
  expect((await examView(ali, NOW)).runs).toHaveLength(1);
});

it('answers do not leak: while a final is open, practice cannot check its questions; exam-only questions never reach practice', async () => {
  await fullBank(4);
  // administrator 1-mavzuning 2 ta savolini «faqat imtihon uchun» belgilaydi, 2-mavzuni butunlay shunday yuklaydi
  let adm = await examAdmin(admin);
  const [e1, e2] = adm.topics[0].items.map((q) => q.id);
  await expect(examAdminAct(ali, { op: 'flag', topic: 'm1', id: e1, exam: true })).rejects.toThrow(
    'Administrator',
  );
  await examAdminAct(admin, { op: 'flag', topic: 'm1', id: e1, exam: true });
  await examAdminAct(admin, { op: 'flag', topic: 'm1', id: e2, exam: true });
  await expect(
    examAdminAct(admin, { op: 'flag', topic: 'm2', id: e1, exam: true }),
  ).rejects.toThrow('topilmadi');
  await examAdminAct(admin, {
    op: 'import',
    topic: 'm2',
    text: block(2, 4),
    replace: true,
    exam: true,
  });
  adm = await examAdmin(admin);
  expect(adm.topics.slice(0, 2).map((t) => [t.count, t.examOnly])).toEqual([
    [4, 2],
    [4, 4],
  ]);
  expect(adm.topics[0].items.filter((q) => q.x).map((q) => q.id)).toEqual([e1, e2]);
  // qayta yuklashda belgi saqlanadi
  await examAdminAct(admin, { op: 'import', topic: 'm1', text: block(1, 4), replace: false });
  expect((await examAdmin(admin)).topics[0].examOnly).toBe(2);
  const examOnly = new Set(
    (await examAdmin(admin)).topics.flatMap((t) => t.items.filter((q) => q.x).map((q) => q.id)),
  );
  expect(examOnly.size).toBe(6);

  // talaba: mashqda faqat belgisiz savollar; sonlar ham shunga mos
  const v = await examView(ali, NOW);
  expect(v.topics.slice(0, 3).map((t) => t.count)).toEqual([2, 0, 4]);
  expect(v.total).toBe(60 - 6);
  expect(v.final.count).toBe(45);
  for (const mode of ['mix', 'topic'] as const)
    for (let i = 0; i < 5; i++) {
      const p = (await examAct(
        ali,
        { op: 'start', mode, ...(mode === 'topic' ? { topic: 'm1' } : {}) },
        NOW,
      )) as { items: { id: string }[] };
      expect(p.items.some((x) => examOnly.has(x.id))).toBe(false);
    }
  await expect(examAct(ali, { op: 'start', mode: 'topic', topic: 'm2' }, NOW)).rejects.toThrow(
    'yuklanmagan',
  );
  await expect(examAct(ali, { op: 'answer', id: e1, choice: 1 }, NOW)).rejects.toThrow('topilmadi');

  // yakuniy sinov ochiq: undagi savolni mashq orqali tekshirib bo'lmaydi, mashq boshlanmaydi
  const run = (await examAct(ali, { op: 'start', mode: 'final' }, NOW)) as Run;
  expect(run.items.filter((x) => x.id.startsWith('m2-'))).toHaveLength(FINAL.perTopic);
  const plain = run.items.find((x) => !examOnly.has(x.id))!;
  await expect(examAct(ali, { op: 'answer', id: plain.id, choice: 1 }, NOW + 1000)).rejects.toThrow(
    'yakuniy sinovda',
  );
  await expect(examAct(ali, { op: 'start', mode: 'mix' }, NOW + 1000)).rejects.toThrow(
    'yakuniy sinovni tugating',
  );
  // brauzerga berilgan savollarda to'g'ri javob yo'q
  expect(JSON.stringify(run.items)).not.toMatch(/"c":/);
  const done = (await examAct(
    ali,
    { op: 'finish', run: run.run, answers: answersOf(run, 0) },
    NOW + 2000,
  )) as Done;
  // tahlil: faqat imtihon savollarida to'g'ri javob ko'rsatilmaydi va ular «Xatolarim»ga tushmaydi
  for (const r of done.review)
    if (examOnly.has(r.id)) expect(r.correct).toBeUndefined();
    else expect(r.correct).toBe(1);
  const after = await examView(ali, NOW + 3000);
  expect(after.mistakes).toBe(45 - done.review.filter((r) => examOnly.has(r.id)).length);
  const mistakes = (await examAct(ali, { op: 'start', mode: 'mistakes' }, NOW + 3000)) as {
    items: { id: string }[];
  };
  expect(mistakes.items.some((x) => examOnly.has(x.id))).toBe(false);
  // sinov tugagach — mashq yana ishlaydi
  expect(await examAct(ali, { op: 'answer', id: plain.id, choice: 1 }, NOW + 4000)).toEqual({
    ok: true,
    correct: 1,
  });
  // belgini olib tashlash — savol mashqqa qaytadi
  await examAdminAct(admin, { op: 'flag', topic: 'm1', id: e1, exam: false });
  expect((await examView(ali, NOW)).topics[0].count).toBe(3);
});
