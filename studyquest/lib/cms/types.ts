/* 🧱 10.1–10.3: kontent boshqaruvining umumiy turlari (server ham, brauzer ham shu yerdan oladi). */
import type { Lang } from '../types';
import type { LayoutSpec, ThemeSpec } from './theme';

/* ---------- 🔐 vakolatlar: alohida-alohida beriladi (bosh administratorda hammasi) ---------- */
export const CMS_PERMS = [
  'view',
  'text',
  'image',
  'design',
  'edit',
  'publish',
  'restore',
  'archive',
] as const;
export type CmsPerm = (typeof CMS_PERMS)[number];
export const PERM_TITLE: Record<CmsPerm, string> = {
  view: 'Kontentni ko‘rish',
  text: 'Matnni tahrirlash',
  image: 'Rasm yuklash',
  design: 'Dizayn yaratish',
  edit: 'Dizaynni tahrirlash',
  publish: 'Nashr qilish',
  restore: 'Versiyani tiklash',
  archive: 'Arxivlash',
};
/** Sayt ko'rinishini hammaga o'zgartiradigan amallar — faqat administrator roliga beriladi. */
export const ADMIN_PERMS: readonly CmsPerm[] = ['publish', 'restore', 'archive'];

/* ---------- ✏️ elementlar ---------- */
/** Dizayn kaliti: '*' — hamma dizaynlarda, aks holda aniq dizayn (asl, daftar yoki d-…). */
export const ANY = '*';
/** text — matn, image — rasm joyi, layout — tayyor dizayn bosh sahifasidagi bo'limlar tartibi. */
export type ItemKind = 'text' | 'image' | 'layout';
/** Bo'limlar tartibi yagona kalitda (dizayn bo'yicha alohida). */
export const LAYOUT_KEY = 'home.blocks';
/** Joyga qo'yilgan rasm. src — tayyor sayt rasmi; key/small — kutubxona yoki shu joy uchun qirqilgan nusxa. */
export type ImageValue = {
  /** kutubxonadagi rasm id (m-…) yoki tayyor rasm yo'li (/skins/…) */
  media: string;
  /** ko'rsatiladigan manzil va kichik nusxasi (server to'ldiradi) */
  src?: string;
  small?: string;
  w?: number;
  h?: number;
  smallW?: number;
  /** qirqish: rasm eni va bo'yiga nisbatan 0…1 */
  crop?: { x: number; y: number; w: number; h: number };
  /** burish: 0, 90, 180, 270 */
  turn?: number;
  /** markaziy nuqta, foizda (object-position) */
  focus?: { x: number; y: number };
  alt?: Partial<Record<Lang, string>>;
};
export type ItemRef = {
  kind: ItemKind;
  key: string;
  /** rasm uchun '*' (hamma tillarda bir xil) */
  lang: Lang | '*';
  design: string;
};
/** null — «standartga qaytarilgan»: eski tahrir ham qo'llanmaydi. */
export type LayoutValue = NonNullable<LayoutSpec>;
export type ItemValue = string | ImageValue | LayoutValue | null;
export type CmsItem = ItemRef & {
  value: ItemValue;
  /** nashr raqami (umumiy, faqat oshadi): element keyin o'zgarganini bilish uchun */
  v: number;
  at: number;
  by: string;
  n: string;
};
export type CmsDraft = ItemRef & {
  value: ItemValue;
  /** qoralama versiyasi — boshqa administrator o'zgartirganini bilish uchun */
  v: number;
  /** qaysi nashr ustiga yozilgan */
  base: number;
  at: number;
  by: string;
  n: string;
};
export const itemId = (r: ItemRef) =>
  [r.kind[0], r.key.replace(/\./g, ','), r.lang, r.design].join('|');

/* ---------- 🖼 media ---------- */
export const MEDIA_CATS = [
  'logo',
  'home',
  'boy',
  'girl',
  'course',
  'topic',
  'services',
  'library',
  'arena',
  'background',
  'icon',
  'premium',
  'holiday',
  'banner',
] as const;
export type MediaCat = (typeof MEDIA_CATS)[number];
export type MediaCatInfo = { title: string; size: string; ratio: string; format: string };
export const MEDIA_CAT_INFO: Record<MediaCat, MediaCatInfo> = {
  logo: {
    title: 'UniStay logotiplari',
    size: '800 × 200 px',
    ratio: 'istalgan, bo‘sh chetlarsiz',
    format: 'PNG yoki WebP, shaffof fon',
  },
  home: { title: 'Bosh sahifa rasmlari', size: '1400 × 900 px', ratio: '3:2', format: 'WebP, PNG' },
  boy: {
    title: 'Yigit talaba illustratsiyalari',
    size: '1200 × 900 px',
    ratio: '4:3',
    format: 'PNG yoki WebP, shaffof fon',
  },
  girl: {
    title: 'Qiz talaba illustratsiyalari',
    size: '1200 × 900 px',
    ratio: '4:3',
    format: 'PNG yoki WebP, shaffof fon',
  },
  course: { title: 'Kurs muqovalari', size: '1200 × 675 px', ratio: '16:9', format: 'JPEG, WebP' },
  topic: { title: 'Mavzu muqovalari', size: '900 × 600 px', ratio: '3:2', format: 'JPEG, WebP' },
  services: { title: 'Xizmatlar', size: '600 × 600 px', ratio: '1:1', format: 'PNG yoki WebP' },
  library: { title: 'Kutubxona', size: '600 × 800 px', ratio: '3:4', format: 'JPEG, WebP' },
  arena: { title: 'Arena', size: '800 × 600 px', ratio: '4:3', format: 'PNG yoki WebP' },
  background: {
    title: 'Fon rasmlari',
    size: '1920 × 1080 px',
    ratio: '16:9',
    format: 'JPEG, WebP',
  },
  icon: {
    title: 'Professional ikonkalar',
    size: '512 × 512 px',
    ratio: '1:1',
    format: 'PNG, shaffof fon',
  },
  premium: { title: 'Premium dizaynlar', size: '1200 × 800 px', ratio: '3:2', format: 'WebP, PNG' },
  holiday: {
    title: 'Bayram illustratsiyalari',
    size: '1200 × 800 px',
    ratio: '3:2',
    format: 'PNG yoki WebP',
  },
  banner: { title: 'Bannerlar', size: '1600 × 500 px', ratio: '16:5', format: 'JPEG, WebP' },
};
export type MediaVersion = {
  n: number;
  /** fayl kalitlari (/api/site/img/<key>) */
  key: string;
  small: string;
  thumb: string;
  w: number;
  h: number;
  smallW: number;
  size: number;
  /** yuklangan faylning sha256 si — takroriy faylni topish uchun */
  hash: string;
  at: number;
  /** kim yuklagan (ismi) */
  n2: string;
};
/** Bitta joy uchun qirqilgan yoki burilgan nusxa (asl rasm o'zgarmaydi). */
export type MediaRender = { key: string; small: string; w: number; h: number; smallW: number };
export type CmsMedia = {
  id: string;
  name: string;
  cat: MediaCat;
  alt: Partial<Record<Lang, string>>;
  status: 'active' | 'archived';
  /** amaldagi versiya raqami */
  cur: number;
  versions: MediaVersion[];
  /** qirqim → nusxa (bir xil qirqim qayta yaratilmaydi) */
  renders?: Record<string, MediaRender>;
  v: number;
  at: number;
  by: string;
  n: string;
};
export const MEDIA_ID = /^m-[a-z0-9]{8,24}$/;

/* ---------- 🎨 dizaynlar ---------- */
export type ThemeStatus = 'draft' | 'published' | 'off' | 'archived';
export type ThemeAccess = {
  mode: 'all' | 'premium' | 'admin' | 'pilot' | 'period';
  /** pilot: sinov guruhlari */
  groups?: string[];
  /** period: shu vaqt oralig'ida hammaga (Toshkent vaqti bilan kiritiladi, UTC ms saqlanadi) */
  from?: number;
  to?: number;
};
export type ThemeVersion = { n: number; at: number; by: string; n2: string; spec: ThemeSpec };
export type CmsTheme = {
  id: string;
  name: string;
  desc: string;
  cover: ImageValue | null;
  access: ThemeAccess;
  status: ThemeStatus;
  /** tahrirdagi (qoralama) sozlamalar */
  spec: ThemeSpec;
  /** nashr qilingan versiyalar; oxirgisi — amaldagisi */
  versions: ThemeVersion[];
  /** nashrdan keyin o'zgartirilganmi */
  dirty: boolean;
  /** qaysi dizayndan nusxa olingan */
  from: string;
  createdAt: number;
  by: string;
  n: string;
  at: number;
  v: number;
};
export const THEME_ID = /^d-[a-z0-9]{6,20}$/;

/* ---------- 📅 rejalashtirilgan ko'rinishlar ---------- */
export type PlanAudience = 'all' | 'students' | 'independent' | 'teachers' | 'premium' | 'guests';
export type CmsPlan = {
  id: string;
  title: string;
  design: string;
  start: number;
  end: number;
  audience: PlanAudience;
  /** offer — foydalanuvchi o'zi yoqadi; default — shu davrda standart ko'rinish (shaxsiy tanlov ustun) */
  mode: 'offer' | 'default';
  banner: Partial<Record<Lang, string>>;
  /** maxsus illustratsiya */
  art: ImageValue | null;
  on: boolean;
  v: number;
  at: number;
  by: string;
  n: string;
};
export const PLAN_ID = /^p-[a-z0-9]{6,20}$/;

/* ---------- ⚙️ holat ---------- */
/** test — nashr qilinganini faqat vakolatli xodimlar ko'radi; all — hamma; off — xavfsiz standart ko'rinish. */
export type CmsMode = 'test' | 'all' | 'off';
export type CmsConfig = {
  mode: CmsMode;
  /** nashr raqami: har nashrda bittaga oshadi (kesh shu bo'yicha yangilanadi) */
  rev: number;
  /** qoralamalar hisoblagichi (versiya raqami takrorlanmasligi uchun) */
  seq: number;
  /** tarix qatorlari hisoblagichi (tartib soatga bog'liq emas) */
  log: number;
  /** oxirgi nashr */
  at: number;
  /** xodim → vakolatlar */
  perms: Record<string, { uid: string; name: string; perms: CmsPerm[]; at: number }>;
  v: number;
};

/* ---------- 🧾 tarix ---------- */
export type HistoryAction =
  'publish' | 'restore' | 'reset' | 'mode' | 'perms' | 'theme' | 'plan' | 'media' | 'import';
export type HistoryRow = {
  id: string;
  at: number;
  by: string;
  n: string;
  action: HistoryAction;
  /** text | image | layout | theme | plan | media | config */
  kind: string;
  /** element kaliti (yoki dizayn, reja, rasm id) */
  key: string;
  page?: string;
  lang?: string;
  design?: string;
  /** bitta nashrdagi hamma o'zgarishlar shu raqam bilan bog'lanadi */
  rev: number;
  old?: unknown;
  new?: unknown;
  /** qo'shimcha izoh (masalan, qaysi yozuvdan tiklangani) */
  note?: string;
};

/* ---------- 🌐 saytga beriladigan nashr ---------- */
export type LiveImage = {
  src: string;
  small?: string;
  w?: number;
  h?: number;
  smallW?: number;
  /** object-position */
  focus?: string;
  alt?: Partial<Record<Lang, string>>;
};
/** Joyga qo'yilgan qiymat → saytga beriladigan rasm. */
export const liveImage = (v: ImageValue | null | undefined): LiveImage | null =>
  v?.src
    ? {
        src: v.src,
        ...(v.small ? { small: v.small, smallW: v.smallW } : {}),
        ...(v.w && v.h ? { w: v.w, h: v.h } : {}),
        ...(v.focus ? { focus: `${v.focus.x}% ${v.focus.y}%` } : {}),
        ...(v.alt && Object.keys(v.alt).length ? { alt: v.alt } : {}),
      }
    : null;
export type LiveLayer = {
  /** til → kalit → matn (null — standart matnga qaytarilgan) */
  texts: Partial<Record<Lang, Record<string, string | null>>>;
  images: Record<string, LiveImage>;
  /** tayyor dizayn bosh sahifasidagi tartib */
  layout?: LayoutValue;
};
export type LiveTheme = {
  id: string;
  name: string;
  desc: string;
  cover: LiveImage | null;
  access: ThemeAccess;
  spec: ThemeSpec;
  /** nashr versiyasi va vaqti */
  n: number;
  at: number;
};
export type LivePlan = {
  id: string;
  title: string;
  design: string;
  start: number;
  end: number;
  audience: PlanAudience;
  mode: CmsPlan['mode'];
  banner: Partial<Record<Lang, string>>;
  art: LiveImage | null;
};
/** Nashrning to'liq (serverdagi) nusxasi. Brauzerga publicLive() bilan qisqartirilib beriladi. */
export type CmsLive = {
  rev: number;
  mode: CmsMode;
  /** '*' va dizaynlar bo'yicha qatlamlar */
  layers: Record<string, LiveLayer>;
  themes: Record<string, LiveTheme>;
  plans: LivePlan[];
  /** yopiq sinovni ko'radigan xodimlar va kontentga ruxsati olingan administratorlar (faqat serverda) */
  testers?: string[];
  closed?: string[];
};
export const EMPTY_LIVE: CmsLive = { rev: 0, mode: 'test', layers: {}, themes: {}, plans: [] };
/** Mavsumiy ko'rinish: hozir amalda bo'lgan reja. */
export type Season = Omit<LivePlan, 'audience'> & {
  theme: LiveTheme | null;
  /** yaratilgan dizaynning o'z matn va rasmlari (mehmonga beriladigan javobda) */
  layer?: LiveLayer | null;
};
/** Hammaga ochiq javob: faqat nashr qilingan matn, rasm va tartib (qoralama va yopiq dizaynlar yo'q). */
export type PublicCms = {
  rev: number;
  layers: Record<string, LiveLayer>;
  /** mehmonlarga ko'rinadigan mavsumiy ko'rinish */
  season?: Season | null;
};
/** Foydalanuvchiga ochiq bo'lgan yaratilgan dizayn kartasi. */
export type DesignCard = {
  id: string;
  name: string;
  desc: string;
  cover: LiveImage | null;
  base: ThemeSpec['base'];
  access: ThemeAccess['mode'];
  /** muddatli dizayn qachongacha */
  until?: number;
  n: number;
  colors: ThemeSpec['colors'];
};
/** Hozir ko'rsatiladigan yaratilgan dizayn: sozlamasi va o'z matn/rasmlari. */
export type ShownDesign = {
  id: string;
  n: number;
  name: string;
  spec: ThemeSpec;
  layer: LiveLayer | null;
};
export const EMPTY_PUBLIC: PublicCms = { rev: 0, layers: {} };
