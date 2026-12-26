/* 🖼 10.1: rasm joylari. Har joyning o'z kaliti bor: bitta rasm besh joyda tursa ham, bittasini almashtirish
   qolganlariga ta'sir qilmaydi. Doimiy joylar shu ro'yxatda; kurs/mavzu muqovalari, bo'lim belgilari va dizayn
   qahramonlari kaliti qoidadan hosil bo'ladi (slotOf). */
import { ARENA_SECTIONS } from '../arena/games';
import type { MediaCat } from './types';

export type ImageSlot = {
  key: string;
  /** sahifa (registry PAGES) */
  p: string;
  s: string;
  name: string;
  cat: MediaCat;
  /** standart rasm (bo'lmasa — bezak yoki bo'sh joy) */
  src?: string;
  size: string;
  ratio: string;
  /** qirqish nisbati (bo'sh — erkin) */
  crop?: number;
  /** og'ir yoki shaffof bo'lishi shart bo'lgan joylar uchun eslatma */
  note?: string;
};
export const BRAND_SLOTS: ImageSlot[] = [
  {
    key: 'brand.logo.main',
    p: 'brand',
    s: 'Logotiplar',
    name: 'Asosiy logotip',
    cat: 'logo',
    src: '/unistay-wordmark.svg',
    size: '800 × 200 px',
    ratio: 'yotiq, shaffof fon',
    note: 'Yorug‘ yoki qorong‘i rejim uchun alohida logotip qo‘yilmasa, shu ko‘rinadi.',
  },
  {
    key: 'brand.logo.light',
    p: 'brand',
    s: 'Logotiplar',
    name: 'Yorug‘ rejim logotipi',
    cat: 'logo',
    src: '/unistay-wordmark.svg',
    size: '800 × 200 px',
    ratio: 'yotiq, shaffof fon',
  },
  {
    key: 'brand.logo.dark',
    p: 'brand',
    s: 'Logotiplar',
    name: 'Qorong‘i rejim logotipi',
    cat: 'logo',
    src: '/unistay-wordmark-dark.svg',
    size: '800 × 200 px',
    ratio: 'yotiq, shaffof fon, och rangda',
  },
  {
    key: 'brand.logo.mobile',
    p: 'brand',
    s: 'Logotiplar',
    name: 'Mobil logotip',
    cat: 'logo',
    src: '/unistay-logo.svg',
    size: '256 × 256 px',
    ratio: '1:1',
    crop: 1,
  },
  {
    key: 'brand.favicon',
    p: 'brand',
    s: 'Belgilar',
    name: 'Brauzer belgisi (favicon)',
    cat: 'logo',
    src: '/icon.svg',
    size: '512 × 512 px',
    ratio: '1:1',
    crop: 1,
  },
  {
    key: 'brand.pwa',
    p: 'brand',
    s: 'Belgilar',
    name: 'Telefon ilovasi (PWA) belgisi',
    cat: 'logo',
    src: '/icon-512.png',
    size: '1024 × 1024 px',
    ratio: '1:1, chetlarida 10 % bo‘sh joy',
    crop: 1,
  },
  {
    key: 'home.banner',
    p: 'home',
    s: 'Banner',
    name: 'Bosh sahifa banneri',
    cat: 'banner',
    size: '1600 × 500 px',
    ratio: '16:5',
    crop: 3.2,
    note: 'Qo‘yilmasa — banner ko‘rinmaydi.',
  },
  {
    key: 'login.art',
    p: 'login',
    s: 'Kirish oynasi',
    name: 'Kirish sahifasi illustratsiyasi',
    cat: 'home',
    size: '1200 × 900 px',
    ratio: '4:3',
  },
  {
    key: 'design.background',
    p: 'home',
    s: 'Fon',
    name: 'Sahifa fon rasmi',
    cat: 'background',
    size: '1920 × 1080 px',
    ratio: '16:9',
    note: 'Yengil naqsh tanlang: ustida matn o‘qiladi. Dars va testda ko‘rinmaydi.',
  },
  // 🎮 Arena o'yinlari: ro'yxatga (lib/arena/games.ts) qo'shilgan har o'yinning muqova joyi o'zi paydo bo'ladi
  ...ARENA_SECTIONS.flatMap((s) => s.games).map((g): ImageSlot => ({
    key: 'arena.cover.' + g.id,
    p: 'arena',
    s: 'Arena muqovalari',
    name: g.name[0] + ' muqovasi',
    cat: 'arena',
    src: g.cover,
    size: '1200 × 750 px',
    ratio: '8:5',
    crop: 1.6,
  })),
];
const FIXED = new Map(BRAND_SLOTS.map((x) => [x.key, x]));

export const HERO_KINDS = ['boy', 'girl', 'neutral'] as const;
export type HeroKind = (typeof HERO_KINDS)[number];
export const HERO_TITLE: Record<HeroKind, string> = {
  boy: 'Yigit',
  girl: 'Qiz',
  neutral: 'Neytral',
};
export const heroSlot = (h: HeroKind) => 'home.hero.' + h;
export const coverSlot = (course: string, lesson: string) => `cover.${course}.${lesson}`;
export const courseSlot = (course: string) => `course.${course}.cover`;
/** SiteVisual kaliti (/visuals/<bo'lim>/<id>) → rasm joyi. */
export const visualSlot = (imageKey: string) => {
  const m = /^\/visuals\/([a-z0-9-]+)\/([A-Za-z0-9_-]+)$/.exec(imageKey);
  return m ? `visual.${m[1]}.${m[2]}` : '';
};
/** Kodda oddiy <img> bo'lgan rasm (masalan, /terdu-logo.png) uchun kalit. */
export const pathSlot = (path: string) =>
  /^\/[A-Za-z0-9._~/-]{1,200}$/.test(path) ? 'file.' + path.slice(1).replace(/[/.]/g, '-') : '';

const AREA: Record<string, [string, string, MediaCat]> = {
  home: ['home', 'Bosh sahifa belgilari', 'icon'],
  guest: ['guest', 'Mehmon sahifasi rasmlari', 'home'],
  daftar: ['home', 'Tezkor havolalar rasmlari', 'home'],
  services: ['services', 'Xizmat rasmlari', 'services'],
  service: ['services', 'Xizmat rasmlari', 'services'],
  library: ['library', 'Kutubxona rasmlari', 'library'],
  edu: ['library', 'O‘quv dasturlari rasmlari', 'library'],
  arena: ['arena', 'Arena rasmlari', 'arena'],
  games: ['arena', 'Arena rasmlari', 'arena'],
  cabinet: ['cabinet', 'Kabinet rasmlari', 'icon'],
};
const ID = '[A-Za-z0-9_-]{1,80}';
/** Kalit bo'yicha joy ma'lumoti; noma'lum kalit — null (server saqlamaydi). */
export function slotOf(key: string): ImageSlot | null {
  const fixed = FIXED.get(key);
  if (fixed) return fixed;
  let m = new RegExp(`^cover\\.(${ID})\\.(${ID})$`).exec(key);
  if (m)
    return {
      key,
      p: 'topics',
      s: 'Mavzu muqovalari',
      name: 'Mavzu muqovasi',
      cat: 'topic',
      size: '900 × 600 px',
      ratio: '3:2',
      crop: 1.5,
    };
  m = new RegExp(`^course\\.(${ID})\\.cover$`).exec(key);
  if (m)
    return {
      key,
      p: 'courses',
      s: 'Kurs muqovalari',
      name: 'Kurs muqovasi',
      cat: 'course',
      size: '1200 × 675 px',
      ratio: '16:9',
      crop: 16 / 9,
    };
  m = /^home\.hero\.(boy|girl|neutral)$/.exec(key);
  if (m)
    return {
      key,
      p: 'home',
      s: 'Bosh sahifa illustratsiyasi',
      name: HERO_TITLE[m[1] as HeroKind] + ' rasmi',
      cat: m[1] === 'girl' ? 'girl' : m[1] === 'boy' ? 'boy' : 'home',
      size: '1200 × 900 px',
      ratio: '4:3',
      note: 'Foydalanuvchining tanlovi o‘zgarmaydi: shu rasmni tanlaganlarga yangisi ko‘rinadi.',
    };
  m = new RegExp(`^visual\\.([a-z0-9-]{1,40})\\.(${ID})$`).exec(key);
  if (m) {
    const [p, s, cat] = AREA[m[1]] || ['common', 'Bezak rasmlari', 'icon' as MediaCat];
    return { key, p, s, name: 'Bezak: ' + m[2], cat, size: '600 × 600 px', ratio: '1:1' };
  }
  m = /^file\.([A-Za-z0-9_-]{1,200})$/.exec(key);
  if (m)
    return {
      key,
      p: 'common',
      s: 'Sayt rasmlari',
      name: 'Rasm: ' + m[1],
      cat: 'home',
      size: 'hozirgi rasm o‘lchamida',
      ratio: 'hozirgidek',
    };
  return null;
}
