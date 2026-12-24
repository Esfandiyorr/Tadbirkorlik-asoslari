import sharp from 'sharp';
import { beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteGet } from '../lib/server/site-content';
import { staffAct } from '../lib/server/admin/duties';
import { tasksView } from '../lib/server/admin/tasks';
import {
  adminServices,
  forgetServiceUser,
  keyOf,
  manageServices,
  saveServiceChunk,
  serviceChunk,
  serviceTick,
  servicesAdmin,
  servicesView,
  workServices,
  workView,
} from '../lib/server/services';
import {
  makerAct,
  makerPage,
  makersAct,
  myMaker,
  samplePicture,
  saveSample,
} from '../lib/server/service-makers';
import type { ServicesView } from '../lib/services';

/* 🤝 14: tarif bo'yicha buyurtma, kelishuv nusxasi, qo'shimcha xarajat va yangi muddat roziligi, muddat xabari,
   ijrochi sahifasi, namunaga ruxsat, bir martalik baho. Hamma hisob sintetik. */
const NOW = Date.UTC(2026, 11, 21, 7, 0); // dushanba 12:00, Toshkent
const DAY = 86400_000;
const who = (id: string, role = 'student', extra: Partial<Actor> = {}) =>
  ({ id, uid: id, role, name: id + ' ismi', learnerType: 'university', ...extra }) as Actor;
const chief = who('boss', 'admin', { owner: true });
const doer = who('doer-1');
const other = who('doer-2');
const ali = who('legacy_ali');
const vali = who('legacy_vali');
const uk = keyOf(ali.id);
const pick = { qty: 20, extras: ['notes'], rush: false };
const tariff = {
  unit: 'slayd' as const,
  base: 5000,
  min: 10,
  max: 60,
  extras: [
    { id: 'notes', name: ['Izohlar', '', ''], price: 1000, unit: true, days: 1 },
    { id: 'video', name: ['Video', '', ''] },
  ],
  rush: { pct: 50, cut: 2 },
  days: 3,
  per: 10,
  fixes: 1,
};
beforeEach(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  resetSiteMemory();
  const repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  await repo.transaction(async (tx) => {
    for (const u of [chief, doer, other, ali, vali]) {
      const { owner, ...row } = u;
      void owner;
      tx.set('users', u.id, row);
    }
  });
  await adminServices(chief, { op: 'show', shown: true });
  await adminServices(chief, { op: 'launch', open: true });
  for (const p of [doer, other])
    await staffAct(chief, { op: 'duties', uid: p.id, duties: ['executor'], v: 0 });
});
const card = async () =>
  (await servicesAdmin(chief, NOW)).catalog.find((k) => k.id === 'taqdimot')!;
async function setTariff(t: object | null, approve = true) {
  const c = await card();
  return adminServices(
    chief,
    {
      op: 'service',
      id: c.id,
      v: c.v || 0,
      name: c.name[0],
      text: c.text[0],
      result: c.result?.[0] || 'Tayyor fayl',
      price: c.price,
      days: c.days || '',
      exec: '',
      dirs: c.dirs || [],
      tariff: t && { ...t, approve },
    },
    NOW,
  );
}
const place = (extra: object = {}, now = NOW, a = ali) =>
  manageServices(
    a,
    {
      op: 'order',
      kind: 'taqdimot',
      title: 'Kofe do‘koni taqdimoti',
      text: 'Yigirma slaydli taqdimot kerak.',
      ...extra,
    },
    now,
  ) as Promise<{ id: string; view: ServicesView }>;
const mine = async (id: string, a = ali) =>
  (await servicesView(a, NOW)).orders!.find((o) => o.id === id)!;
const act = (id: string, input: object, a = ali, now = NOW) =>
  manageServices(a, { id, ...input }, now);
const desk = (id: string, input: object, now = NOW) =>
  adminServices(chief, { uk, id, ...input }, now);
const ready = async (id: string) => {
  let o = (await servicesAdmin(chief, NOW)).orders.find((x) => x.id === id)!;
  for (const to of ['accepted', 'work'] as const)
    if (o.stage !== to) {
      await desk(id, { op: 'stage', to, was: o.stage });
      o = (await servicesAdmin(chief, NOW)).orders.find((x) => x.id === id)!;
    }
  await desk(id, { op: 'link', link: 'https://example.com/ish' });
  await desk(id, { op: 'status', status: 'review' });
};

it('tasdiqlanmagan tarif foydalanuvchiga ko‘rinmaydi va hisoblanmaydi', async () => {
  await setTariff(tariff, false);
  expect((await servicesView(ali, NOW)).catalog.find((k) => k.id === 'taqdimot')!.tariff).toBe(
    undefined,
  );
  expect((await card()).tariff).toBeTruthy();
  await expect(manageServices(ali, { op: 'quote', kind: 'taqdimot', pick }, NOW)).rejects.toThrow(
    'kelishiladi',
  );
});

it('server hisobi: 20×5 000 + 20×1 000 = 120 000; 3+1+1 = 5 ish kuni → 28-dekabr; nusxa buyurtmada', async () => {
  await setTariff(tariff);
  const q = (await manageServices(ali, { op: 'quote', kind: 'taqdimot', pick }, NOW)) as {
    quote: { total: number; days: number };
    ready: string;
  };
  expect(q.quote).toMatchObject({ total: 120000, days: 5 });
  expect(q.ready).toBe('2026-12-28');
  // brauzer ko'rsatgan jami boshqa bo'lsa — buyurtma ochilmaydi
  await expect(place({ pick, total: 1000, ready: q.ready })).rejects.toMatchObject({
    status: 409,
    code: 'STALE',
  });
  const { id } = await place({ pick, total: 120000, ready: q.ready });
  const before = await mine(id);
  expect(before).toMatchObject({ total: 120000, agreedAt: NOW, ready: '2026-12-28', fixes: 1 });
  expect(before.deal).toMatchObject({ total: 120000, ready: '2026-12-28', fixes: 1 });
  // tarif keyin o'zgarsa — eski buyurtma o'zgarmaydi
  await setTariff({ ...tariff, base: 9000 });
  expect(await mine(id)).toMatchObject({ total: 120000, deal: before.deal, terms: before.terms });
});

it('ikki marta bosish — bitta buyurtma; narxi noma’lum qo‘shimcha — taklif so‘rovi (nol emas)', async () => {
  await setTariff(tariff);
  const body = { pick, total: 120000, rid: 'abcdef1234' };
  const [a, b] = await Promise.all([place(body), place(body)]);
  const c = await place(body);
  expect(new Set([a.id, b.id, c.id]).size).toBe(1);
  expect((await servicesView(ali, NOW)).orders).toHaveLength(1);
  const { id } = await place({ pick: { ...pick, extras: ['video'] }, rid: 'abcdef5678' });
  const o = await mine(id);
  expect(o.total).toBeUndefined();
  expect(o.agreedAt).toBeUndefined();
  expect(o.deal).toBeUndefined();
});

it('taklif: rozilikkacha kuchga kirmaydi; kelishilgandan keyingi yangi taklif eskisini buzmaydi', async () => {
  const { id } = await place();
  await desk(id, {
    op: 'total',
    total: 300000,
    was: null,
    ready: '2026-12-30',
    fixes: 2,
    result: '20 slayd, PPTX',
  });
  let o = await mine(id);
  expect(o.offer).toMatchObject({ total: 300000, ready: '2026-12-30', fixes: 2 });
  expect(o.agreedAt).toBeUndefined();
  expect(o.ready).toBeUndefined();
  await expect(act(id, { op: 'agree', total: 250000 })).rejects.toMatchObject({ code: 'STALE' });
  await act(id, { op: 'agree', total: 300000, at: o.offer!.at });
  await act(id, { op: 'agree', total: 300000 }); // qayta bosish — o'zgarmaydi
  o = await mine(id);
  expect(o).toMatchObject({ total: 300000, ready: '2026-12-30', fixes: 2 });
  expect(o.deal!.result![0]).toBe('20 slayd, PPTX');
  await desk(id, { op: 'total', total: 350000, was: 300000 });
  o = await mine(id);
  expect(o.total).toBe(300000);
  expect(o.offer!.total).toBe(350000);
  await act(id, { op: 'agree', total: 350000 });
  expect((await mine(id)).deal!.total).toBe(350000);
});

it('qo‘shimcha xarajat faqat alohida rozilik bilan jamiga qo‘shiladi', async () => {
  await setTariff(tariff);
  const { id } = await place({ pick, total: 120000 });
  await desk(id, { op: 'extra', sum: 30000, why: 'Yana besh slayd', ready: '2026-12-31' });
  let o = await mine(id);
  expect(o.total).toBe(120000);
  await expect(act(id, { op: 'extra', eid: 'boshqa', ok: true })).rejects.toThrow('o‘zgargan');
  await act(id, { op: 'extra', eid: o.extra!.id, ok: false });
  expect(await mine(id)).toMatchObject({ total: 120000, ready: '2026-12-28' });
  await desk(id, { op: 'extra', sum: 30000, why: 'Yana besh slayd', ready: '2026-12-31' });
  o = await mine(id);
  await act(id, { op: 'extra', eid: o.extra!.id, ok: true });
  o = await mine(id);
  expect(o).toMatchObject({ total: 150000, ready: '2026-12-31' });
  expect(o.deal!.extras).toEqual([{ sum: 30000, why: 'Yana besh slayd', at: NOW }]);
  await expect(act(id, { op: 'extra', eid: 'x', ok: true })).rejects.toThrow();
  expect((await mine(id)).total).toBe(150000);
});

it('yangi muddat: ikkinchi tomon rozi bo‘lgandagina; begona ijrochi so‘ray olmaydi', async () => {
  await setTariff(tariff);
  const { id } = await place({ pick, total: 120000 });
  await desk(id, { op: 'assign', to: doer.id, was: '' });
  await expect(
    workServices(other, { op: 'move', uk, id, to: '2026-12-30', why: 'Ulgurmayman' }, NOW),
  ).rejects.toMatchObject({ status: 404 });
  await workServices(doer, { op: 'move', uk, id, to: '2026-12-30', why: 'Ulgurmayman' }, NOW);
  expect((await mine(id)).ready).toBe('2026-12-28');
  await act(id, { op: 'moveAnswer', to: '2026-12-30', ok: true });
  expect(await mine(id)).toMatchObject({ ready: '2026-12-30' });
  expect((await mine(id)).deal!.ready).toBe('2026-12-30');
  // buyurtmachi so'rasa — jamoa javob beradi
  await act(id, { op: 'move', to: '2027-01-04', why: 'Himoya ko‘chdi' });
  const t = (await tasksView(chief, NOW)).tasks.find((x) => x.key.includes(id))!;
  expect(t.status).toBe('Yangi muddat so‘raldi');
  expect(t.href).toBe(`#ishlar/buyurtma/${uk}/${id}`);
  await desk(id, { op: 'moveAnswer', to: '2027-01-04', ok: false });
  expect((await mine(id)).ready).toBe('2026-12-30');
});

it('muddat xabari: yaqin — ijrochiga, o‘tgan — buyurtmachi va mas’ulga; takrorlanmaydi; tunda yuborilmaydi', async () => {
  await setTariff(tariff);
  const { id } = await place({ pick, total: 120000 });
  await desk(id, { op: 'assign', to: doer.id, was: '' });
  expect(await serviceTick(NOW, true)).toEqual({ near: 0, late: 0 });
  const near = NOW + 6 * DAY; // 27-dekabr: muddat — ertaga
  expect(await serviceTick(near + 14 * 3600_000, true)).toEqual({ near: 0, late: 0 }); // tun
  expect(await serviceTick(near, true)).toEqual({ near: 1, late: 0 });
  expect(await serviceTick(near + 3600_000, true)).toEqual({ near: 0, late: 0 });
  const late = NOW + 8 * DAY;
  const [a, b] = await Promise.all([serviceTick(late, true), serviceTick(late, true)]);
  expect(a.late + b.late).toBe(1);
  // yangi muddat kelishilsa — shu muddat uchun yana bir marta
  await act(id, { op: 'move', to: '2026-12-31', why: 'Yangi kun' }, ali, late);
  await desk(id, { op: 'moveAnswer', to: '2026-12-31', ok: true }, late);
  expect(await serviceTick(late + 3600_000, true)).toEqual({ near: 0, late: 0 });
  expect(await serviceTick(late + DAY, true)).toEqual({ near: 1, late: 0 });
});

it('bepul tuzatish tugasa narx kelishiladi; rozilikdan keyin ish davom etadi', async () => {
  await setTariff(tariff);
  const { id } = await place({ pick, total: 120000 });
  await ready(id);
  await act(id, { op: 'revise', text: 'Uchinchi slaydni tuzating' });
  expect(await mine(id)).toMatchObject({ status: 'work', fixUsed: 1 });
  await desk(id, { op: 'status', status: 'review' });
  await act(id, { op: 'revise', text: 'Yana bir marta' });
  expect(await mine(id)).toMatchObject({ status: 'review', fixAsk: { text: 'Yana bir marta' } });
  await desk(id, { op: 'extra', sum: 20000, why: 'Ikkinchi tuzatish' });
  const o = await mine(id);
  await act(id, { op: 'extra', eid: o.extra!.id, ok: true });
  const after = await mine(id);
  expect(after).toMatchObject({ status: 'work', total: 140000, fixUsed: 2 });
  expect(after.fixAsk).toBeUndefined();
});

it('begona ijrochi buyurtmani ham, faylini ham ko‘rmaydi; ijrochiga narx yuborilmaydi', async () => {
  await setTariff(tariff);
  const { id } = await place({ pick, total: 120000 });
  await desk(id, { op: 'assign', to: doer.id, was: '' });
  const PDF = Buffer.from('%PDF-1.4\n% talab\n');
  const { fid } = (await manageServices(
    ali,
    { op: 'begin', id, name: 'talab.pdf', size: PDF.length },
    NOW,
  )) as { fid: string };
  await saveServiceChunk(ali, 'me', `${uk}/${id}`, fid, 0, PDF);
  await act(id, { op: 'finish', fid });
  // egasi va biriktirilgan ijrochi o'qiydi, begona ijrochi — yo'q
  for (const p of [ali, doer])
    expect((await serviceChunk(p, `${uk}/${id}`, fid, 0)).bytes.equals(PDF)).toBe(true);
  expect((await workView(other, NOW)).orders).toHaveLength(0);
  for (const p of [other, vali])
    await expect(serviceChunk(p, `${uk}/${id}`, fid, 0)).rejects.toMatchObject({ status: 404 });
  const o = (await workView(doer, NOW)).orders[0] as Record<string, unknown>;
  for (const k of ['deal', 'offer', 'extra', 'total', 'contact', 'email'])
    expect(o[k]).toBe(undefined);
  expect(o.ready).toBe('2026-12-28');
});

const PIC = () =>
  sharp({ create: { width: 400, height: 300, channels: 3, background: '#7c4dff' } })
    .jpeg()
    .toBuffer();
async function finished() {
  const { id } = await place();
  await desk(id, { op: 'total', total: 100000, was: null });
  await act(id, { op: 'agree', total: 100000 });
  await desk(id, { op: 'assign', to: doer.id, was: '' });
  await ready(id);
  await act(id, { op: 'accept', rating: 5 });
  return id;
}

it('baho: faqat yakunlangan buyurtma egasi va bir marta', async () => {
  const id = await finished();
  await expect(act(id, { op: 'rate', rating: 1 })).rejects.toMatchObject({ status: 409 });
  await expect(act(id, { op: 'accept', rating: 1 })).rejects.toMatchObject({ status: 409 });
  await expect(act(id, { op: 'rate', rating: 1 }, vali)).rejects.toMatchObject({ status: 404 });
  expect(await siteGet('serviceRatings/' + keyOf(doer.id))).toEqual({
    [id]: { n: 5, at: NOW, kind: 'taqdimot' },
  });
});

it('ijrochi sahifasi: so‘rov → tasdiq; tekshirilmagan tajriba va ruxsatsiz namuna ko‘rinmaydi', async () => {
  const id = await finished();
  const key = keyOf(doer.id);
  await makerAct(
    doer,
    { op: 'page', v: 0, name: 'Dizayner', kinds: ['taqdimot'], want: true },
    NOW,
  );
  let my = await makerAct(doer, { op: 'expAdd', text: 'Uch yillik dizayn tajribasi' }, NOW);
  await expect(makerPage(key)).rejects.toMatchObject({ status: 404 });
  // o'zini o'zi tasdiqlay olmaydi
  await expect(makersAct(doer, { op: 'open', id: key, v: my.v, ok: true })).rejects.toMatchObject({
    status: 403,
  });
  await makersAct(chief, { op: 'open', id: key, v: my.v, ok: true }, NOW);
  let page = await makerPage(key);
  expect(page).toMatchObject({ votes: 1, avg: 5, exp: [], samples: [] });
  await makersAct(chief, { op: 'exp', id: key, x: my.exp[0].id, ok: true }, NOW);
  // namuna: faqat o'zi bajargan yakunlangan buyurtma; egasi ruxsat berishi shart
  const ref = `${uk}/${id}`;
  expect((await myMaker(doer)).orders).toEqual([{ ref, title: 'Kofe do‘koni taqdimoti' }]);
  await expect(
    saveSample(other, { title: 'Begona ish', kind: 'taqdimot', order: ref }, await PIC()),
  ).rejects.toMatchObject({ status: 404 });
  my = (await saveSample(doer, { title: 'Muqova', kind: 'taqdimot', order: ref }, await PIC(), NOW))
    .my;
  const sid = my.samples[0].id;
  await expect(makersAct(chief, { op: 'sample', id: key, x: sid, ok: true }, NOW)).rejects.toThrow(
    'ruxsat bermagan',
  );
  await expect(samplePicture(vali, key, sid)).rejects.toMatchObject({ status: 404 });
  expect((await mine(id)).sample).toMatchObject({ id: sid, state: 'wait' });
  await expect(act(id, { op: 'sample', sid, ok: true }, vali)).rejects.toMatchObject({
    status: 404,
  });
  await act(id, { op: 'sample', sid, ok: true });
  expect((await makerPage(key)).samples).toEqual([]); // hali tozalangani tekshirilmagan
  await makersAct(chief, { op: 'sample', id: key, x: sid, ok: true }, NOW);
  page = await makerPage(key);
  expect(page).toMatchObject({ exp: ['Uch yillik dizayn tajribasi'], samples: [{ id: sid }] });
  expect((await samplePicture(vali, key, sid)).subarray(8, 12).toString()).toBe('WEBP');
  // egasi ruxsatini qaytarib oldi — darhol yopiladi
  await act(id, { op: 'sample', sid, ok: false });
  expect((await makerPage(key)).samples).toEqual([]);
  await expect(samplePicture(vali, key, sid)).rejects.toMatchObject({ status: 404 });
  // vakolati olinsa — sahifa yopiladi
  const p = (await siteGet<{ v: number }>('staffDuties/' + key))?.v ?? 1;
  await staffAct(chief, { op: 'duties', uid: doer.id, duties: [], v: p });
  await expect(makerPage(key)).rejects.toMatchObject({ status: 404 });
  // ish egasi hisobini o'chirsa — uning ishidan olingan namuna ham o'chadi
  expect(await forgetServiceUser(uk)).toMatchObject({
    [`serviceMakers/${key}/samples/${sid}`]: null,
    [`serviceSamples/${key}/${sid}`]: null,
  });
});
