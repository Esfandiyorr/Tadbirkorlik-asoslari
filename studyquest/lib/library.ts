/* 📚 Kutubxona: server ham, brauzer ham ishlatadigan umumiy turlar (server qismi — lib/server/library.ts). */

export const LIBRARY_KINDS = [
  'book',
  'textbook',
  'guide',
  'slides',
  'pdf',
  'article',
  'video',
  'web',
  'law',
  'template',
  'other',
] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];
export const LIBRARY_LANGUAGES = ['uz', 'en', 'ru'] as const;
export type LibraryLanguage = (typeof LIBRARY_LANGUAGES)[number];
export const LIBRARY_LANGUAGE_NAME = { uz: 'O‘zbekcha', en: 'English', ru: 'Русский' };
/* 10: kim ocha oladi. Tekshiruv serverda (ro'yxat, havola va faylning o'zi uchun bir xil). */
export const LIBRARY_ACCESS = ['all', 'signed', 'course', 'premium', 'staff'] as const;
export type LibraryAccess = (typeof LIBRARY_ACCESS)[number];
export const ACCESS_INFO: Record<LibraryAccess, string> = {
  all: 'Hammaga ochiq',
  signed: 'Saytga kirganlarga',
  course: 'Shu kursga ruxsati borlarga',
  premium: 'Premium obunachilarga',
  staff: 'Faqat xodimlarga',
};
/** Foydalanish huquqi: fayl saytga faqat tarqatishga asos bo'lsa qo'yiladi. */
export const LIBRARY_RIGHTS = ['own', 'open', 'public', 'permitted', 'link'] as const;
export type LibraryRights = (typeof LIBRARY_RIGHTS)[number];
export const RIGHTS_INFO: Record<LibraryRights, [string, string, string]> = {
  own: ['O‘zimizning material', 'Our own material', 'Собственный материал'],
  open: ['Ochiq litsenziya', 'Open licence', 'Открытая лицензия'],
  public: ['Umumiy foydalanishda', 'Public domain', 'Общественное достояние'],
  permitted: ['Muallif ruxsati bilan', 'With the author’s permission', 'С разрешения автора'],
  link: ['Manbaga havola', 'Link to the source', 'Ссылка на источник'],
};
/** Shu huquq bilan faylni saytga qo'yish (va ruxsat berilsa yuklab olish) mumkinmi. */
export const mayHost = (r?: LibraryRights) => !!r && r !== 'link';
export const LIBRARY_STATES = ['draft', 'review', 'published', 'archived'] as const;
export type LibraryState = (typeof LIBRARY_STATES)[number];
export const STATE_INFO: Record<LibraryState, string> = {
  draft: 'Qoralama',
  review: 'Tekshiruvda',
  published: 'Nashr qilingan',
  archived: 'Arxivda',
};
export const FILE_TYPES = ['pdf', 'pptx', 'docx', 'xlsx'] as const;
export type FileType = (typeof FILE_TYPES)[number];
export const FILE_NAME: Record<FileType, string> = {
  pdf: 'PDF',
  pptx: 'PowerPoint',
  docx: 'Word',
  xlsx: 'Excel',
};
/** 🔥 tayyor katalog manbasi: Mutolaa'ning «Eng ko‘p o‘qilgan» to'plami */
export const LIBRARY_POPULAR_SOURCE = 'https://mutolaa.com/uz/book-bucket/17';
export type LibraryItem = {
  id: string;
  kind: LibraryKind;
  /** nomi */
  h: string;
  /** muallif yoki manba */
  a?: string;
  /** qisqa izoh */
  t?: string;
  /** https://… havola (obunasiz foydalanuvchiga 💎 manbada berilmaydi) */
  link?: string;
  language?: LibraryLanguage;
  /** 🔥 Mutolaa'ning «Eng ko‘p o‘qilgan» ro'yxatidan (tayyor katalog) */
  popular?: true;
  /** havola to'g'ridan-to'g'ri PDF beradi — sayt ichidagi o'quvchida ochishga urinib ko'riladi */
  pdf?: true;
  /** muqova rasmi (/api/site/img/lb-<id>?v=…) */
  img?: string;
  /** 💎 faqat obunachilar uchun */
  pro?: boolean;
  /** bu foydalanuvchiga yopiq — havola va fayl berilmaydi */
  locked?: boolean;
  /** nega yopiq: obuna, kursga ruxsat yoki saytga kirish kerak */
  why?: 'premium' | 'course' | 'signed';
  /** qaysi kurs va mavzuga tegishli (id) */
  course?: string;
  lesson?: string;
  rights?: LibraryRights;
  /** faylni yuklab olish mumkin */
  dl?: true;
  /** 📖 saytga yuklangan kitob (PDF) — sayt ichida o'qiladi; v — versiya (bo'laklar manzilida) */
  file?: BookFile;
  /** shu kitobni o'qiganlar soni */
  readers?: number;
  at: number;
};
/** Havoladagi PDF sayt ichida ochiladimi (https va .pdf yoki katalogda pdf belgisi; 💎 yopiq bo'lmasa). */
export function pdfLink(item: LibraryItem): string | null {
  if (item.locked || item.file || !item.link || item.kind === 'video') return null;
  try {
    const u = new URL(item.link);
    return u.protocol === 'https:' && (item.pdf || /\.pdf$/i.test(u.pathname)) ? item.link : null;
  } catch {
    return null;
  }
}
export type BookFile = {
  size: number;
  chunks: number;
  pages?: number;
  v: string;
  /** ☁️ Cloudflare R2 da saqlanadi (aks holda — sayt bazasida bo'laklar) */
  store?: 'r2';
  /** yo'q bo'lsa — PDF */
  type?: Exclude<FileType, 'pdf'>;
};
export const fileType = (f: Pick<BookFile, 'type'>): FileType => f.type || 'pdf';
export const sizeText = (n: number) =>
  n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

/* ---------- 10: boshqaruv ---------- */
export type LibraryAdminItem = Omit<LibraryItem, 'locked' | 'why'> & {
  state: LibraryState;
  access: LibraryAccess;
  /** huquq asosi (litsenziya nomi, ruxsat sanasi) — faqat xodimga */
  note?: string;
  /** shu sanada qayta tekshirilsin (YYYY-MM-DD) */
  reviewBy?: string;
  /** oxirgi marta dolzarbligi tekshirilgan vaqt */
  checked?: number;
  /** tekshiruvdan qaytarilgan sabab */
  back?: string;
  upd: number;
  /** oldingi fayl versiyalari (mazmunsiz) */
  log?: { v: string; at: number; size: number; type: FileType }[];
  /** yuklanayotgan yangi versiya */
  next?: { size: number; type: FileType; at: number };
  /** e'tibor kerak bo'lgan holatlar */
  flags: LibraryFlag[];
  v: number;
};
export const LIBRARY_FLAGS = {
  due: 'Qayta tekshirish muddati keldi',
  old: 'Bir yildan beri tekshirilmagan',
  rights: 'Foydalanish huquqi ko‘rsatilmagan',
  upload: 'Fayl oxirigacha yuklanmagan',
} as const;
export type LibraryFlag = keyof typeof LIBRARY_FLAGS;
export type LibraryAdminView = {
  items: LibraryAdminItem[];
  storage: { where: 'r2' | 'db' | 'disk'; used: number; limit: number | null; max: number };
  can: { edit: boolean; approve: boolean; remove: boolean };
};

/* 📖 Sayt ichida o'qiladigan kitoblar (PDF). Vercel bitta so'rovda 4,5 MB dan ortiq qabul qilmaydi va bermaydi —
   fayl 2,5 MB lik bo'laklarga bo'linib yuklanadi va o'qishda brauzerda qayta yig'iladi. */
export const BOOK_CHUNK = 2.5 * 1024 * 1024;
export const BOOK_MAX = 40 * 1024 * 1024;
/** ☁️ R2 ulangan bo'lsa — bitta kitob 200 MB gacha (fayl brauzerdan to'g'ridan-to'g'ri R2 ga yuklanadi) */
export const BOOK_MAX_R2 = 200 * 1024 * 1024;
/** R2 ulanmagan bo'lsa — sayt bazasidagi barcha kitoblar jami shu hajmdan oshmaydi (baza to'lib qolmasin) */
export const DB_BOOKS_LIMIT = 300 * 1024 * 1024;
/** Bitta kitob bo'yicha o'qish: p — oxirgi o'qilgan sahifa, n — jami sahifa, t — o'qish vaqti (soniya). */
export type ReadProgress = { p: number; n: number; t: number; at: number; done?: boolean };
/** Foydalanuvchining o'qishi: kitoblar bo'yicha va kunlar bo'yicha (Toshkent sanasi → soniya). */
export type MyReading = {
  books: Record<string, ReadProgress>;
  days: Record<string, number>;
  /** ❤️ sevimli kitoblar (kitob → qo'shilgan vaqt) */
  fav?: Record<string, number>;
};
/** Toshkent bo'yicha sana «2026-11-29». */
export const readingDay = (t: number) => new Date(t + 18000000).toISOString().slice(0, 10);
/** Ketma-ket o'qilgan kunlar (bugun yoki kecha bilan tugasa). */
export function readingStreak(days: Record<string, number>, now = Date.now()) {
  let n = 0;
  let t = now;
  if (!(days[readingDay(t)] >= 60)) t -= 86400000;
  while (days[readingDay(t)] >= 60) {
    n++;
    t -= 86400000;
  }
  return n;
}
export const LIBRARY_KIND: Record<LibraryKind, { icon: string; name: [string, string, string] }> = {
  book: { icon: '📕', name: ['Kitob', 'Book', 'Книга'] },
  textbook: { icon: '📗', name: ['Darslik', 'Textbook', 'Учебник'] },
  guide: { icon: '📘', name: ['O‘quv qo‘llanma', 'Study guide', 'Учебное пособие'] },
  slides: { icon: '📊', name: ['Taqdimot', 'Slides', 'Презентация'] },
  pdf: { icon: '📑', name: ['PDF material', 'PDF material', 'PDF-материал'] },
  article: { icon: '📰', name: ['Ilmiy maqola', 'Research article', 'Научная статья'] },
  video: { icon: '🎬', name: ['Videodars', 'Video lesson', 'Видеоурок'] },
  web: { icon: '🌐', name: ['Internet manba', 'Web resource', 'Интернет-ресурс'] },
  law: { icon: '⚖️', name: ['Qonun va hujjat', 'Law or document', 'Закон и документ'] },
  template: { icon: '📄', name: ['Shablon', 'Template', 'Шаблон'] },
  other: { icon: '🔗', name: ['Boshqa', 'Other', 'Другое'] },
};

/* 💎 Obuna (premium) — umumiy turlar (server qismi — lib/server/premium.ts). */
export type PremiumInfo = {
  /** narx matni, masalan «25 000 so'm / oy» (eski yozuvlar) */
  price: string;
  /** qo'shimcha yo'riqnoma (talabaga ko'rsatiladi) */
  how: string;
  /** 💳 karta raqami va egasi — «Obuna bo'lish» oynasida ko'rsatiladi */
  card: string;
  holder: string;
};
export type PremiumState = {
  /** obuna amalda (o'qituvchi va administratorda doim) */
  active: boolean;
  /** shu vaqtgacha (0 — yo'q) */
  until: number;
  staff: boolean;
  /** 💎 tanlangan profil bezagi (lib/premium-look.ts) */
  look?: string;
};
