import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { managePremium } from '../lib/server/premium';
import { MemoryRepository } from '../lib/server/repository';
import { resetSiteMemory } from '../lib/server/site-content';
import { designPreview, setHomeArt, setSkin, setSkinConfig, skinView } from '../lib/server/skins';
import { manageContent } from '../lib/server/cms/service';
import { manageThemes, themesState } from '../lib/server/cms/themes';
import type { ThemeView } from '../lib/server/cms/themes';
import type { CmsPlan, ThemeAccess } from '../lib/cms/types';
import { chief, status, T0, who } from './cms-scenarios';

/* 🎨 10.3: yaratilgan dizaynlar va mavsumiy ko'rinish — kimga ochiqligi, tanlov, Premium tugashi. */
const DAY = 86_400_000;
const ali = who('talaba-ali');
const vali = who('talaba-vali', 'student', { classId: 'SN-202' });
const erkin = who('mustaqil-1', 'student', { classId: '', learnerType: 'independent' });
const ustoz = who('ustoz-1', 'teacher');
beforeEach(() => {
  process.env.STUDYQUEST_DEMO = 'true';
  delete process.env.UNISTAY_MODULES;
  resetSiteMemory();
  delete (globalThis as { __sqCmsLive?: unknown }).__sqCmsLive;
  (globalThis as { studyquestRepository?: unknown }).studyquestRepository = Promise.resolve(
    new MemoryRepository(),
  );
});
afterEach(() => {
  delete process.env.UNISTAY_MODULES;
  delete (globalThis as { studyquestRepository?: unknown }).studyquestRepository;
});
const act = (x: object, now = T0) =>
  manageThemes(chief, x, now) as Promise<{ theme: ThemeView; plan: CmsPlan }>;
async function design(name: string, access: ThemeAccess, from = 'daftar') {
  let { theme } = await act({ op: 'theme.create', from, name });
  ({ theme } = await act({ op: 'theme.save', id: theme.id, v: theme.v, access }));
  ({ theme } = await act({ op: 'theme.publish', id: theme.id, v: theme.v }));
  return theme;
}
const open = (mode = 'all') => manageContent(chief, { op: 'mode', mode }, T0);
const premium = (a: Actor, days: number, now = T0) =>
  managePremium(chief, { op: 'grant', uid: a.id, name: a.name, group: a.classId, days }, now);
const plan = (p: Partial<CmsPlan>, now = T0) =>
  act(
    {
      op: 'plan.save',
      v: 0,
      title: 'Navro‘z',
      design: 'daftar',
      start: T0 + DAY,
      end: T0 + 6 * DAY,
      audience: 'all',
      mode: 'default',
      banner: {},
      art: null,
      on: true,
      ...p,
    },
    now,
  );

describe('dizayn ruxsati', () => {
  it('yopiq sinovda faqat vakolatli xodim ko‘radi; hammaga ochilganda — qoidasi bo‘yicha', async () => {
    const free = await design('Bepul', { mode: 'all' }, 'asl');
    expect(await skinView(ali, T0)).toMatchObject({ module: false, designs: [], design: null });
    await expect(setSkin(ali, { skin: free.id }, T0)).rejects.toMatchObject(status(404));
    expect((await skinView(chief, T0)).designs.map((x) => x.name)).toEqual(['Bepul']);
    await open();
    const v = await skinView(ali, T0);
    expect(v).toMatchObject({ module: true, open: false, choice: 'asl', design: null });
    // yangi dizayn hech kimga majburan qo'yilmaydi
    expect(v.designs).toHaveLength(1);
    expect(await setSkin(ali, { skin: free.id }, T0)).toMatchObject({
      choice: free.id,
      skin: 'asl',
      design: { id: free.id, n: 1 },
    });
    // boshqa qurilma — server holati bir xil; standart dizaynga qaytish har doim mumkin
    expect((await skinView({ ...ali }, T0 + 1)).design!.id).toBe(free.id);
    expect((await themesState(chief)).themes[0].users).toBe(1);
    expect(await setSkin(ali, { skin: 'asl' }, T0 + 2)).toMatchObject({
      choice: 'asl',
      design: null,
    });
    // vaqtincha o'chirilsa — tanlaganlar standart dizaynga qaytadi, tanlovi saqlanadi
    await setSkin(ali, { skin: free.id }, T0 + 3);
    const off = await act({ op: 'theme.status', id: free.id, v: free.v, status: 'off' });
    expect(await skinView(ali, T0 + 4)).toMatchObject({ choice: 'asl', design: null });
    await act({ op: 'theme.status', id: free.id, v: off.theme.v, status: 'published' });
    expect((await skinView(ali, T0 + 5)).design!.id).toBe(free.id);
  });

  it('Premium dizayn: obunasiz — rad; tugasa — standart; yangi obunada tanlovni qayta yoqish mumkin', async () => {
    const t = await design('Premium bahor', { mode: 'premium' });
    await open();
    expect((await skinView(ali, T0)).designs).toEqual([]);
    await expect(setSkin(ali, { skin: t.id }, T0)).rejects.toMatchObject(status(403));
    await expect(designPreview(ali, t.id, T0)).rejects.toMatchObject(status(403));
    await premium(ali, 30);
    // obuna sotib olgan odamga dizayn o'zi qo'yilmaydi
    expect(await skinView(ali, T0)).toMatchObject({ choice: 'asl', design: null });
    expect((await designPreview(ali, t.id, T0)).spec.base).toBe('daftar');
    const on = await setSkin(ali, { skin: t.id }, T0);
    expect(on).toMatchObject({ skin: 'daftar', design: { id: t.id } });
    expect(on.art!.items.length).toBeGreaterThan(0);
    const over = T0 + 31 * DAY;
    expect(await skinView(ali, over)).toMatchObject({ skin: 'asl', choice: 'asl', design: null });
    await premium(ali, 30, over);
    expect(await skinView(ali, over)).toMatchObject({ design: null, renew: true, renewId: t.id });
    expect((await setSkin(ali, { skin: t.id }, over)).design!.id).toBe(t.id);
  });

  it('sinov guruhi va muddatli dizayn', async () => {
    const pilot = await design('Sinov', { mode: 'pilot', groups: ['SN-101'] });
    const term = await design('Haftalik', { mode: 'period', from: T0 + DAY, to: T0 + 3 * DAY });
    await open();
    const names = async (a: Actor, now: number) =>
      (await skinView(a, now)).designs.map((x) => x.name).sort();
    expect(await names(ali, T0)).toEqual(['Sinov']);
    expect(await names(vali, T0)).toEqual([]);
    expect(await names(vali, T0 + 2 * DAY)).toEqual(['Haftalik']);
    await setSkin(vali, { skin: term.id }, T0 + 2 * DAY);
    expect(await skinView(vali, T0 + 3 * DAY)).toMatchObject({ choice: 'asl', design: null });
    await expect(setSkin(vali, { skin: pilot.id }, T0)).rejects.toMatchObject(status(403));
  });

  it('server sozlamasi (UNISTAY_MODULES=-cms yoki -skins) darhol standart dizaynga qaytaradi', async () => {
    const t = await design('Bepul', { mode: 'all' });
    await open();
    await setSkin(ali, { skin: t.id }, T0);
    for (const m of ['-cms', '-skins']) {
      process.env.UNISTAY_MODULES = m;
      expect(await skinView(ali, T0)).toMatchObject({ skin: 'asl', design: null, designs: [] });
    }
    delete process.env.UNISTAY_MODULES;
    expect((await skinView(ali, T0)).design!.id).toBe(t.id);
    // «xavfsiz ko'rinish» tugmasi ham shunday
    await open('off');
    expect(await skinView(ali, T0)).toMatchObject({ skin: 'asl', design: null });
    expect(await skinView(chief, T0)).toMatchObject({ design: null, designs: [] });
  });
});

describe('mavsumiy ko‘rinish', () => {
  it('vaqtida yoqiladi, tugaganda oldingi dizayn qaytadi; shaxsiy tanlov ustun va yo‘qolmaydi', async () => {
    const mine = await design('Shaxsiy', { mode: 'all' }, 'asl');
    await open();
    await plan({});
    await setSkin(vali, { skin: mine.id }, T0);
    const mid = T0 + 2 * DAY,
      end = T0 + 6 * DAY;
    expect(await skinView(ali, T0)).toMatchObject({ skin: 'asl', season: null });
    // tanlovi yo'q — mavsumiy ko'rinish; Premium bo'lmasa ham rasmlari beriladi
    const v = await skinView(ali, mid);
    expect(v).toMatchObject({ skin: 'daftar', season: { title: 'Navro‘z', on: true } });
    expect(v.art!.items.length).toBeGreaterThan(0);
    expect(await skinView(ali, end)).toMatchObject({ skin: 'asl', season: null });
    // o'zi dizayn tanlagan odamga majburan qo'yilmaydi, xohlasa yoqadi
    expect(await skinView(vali, mid)).toMatchObject({
      design: { id: mine.id },
      season: { on: false },
    });
    const id = v.season!.id;
    expect(await setHomeArt(vali, { season: { id, on: true } }, mid)).toMatchObject({
      skin: 'daftar',
      choice: mine.id,
      season: { on: true },
    });
    expect((await skinView(vali, end)).design!.id).toBe(mine.id);
    // o'chirib qo'yish
    expect(await setHomeArt(ali, { season: { id, on: false } }, mid)).toMatchObject({
      skin: 'asl',
    });
    await expect(setHomeArt(ali, { season: { id, on: true } }, end)).rejects.toMatchObject(
      status(404),
    );
  });

  it('ixtiyoriy reja o‘zi yoqilmaydi; auditoriya hisobga olinadi', async () => {
    await open();
    await plan({ mode: 'offer', audience: 'independent' });
    const mid = T0 + 2 * DAY;
    expect((await skinView(ali, mid)).season).toBeNull();
    expect((await skinView(ustoz, mid)).season).toBeNull();
    const v = await skinView(erkin, mid);
    expect(v).toMatchObject({ skin: 'asl', season: { on: false, mode: 'offer' } });
    // hali Daftar moduli yopiq bo'lsa ham reja davrida yoqsa bo'ladi
    expect(await setHomeArt(erkin, { season: { id: v.season!.id, on: true } }, mid)).toMatchObject({
      skin: 'daftar',
    });
    // Daftar moduli hammaga ochilganda ham tanlov qoidalari buzilmaydi
    await setSkinConfig(chief, { mode: 'all', groups: [] }, T0);
    await expect(setSkin(erkin, { skin: 'daftar' }, mid)).rejects.toMatchObject(status(403));
  });
});
