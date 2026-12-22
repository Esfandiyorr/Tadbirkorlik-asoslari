import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import {
  announceAdmin,
  announcePeople,
  announcePreview,
  announceRows,
  announceStamp,
  announceTick,
  manageAnnouncements,
  myAnnouncements,
} from '../lib/server/announce';
import { manageNews, markPopSeen, newsSeen, readNews } from '../lib/server/news';
import { demoOutbox, forgetVapid, setPushSender, subscribePush } from '../lib/server/push';
import { premiumKey } from '../lib/server/premium';
import { MemoryRepository, repository } from '../lib/server/repository';
import { readImage, resetSiteMemory, siteGet, siteUpdate } from '../lib/server/site-content';
import { staffActivity } from '../lib/server/staff-activity';
import type { AudienceKind } from '../lib/announce';

/* 📢 10-7: e'lonlar — har kimga faqat o'ziniki, muddat va rejalash serverda, bildirishnoma bir marta. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
const NOW = Date.UTC(2026, 11, 22, 7);
const HOUR = 3600_000,
  DAY = 24 * HOUR;
const who = (id: string, role = 'student', extra = {}) =>
  ({
    id,
    uid: id,
    role,
    name: id,
    classId: 'AP-223',
    learnerType: 'university',
    ...extra,
  }) as unknown as Actor;
const admin = who('demo-admin', 'admin', { classId: '' });
const teacher = who('ustoz', 'teacher', { classId: '' });
const ali = who('ali');
const vali = who('vali', 'student', { classId: 'AP-224' });
const guest = who('mehmon', 'student', { classId: '', learnerType: 'independent' });
const everyone = [admin, teacher, ali, vali, guest];

beforeEach(async () => {
  delete process.env.UNISTAY_MODULES;
  resetSiteMemory();
  forgetVapid();
  setPushSender(null);
  demoOutbox.length = 0;
  // xotiradagi ombor: demo faylga (.studyquest-demo) sinov odamlari yozilmasin
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(
    new MemoryRepository(),
  );
  await (
    await repository()
  ).transaction(async (tx) => {
    for (const u of [teacher, ali, vali, guest]) tx.set('users', u.id, { ...u });
  });
});
type In = Record<string, unknown>;
const act = (input: In, now = NOW, image?: Buffer) => manageAnnouncements(admin, input, image, now);
const add = async (aud: In, extra: In = {}, now = NOW, image?: Buffer) => {
  const v = await act(
    { op: 'add', h: 'Yangilik', t: 'Matn ' + JSON.stringify(aud), aud, publish: true, ...extra },
    now,
    image,
  );
  return v.items.find((x) => x.id === v.id)!;
};
const sees = async (id: string, now = NOW + 1) => {
  const out: string[] = [];
  for (const a of everyone)
    if ((await myAnnouncements(a, now)).some((x) => x.id === id)) out.push(a.id);
  return out;
};
async function premium(a: Actor, until: number) {
  await siteUpdate({
    ['premium/' + premiumKey(a.id)]: {
      uid: a.id,
      name: a.name,
      group: a.classId,
      at: NOW - DAY,
      since: NOW - DAY,
      until,
      by: 'admin',
    },
  });
}

it('har auditoriyaga faqat o‘sha odamlar kiradi va ochiq ro‘yxatga faqat «hammaga» chiqadi', async () => {
  await premium(vali, NOW + 30 * DAY);
  await premium(ali, NOW - HOUR); // obunasi tugagan
  const cases: [In, string[]][] = [
    [{ kind: 'all' }, ['demo-admin', 'ustoz', 'ali', 'vali', 'mehmon']],
    [{ kind: 'students' }, ['ali', 'vali', 'mehmon']],
    [{ kind: 'teachers' }, ['ustoz']],
    [{ kind: 'group', id: 'AP-224' }, ['vali']],
    [{ kind: 'course', id: 'entrepreneurship' }, ['ali', 'vali']],
    [{ kind: 'premium' }, ['vali']],
    [{ kind: 'users', ids: ['ali', 'ustoz'] }, ['ustoz', 'ali']],
  ];
  const ids: Record<string, string> = {};
  const course = (await announceAdmin(admin, NOW)).courses[0].id;
  for (const [aud, expected] of cases) {
    if (aud.kind === 'course') aud.id = course;
    const x = await add(aud);
    ids[aud.kind as AudienceKind] = x.id;
    expect(await sees(x.id), String(aud.kind)).toEqual(expected);
  }
  // hamma o'qiy oladigan javobda — faqat hammaga atalgani
  const open = await readNews(NOW + 1);
  expect(open.map((x) => x.id)).toEqual([ids.all]);
  expect(JSON.stringify(open)).not.toContain('AP-224');
  // auditoriya (kimga atalgani) talabaga berilmaydi
  expect(JSON.stringify(await myAnnouncements(vali, NOW + 1))).not.toMatch(/"aud"|"by"|"pushed"/);
});

it('nashrdan oldin kimlarga borishi haqiqiy ro‘yxat bilan bir xil', async () => {
  await premium(vali, NOW + DAY);
  await subscribePush(vali, sub('v'));
  await subscribePush(ali, sub('a'));
  for (const aud of [
    { kind: 'group', id: 'AP-224' },
    { kind: 'premium' },
    { kind: 'users', ids: ['vali'] },
  ]) {
    const r = await announcePreview(admin, { aud }, NOW);
    expect(r).toEqual({ n: 1, devices: 1, names: ['vali'], open: false });
  }
  const all = await announcePreview(admin, { aud: { kind: 'all' } }, NOW);
  expect(all.open).toBe(true);
  expect(all.devices).toBe(2);
  expect(all.n).toBeGreaterThanOrEqual(5);
  const students = await announcePreview(admin, { aud: { kind: 'students' } }, NOW);
  const teachers = await announcePreview(admin, { aud: { kind: 'teachers' } }, NOW);
  expect(students.n + teachers.n).toBeLessThan(all.n); // administrator — ikkalasida ham yo'q
  // yo'q guruh, kurs yoki odam bilan nashr qilib bo'lmaydi
  for (const aud of [
    { kind: 'group', id: 'YOQ-1' },
    { kind: 'group' },
    { kind: 'course', id: 'yoq' },
    { kind: 'users', ids: ['begona'] },
    { kind: 'users' },
  ]) {
    await expect(announcePreview(admin, { aud }, NOW)).rejects.toThrow();
    await expect(add(aud)).rejects.toThrow();
  }
});

it('rejalashtirilgani vaqtida chiqadi, muddati tugagani o‘zi arxivga o‘tadi', async () => {
  const x = await add({ kind: 'students' }, { from: NOW + HOUR, until: NOW + 3 * HOUR });
  const state = async (now: number) =>
    (await announceAdmin(admin, now)).items.find((y) => y.id === x.id)!.state;
  expect(x.state).toBe('planned');
  expect(await sees(x.id, NOW + HOUR - 1)).toEqual([]);
  expect(await sees(x.id, NOW + HOUR)).toEqual(['ali', 'vali', 'mehmon']);
  expect(await state(NOW + 2 * HOUR)).toBe('live');
  expect(await sees(x.id, NOW + 3 * HOUR)).toEqual([]);
  expect(await state(NOW + 3 * HOUR)).toBe('archived');
  // muddati o'tganini qayta nashr qilish uchun yangi muddat kerak
  await expect(
    act({ op: 'state', id: x.id, v: x.v, to: 'on' }, NOW + 4 * HOUR),
  ).rejects.toMatchObject({ status: 400 });
  // qoralama hech kimga ko'rinmaydi, nashr qilingach ko'rinadi
  const d = await add({ kind: 'all' }, { publish: false, h: 'Qoralama' });
  expect(d.state).toBe('draft');
  expect(await sees(d.id)).toEqual([]);
  expect(await readNews(NOW + 1)).toEqual([]);
  await act({ op: 'state', id: d.id, v: d.v, to: 'on' }, NOW + DAY);
  const out = (await readNews(NOW + DAY)).find((y) => y.id === d.id)!;
  expect(out.at).toBe(NOW + DAY); // qoralama yozilgan emas, nashr qilingan vaqt
});

it('belgi faqat tanlangan auditoriyaga e’lon bo‘lsa chiqadi va o‘zgarishda yangilanadi', async () => {
  const stamp = async (now = NOW + 1) => announceStamp(await announceRows(), now);
  await add({ kind: 'all' });
  expect(await stamp()).toBe('');
  const x = await add({ kind: 'group', id: 'AP-223' }, { until: NOW + DAY });
  const first = await stamp();
  expect(first).toMatch(/^[0-9a-f]{12}$/);
  await act({ op: 'edit', id: x.id, v: x.v, h: 'Boshqa', t: 'Matn', aud: x.aud, until: NOW + DAY });
  expect(await stamp()).not.toBe(first);
  expect(await stamp(NOW + 2 * DAY)).toBe('');
});

const sub = (n: string) => ({
  endpoint: 'https://fcm.googleapis.com/fcm/send/' + n.repeat(24),
  keys: { p256dh: P256, auth: 'AAAAAAAAAAAAAAAAAAAAAA' },
});
const P256 =
  'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM';

it('bildirishnoma faqat auditoriyaga, bir marta; bir xil e’lon takrorlanmaydi', async () => {
  await subscribePush(ali, sub('a'), NOW);
  await subscribePush(vali, sub('v'), NOW);
  await subscribePush(teacher, sub('u'), NOW);
  const got = () => demoOutbox.map((x) => x.sub.uid);
  const x = await add({ kind: 'group', id: 'AP-224' }, { push: true, link: '#ranking' });
  // ikki so'rov bir vaqtda kelsa ham bitta
  await Promise.all([announceTick(NOW), announceTick(NOW), announceTick(NOW)]);
  await announceTick(NOW + HOUR);
  expect(got()).toEqual(['vali']);
  const done = (await announceAdmin(admin, NOW)).items.find((y) => y.id === x.id)!;
  expect(done.pushed).toEqual({ at: NOW, sent: 1 });
  // tahrirlash qayta yubormaydi
  const body = { h: 'Yangi sarlavha', t: 'Yangi matn', aud: x.aud, push: true };
  await act({ op: 'edit', id: x.id, v: done.v, ...body }, NOW + HOUR);
  await announceTick(NOW + HOUR);
  expect(got()).toEqual(['vali']);
  // xuddi shu e'lon qaytadan yozilsa — e'lon chiqadi, bildirishnoma ketmaydi
  const twin = await add(
    { kind: 'group', id: 'AP-224' },
    { push: true, link: '#ranking' },
    NOW + 2 * HOUR,
  );
  await announceTick(NOW + 2 * HOUR);
  expect(got()).toEqual(['vali']);
  const same = (await announceAdmin(admin, NOW + 2 * HOUR)).items.find((y) => y.id === twin.id)!;
  expect(same).toMatchObject({ state: 'live', pushed: { same: true } });
  // rejalashtirilgani — boshlanganida
  await add({ kind: 'teachers' }, { push: true, from: NOW + DAY });
  await announceTick(NOW + DAY - 1);
  expect(got()).toEqual(['vali']);
  await announceTick(NOW + DAY);
  expect(got()).toEqual(['vali', 'ustoz']);
});

it('bildirishnoma ketmasa sabab ko‘rinadi va qayta yuborish mumkin', async () => {
  await subscribePush(vali, sub('v'), NOW);
  const x = await add({ kind: 'group', id: 'AP-224' }, { push: true });
  const repo = await repository();
  const list = repo.list.bind(repo);
  repo.list = () => Promise.reject(new Error('baza yo‘q'));
  await announceTick(NOW);
  // ro'yxat olinmasa «0 kishi» emas — xato
  await expect(announcePreview(admin, { aud: { kind: 'students' } }, NOW)).rejects.toThrow();
  repo.list = list;
  const bad = (await announceAdmin(admin, NOW)).items.find((y) => y.id === x.id)!;
  expect(bad.pushed).toEqual({ at: NOW, err: true });
  expect(demoOutbox).toHaveLength(0);
  await act({ op: 'push', id: x.id, v: bad.v });
  await announceTick(NOW + 1);
  expect(demoOutbox.map((y) => y.sub.uid)).toEqual(['vali']);
  const ok = (await announceAdmin(admin, NOW)).items.find((y) => y.id === x.id)!;
  await expect(act({ op: 'push', id: x.id, v: ok.v })).rejects.toMatchObject({ status: 409 });
});

it('ikki administrator bir vaqtda tahrirlasa — ikkinchisi yangi holatni ko‘radi', async () => {
  const x = await add({ kind: 'all' });
  const body = { t: 'Matn', aud: { kind: 'all' } };
  const [one, two] = await Promise.allSettled([
    act({ op: 'edit', id: x.id, v: x.v, h: 'Birinchi', ...body }),
    act({ op: 'edit', id: x.id, v: x.v, h: 'Ikkinchi', ...body }),
  ]);
  expect([one.status, two.status].sort()).toEqual(['fulfilled', 'rejected']);
  const bad = [one, two].find((r) => r.status === 'rejected') as PromiseRejectedResult;
  expect(bad.reason).toMatchObject({ status: 409, code: 'STALE' });
  await expect(act({ op: 'state', id: x.id, v: x.v, to: 'off' })).rejects.toMatchObject({
    code: 'STALE',
  });
  const v = (await announceAdmin(admin, NOW)).items.find((y) => y.id === x.id)!.v;
  await act({ op: 'state', id: x.id, v, to: 'off' });
  expect(await readNews(NOW + 1)).toEqual([]);
});

it('faqat administrator boshqaradi; havola, rasm va vaqt tekshiriladi; jurnalda matn yo‘q', async () => {
  for (const a of [teacher, ali]) {
    await expect(announceAdmin(a, NOW)).rejects.toMatchObject({ status: 403 });
    await expect(announcePeople(a, 'ali')).rejects.toMatchObject({ status: 403 });
    await expect(announcePreview(a, { aud: { kind: 'all' } }, NOW)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      manageAnnouncements(a, {
        op: 'add',
        h: 'Salom',
        t: 'Salom',
        aud: { kind: 'all' },
        publish: true,
      }),
    ).rejects.toMatchObject({ status: 403 });
  }
  const all = { kind: 'all' };
  await expect(add(all, { link: 'javascript:alert(1)' })).rejects.toThrow();
  await expect(add(all, { link: 'http://example.uz' })).rejects.toThrow();
  await expect(add(all, { from: NOW + DAY, until: NOW + HOUR })).rejects.toMatchObject({
    status: 400,
  });
  await expect(add(all, { until: NOW - HOUR, from: NOW - DAY })).rejects.toMatchObject({
    status: 400,
  });
  await expect(add(all, {}, NOW, Buffer.from('<svg onload=x>'))).rejects.toMatchObject({
    status: 400,
  });
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(64),
  ]);
  const x = await add(all, { h: 'Maxfiy sarlavha', t: 'Juda maxfiy matn' }, NOW, png);
  expect(x.img).toMatch(/^\/api\/site\/img\/nw-/);
  expect(await readImage('nw-' + x.id)).toBeTruthy();
  await act({ op: 'remove', id: x.id, v: x.v });
  expect(await readImage('nw-' + x.id)).toBeNull();
  const log = JSON.stringify(await staffActivity(admin));
  expect(log).toContain('announce:publish');
  expect(log).not.toMatch(/maxfiy/i);
  expect((await announcePeople(admin, 'AP-224')).map((p) => p.id)).toContain('vali');
});

it('shoshilinch e’lon katta oynada; o‘qilgani eslab qolinadi; eski e’lonlar ham ko‘rinadi', async () => {
  await manageNews(admin, { op: 'add', h: 'Eski e’lon', t: 'Eski oynada yozilgan' }, NOW - DAY);
  await add({ kind: 'all' }, { h: 'Oddiy' });
  const hot = await add({ kind: 'group', id: 'AP-223' }, { h: 'Shoshilinch', level: 'urgent' });
  const imp = await add({ kind: 'all' }, { h: 'Muhim', level: 'important' }, NOW - HOUR);
  const mine = await myAnnouncements(ali, NOW + 1);
  expect(mine.map((x) => x.h)).toEqual(['Shoshilinch', 'Muhim', 'Oddiy']);
  expect(mine[0]).toMatchObject({ pop: true, level: 'urgent' });
  expect((await readNews(NOW + 1)).map((x) => x.h)).toEqual(['Muhim', 'Oddiy', 'Eski e’lon']);
  await markPopSeen(ali, hot.id, NOW + 1);
  expect(JSON.stringify(await newsSeen(ali, NOW + 1))).toContain(hot.id);
  const view = await announceAdmin(admin, NOW + 1);
  const old = view.items.find((x) => x.old)!;
  expect(old).toMatchObject({ h: 'Eski e’lon', state: 'live' });
  await act({ op: 'remove', id: old.id, v: 0 }, NOW + 2);
  expect((await readNews(NOW + 2)).map((x) => x.id)).not.toContain(old.id);
  // bo'lim o'chirilsa (-announcements) yangi e'lonlar hech qayerda chiqmaydi, ma'lumot saqlanadi
  process.env.UNISTAY_MODULES = '-announcements';
  expect(await readNews(NOW + 2)).toEqual([]);
  expect(announceStamp(await announceRows(), NOW + 2)).toBe('');
  expect(await siteGet('announce/' + imp.id)).toBeTruthy();
});
