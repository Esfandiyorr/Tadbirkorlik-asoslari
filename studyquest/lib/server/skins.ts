import 'server-only';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, check } from './auth';
import { premiumKey, premiumPeriod } from './premium';
import { siteGet, siteUpdate } from './site-content';
import { artFor, illustrations } from './illustrations';
import { ModuleDisabled } from './unistay/mode';
import { DEFAULT_SKIN, SKINS, SKINS_VERSION, isSkin, skinOf } from '../skins';
import { heroChoices, heroKey, normalizeHero, type Illustration } from '../illustrations';
import { groupLimitKey } from '../student-limits';

/* 🎨 Dizayn tanlovi. site/skinChoice/<foydalanuvchi> = {skin, since, at, hero?, heroAt?, heroBy?, hint?}: tanlangan
   dizayn, u qaysi obuna davrida tanlangani (premium.since); bosh sahifa rasmi (07: boy | girl | neutral yoki
   kutubxonadagi rasm id — 06 dagi rasm yo'li ham o'qiladi), uni kim tanlagani (heroBy: 'manual' — foydalanuvchi
   o'zi; keyingi avtomatik tanlash buni almashtirmaydi) va «rasmni bosib turib suring» ko'rsatmasi ko'rilgani (hint).
   Rasm tanlovi dizayn tanlovidan alohida yoziladi: rasmni almashtirish dizayn tanlovi vaqtini (at) o'zgartirmaydi. Premium dizayn faqat shu davr davom etayotgan bo'lsa
   ko'rsatiladi: obuna uzluksiz uzaytirilsa — tanlov saqlanadi; tugasa yoki bekor qilinsa — asl dizayn (tanlov
   o'chirilmaydi); uzilishdan keyin qayta obuna bo'lsa — talaba Daftarni o'zi qayta yoqadi.
   site/skinConfig = {mode, groups, access, default, at, by}: modul holati — off (hammaga yopiq, standart), pilot
   (faqat tanlangan guruhlar), all (hammaga). access — kim foydalanadi: premium (faqat faol obunachi, standart) yoki
   all (administrator qarori bilan hamma, Premiumsiz ham). default — administrator foydalanuvchilarga ko'rsatadigan
   dizayn (standart: asl). U o'zgartirilib saqlanganda (defaultAt) hamma shu dizaynni ko'radi — oldingi tanlovlar
   ustidan; keyin har kim o'zi boshqasini tanlashi yoki asl dizaynga qaytishi mumkin. Xodimlarga qo'llanmaydi.
   Darhol ortga qaytarish: mode=off yoki UNISTAY_MODULES=-skins.
   Mijozdan foydalanuvchi id, rol, ruxsat yoki muddat qabul qilinmaydi — hammasi seansdan va bazadan. */

export type SkinChoice = {
  skin?: string;
  since?: number;
  at?: number;
  hero?: string;
  heroAt?: number;
  heroBy?: 'manual';
  hint?: number;
};
export type SkinMode = 'off' | 'pilot' | 'all';
export type SkinAccess = 'premium' | 'all';
export type SkinConfig = {
  mode: SkinMode;
  groups: string[];
  /** kim foydalanadi: faqat faol Premium obunachi yoki hamma (administrator qarori) */
  access: SkinAccess;
  /** administrator ko'rsatadigan dizayn */
  default: string;
  /** standart dizayn oxirgi marta o'zgartirilgan vaqt: undan oldingi tanlovlar o'rniga standart dizayn */
  defaultAt: number;
  at: number;
  by: string;
};
export type SkinView = {
  v: number;
  /** javob qaysi hisobniki — brauzer sahifa ochilishida so'rovni oldinroq yuboradi va shu bilan tekshiradi */
  uid: string;
  /** dizaynlar bo'limi shu foydalanuvchiga ko'rinadimi (xodim — rasmlarni tayyorlash uchun ko'rib chiqadi) */
  module: boolean;
  /** Premium dizaynni tanlab saqlash mumkinmi (modul ochiq va: faol Premium obunachi yoki administrator hammaga ochgan) */
  open: boolean;
  /** administrator Premium dizaynlarni hammaga (Premiumsiz) ochgan */
  free: boolean;
  premium: { active: boolean; until: number };
  staff: boolean;
  /** tanlash mumkin bo'lgan dizaynlar */
  skins: string[];
  /** amaldagi tanlov: o'zi saqlagani (amaldagi obuna davri uchun) yoki administrator belgilagan standart dizayn */
  choice: string;
  /** hozir ko'rsatiladigan dizayn */
  skin: string;
  /** tanlangan bosh sahifa rasmi: boy | girl | neutral | kutubxonadagi rasm id (null — tanlanmagan) */
  hero: string | null;
  /** «Rasmni bosib turib o'ngga suring» ko'rsatmasini ko'rsatish (Daftar birinchi marta yoqilganda, bir marta) */
  hint: boolean;
  /** ko'rishi mumkin bo'lgan dizaynlarning faol rasmlari va standart bosh sahifa rasmi (boshqalarga berilmaydi) */
  art: { items: Illustration[]; hero: Record<string, string> } | null;
  /** oldingi obuna davrida Premium dizayn tanlangan edi — qayta yoqish mumkin */
  renew?: true;
  /** faqat administratorga */
  config?: SkinConfig;
};

const isStaff = (a: Pick<Actor, 'role'>) => a.role === 'admin' || a.role === 'teacher';
/** Server sozlamasi bilan butunlay o'chirish (har qanday rejimda). */
export const skinsKilled = (env = process.env.UNISTAY_MODULES || '') =>
  env.split(',').some((t) => t.trim() === '-skins');

export async function skinConfig(): Promise<SkinConfig> {
  const raw = await siteGet<Partial<SkinConfig>>('skinConfig');
  const mode = raw?.mode === 'pilot' || raw?.mode === 'all' ? raw.mode : 'off';
  const def = skinOf(raw?.default);
  return {
    mode,
    groups: Array.isArray(raw?.groups)
      ? raw.groups.filter((g): g is string => typeof g === 'string').slice(0, 30)
      : [],
    access: raw?.access === 'all' ? 'all' : 'premium',
    default: def && def.status === 'active' ? def.key : DEFAULT_SKIN,
    defaultAt: Number(raw?.defaultAt) || 0,
    at: Number(raw?.at) || 0,
    by: typeof raw?.by === 'string' ? raw.by : '',
  };
}
/** Modul shu foydalanuvchiga ochiqmi (guruh — seansdagi profil bo'yicha). */
export function skinsOpenFor(cfg: SkinConfig, a: Pick<Actor, 'classId'>) {
  if (skinsKilled()) return false;
  if (cfg.mode === 'all') return true;
  if (cfg.mode === 'pilot') return cfg.groups.includes(groupLimitKey(a.classId));
  return false;
}
export async function skinView(a: Actor, now = Date.now()): Promise<SkinView> {
  const staff = isStaff(a);
  const [cfg, period, stored] = await Promise.all([
    skinConfig(),
    premiumPeriod(a, now),
    siteGet<SkinChoice>('skinChoice/' + premiumKey(a.id)),
  ]);
  const opened = skinsOpenFor(cfg, a);
  const free = cfg.access === 'all';
  // Premiumsiz ham — faqat administrator hammaga ochgan bo'lsa (xodim ham shunda saqlay oladi)
  const open = opened && (free || (!staff && period.active));
  const def = skinOf(stored?.skin);
  const current =
    !!stored &&
    def?.status === 'active' &&
    (def.access === 'free' || free || (period.active && Number(stored.since) === period.since));
  // administrator standart dizaynni o'zgartirgandan keyin o'zi tanlamagan bo'lsa — standart dizayn
  // (xodimga qo'llanmaydi: u faqat o'zi tanlasa)
  const byAdmin = open && !staff && !(current && Number(stored.at) >= cfg.defaultAt);
  const choice = byAdmin ? cfg.default : current ? def.key : DEFAULT_SKIN;
  const skin = choice !== DEFAULT_SKIN && open ? choice : DEFAULT_SKIN;
  const renew =
    !current &&
    open &&
    choice === DEFAULT_SKIN &&
    !!def &&
    def.access === 'premium' &&
    def.status === 'active';
  const module = !skinsKilled() && (staff || opened);
  // rasmlar faqat dizayn bo'limi ochiq bo'lganlarga (obunasizga Premium dizayn fayllari berilmaydi)
  const visible =
    module && (open || staff)
      ? SKINS.filter((s) => s.status === 'active' && s.key !== DEFAULT_SKIN).map((s) => s.key)
      : [];
  return {
    v: SKINS_VERSION,
    uid: a.id,
    module,
    open,
    free: opened && free,
    premium: { active: period.active, until: period.until },
    staff,
    skins: SKINS.filter((s) => s.status === 'active').map((s) => s.key),
    choice,
    skin,
    // asl dizaynga qaytganda ham rasm tanlovi saqlanadi (Daftar qayta yoqilsa — o'sha rasm)
    hero: normalizeHero(stored?.hero),
    hint: open && !staff && skin !== DEFAULT_SKIN && !stored?.hint,
    art: await artFor(visible),
    ...(renew ? { renew: true as const } : {}),
    ...(a.role === 'admin' ? { config: cfg } : {}),
  };
}

const choiceInput = z
  .object({
    skin: z.string().max(40),
    hero: z.string().max(200).nullable().optional(),
  })
  .strict();
/** Rasm shu dizaynda bormi va faolmi (yashirilgan, arxivdagi yoki boshqa dizayn rasmini tanlab bo'lmaydi). */
async function heroAllowed(skin: string, hero: string) {
  const key = normalizeHero(hero);
  const all = await illustrations();
  return !!key && heroChoices(all, skin).some((x) => heroKey(x) === key) ? key : null;
}
/** Talaba dizaynni saqlaydi. 400 — noma'lum dizayn yoki rasm; 403 — faol Premium emas; 404 — modul yopiq. */
export async function setSkin(a: Actor, raw: unknown, now = Date.now()) {
  const p = choiceInput.parse(raw);
  check(isSkin(p.skin), 400, 'Bunday dizayn yo‘q.');
  const def = skinOf(p.skin)!;
  const key = 'skinChoice/' + premiumKey(a.id);
  const [cfg, period, stored] = await Promise.all([
    skinConfig(),
    premiumPeriod(a, now),
    siteGet<SkinChoice>(key),
  ]);
  let hero: string | null = null;
  if (p.hero) {
    hero = await heroAllowed(p.skin, p.hero);
    check(hero, 400, 'Bunday rasm yo‘q.');
  }
  if (def.access === 'premium') {
    const opened = skinsOpenFor(cfg, a);
    if (!opened && !isStaff(a)) throw new ModuleDisabled('skins');
    // administrator hammaga ochgan bo'lsa — Premiumsiz ham; aks holda faqat faol obunachi (xodimda obuna yo'q)
    check(
      opened && (cfg.access === 'all' || period.active),
      403,
      'Bu dizayn — faol Premium obunachilar uchun.',
    );
  }
  // rasm tanlovi, uni kim tanlagani va ko'rsatma holati saqlanadi (asl dizaynga qaytganda ham)
  const next: SkinChoice = {
    ...(stored || {}),
    skin: def.key,
    since: period.active ? period.since : 0,
    at: now,
    ...(hero ? { hero, heroAt: now, heroBy: 'manual' as const } : {}),
  };
  await siteUpdate({ [key]: next });
  return skinView(a, now);
}

const artInput = z
  .object({
    hero: z.string().max(120).optional(),
    hint: z.literal(true).optional(),
  })
  .strict()
  .refine((x) => x.hero !== undefined || x.hint, 'Nimani saqlash kerak?');
/** Foydalanuvchi: bosh sahifa rasmini tanlaydi va/yoki «suring» ko'rsatmasini yopadi. Faqat amaldagi dizaynning faol
    rasmi; dizayn yoki obuna tanlovi o'zgarmaydi. 403 — dizayndan foydalana olmaydi; 404 — modul yopiq. */
export async function setHomeArt(a: Actor, raw: unknown, now = Date.now()) {
  const p = artInput.parse(raw);
  const view = await skinView(a, now);
  if (!view.module) throw new ModuleDisabled('skins');
  check(
    view.open && view.skin !== DEFAULT_SKIN,
    403,
    'Bosh sahifa rasmi Daftar dizayni yoqilganda tanlanadi.',
  );
  const key = 'skinChoice/' + premiumKey(a.id);
  const patch: Record<string, unknown> = {};
  if (p.hero !== undefined) {
    const hero = await heroAllowed(view.skin, p.hero);
    check(hero, 400, 'Bu rasmni tanlab bo‘lmaydi.');
    Object.assign(patch, {
      [key + '/hero']: hero,
      [key + '/heroAt']: now,
      [key + '/heroBy']: 'manual',
    });
  }
  if (p.hint) patch[key + '/hint'] = now;
  await siteUpdate(patch);
  return skinView(a, now);
}

const configInput = z
  .object({
    mode: z.enum(['off', 'pilot', 'all']),
    groups: z.array(z.string().max(60)).max(30).default([]),
    access: z.enum(['premium', 'all']).optional(),
    default: z.string().max(40).optional(),
  })
  .strict();
/** Administrator: modulni yopish, sinov guruhlariga yoki hammaga ochish; Premiumsiz ham ochish; standart dizayn. */
export async function setSkinConfig(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const p = configInput.parse(raw);
  const groups = Array.from(new Set(p.groups.map(groupLimitKey).filter(Boolean)));
  check(p.mode !== 'pilot' || groups.length > 0, 400, 'Sinov uchun kamida bitta guruh tanlang.');
  const prev = await skinConfig();
  const standard = p.default === undefined ? prev.default : p.default;
  check(isSkin(standard) && skinOf(standard)!.status === 'active', 400, 'Bunday dizayn yo‘q.');
  const cfg: SkinConfig = {
    mode: p.mode,
    groups: p.mode === 'pilot' ? groups : [],
    access: p.access ?? prev.access,
    default: standard,
    defaultAt: standard !== prev.default ? now : prev.defaultAt,
    at: now,
    by: a.name.slice(0, 60),
  };
  await siteUpdate({ skinConfig: cfg });
  return skinView(a, now);
}
