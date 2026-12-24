/* 🎨 10.3: dizayn sozlamalari — faqat ro'yxatdagi maydonlar va xavfsiz chegaralar. CSS, HTML yoki JavaScript kodi
   qabul qilinmaydi: rang — #rrggbb, son — chegarada, shrift va blok — ro'yxatdan. Shu qiymatlardan CSS
   o'zgaruvchilari hosil bo'ladi (themeVars), uslublarning o'zi app/cms-theme.css da yozilgan. */

/* ---------- 🎨 ranglar ---------- */
export const COLORS = [
  'page',
  'soft',
  'card',
  'text',
  'muted',
  'title',
  'button',
  'buttonText',
  'link',
  'accent',
  'menu',
  'border',
  'progress',
  'success',
  'warning',
  'danger',
] as const;
export type ColorKey = (typeof COLORS)[number];
export const COLOR_TITLE: Record<ColorKey, string> = {
  page: 'Asosiy fon',
  soft: 'Ikkinchi fon',
  card: 'Kartochka foni',
  text: 'Asosiy matn',
  muted: 'Ikkinchi darajali matn',
  title: 'Sarlavha',
  button: 'Tugma',
  buttonText: 'Tugma matni',
  link: 'Havola',
  accent: 'Urg‘u (sana va belgilar)',
  menu: 'Menyu foni',
  border: 'Chegara',
  progress: 'Progress',
  success: 'Muvaffaqiyat',
  warning: 'Ogohlantirish',
  danger: 'Xatolik',
};
export type Palette = Record<ColorKey, string>;
export const HEX = /^#[0-9a-f]{6}$/;

/* ---------- 🔤 shriftlar ---------- */
export const FONT_ROLES = ['h1', 'h2', 'body', 'button', 'menu', 'number', 'deco'] as const;
export type FontRole = (typeof FONT_ROLES)[number];
export const FONT_ROLE_TITLE: Record<FontRole, string> = {
  h1: 'Asosiy sarlavhalar',
  h2: 'Kichik sarlavhalar',
  body: 'Oddiy matn',
  button: 'Tugmalar',
  menu: 'Menyular',
  number: 'Raqamlar',
  deco: 'Dekorativ yozuvlar',
};
export type FontDef = {
  id: string;
  name: string;
  /** CSS dagi nomi (app/cms-fonts.css) — bo'sh bo'lsa qurilma shrifti */
  family: string;
  fallback: string;
  /** faqat bezak: uzun o'quv matnida, tugma va menyuda tanlab bo'lmaydi */
  deco?: true;
  weights: [number, number];
};
const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const SERIF = "Georgia, 'Times New Roman', serif";
const HAND = "'Segoe Print', 'Comic Sans MS', cursive";
/** Hammasi o'z serverimizdan (public/fonts), SIL Open Font License 1.1, lotin (O‘, G‘) va kirill harflari bilan. */
export const FONTS: FontDef[] = [
  { id: 'system', name: 'Qurilma shrifti', family: '', fallback: SANS, weights: [400, 800] },
  { id: 'inter', name: 'Inter', family: 'UniStay Inter', fallback: SANS, weights: [100, 900] },
  { id: 'nunito', name: 'Nunito', family: 'UniStay Nunito', fallback: SANS, weights: [200, 1000] },
  {
    id: 'montserrat',
    name: 'Montserrat',
    family: 'UniStay Montserrat',
    fallback: SANS,
    weights: [100, 900],
  },
  { id: 'rubik', name: 'Rubik', family: 'UniStay Rubik', fallback: SANS, weights: [300, 900] },
  { id: 'lora', name: 'Lora', family: 'UniStay Lora', fallback: SERIF, weights: [400, 700] },
  {
    id: 'playfair',
    name: 'Playfair Display',
    family: 'UniStay Playfair',
    fallback: SERIF,
    weights: [400, 900],
  },
  {
    id: 'comfortaa',
    name: 'Comfortaa',
    family: 'UniStay Comfortaa',
    fallback: SANS,
    deco: true,
    weights: [300, 700],
  },
  {
    id: 'caveat',
    name: 'Caveat (qo‘lyozma)',
    family: 'UniStay Caveat',
    fallback: HAND,
    deco: true,
    weights: [400, 700],
  },
];
export const fontOf = (id: string) => FONTS.find((f) => f.id === id) || FONTS[0];
/** Dekorativ shrift faqat sarlavha va bezak yozuvlarida. */
export const DECO_ROLES: readonly FontRole[] = ['h1', 'deco'];
export type FontAlign = 'left' | 'center';
export type FontSpec = {
  font: string;
  /** px */
  size: number;
  weight: number;
  line: number;
  /** em */
  track: number;
  align: FontAlign;
};
export const FONT_LIMITS: Record<FontRole, { size: [number, number]; line: [number, number] }> = {
  h1: { size: [24, 44], line: [1.05, 1.6] },
  h2: { size: [16, 28], line: [1.1, 1.6] },
  body: { size: [14, 19], line: [1.4, 2] },
  button: { size: [14, 18], line: [1.1, 1.6] },
  menu: { size: [13, 18], line: [1.1, 1.7] },
  number: { size: [18, 40], line: [1, 1.5] },
  deco: { size: [13, 34], line: [1, 1.6] },
};
export const WEIGHTS = [300, 400, 500, 600, 700, 800] as const;
export const TRACK: [number, number] = [-0.04, 0.12];
/** Joylashuvi (chap yoki markaz) faqat sarlavha va bezakda ma'noga ega. */
export const ALIGN_ROLES: readonly FontRole[] = ['h1', 'h2', 'deco'];

/* ---------- 🔘 tugma va kartochkalar ---------- */
export const SHAPE_LIMITS = {
  buttonRadius: [0, 30],
  buttonHeight: [44, 60],
  buttonBorder: [0, 3],
  cardRadius: [0, 32],
  cardBorder: [0, 3],
  cardGap: [8, 32],
  cardPad: [12, 32],
  icon: [16, 28],
} as const satisfies Record<string, readonly [number, number]>;
export type ShapeNumber = keyof typeof SHAPE_LIMITS;
export const SHAPE_TITLE: Record<ShapeNumber, string> = {
  buttonRadius: 'Tugma burchagi',
  buttonHeight: 'Tugma balandligi',
  buttonBorder: 'Tugma chegarasi',
  cardRadius: 'Kartochka burchagi',
  cardBorder: 'Kartochka chegarasi',
  cardGap: 'Kartochkalar oralig‘i',
  cardPad: 'Ichki bo‘shliq',
  icon: 'Ikonka o‘lchami',
};
export const SHADOWS = ['none', 'soft', 'medium', 'strong'] as const;
export type Shadow = (typeof SHADOWS)[number];
export const SHADOW_TITLE: Record<Shadow, string> = {
  none: 'Soyasiz',
  soft: 'Yengil',
  medium: 'O‘rtacha',
  strong: 'Kuchli',
};
export const RATIOS = ['16:9', '3:2', '4:3', '1:1'] as const;
export type Ratio = (typeof RATIOS)[number];
export const BUTTON_SHAPES = ['square', 'round', 'pill'] as const;
export type ButtonShape = (typeof BUTTON_SHAPES)[number];
export const BUTTON_SHAPE_TITLE: Record<ButtonShape, string> = {
  square: 'To‘g‘ri burchakli',
  round: 'Yumaloq burchakli',
  pill: 'Kapsula',
};
export const CARD_SHAPES = ['flat', 'outline', 'raised'] as const;
export type CardShape = (typeof CARD_SHAPES)[number];
export const CARD_SHAPE_TITLE: Record<CardShape, string> = {
  flat: 'Tekis',
  outline: 'Chegarali',
  raised: 'Ko‘tarilgan',
};
export type ShapeSpec = Record<ShapeNumber, number> & {
  buttonShape: ButtonShape;
  buttonShadow: Shadow;
  cardShape: CardShape;
  cardShadow: Shadow;
  coverRatio: Ratio;
};

/* ---------- 🧩 bosh sahifa bo'limlari ---------- */
export const BLOCKS = [
  'greeting',
  'hero',
  'today',
  'continue',
  'reminders',
  'news',
  'points',
  'courses',
  'services',
  'library',
  'arena',
  'tips',
  'orders',
] as const;
export type BlockId = (typeof BLOCKS)[number];
export const BLOCK_TITLE: Record<BlockId, string> = {
  greeting: 'Salomlashuv',
  hero: 'Bosh sahifa illustratsiyasi',
  today: 'Bugungi vazifalar',
  continue: 'Darsni davom ettirish',
  reminders: 'Eslatmalar',
  news: 'E’lonlar',
  points: 'Ball va reyting',
  courses: 'Kurslar',
  services: 'Xizmatlar',
  library: 'Kutubxona',
  arena: 'Arena',
  tips: 'Shaxsiy tavsiyalar',
  orders: 'Buyurtmalar holati',
};
/** Yashirib bo'lmaydi: majburiy ta'lim, imtihon va muddat ogohlantirishlari shu bo'limlarda. */
export const LOCKED_BLOCKS: readonly BlockId[] = ['today', 'continue', 'reminders', 'news'];
export type BlockList = { order: BlockId[]; hidden: BlockId[] };
/** null — dizaynning o'z (koddagi) joylashuvi. mobile null — kompyuterdagidek. */
export type LayoutSpec = { desktop: BlockList; mobile: BlockList | null } | null;
export function cleanBlocks(b: Partial<BlockList> | null | undefined): BlockList {
  const order = (b?.order || []).filter((x, i, a) => BLOCKS.includes(x) && a.indexOf(x) === i);
  return {
    // ro'yxatda yo'q bo'lim (masalan, keyin qo'shilgani) yo'qolib qolmaydi — oxiriga tushadi
    order: [...order, ...BLOCKS.filter((x) => !order.includes(x))],
    hidden: BLOCKS.filter((x) => (b?.hidden || []).includes(x) && !LOCKED_BLOCKS.includes(x)),
  };
}

/* ---------- ✨ animatsiyalar ---------- */
export const MOTIONS = ['fade', 'rise', 'slide', 'press', 'page', 'progress', 'art'] as const;
export type MotionId = (typeof MOTIONS)[number];
export const MOTION_TITLE: Record<MotionId, string> = {
  fade: 'Sekin paydo bo‘lish',
  rise: 'Pastdan yengil chiqish',
  slide: 'Yumshoq siljish',
  press: 'Tugma bosilgandagi animatsiya',
  page: 'Sahifalar almashinuvi',
  progress: 'Progress animatsiyasi',
  art: 'Illustratsiyalarning yengil harakati',
};
export const MOTION_LEVELS = ['off', 'min', 'normal', 'active'] as const;
export type MotionLevel = (typeof MOTION_LEVELS)[number];
export const MOTION_LEVEL_TITLE: Record<MotionLevel, string> = {
  off: 'O‘chirilgan',
  min: 'Minimal',
  normal: 'Oddiy',
  active: 'Faol',
};
export type MotionSpec = { level: MotionLevel; use: MotionId[] };

/* ---------- 📦 dizayn ---------- */
export const SPEC_VERSION = 1;
/** Qaysi tayyor dizaynning sahifa tuzilishi asos: asl (kartochkali) yoki daftar (kundalik). */
export const BASES = ['asl', 'daftar'] as const;
export type ThemeBase = (typeof BASES)[number];
export type ThemeSpec = {
  sv: number;
  base: ThemeBase;
  colors: { light: Palette; dark: Palette };
  fonts: Record<FontRole, FontSpec>;
  shape: ShapeSpec;
  layout: LayoutSpec;
  motion: MotionSpec;
};

const f = (font: string, size: number, weight: number, line: number, track = 0): FontSpec => ({
  font,
  size,
  weight,
  line,
  track,
  align: 'left',
});
/** Tayyor dizaynlardan olinadigan boshlang'ich qiymatlar («nusxa olish» shulardan boshlanadi). */
export const BASE_SPEC: Record<ThemeBase, ThemeSpec> = {
  asl: {
    sv: SPEC_VERSION,
    base: 'asl',
    colors: {
      light: {
        page: '#f3f0fd',
        soft: '#f8f6ff',
        card: '#ffffff',
        text: '#252638',
        muted: '#5f6178',
        title: '#252638',
        button: '#6d28d9',
        buttonText: '#ffffff',
        link: '#6d28d9',
        accent: '#6d28d9',
        menu: '#ffffff',
        border: '#efecf8',
        progress: '#7c3aed',
        success: '#11734b',
        warning: '#8a5200',
        danger: '#b3261e',
      },
      dark: {
        page: '#14121f',
        soft: '#232339',
        card: '#1c1c2e',
        text: '#f0eff9',
        muted: '#a4a1be',
        title: '#f0eff9',
        button: '#7a4fe0',
        buttonText: '#ffffff',
        link: '#c3adff',
        accent: '#c3adff',
        menu: '#1c1c2e',
        border: '#2e2e3f',
        progress: '#a88bff',
        success: '#6fd8a7',
        warning: '#f5c26b',
        danger: '#ff9c93',
      },
    },
    fonts: {
      h1: f('system', 31, 700, 1.3, -0.02),
      h2: f('system', 19, 700, 1.3, -0.02),
      body: f('system', 15, 400, 1.5),
      button: f('system', 15, 600, 1.5),
      menu: f('system', 15, 500, 1.5),
      number: f('system', 25, 700, 1.5, -0.03),
      deco: f('system', 13, 600, 1.6),
    },
    shape: {
      buttonShape: 'round',
      buttonRadius: 12,
      buttonHeight: 44,
      buttonBorder: 0,
      buttonShadow: 'none',
      cardShape: 'raised',
      cardRadius: 20,
      cardBorder: 1,
      cardShadow: 'soft',
      cardGap: 18,
      cardPad: 18,
      icon: 19,
      coverRatio: '16:9',
    },
    layout: null,
    motion: { level: 'normal', use: ['press', 'progress'] },
  },
  daftar: {
    sv: SPEC_VERSION,
    base: 'daftar',
    colors: {
      light: {
        page: '#fcf7ef',
        soft: '#faf0e3',
        card: '#fffaf2',
        text: '#49463e',
        muted: '#615d53',
        title: '#221f19',
        button: '#1e201c',
        buttonText: '#fffaf2',
        link: '#16533e',
        accent: '#b34014',
        menu: '#fcf7ef',
        border: '#d6cfc2',
        progress: '#16533e',
        success: '#16533e',
        warning: '#8a4b0f',
        danger: '#a3271c',
      },
      dark: {
        page: '#1e2424',
        soft: '#252c2b',
        card: '#293130',
        text: '#e0dbcf',
        muted: '#c2bdb0',
        title: '#f9f3e7',
        button: '#fff5de',
        buttonText: '#20221e',
        link: '#aae2c9',
        accent: '#ffb488',
        menu: '#1e2424',
        border: '#45504e',
        progress: '#aae2c9',
        success: '#aae2c9',
        warning: '#f2c48a',
        danger: '#ffb0a4',
      },
    },
    fonts: {
      h1: f('playfair', 34, 400, 1.15),
      h2: f('playfair', 27, 400, 1.2),
      body: f('nunito', 15, 400, 1.5),
      button: f('nunito', 15, 700, 1.3),
      menu: f('nunito', 15, 600, 1.5),
      number: f('playfair', 34, 400, 1.15),
      deco: f('caveat', 26, 700, 1.2),
    },
    shape: {
      buttonShape: 'pill',
      buttonRadius: 12,
      buttonHeight: 44,
      buttonBorder: 0,
      buttonShadow: 'none',
      cardShape: 'outline',
      cardRadius: 18,
      cardBorder: 1,
      cardShadow: 'soft',
      cardGap: 18,
      cardPad: 18,
      icon: 19,
      coverRatio: '3:2',
    },
    layout: null,
    motion: { level: 'min', use: ['press', 'progress'] },
  },
};

/* ---------- 👁 kontrast (WCAG 2.2) ---------- */
export function luminance(hex: string) {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
/** [matn rangi, foni, kerakli nisbat]: 4.5 — oddiy matn (AA), 3 — katta matn va grafika. */
const PAIRS: [ColorKey, ColorKey, number][] = [
  ['text', 'page', 4.5],
  ['text', 'card', 4.5],
  ['text', 'soft', 4.5],
  ['text', 'menu', 4.5],
  ['muted', 'page', 4.5],
  ['muted', 'card', 4.5],
  ['title', 'page', 4.5],
  ['title', 'card', 4.5],
  ['buttonText', 'button', 4.5],
  ['button', 'page', 3],
  ['link', 'page', 4.5],
  ['link', 'card', 4.5],
  ['link', 'menu', 4.5],
  ['accent', 'page', 4.5],
  ['accent', 'card', 4.5],
  ['title', 'soft', 4.5],
  ['progress', 'card', 3],
  ['success', 'card', 4.5],
  ['warning', 'card', 4.5],
  ['danger', 'card', 4.5],
];
export type ContrastIssue = {
  mode: 'light' | 'dark';
  fg: ColorKey;
  bg: ColorKey;
  ratio: number;
  need: number;
  /** o'qib bo'lmaydi — nashr qilinmaydi (AA dan past, lekin 3 dan yuqori bo'lsa ham bloklanadi) */
  block: boolean;
};
export function contrastIssues(spec: Pick<ThemeSpec, 'colors'>): ContrastIssue[] {
  const out: ContrastIssue[] = [];
  for (const mode of ['light', 'dark'] as const)
    for (const [fg, bg, need] of PAIRS) {
      const p = spec.colors[mode];
      const ratio = Math.floor(contrast(p[fg], p[bg]) * 100) / 100;
      // tugma foni sahifadan yaxshi ajralmasa — faqat ogohlantirish (yozuvi baribir o'qiladi)
      if (ratio < need)
        out.push({ mode, fg, bg, ratio, need, block: !(fg === 'button' || fg === 'progress') });
    }
  return out;
}

/* ---------- ✅ tozalash: noma'lum maydon tashlanadi, son chegaraga keltiriladi ---------- */
const num = (v: unknown, [lo, hi]: readonly [number, number], def: number) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : def;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000;
};
const one = <T extends string>(v: unknown, list: readonly T[], def: T): T =>
  list.includes(v as T) ? (v as T) : def;
type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {};

export function cleanSpec(raw: unknown): ThemeSpec {
  const r = obj(raw);
  const base = one(r.base, BASES, 'asl');
  const d = BASE_SPEC[base];
  const palette = (v: unknown, def: Palette) =>
    Object.fromEntries(
      COLORS.map((k) => {
        const c = String(obj(v)[k] ?? '').toLowerCase();
        return [k, HEX.test(c) ? c : def[k]];
      }),
    ) as Palette;
  const colors = obj(r.colors),
    fonts = obj(r.fonts),
    shape = obj(r.shape),
    motion = obj(r.motion),
    layout = r.layout ? obj(r.layout) : null;
  return {
    sv: SPEC_VERSION,
    base,
    colors: {
      light: palette(colors.light, d.colors.light),
      dark: palette(colors.dark, d.colors.dark),
    },
    fonts: Object.fromEntries(
      FONT_ROLES.map((role) => {
        const x = obj(fonts[role]),
          def = d.fonts[role],
          found = FONTS.find((y) => y.id === x.font);
        const font = found && (!found.deco || DECO_ROLES.includes(role)) ? found.id : def.font;
        const w = num(x.weight, [300, 800], def.weight);
        return [
          role,
          {
            font,
            size: num(x.size, FONT_LIMITS[role].size, def.size),
            weight: WEIGHTS.reduce((a, b) => (Math.abs(b - w) < Math.abs(a - w) ? b : a)),
            line: num(x.line, FONT_LIMITS[role].line, def.line),
            track: num(x.track, TRACK, def.track),
            align: ALIGN_ROLES.includes(role)
              ? one(x.align, ['left', 'center'], def.align)
              : 'left',
          } satisfies FontSpec,
        ];
      }),
    ) as Record<FontRole, FontSpec>,
    shape: {
      ...(Object.fromEntries(
        (Object.keys(SHAPE_LIMITS) as ShapeNumber[]).map((k) => [
          k,
          num(shape[k], SHAPE_LIMITS[k], d.shape[k]),
        ]),
      ) as Record<ShapeNumber, number>),
      buttonShape: one(shape.buttonShape, BUTTON_SHAPES, d.shape.buttonShape),
      buttonShadow: one(shape.buttonShadow, SHADOWS, d.shape.buttonShadow),
      cardShape: one(shape.cardShape, CARD_SHAPES, d.shape.cardShape),
      cardShadow: one(shape.cardShadow, SHADOWS, d.shape.cardShadow),
      coverRatio: one(shape.coverRatio, RATIOS, d.shape.coverRatio),
    },
    layout: layout && layout.desktop ? cleanLayout(layout) : null,
    motion: {
      level: one(motion.level, MOTION_LEVELS, d.motion.level),
      use: MOTIONS.filter((m) =>
        Array.isArray(motion.use) ? motion.use.includes(m) : d.motion.use.includes(m),
      ),
    },
  };
}
export function cleanLayout(raw: unknown): NonNullable<LayoutSpec> {
  const r = obj(raw);
  return {
    desktop: cleanBlocks(obj(r.desktop) as Partial<BlockList>),
    mobile: r.mobile ? cleanBlocks(obj(r.mobile) as Partial<BlockList>) : null,
  };
}
/** Import va API: noma'lum maydon, kod yoki chegaradan tashqari qiymat bo'lsa — xato ro'yxati (jimgina tuzatilmaydi). */
export function specProblems(raw: unknown): string[] {
  const out: string[] = [];
  const clean = cleanSpec(raw) as unknown as Raw;
  const walk = (a: unknown, b: unknown, path: string) => {
    if (out.length > 20) return;
    if (Array.isArray(b) || b === null || typeof b !== 'object') {
      if (JSON.stringify(a) !== JSON.stringify(b)) out.push(path);
      return;
    }
    if (!a || typeof a !== 'object' || Array.isArray(a)) return void out.push(path);
    const keys = new Set([...Object.keys(a as Raw), ...Object.keys(b as Raw)]);
    for (const k of keys)
      if (!Object.prototype.hasOwnProperty.call(b, k)) out.push(path ? path + '.' + k : k);
      else walk((a as Raw)[k], (b as Raw)[k], path ? path + '.' + k : k);
  };
  walk(raw, clean, '');
  return out;
}

/* ---------- 🎛 CSS o'zgaruvchilari ---------- */
/** Yengil soya — tayyor dizaynning o'ziniki: o'zgartirilmagan nusxa aslidan farq qilmasin. */
const SOFT_SHADOW: Record<ThemeBase, [light: string, dark: string]> = {
  asl: [
    '0 1px 2px #2e10650a, 0 12px 30px -22px #2e106552',
    '0 1px 2px #0000004d, 0 12px 30px -22px #000000b3',
  ],
  daftar: [
    '0 1px 2px #3a2c1414, 0 10px 26px -22px #3a2c1466',
    '0 1px 2px #0000004d, 0 12px 30px -22px #000000b3',
  ],
};
const SHADOW_CSS: Record<Exclude<Shadow, 'soft'>, string> = {
  none: 'none',
  medium: '0 8px 24px -10px #00000047',
  strong: '0 14px 34px -10px #00000066',
};
export const familyCss = (id: string) => {
  const x = fontOf(id);
  return (x.family ? `'${x.family}', ` : '') + x.fallback;
};
/** Dizayn → CSS o'zgaruvchilari (yorug' yoki qorong'i). Hamma qiymat tekshirilgan ro'yxatdan. */
export function themeVars(spec: ThemeSpec, dark: boolean): Record<string, string> {
  const c = spec.colors[dark ? 'dark' : 'light'],
    s = spec.shape;
  const shadow = (x: Shadow) =>
    x === 'soft' ? SOFT_SHADOW[spec.base][dark ? 1 : 0] : SHADOW_CSS[x];
  const out: Record<string, string> = {};
  for (const k of COLORS) out['--t-' + k.replace(/[A-Z]/g, (x) => '-' + x.toLowerCase())] = c[k];
  // menyudagi tanlanmagan bandlar ikkinchi darajali rangda; menyu fonida o'qilmasa — asosiy matn rangida
  out['--t-menu-text'] = contrast(c.muted, c.menu) >= 4.5 ? c.muted : c.text;
  for (const r of FONT_ROLES) {
    const x = spec.fonts[r];
    out[`--t-${r}-font`] = familyCss(x.font);
    out[`--t-${r}-size`] = x.size + 'px';
    out[`--t-${r}-weight`] = String(x.weight);
    out[`--t-${r}-line`] = String(x.line);
    out[`--t-${r}-track`] = x.track + 'em';
    out[`--t-${r}-align`] = x.align;
  }
  out['--t-button-radius'] =
    s.buttonShape === 'square' ? '2px' : s.buttonShape === 'pill' ? '999px' : s.buttonRadius + 'px';
  out['--t-button-height'] = s.buttonHeight + 'px';
  out['--t-button-border'] = s.buttonBorder + 'px';
  out['--t-button-shadow'] = shadow(s.buttonShadow);
  out['--t-card-radius'] = s.cardRadius + 'px';
  out['--t-card-border'] =
    (s.cardShape === 'flat'
      ? 0
      : s.cardShape === 'outline'
        ? Math.max(1, s.cardBorder)
        : s.cardBorder) + 'px';
  out['--t-card-shadow'] = s.cardShape === 'raised' ? shadow(s.cardShadow) : 'none';
  out['--t-card-gap'] = s.cardGap + 'px';
  out['--t-card-pad'] = s.cardPad + 'px';
  out['--t-icon'] = s.icon + 'px';
  out['--t-cover-ratio'] = s.coverRatio.replace(':', ' / ');
  return out;
}
/** Dizaynda ishlatilgan shriftlar (faqat shular yuklanadi). */
export const usedFonts = (spec: ThemeSpec) =>
  Array.from(new Set(FONT_ROLES.map((r) => spec.fonts[r].font))).filter((x) => fontOf(x).family);
