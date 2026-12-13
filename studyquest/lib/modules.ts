/* 🧭 Platformaning tasdiqlangan asosiy bo'limlari (modullar). Yangi asosiy bo'lim faqat egasining roziligi bilan
   qo'shiladi. Menyuda faqat ishlaydigan («live») bo'limlar ko'rinadi; «planned» — keyingi bosqichlarda ulanadi
   (bo'sh sahifa yoki «tez kunda» kartasi ko'rsatilmaydi).
   Telefonning pastki menyusida ko'pi bilan 5 ta band: avval «primary» bo'limlar; ularning bir qismi hali tayyor
   bo'lmasa, bo'sh joyga ikkinchi darajali bo'limlar (Kutubxona, Arena) tartib bilan qo'yiladi. */
import type { Feature } from './student-limits';

export type ModuleId =
  | 'home'
  | 'courses'
  | 'library'
  | 'grants'
  | 'services'
  | 'store'
  | 'discounts'
  | 'arena'
  | 'profile';

export type PlatformModule = {
  id: ModuleId;
  /** #hash manzili */
  href: string;
  name: [string, string, string];
  /** pastki menyudagi qisqa nom */
  short?: [string, string, string];
  status: 'live' | 'planned';
  /** telefonning pastki menyusidagi asosiy band */
  primary?: boolean;
  /** «Talabalar bilan ishlash → Bo'limlar» da guruh yoki talabaga yopilishi mumkin */
  feature?: Feature;
};

export const MODULES: PlatformModule[] = [
  {
    id: 'home',
    href: 'home',
    name: ['Bosh sahifa', 'Home', 'Главная'],
    short: ['Asosiy', 'Home', 'Главная'],
    status: 'live',
    primary: true,
  },
  {
    id: 'courses',
    href: 'courses',
    name: ['Kurslar', 'Courses', 'Курсы'],
    status: 'live',
    primary: true,
    feature: 'lessons',
  },
  {
    id: 'library',
    href: 'library',
    name: ['Kutubxona', 'Library', 'Библиотека'],
    status: 'live',
    feature: 'library',
  },
  {
    id: 'grants',
    href: 'grants',
    name: ['Grantlar', 'Scholarships', 'Гранты'],
    status: 'planned',
    primary: true,
  },
  {
    id: 'services',
    href: 'services',
    name: ['Xizmatlar', 'Services', 'Услуги'],
    status: 'live',
    primary: true,
    feature: 'services',
  },
  { id: 'store', href: 'store', name: ['Do‘kon', 'Store', 'Магазин'], status: 'planned' },
  {
    id: 'discounts',
    href: 'discounts',
    name: ['Chegirmalar', 'Discounts', 'Скидки'],
    status: 'planned',
  },
  {
    id: 'arena',
    href: 'arena',
    name: ['Arena', 'Arena', 'Арена'],
    status: 'live',
    feature: 'arena',
  },
  {
    id: 'profile',
    href: 'profile',
    name: ['Profil', 'Profile', 'Профиль'],
    status: 'live',
    primary: true,
  },
];

export type ModuleContext = {
  /** guruh yoki talabaga yopilgan bo'limlar */
  closed: Feature[];
  /** «Xizmatlar» administrator tomonidan ochilganmi (Play Market ilovasida doim yopiq) */
  services: boolean;
};

/** Hozir foydalanuvchiga ochiq bo'limlar (menyu tartibida). */
export function availableModules(ctx: ModuleContext) {
  return MODULES.filter(
    (m) =>
      m.status === 'live' &&
      !(m.feature && ctx.closed.includes(m.feature)) &&
      !(m.id === 'services' && !ctx.services),
  );
}

/** Telefonning pastki menyusi: ko'pi bilan 5 ta band, «Profil» doim oxirida. */
export function mobileModules(ctx: ModuleContext, max = 5) {
  const open = availableModules(ctx);
  const primary = open.filter((m) => m.primary && m.id !== 'profile');
  const fill = open.filter((m) => !m.primary && m.id !== 'profile');
  const list = [...primary];
  for (const m of fill) if (list.length < max - 1) list.push(m);
  const profile = open.find((m) => m.id === 'profile');
  return profile ? [...list.slice(0, max - 1), profile] : list.slice(0, max);
}

/** Hash manzili qaysi bo'limga tegishli (menyuda faol bandni belgilash uchun). */
export function moduleOf(view: string): ModuleId | null {
  const main = view.split('/')[0];
  if (main === 'course' || main === 'courses' || main === 'lesson' || main === 'quiz')
    return 'courses';
  if (main === 'slides') return 'services';
  if (main === 'badges') return 'profile';
  return MODULES.some((m) => m.id === main) ? (main as ModuleId) : null;
}
