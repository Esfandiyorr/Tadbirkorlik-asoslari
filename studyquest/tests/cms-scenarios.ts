import sharp from 'sharp';
import { expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { cmsHistory, cmsState, manageContent } from '../lib/server/cms/service';
import { manageMedia, mediaList, uploadMedia } from '../lib/server/cms/media';
import { exportTheme, manageThemes, themesState } from '../lib/server/cms/themes';
import { currentLive, publicLive } from '../lib/server/cms/live';
import { readMedia } from '../lib/server/media-files';
import { siteUpdate, contentKey } from '../lib/server/site-content';
import { itemId, type CmsDraft, type CmsPlan, type ItemRef } from '../lib/cms/types';
import { cmsStore } from '../lib/server/cms/store';
import { linkedKeys, TEXTS, textDef } from '../lib/cms/registry';
import { BASE_SPEC, cleanBlocks } from '../lib/cms/theme';

/* 🧩 10.1–10.3 server sinovlari: bir xil ssenariylar demo (daraxt) va PostgreSQL omborida bajariladi.
   Hamma ism va rasm sun'iy. */
export const who = (id: string, role = 'student', extra: Partial<Actor> = {}) =>
  ({
    id,
    uid: id,
    role,
    name: id + ' ismi',
    classId: 'SN-101',
    learnerType: 'university',
    mfaReady: true,
    ...extra,
  }) as unknown as Actor;
export const chief = who('bosh', 'admin', { owner: true } as Partial<Actor>);
export const editor = who('muharrir', 'admin');
export const student = who('talaba-1');
export const T0 = Date.UTC(2026, 11, 1, 9, 0);

export const text = (key: string, design = '*', lang: ItemRef['lang'] = 'uz'): ItemRef => ({
  kind: 'text',
  key,
  lang,
  design,
});
export const image = (key: string, design = '*'): ItemRef => ({
  kind: 'image',
  key,
  lang: '*',
  design,
});
export const png = (width: number, height: number, r = 250) =>
  sharp({ create: { width, height, channels: 4, background: { r, g: 90, b: 160, alpha: 0.5 } } })
    .png()
    .toBuffer();
export const draft = (a: Actor, ref: ItemRef, value: unknown, expect = 0, now = T0) =>
  manageContent(a, { op: 'draft', items: [{ ...ref, value, expect }] }, now) as Promise<{
    saved: string[];
    conflicts: { id: string; draft: { v: number; value: unknown } | null }[];
  }>;
export async function publishAll(a: Actor, now = T0) {
  const s = await cmsState(a);
  const base = new Map(s.items.map((x) => [itemId(x), x.v]));
  return manageContent(
    a,
    {
      op: 'publish',
      ids: s.drafts.map((d) => ({ id: d.id, v: d.v, base: base.get(d.id) || 0 })),
    },
    now,
  ) as Promise<{ rev: number; count: number }>;
}
export const status = (s: number) => ({ status: s });
/** Saytda bir necha joyda ishlatilgan bir xil yozuv. */
const twin = (() => {
  const seen = new Map<string, string[]>();
  for (const x of TEXTS) seen.set(x.d[0], [...(seen.get(x.d[0]) || []), x.key]);
  return seen.get('Davom etish') || [...seen.values()].find((x) => x.length > 2)!;
})();

export function cmsScenarios() {
  it('bitta yozuv o‘zgaradi, xuddi shunday boshqa yozuvlar o‘z holicha qoladi', async () => {
    expect(twin.length).toBeGreaterThan(1);
    expect(linkedKeys(twin[0], 'uz')).toEqual(expect.arrayContaining(twin));
    await draft(editor, text(twin[0]), 'Darsni davom ettirish');
    // qoralama saytga chiqmaydi
    expect((await currentLive()).layers['*']).toBeUndefined();
    const r = await publishAll(chief);
    expect(r).toMatchObject({ count: 1 });
    const live = await currentLive();
    expect(live.layers['*'].texts.uz).toEqual({ [twin[0]]: 'Darsni davom ettirish' });
    expect(live.layers['*'].texts.ru).toBeUndefined();
    expect((await cmsState(chief)).drafts).toEqual([]);
  });

  it('oldingi versiya, standartga qaytarish va tarix: hech narsa o‘chmaydi', async () => {
    const key = twin[0],
      id = itemId(text(key));
    await draft(chief, text(key), 'Birinchi');
    await publishAll(chief, T0 + 1);
    await draft(chief, text(key), 'Ikkinchi');
    await publishAll(chief, T0 + 2);
    const h = await cmsHistory(chief, { key });
    expect(h.rows.map((x) => [x.old, x.new])).toEqual([
      ['Birinchi', 'Ikkinchi'],
      [{ none: true }, 'Birinchi'],
    ]);
    expect(h.rows[0]).toMatchObject({
      n: 'bosh ismi',
      page: textDef(key)!.p,
      lang: 'uz',
      design: '*',
    });
    const at = async () => (await cmsState(chief)).items.find((x) => itemId(x) === id);
    const v2 = (await at())!.v;
    await manageContent(chief, { op: 'restore', h: h.rows[0].id, side: 'old', base: v2 }, T0 + 3);
    expect((await at())!.value).toBe('Birinchi');
    // eskirgan ko'rinishdan tiklash rad etiladi
    await expect(
      manageContent(chief, { op: 'restore', h: h.rows[0].id, side: 'new', base: v2 }),
    ).rejects.toMatchObject({ status: 409, code: 'STALE' });
    await manageContent(
      chief,
      { op: 'reset', items: [{ ...text(key), base: (await at())!.v }] },
      T0 + 4,
    );
    expect(await at()).toBeUndefined();
    const all = await cmsHistory(chief, { key });
    expect(all.rows.map((x) => x.action)).toEqual(['reset', 'restore', 'publish', 'publish']);
  });

  it('noto‘g‘ri matn, noma’lum kalit va yo‘qolgan o‘zgaruvchi rad etiladi; HTML oddiy matn', async () => {
    const withVar = TEXTS.find((x) => x.d[0].includes('{name}') || x.d[0].includes('{count}'))!;
    await expect(draft(chief, text(withVar.key), 'O‘zgaruvchisiz matn')).rejects.toMatchObject(
      status(400),
    );
    await expect(draft(chief, text(withVar.key), withVar.d[0] + ' {parol}')).rejects.toMatchObject(
      status(400),
    );
    await expect(draft(chief, text('yoq.bunday.kalit'), 'x')).rejects.toMatchObject(status(400));
    await expect(draft(chief, text(twin[0]), '   ')).rejects.toMatchObject(status(400));
    await expect(
      draft(chief, image('serverga.yoq'), { media: '/unistay-logo.png' }),
    ).rejects.toMatchObject(status(400));
    await expect(draft(chief, text(twin[0], 'd-yoqdizayn'), 'x')).rejects.toMatchObject(
      status(400),
    );
    // ko'rinmas belgilar olib tashlanadi, teg esa matn bo'lib qoladi (sahifada bajarilmaydi)
    await draft(chief, text(twin[0]), '<b>Davom</b>\u200B\uFEFF');
    expect((await cmsState(chief)).drafts[0].value).toBe('<b>Davom</b>');
  });

  it('ikki administrator parallel: birining matni ikkinchisinikini o‘chirmaydi', async () => {
    const [a, b] = twin;
    // turli elementlar — ikkalasi ham saqlanadi
    await Promise.all([draft(chief, text(a), 'A matn'), draft(editor, text(b), 'B matn')]);
    let s = await cmsState(chief);
    expect(s.drafts.map((x) => x.value).sort()).toEqual(['A matn', 'B matn']);
    // bitta element — ikkinchisi to'qnashuvni ko'radi, birinchisining matni joyida
    const r = await draft(editor, text(a), 'Boshqa matn', 0);
    expect(r.saved).toEqual([]);
    expect(r.conflicts[0].draft!.value).toBe('A matn');
    // ko'rib, ustiga yozishga rozi bo'lsa — yangi versiya bilan
    await draft(editor, text(a), 'Boshqa matn', r.conflicts[0].draft!.v);
    s = await cmsState(chief);
    const d = s.drafts.find((x) => x.key === a)!;
    expect(d).toMatchObject({ value: 'Boshqa matn', n: 'muharrir ismi' });
    // eski ko'rinishdan nashr — butunlay rad, hech narsa chiqmaydi
    await expect(
      manageContent(chief, {
        op: 'publish',
        ids: s.drafts.map((x) => ({ id: x.id, v: x.key === a ? x.v - 1 : x.v, base: 0 })),
      }),
    ).rejects.toMatchObject({ status: 409, code: 'STALE' });
    expect((await currentLive()).rev).toBe(0);
    // faqat tanlanganini nashr qilish
    await manageContent(chief, { op: 'publish', ids: [{ id: d.id, v: d.v, base: 0 }] });
    expect((await currentLive()).layers['*'].texts.uz).toEqual({ [a]: 'Boshqa matn' });
    expect((await cmsState(chief)).drafts.map((x) => x.key)).toEqual([b]);
  });

  it('vakolatlar: talaba kira olmaydi, administrator bosh administrator ruxsatisiz nashr qila olmaydi', async () => {
    for (const f of [
      () => cmsState(student),
      () => draft(student, text(twin[0]), 'x'),
      () => mediaList(student, {}),
      () => themesState(student),
    ])
      await expect(f()).rejects.toMatchObject(status(403));
    await draft(editor, text(twin[0]), 'Qoralama');
    await expect(publishAll(editor)).rejects.toMatchObject(status(403));
    await expect(manageContent(editor, { op: 'mode', mode: 'all' })).rejects.toMatchObject(
      status(403),
    );
    await expect(
      manageContent(editor, { op: 'perms', uid: 'muharrir', perms: ['view', 'publish'] }),
    ).rejects.toMatchObject(status(403));
    expect((await currentLive()).rev).toBe(0);
  });

  it('nashrni butunlay ortga qaytarish: keyin o‘zgargan element tegilmaydi', async () => {
    const [a, b] = twin;
    await draft(chief, text(a), 'A1');
    await draft(chief, text(b), 'B1');
    const first = await publishAll(chief, T0 + 1);
    await draft(chief, text(b), 'B2');
    await publishAll(chief, T0 + 2);
    const r = (await manageContent(chief, { op: 'rollback', rev: first.rev }, T0 + 3)) as {
      back: number;
      skipped: number;
    };
    expect(r).toMatchObject({ back: 1, skipped: 1 });
    expect((await currentLive()).layers['*'].texts.uz).toEqual({ [b]: 'B2' });
  });

  it('eski tahrirlar kalitlarga yo‘qotishsiz o‘tadi', async () => {
    const o = textDef(twin[0])!.d[0];
    await siteUpdate({ ['texts/' + contentKey('t', o)]: { o, n: 'Eski tahrir', at: T0, by: 'x' } });
    const s = await cmsState(chief);
    expect(s.legacy[0]).toMatchObject({ o, n: 'Eski tahrir' });
    expect(s.legacy[0].places.map((x) => x.key)).toEqual(expect.arrayContaining(twin));
    const r = (await manageContent(chief, { op: 'legacy' }, T0)) as { added: number };
    expect(r.added).toBe(s.legacy[0].places.length);
    await publishAll(chief, T0 + 1);
    expect((await currentLive()).layers['*'].texts.uz![twin[0]]).toBe('Eski tahrir');
    // standartga qaytarilganda eski tahrir qaytadan paydo bo'lmasligi uchun belgi qoladi
    const x = (await cmsState(chief)).items.find((i) => i.key === twin[0])!;
    await manageContent(chief, { op: 'reset', items: [{ ...text(twin[0]), base: x.v }] }, T0 + 2);
    expect((await currentLive()).layers['*'].texts.uz![twin[0]]).toBeNull();
  });

  it('rasm: bitta joydagi almashtirish boshqa joyga ta’sir qilmaydi; kutubxonadagi yangi versiya ham', async () => {
    const one = (
      await uploadMedia(chief, { name: 'Birinchi', cat: 'services' }, await png(900, 700), T0)
    ).item;
    const slots = [
      'visual.services.taqdimot',
      'visual.services.hujjat',
      'visual.library.kitob',
      'home.banner',
      'login.art',
    ];
    for (const s of slots) await draft(chief, image(s), { media: one.id });
    await publishAll(chief, T0 + 1);
    const two = (
      await uploadMedia(chief, { name: 'Ikkinchi', cat: 'services' }, await png(800, 640, 20), T0)
    ).item;
    await draft(chief, image(slots[0]), { media: two.id });
    await publishAll(chief, T0 + 2);
    const before = (await currentLive()).layers['*'].images;
    expect(before[slots[0]].src).toBe(two.src);
    for (const s of slots.slice(1)) expect(before[s].src).toBe(one.src);
    expect(before['home.banner'].small).toBe(one.small);
    await uploadMedia(chief, { id: one.id }, await png(640, 640, 90), T0 + 3);
    expect((await currentLive()).layers['*'].images).toEqual(before);
    const list = await mediaList(chief, { q: 'birin' });
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toMatchObject({ cur: 2 });
    expect(list.items[0].uses).toHaveLength(4);
    expect(list.items[0].versions.map((x) => x.n)).toEqual([2, 1]);
  });

  it('rasm qirqiladi, buriladi va shaffofligi saqlanadi; asl rasm o‘zgarmaydi', async () => {
    const m = (await uploadMedia(chief, { name: 'Asl', cat: 'boy' }, await png(1000, 500), T0))
      .item;
    await draft(chief, image('home.hero.boy', 'daftar'), {
      media: m.id,
      crop: { x: 0.1, y: 0.2, w: 0.5, h: 0.5 },
      turn: 90,
      focus: { x: 40, y: 10 },
      src: 'https://begona.example/x.png',
    });
    await publishAll(chief, T0);
    const img = (await currentLive()).layers.daftar.images['home.hero.boy'];
    expect(img.src).toMatch(/^\/api\/site\/img\/il-/);
    expect(img.src).not.toBe(m.src);
    // burilgandan keyin 500×1000, yarmi — 250×500
    expect([img.w, img.h, img.focus]).toEqual([250, 500, '40% 10%']);
    const file = await readMedia(img.src.split('/').pop()!);
    const meta = await sharp(file!.bytes).metadata();
    expect([meta.format, meta.hasAlpha, meta.width, meta.exif]).toEqual([
      'webp',
      true,
      250,
      undefined,
    ]);
    expect((await readMedia(m.src.split('/').pop()!))!.bytes.length).toBe(m.size);
  });

  it('takroriy rasm topiladi; ishlatilayotgan va tarixdagi rasm o‘chirilmaydi', async () => {
    const bytes = await png(700, 500, 33);
    const m = (await uploadMedia(chief, { name: 'Yagona', cat: 'banner' }, bytes, T0)).item;
    const again = await uploadMedia(chief, { name: 'Nusxa', cat: 'banner' }, bytes, T0);
    expect(again).toMatchObject({ duplicate: true, item: { id: m.id } });
    await expect(
      uploadMedia(chief, { name: 'svg' }, Buffer.from('<svg onload=alert(1)>')),
    ).rejects.toMatchObject(status(400));
    await draft(chief, image('home.banner'), { media: m.id });
    await expect(
      manageMedia(chief, { op: 'media.archive', id: m.id, v: m.v, on: true }),
    ).rejects.toMatchObject(status(409));
    await publishAll(chief, T0 + 1);
    const x = (await cmsState(chief)).items[0];
    await manageContent(
      chief,
      { op: 'reset', items: [{ ...image('home.banner'), base: x.v }] },
      T0 + 2,
    );
    const arch = await manageMedia(chief, { op: 'media.archive', id: m.id, v: m.v, on: true });
    await expect(
      manageMedia(chief, { op: 'media.delete', id: m.id, v: arch.item!.v }),
    ).rejects.toMatchObject(status(409));
    // hech qachon ishlatilmagan rasm arxivdan butunlay o'chadi
    const free = (await uploadMedia(chief, { name: 'Bo‘sh' }, await png(400, 300, 1), T0)).item;
    const f2 = await manageMedia(chief, { op: 'media.archive', id: free.id, v: free.v, on: true });
    await manageMedia(chief, { op: 'media.delete', id: free.id, v: f2.item!.v });
    expect(await readMedia(free.src.split('/').pop()!)).toBeNull();
    // administrator arxivlash huquqisiz
    await expect(
      manageMedia(editor, { op: 'media.archive', id: m.id, v: arch.item!.v, on: false }),
    ).rejects.toMatchObject(status(403));
  });

  it('dizayn: nusxa asl dizaynni o‘zgartirmaydi, o‘qib bo‘lmaydigan rang nashr qilinmaydi, versiya tiklanadi', async () => {
    await draft(chief, text(twin[0], 'daftar'), 'Daftardagi yozuv');
    await publishAll(chief, T0);
    let { theme } = (await manageThemes(
      chief,
      { op: 'theme.create', from: 'daftar', name: 'Bahor' },
      T0,
    )) as Themed;
    expect(theme).toMatchObject({
      status: 'draft',
      from: 'daftar',
      dirty: true,
      access: { mode: 'admin' },
    });
    expect(theme.spec).toEqual(BASE_SPEC.daftar);
    const spec = structuredClone(theme.spec);
    spec.colors.light.page = '#eaf7ea';
    spec.fonts.h1.font = 'lora';
    spec.shape.buttonShape = 'pill';
    spec.layout = {
      desktop: cleanBlocks({ order: ['arena', 'today'], hidden: ['services'] }),
      mobile: null,
    };
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.save', id: theme.id, v: theme.v, spec },
      T0,
    )) as Themed);
    // qoralama hali saytda yo'q
    expect((await currentLive()).themes).toEqual({});
    const bad = structuredClone(spec);
    bad.colors.light.text = '#e0eee0';
    const unreadable = (await manageThemes(
      chief,
      { op: 'theme.save', id: theme.id, v: theme.v, spec: bad },
      T0,
    )) as Themed;
    await expect(
      manageThemes(chief, { op: 'theme.publish', id: theme.id, v: unreadable.theme.v }),
    ).rejects.toMatchObject(status(400));
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.save', id: theme.id, v: unreadable.theme.v, spec, access: { mode: 'premium' } },
      T0,
    )) as Themed);
    await expect(
      manageThemes(editor, { op: 'theme.publish', id: theme.id, v: theme.v }),
    ).rejects.toMatchObject(status(403));
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.publish', id: theme.id, v: theme.v },
      T0,
    )) as Themed);
    let live = await currentLive();
    expect(live.themes[theme.id]).toMatchObject({
      name: 'Bahor',
      n: 1,
      access: { mode: 'premium' },
    });
    expect(live.themes[theme.id].spec.colors.light.page).toBe('#eaf7ea');
    expect(live.layers[theme.id].texts.uz![twin[0]]).toBe('Daftardagi yozuv');
    // yaratilgan dizayn hammaga ochiq javobga chiqmaydi
    expect(JSON.stringify(publicLive(live, T0))).not.toContain(theme.id);
    const next = structuredClone(spec);
    next.colors.light.page = '#ffffff';
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.save', id: theme.id, v: theme.v, spec: next },
      T0,
    )) as Themed);
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.publish', id: theme.id, v: theme.v },
      T0,
    )) as Themed);
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.restore', id: theme.id, v: theme.v, n: 1 },
      T0,
    )) as Themed);
    expect(theme.versions.map((x) => x.n)).toEqual([3, 2, 1]);
    live = await currentLive();
    expect(live.themes[theme.id]).toMatchObject({ n: 3 });
    expect(live.themes[theme.id].spec.colors.light.page).toBe('#eaf7ea');
    // eskirgan versiya bilan saqlash rad etiladi
    await expect(
      manageThemes(chief, { op: 'theme.save', id: theme.id, v: 1, name: 'Eski' }),
    ).rejects.toMatchObject(status(409));
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.status', id: theme.id, v: theme.v, status: 'off' },
      T0,
    )) as Themed);
    expect((await currentLive()).themes).toEqual({});
    expect((await currentLive()).layers[theme.id]).toBeUndefined();
    const s = await themesState(chief);
    expect(s.builtins.map((x) => x.id)).toEqual(['asl', 'daftar']);
    expect(s.builtins[1].spec).toEqual(BASE_SPEC.daftar);
  });

  it('eksport va import: qoralama bo‘lib ochiladi, xavfli yoki noma’lum tarkib rad etiladi', async () => {
    let { theme } = (await manageThemes(
      chief,
      { op: 'theme.create', from: 'asl', name: 'Navro‘z' },
      T0,
    )) as Themed;
    const m = (
      await uploadMedia(chief, { name: 'Lola', cat: 'holiday' }, await png(900, 600, 5), T0)
    ).item;
    ({ theme } = (await manageThemes(
      chief,
      { op: 'theme.save', id: theme.id, v: theme.v, cover: { media: m.id } },
      T0,
    )) as Themed);
    await draft(chief, text(twin[0], theme.id), 'Navro‘z muborak');
    await draft(chief, image('design.background', theme.id), {
      media: m.id,
      focus: { x: 10, y: 90 },
    });
    await publishAll(chief, T0);
    const pack = JSON.parse(JSON.stringify(await exportTheme(chief, theme.id)));
    expect(Object.keys(pack.files)).toHaveLength(1);
    expect(JSON.stringify(pack)).not.toMatch(/bosh|muharrir/);
    const r = (await manageThemes(chief, { op: 'theme.import', pack }, T0 + 5)) as Themed;
    expect(r.theme).toMatchObject({
      name: 'Navro‘z (2)',
      status: 'draft',
      versions: [],
      access: { mode: 'admin' },
    });
    expect(r.theme.spec).toEqual(theme.spec);
    const own = (await cmsState(chief)).items.filter((x) => x.design === r.theme.id);
    expect(own.map((x) => x.key).sort()).toEqual(['design.background', twin[0]].sort());
    expect((await currentLive()).themes).toEqual({});
    const broken = (f: (p: Record<string, never>) => void) => {
      const p = structuredClone(pack);
      f(p);
      return expect(manageThemes(chief, { op: 'theme.import', pack: p }));
    };
    await broken((p) => Object.assign(p, { script: 'alert(1)' })).rejects.toThrow();
    await broken((p) =>
      Object.assign((p.spec as { shape: object }).shape, { css: 'body{}' }),
    ).rejects.toMatchObject(status(400));
    await broken((p) => Object.assign(p.compat, { spec: 99 })).rejects.toMatchObject(status(409));
    await broken((p) =>
      Object.assign(Object.values(p.files)[0] as object, {
        data: Buffer.from('<svg/>').toString('base64'),
      }),
    ).rejects.toMatchObject(status(400));
    await broken((p) =>
      Object.assign(p.files, { ['a'.repeat(24)]: { name: 'x', data: 'AAAA' } }),
    ).rejects.toMatchObject(status(400));
    expect((await themesState(chief)).themes).toHaveLength(2);
  });

  it('mavsumiy reja: to‘qnashuv oldindan aytiladi, vaqti kelganda ochiladi va tugaganda yopiladi', async () => {
    const day = 86_400_000;
    const base = {
      op: 'plan.save',
      v: 0,
      title: 'Navro‘z',
      design: 'daftar',
      start: T0 + day,
      end: T0 + 6 * day,
      audience: 'all',
      mode: 'default',
      banner: { uz: 'Navro‘z muborak!' },
      art: null,
      on: true,
    };
    const { plan } = (await manageThemes(chief, base, T0)) as { plan: CmsPlan };
    const clash = (await manageThemes(
      chief,
      { ...base, title: 'Sumalak', start: T0 + 5 * day, end: T0 + 8 * day, audience: 'students' },
      T0,
    )) as { overlaps: { title: string }[] };
    expect(clash.overlaps.map((x) => x.title)).toEqual(['Navro‘z']);
    expect((await themesState(chief)).plans).toHaveLength(1);
    const live = await currentLive();
    expect(publicLive(live, T0).season).toBeUndefined();
    expect(publicLive(live, T0 + 2 * day).season).toMatchObject({
      design: 'daftar',
      banner: { uz: 'Navro‘z muborak!' },
    });
    expect(publicLive(live, T0 + 6 * day).season).toBeUndefined();
    await expect(
      manageThemes(chief, { ...base, id: plan.id, v: plan.v, end: base.start - 1 }, T0),
    ).rejects.toMatchObject(status(400));
    await manageThemes(chief, { ...base, id: plan.id, v: plan.v, on: false }, T0);
    expect(publicLive(await currentLive(), T0 + 2 * day).season).toBeUndefined();
  });

  it('nashr holati: yopiq sinov → hammaga → xavfsiz standart ko‘rinish', async () => {
    expect((await currentLive()).mode).toBe('test');
    await manageContent(chief, { op: 'mode', mode: 'all' }, T0);
    expect((await currentLive()).mode).toBe('all');
    await manageContent(chief, { op: 'mode', mode: 'off' }, T0);
    expect((await currentLive()).mode).toBe('off');
    expect((await cmsHistory(chief, { kind: 'config' })).rows.map((x) => x.new)).toEqual([
      'off',
      'all',
    ]);
  });

  it('yangi kod joylashtirilganda o‘zgarishlar yo‘qolmaydi; koddan olib tashlangan yozuv ishni to‘xtatmaydi', async () => {
    const label = text('menu.library.label');
    await draft(chief, label, 'Kitob olami');
    await publishAll(chief, T0);
    // bitta yozuv yangi versiyada umuman yo'q: nashr qilingani ham, qoralamasi ham bazada qolgan
    await cmsStore().tx((t) => {
      const old = { ...Object.values(t.items)[0], key: 'home.olib-tashlangan.text' };
      const id = itemId(old);
      t.items[id] = old;
      t.drafts[id] = { ...old, base: old.v } as unknown as CmsDraft;
      return { out: null };
    });
    const s = await cmsState(chief);
    expect(s.items.map((x) => x.key)).toContain('home.olib-tashlangan.text');
    await draft(chief, label, 'Kitoblar javoni');
    await expect(publishAll(chief, T0 + 1)).rejects.toMatchObject(status(409));
    const gone = (await cmsState(chief)).drafts.find((d) => d.key === 'home.olib-tashlangan.text')!;
    await manageContent(chief, { op: 'drop', ids: [{ id: gone.id, v: gone.v }] }, T0 + 1);
    await publishAll(chief, T0 + 1);
    expect((await currentLive()).layers['*'].texts.uz![label.key]).toBe('Kitoblar javoni');
    const left = (await cmsState(chief)).items.find((x) => x.key === 'home.olib-tashlangan.text')!;
    await manageContent(
      chief,
      { op: 'reset', items: [{ ...text(left.key), base: left.v }] },
      T0 + 2,
    );
    expect((await currentLive()).layers['*'].texts.uz![left.key]).toBeUndefined();
  });

  it('katta tarix sahifalab o‘qiladi', async () => {
    const items = TEXTS.filter((x) => !x.v && !/\{/.test(x.d[0]) && x.k !== 'button').slice(0, 95);
    await manageContent(
      chief,
      {
        op: 'draft',
        items: items.map((x) => ({ ...text(x.key), value: x.d[0] + ' +', expect: 0 })),
      },
      T0,
    );
    await publishAll(chief, T0);
    const seen = new Set<string>();
    let before = '',
      pages = 0;
    do {
      const p = await cmsHistory(chief, { before, kind: 'text' });
      p.rows.forEach((x) => seen.add(x.key));
      before = p.next;
      pages++;
    } while (before);
    expect([seen.size, pages]).toEqual([95, 3]);
  });
}
type Themed = { theme: Awaited<ReturnType<typeof themesState>>['themes'][number] };
