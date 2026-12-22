import { expect } from 'vitest';
import { cmsHistory, cmsState, manageContent } from '../lib/server/cms/service';
import { currentLive } from '../lib/server/cms/live';
import { mediaList, uploadMedia } from '../lib/server/cms/media';
import { manageThemes, themesState } from '../lib/server/cms/themes';
import { readMedia } from '../lib/server/media-files';
import { setSkin, skinView } from '../lib/server/skins';
import { BASE_SPEC } from '../lib/cms/theme';
import { T0, chief, draft, image, png, publishAll, student, text } from './cms-scenarios';

/* ♻️ Zaxiradan tiklash sinovi uchun umumiy ma'lumot va solishtirish: demo (JSON zaxira) va PostgreSQL (shifrlangan
   arxiv) uchun bir xil. Hammasi sun'iy. */
const DAY = 86_400_000;
export async function fillContent(now = T0) {
  await manageContent(chief, { op: 'mode', mode: 'all' }, now);
  // matn: ikki versiya nashr qilingan, uchinchisi — qoralama
  const label = text('menu.library.label');
  await draft(chief, label, 'Kitoblar javoni', 0, now);
  await publishAll(chief, now);
  await draft(chief, label, 'Kitob olami', 0, now + 1);
  await publishAll(chief, now + 1);
  await draft(chief, text('notify.video.text'), 'Hali nashr qilinmagan salom', 0, now + 2);
  // rasmlar: logotip va kutubxonada turgan ikkinchi rasm (ikki versiyali)
  const logo = (
    await uploadMedia(chief, { name: 'Sinov logotipi', cat: 'logo' }, await png(900, 300), now)
  ).item;
  const cover = (
    await uploadMedia(chief, { name: 'Muqova', cat: 'course' }, await png(960, 640, 30), now)
  ).item;
  await uploadMedia(chief, { id: cover.id }, await png(960, 640, 60), now + 1);
  await draft(chief, image('brand.logo.main'), { media: logo.id }, 0, now + 3);
  const s = await cmsState(chief);
  await manageContent(
    chief,
    {
      op: 'publish',
      ids: s.drafts.filter((d) => d.kind === 'image').map((d) => ({ id: d.id, v: d.v, base: 0 })),
    },
    now + 3,
  );
  // dizayn: ikki versiya, rang, shrift va tugma shakli o'zgargan
  const made = (await manageThemes(
    chief,
    { op: 'theme.create', from: 'asl', name: 'Kuzgi' },
    now,
  )) as {
    theme: { id: string; v: number };
  };
  const spec = structuredClone(BASE_SPEC.asl);
  spec.colors.light.page = '#f7efe0';
  spec.fonts.h1.font = 'nunito';
  spec.shape.buttonShape = 'pill';
  const save = async (v: number, body: object) =>
    (
      (await manageThemes(chief, { op: 'theme.save', id: made.theme.id, v, ...body }, now)) as {
        theme: { v: number };
      }
    ).theme.v;
  const publish = async (v: number) =>
    (
      (await manageThemes(chief, { op: 'theme.publish', id: made.theme.id, v }, now)) as {
        theme: { v: number };
      }
    ).theme.v;
  let v = await publish(await save(made.theme.v, { access: { mode: 'all' } }));
  v = await publish(await save(v, { spec }));
  const next = structuredClone(spec);
  next.colors.light.page = '#fff8ec';
  await save(v, { spec: next }); // nashr qilinmagan qoralama rang
  await manageThemes(
    chief,
    {
      op: 'plan.save',
      v: 0,
      title: 'Hosil bayrami',
      design: made.theme.id,
      start: now + 30 * DAY,
      end: now + 33 * DAY,
      audience: 'students',
      mode: 'offer',
      banner: { uz: 'Hosil bayrami muborak!' },
      art: null,
      on: true,
    },
    now,
  );
  // foydalanuvchining shaxsiy tanlovi
  await setSkin(student, { skin: made.theme.id }, now + 5);
  return { theme: made.theme.id, logo: logo.id, cover: cover.id };
}
const pack = (b: Buffer | undefined) => b?.toString('base64') || '';
/** Tiklangandan keyin bir xil bo'lishi shart bo'lgan hamma narsa. */
export async function contentPicture() {
  const media = (await mediaList(chief, {})).items;
  const files: Record<string, string> = {};
  for (const m of media)
    for (const src of [m.src, m.small, m.thumb].filter(Boolean) as string[]) {
      const key = /\/img\/([^?]+)/.exec(src)![1];
      files[key] = pack((await readMedia(key))?.bytes);
    }
  const state = await cmsState(chief);
  const view = await skinView(student, T0 + 10);
  return {
    state: { cfg: state.cfg, items: state.items, drafts: state.drafts },
    live: await currentLive(),
    themes: await themesState(chief),
    media,
    files,
    history: (await cmsHistory(chief, {})).rows,
    choice: { choice: view.choice, design: view.design?.name, colors: view.design?.spec.colors },
  };
}
export type Picture = Awaited<ReturnType<typeof contentPicture>>;
/** Zaxiralangan ma'lumot kutilganidek to'liqmi (bo'sh narsalar solishtirilib qolmasin). */
export function expectFull(p: Picture) {
  expect(p.live.layers['*'].texts.uz!['menu.library.label']).toBe('Kitob olami');
  expect(p.live.layers['*'].images['brand.logo.main']).toBeTruthy();
  expect(p.state.drafts.map((d) => d.value)).toEqual(['Hali nashr qilinmagan salom']);
  expect(p.media).toHaveLength(2);
  expect(Object.values(p.files).length).toBeGreaterThanOrEqual(6);
  expect(Object.values(p.files).every((x) => x.length > 100)).toBe(true);
  const t = p.themes.themes.find((x) => x.name === 'Kuzgi')!;
  expect(t.versions).toHaveLength(2);
  expect(t.dirty).toBe(true);
  expect(t.spec.colors.light.page).toBe('#fff8ec');
  expect(p.themes.plans.map((x) => x.title)).toEqual(['Hosil bayrami']);
  expect(p.history.length).toBeGreaterThanOrEqual(6);
  expect(p.choice).toMatchObject({ design: 'Kuzgi' });
  expect(p.choice.colors?.light.page).toBe('#f7efe0');
}
/** Tiklangan saytda ish davom etadi: matnning oldingi versiyasi, dizaynning birinchi versiyasi qaytariladi. */
export async function worksAfterRestore(now = T0 + DAY) {
  const past = (await cmsHistory(chief, { key: 'menu.library.label' })).rows;
  const item = (await cmsState(chief)).items.find((x) => x.key === 'menu.library.label')!;
  await manageContent(chief, { op: 'restore', h: past[0].id, side: 'old', base: item.v }, now);
  expect((await currentLive()).layers['*'].texts.uz!['menu.library.label']).toBe('Kitoblar javoni');
  const t = (await themesState(chief)).themes.find((x) => x.name === 'Kuzgi')!;
  await manageThemes(chief, { op: 'theme.restore', id: t.id, v: t.v, n: 1 }, now);
  const back = (await themesState(chief)).themes.find((x) => x.id === t.id)!;
  expect(back.versions).toHaveLength(3);
  expect(back.spec.colors.light.page).toBe(BASE_SPEC.asl.colors.light.page);
}
