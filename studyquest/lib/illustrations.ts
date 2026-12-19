/* 🖼 Dizayn rasmlari kutubxonasi (illustratsiyalar). Har rasm: id, nomi, qaysi dizaynga tegishli, turi (bosh sahifa,
   bo‘lim yoki mavzu muqovasi), joyi (slot), fayl manzili, kichik nusxalari, holati, tartibi, ruxsat darajasi,
   versiyasi, yaratilgan va yangilangan vaqti. Tayyor rasmlar dizaynlar ro‘yxatidan (lib/skins.ts) olinadi;
   administrator qo‘shgan va almashtirganlari serverda saqlanadi (lib/server/illustrations.ts) va shu ko‘rinishda
   beriladi. Har dizayn faqat o‘z rasmlarini ko‘radi — «Daftar» rasmlari boshqa dizayn rasmlari bilan aralashmaydi.
   Bu fayl brauzerda ham ishlaydi: rasm tanlash, navbat va muqova ustuvorligi shu yerda. */
import { SKINS, heroIndex, skinOf, type SkinDef } from './skins';

export type IllusKind = 'hero' | 'section' | 'cover';
/** active — ko‘rinadi; hidden — vaqtincha yashirilgan; archived — arxivda (o‘chirilmagan) */
export type IllusStatus = 'active' | 'hidden' | 'archived';
export type Illustration = {
  id: string;
  skin: string;
  kind: IllusKind;
  /** hero: boy | girl | neutral | '' (qo‘shilgani); section: courses | library | arena | services | team;
      cover: <kurs id>/<mavzu id> */
  slot: string;
  name: string;
  /** asosiy fayl */
  src: string;
  /** tayyor rasmning asl yo'li (tahrirlash rejimidagi kalit); qo'shilgan rasmda yo'q */
  origin?: string;
  /** kichik ekran nusxasi (srcset) */
  small?: string;
  smallW?: number;
  /** AVIF nusxalari (faqat tayyor bosh sahifa rasmlarida) */
  avif?: string;
  avifSmall?: string;
  /** tanlash oynasi va admin ro‘yxati uchun 160px */
  thumb: string;
  w: number;
  h: number;
  status: IllusStatus;
  order: number;
  access: 'free' | 'premium';
  version: number;
  createdAt: number;
  updatedAt: number;
  builtin: boolean;
  /** bosh sahifa: bosib turib surishda navbat bilan chiqadi (yigit → qiz → yigit). Qolganlari — tanlash oynasidan */
  rotate: boolean;
};

export const HERO_ROLES = ['boy', 'girl', 'neutral'] as const;
export const SECTION_SLOTS = ['courses', 'library', 'arena', 'services', 'team'] as const;
/** tayyor rasmlar 06-topshiriqda qo‘shilgan */
export const BUILTIN_AT = Date.UTC(2026, 11, 19);
/** «Qayerda ishlatiladi» ro'yxatidagi aylanish belgisi (kartada katakcha bilan ko'rsatiladi, takrorlanmaydi). */
export const ROTATION_USE = 'Surishda navbat bilan chiqadi';

/** Tayyor rasmlarning o‘lchami (CLS bo‘lmasligi uchun width/height oldindan beriladi). */
const DIMS: Record<string, [number, number]> = {
  'hero-boy': [1140, 727],
  'hero-girl': [1140, 760],
  'hero-neutral': [1140, 760],
  book: [312, 332],
  cap: [305, 332],
  flags: [313, 332],
  idea: [324, 332],
  'cover-export': [763, 507],
  'cover-finance': [763, 507],
  'cover-shop': [763, 507],
  'cover-team': [763, 507],
};
const HERO_NAMES: Record<string, string> = {
  boy: 'Talaba yigit',
  girl: 'Talaba qiz',
  neutral: 'Neytral chizma',
};
const SECTION_NAMES: Record<string, string> = {
  courses: 'Kurslar',
  library: 'Kutubxona',
  arena: 'Arena',
  services: 'Xizmatlar',
  team: 'Birga o‘rganish',
};
const base = (path: string) => path.replace(/\.webp$/, '');
const nameOf = (path: string) => base(path).split('/').pop() || '';

export const builtinId = (skin: string, kind: IllusKind, slot: string) =>
  `${skin}-${kind}-${slot.replace(/\//g, '-')}`;

/** Dizaynning tayyor rasmlari (kodda, public/skins/<kalit>/). */
export function builtinIllustrations(skin: SkinDef): Illustration[] {
  const out: Illustration[] = [];
  const add = (kind: IllusKind, slot: string, path: string, name: string, order: number) => {
    const b = base(path);
    const [w, h] = DIMS[nameOf(path)] || (kind === 'cover' ? [621, 412] : [320, 332]);
    out.push({
      id: builtinId(skin.key, kind, slot),
      skin: skin.key,
      kind,
      slot,
      name,
      src: path,
      origin: path,
      ...(kind === 'hero'
        ? { small: b + '-560.webp', smallW: 560, avif: b + '.avif', avifSmall: b + '-560.avif' }
        : kind === 'cover'
          ? { small: b + '-360.webp', smallW: 360, avif: b + '.avif', avifSmall: b + '-360.avif' }
          : { small: b + '-160.webp', smallW: 160 }),
      thumb: b + '-160.webp',
      w,
      h,
      status: 'active',
      order,
      access: skin.access,
      version: 0,
      createdAt: BUILTIN_AT,
      updatedAt: BUILTIN_AT,
      builtin: true,
      rotate: kind === 'hero' && slot !== 'neutral',
    });
  };
  skin.heroes.forEach((path, i) =>
    add('hero', HERO_ROLES[i] || 'hero' + i, path, HERO_NAMES[HERO_ROLES[i]] || path, i),
  );
  Object.entries(skin.sections).forEach(
    ([slot, path], i) => path && add('section', slot, path, SECTION_NAMES[slot] || slot, i),
  );
  Object.entries(skin.covers).forEach(([slot, path], i) => add('cover', slot, path, slot, i));
  return out;
}
export const allBuiltins = () => SKINS.flatMap(builtinIllustrations);
/** Tayyor rasm — asl yo‘li bo‘yicha (tahrirlash rejimidagi almashtirish shu rasmga yoziladi). */
export const builtinByPath = (path: string) => allBuiltins().find((x) => x.src === path);

const sorted = (items: Illustration[]) =>
  items.slice().sort((a, b) => a.order - b.order || a.createdAt - b.createdAt);
const live = (items: Illustration[], skin: string, kind: IllusKind) =>
  sorted(items.filter((x) => x.skin === skin && x.kind === kind && x.status === 'active'));

/** Foydalanuvchi hisobida saqlanadigan qiymat: tayyor rasm — rolining nomi (boy, girl, neutral), qo‘shilgani — id. */
export const heroKey = (x: Pick<Illustration, 'builtin' | 'slot' | 'id'>) =>
  x.builtin && x.slot ? x.slot : x.id;
/** 06-topshiriqda rasm yo‘li saqlangan (/skins/daftar/hero-boy.webp) — rolga aylantiriladi. */
export function normalizeHero(value: unknown): string | null {
  if (typeof value !== 'string' || !value || value.length > 120) return null;
  const old = /\/hero-(boy|girl|neutral)\.webp$/.exec(value);
  if (old) return old[1];
  return /^[a-z0-9_-]{2,80}$/i.test(value) ? value : null;
}

/** Bosh sahifa rasmlari: avval navbatdagilar (yigit, qiz), keyin qolganlari (neytral, qo‘shilganlar). */
export function heroChoices(items: Illustration[], skin: string) {
  const all = live(items, skin, 'hero');
  return [...all.filter((x) => x.rotate), ...all.filter((x) => !x.rotate)];
}
export const heroRotation = (items: Illustration[], skin: string) =>
  live(items, skin, 'hero').filter((x) => x.rotate);

/** Ko‘rsatiladigan rasm: o‘zi tanlagani → administrator belgilagan standart → navbatdan tasodifiy (har talabada
    barqaror). Tanlangan rasm yashirilsa yoki o‘chirilsa — shu dizayndagi standart rasm. */
export function resolveHero(
  items: Illustration[],
  skin: string,
  choice: string | null | undefined,
  seed: string,
  standard?: string | null,
) {
  const all = heroChoices(items, skin);
  if (!all.length) return undefined;
  const find = (key: string | null | undefined) =>
    key ? all.find((x) => heroKey(x) === key) : undefined;
  const picked = find(choice);
  if (picked) return picked;
  const def = standard && standard !== 'random' ? find(standard) : undefined;
  if (def) return def;
  const pool = heroRotation(items, skin);
  const list = pool.length ? pool : all;
  return list[heroIndex(seed, list.length)];
}
/** Surishda keyingi rasm: navbat ichida (yigit → qiz → yigit). Navbatda bo‘lmagan rasmdan — navbat boshiga. */
export function nextHero(
  items: Illustration[],
  skin: string,
  current: Illustration | undefined,
  step = 1,
) {
  const pool = heroRotation(items, skin);
  const list = pool.length ? pool : heroChoices(items, skin);
  if (!list.length) return undefined;
  const at = current ? list.findIndex((x) => x.id === current.id) : -1;
  if (at < 0) return list[0];
  return list[(at + step + list.length) % list.length];
}

export const sectionArt = (items: Illustration[], skin: string, slot: string) =>
  live(items, skin, 'section').find((x) => x.slot === slot);

/** Mavzu muqovasi (dizayn ichida): 1) administrator biriktirgan (qo‘shilgan) muqova; 2) dizaynning tayyor
    muqovasi. Topilmasa — undefined: shunda asl dizayndagi standart muqova, u ham bo‘lmasa — oddiy belgi. */
export function coverArt(
  items: Illustration[],
  skin: string,
  course: string | undefined,
  topic: string,
) {
  const covers = live(items, skin, 'cover');
  const match = (x: Illustration) =>
    course ? x.slot === course + '/' + topic : x.slot.split('/').pop() === topic;
  return covers.find((x) => !x.builtin && match(x)) || covers.find((x) => x.builtin && match(x));
}

/** Dizayn bor-yo‘qligi (eski yozuvlar uchun). */
export const illustrationSkin = (key: string) => skinOf(key)?.key;

/* ── Serverda saqlanadigan qism (site/illus/items/<id>): faqat o‘zgarishlar. Tayyor rasm uchun — nomi, holati,
   tartibi va administrator yuklagan versiyalari; qo‘shilgan rasm uchun — hammasi. Fayl baytlari bazada emas:
   mustaqil rejimda serverdagi fayl omborida (files jadvali + disk), boshqa rejimlarda sayt omborida. */
export type IllusVersion = {
  n: number;
  /** fayl kalitlari: /api/site/img/<kalit> */
  key: string;
  small: string;
  thumb: string;
  w: number;
  h: number;
  smallW: number;
  size: number;
  at: number;
  by: string;
};
export type StoredIllustration = {
  id: string;
  skin: string;
  kind: IllusKind;
  slot: string;
  builtin?: boolean;
  name?: string;
  status?: IllusStatus;
  order?: number;
  rotate?: boolean;
  versions?: IllusVersion[];
  /** amaldagi versiya: 0 — tayyor fayl */
  current?: number;
  createdAt?: number;
  updatedAt?: number;
};
export const MEDIA_KEY = /^il-[A-Za-z0-9_-]{8,80}$/;
export const mediaUrl = (key: string) => '/api/site/img/' + key;
const STATUSES: IllusStatus[] = ['active', 'hidden', 'archived'];
const versionOf = (s: StoredIllustration | undefined) =>
  s?.current ? s.versions?.find((v) => v.n === s.current) : undefined;

/** Tayyor rasmlar + bazadagi o‘zgarishlar + qo‘shilgan rasmlar. legacy — 06-topshiriqda tahrirlash rejimida
    almashtirilgan rasm manzillari (asl yo‘l → manzil): versiya yo‘q bo‘lsa, o‘sha ko‘rsatiladi. */
export function mergeIllustrations(
  stored: Record<string, StoredIllustration | null> | null,
  legacy: Record<string, string> = {},
): Illustration[] {
  const all = stored || {};
  const out: Illustration[] = [];
  const own = (b: Illustration, s: StoredIllustration | undefined): Illustration => {
    const v = versionOf(s);
    const old = !v && legacy[b.src];
    return {
      ...b,
      name: s?.name || b.name,
      status: s?.status && STATUSES.includes(s.status) ? s.status : b.status,
      order: typeof s?.order === 'number' ? s.order : b.order,
      rotate: b.kind === 'hero' && typeof s?.rotate === 'boolean' ? s.rotate : b.rotate,
      updatedAt: Math.max(b.updatedAt, Number(s?.updatedAt) || 0),
      ...(v
        ? {
            src: mediaUrl(v.key),
            small: mediaUrl(v.small),
            smallW: v.smallW,
            avif: undefined,
            avifSmall: undefined,
            thumb: mediaUrl(v.thumb),
            w: v.w,
            h: v.h,
            version: v.n,
          }
        : old
          ? { src: old, small: undefined, avif: undefined, avifSmall: undefined, thumb: old }
          : {}),
    };
  };
  const ids = new Set<string>();
  for (const b of allBuiltins()) {
    ids.add(b.id);
    out.push(own(b, all[b.id] || undefined));
  }
  for (const s of Object.values(all)) {
    if (!s || s.builtin || ids.has(s.id) || !skinOf(s.skin)) continue;
    const v = versionOf(s);
    if (!v || !['hero', 'section', 'cover'].includes(s.kind)) continue;
    out.push({
      id: s.id,
      skin: s.skin,
      kind: s.kind,
      slot: s.slot || '',
      name: s.name || s.id,
      src: mediaUrl(v.key),
      small: mediaUrl(v.small),
      smallW: v.smallW,
      thumb: mediaUrl(v.thumb),
      w: v.w,
      h: v.h,
      status: s.status && STATUSES.includes(s.status) ? s.status : 'active',
      order: typeof s.order === 'number' ? s.order : 100,
      access: skinOf(s.skin)!.access,
      version: v.n,
      createdAt: Number(s.createdAt) || 0,
      updatedAt: Number(s.updatedAt) || 0,
      builtin: false,
      rotate: s.kind === 'hero' && !!s.rotate,
    });
  }
  return out;
}

/** Tahrirlash rejimi uchun: tayyor rasm yo‘li → administrator yuklagan amaldagi versiya manzili. */
export function builtinOverrides(stored: Record<string, StoredIllustration | null> | null) {
  const out: Record<string, string> = {};
  for (const b of allBuiltins()) {
    const v = versionOf(stored?.[b.id] || undefined);
    if (v) out[b.src] = mediaUrl(v.key);
  }
  return out;
}
