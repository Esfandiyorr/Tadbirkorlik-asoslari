import { expect, type APIRequestContext, type Page } from '@playwright/test';

/* 🎨 «Dizayn va kontent» studiyasi va vizual muharrir sinovlaridagi umumiy qadamlar (faqat demo, sun'iy ma'lumot). */
export const BASE = 'http://127.0.0.1:3200';

/** Studiyaning bitta bo'limini tugmalar orqali ochadi (qaysi bo'limda qolgani eslab qolingan bo'lishi mumkin). */
export async function openStudio(page: Page, part: string) {
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  const studio = page.locator('.studio'),
    card = page.locator('.bo-card-btn').filter({ hasText: 'Dizayn va kontent' }),
    back = page.getByRole('button', { name: 'Barcha bo‘limlar', exact: true });
  await expect(studio.or(card).or(back).first()).toBeVisible();
  // boshqa bo'lim (masalan, Xizmatlar) ochiq qolgan
  if (!(await studio.isVisible()) && (await back.isVisible())) await back.click();
  await expect(studio.or(card).first()).toBeVisible();
  if (!(await studio.isVisible())) await card.click();
  const jump = studio.locator('.st-head select'),
    all = studio.locator('.st-fold > summary').filter({ hasText: 'Studiyaning hamma bo‘limlari' });
  await expect(jump.or(all).first()).toBeVisible();
  if (await jump.isVisible()) await jump.selectOption({ label: part });
  else {
    await all.click();
    await studio.locator('.st-parts button').filter({ hasText: part }).click();
  }
  await expect(studio.locator('.st-head h3')).toHaveText(part);
  return studio;
}
/** Yig'ilgan ro'yxatni ochadi. */
export async function unfold(root: ReturnType<Page['locator']>, name: string) {
  const box = root.locator('details').filter({ has: root.page().getByText(name, { exact: true }) });
  if (!(await box.evaluate((d) => (d as HTMLDetailsElement).open)))
    await box.locator('summary').first().click();
  return box;
}

type Ref = { kind: string; key: string; lang: string; design: string };
type State = {
  items: (Ref & { v: number; value: unknown })[];
  drafts: (Ref & { id: string; v: number; value: unknown })[];
  legacy: { o: string }[];
  cfg: { mode: string };
};
type Themes = {
  builtins: { id: string; name: string }[];
  themes: { id: string; name: string; v: number; status: string }[];
  plans: { id: string; v: number }[];
};
export async function cms<T = Record<string, unknown>>(
  api: APIRequestContext,
  data: Record<string, unknown>,
): Promise<T> {
  const r = await api.post('/api/cms', { data, headers: { origin: BASE } });
  expect(r.ok(), `${data.op}: ${r.ok() ? '' : await r.text()}`).toBe(true);
  return (await r.json()) as T;
}
export const cmsState = async (api: APIRequestContext) =>
  (await (await api.get('/api/cms?view=state')).json()) as State;
export const cmsThemes = async (api: APIRequestContext) =>
  (await (await api.get('/api/cms?view=themes')).json()) as Themes;

/** Boshqa sinovlarga ta'sir qolmasin: nashrlar asl holiga, dizaynlar arxivga, rejalar o'chadi, yopiq sinov rejimi. */
export async function cmsReset(api: APIRequestContext) {
  await api.post('/api/auth/demo', { data: { id: 'demo-admin' } });
  const s = await cmsState(api),
    t = await cmsThemes(api);
  if (s.drafts.length)
    await cms(api, { op: 'drop', ids: s.drafts.map(({ id, v }) => ({ id, v })) });
  const items = s.items.filter((x) => x.value !== null);
  if (items.length)
    await cms(api, {
      op: 'reset',
      items: items.map(({ kind, key, lang, design, v }) => ({ kind, key, lang, design, base: v })),
    });
  for (const p of t.plans) await cms(api, { op: 'plan.delete', id: p.id, v: p.v });
  for (const x of t.themes)
    if (x.status !== 'archived')
      await cms(api, { op: 'theme.status', id: x.id, v: x.v, status: 'archived' });
  for (const x of s.legacy)
    await api.post('/api/platform', {
      data: { action: 'siteText', input: { op: 'remove', o: x.o } },
      headers: { origin: BASE },
    });
  if (s.cfg.mode !== 'test') await cms(api, { op: 'mode', mode: 'test' });
}

export const as = (page: Page, id: string) => page.request.post('/api/auth/demo', { data: { id } });
/** Alohida foydalanuvchi oynasi (o'z cookie va keshi bilan). */
export async function person(page: Page, id: string, phone = false) {
  const c = await page
    .context()
    .browser()!
    .newContext({
      baseURL: BASE,
      ...(phone
        ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }
        : { viewport: { width: 1366, height: 900 } }),
    });
  if (id) await c.request.post('/api/auth/demo', { data: { id } });
  return c.newPage();
}
export const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
