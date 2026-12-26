/* 🧩 UniStay modullari ro'yxati: har modulning kodi, kim ishlatadi, mustaqil (UZCLOUD) rejimdagi holati va yagona
   yozuv manbai. Mustaqil rejimda FAQAT holati 'on' bo'lgan modullarning API'lari ochiq; ro'yxatda yo'q yoki 'off'
   modulga to'g'ridan-to'g'ri so'rov 404 MODULE_DISABLED oladi (proxy.ts va /api/platform), menyu va sahifa esa
   ularni ko'rsatmaydi (user.closed). Yangi modul avval shu yerga 'off' holatda yoziladi, sinovdan keyin yoqiladi.
   Firebase/Vercel rejimiga bu ro'yxat ta'sir qilmaydi. */
import type { Feature } from '../student-limits';

export type Role =
  | 'guest'
  | 'independent'
  | 'student'
  | 'teacher'
  | 'mentor'
  | 'executor'
  | 'partner'
  | 'moderator'
  | 'admin';
/** Mustaqil rejimda yozuv qayerga tushadi (bitta manba). */
export type Source = 'postgres' | 'files' | 'none';

export type UnistayModule = {
  code: string;
  title: string;
  roles: Role[];
  /** mustaqil rejimdagi holat */
  standalone: 'on' | 'off';
  /** faqat eski (Firebase) rejim uchun: mustaqil rejimda UNISTAY_MODULES bilan ham yoqilmaydi */
  legacy?: true;
  /** mustaqil rejimda yoqilganda yozuv manbai */
  source: Source;
  /** qaysi topshiriqda yoqiladi yoki to'liqlanadi */
  prompt: string;
  /** API yo'llari (prefiks) */
  api?: string[];
  /** alohida sahifalar (prefiks): modul o'chiq bo'lsa mustaqil rejimda 404 */
  pages?: string[];
  /** GET /api/platform?view=… */
  views?: string[];
  /** POST /api/platform { action } */
  actions?: string[];
  /** menyu va sahifalardagi mos bo'limlar (lib/student-limits.ts) */
  features?: Feature[];
};

export const MODULES: UnistayModule[] = [
  {
    code: 'auth',
    title: 'Kirish va seanslar',
    roles: ['student', 'teacher', 'admin', 'independent'],
    standalone: 'on',
    source: 'postgres',
    prompt: '02, 03',
    api: [
      '/api/auth/session',
      '/api/auth/mfa',
      '/api/auth/sessions',
      '/api/auth/password',
      '/api/auth/link',
      '/api/auth/forgot',
      '/api/health',
      '/api/status',
    ],
    actions: ['profile'],
  },
  {
    code: 'account',
    title: 'O‘z hisobim: maxfiylik, e-pochta, hisobni o‘chirish so‘rovi',
    roles: [
      'independent',
      'student',
      'teacher',
      'mentor',
      'executor',
      'partner',
      'moderator',
      'admin',
    ],
    standalone: 'on',
    source: 'postgres',
    prompt: '03',
    api: ['/api/account'],
  },
  {
    code: 'accounts',
    title:
      'Hisoblarni boshqarish: foydalanuvchi yaratish, kirish havolasi, guruh, rol, baho tuzatish',
    roles: ['teacher', 'admin'],
    standalone: 'on',
    source: 'postgres',
    prompt: '03',
    api: ['/api/accounts'],
  },
  {
    // istalgan odam hisob ochadi va darhol kiradi; UNISTAY_MODULES=-signup — ro'yxatdan o'tishni yopish
    code: 'signup',
    title: 'O‘zi ro‘yxatdan o‘tish',
    roles: ['guest'],
    standalone: 'on',
    source: 'postgres',
    prompt: 'UZCLOUD',
    api: ['/api/auth/register'],
  },
  {
    // kurs ichida guruh tanlash: darslar darhol, guruh ro'yxati/reyting/jurnal — o'qituvchi tasdig'idan keyin
    code: 'course-groups',
    title: 'Kursda guruh tanlash (o‘qituvchi tasdig‘i bilan)',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'on',
    source: 'postgres',
    prompt: 'UZCLOUD',
    api: ['/api/course-group'],
  },
  {
    // pullik kurs: foydalanuvchi so'raydi, administrator ochadi. Narx, chek va to'lov — «payments» modulida
    code: 'course-access',
    title: 'Pullik kursga ruxsat (so‘rov va administrator tasdig‘i)',
    roles: ['student', 'admin'],
    standalone: 'on',
    source: 'postgres',
    prompt: 'UZCLOUD',
    views: ['courseAccessAdmin'],
    actions: ['courseAccessAdmin', 'courseRequest'],
  },
  {
    code: 'files',
    title: 'Shaxsiy fayllar (yopiq ombor, vaqtli havola)',
    roles: ['independent', 'student', 'teacher', 'executor', 'admin'],
    standalone: 'off',
    source: 'files',
    prompt: '03, 14',
    api: ['/api/files'],
  },
  {
    code: 'courses',
    title: 'Kurslar va darslar',
    roles: ['guest', 'student', 'teacher', 'admin', 'independent'],
    standalone: 'on',
    source: 'postgres',
    prompt: '02, 08',
    // /api/learn — «Bugun» uchun dars bo'limlari ma'lumoti; yopiq bo'lim (savollar, xatolar) bo'sh qaytadi
    api: ['/api/platform', '/api/learn'],
    views: ['', 'legacyLesson'],
    actions: ['enroll', 'getLesson', 'beginLesson', 'slide', 'completeLesson'],
    features: ['lessons'],
  },
  {
    code: 'quizzes',
    title: 'Mavzu testlari va ball',
    roles: ['student', 'independent'],
    standalone: 'on',
    source: 'postgres',
    prompt: '02, 08',
    actions: ['beginQuiz', 'submitQuiz'],
    features: ['tests'],
  },
  {
    // taqdimotli darslar bali (slayd 30, vaqt 20, test 50), «Mavzular holati», o'qituvchining «Ballar» sahifasi
    code: 'lesson-points',
    title: 'Darslar bali va mavzular holati',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'on',
    source: 'postgres',
    prompt: 'UZCLOUD',
    api: ['/api/lesson-points'],
    views: ['topicAccess'],
    actions: ['topicMode'],
  },
  {
    code: 'exam',
    title: 'Yakuniy imtihon va sertifikat',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '08',
    api: ['/api/exam'],
    views: ['academic'],
  },
  {
    // 08: dars ichidan o'qituvchiga savol (murojaat). Administrator «Sayt boshqaruvi → Dars bo'limlari»da yopadi,
    // sinov guruhlariga yoki hammaga ochadi (site/learnConfig); UNISTAY_MODULES=-lesson-questions — darhol o'chiradi.
    code: 'lesson-questions',
    title: 'Dars ichidan o‘qituvchiga savol (murojaat)',
    roles: ['student', 'independent', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '08',
    api: ['/api/lesson-questions'],
  },
  {
    // 08: oxirgi o'qilgan kurs, mavzu va slayd («Davom etish»). Ma'lumot /api/learn orqali (kurslar moduli);
    // bo'lim yoqilmaguncha saqlanmaydi va ko'rsatilmaydi. UNISTAY_MODULES=-lesson-resume — darhol o'chiradi.
    code: 'lesson-resume',
    title: '«Davom etish»: oxirgi o‘qilgan joy',
    roles: ['student', 'independent', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '08',
  },
  {
    // 08: mavzu testidagi xatolar bo'yicha kunlik mashq (imtihon savollari ishlatilmaydi)
    code: 'mistakes',
    title: 'Xatolarim daftari (mavzu testlari bo‘yicha mashq)',
    roles: ['student', 'independent'],
    standalone: 'off',
    source: 'postgres',
    prompt: '08',
    api: ['/api/mistakes'],
  },
  {
    code: 'ranking',
    title: 'Reyting',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'on',
    source: 'postgres',
    prompt: '03',
    // academic — kurs ichidagi reyting (mustaqil rejimda faqat o'z guruhi)
    views: ['leaderboard', 'academic'],
    features: ['ranking', 'badges'],
    actions: ['challenge'],
  },
  {
    code: 'teaching',
    title: 'O‘qituvchi paneli',
    roles: ['teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '10, 16',
    // 16: eski paneldagi hamma hisobni yuklaydigan hisobot (view=staff) va kurs muharriri (saveCourse, saveLesson …)
    // mustaqil rejimda yo'q: kurslar — «teacher-courses», jurnal — «lesson-points», guruh — «accounts»
    api: ['/api/staff-activity', '/api/staff-summary', '/api/learning'],
    views: ['roster', 'studentsHub', 'topicAccess', 'topicQuizzes'],
    actions: ['topicMode', 'topicQuiz', 'studentLimits'],
  },
  {
    code: 'admin',
    title: 'Admin paneli, rollar va sozlamalar',
    roles: ['admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '03, 10',
    api: ['/api/admin-access'],
    views: ['appAdmin', 'deletion', 'dbSecurity'],
    actions: ['role', 'settings', 'appAdmin', 'deletion', 'dbSecurity', 'siteSettings'],
  },
  {
    // 10: vakolatlar (kutubxona mas'uli, ijrochi, yordam xodimi, moderator) — bosh administrator beradi.
    // UNISTAY_MODULES=-staff-duties — bo'lim yopiladi; berilgan vakolatlar o'chmaydi.
    code: 'staff-duties',
    title: 'Xodimlar va vakolatlar',
    roles: ['admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '10',
    // /api/staff-activity — xodimlar amallari jurnali
    api: ['/api/admin/staff', '/api/staff-activity'],
  },
  {
    // 10: «Bugungi ishlar». UNISTAY_MODULES=-admin-tasks — panel eski «Bugungi ishlar» ko'rinishiga qaytadi.
    code: 'admin-tasks',
    title: 'Bugungi ishlar',
    roles: ['admin', 'teacher'],
    standalone: 'off',
    source: 'postgres',
    prompt: '10',
    api: ['/api/admin/tasks', '/api/staff-activity'],
  },
  {
    // 10: «Tizim holati» — server, baza, fayl, zaxira va xatolar. UNISTAY_MODULES=-system-status — bo'lim yopiladi.
    code: 'system-status',
    title: 'Tizim holati',
    roles: ['admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '10',
    api: ['/api/admin/system'],
  },
  {
    // 11: «Foydalanish statistikasi» — uchta yo'l bo'yicha kunlik jamlangan sonlar (kim ekani yozilmaydi).
    // UNISTAY_MODULES=-usage-stats — sanash ham, bo'lim ham darhol to'xtaydi; yig'ilgan sonlar bazada qoladi.
    code: 'usage-stats',
    title: 'Foydalanish statistikasi',
    roles: ['admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '11',
    api: ['/api/usage', '/api/admin/usage'],
  },
  {
    // 12: «Shaxsiy kabinet» va «Bugun»dagi eng muhim ish. Yangi yozuv saqlamaydi: buyurtma, savol, suhbat, kitob va
    // sertifikatlarni o'z joyidan o'qiydi. Hamma rejimda avval yopiq: UNISTAY_MODULES=+my-cabinet bilan ochiladi,
    // -my-cabinet — bosh sahifa va «Kabinet» darhol avvalgi ko'rinishiga qaytadi.
    code: 'my-cabinet',
    title: 'Shaxsiy kabinet va «Bugun»',
    roles: ['student', 'independent', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '12',
    api: ['/api/cabinet'],
  },
  {
    // 13: bitta aqlli qidiruv (kurs, mavzu, test, kitob, qo'llanma, xizmat, e'lon, yordam va sahifalar). Yangi yozuv
    // saqlamaydi, so'rov matni hech qayerda qolmaydi. Avval yopiq: UNISTAY_MODULES=+smart-search bilan ochiladi,
    // -smart-search — menyudagi avvalgi (kurs va mavzu) qidiruvi darhol qaytadi.
    code: 'smart-search',
    title: 'Bitta aqlli qidiruv',
    roles: ['guest', 'student', 'independent', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '13',
    api: ['/api/search'],
  },
  {
    // 15: xarid, «To'lov qildim» xabari, administrator tasdig'i, umumiy hisob va hisobot. «payments» (eski chek)
    // moduliga bog'liq emas. Avval yopiq: UNISTAY_MODULES=+finance. -finance — to'lov oynasi va «Moliya» yo'qoladi,
    // berilgan kirish huquqlari va yozuvlar bazada qoladi.
    code: 'finance',
    title: 'To‘lov va moliya: yagona hisob',
    roles: ['student', 'independent', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '15',
    api: ['/api/pay', '/api/finance', '/api/notices'],
  },
  {
    // Shartnomagacha yopiq: yoqilsa ham maxfiy kalit va «Moliya → To'lov usullari»dagi tugma kerak
    code: 'pay-click',
    title: 'Click orqali to‘lov (shartnomadan keyin)',
    roles: ['admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '15',
    api: ['/api/provider/click'],
  },
  {
    code: 'pay-payme',
    title: 'Payme orqali to‘lov (shartnomadan keyin)',
    roles: ['admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '15',
    api: ['/api/provider/payme'],
  },
  {
    // 16: hamma hisobni birdan yuklaydigan eski hisobot (view=staff) va eski kurs muharriri. Mustaqil rejimda ular
    // o'rnida «teacher-courses» (o'z kurslari), «lesson-points» (o'z guruhlari) va «accounts» («Hisoblar → Guruhi»)
    code: 'legacy-panel',
    title: 'Eski o‘qituvchi hisoboti va kurs muharriri (Firebase)',
    roles: ['teacher', 'admin'],
    standalone: 'off',
    legacy: true,
    source: 'none',
    prompt: '16',
    api: ['/api/material'],
    views: ['staff'],
    actions: [
      'saveCourse',
      'saveModule',
      'saveLesson',
      'getQuizForEdit',
      'saveQuiz',
      'importCatalog',
      'awardBadge',
      'assignClass',
      'saveClass',
      'saveSubject',
    ],
  },
  {
    code: 'legacy-accounts',
    title: 'Eski hisoblar (Firebase)',
    roles: ['student', 'admin'],
    standalone: 'off',
    source: 'none',
    prompt: '05',
    // /api/auth/demo — faqat mahalliy demo rejimining kirishi; mustaqil rejimda kerak emas
    api: [
      '/api/student-login',
      '/api/student-activate',
      '/api/google-link',
      '/api/legacy-db',
      '/api/auth/demo',
    ],
    views: ['me'],
    actions: [
      'legacyChangePassword',
      'initializeStudentPasswords',
      'googleUnlink',
      'legacyResetPassword',
      'legacyStudent',
      'syncLegacy',
    ],
  },
  {
    code: 'backup',
    title: 'Zaxira va tiklash',
    roles: ['admin'],
    standalone: 'off',
    source: 'files',
    prompt: '04',
    api: ['/api/backup'],
    views: ['backup'],
    actions: ['backup'],
  },
  {
    code: 'legacy-import',
    title:
      'Eski akkaunt va ballarni import qilish: oraliq jadvallar, moslash, «Importni tekshirish», bekor qilish (mustaqil rejim)',
    roles: ['admin', 'student'],
    standalone: 'off',
    source: 'postgres',
    prompt: '05',
    api: ['/api/legacy-import'],
  },
  {
    code: 'backups',
    title:
      'Zaxiralar: kunlik shifrlangan zaxira holati, tiklash sinovi, yuklab olish (mustaqil rejim)',
    roles: ['admin'],
    standalone: 'off',
    source: 'files',
    prompt: '04',
    api: ['/api/backups'],
  },
  {
    code: 'arena',
    title: 'Arena: Jonli test va Jamoaviy poyga',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '09',
    api: ['/api/arena', '/api/race', '/api/live', '/api/rt-token'],
    pages: ['/poyga', '/arena.html'],
    views: ['liveAdmin'],
    actions: ['liveAdmin'],
    features: ['arena', 'live'],
  },
  {
    // «Savollar blankasi»: umumiy kutubxona, muqova va savol rasmlari. O'chiq bo'lsa Arena ishlayveradi — har kim
    // faqat o'z blankalari va UniStay tayyorlaganlari bilan o'ynaydi. «arena» moduli ham yoqilgan bo'lishi kerak
    code: 'question-bank',
    title: 'Arena: Savollar blankasi kutubxonasi va rasmli savollar',
    roles: ['student', 'teacher', 'moderator', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: 'arena-2',
    api: ['/api/arena/rasm'],
  },
  {
    // 10: kimga atalgani, muddati va muhimligi bor e'lonlar. UNISTAY_MODULES=-announcements — eski e'lonlar oynasi
    code: 'announcements',
    title: 'E’lonlar',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '10',
    api: ['/api/announcements'],
  },
  {
    code: 'library',
    title: 'Kutubxona',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'files',
    prompt: '10',
    api: ['/api/site/library'],
    views: ['library', 'libraryStats', 'libraryAdmin'],
    actions: ['library', 'libraryFavorite', 'libraryProgress'],
    features: ['library'],
  },
  {
    code: 'support',
    title: 'Adminga xabar va yordam',
    roles: ['student', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '08',
    api: ['/api/support', '/api/account-help'],
    features: ['chat'],
  },
  {
    code: 'content',
    title: 'Sayt matnlari, rasmlar, yangiliklar va eslatmalar',
    roles: ['guest', 'student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '06, 10',
    api: [
      '/api/site/content',
      '/api/site/avatar',
      '/api/site/edu',
      '/api/site/img',
      '/api/site/news',
      '/api/site/promo',
      '/api/site/team',
      '/api/site/quiz',
      '/api/site/upload',
      '/api/site/video',
      '/api/upload',
      '/api/push',
    ],
    views: [
      'siteSettings',
      'loginDesign',
      'news',
      'newsSeen',
      'reminders',
      'reminderTargets',
      'videos',
      'siteContent',
      'siteContacts',
      'avatarAdmin',
      'pushAdmin',
      'topicQuizzes',
    ],
    actions: [
      'news',
      'newsSeen',
      'promo',
      'videos',
      'pushAdmin',
      'avatarLibrary',
      'siteText',
      'siteContacts',
      'avatarPick',
      'avatarAdmin',
      'avatarOrder',
      'reminders',
      'topicQuiz',
    ],
  },
  {
    code: 'services',
    title: 'Professional xizmatlar',
    roles: ['student', 'executor', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '14',
    api: ['/api/services'],
    features: ['services'],
  },
  {
    code: 'payments',
    title: 'To‘lovlar, obuna va pullik kurslar (Click, Payme)',
    roles: ['student', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '15',
    api: ['/api/premium', '/api/course-payment'],
    views: ['premium', 'premiumAdmin', 'paymentReview', 'courseAccessAdmin'],
    actions: [
      'premiumAdmin',
      'paymentReview',
      'premiumMark',
      'premiumLook',
      'courseAccessAdmin',
      'courseRequest',
    ],
    features: ['premium'],
  },
  {
    // 🎨 Premium dizaynlar: o'chiq holatda ro'yxatga olingan. Firebase/demo rejimida ham administrator
    // «Rasmlar va stikerlar → Premium dizaynlar»da yopadi, sinov guruhlariga yoki hammaga ochadi (site/skinConfig);
    // UNISTAY_MODULES=-skins — har qanday rejimda darhol o'chiradi (lib/server/skins.ts).
    code: 'skins',
    title: 'Premium dizaynlar (Daftar) va dizayn rasmlari kutubxonasi',
    roles: ['student', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '06, 07',
    api: ['/api/skin', '/api/illustrations'],
  },
  {
    code: 'cms',
    title:
      'Dizayn va kontent: matnlar, rasmlar kutubxonasi, vizual muharrir va dizayn konstruktori',
    roles: ['guest', 'student', 'independent', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '10.1, 10.2, 10.3',
    api: ['/api/cms', '/api/site/cms', '/api/site/icon', '/api/site/manifest'],
  },
  {
    // muharrir, administrator ko'rigi va shu yo'l bilan chiqqan kurslar; sotuv — «finance» yoqilganda
    code: 'teacher-courses',
    title: 'O‘qituvchi kurs yaratadi va sotadi',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '16',
    api: ['/api/teacher-courses', '/api/course-file', '/api/notices'],
  },
  {
    // «teacher-courses» bilan birga: tasdiqlangan 1–2 dars mehmonga ham ochiq, natija yozilmaydi
    code: 'trial-lessons',
    title: 'Pullik kursning bepul sinov darslari',
    roles: ['guest', 'student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '16.1',
    api: ['/api/trial-lesson'],
  },
  {
    code: 'teacher-apply',
    title: '«O‘qituvchi bo‘lish» arizasi',
    roles: ['student', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '16.1',
    api: ['/api/teacher-apply', '/api/notices'],
  },
  {
    // himoyalangan namuna, tuzatish, administratorga murojaat va pul qaytarish so'rovi
    code: 'order-care',
    title: 'Tayyor ish namunasi va buyurtma bo‘yicha yordam',
    roles: ['student', 'executor', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '16.1',
    api: ['/api/order-care', '/api/notices'],
  },
  {
    code: 'earnings',
    title: 'O‘qituvchi va ijrochi daromadi, pul yechish',
    roles: ['teacher', 'executor', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '16, 16.1',
    api: ['/api/earnings', '/api/notices'],
  },
  {
    code: 'promo-codes',
    title: 'Promokodlar',
    roles: ['student', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '16.1',
    api: ['/api/promo-codes', '/api/notices'],
  },
  {
    code: 'referral',
    title: 'Do‘stni taklif qilish',
    roles: ['student', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '16.1',
    api: ['/api/referral', '/api/notices'],
  },
  {
    // 17: tekshirilgan imkoniyatlar katalogi, moslik va shaxsiy reja. AI qismi yo'q (22-topshiriqdan keyin)
    code: 'grant-ai',
    title: 'Grantlar katalogi va ariza rejalari',
    roles: ['guest', 'student', 'teacher', 'mentor', 'executor', 'moderator', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '17',
    api: ['/api/grants', '/api/notices'],
  },
  {
    code: 'mentorship',
    title: 'Mentorlik va bron',
    roles: ['student', 'mentor', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '18',
  },
  {
    // 19: «Men haqimda» savollari, shaxsiy yozuvlar, CV va yopiq havola. Mehmon faqat egasi bergan havola orqali tanlangan nusxani ko'radi
    code: 'passport',
    title: 'Men haqimda va CV',
    roles: ['guest', 'student', 'teacher', 'mentor', 'executor', 'moderator', 'admin'],
    standalone: 'off',
    api: ['/api/passport'],
    source: 'postgres',
    prompt: '19',
  },
  {
    code: 'marketplace',
    title: 'Foydalanuvchilar bozori',
    roles: ['student', 'partner', 'moderator', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '20',
  },
  {
    code: 'discounts',
    title: 'Termiz chegirmalari',
    roles: ['student', 'partner', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '21',
  },
  {
    code: 'ai',
    title: 'O‘zbekcha AI va ovozli yordam',
    roles: ['student', 'teacher', 'admin'],
    standalone: 'off',
    source: 'none',
    prompt: '22',
  },
  {
    code: 'life-ai',
    title: 'Life AI va haftalik qadam',
    roles: ['student', 'mentor', 'admin'],
    standalone: 'off',
    source: 'postgres',
    prompt: '23',
  },
  {
    code: 'offline',
    title: 'Internetsiz dars va mashq',
    roles: ['student', 'independent'],
    standalone: 'off',
    source: 'postgres',
    prompt: '24',
  },
];

/**
 * Yoqilgan modullar: ro'yxatdagi holat + serverdagi UNISTAY_MODULES (masalan «+files,-accounts»). Shu bilan modulni
 * kod o'zgartirmasdan sinov uchun yoqish yoki muammo bo'lsa darhol ortga qaytarish mumkin (ilova qayta ishga
 * tushiriladi). Asosiy modullarni (auth, courses) o'chirib bo'lmaydi.
 */
const CORE = new Set(['auth', 'courses']);
export function enabledModules(override = process.env.UNISTAY_MODULES || ''): UnistayModule[] {
  const add = new Set<string>(),
    remove = new Set<string>();
  for (const raw of override.split(',')) {
    const t = raw.trim();
    if (t.startsWith('+')) add.add(t.slice(1));
    else if (t.startsWith('-') && !CORE.has(t.slice(1))) remove.add(t.slice(1));
  }
  return MODULES.filter(
    (m) => !m.legacy && !remove.has(m.code) && (m.standalone === 'on' || add.has(m.code)),
  );
}
const off = () => {
  const on = new Set(enabledModules().map((m) => m.code));
  return MODULES.filter((m) => !on.has(m.code));
};

/** Mustaqil rejimda yopiq menyu bo'limlari (yoqilgan modulga tegishlilari bundan mustasno). */
export function standaloneClosed(): Feature[] {
  const on = enabledModules();
  return Array.from(new Set(off().flatMap((m) => m.features || []))).filter(
    (f) => !on.some((m) => m.features?.includes(f)),
  );
}

const under = (path: string, prefix: string) => path === prefix || path.startsWith(prefix + '/');

/** API yo'li mustaqil rejimda ochiqmi (faqat aniq ruxsat berilganlar). */
export const standaloneApiAllowed = (path: string) =>
  enabledModules().some((m) => (m.api || []).some((p) => under(path, p)));
/** Alohida sahifa mustaqil rejimda ochiqmi (o'chiq modul sahifalari yopiq, qolganlari — odatdagidek). */
export const standalonePageAllowed = (path: string) =>
  !off().some((m) => (m.pages || []).some((p) => under(path, p)));
/** /api/platform?view=… mustaqil rejimda ochiqmi ('' — asosiy holat). */
export const standaloneViewAllowed = (view: string | null) =>
  enabledModules().some((m) => (m.views || []).includes(view || ''));
/** /api/platform POST action mustaqil rejimda ochiqmi. */
export const standaloneActionAllowed = (action: unknown) =>
  typeof action === 'string' && enabledModules().some((m) => (m.actions || []).includes(action));
/** Yoqilgan modullar kodi (brauzerga beriladi). */
export const standaloneModules = () => enabledModules().map((m) => m.code);
