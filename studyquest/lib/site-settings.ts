/* 🏷 Platforma brendi va bosh sahifa tartibi — administrator «Sayt boshqaruvi → Brending» bo'limida o'zgartiradi.
   Server: lib/server/site-settings.ts (asl bazadagi site/settings). Brauzer va server uchun umumiy turlar va
   standart qiymatlar shu yerda. Brend nomi kurs nomlaridan alohida: platforma nomi o'zgarsa ham
   «Tadbirkorlik asoslari» kursi va eski havolalar o'zgarmaydi. */

export type Brand = {
  /** platforma nomi (sarlavha, menyu, ilova) */
  name: string;
  /** telefon ilovasi belgisi ostidagi qisqa nom */
  shortName: string;
  /** brauzer sarlavhasi */
  title: string;
  /** qisqa tavsif (qidiruv tizimlari va ilova do'koni uchun) */
  description: string;
  /** asosiy rang (#rrggbb) */
  accent: string;
  /** administrator yuklagan logotip (bo'sh — belgi va nom) */
  logo: string;
  /** administrator yuklagan belgi: favicon va telefon ilovasi belgisi (bo'sh — standart) */
  icon: string;
};

export const DEFAULT_BRAND: Brand = {
  name: 'Unistay',
  shortName: 'Unistay',
  title: 'Unistay',
  description: 'Talabalar platformasi: kurslar, kutubxona, xizmatlar va arena.',
  accent: '#5264b5',
  logo: '',
  icon: '',
};

/** Logotip va belgi saytdagi rasm almashtirish tizimida shu yo'llar bilan saqlanadi. */
export const BRAND_IMAGES = { logo: '/brand/logo.png', icon: '/brand/icon.png' } as const;

/* ---------- 🏠 Bosh sahifa bo'limlari ---------- */

export type HomeSectionId =
  | 'continue'
  | 'reading'
  | 'orders'
  | 'scholarships'
  | 'services'
  | 'products'
  | 'discounts'
  | 'arena';

export type HomeSectionInfo = {
  id: HomeSectionId;
  name: [string, string, string];
  /** bo'lim ishlaydigan modul tayyor bo'lmasa — bosh sahifada chiqmaydi (keyingi bosqichlarda ulanadi) */
  ready: boolean;
};

export const HOME_SECTIONS: HomeSectionInfo[] = [
  {
    id: 'continue',
    name: ['O‘qishni davom ettirish', 'Continue studying', 'Продолжить обучение'],
    ready: true,
  },
  {
    id: 'orders',
    name: ['Arizalar va buyurtmalar', 'Applications and orders', 'Заявки и заказы'],
    ready: true,
  },
  { id: 'reading', name: ['Kutubxona', 'Library', 'Библиотека'], ready: true },
  {
    id: 'scholarships',
    name: ['Yangi grantlar', 'New scholarships', 'Новые гранты'],
    ready: false,
  },
  {
    id: 'services',
    name: ['Mashhur xizmatlar', 'Popular services', 'Популярные услуги'],
    ready: true,
  },
  {
    id: 'products',
    name: ['Tanlangan mahsulotlar', 'Selected products', 'Избранные товары'],
    ready: false,
  },
  { id: 'discounts', name: ['Chegirmalar', 'Discounts', 'Скидки'], ready: false },
  { id: 'arena', name: ['Arena', 'Arena', 'Арена'], ready: true },
];

export type HomeLayout = { id: HomeSectionId; on: boolean }[];

export const DEFAULT_HOME: HomeLayout = HOME_SECTIONS.map((s) => ({ id: s.id, on: true }));

/** Saqlangan tartibni tozalash: noma'lum bo'limlar tashlanadi, yangilari oxiriga qo'shiladi. */
export function normalizeHome(raw: unknown): HomeLayout {
  const known = new Set(HOME_SECTIONS.map((s) => s.id));
  const seen = new Set<string>();
  const out: HomeLayout = [];
  if (Array.isArray(raw))
    for (const x of raw) {
      const id = (x as { id?: unknown })?.id;
      if (typeof id !== 'string' || !known.has(id as HomeSectionId) || seen.has(id)) continue;
      seen.add(id);
      out.push({ id: id as HomeSectionId, on: (x as { on?: unknown }).on !== false });
    }
  for (const s of HOME_SECTIONS) if (!seen.has(s.id)) out.push({ id: s.id, on: true });
  return out;
}

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function normalizeBrand(raw: unknown): Brand {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Brand, unknown>>;
  const text = (v: unknown, max: number, fallback: string) =>
    typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : fallback;
  const url = (v: unknown) =>
    typeof v === 'string' && /^\/api\/site\/img\/[A-Za-z0-9-]+\?v=[a-z0-9]+$/.test(v) ? v : '';
  return {
    name: text(r.name, 40, DEFAULT_BRAND.name),
    shortName: text(r.shortName, 20, DEFAULT_BRAND.shortName),
    title: text(r.title, 70, DEFAULT_BRAND.title),
    description: text(r.description, 200, DEFAULT_BRAND.description),
    accent:
      typeof r.accent === 'string' && HEX_COLOR.test(r.accent)
        ? r.accent.toLowerCase()
        : DEFAULT_BRAND.accent,
    logo: url(r.logo),
    icon: url(r.icon),
  };
}

export type SiteSettings = { brand: Brand; home: HomeLayout };
export const DEFAULT_SETTINGS: SiteSettings = { brand: DEFAULT_BRAND, home: DEFAULT_HOME };
