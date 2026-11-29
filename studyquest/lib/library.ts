/* 📚 Kutubxona: server ham, brauzer ham ishlatadigan umumiy turlar (server qismi — lib/server/library.ts). */

export const LIBRARY_KINDS = [
  'book',
  'guide',
  'article',
  'video',
  'law',
  'template',
  'other',
] as const;
export type LibraryKind = (typeof LIBRARY_KINDS)[number];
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
  /** muqova rasmi (/api/site/img/lb-<id>?v=…) */
  img?: string;
  /** 💎 faqat obunachilar uchun */
  pro?: boolean;
  /** 💎 manba, lekin bu foydalanuvchida obuna yo'q — havola yashirilgan */
  locked?: boolean;
  /** 📖 saytga yuklangan kitob (PDF) — sayt ichida o'qiladi; v — versiya (bo'laklar manzilida) */
  file?: BookFile;
  /** shu kitobni o'qiganlar soni */
  readers?: number;
  at: number;
};
export type BookFile = {
  size: number;
  chunks: number;
  pages?: number;
  v: string;
  /** ☁️ Cloudflare R2 da saqlanadi (aks holda — sayt bazasida bo'laklar) */
  store?: 'r2';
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
  guide: { icon: '📘', name: ['Qo‘llanma', 'Guide', 'Пособие'] },
  article: { icon: '📰', name: ['Maqola', 'Article', 'Статья'] },
  video: { icon: '🎬', name: ['Video', 'Video', 'Видео'] },
  law: { icon: '⚖️', name: ['Qonun va hujjat', 'Law or document', 'Закон и документ'] },
  template: { icon: '📄', name: ['Namuna', 'Template', 'Шаблон'] },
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
