import type { Lang } from './types';
import { cmsText } from './cms/runtime';
const words = {
  home: ['Bosh sahifa', 'Home', 'Главная'],
  courses: ['Kurslar', 'Courses', 'Курсы'],
  arena: ['Arena', 'Arena', 'Арена'],
  chat: ['Adminga xabar', 'Message the admin', 'Написать админу'],
  ranking: ['Reyting', 'Leaderboard', 'Рейтинг'],
  badges: ['Yutuqlar', 'Achievements', 'Достижения'],
  profile: ['Profil', 'Profile', 'Профиль'],
  teacher: ['O‘qituvchi', 'Teacher', 'Преподаватель'],
  admin: ['Boshqaruv', 'Administration', 'Управление'],
  welcome: ['Xush kelibsiz', 'Welcome back', 'С возвращением'],
  continue: ['O‘qishni davom ettiring', 'Continue learning', 'Продолжить обучение'],
  explore: ['Bilim sari yangi qadam', 'Your next step in learning', 'Ваш следующий шаг в обучении'],
  search: ['Dars yoki kurs qidiring…', 'Search lessons or courses…', 'Поиск урока или курса…'],
  featured: ['Siz uchun kurslar', 'Featured courses', 'Рекомендуемые курсы'],
  daily: ['Kunlik topshiriq', 'Daily challenge', 'Задание дня'],
  activity: ['Haftalik faollik', 'Weekly activity', 'Активность за неделю'],
  streak: ['Kunlik davomiylik', 'Study streak', 'Учебная серия'],
  lesson: ['Dars', 'Lesson', 'Урок'],
  progress: ['O‘qish jarayoni', 'Learning progress', 'Прогресс обучения'],
  login: ['Kirish', 'Log in', 'Войти'],
  logout: ['Chiqish', 'Log out', 'Выйти'],
  save: ['Saqlash', 'Save', 'Сохранить'],
  empty: ['Hali ma’lumot yo‘q', 'No activity yet', 'Данных пока нет'],
  all: ['Hammasi', 'All time', 'За всё время'],
  week: ['Haftalik', 'Weekly', 'За неделю'],
  month: ['Oylik', 'Monthly', 'За месяц'],
  privacy: ['Reytingda ko‘rinish', 'Show me on the leaderboard', 'Показывать меня в рейтинге'],
  theme: ['Tungi rejim', 'Dark mode', 'Тёмная тема'],
  notifications: ['Bildirishnomalar', 'Notifications', 'Уведомления'],
  demo: [
    'Demo muhit · haqiqiy ballar o‘zgarmaydi',
    'Demo environment · live scores stay unchanged',
    'Демо · реальные баллы не изменяются',
  ],
  level: ['Platforma darajasi', 'Platform level', 'Уровень платформы'],
  complete: ['Darsni yakunlash', 'Complete lesson', 'Завершить урок'],
  quiz: ['Bilimingizni tekshiring', 'Check your knowledge', 'Проверьте знания'],
  legacy: ['Mavjud hisob bilan kirish', 'Use existing account', 'Войти в существующий аккаунт'],
  teacherPanel: ['O‘qituvchi paneli', 'Teacher dashboard', 'Панель преподавателя'],
  adminPanel: ['Administrator paneli', 'Admin dashboard', 'Панель администратора'],
  begin: ['Boshlash', 'Start learning', 'Начать обучение'],
  install: ['Ilovani o‘rnatish', 'Install app', 'Установить приложение'],
  settings: ['Sozlamalar', 'Settings', 'Настройки'],
  navHome: ['Asosiy', 'Home', 'Главная'],
  navArena: ['Arena', 'Arena', 'Арена'],
  navBadges: ['Yutuqlar', 'Awards', 'Награды'],
  library: ['Kutubxona', 'Library', 'Библиотека'],
  navLibrary: ['Kitoblar', 'Library', 'Книги'],
  navServices: ['Xizmatlar', 'Services', 'Услуги'],
  services: ['Pullik xizmatlar', 'Paid services', 'Платные услуги'],
  menu: ['Asosiy menyu', 'Main menu', 'Главное меню'],
  tagline: [
    'Maqsad bilan o‘qing, ishonch bilan o‘sing.',
    'Learn with purpose. Grow with confidence.',
    'Учитесь с целью, растите с уверенностью.',
  ],
} as const;
export type Key = keyof typeof words;
/** Umumiy so'z. cms — shu joyning o'z kaliti: bir xil so'z ishlatilgan boshqa joylar o'zgarmaydi. */
export const t = (lang: Lang, key: Key, cms?: string) =>
  cmsText(lang, words[key][0], words[key][1], words[key][2], cms);
export function dateLabel(lang: Lang, time = Date.now()) {
  const d = new Date(time + 18000000),
    months =
      lang === 'uz'
        ? [
            'yanvar',
            'fevral',
            'mart',
            'aprel',
            'may',
            'iyun',
            'iyul',
            'avgust',
            'sentabr',
            'oktabr',
            'noyabr',
            'dekabr',
          ]
        : lang === 'ru'
          ? [
              'января',
              'февраля',
              'марта',
              'апреля',
              'мая',
              'июня',
              'июля',
              'августа',
              'сентября',
              'октября',
              'ноября',
              'декабря',
            ]
          : [
              'January',
              'February',
              'March',
              'April',
              'May',
              'June',
              'July',
              'August',
              'September',
              'October',
              'November',
              'December',
            ];
  return d.getUTCDate() + (lang === 'uz' ? '-' : ' ') + months[d.getUTCMonth()];
}
export function weekdayLabel(lang: Lang, time: number) {
  const n = new Date(time + 18000000).getUTCDay();
  return (
    lang === 'uz'
      ? ['Y', 'D', 'S', 'C', 'P', 'J', 'S']
      : lang === 'ru'
        ? ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб']
        : ['S', 'M', 'T', 'W', 'T', 'F', 'S']
  )[n];
}
/** Daraja, rol va yutuq nomlari — kalitlari lib/cms/extra-texts.ts da ro'yxatga olingan. */
export const LEVEL_NAMES: Record<string, readonly [string, string, string]> = {
  Beginner: ['Boshlovchi', 'Beginner', 'Начинающий'],
  Explorer: ['Izlanuvchi', 'Explorer', 'Исследователь'],
  Scholar: ['Bilimdon', 'Scholar', 'Знаток'],
  Expert: ['Mutaxassis', 'Expert', 'Эксперт'],
  Master: ['Usta', 'Master', 'Мастер'],
};
export const ROLE_NAMES: Record<string, readonly [string, string, string]> = {
  // 🐘 mustaqil (UZCLOUD) rejim: «talaba» tushunchasi yo'q — o'zi ro'yxatdan o'tgan har kim oddiy foydalanuvchi
  user: ['Foydalanuvchi', 'User', 'Пользователь'],
  independent: ['Mustaqil o‘quvchi', 'Independent learner', 'Самостоятельный ученик'],
  student: ['Foydalanuvchi', 'User', 'Пользователь'],
  teacher: ['O‘qituvchi', 'Teacher', 'Преподаватель'],
  // qo'shimcha rollar (faqat mustaqil rejim, «Hisoblar» sahifasidagi nomlar bilan bir xil)
  mentor: ['Mentor', 'Mentor', 'Ментор'],
  executor: ['Ijrochi', 'Service provider', 'Исполнитель'],
  moderator: ['Moderator', 'Moderator', 'Модератор'],
  admin: ['Administrator', 'Administrator', 'Администратор'],
};
/** Platforma yutuqlari (bazadagi inglizcha nomlar) — tanlangan tilda. */
export const BADGE_NAMES: Record<string, readonly [string, string, string]> = {
  first: ['Birinchi dars', 'First lesson', 'Первый урок'],
  quiz: ['Test chempioni', 'Quiz champion', 'Чемпион тестов'],
  perfect: ['Mukammal natija', 'Perfect score', 'Идеальный результат'],
  streak: ['7 kunlik seriya', 'Seven-day streak', 'Серия из 7 дней'],
  explorer: ['Bilim izlovchi', 'Knowledge explorer', 'Исследователь знаний'],
  course: ['Kurs ustasi', 'Course master', 'Мастер курса'],
  top: ['Guruh yetakchisi', 'Group leader', 'Лидер группы'],
  teacher: ['Ustoz e’tirofi', 'Teacher approved', 'Признание преподавателя'],
};
const named = (
  lang: Lang,
  d: readonly [string, string, string] | undefined,
  key: string,
  fallback: string,
) => (d ? cmsText(lang, d[0], d[1], d[2], key) : fallback);

export const levelLabel = (lang: Lang, name: string) =>
  named(lang, LEVEL_NAMES[name], 'points.level-' + name.toLowerCase() + '.label', name);
/** Rol nomi: student → Foydalanuvchi, teacher → O‘qituvchi, admin → Administrator. */
export function roleLabel(lang: Lang, role?: string, learnerType?: string, mode?: string) {
  if (!role) return '';
  const id =
    role === 'student' && mode === 'standalone'
      ? 'user'
      : role === 'student' && learnerType === 'independent'
        ? 'independent'
        : role;
  return named(lang, ROLE_NAMES[id], 'common.role-' + id + '.label', role);
}
export const badgeLabel = (lang: Lang, id: string, fallback: string) =>
  named(lang, BADGE_NAMES[id], 'points.badge-' + id + '.label', fallback);
