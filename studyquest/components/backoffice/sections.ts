'use client';

/* 🛠 Sayt boshqaruvi (administrator): saytdagi matn, rasm, avatar, test va jonli testni dasturchiga yozmasdan
   o'zgartirish uchun yagona joy. Har bir ish — alohida kartochka; ichida qisqa izoh va oddiy shakllar. */

export const BO_SECTIONS = [
  'live',
  'quiz',
  'content',
  'avatars',
  'contacts',
  'news',
  'push',
  'promo',
  'video',
  'app',
  'library',
  'premium',
  'payments',
  'moliya',
  'courseAccess',
  'services',
  'exam',
  'learn',
  'staff',
  'edu',
  'dbSecurity',
  'backup',
  'system',
  'usage',
] as const;
export type BoSection = (typeof BO_SECTIONS)[number];
export const isBoSection = (v: string | undefined): v is BoSection =>
  (BO_SECTIONS as readonly string[]).includes(v || '');
export const KEY = 'sq-bo-section';

/** Boshqa joydan (masalan, yon menyudagi e'lonlar oynasidagi «+») kerakli bo'limni ochish. */
export function openBackOffice(section: BoSection) {
  try {
    sessionStorage.setItem(KEY, section);
    sessionStorage.setItem('sq-staff-tab', 'site');
  } catch {}
}
