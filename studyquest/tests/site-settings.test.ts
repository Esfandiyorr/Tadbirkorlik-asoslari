import { beforeAll, beforeEach, expect, it } from 'vitest';
import type { Actor } from '../lib/types';
import { replaceSiteImage, resetSiteMemory } from '../lib/server/site-content';
import {
  clearSiteSettingsCache,
  freshSiteSettings,
  manageSiteSettings,
  readableOnWhite,
  siteSettings,
} from '../lib/server/site-settings';
import {
  BRAND_IMAGES,
  DEFAULT_BRAND,
  HOME_SECTIONS,
  normalizeBrand,
  normalizeHome,
} from '../lib/site-settings';
import { availableModules, mobileModules, moduleOf } from '../lib/modules';

/* 🏷 Brending va bosh sahifa tartibi: faqat administrator o'zgartiradi, noto'g'ri qiymatlar tozalanadi,
   standart holat — «Unistay» va #5264b5. Modullar ro'yxati: telefonda ko'pi bilan 5 ta, yopiq modul chiqmaydi. */
beforeAll(() => {
  process.env.STUDYQUEST_DEMO = 'true';
});
beforeEach(() => {
  resetSiteMemory();
  clearSiteSettingsCache();
});
const admin = { id: 'owner', role: 'admin', name: 'Administrator' } as unknown as Actor;
const teacher = { id: 'tc', role: 'teacher', name: 'Ustoz' } as unknown as Actor;
const brand = {
  op: 'brand',
  name: 'Talaba Hub',
  shortName: 'Hub',
  title: 'Talaba Hub — o‘qish',
  description: 'Qisqa tavsif',
  accent: '#2F6F5E',
};

it('starts from the current production brand', async () => {
  const s = await siteSettings();
  expect(s.brand).toEqual(DEFAULT_BRAND);
  expect(s.brand.name).toBe('Unistay');
  expect(s.home.map((h) => h.id)).toEqual(HOME_SECTIONS.map((h) => h.id));
});

it('lets only the administrator change the brand', async () => {
  await expect(manageSiteSettings(teacher, brand)).rejects.toMatchObject({ status: 403 });
  const s = await manageSiteSettings(admin, brand);
  expect(s.brand).toMatchObject({ name: 'Talaba Hub', shortName: 'Hub', accent: '#2f6f5e' });
  expect((await siteSettings()).brand.name).toBe('Talaba Hub');
});

it('rejects colours that white text cannot sit on and malformed input', async () => {
  await expect(manageSiteSettings(admin, { ...brand, accent: '#f4f4f4' })).rejects.toMatchObject({
    status: 400,
  });
  await expect(manageSiteSettings(admin, { ...brand, accent: 'red' })).rejects.toThrow();
  await expect(manageSiteSettings(admin, { ...brand, name: '' })).rejects.toThrow();
  await expect(manageSiteSettings(admin, { ...brand, extra: 1 })).rejects.toThrow();
  expect(readableOnWhite('#5264b5')).toBe(true);
  expect(readableOnWhite('#ffd400')).toBe(false);
});

it('saves the home section order and visibility, and resets to defaults', async () => {
  const order = HOME_SECTIONS.map((s) => ({ id: s.id, on: s.id !== 'reading' })).reverse();
  const s = await manageSiteSettings(admin, { op: 'home', sections: order });
  expect(s.home[0].id).toBe('arena');
  expect(s.home.find((h) => h.id === 'reading')?.on).toBe(false);
  await expect(
    manageSiteSettings(admin, { op: 'home', sections: [{ id: 'chat', on: true }] }),
  ).rejects.toThrow();
  const reset = await manageSiteSettings(admin, { op: 'reset' });
  expect(reset.brand).toEqual(DEFAULT_BRAND);
  expect(reset.home.every((h) => h.on)).toBe(true);
});

it('uses the uploaded logo and icon, and removes them on request', async () => {
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  );
  await replaceSiteImage(admin, BRAND_IMAGES.logo, png);
  const s = await freshSiteSettings();
  expect(s.brand.logo).toMatch(/^\/api\/site\/img\/[A-Za-z0-9-]+\?v=[a-z0-9]+$/);
  expect(s.brand.icon).toBe('');
  const removed = await manageSiteSettings(admin, { op: 'removeImage', kind: 'logo' });
  expect(removed.brand.logo).toBe('');
});

it('cleans stored values it does not recognise', () => {
  expect(
    normalizeBrand({ name: '  ', accent: 'blue', logo: 'https://evil.example/x.png' }),
  ).toEqual(DEFAULT_BRAND);
  const home = normalizeHome([
    { id: 'arena', on: false },
    { id: 'arena' },
    { id: 'jobs', on: true },
  ]);
  expect(home[0]).toEqual({ id: 'arena', on: false });
  expect(home).toHaveLength(HOME_SECTIONS.length);
  expect(home.some((h) => (h.id as string) === 'jobs')).toBe(false);
});

it('shows only live modules, at most five on the phone', () => {
  const all = availableModules({ closed: [], services: true }).map((m) => m.id);
  expect(all).toEqual(['home', 'courses', 'library', 'services', 'arena', 'profile']);
  // grantlar, do'kon va chegirmalar hali ochilmagan — bo'sh joy ko'rsatilmaydi
  expect(all).not.toContain('grants');
  const phone = mobileModules({ closed: [], services: true }).map((m) => m.id);
  expect(phone).toHaveLength(5);
  expect(phone[0]).toBe('home');
  expect(phone.at(-1)).toBe('profile');
  expect(phone).toEqual(['home', 'courses', 'services', 'library', 'profile']);
  const closed = availableModules({ closed: ['library', 'arena'], services: false }).map(
    (m) => m.id,
  );
  expect(closed).toEqual(['home', 'courses', 'profile']);
  expect(moduleOf('lesson')).toBe('courses');
  expect(moduleOf('badges')).toBe('profile');
});
