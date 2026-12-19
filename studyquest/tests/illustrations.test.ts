import sharp from 'sharp';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { managePremium } from '../lib/server/premium';
import { resetSiteMemory, siteContent, siteGet } from '../lib/server/site-content';
import { setHomeArt, setSkin, setSkinConfig, skinView } from '../lib/server/skins';
import {
  MAX_UPLOAD,
  addIllustration,
  artFor,
  illustrations,
  illustrationsAdmin,
  manageIllustration,
  prepareImage,
  readMedia,
  replaceBuiltinByPath,
  replaceIllustration,
} from '../lib/server/illustrations';
import {
  builtinIllustrations,
  coverArt,
  heroChoices,
  heroKey,
  heroRotation,
  mediaUrl,
  nextHero,
  normalizeHero,
  resolveHero,
  sectionArt,
} from '../lib/illustrations';
import { skinOf } from '../lib/skins';

/* 🖼 07: dizayn rasmlari kutubxonasi — tayyor rasmlar, xavfsiz yuklash, administrator amallari va talaba tanlovi.
   Hamma ism va hisoblar o'ylab topilgan (sinov). */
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
    name: 'Sinov Foydalanuvchi',
    classId,
    learnerType: 'university',
  }) as unknown as Actor;
const admin = who('sinov_admin', 'admin');
const teacher = who('sinov_ustoz', 'teacher');
const ali = who('sinov_ali');
const vali = who('sinov_vali', 'student', 'SN-202');
const now = Date.UTC(2026, 11, 1, 9, 0);
const DAY = 86400000;
const daftar = skinOf('daftar')!;

const png = (width: number, height: number) =>
  sharp({
    create: { width, height, channels: 4, background: { r: 250, g: 240, b: 230, alpha: 1 } },
  })
    .png()
    .toBuffer();
const jpeg = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 60 } } })
    .jpeg()
    .toBuffer();

async function subscriber(a: Actor) {
  await setSkinConfig(admin, { mode: 'all' }, now);
  await managePremium(
    admin,
    { op: 'grant', uid: a.id, name: a.name, group: a.classId, days: 30 },
    now,
  );
  await setSkin(a, { skin: 'daftar' }, now);
}

describe('tayyor rasmlar va tanlash qoidalari', () => {
  const items = builtinIllustrations(daftar);
  it('23 ta rasm: 3 bosh sahifa, 5 bo‘lim, 15 mavzu muqovasi — har biri kichik nusxa bilan', () => {
    expect(items.filter((x) => x.kind === 'hero')).toHaveLength(3);
    expect(items.filter((x) => x.kind === 'section').map((x) => x.slot)).toEqual([
      'courses',
      'library',
      'arena',
      'services',
      'team',
    ]);
    expect(items.filter((x) => x.kind === 'cover')).toHaveLength(15);
    for (const x of items) {
      expect(x).toMatchObject({ skin: 'daftar', status: 'active', builtin: true, version: 0 });
      expect(x.thumb).toMatch(/-160\.webp$/);
      expect(x.w).toBeGreaterThan(0);
      expect(x.h).toBeGreaterThan(0);
    }
    const hero = items.find((x) => x.slot === 'boy')!;
    expect(hero).toMatchObject({
      avif: '/skins/daftar/hero-boy.avif',
      small: '/skins/daftar/hero-boy-560.webp',
    });
  });

  it('jins so‘ralmaydi: navbat Yigit → Qiz → Yigit, neytral — faqat tanlash oynasida', () => {
    expect(heroRotation(items, 'daftar').map((x) => x.slot)).toEqual(['boy', 'girl']);
    expect(heroChoices(items, 'daftar').map((x) => x.slot)).toEqual(['boy', 'girl', 'neutral']);
    const boy = items.find((x) => x.slot === 'boy');
    expect(nextHero(items, 'daftar', boy, 1)?.slot).toBe('girl');
    expect(nextHero(items, 'daftar', nextHero(items, 'daftar', boy, 1), 1)?.slot).toBe('boy');
    expect(nextHero(items, 'daftar', boy, -1)?.slot).toBe('girl');
    // neytral (navbatda yo'q) dan surilsa — navbat boshi
    expect(
      nextHero(
        items,
        'daftar',
        items.find((x) => x.slot === 'neutral'),
        1,
      )?.slot,
    ).toBe('boy');
    // 06 dagi yo'llar rolga aylanadi; begona qiymat — yo'q
    expect(normalizeHero('/skins/daftar/hero-girl.webp')).toBe('girl');
    expect(normalizeHero('neutral')).toBe('neutral');
    expect(normalizeHero('/etc/passwd')).toBeNull();
    expect(normalizeHero(42)).toBeNull();
  });

  it('o‘z tanlovi → administrator standarti → har foydalanuvchida o‘zgarmas tasodifiy', () => {
    expect(resolveHero(items, 'daftar', 'neutral', 'sinov_ali', 'boy')?.slot).toBe('neutral');
    expect(resolveHero(items, 'daftar', null, 'sinov_ali', 'girl')?.slot).toBe('girl');
    const a = resolveHero(items, 'daftar', null, 'sinov_ali', 'random');
    expect(resolveHero(items, 'daftar', null, 'sinov_ali', 'random')?.id).toBe(a?.id);
    expect(['boy', 'girl']).toContain(a?.slot);
    // yashirilgan yoki yo'q rasm tanlangan bo'lsa — standart
    const hidden = items.map((x) =>
      x.slot === 'neutral' ? { ...x, status: 'hidden' as const } : x,
    );
    expect(resolveHero(hidden, 'daftar', 'neutral', 'sinov_ali', 'girl')?.slot).toBe('girl');
    expect(resolveHero(items, 'daftar', 'yoq-rasm', 'sinov_ali', 'boy')?.slot).toBe('boy');
  });

  it('muqova: kurs + mavzu bo‘yicha; restoran kursida dizayn muqovasi yo‘q — standart', () => {
    expect(coverArt(items, 'daftar', 'tad-asoslari', 'm1')?.src).toBe(
      '/skins/daftar/cover-shop.webp',
    );
    expect(coverArt(items, 'daftar', 'tad-asoslari', 'm15')?.src).toBe(
      '/skins/daftar/cover-group.webp',
    );
    expect(coverArt(items, 'daftar', undefined, 'm3')?.src).toBe(
      '/skins/daftar/cover-prototype.webp',
    );
    for (let i = 1; i <= 12; i++)
      expect(coverArt(items, 'daftar', 'restoran', 'r' + i)).toBeUndefined();
    expect(coverArt(items, 'asl', 'tad-asoslari', 'm1')).toBeUndefined();
    // administrator qo'shgan muqova tayyorinikidan ustun
    const own = {
      ...items.find((x) => x.slot === 'tad-asoslari/m1')!,
      id: 'u1',
      builtin: false,
      src: '/x.webp',
    };
    expect(coverArt([...items, own], 'daftar', 'tad-asoslari', 'm1')?.src).toBe('/x.webp');
    expect(sectionArt(items, 'daftar', 'arena')?.src).toBe('/skins/daftar/flags.webp');
  });
});

describe('xavfsiz yuklash (serverda tekshiriladi)', () => {
  const rejects = (p: Promise<unknown>, status: number) =>
    expect(p).rejects.toMatchObject({ status });

  it('SVG, HTML, soxta sarlavha, GIF va bo‘sh fayl rad etiladi', async () => {
    await rejects(
      prepareImage(
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
        'hero',
      ),
      400,
    );
    await rejects(prepareImage(Buffer.from('<?xml version="1.0"?><svg/>'), 'hero'), 400);
    await rejects(
      prepareImage(Buffer.from('<!DOCTYPE html><html><body>x</body></html>'), 'cover'),
      400,
    );
    // PNG sarlavhasi + axlat: ochilmaydi
    const fake = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(400, 7),
    ]);
    await rejects(prepareImage(fake, 'hero'), 400);
    await rejects(prepareImage(Buffer.from('GIF89a' + 'x'.repeat(100)), 'hero'), 400);
    await rejects(prepareImage(Buffer.alloc(0), 'hero'), 400);
    // .webp nomi bilan, ichida JPEG emas — sarlavha va ichki format mos kelishi shart
    const lying = Buffer.concat([Buffer.from('RIFF\0\0\0\0WEBP'), await jpeg(400, 300)]);
    await rejects(prepareImage(lying, 'cover'), 400);
  });

  it('juda katta fayl — 413, juda kichik rasm va 8000 px dan katta — 400', async () => {
    await rejects(prepareImage(Buffer.alloc(MAX_UPLOAD + 1, 1), 'hero'), 413);
    await rejects(prepareImage(await png(200, 150), 'hero'), 400);
    await rejects(prepareImage(await png(9000, 300), 'cover'), 400);
  });

  it('harakatlanuvchi rasm qabul qilinmaydi', async () => {
    const frame = (r: number) =>
      sharp({
        create: { width: 400, height: 300, channels: 4, background: { r, g: 90, b: 40, alpha: 1 } },
      })
        .png()
        .toBuffer();
    const animated = await sharp([await frame(250), await frame(20)], { join: { animated: true } })
      .webp()
      .toBuffer();
    await rejects(prepareImage(animated, 'cover'), 400);
  });

  it('EXIF va GPS olib tashlanadi, burilish hisobga olinadi, WebP ga o‘giriladi', async () => {
    const withGps = await sharp(await jpeg(1200, 600))
      .withExif({
        IFD0: { Copyright: 'Sinov', Make: 'SinovKamera' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '41/1 18/1 0/1' },
      })
      .jpeg()
      .toBuffer();
    expect((await sharp(withGps).metadata()).exif).toBeTruthy();
    const out = await prepareImage(withGps, 'hero');
    for (const b of [out.main, out.small, out.thumb]) {
      const m = await sharp(b).metadata();
      expect(m.format).toBe('webp');
      expect(m.exif).toBeUndefined();
      expect(m.icc).toBeUndefined();
    }
    expect(out).toMatchObject({ w: 1200, h: 600, smallW: 560 });
    // telefon rasmi yonboshlab saqlangan (orientation 6): eni va bo'yi almashadi
    const turned = await sharp(await jpeg(600, 1200))
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const r = await prepareImage(turned, 'cover');
    expect(r.w).toBe(900);
    expect(r.h).toBe(450);
  });

  it('qirqish rasm ichida bo‘lishi shart', async () => {
    const big = await png(1400, 900);
    await rejects(prepareImage(big, 'hero', { x: 600, y: 0, w: 900, h: 600 }), 400);
    const r = await prepareImage(big, 'hero', { x: 100, y: 50, w: 1140, h: 740 });
    expect(r).toMatchObject({ w: 1140, h: 740 });
  });
});

describe('administrator: kutubxona amallari', () => {
  it('faqat administrator: talaba va o‘qituvchi rad etiladi', async () => {
    const bytes = await png(1200, 800);
    for (const a of [ali, teacher]) {
      await expect(
        addIllustration(a, { skin: 'daftar', kind: 'hero', name: 'X' }, bytes),
      ).rejects.toMatchObject({
        status: 403,
      });
      await expect(illustrationsAdmin(a)).rejects.toMatchObject({ status: 403 });
      await expect(
        manageIllustration(a, { op: 'default', skin: 'daftar', hero: 'boy' }),
      ).rejects.toMatchObject({
        status: 403,
      });
    }
    // noto'g'ri joy, dizayn yoki nom
    await expect(
      addIllustration(admin, { skin: 'daftar', kind: 'section', slot: 'yoq', name: 'X' }, bytes),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      addIllustration(admin, { skin: 'asl', kind: 'hero', name: 'X' }, bytes),
    ).rejects.toMatchObject({
      status: 400,
    });
    await expect(
      addIllustration(admin, { skin: 'daftar', kind: 'hero', name: ' ' }, bytes),
    ).rejects.toThrow();
  });

  it('qo‘shish → tanlash → yashirish → standartga qaytish → o‘chirish (avval ishlatilishi ko‘rsatiladi)', async () => {
    await subscriber(ali);
    let v = await addIllustration(
      admin,
      { skin: 'daftar', kind: 'hero', name: 'Kutubxonada' },
      await png(1200, 780),
      null,
      now,
    );
    const own = v.items.find((x) => !x.builtin)!;
    expect(own).toMatchObject({ kind: 'hero', status: 'active', version: 1, rotate: false });
    expect(own.src).toMatch(/^\/api\/site\/img\/il-/);
    expect(await readMedia(own.src.split('/').pop()!)).toMatchObject({ type: 'image/webp' });
    // talaba tanlaydi (surish navbatida emas — faqat tanlash oynasida)
    expect((await skinView(ali, now)).art?.items.some((x) => x.id === own.id)).toBe(true);
    await setHomeArt(ali, { hero: own.id }, now);
    v = await illustrationsAdmin(admin);
    expect(v.items.find((x) => x.id === own.id)!.usage.join(' ')).toMatch(/1 ta foydalanuvchi/);
    // yashirildi — talaba standart rasmni ko'radi, tanlovi esa saqlanib qoladi
    await manageIllustration(admin, { op: 'update', id: own.id, status: 'hidden' }, now);
    const view = await skinView(ali, now);
    expect(view.hero).toBe(own.id);
    expect(view.art?.items.some((x) => x.id === own.id)).toBe(false);
    expect(['boy', 'girl']).toContain(
      resolveHero(view.art!.items, 'daftar', view.hero, ali.id, view.art!.hero.daftar)?.slot,
    );
    // yashirilgan rasmni boshqa talaba tanlay olmaydi
    await subscriber(vali);
    await expect(setHomeArt(vali, { hero: own.id }, now)).rejects.toMatchObject({ status: 400 });
    // o'chirish: tasdiqsiz — yo'q; tayyor rasmni — yo'q
    await expect(manageIllustration(admin, { op: 'delete', id: own.id }, now)).rejects.toThrow();
    await expect(
      manageIllustration(admin, { op: 'delete', id: 'daftar-hero-boy', confirm: true }, now),
    ).rejects.toMatchObject({ status: 400 });
    await manageIllustration(admin, { op: 'update', id: own.id, status: 'active' }, now);
    await manageIllustration(admin, { op: 'default', skin: 'daftar', hero: own.id }, now);
    v = await manageIllustration(admin, { op: 'delete', id: own.id, confirm: true }, now);
    expect(v.items.some((x) => x.id === own.id)).toBe(false);
    expect(v.defaults.daftar).toBe('random');
    expect(await readMedia(own.src.split('/').pop()!)).toBeNull();
    // tarix: har amal yozilgan
    expect(v.log.map((x) => x.action)).toEqual(
      expect.arrayContaining(['add', 'update', 'default', 'delete']),
    );
  });

  it('almashtirish versiya yaratadi (oxirgi 5 tasi saqlanadi), oldingisiga va tayyor rasmga qaytish', async () => {
    const id = 'daftar-cover-tad-asoslari-m1';
    for (let i = 0; i < 6; i++)
      await replaceIllustration(admin, id, await png(800 + i * 10, 520), null, now + i);
    const stored = await siteGet<{ current: number; versions: { n: number }[] }>(
      'illus/items/' + id,
    );
    expect(stored?.current).toBe(6);
    expect(stored?.versions.map((x) => x.n)).toEqual([2, 3, 4, 5, 6]);
    let item = (await illustrations()).find((x) => x.id === id)!;
    expect(item).toMatchObject({ version: 6, builtin: true });
    expect(item.src).toMatch(/^\/api\/site\/img\/il-/);
    // sayt matnlari ham yangi rasmni ko'rsatadi (tahrirlash rejimidagi eski yo'l)
    expect((await siteContent()).images['/skins/daftar/cover-shop.webp']).toBe(item.src);
    await manageIllustration(admin, { op: 'revert', id }, now);
    expect((await illustrations()).find((x) => x.id === id)!.version).toBe(5);
    await manageIllustration(admin, { op: 'revert', id, to: 0 }, now);
    item = (await illustrations()).find((x) => x.id === id)!;
    expect(item).toMatchObject({ version: 0, src: '/skins/daftar/cover-shop.webp' });
    await expect(manageIllustration(admin, { op: 'revert', id, to: 1 }, now)).rejects.toMatchObject(
      {
        status: 400,
      },
    );
    // tahrirlash rejimidan (asl yo'l bo'yicha) almashtirish ham kutubxonaga versiya bo'lib tushadi
    expect(
      await replaceBuiltinByPath(admin, '/skins/daftar/cover-shop.webp', await png(820, 530)),
    ).toBeTruthy();
    expect((await illustrations()).find((x) => x.id === id)!.version).toBe(7);
  });

  it('tartib, surish navbati va arxiv', async () => {
    await manageIllustration(admin, { op: 'move', id: 'daftar-hero-girl', dir: -1 }, now);
    let heroes = heroChoices(await illustrations(), 'daftar').map((x) => x.slot);
    expect(heroes).toEqual(['girl', 'boy', 'neutral']);
    await expect(
      manageIllustration(admin, { op: 'move', id: 'daftar-hero-girl', dir: -1 }, now),
    ).rejects.toMatchObject({
      status: 400,
    });
    await manageIllustration(admin, { op: 'update', id: 'daftar-hero-neutral', rotate: true }, now);
    expect(heroRotation(await illustrations(), 'daftar').map((x) => x.slot)).toEqual([
      'girl',
      'boy',
      'neutral',
    ]);
    await expect(
      manageIllustration(
        admin,
        { op: 'update', id: 'daftar-cover-tad-asoslari-m2', rotate: true },
        now,
      ),
    ).rejects.toMatchObject({ status: 400 });
    await manageIllustration(
      admin,
      { op: 'update', id: 'daftar-section-team', status: 'archived' },
      now,
    );
    const art = (await artFor(['daftar']))!;
    expect(sectionArt(art.items, 'daftar', 'team')).toBeUndefined();
    heroes = heroChoices(art.items, 'daftar').map(heroKey);
    expect(heroes).toEqual(['girl', 'boy', 'neutral']);
    await expect(
      manageIllustration(admin, { op: 'default', skin: 'daftar', hero: 'yoq' }, now),
    ).rejects.toMatchObject({
      status: 400,
    });
  });
});

describe('talaba: bosh sahifa rasmi va ko‘rsatma (hisobga yoziladi)', () => {
  it('modul yopiq, Premium yo‘q yoki asl dizayn — saqlanmaydi', async () => {
    await expect(setHomeArt(ali, { hero: 'girl' }, now)).rejects.toMatchObject({
      code: 'MODULE_DISABLED',
    });
    await setSkinConfig(admin, { mode: 'all' }, now);
    await expect(setHomeArt(ali, { hero: 'girl' }, now)).rejects.toMatchObject({ status: 403 });
    await managePremium(
      admin,
      { op: 'grant', uid: ali.id, name: ali.name, group: ali.classId, days: 30 },
      now,
    );
    // Premium bor, lekin Daftar qo'llanmagan
    await expect(setHomeArt(ali, { hero: 'girl' }, now)).rejects.toMatchObject({ status: 403 });
    // xodim Premium emas
    await expect(setHomeArt(teacher, { hint: true }, now)).rejects.toMatchObject({ status: 403 });
    // kill switch: hammasi yopiq
    await setSkin(ali, { skin: 'daftar' }, now);
    process.env.UNISTAY_MODULES = '-skins';
    await expect(setHomeArt(ali, { hero: 'girl' }, now)).rejects.toMatchObject({
      code: 'MODULE_DISABLED',
    });
  });

  it('tanlov faqat o‘z hisobiga, dizayn tanlovi va muddati o‘zgarmaydi; ko‘rsatma bir marta', async () => {
    await subscriber(ali);
    await subscriber(vali);
    const before = await siteGet<{ at: number; since: number }>('skinChoice/sinov_ali');
    expect((await skinView(ali, now)).hint).toBe(true);
    let v = await setHomeArt(ali, { hero: 'neutral', hint: true }, now + DAY);
    expect(v).toMatchObject({ hero: 'neutral', hint: false, skin: 'daftar' });
    const after = await siteGet<Record<string, unknown>>('skinChoice/sinov_ali');
    expect(after).toMatchObject({
      skin: 'daftar',
      hero: 'neutral',
      heroBy: 'manual',
      heroAt: now + DAY,
      hint: now + DAY,
    });
    expect(after?.at).toBe(before?.at);
    expect(after?.since).toBe(before?.since);
    // boshqa talaba ta'sirlanmaydi
    expect(await skinView(vali, now)).toMatchObject({ hero: null, hint: true });
    // mijoz boshqa hisob yoki maydon yubora olmaydi
    await expect(setHomeArt(ali, { hero: 'girl', uid: 'sinov_vali' }, now)).rejects.toThrow();
    await expect(setHomeArt(ali, { hero: '/etc/passwd' }, now)).rejects.toMatchObject({
      status: 400,
    });
    // 06 dagi fayl yo'li ham qabul qilinadi
    v = await setHomeArt(ali, { hero: '/skins/daftar/hero-girl.webp' }, now);
    expect(v.hero).toBe('girl');
    // asl dizaynga qaytdi — rasm tanlovi saqlanadi, Daftar'ga qaytganda o'sha
    await setSkin(ali, { skin: 'asl' }, now);
    expect(await siteGet('skinChoice/sinov_ali/hero')).toBe('girl');
    expect((await setSkin(ali, { skin: 'daftar' }, now)).hero).toBe('girl');
  });

  it('dizayn rasmlari faqat ko‘ra oladiganga yuboriladi (Premium fayllari oldindan yuklanmaydi)', async () => {
    await setSkinConfig(admin, { mode: 'all' }, now);
    expect((await skinView(ali, now)).art?.items ?? []).toHaveLength(0);
    await managePremium(
      admin,
      { op: 'grant', uid: ali.id, name: ali.name, group: ali.classId, days: 30 },
      now,
    );
    const items = (await skinView(ali, now)).art!.items;
    expect(items).toHaveLength(23);
    expect(items.every((x) => x.status === 'active')).toBe(true);
    expect(mediaUrl('il-abcdefgh')).toBe('/api/site/img/il-abcdefgh');
  });
});
