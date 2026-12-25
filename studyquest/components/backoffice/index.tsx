'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronDown, Search, X } from 'lucide-react';
import { Button } from '../ui/button';
import { AvatarAdmin } from '../avatar-admin';
import { AnnounceAdmin } from './announce-admin';
import { PromoAdmin } from './promo-admin';
import { useApp } from '../provider';
import { useL } from './common';
import { LiveAdmin } from './live-admin';
import { TopicQuizAdmin } from './topic-quiz-admin';
import { ContentAdmin } from './content-admin';
import { AvatarLibraryAdmin } from './avatar-library-admin';
import { VideoAdmin } from './video-admin';
import { PushAdmin } from './push-admin';
import { AppAdmin } from './app-admin';
import { LibraryAdmin } from './library-admin';
import { PremiumAdmin } from './premium-admin';
import { PaymentsAdmin } from './payments-admin';
import { FinanceAdmin } from '../admin/finance';
import { CourseAccessAdmin } from './course-access-admin';
import { ServicesAdmin } from './services-admin';
import { ExamAdmin } from './exam-admin';
import { LearnAdmin } from './learn-admin';
import { RemindersAdmin } from './reminders-admin';
import { EduAdmin } from './edu-admin';
import { DbSecurityAdmin } from './db-security-admin';
import { BackupAdmin } from './backup-admin';
import { startEditMode } from '../site-content';
import { startEditor } from '../cms/editor-switch';
import { ContactsAdmin } from './contacts-admin';
import { StaffDuties } from '../admin/staff-duties';
import { SystemStatus } from '../admin/system-status';
import { UsageStats } from '../admin/usage-stats';
import { artSrc } from '@/lib/emoji-art';
import { KEY, type BoSection } from './sections';
/* 🐘 Mustaqil rejim: kartochka faqat o'z moduli yoqilganda ko'rinadi — bosilganda «yoqilmagan» chiqadigan bo'lim
   administratorni chalg'itmasin. Ro'yxatda yo'q kartochka doim ko'rinadi. «legacy-accounts» — faqat eski (Firebase)
   bazada ishlaydigan bo'limlar: mustaqil rejimda hech qachon yoqilmaydi. */
const CARD_MODULES: Record<string, string[]> = {
  payments: ['payments'],
  moliya: ['finance'],
  courseAccess: ['course-access', 'payments'],
  premium: ['payments'],
  services: ['services'],
  staff: ['staff-duties'],
  quiz: ['content'],
  video: ['content'],
  edu: ['content'],
  exam: ['exam'],
  learn: ['lesson-questions', 'lesson-resume', 'mistakes', 'arena'],
  library: ['library'],
  content: ['cms', 'content'],
  news: ['announcements'],
  push: ['content'],
  promo: ['content'],
  system: ['system-status'],
  usage: ['usage-stats'],
  backup: ['backup'],
  live: ['legacy-accounts'],
  avatars: ['content'],
  contacts: ['content'],
  dbSecurity: ['legacy-accounts'],
};

export function BackOffice({
  openTab,
  initialSection,
}: {
  openTab: (tab: string) => void;
  initialSection?: BoSection;
}) {
  const L = useL();
  const { data } = useApp();
  // 10.1: kontent moduli yoqilgan — «Dizayn va kontent» studiyasi; o'chirilgan bo'lsa avvalgi bo'lim
  const studio = !!data?.user?.cms?.includes('view');
  const [q, setQ] = useState('');
  const [section, setSection] = useState<BoSection | null>(() => {
    if (initialSection) return initialSection;
    if (typeof window === 'undefined') return null;
    try {
      return (sessionStorage.getItem(KEY) as BoSection) || null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      if (section) sessionStorage.setItem(KEY, section);
      else sessionStorage.removeItem(KEY);
    } catch {}
  }, [section]);
  const on = data?.enabledModules;
  const allCards: {
    id: BoSection | string;
    icon: string;
    title: string;
    text: string;
    tab?: string;
    action?: () => void;
    actionLabel?: string;
  }[] = [
    {
      id: 'payments',
      icon: '💳',
      title: L('To‘lovlar', 'Payments', 'Платежи'),
      text: L(
        'Obuna, kurs, avatar va xizmat to‘lovlarini tekshiring. Chekni ko‘ring, tasdiqlang yoki rad eting.',
        'Review subscription, course, avatar and service payments. Open receipts, approve or reject.',
        'Проверяйте оплату подписок, курсов, аватаров и услуг. Просматривайте чеки, подтверждайте или отклоняйте платежи.',
      ),
    },
    {
      id: 'moliya',
      icon: '🏦',
      title: L('Moliya', 'Finance', 'Финансы'),
      text: L(
        'To‘lovlarni tekshirish, pul qaytarish, hisobot, ulushlar va pul qabul qilinadigan rekvizit. Faqat moliyaviy vakolati bor administratorga ochiladi.',
        'Check payments, refunds, reports, shares and the receiving account. Only for administrators with financial rights.',
        'Проверка платежей, возвраты, отчёты, доли и реквизиты для приёма денег. Только для администраторов с финансовыми правами.',
      ),
    },
    {
      id: 'content',
      icon: '✏️',
      title: studio
        ? L('Dizayn va kontent', 'Design and content', 'Дизайн и контент')
        : L('Matnlar va rasmlar', 'Texts and images', 'Тексты и картинки'),
      text: studio
        ? L(
            'Yozuv, rasm, logotip, muqova va dizaynlarni kodsiz o‘zgartiring, oldindan ko‘ring va nashr qiling.',
            'Change texts, pictures, logos, covers and designs without code, preview and publish.',
            'Меняйте тексты, картинки, логотип, обложки и дизайны без кода, смотрите заранее и публикуйте.',
          )
        : L(
            'Saytdagi matnlarni tahrirlang, logotip, katalog rasmlari va stikerlarni almashtiring.',
            'Edit site text, logos, catalog pictures and stickers.',
            'Редактируйте тексты сайта, логотипы, картинки каталога и стикеры.',
          ),
      action: studio ? () => startEditor({ hash: '#home' }) : startEditMode,
      actionLabel: studio
        ? L('Saytni tahrirlash', 'Edit the site', 'Править сайт')
        : L('✏️ Tahrirlashni boshlash', '✏️ Start editing', '✏️ Начать правку'),
    },
    {
      id: 'quiz',
      icon: '📝',
      title: L('Mavzu testlari', 'Topic tests', 'Тесты по темам'),
      text: L(
        'Mavzular oxiridagi test: savol, javoblar, to‘g‘ri javob va izohni o‘zgartirish yoki savolni boshqasiga almashtirish.',
        'The test at the end of each topic: change questions, answers, the correct answer and explanations, or replace a question.',
        'Тест в конце каждой темы: вопросы, ответы, правильный ответ и пояснения; замена вопроса.',
      ),
    },
    {
      id: 'video',
      icon: '📺',
      title: L('Mavzu videolari', 'Topic videos', 'Видео по темам'),
      text: L(
        'Mavzuga YouTube havolasini qo‘ying — foydalanuvchilar videoni sayt ichidagi pleyerda ko‘radi (8-mavzuda alohida slaydda ham).',
        'Add a YouTube link to a topic — users watch it in the player on the site (in topic 8 also on its own slide).',
        'Добавьте ссылку YouTube к теме — пользователи смотрят видео в плеере на сайте (в теме 8 — и на отдельном слайде).',
      ),
    },
    {
      id: 'edu',
      icon: '🎮',
      title: L('O‘yin maydoni katalogi', 'Game arena catalog', 'Каталог игровой арены'),
      text: L(
        'O‘yin maydonidagi bo‘limlar va kartochkalar: yangi bo‘lim, o‘yin yoki foydali sayt havolasini rasm va matn bilan qo‘shish, nomini o‘zgartirish, yashirish, tartiblash.',
        'Arena categories and cards: add a category, game or useful site link with a picture and text; rename, hide or reorder.',
        'Разделы и карточки арены: добавляйте раздел, игру или полезный сайт с картинкой и текстом; переименовывайте, скрывайте, сортируйте.',
      ),
    },
    {
      id: 'live',
      icon: '⚡',
      title: L('Jonli test', 'Live quiz', 'Живой тест'),
      text: L(
        'Eski kunlik jonli test natijalari (o‘yin yopilgan — jonli test endi Arena’da).',
        'Results of the old daily live quiz (closed — live quizzes now run in Arena).',
        'Результаты старого ежедневного теста (закрыт — живой тест теперь в Арене).',
      ),
    },
    {
      id: 'avatars',
      icon: '🎭',
      title: L('Avatarlar', 'Avatars', 'Аватары'),
      text: L(
        'Yangi avatar rasmini yuklash, nomini o‘zgartirish, yashirish; kimda qaysi avatar, sotib olish narxi va so‘rovlari.',
        'Upload new avatar pictures, rename or hide them; who has which avatar, the price and purchase requests.',
        'Загрузка новых аватаров, переименование, скрытие; у кого какой аватар, цена и заявки на покупку.',
      ),
    },
    {
      id: 'contacts',
      icon: '🤝',
      title: L('Aloqa va jamoa', 'Contacts and team', 'Контакты и команда'),
      text: L(
        'Pastki qismdagi ijtimoiy tarmoqlar, «Biz bilan aloqa» ma’lumotlari va «Bizning jamoa» sahifasidagi odamlar: rasm, ism, vazifa. Menyudagi «Travel» tugmasi.',
        'Social links in the footer, the “Contact us” details and the people on the “Our team” page: picture, name, role. The “Travel” menu button.',
        'Соцсети внизу сайта, данные страницы «Связаться с нами» и люди на странице «Наша команда»: фото, имя, роль. Кнопка «Travel» в меню.',
      ),
    },
    {
      id: 'news',
      icon: '📢',
      title: L('E’lonlar', 'Announcements', 'Объявления'),
      text: L(
        'E’lonni hammaga, kursga, guruhga yoki tanlangan odamlarga yuborish. Bosh sahifadagi eslatmalar.',
        'Send announcements to everyone, a course, a group or chosen people. Home page reminders.',
        'Объявления для всех, курса, группы или выбранных людей. Напоминания на главной.',
      ),
    },
    {
      id: 'push',
      icon: '🔔',
      title: L('Bildirishnomalar', 'Notifications', 'Уведомления'),
      text: L(
        'Ilovani o‘rnatgan va saytda bildirishnomani yoqqanlarga telefon xabari yuborish; avtomatik xabarlar — o‘yin e’loni va eslatmasi, mavzu ochilishi, e’lon, video; tarix.',
        'Send phone notifications to app and browser users; automatic messages — game announcement and reminder, opened topics, announcements, videos; history.',
        'Отправка уведомлений пользователям приложения и браузера; управление автоматическими сообщениями о тесте, темах, объявлениях и видео; история.',
      ),
    },
    {
      id: 'promo',
      icon: '🛍️',
      title: L('2-e’lon oynasi (reklama)', 'Second box (offers)', '2-е окно (реклама)'),
      text: L(
        'Yon menyu pastidagi ikkinchi oyna: mahsulotlar, kurslar va grant dasturlari reklamasi — rasm, havola va muddat bilan.',
        'The second box at the bottom of the side menu: ads for products, courses and grant programmes — with a picture, link and end date.',
        'Второе окно внизу бокового меню: реклама товаров, курсов и грантов — с картинкой, ссылкой и сроком.',
      ),
    },
    {
      id: 'library',
      icon: '📚',
      title: L('Kutubxona', 'Library', 'Библиотека'),
      text: L(
        'Kitob, qo‘llanma, maqola, video va namunalar: nom, muallif, havola va muqova bilan qo‘shish; 💎 belgisi — faqat obunachilarga.',
        'Books, guides, articles, videos and templates: add with a title, author, link and cover; 💎 marks premium-only items.',
        'Книги, пособия, статьи, видео и шаблоны: название, автор, ссылка и обложка; 💎 — только подписчикам.',
      ),
    },
    {
      id: 'services',
      icon: '💼',
      title: L('Pullik xizmatlar', 'Paid services', 'Платные услуги'),
      text: L(
        'Buyurtmalar yozishma bo‘lib keladi: kim, qaysi xizmat va nima yozgani. Javob yozish, to‘lovni tasdiqlash, tayyor ishni yuklab mijozga yuborish. Xizmatlar katalogi va to‘lov yo‘riqnomasi.',
        'Orders arrive as chats: who, which service and what they wrote. Reply, confirm payment, upload the finished work and send it to the client. Directions and payment instructions.',
        'Заказы приходят как переписка: кто, какая услуга и что написал. Ответ, подтверждение оплаты, загрузка готовой работы и отправка заказчику. Направления и инструкция по оплате.',
      ),
    },
    {
      id: 'exam',
      icon: '🎯',
      title: L('Yakuniy test savollari', 'Final exam questions', 'Вопросы итогового теста'),
      text: L(
        '«Yakuniy testga tayyorgarlik» bo‘limi: 15 mavzuga 30 tadan savol yuklash (Word’dan nusxa yoki .txt), ko‘rish va o‘chirish, «faqat imtihon uchun» belgisi. Bo‘lim hamma uchun bepul; yakuniy sinovdan o‘tganlarga sertifikat.',
        '“Final exam preparation”: upload 30 questions for each of the 15 topics (paste from Word or a .txt), view and delete them, mark exam-only ones. Free for everyone; a certificate for passing the final exam.',
        '«Подготовка к итоговому тесту»: загрузка 30 вопросов на каждую из 15 тем (из Word или .txt), просмотр и удаление, пометка «только для экзамена». Бесплатно для всех; сертификат за сдачу итогового теста.',
      ),
    },
    {
      id: 'learn',
      icon: '💬',
      title: L('Dars bo‘limlari (sinov)', 'Lesson features (pilot)', 'Разделы урока (пилот)'),
      text: L(
        '«Savol berish» (qatnashchi dars ichidan o‘qituvchiga yozadi) va «Xatolarim daftari»: yopish, sinov guruhlariga yoki hammaga ochish.',
        '“Ask a question” (participants write to the teacher from inside a lesson) and “My mistakes”: close, open for pilot groups or for everyone.',
        '«Задать вопрос» (участник пишет преподавателю прямо из урока) и «Мои ошибки»: закрыть, открыть пилотным группам или всем.',
      ),
    },
    {
      id: 'courseAccess',
      icon: '🔑',
      title: on
        ? L('Kurslar va narxlar', 'Courses and prices', 'Курсы и цены')
        : L('Kursga ruxsat', 'Course access', 'Доступ к курсу'),
      text: on
        ? L(
            'Qaysi kurs bepul, qaysi biri pullik; narxi, shartlari va kimga bepul ochiqligi — hammasi shu yerda.',
            'Which courses are free or paid, their price, terms and who gets them for free — all in one place.',
            'Какие курсы бесплатные и платные, цена, условия и кому открыты бесплатно — всё здесь.',
          )
        : L(
            'Kursga qatnashish so‘rovlari, email bo‘yicha ruxsat, narx va to‘lov yo‘riqnomasi. Har bir odamning ruxsati — «👥 Foydalanuvchilar bilan ishlash» bo‘limida.',
            'Requests to join, access by email, price and payment instructions. Giving or removing a person’s access — under “Working with users”.',
            'Запросы на участие, доступ по email, цена и инструкция по оплате. Доступ каждого — в «Работе с пользователями».',
          ),
    },
    {
      id: 'premium',
      icon: '💎',
      title: L('Obuna sozlamalari', 'Premium settings', 'Настройки подписки'),
      text: L(
        'Obuna uchun karta va izoh, faol obunachilar soni. Cheklar — «To‘lovlar»da, kimda obuna borligi — «👥 Foydalanuvchilar bilan ishlash» bo‘limida.',
        'The card and note for Premium, number of subscribers. Receipts are under “Payments”, subscribers under “Working with users”.',
        'Карта и примечание для подписки, число подписчиков. Чеки — в «Платежах», подписчики — в «Работе с пользователями».',
      ),
    },
    {
      id: 'app',
      icon: '📱',
      title: L('Ilova (Play Market)', 'App (Play Market)', 'Приложение (Play Market)'),
      text: L(
        'Google Play talablari: maxfiylik siyosati ma’lumotlari, ilova imzosi (SHA-256), hisobni o‘chirish so‘rovlari va Play Console uchun havolalar.',
        'Google Play requirements: privacy policy details, app signature (SHA-256), account deletion requests and links for Play Console.',
        'Требования Google Play: данные для политики конфиденциальности, подпись приложения (SHA-256), запросы на удаление аккаунта и ссылки для Play Console.',
      ),
    },
    {
      id: 'dbSecurity',
      icon: '🔐',
      title: L('Baza xavfsizligi', 'Database security', 'Безопасность базы'),
      text: L(
        'Firebase qoidalarini bir tugma bilan o‘rnatish, bazadan keraksiz va begona ma’lumotni tozalash.',
        'Publish the Firebase rules with one button, clean unneeded and foreign data from the database.',
        'Установить правила Firebase одной кнопкой, очистить базу от лишних и чужих данных.',
      ),
    },
    {
      id: 'staff',
      icon: '🧑‍💼',
      title: L('Xodimlar va vakolatlar', 'Staff and duties', 'Сотрудники и полномочия'),
      text: L(
        'Kutubxona mas’uli, xizmat ijrochisi, yordam xodimi va moderatorni belgilash; kim nimani o‘zgartirgani.',
        'Assign the librarian, service executor, support person and moderator; see who changed what.',
        'Назначайте ответственного за библиотеку, исполнителя, сотрудника поддержки и модератора; журнал изменений.',
      ),
    },
    {
      id: 'system',
      icon: '🩺',
      title: L('Tizim holati', 'System status', 'Состояние системы'),
      text: L(
        'Server, baza, fayl ombori, zaxira va xatolar: nima ishlamayapti va nima qilish kerak.',
        'Server, database, files, backups and errors: what is not working and what to do.',
        'Сервер, база, файлы, резервные копии и ошибки: что не работает и что делать.',
      ),
    },
    {
      id: 'usage',
      icon: '📈',
      title: L('Foydalanish statistikasi', 'Usage statistics', 'Статистика использования'),
      text: L(
        'Nechta tashrif xizmat, kitob va birinchi darsgacha yetdi, qayerda to‘xtadi va qayerda xato chiqdi. Kimligi yozilmaydi.',
        'How many visits reached a service, a book and the first lesson, where they stopped and where errors appeared. No identities are stored.',
        'Сколько визитов дошло до услуги, книги и первого урока, где остановились и где были ошибки. Личности не записываются.',
      ),
    },
    {
      id: 'backup',
      icon: '💾',
      title: L('Zaxira nusxalar', 'Backups', 'Резервные копии'),
      text: L(
        'Butun bazani bir tugma bilan yuklab olish va har kuni Google’dan tashqarida shifrlangan nusxa saqlash.',
        'Download the whole database with one button and keep a daily encrypted copy outside Google.',
        'Скачать всю базу одной кнопкой и хранить ежедневную зашифрованную копию вне Google.',
      ),
    },
  ];
  const cards = allCards.filter(
    (c) =>
      // «Foydalanish statistikasi» faqat mustaqil rejimda (PostgreSQL) bor
      (!on && c.id !== 'usage') ||
      (!!on && (!CARD_MODULES[c.id] || CARD_MODULES[c.id].some((m) => on.includes(m)))),
  );
  // Kartochkadagi rasm va bir qatorli izoh (to'liq izoh bo'lim ochilganda tepada chiqadi).
  const meta: Record<string, { art: string; short: string }> = {
    payments: {
      art: 'receipt',
      short: L(
        'Kelgan cheklarni tasdiqlash yoki rad etish',
        'Approve or reject receipts',
        'Подтверждение чеков',
      ),
    },
    moliya: {
      art: 'bank',
      short: L(
        'To‘lov, qaytarish, hisobot va ulushlar',
        'Payments, refunds, reports, shares',
        'Платежи, возвраты, отчёты и доли',
      ),
    },
    services: {
      art: 'briefcase',
      short: L(
        'Buyurtmalar, javob va tayyor natija',
        'Orders, replies and results',
        'Заказы, ответы и результат',
      ),
    },
    premium: {
      art: 'gem',
      short: L(
        'Obuna narxi, karta va obunachilar',
        'Price, card and subscribers',
        'Цена, карта и подписчики',
      ),
    },
    courseAccess: {
      art: 'gradcap',
      short: on
        ? L(
            'Bepul yoki pullik, narx va ruxsatlar',
            'Free or paid, price and access',
            'Бесплатно или платно, цена и доступ',
          )
        : L(
            'Kursga kirish so‘rovlari va ruxsatlar',
            'Access requests and grants',
            'Запросы и доступы',
          ),
    },
    quiz: {
      art: 'memo',
      short: L(
        'Mavzu oxiridagi test savollari',
        'Questions at the end of topics',
        'Вопросы в конце тем',
      ),
    },
    video: {
      art: 'clapper',
      short: L('Mavzularga video qo‘shish', 'Add videos to topics', 'Видео к темам'),
    },
    exam: {
      art: 'target',
      short: L(
        'Yakuniy test uchun savollar banki',
        'Final exam question bank',
        'Банк вопросов итогового теста',
      ),
    },
    learn: {
      art: 'chat',
      short: L(
        'Savol berish va Xatolarim daftari',
        'Questions and mistakes notebook',
        'Вопросы и тетрадь ошибок',
      ),
    },
    library: {
      art: 'books',
      short: L(
        'Kitob, qo‘llanma va havolalar',
        'Books, guides and links',
        'Книги, пособия и ссылки',
      ),
    },
    edu: {
      art: 'gamepad',
      short: L(
        'O‘yin maydonidagi bo‘lim va o‘yinlar',
        'Arena sections and games',
        'Разделы и игры арены',
      ),
    },
    live: {
      art: 'trophy',
      short: L('Eski kunlik test natijalari', 'Old daily quiz results', 'Результаты старого теста'),
    },
    content: {
      art: 'palette',
      short: L(
        'Saytdagi matn, logotip va rasmlar',
        'Site text, logo and pictures',
        'Тексты, логотип и картинки',
      ),
    },
    news: {
      art: 'megaphone',
      short: L(
        'Yon menyudagi e’lonlar va eslatmalar',
        'Sidebar news and reminders',
        'Объявления и напоминания',
      ),
    },
    push: {
      art: 'chat',
      short: L(
        'Telefon va saytga xabar yuborish',
        'Send phone and site notifications',
        'Уведомления на телефон и сайт',
      ),
    },
    contacts: {
      art: 'people',
      short: L(
        'Ijtimoiy tarmoqlar, aloqa va jamoa a’zolari',
        'Social links, contacts and team members',
        'Соцсети, контакты и участники команды',
      ),
    },
    avatars: {
      art: 'people',
      short: L(
        'Avatar rasmlari, narxi va so‘rovlar',
        'Avatar pictures, prices and requests',
        'Аватары, цены и запросы',
      ),
    },
    promo: {
      art: 'tag',
      short: L(
        'Yon menyudagi reklama oynasi',
        'The offers box in the sidebar',
        'Окно предложений в меню',
      ),
    },
    app: {
      art: 'web',
      short: L(
        'Play Market uchun ilova sozlamalari',
        'Play Market app settings',
        'Настройки приложения',
      ),
    },
    staff: {
      art: 'people',
      short: L(
        'Kim nimani boshqaradi va jurnal',
        'Who manages what, change log',
        'Кто чем управляет, журнал',
      ),
    },
    usage: {
      art: 'barchart',
      short: L(
        'Xizmat, kitob va darsgacha yo‘l',
        'The way to a service, book and lesson',
        'Путь до услуги, книги и урока',
      ),
    },
    system: {
      art: 'checklist',
      short: L(
        'Nima ishlayapti, nima ishlamayapti',
        'What works and what does not',
        'Что работает, а что нет',
      ),
    },
    backup: {
      art: 'folders',
      short: L(
        'Bazani yuklab olish va kunlik nusxa',
        'Download the database, daily copy',
        'Скачать базу, ежедневная копия',
      ),
    },
    dbSecurity: {
      art: 'shield',
      short: L(
        'Baza qoidalari va tozalash',
        'Database rules and clean-up',
        'Правила базы и очистка',
      ),
    },
  };
  const current = cards.find((c) => c.id === section);
  if (section && current) {
    let body: ReactNode = null;
    if (section === 'live') body = <LiveAdmin />;
    else if (section === 'quiz') body = <TopicQuizAdmin />;
    else if (section === 'content') body = <ContentAdmin openSection={setSection} />;
    else if (section === 'avatars') body = <AvatarsSection />;
    else if (section === 'news')
      body = (
        <>
          <AnnounceAdmin openLive={() => setSection('live')} />
          {(!on || on.includes('content')) && <RemindersAdmin />}
        </>
      );
    else if (section === 'push') body = <PushAdmin />;
    else if (section === 'contacts') body = <ContactsAdmin />;
    else if (section === 'app') body = <AppAdmin />;
    else if (section === 'library') body = <LibraryAdmin />;
    else if (section === 'premium')
      body = <PremiumAdmin openTab={openTab} openSection={setSection} />;
    else if (section === 'payments') body = <PaymentsAdmin />;
    else if (section === 'moliya') body = <FinanceAdmin />;
    else if (section === 'courseAccess') body = <CourseAccessAdmin openTab={openTab} />;
    else if (section === 'services') body = <ServicesAdmin />;
    else if (section === 'exam') body = <ExamAdmin />;
    else if (section === 'learn') body = <LearnAdmin />;
    else if (section === 'promo') body = <PromoAdmin />;
    else if (section === 'video') body = <VideoAdmin />;
    else if (section === 'edu') body = <EduAdmin />;
    else if (section === 'dbSecurity') body = <DbSecurityAdmin />;
    else if (section === 'backup') body = <BackupAdmin />;
    else if (section === 'system') body = <SystemStatus />;
    else if (section === 'usage') body = <UsageStats />;
    else if (section === 'staff') body = <StaffDuties />;
    return (
      <section
        className={section === 'content' && studio ? 'bo-studio' : 'bo-section'}
        aria-labelledby="bo-title"
        data-se-ui
      >
        <div className="bo-head">
          <Button variant="outline" size="sm" onClick={() => setSection(null)}>
            <ArrowLeft size={15} />
            {L('Barcha bo‘limlar', 'All sections', 'Все разделы')}
          </Button>
          <h2 id="bo-title">
            {meta[current.id] ? (
              <img
                loading="lazy"
                decoding="async"
                className="bo-title-art"
                src={artSrc(meta[current.id].art)}
                alt=""
              />
            ) : (
              current.icon
            )}{' '}
            {current.title}
          </h2>
        </div>
        <p className="bo-lead">{current.text}</p>
        {body}
      </section>
    );
  }
  const groups: { id: string; title: string; text: string; ids: string[]; folded?: boolean }[] = [
    {
      id: 'money',
      title: L('To‘lovlar va ruxsatlar', 'Payments and access', 'Платежи и доступ'),
      text: L(
        'Har kuni ko‘rib turiladigan ishlar',
        'Things to check every day',
        'То, что проверяется каждый день',
      ),
      ids: ['payments', 'moliya', 'services', 'courseAccess', 'premium', 'staff'],
    },
    {
      id: 'learning',
      title: L('O‘quv materiallari', 'Learning materials', 'Учебные материалы'),
      text: L(
        'Test, video, kitob va o‘yinlar',
        'Tests, videos, books and games',
        'Тесты, видео, книги и игры',
      ),
      ids: ['quiz', 'video', 'exam', 'learn', 'library', 'edu', 'live'],
    },
    {
      id: 'site',
      title: L('Sayt ko‘rinishi va xabarlar', 'Look and messages', 'Вид сайта и сообщения'),
      text: L(
        'Matn, rasm, e’lon va bildirishnomalar',
        'Text, pictures, news and notifications',
        'Тексты, картинки, объявления и уведомления',
      ),
      ids: ['content', 'contacts', 'news', 'push', 'avatars'],
    },
    {
      id: 'tech',
      title: L('Texnik sozlamalar', 'Technical settings', 'Технические настройки'),
      text: L('Kamdan-kam kerak bo‘ladi', 'Rarely needed', 'Нужны редко'),
      ids: ['system', 'backup', 'app', 'dbSecurity'],
      folded: true,
    },
  ];
  const norm = (v: string) =>
    v
      .toLowerCase()
      .normalize('NFKC')
      .replace(/['’‘ʻʼ`]/g, '');
  const needle = norm(q.trim());
  const found = needle
    ? cards.filter((c) =>
        norm([c.title, c.text, meta[c.id]?.short || ''].join(' ')).includes(needle),
      )
    : [];
  const card = (c: (typeof cards)[number]) => (
    <li key={c.id} className={'bo-tile bo-tile-' + c.id}>
      <button
        type="button"
        className="bo-card-btn"
        onClick={() => (c.tab ? openTab(c.tab) : setSection(c.id as BoSection))}
      >
        <span className="bo-card-icon" aria-hidden="true">
          {meta[c.id] ? (
            <img loading="lazy" decoding="async" src={artSrc(meta[c.id].art)} alt="" />
          ) : (
            c.icon
          )}
        </span>
        <span className="bo-card-words">
          <b>{c.title}</b>
          <small>{meta[c.id]?.short || c.text}</small>
        </span>
        <span className="bo-card-arrow" aria-hidden="true">
          →
        </span>
      </button>
      {c.action && (
        <Button size="sm" variant="secondary" className="bo-card-action" onClick={c.action}>
          {c.actionLabel}
        </Button>
      )}
      {c.id === 'news' && (
        <Button
          size="sm"
          variant="secondary"
          className="bo-card-action"
          onClick={() => setSection('promo')}
        >
          🛍 {L('Reklama oynasi', 'Offers box', 'Окно рекламы')}
        </Button>
      )}
    </li>
  );
  return (
    <section className="bo-hub" aria-labelledby="bo-hub-title" data-se-ui>
      <div className="bo-hub-head">
        <div>
          <h2 id="bo-hub-title">{L('Sayt boshqaruvi', 'Site manager', 'Управление сайтом')}</h2>
          <p>
            {L(
              'Kerakli ishni tanlang yoki qidiring. O‘zgarishlar bir daqiqa ichida hammaga ko‘rinadi.',
              'Pick or search for a task. Changes reach everyone within a minute.',
              'Выберите или найдите задачу. Изменения видны всем в течение минуты.',
            )}
          </p>
        </div>
        <label className="bo-hub-search">
          <Search size={17} aria-hidden="true" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={L(
              'Masalan: to‘lov, test, rasm…',
              'E.g. payment, test, picture…',
              'Например: оплата, тест, картинка…',
            )}
            aria-label={L('Bo‘limni qidirish', 'Search sections', 'Поиск раздела')}
          />
          {q && (
            <button
              type="button"
              aria-label={L('Tozalash', 'Clear', 'Очистить')}
              onClick={() => setQ('')}
            >
              <X size={15} />
            </button>
          )}
        </label>
      </div>
      {needle ? (
        <section className="bo-category" aria-labelledby="bo-found">
          <h3 id="bo-found">
            {L('Topildi', 'Found', 'Найдено')}: {found.length}
          </h3>
          {found.length ? (
            <ul className="bo-cards">{found.map(card)}</ul>
          ) : (
            <p className="muted">
              {L(
                'Bunday bo‘lim yo‘q. Boshqa so‘z bilan qidiring.',
                'No such section. Try another word.',
                'Такого раздела нет. Попробуйте другое слово.',
              )}
            </p>
          )}
        </section>
      ) : (
        groups.map((group) => {
          const list = cards.filter((c) => group.ids.includes(c.id));
          if (!list.length) return null;
          const head = (
            <>
              <span className="bo-cat-title">{group.title}</span>
              <small>{group.text}</small>
            </>
          );
          return group.folded ? (
            <details className="bo-category is-folded" key={group.id}>
              <summary>
                <h3>{head}</h3>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <ul className="bo-cards">{list.map(card)}</ul>
            </details>
          ) : (
            <section className="bo-category" key={group.id} aria-labelledby={'bo-' + group.id}>
              <h3 id={'bo-' + group.id}>{head}</h3>
              <ul className="bo-cards">{list.map(card)}</ul>
            </section>
          );
        })
      )}
    </section>
  );
}

/** Avatarlar: kutubxona (qo'shish, nom, rasm, yashirish) va kimda qaysi avatar (ruxsat, bo'shatish). */
function AvatarsSection() {
  const [rev, setRev] = useState(0);
  return (
    <>
      <AvatarLibraryAdmin onChange={() => setRev((r) => r + 1)} />
      <AvatarAdmin key={rev} />
    </>
  );
}
