import { beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory, siteGet, siteUpdate } from '../lib/server/site-content';
import { staffAct } from '../lib/server/admin/duties';
import { tasksAct, tasksView } from '../lib/server/admin/tasks';
import { staffActivity } from '../lib/server/staff-activity';
import {
  adminServices,
  forgetServiceUser,
  keyOf,
  manageServices,
  saveServiceChunk,
  serviceChunk,
  servicesAdmin,
  servicesView,
  workServices,
  workView,
} from '../lib/server/services';
import { DIR_IDS, STAGE_LABEL, priceText } from '../lib/services';

/* 💼 10-5: narx, muddat va natija oldindan; shartlar nusxasi; 8 bosqich; ijrochi chegarasi; ichki izoh; ikki admin. */
const NOW = Date.UTC(2026, 11, 22, 9, 0);
const who = (id: string, role = 'student', extra: Partial<Actor> = {}) =>
  ({
    id,
    uid: id,
    role,
    name: id + ' ismi',
    classId: 'AP-223',
    learnerType: 'university',
    ...extra,
  }) as Actor;
const chief = who('boss', 'admin', { owner: true });
const admin2 = who('admin-2', 'admin');
const teacher = who('teacher-1', 'teacher');
const doer = who('doer-1');
const other = who('doer-2');
const ali = who('legacy_ali');
const vali = who('legacy_vali');
const uk = keyOf(ali.id);
const PDF = Buffer.from('%PDF-1.4\n% natija\n');
const PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]);
beforeEach(async () => {
  process.env.STUDYQUEST_DEMO = 'true';
  resetSiteMemory();
  const repo = new MemoryRepository();
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(repo);
  await repo.transaction(async (tx) => {
    for (const u of [chief, admin2, teacher, doer, other, ali, vali]) {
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
const card = async (id: string) =>
  (await servicesAdmin(chief)).catalog.find((k) => k.id === id || k.name[0] === id)!;
async function save(id: string, change: Record<string, unknown> = {}, by = chief) {
  const k = await card(id);
  return adminServices(by, {
    op: 'service',
    id: k.id,
    v: k.v,
    name: k.name[0],
    text: k.text[0],
    result: k.result?.[0] || 'Kelishilgan natija',
    price: k.price,
    days: k.days || '',
    exec: k.exec?.id || '',
    dirs: k.dirs || [],
    ...change,
  });
}
async function order(a: Actor, kind = 'dizayn', extra: Record<string, unknown> = {}, now = NOW) {
  return (
    (await manageServices(
      a,
      { op: 'order', kind, title: 'Logotip', text: 'Do‘kon uchun logotip kerak', ...extra },
      now,
    )) as { id: string }
  ).id;
}
const mine = async (a: Actor, id: string) =>
  (await servicesView(a, NOW)).orders!.find((o) => o.id === id)!;
const adminOrder = async (id: string) =>
  (await servicesAdmin(chief, NOW)).orders.find((o) => o.id === id)!;
const stage = (id: string, to: string, was: string, extra = {}) =>
  adminServices(chief, { op: 'stage', uk, id, to, was, ...extra }, NOW);
async function put(a: Actor, scope: 'me' | 'admin' | 'exec', id: string, side?: 'pay') {
  const bytes = side ? PNG : PDF;
  const begin = { op: 'begin', id, name: side ? 'chek.png' : 'fayl.pdf', size: bytes.length };
  const r = (
    scope === 'me'
      ? await manageServices(a, { ...begin, ...(side ? { side } : {}) })
      : scope === 'admin'
        ? await adminServices(a, { ...begin, uk })
        : await workServices(a, { ...begin, uk })
  ) as { fid: string };
  await saveServiceChunk(a, scope, uk + '/' + id, r.fid, 0, bytes);
  const end = { op: 'finish', id, fid: r.fid };
  if (scope === 'me') await manageServices(a, end);
  else if (scope === 'admin') await adminServices(a, { ...end, uk });
  else await workServices(a, { ...end, uk });
  return r.fid;
}

it('price, time and result are visible before ordering; changing them never touches an existing order', async () => {
  await save('dizayn', {
    price: { mode: 'fixed', amount: 80000 },
    days: '2–3 kun',
    result: 'Logotip (PNG, SVG)',
  });
  const shown = (await servicesView(null)).catalog.find((k) => k.id === 'dizayn')!;
  expect(shown).toMatchObject({ price: { mode: 'fixed', amount: 80000 }, days: '2–3 kun' });
  expect(shown.result![0]).toBe('Logotip (PNG, SVG)');
  const id = await order(ali, 'dizayn', { price: { mode: 'fixed', amount: 80000 } });
  const terms = (await mine(ali, id)).terms!;
  expect(terms).toMatchObject({ price: { mode: 'fixed', amount: 80000 }, days: '2–3 kun' });
  // narx, muddat, nom va natija o'zgardi, xizmat arxivlandi — eski buyurtma eski shartda
  await save('dizayn', {
    name: 'Brend dizayni',
    price: { mode: 'fixed', amount: 150000 },
    days: '7 kun',
    result: 'Boshqa natija',
  });
  await adminServices(chief, {
    op: 'serviceState',
    id: 'dizayn',
    v: (await card('dizayn')).v,
    state: 'archived',
  });
  expect(await mine(ali, id)).toMatchObject({ total: 80000, terms });
  expect((await adminOrder(id)).terms).toEqual(terms);
  // eski narxni ko'rib turgan odamdan yangi narxda jimgina buyurtma olinmaydi
  await adminServices(chief, {
    op: 'serviceState',
    id: 'dizayn',
    v: (await card('dizayn')).v,
    state: 'on',
  });
  await expect(
    order(vali, 'dizayn', { price: { mode: 'fixed', amount: 80000 } }),
  ).rejects.toMatchObject({ status: 409, code: 'STALE' });
  // chek kelishilgan narxdan kam bo'lsa qabul qilinmaydi
  await put(chief, 'admin', id);
  await adminServices(chief, { op: 'status', uk, id, status: 'review' }, NOW);
  await put(ali, 'me', id, 'pay');
  await expect(
    manageServices(ali, { op: 'paid', id, amount: 50000, note: '' }, NOW),
  ).rejects.toThrow('80 000');
  await manageServices(ali, { op: 'paid', id, amount: 80000, note: '' }, NOW);
  expect((await adminOrder(id)).budget).toBe(80000);
});

it('a paused service stays visible but takes no orders; an archived one leaves the catalog', async () => {
  const id = await order(ali, 'tarjima');
  const set = async (state: string) =>
    adminServices(chief, {
      op: 'serviceState',
      id: 'tarjima',
      v: (await card('tarjima')).v,
      state,
    });
  await set('paused');
  expect((await servicesView(ali)).catalog.find((k) => k.id === 'tarjima')!.state).toBe('paused');
  await expect(order(vali, 'tarjima')).rejects.toThrow('vaqtincha to‘xtatilgan');
  await set('archived');
  expect((await servicesView(ali)).catalog.some((k) => k.id === 'tarjima')).toBe(false);
  await expect(order(vali, 'tarjima')).rejects.toThrow('yopiq');
  // ochiq buyurtma va uning nomi joyida
  expect((await mine(ali, id)).terms!.name[0]).toBe('Tarjima');
  // eski «off» yozuvi ham arxiv deb o'qiladi
  await siteUpdate({ 'serviceCatalog/video': { days: '3 kun', off: true } });
  expect((await card('video')).state).toBe('archived');
});

it('two administrators edit one service: the later save is refused, nothing is lost', async () => {
  const before = await card('sayt');
  await save('sayt', { days: '10 kun' });
  await expect(
    adminServices(admin2, {
      op: 'service',
      id: 'sayt',
      v: before.v,
      name: before.name[0],
      text: before.text[0],
      result: before.result![0],
      price: { mode: 'from', amount: 500000 },
      days: '',
      exec: '',
      dirs: [],
    }),
  ).rejects.toMatchObject({ status: 409, code: 'STALE' });
  expect(await card('sayt')).toMatchObject({ days: '10 kun', price: { mode: 'agree' } });
  // tahrirlanmagan nom tarjimasi bilan qoladi
  expect((await card('sayt')).name).toEqual(before.name);
});

it('the administrator adds a service once; academic services only offer the allowed kinds of help', async () => {
  const add = (change: Record<string, unknown> = {}) =>
    adminServices(chief, {
      op: 'service',
      rid: 'abcdef12',
      v: 0,
      name: 'Statistika bo‘yicha maslahat',
      text: 'Ma’lumotlarni tahlil qilishni tushuntiramiz',
      result: 'Yozma izohlar',
      price: { mode: 'hour', amount: 40000 },
      days: '1 kun',
      exec: '',
      dirs: ['consult', 'explain'],
      group: 'study',
      art: '📊',
      ...change,
    });
  await expect(add({ dirs: [] })).rejects.toThrow('yo‘nalish tanlang');
  await expect(add({ dirs: ['write'] })).rejects.toThrow();
  await add();
  await add(); // takroriy so'rov
  const all = (await servicesView(ali)).catalog.filter((k) => k.name[0].startsWith('Statistika'));
  expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ help: true, dirs: ['consult', 'explain'] });
  expect(priceText(all[0].price)).toBe('soati 40 000 so‘m');
  // versiya va ijrochi talabaga berilmaydi
  expect('v' in all[0]).toBe(false);
  const id = await order(ali, all[0].id, { dir: 'explain' });
  expect((await mine(ali, id)).terms).toMatchObject({ dir: 'explain' });
  // hamma ilmiy xizmat — yordam: yozib berish yo'nalishi yo'q
  for (const k of (await servicesView(null)).catalog.filter((x) => x.help)) {
    expect(k.dirs!.length).toBeGreaterThan(0);
    expect(k.dirs!.every((d) => DIR_IDS.includes(d))).toBe(true);
  }
  await expect(add({ rid: 'zzzzzz99', price: { mode: 'fixed' } })).rejects.toThrow('Narx');
});

it('stages go step by step: a proposed price must be confirmed by the client before work starts', async () => {
  const id = await order(ali);
  expect((await mine(ali, id)).stage).toBe('new');
  await stage(id, 'seen', 'new');
  // ikkinchi administrator eski holatni ko'rib turgan edi
  await expect(
    adminServices(admin2, { op: 'stage', uk, id, to: 'accepted', was: 'new' }, NOW),
  ).rejects.toMatchObject({ status: 409, code: 'STALE' });
  await stage(id, 'accepted', 'seen', { total: 120000 });
  expect(await mine(ali, id)).toMatchObject({ stage: 'accepted', total: 120000 });
  await expect(stage(id, 'work', 'accepted')).rejects.toThrow('tasdiqlamagan');
  await expect(manageServices(vali, { op: 'agree', id, total: 120000 })).rejects.toThrow();
  await expect(manageServices(ali, { op: 'agree', id, total: 90000 })).rejects.toMatchObject({
    code: 'STALE',
  });
  await manageServices(ali, { op: 'agree', id, total: 120000 }, NOW);
  await stage(id, 'work', 'accepted');
  await stage(id, 'check', 'work');
  await put(chief, 'admin', id);
  await adminServices(chief, { op: 'status', uk, id, status: 'review', was: 'check' }, NOW);
  expect((await mine(ali, id)).stage).toBe('review');
  // natijadan keyin narx o'zgarmaydi
  await expect(
    adminServices(chief, { op: 'total', uk, id, total: 200000, was: 120000 }, NOW),
  ).rejects.toThrow();
  await manageServices(ali, { op: 'accept', id, rating: 5 }, NOW);
  expect((await mine(ali, id)).stage).toBe('done');
  expect(Object.values(STAGE_LABEL).map((x) => x[0])).toEqual([
    'Yangi',
    'Ko‘rib chiqilmoqda',
    'Qabul qilindi',
    'Bajarilmoqda',
    'Tekshirishga yuborildi',
    'Tayyor',
    'Yakunlandi',
    'Bekor qilindi',
  ]);
  const log = await staffActivity(chief);
  expect(JSON.stringify(log)).not.toContain('Logotip');
});

it('an executor sees only assigned orders, without payment, receipt or contact, and cannot hand over or cancel', async () => {
  const id = await order(ali, 'dizayn', { contact: '@ali_tel' });
  const alien = await order(vali, 'dizayn', {}, NOW + 1);
  const need = await put(ali, 'me', id);
  await expect(workView(ali)).rejects.toMatchObject({ status: 403 });
  expect((await workView(doer, NOW)).orders).toEqual([]);
  await expect(
    adminServices(chief, { op: 'assign', uk, id, to: teacher.id, was: '' }),
  ).rejects.toThrow('vakolat');
  await adminServices(chief, { op: 'assign', uk, id, to: doer.id, was: '' }, NOW);
  await expect(
    adminServices(admin2, { op: 'assign', uk, id, to: other.id, was: '' }, NOW),
  ).rejects.toMatchObject({ code: 'STALE' });
  await adminServices(chief, { op: 'note', uk, id, text: 'Mijoz shoshilinch dedi' }, NOW);
  const seen = (await workView(doer, NOW)).orders;
  expect(seen).toHaveLength(1);
  expect(seen[0].notes[0].text).toBe('Mijoz shoshilinch dedi');
  expect(JSON.stringify(seen)).not.toContain('@ali_tel');
  for (const hidden of ['contact', 'email', 'budget', 'paidAt', 'payOk', 'total'])
    expect(hidden in seen[0]).toBe(false);
  expect((await workView(other, NOW)).orders).toEqual([]);
  // ichki izoh va ijrochi ismi buyurtmachiga qaytmaydi
  const own = JSON.stringify(await servicesView(ali, NOW));
  expect(own).not.toContain('shoshilinch');
  expect(own).not.toContain(doer.name);
  // boshqa buyurtmaga aralasha olmaydi
  const ukV = keyOf(vali.id);
  for (const input of [
    { op: 'start', uk: ukV, id: alien },
    { op: 'msg', uk: ukV, id: alien, text: 'salom' },
    { op: 'note', uk: ukV, id: alien, text: 'salom' },
  ])
    await expect(workServices(doer, input, NOW)).rejects.toMatchObject({ status: 404 });
  await expect(workServices(other, { op: 'start', uk, id }, NOW)).rejects.toMatchObject({
    status: 404,
  });
  // administrator qabul qilmaguncha boshlay olmaydi
  await expect(workServices(doer, { op: 'start', uk, id }, NOW)).rejects.toThrow(
    'qabul qilinmagan',
  );
  await stage(id, 'accepted', 'new');
  await workServices(doer, { op: 'start', uk, id }, NOW);
  await expect(workServices(doer, { op: 'submit', uk, id }, NOW)).rejects.toThrow('tayyor ish');
  expect((await serviceChunk(doer, uk + '/' + id, need, 0)).bytes.equals(PDF)).toBe(true);
  await expect(serviceChunk(other, uk + '/' + id, need, 0)).rejects.toThrow('topilmadi');
  const out = await put(doer, 'exec', id);
  await workServices(doer, { op: 'submit', uk, id }, NOW);
  expect((await mine(ali, id)).stage).toBe('check');
  // topshirish, bekor qilish, to'lov — ijrochida yo'q
  for (const op of ['status', 'cancel', 'confirm', 'total'])
    await expect(workServices(doer, { op, uk, id } as never, NOW)).rejects.toThrow();
  await expect(adminServices(doer, { op: 'cancel', uk, id, reason: 'xato' })).rejects.toThrow(
    'Administrator',
  );
  await adminServices(chief, { op: 'status', uk, id, status: 'review', was: 'check' }, NOW);
  // 🧾 chek ijrochiga berilmaydi
  const receipt = await put(ali, 'me', id, 'pay');
  await expect(serviceChunk(doer, uk + '/' + id, receipt, 0)).rejects.toThrow('topilmadi');
  expect((await workView(doer, NOW)).orders[0].files.some((f) => f.side === 'pay')).toBe(false);
  // vakolat olinsa — ko'rish ham, fayl ham yopiladi
  await staffAct(chief, { op: 'duties', uid: doer.id, duties: [], v: 1 });
  await expect(workView(doer, NOW)).rejects.toMatchObject({ status: 403 });
  await expect(serviceChunk(doer, uk + '/' + id, out, 0)).rejects.toThrow('topilmadi');
});

it('order tasks: the executor gets only theirs; assigning in «Bugungi ishlar» sets the order executor', async () => {
  await save('dizayn', { exec: other.id });
  const a = await order(ali, 'dizayn');
  const b = await order(ali, 'sayt', {}, NOW + 1);
  // odatdagi ijrochi o'zi biriktiriladi
  expect((await adminOrder(a)).exec?.id).toBe(other.id);
  const all = (await tasksView(chief, NOW)).tasks.filter((t) => t.section === 'orders');
  expect(all.map((t) => t.tag)).toEqual(['order-new', 'order-new']);
  await tasksAct(
    chief,
    { op: 'assign', items: [{ key: `o:${uk}/${b}`, v: 0, was: '' }], to: doer.id },
    NOW,
  );
  expect((await adminOrder(b)).exec?.id).toBe(doer.id);
  const own = await tasksView(doer, NOW);
  expect(own.sections).toEqual(['orders', 'manual']);
  expect(own.tasks.map((t) => t.key)).toEqual([`o:${uk}/${b}`]);
  expect(own.tasks[0].href).toBe(`#ishlar/buyurtma/${uk}/${b}`);
  await expect(
    tasksAct(doer, { op: 'assign', items: [{ key: `o:${uk}/${b}`, v: 0 }], to: '' }, NOW),
  ).rejects.toThrow();
  // hisob o'chsa — ijrochi ismi buyurtma va katalogda qolmaydi
  await siteUpdate((await forgetServiceUser(keyOf(other.id), other.id)) as never);
  expect((await adminOrder(a)).exec).toBeUndefined();
  expect((await siteGet<{ exec?: unknown }>('serviceCatalog/dizayn'))?.exec).toBeUndefined();
});
