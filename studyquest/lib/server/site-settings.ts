import 'server-only';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, check } from './auth';
import { siteContent, siteGet, siteImageRemoval, siteUpdate } from './site-content';
import {
  BRAND_IMAGES,
  DEFAULT_SETTINGS,
  HEX_COLOR,
  HOME_SECTIONS,
  normalizeBrand,
  normalizeHome,
  type SiteSettings,
} from '../site-settings';

/* 🏷 Brending va bosh sahifa tartibi — asl bazadagi site/settings (faqat server o'qiydi va yozadi).
   Logotip va belgi baytlari saytdagi rasm almashtirish tizimida (site/images, site/blob) saqlanadi.
   Sahifalar har so'rovda bazani o'qimasligi uchun natija 30 soniya xotirada turadi. */

const TTL = 30_000;
let cache: { at: number; value: SiteSettings } | null = null;

export function clearSiteSettingsCache() {
  cache = null;
}

/** Bazadan to'g'ridan-to'g'ri (administrator oynasi uchun). */
export async function freshSiteSettings(): Promise<SiteSettings> {
  const [raw, content] = await Promise.all([
    siteGet<{ brand?: Record<string, unknown>; home?: unknown }>('settings'),
    siteContent(),
  ]);
  const value: SiteSettings = {
    brand: normalizeBrand({
      ...(raw?.brand || {}),
      logo: content.images[BRAND_IMAGES.logo] || '',
      icon: content.images[BRAND_IMAGES.icon] || '',
    }),
    home: normalizeHome(raw?.home),
  };
  cache = { at: Date.now(), value };
  return value;
}

/** Sahifa sarlavhasi, ilova belgisi va bosh sahifa uchun: baza ulanmagan yoki javob kechiksa — standart qiymatlar. */
export async function siteSettings(): Promise<SiteSettings> {
  if (cache && Date.now() - cache.at < TTL) return cache.value;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      freshSiteSettings(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), 3000);
      }),
    ]);
  } catch {
    return cache?.value || DEFAULT_SETTINGS;
  } finally {
    clearTimeout(timer);
  }
}

/** Oq matn asosiy rang ustida o'qiladimi (WCAG kontrasti kamida 4.5). */
export function readableOnWhite(hex: string) {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (lum + 0.05) >= 4.5;
}

const sectionIds = HOME_SECTIONS.map((s) => s.id) as [string, ...string[]];
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('brand'),
      name: z.string().trim().min(1).max(40),
      shortName: z.string().trim().min(1).max(20),
      title: z.string().trim().min(1).max(70),
      description: z.string().trim().max(200),
      accent: z.string().regex(HEX_COLOR, 'Rang #RRGGBB ko‘rinishida bo‘lsin.'),
    })
    .strict(),
  z
    .object({
      op: z.literal('home'),
      sections: z
        .array(z.object({ id: z.enum(sectionIds), on: z.boolean() }).strict())
        .max(HOME_SECTIONS.length),
    })
    .strict(),
  z.object({ op: z.literal('removeImage'), kind: z.enum(['logo', 'icon']) }).strict(),
  z.object({ op: z.literal('reset') }).strict(),
]);

/** Administrator: brendni saqlash, bosh sahifa bo'limlarini yoqish/o'chirish va tartiblash. */
export async function manageSiteSettings(a: Actor, raw: unknown) {
  administrator(a);
  const p = input.parse(raw);
  if (p.op === 'brand') {
    check(
      readableOnWhite(p.accent),
      400,
      'Bu rang juda och: oq yozuv ustida o‘qilmaydi. To‘qroq rang tanlang.',
    );
    const { op: _op, ...brand } = p;
    await siteUpdate({ 'settings/brand': { ...brand, accent: brand.accent.toLowerCase() } });
  } else if (p.op === 'home') {
    await siteUpdate({ 'settings/home': normalizeHome(p.sections) });
  } else if (p.op === 'removeImage') {
    await siteUpdate(siteImageRemoval(BRAND_IMAGES[p.kind]));
  } else {
    await siteUpdate({ 'settings/brand': null, 'settings/home': null });
  }
  clearSiteSettingsCache();
  return freshSiteSettings();
}
