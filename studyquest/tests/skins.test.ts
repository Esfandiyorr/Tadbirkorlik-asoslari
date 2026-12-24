import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { managePremium, subscribe } from '../lib/server/premium';
import { resetSiteMemory, siteGet } from '../lib/server/site-content';
import { setSkin, setSkinConfig, skinView, skinsKilled } from '../lib/server/skins';
import { DEFAULT_SKIN, SKINS, heroIndex, isSkin, skinOf } from '../lib/skins';
import { builtinIllustrations } from '../lib/illustrations';
import { MODULES, enabledModules } from '../lib/unistay/modules';

/* 🎨 Premium dizaynlar: kim tanlay oladi, tanlov qachon amal qiladi va modul qanday yopiladi. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
const env = process.env.UNISTAY_MODULES;
beforeEach(() => {
  resetSiteMemory();
  delete process.env.UNISTAY_MODULES;
});
afterEach(() => {
  if (env === undefined) delete process.env.UNISTAY_MODULES;
  else process.env.UNISTAY_MODULES = env;
});
const who = (id: string, role = 'student', classId = 'SN-101') =>
  ({
    id,
    uid: id,
    role,
    name: 'Sinov Talaba',
    classId,
    learnerType: 'university',
  }) as unknown as Actor;
const admin = who('owner', 'admin');
const teacher = who('tc', 'teacher');
const ali = who('sinov_ali');
const vali = who('sinov_vali', 'student', 'SN-202');
const DAY = 86400000;
const now = Date.UTC(2026, 11, 1, 9, 0);
const grant = (a: Actor, days: number, at = now) =>
  managePremium(admin, { op: 'grant', uid: a.id, name: a.name, group: a.classId, days }, at);
const openAll = () => setSkinConfig(admin, { mode: 'all' }, now);

it('the registry is versioned and every Daftar file exists', () => {
  expect(SKINS.map((s) => s.key)).toEqual(['asl', 'daftar']);
  expect(DEFAULT_SKIN).toBe('asl');
  expect(skinOf('asl')).toMatchObject({ access: 'free', status: 'active' });
  const d = skinOf('daftar')!;
  expect(d).toMatchObject({ access: 'premium', status: 'active' });
  expect(d.heroes).toHaveLength(3);
  expect(Object.keys(d.covers)).toEqual(
    Array.from({ length: 15 }, (_, i) => 'tad-asoslari/m' + (i + 1)),
  );
  const art = builtinIllustrations(d);
  const files = [
    d.preview,
    ...d.heroes,
    ...Object.values(d.covers),
    ...Object.values(d.sections),
    // 07: kichik nusxalar (telefon, AVIF, tanlash oynasi) ham diskda bo'lishi shart
    ...art.flatMap((x) => [x.small, x.avif, x.avifSmall, x.thumb].filter(Boolean) as string[]),
    '/skins/daftar/fonts/title.woff2',
    '/skins/daftar/fonts/text.woff2',
    '/skins/daftar/fonts/hand.woff2',
    '/skins/daftar/licenses/caveat.txt',
    '/skins/daftar/licenses/dm-sans.txt',
    '/skins/daftar/licenses/dm-serif-display.txt',
    '/skins/asl/preview.webp',
  ];
  for (const f of files) expect(existsSync(join(__dirname, '..', 'public', f)), f).toBe(true);
  // 23 ta tayyor rasm: 3 bosh sahifa + 5 bo'lim + 15 mavzu muqovasi
  expect(art).toHaveLength(23);
  expect(art.filter((x) => x.kind === 'hero').map((x) => x.slot)).toEqual([
    'boy',
    'girl',
    'neutral',
  ]);
  expect(isSkin('daftar')).toBe(true);
  expect(isSkin('nomalum')).toBe(false);
  expect(heroIndex('sinov_ali', 3)).toBe(heroIndex('sinov_ali', 3));
  expect(heroIndex('x', 0)).toBe(0);
  // modul o'chiq holatda ro'yxatga olingan
  expect(MODULES.find((m) => m.code === 'skins')).toMatchObject({
    standalone: 'off',
    prompt: '06, 07',
  });
  expect(enabledModules('').some((m) => m.code === 'skins')).toBe(false);
  expect(enabledModules('+skins').some((m) => m.code === 'skins')).toBe(true);
});

it('a free account keeps the original design and cannot save Daftar', async () => {
  expect(await skinView(ali, now)).toMatchObject({
    // javob kimniki — brauzer oldindan yuborilgan so'rovni shu bilan tekshiradi
    uid: ali.id,
    module: false,
    open: false,
    skin: 'asl',
    choice: 'asl',
    premium: { active: false, until: 0 },
  });
  // modul yopiq — xuddi mavjud emasdek
  await expect(setSkin(ali, { skin: 'daftar' }, now)).rejects.toMatchObject({
    code: 'MODULE_DISABLED',
  });
  await openAll();
  expect(await skinView(ali, now)).toMatchObject({ module: true, open: false, skin: 'asl' });
  await expect(setSkin(ali, { skin: 'daftar' }, now)).rejects.toMatchObject({ status: 403 });
  await expect(setSkin(ali, { skin: 'nomalum' }, now)).rejects.toMatchObject({ status: 400 });
  // asl dizaynga qaytish — har doim mumkin
  expect(await setSkin(ali, { skin: 'asl' }, now)).toMatchObject({ skin: 'asl' });
  // mijoz boshqa hisob, rol yoki muddat yubora olmaydi
  await expect(
    setSkin(ali, { skin: 'daftar', uid: 'sinov_vali', until: now + DAY }, now),
  ).rejects.toThrow();
  // to'lov yuborilgani (hali tasdiqlanmagan) Premium emas
  await subscribe(ali, { plan: 'oy', amount: 20000, paidAt: now - 60000 }, now);
  await expect(setSkin(ali, { skin: 'daftar' }, now)).rejects.toMatchObject({ status: 403 });
  expect((await skinView(ali, now)).skin).toBe('asl');
});

it('an active subscriber saves Daftar and a hero picture; staff only preview', async () => {
  await openAll();
  await grant(ali, 30);
  expect(await skinView(ali, now)).toMatchObject({
    open: true,
    skin: 'asl',
    premium: { active: true },
  });
  const d = skinOf('daftar')!;
  // 06 yo'li (fayl manzili) ham qabul qilinadi va rolga aylanadi
  let v = await setSkin(ali, { skin: 'daftar', hero: d.heroes[1] }, now);
  expect(v).toMatchObject({ skin: 'daftar', choice: 'daftar', hero: 'girl' });
  expect(await siteGet('skinChoice/sinov_ali')).toMatchObject({ skin: 'daftar', since: now });
  // noma'lum rasm, bo'sh joy va boshqa dizayn rasmi — 400
  await expect(setSkin(ali, { skin: 'daftar', hero: '/etc/passwd' }, now)).rejects.toMatchObject({
    status: 400,
  });
  await expect(setSkin(ali, { skin: 'daftar', hero: 'u-yoq' }, now)).rejects.toMatchObject({
    status: 400,
  });
  v = await setSkin(ali, { skin: 'daftar', hero: 'neutral' }, now);
  expect(v.hero).toBe('neutral');
  // boshqa talabaga ta'sir qilmaydi
  expect(await skinView(vali, now)).toMatchObject({ skin: 'asl', choice: 'asl', hero: null });
  // asl dizaynga qaytsa — rasm tanlovi saqlanadi
  v = await setSkin(ali, { skin: 'asl' }, now);
  expect(v).toMatchObject({ skin: 'asl', choice: 'asl' });
  expect(await siteGet('skinChoice/sinov_ali')).toMatchObject({
    skin: 'asl',
    hero: 'neutral',
    heroBy: 'manual',
  });
  // xodim: bo'limni ko'radi (rasmlarni tekshirish uchun), lekin Premium emas — saqlay olmaydi
  for (const s of [teacher, admin]) {
    expect(await skinView(s, now)).toMatchObject({
      module: true,
      open: false,
      staff: true,
      skin: 'asl',
    });
    await expect(setSkin(s, { skin: 'daftar' }, now)).rejects.toMatchObject({ status: 403 });
  }
  expect((await skinView(admin, now)).config).toMatchObject({ mode: 'all' });
  expect((await skinView(ali, now)).config).toBeUndefined();
});

it('the choice follows the subscription period: extension keeps it, a gap asks again', async () => {
  await openAll();
  await grant(ali, 30);
  await setSkin(ali, { skin: 'daftar' }, now);
  // uzluksiz uzaytirish — Daftar qoladi
  await grant(ali, 30, now + 20 * DAY);
  expect((await skinView(ali, now + 45 * DAY)).skin).toBe('daftar');
  // muddat tugadi — asl dizayn, tanlov o'chirilmaydi
  const after = await skinView(ali, now + 61 * DAY);
  expect(after).toMatchObject({ skin: 'asl', open: false, premium: { active: false } });
  expect(await siteGet('skinChoice/sinov_ali')).toMatchObject({ skin: 'daftar' });
  // uzilishdan keyin qayta obuna — o'zi qayta yoqadi
  await grant(ali, 30, now + 70 * DAY);
  expect(await skinView(ali, now + 70 * DAY)).toMatchObject({
    skin: 'asl',
    renew: true,
    open: true,
  });
  expect((await setSkin(ali, { skin: 'daftar' }, now + 70 * DAY)).skin).toBe('daftar');
  // administrator obunani olib qo'ysa — darhol asl dizayn
  await managePremium(admin, { op: 'revoke', uid: ali.id }, now + 71 * DAY);
  expect((await skinView(ali, now + 71 * DAY)).skin).toBe('asl');
  // 12: obuna yoki guruh almashsa ham tanlagan rasmi saqlanadi — dizaynni qayta yoqsa, o'sha rasm chiqadi
  await grant(ali, 30, now + 72 * DAY);
  await setSkin(ali, { skin: 'daftar', hero: 'neutral' }, now + 72 * DAY);
  await managePremium(admin, { op: 'revoke', uid: ali.id }, now + 73 * DAY);
  await grant(ali, 30, now + 80 * DAY);
  const moved = { ...ali, classId: 'SN-202' };
  expect(await setSkin(moved, { skin: 'daftar' }, now + 80 * DAY)).toMatchObject({
    skin: 'daftar',
    hero: 'neutral',
  });
});

it('the module opens to pilot groups, closes again and has a server kill switch', async () => {
  await grant(ali, 30);
  await grant(vali, 30);
  await expect(setSkinConfig(ali, { mode: 'all' }, now)).rejects.toMatchObject({ status: 403 });
  await expect(setSkinConfig(admin, { mode: 'pilot', groups: [] }, now)).rejects.toMatchObject({
    status: 400,
  });
  await expect(setSkinConfig(admin, { mode: 'hammaga' }, now)).rejects.toThrow();
  await setSkinConfig(admin, { mode: 'pilot', groups: ['SN-101'] }, now);
  expect((await skinView(ali, now)).open).toBe(true);
  expect(await skinView(vali, now)).toMatchObject({ module: false, open: false });
  await expect(setSkin(vali, { skin: 'daftar' }, now)).rejects.toMatchObject({
    code: 'MODULE_DISABLED',
  });
  await setSkin(ali, { skin: 'daftar' }, now);
  // ortga qaytarish: yopilsa — hamma asl dizaynda, tanlov saqlanadi
  await setSkinConfig(admin, { mode: 'off' }, now);
  expect(await skinView(ali, now)).toMatchObject({ module: false, skin: 'asl', choice: 'daftar' });
  await openAll();
  expect((await skinView(ali, now)).skin).toBe('daftar');
  process.env.UNISTAY_MODULES = '+files,-skins';
  expect(skinsKilled()).toBe(true);
  expect(await skinView(ali, now)).toMatchObject({ module: false, open: false, skin: 'asl' });
  await expect(setSkin(ali, { skin: 'daftar' }, now)).rejects.toMatchObject({
    code: 'MODULE_DISABLED',
  });
});

it('the administrator can open designs without Premium and choose the default design', async () => {
  const sami = who('sinov_sami'); // obunasiz talaba
  // faqat Premium (standart): obunasiz talaba saqlay olmaydi
  await openAll();
  expect(await skinView(sami, now)).toMatchObject({ open: false, free: false, skin: 'asl' });
  await expect(setSkin(sami, { skin: 'daftar' }, now)).rejects.toMatchObject({ status: 403 });
  await expect(
    setSkinConfig(admin, { mode: 'all', access: 'all', default: 'nomalum' }, now),
  ).rejects.toMatchObject({ status: 400 });
  await expect(setSkinConfig(admin, { mode: 'all', access: 'hamma' }, now)).rejects.toThrow();
  // hammaga, Premiumsiz; o'zi tanlamaganlarga — Daftar
  await setSkinConfig(admin, { mode: 'all', access: 'all', default: 'daftar' }, now);
  expect(await skinView(sami, now)).toMatchObject({
    module: true,
    open: true,
    free: true,
    choice: 'daftar',
    skin: 'daftar',
  });
  // faqat holat o'zgarsa — kirish va standart dizayn saqlanadi
  await setSkinConfig(admin, { mode: 'all' }, now);
  expect((await skinView(admin, now)).config).toMatchObject({ access: 'all', default: 'daftar' });
  // xodimga standart dizayn majburan qo'yilmaydi; o'zi tanlasa saqlaydi
  expect(await skinView(teacher, now)).toMatchObject({ open: true, skin: 'asl' });
  expect((await setSkin(teacher, { skin: 'daftar' }, now)).skin).toBe('daftar');
  // asl dizaynga qaytish har doim mumkin va saqlanadi
  expect(await setSkin(sami, { skin: 'asl' }, now)).toMatchObject({ choice: 'asl', skin: 'asl' });
  // administrator standart dizaynni yana o'zgartirsa — oldingi tanlovlar o'rniga uning qarori
  await setSkinConfig(admin, { mode: 'all', default: 'asl' }, now + 1);
  await setSkinConfig(admin, { mode: 'all', default: 'daftar' }, now + 2);
  expect((await skinView(sami, now + 2)).skin).toBe('daftar');
  // standart o'zgarmay faqat holat saqlansa — foydalanuvchi tanlovi qoladi; xodim tanlovi ham
  await setSkin(sami, { skin: 'asl' }, now + 3);
  await setSkinConfig(admin, { mode: 'all' }, now + 4);
  expect((await skinView(sami, now + 4)).skin).toBe('asl');
  expect((await skinView(teacher, now + 4)).skin).toBe('daftar');
  expect((await setSkin(sami, { skin: 'daftar' }, now + 5)).skin).toBe('daftar');
  // yana «faqat Premium» — obunasiz talaba asl dizaynda, «qayta yoqing» xabari ham yo'q
  await setSkinConfig(admin, { mode: 'all', access: 'premium' }, now);
  const back = await skinView(sami, now);
  expect(back).toMatchObject({ open: false, free: false, skin: 'asl' });
  expect(back.renew).toBeUndefined();
  // standart dizayn faol obunachiga ham (o'zi tanlamagan bo'lsa)
  await grant(ali, 30);
  expect(await skinView(ali, now)).toMatchObject({ choice: 'daftar', skin: 'daftar' });
  // sinov guruhlari: boshqa guruhga standart dizayn ham ko'rinmaydi
  await setSkinConfig(admin, { mode: 'pilot', groups: ['SN-202'], access: 'all' }, now);
  expect(await skinView(ali, now)).toMatchObject({ module: false, skin: 'asl' });
  expect(await skinView(vali, now)).toMatchObject({ open: true, skin: 'daftar' });
});

it('Daftar colours meet WCAG contrast in light and dark mode', () => {
  const lum = (hex: string) => {
    const c = hex
      .replace('#', '')
      .match(/../g)!
      .map((x) => parseInt(x, 16) / 255);
    const [r, g, b] = c.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a: string, b: string) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  };
  const d = skinOf('daftar')!;
  for (const mode of ['light', 'dark'] as const) {
    const p = d.colors![mode];
    // oddiy matn — 4.5:1 (sahifa, karta va e'lonlar fonida)
    for (const bg of [p.page, p.card, p.soft])
      for (const fg of [p.text, p.title, p.name, p.link, p.date])
        expect(ratio(fg, bg), `${mode} ${fg} / ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(ratio(p.buttonText, p.button), mode + ' button').toBeGreaterThanOrEqual(4.5);
    // qalam chizig'i — bezak (yirik grafik element): 3:1
    expect(ratio(p.pen, p.page), mode + ' pen').toBeGreaterThanOrEqual(2.9);
  }
});
