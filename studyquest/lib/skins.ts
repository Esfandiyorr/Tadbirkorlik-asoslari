/* 🎨 Dizaynlar ro‘yxati (versiyali). Har dizayn: kalit, nomi, kimga ochiq (hamma / Premium), holati, ranglari, shriftlari,
   namuna rasmi va o‘z rasmlari: bosh sahifa rasmlari (yigit, qiz, neytral), mavzu muqovalari (kurs/mavzu bo‘yicha) va
   bo‘lim rasmlari. Bu rasmlar — dizayn kutubxonasining tayyor qismi (lib/illustrations.ts); administrator
   qo‘shganlari va almashtirganlari bazada saqlanadi. «Asl dizayn» — hamma uchun standart: hech narsa o‘zgarmaydi. Yangi dizayn qo‘shish = shu ro‘yxatga
   bitta yozuv + public/skins/<kalit>/ papkasi + app/skins.css da [data-skin="<kalit>"] bilan cheklangan uslublar.
   Dizaynni e’lon qilish faqat tanlov imkonini ochadi — hech kimning ko‘rinishi majburan almashmaydi.
   Ma’lumotlar bazasidan yoki yuklangan fayllardan HTML/CSS/JS bajarilmaydi: rasmlar faqat <img> orqali chiqadi. */
import type { Lang } from './types';

export const SKINS_VERSION = 1;
export const DEFAULT_SKIN = 'asl';

type Tri = [string, string, string];
type Palette = Record<
  | 'page'
  | 'card'
  | 'soft'
  | 'line'
  | 'title'
  | 'text'
  | 'name'
  | 'link'
  | 'date'
  | 'pen'
  | 'button'
  | 'buttonText',
  string
>;
export type SkinDef = {
  key: string;
  name: Tri;
  note: Tri;
  /** free — hamma uchun; premium — faqat faol Premium obunachi o‘zi tanlab saqlasa */
  access: 'free' | 'premium';
  /** active — tanlash mumkin; draft — hali yopiq; retired — eski (tanlaganlar asl dizaynga qaytadi) */
  status: 'active' | 'draft' | 'retired';
  colors?: { light: Palette; dark: Palette };
  fonts?: { title: string; text: string; hand: string };
  /** sozlamalardagi kichik namuna */
  preview: string;
  /** bosh sahifa rasmlari: [yigit, qiz, neytral] */
  heroes: string[];
  /** mavzu muqovalari (<kurs id>/<mavzu id> → rasm) */
  covers: Record<string, string>;
  /** bo‘lim rasmlari (tezkor havolalar) */
  sections: Record<'courses' | 'library' | 'arena' | 'services' | 'team', string>;
};

const D = '/skins/daftar/';
export const SKINS: SkinDef[] = [
  {
    key: 'asl',
    name: ['Asl dizayn', 'Original design', 'Исходный дизайн'],
    note: [
      'Hamma uchun standart ko‘rinish.',
      'The standard look for everyone.',
      'Стандартный вид для всех.',
    ],
    access: 'free',
    status: 'active',
    preview: '/skins/asl/preview.webp',
    heroes: [],
    covers: {},
    sections: { courses: '', library: '', arena: '', services: '', team: '' },
  },
  {
    key: 'daftar',
    name: ['Daftar', 'Notebook', 'Тетрадь'],
    note: [
      'Qog‘oz daftar uslubi: tinch ranglar, qo‘lda yozilgan sana va chizma rasmlar.',
      'A paper notebook look: calm colours, a handwritten date and drawn pictures.',
      'Стиль бумажной тетради: спокойные цвета, рукописная дата и рисунки.',
    ],
    access: 'premium',
    status: 'active',
    colors: {
      light: {
        page: '#FCF7EF',
        card: '#FFFAF2',
        soft: '#FAF0E3',
        line: '#D6CFC2',
        title: '#221F19',
        text: '#49463E',
        name: '#16533E',
        link: '#16533E',
        date: '#B34014',
        pen: '#EF692C',
        button: '#1E201C',
        buttonText: '#FFFAF2',
      },
      dark: {
        page: '#1E2424',
        card: '#293130',
        soft: '#252C2B',
        line: '#3C4644',
        title: '#F9F3E7',
        text: '#E0DBCF',
        name: '#AAE2C9',
        link: '#AAE2C9',
        date: '#FFB488',
        pen: '#FF9662',
        button: '#FFF5DE',
        buttonText: '#20221E',
      },
    },
    fonts: { title: 'DM Serif Display', text: 'DM Sans', hand: 'Caveat' },
    preview: D + 'preview.webp',
    heroes: [D + 'hero-boy.webp', D + 'hero-girl.webp', D + 'hero-neutral.webp'],
    covers: {
      'tad-asoslari/m1': D + 'cover-shop.webp',
      'tad-asoslari/m2': D + 'cover-customer.webp',
      'tad-asoslari/m3': D + 'cover-prototype.webp',
      'tad-asoslari/m4': D + 'cover-register.webp',
      'tad-asoslari/m5': D + 'cover-tax.webp',
      'tad-asoslari/m6': D + 'cover-model.webp',
      'tad-asoslari/m7': D + 'cover-crm.webp',
      'tad-asoslari/m8': D + 'cover-ads.webp',
      'tad-asoslari/m9': D + 'cover-pitch.webp',
      'tad-asoslari/m10': D + 'cover-sales.webp',
      'tad-asoslari/m11': D + 'cover-price.webp',
      'tad-asoslari/m12': D + 'cover-cash.webp',
      'tad-asoslari/m13': D + 'cover-finance.webp',
      'tad-asoslari/m14': D + 'cover-export.webp',
      'tad-asoslari/m15': D + 'cover-group.webp',
    },
    sections: {
      courses: D + 'cap.webp',
      library: D + 'book.webp',
      arena: D + 'flags.webp',
      services: D + 'idea.webp',
      team: D + 'cover-team.webp',
    },
  },
];

export const skinOf = (key: unknown) => SKINS.find((s) => s.key === key);
/** Tanlash mumkin bo‘lgan dizayn (ro‘yxatda bor va e’lon qilingan). */
export const isSkin = (key: unknown): key is string => skinOf(key)?.status === 'active';
export const skinName = (s: SkinDef, lang: Lang) =>
  s.name[lang === 'en' ? 1 : lang === 'ru' ? 2 : 0];
export const skinNote = (s: SkinDef, lang: Lang) =>
  s.note[lang === 'en' ? 1 : lang === 'ru' ? 2 : 0];

/** Tasodifiy, lekin har foydalanuvchida barqaror boshlang‘ich rasm (sahifa yangilanganda sakramaydi). */
export function heroIndex(seed: string, count: number) {
  if (count < 1) return 0;
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h % count;
}
