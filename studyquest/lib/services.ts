/* 💼 Pullik xizmatlar: foydalanuvchi narx, muddat va natijani ko'rib buyurtma beradi; o'sha paytdagi shartlar buyurtmaga
   yozib qo'yiladi (terms) va keyin o'zgarmaydi. Buyurtma administratorga yozishma bo'lib keladi: ko'rib chiqadi, qabul
   qiladi (narxni aytadi), ijrochiga beradi, natijani tekshirib yuboradi; buyurtmachi qabul qilib baho qo'yadi. To'lov
   natijadan keyin: chek yuboriladi, administrator tasdiqlaydi. Server — lib/server/services.ts.
   Brauzer va server uchun umumiy turlar, yo'nalishlar katalogi va fayl qoidalari shu yerda. Tarif, hisoblagich va
   kelishuv nusxasi (14) — lib/service-tariff.ts. */
import {
  UNITS,
  type Deal,
  type ExtraCost,
  type Move,
  type Offer,
  type Tariff,
} from './service-tariff';

export type Tri = [string, string, string];

/** Katalogdagi guruh (kartadagi kichik yorliq va saralash tugmalari). */
export const SERVICE_GROUPS = {
  study: ['O‘qish', 'Study', 'Учёба'],
  create: ['Ijod', 'Creative', 'Творчество'],
  tech: ['Texnologiya', 'Tech', 'Технологии'],
  business: ['Biznes', 'Business', 'Бизнес'],
} satisfies Record<string, Tri>;
export type ServiceGroup = keyof typeof SERVICE_GROUPS;

/** Ilmiy xizmat yo'nalishlari. Baholanadigan ishni talaba o'rniga bajarish — bu ro'yxatda yo'q va qo'shilmaydi. */
export const SERVICE_DIRS = {
  consult: ['Maslahat', 'Advice', 'Консультация'],
  edit: ['Tahrirlash', 'Editing', 'Редактура'],
  format: ['Formatlash', 'Formatting', 'Оформление'],
  check: ['Tekshirish', 'Review', 'Проверка'],
  explain: ['Tushuntirish', 'Explanation', 'Объяснение'],
  guide: ['Ilmiy va uslubiy yo‘l-yo‘riq', 'Academic guidance', 'Научное руководство'],
} satisfies Record<string, Tri>;
export type ServiceDir = keyof typeof SERVICE_DIRS;
export const DIR_IDS = Object.keys(SERVICE_DIRS) as ServiceDir[];

/** Narx tartibi: kelishiladi, qat'iy, «…dan», sahifasiga, soatiga. amount — so'm. */
export const PRICE_MODES = ['agree', 'fixed', 'from', 'page', 'hour'] as const;
export type PriceMode = (typeof PRICE_MODES)[number];
export type ServicePrice = { mode: PriceMode; amount?: number };
export const DEFAULT_PRICE: ServicePrice = { mode: 'agree' };

/** Yo'nalish. help — ilmiy ish: jamoa yozib bermaydi, faqat dirs dagi yo'nalishlarda yordam beradi. */
export type ServiceKind = {
  id: string;
  icon: string;
  /** katalog kartasidagi katta rasm (emoji) */
  art: string;
  group: ServiceGroup;
  /** kartaning rang o'tishi: [to'q (matn ostida), och] */
  tone: [string, string];
  name: Tri;
  text: Tri;
  /** buyurtma shaklidagi «Nima kerak?» maydoni uchun misol */
  hint: Tri;
  help?: boolean;
  /** buyurtmachi nima oladi (buyurtmadan oldin ko'rinadi) */
  result?: Tri;
  dirs?: ServiceDir[];
};

export const SERVICE_KINDS: ServiceKind[] = [
  {
    id: 'taqdimot',
    icon: '🎞',
    art: '📊',
    group: 'study',
    tone: ['#c2410c', '#fb923c'],
    name: ['Taqdimot', 'Presentation', 'Презентация'],
    text: [
      'Tayyorlagan slaydlaringizni tekshirish, dizayn va tuzilmasini yaxshilash',
      'A review of your slides with better structure and design',
      'Проверка ваших слайдов, улучшение структуры и дизайна',
    ],
    hint: [
      'Mavzu, slaydlar soni, til, o‘qituvchining talablari (slaydlaringizni biriktiring)',
      'Topic, number of slides, language, the teacher’s requirements (attach your slides)',
      'Тема, число слайдов, язык, требования преподавателя (приложите свои слайды)',
    ],
    result: [
      'Izohlar va tartibga keltirilgan slaydlaringiz (PPTX)',
      'Comments and your slides put in order (PPTX)',
      'Комментарии и ваши слайды в порядке (PPTX)',
    ],
    help: true,
    dirs: ['consult', 'edit', 'format', 'check'],
  },
  {
    id: 'kurs-ishi',
    icon: '📘',
    art: '📘',
    group: 'study',
    tone: ['#1d4ed8', '#60a5fa'],
    name: ['Kurs ishi', 'Course paper', 'Курсовая работа'],
    text: [
      'Reja, manbalar, tahrir, GOST bo‘yicha rasmiylashtirish va antiplagiat tekshiruvi',
      'Outline, sources, editing, formatting to the standard and a plagiarism check',
      'План, источники, редактура, оформление по ГОСТ и проверка на антиплагиат',
    ],
    hint: [
      'Mavzu, fan, hozir qaysi bosqichdasiz, qanday yordam kerak (reja, tahrir, rasmiylashtirish …)',
      'Topic, subject, how far you are, what help you need (outline, editing, formatting …)',
      'Тема, предмет, на каком вы этапе, какая помощь нужна (план, редактура, оформление …)',
    ],
    help: true,
    result: [
      'Reja bo‘yicha maslahat, izohlar va GOST bo‘yicha rasmiylashtirilgan matningiz',
      'Outline advice, comments and your text formatted to the standard',
      'Советы по плану, комментарии и ваш текст, оформленный по ГОСТ',
    ],
    dirs: ['consult', 'edit', 'format', 'check', 'explain', 'guide'],
  },
  {
    id: 'bmi',
    icon: '🎓',
    art: '🎓',
    group: 'study',
    tone: ['#6d28d9', '#c084fc'],
    name: ['BMI (bitiruv malakaviy ishi)', 'Graduation thesis', 'ВКР (выпускная работа)'],
    text: [
      'Reja va tuzilma, manbalar, ilmiy tahrir, rasmiylashtirish, himoya taqdimoti',
      'Structure, sources, academic editing, formatting and the defence presentation',
      'Структура, источники, научная редактура, оформление, презентация к защите',
    ],
    hint: [
      'Mavzu, yo‘nalish, ilmiy rahbar talablari, tayyor qismlar va qanday yordam kerak',
      'Topic, field, supervisor’s requirements, what is ready and what help you need',
      'Тема, направление, требования руководителя, что готово и какая помощь нужна',
    ],
    help: true,
    result: [
      'Tuzilma va manbalar bo‘yicha yo‘l-yo‘riq, tahrir izohlari, himoyaga tayyorgarlik',
      'Guidance on structure and sources, editing notes, defence preparation',
      'Рекомендации по структуре и источникам, правки, подготовка к защите',
    ],
    dirs: ['consult', 'edit', 'format', 'check', 'explain', 'guide'],
  },
  {
    id: 'referat',
    icon: '📄',
    art: '📝',
    group: 'study',
    tone: ['#0f766e', '#2dd4bf'],
    name: ['Referat va mustaqil ish', 'Essay and assignment', 'Реферат и самостоятельная'],
    text: [
      'Reja, adabiyotlar ro‘yxati, tahrir va to‘g‘ri rasmiylashtirish',
      'Outline, a reading list, editing and correct formatting',
      'План, список литературы, редактура и правильное оформление',
    ],
    hint: [
      'Mavzu, fan, hajmi (bet), topshirish sanasi va qanday yordam kerak',
      'Topic, subject, length (pages), due date and what help you need',
      'Тема, предмет, объём (страниц), срок сдачи и какая помощь нужна',
    ],
    help: true,
    result: [
      'Reja, adabiyotlar ro‘yxati, izohlar va to‘g‘ri rasmiylashtirilgan matningiz',
      'An outline, a reading list, comments and your text formatted correctly',
      'План, список литературы, комментарии и ваш текст в правильном оформлении',
    ],
    dirs: ['consult', 'edit', 'format', 'check', 'explain'],
  },
  {
    id: 'maqola',
    icon: '📰',
    art: '🔬',
    group: 'study',
    tone: ['#0369a1', '#38bdf8'],
    name: ['Ilmiy maqola', 'Research article', 'Научная статья'],
    text: [
      'Tahrir, annotatsiya va tarjima, jurnal talablariga moslab rasmiylashtirish',
      'Editing, abstract and translation, formatting to the journal’s rules',
      'Редактура, аннотация и перевод, оформление по требованиям журнала',
    ],
    hint: [
      'Maqola mavzusi, qaysi jurnal yoki konferensiya, til va nima qilish kerak',
      'Article topic, which journal or conference, language and what is needed',
      'Тема статьи, журнал или конференция, язык и что нужно сделать',
    ],
    help: true,
    result: [
      'Tahrir izohlari va jurnal talabiga moslangan maqolangiz',
      'Editing notes and your article adapted to the journal’s rules',
      'Правки и ваша статья по требованиям журнала',
    ],
    dirs: ['consult', 'edit', 'format', 'check', 'guide'],
  },
  {
    id: 'kitob',
    icon: '📚',
    art: '📚',
    group: 'create',
    tone: ['#be185d', '#f472b6'],
    name: ['Kitob chiqarish', 'Book publishing', 'Издание книги'],
    text: [
      'Sahifalash, muqova dizayni, tahrir va nashrga (bosmaxonaga) tayyorlash',
      'Layout, cover design, editing and preparing the file for print',
      'Вёрстка, дизайн обложки, редактура и подготовка к печати',
    ],
    hint: [
      'Kitob nomi, hajmi, format (A5, A4 …), muqova g‘oyasi, nusxa soni',
      'Title, length, format (A5, A4 …), cover idea, number of copies',
      'Название, объём, формат (A5, A4 …), идея обложки, тираж',
    ],
    result: [
      'Bosmaxonaga tayyor PDF va muqova fayli',
      'A print-ready PDF and a cover file',
      'PDF для печати и файл обложки',
    ],
  },
  {
    id: 'biznes-reja',
    icon: '💼',
    art: '💼',
    group: 'business',
    tone: ['#15803d', '#4ade80'],
    name: ['Biznes-reja', 'Business plan', 'Бизнес-план'],
    text: [
      'G‘oyangiz uchun hisob-kitobli biznes-reja: bozor, xarajat, daromad',
      'A business plan with numbers for your idea: market, costs, income',
      'Бизнес-план с расчётами для вашей идеи: рынок, затраты, доход',
    ],
    hint: [
      'Biznes g‘oyasi, shahar, boshlang‘ich sarmoya, kim uchun (bank, grant, o‘zingiz)',
      'Business idea, city, starting capital, who it is for (bank, grant, yourself)',
      'Бизнес-идея, город, стартовый капитал, для кого (банк, грант, для себя)',
    ],
    result: [
      'Hisob-kitobli biznes-reja (Word va Excel)',
      'A business plan with numbers (Word and Excel)',
      'Бизнес-план с расчётами (Word и Excel)',
    ],
  },
  {
    id: 'sayt',
    icon: '🌐',
    art: '🌐',
    group: 'tech',
    tone: ['#4338ca', '#818cf8'],
    name: ['Sayt yaratish', 'Website', 'Создание сайта'],
    text: [
      'Vizitka sayt, portfolio yoki kichik onlayn do‘kon',
      'A business-card site, portfolio or small online shop',
      'Сайт-визитка, портфолио или небольшой интернет-магазин',
    ],
    hint: [
      'Sayt nima uchun, qaysi bo‘limlar kerak, namuna saytlar, domen bormi',
      'What the site is for, which pages, example sites, do you have a domain',
      'Для чего сайт, какие разделы, примеры, есть ли домен',
    ],
    result: [
      'Ishlaydigan sayt va qisqa yo‘riqnoma',
      'A working site and a short guide',
      'Рабочий сайт и краткая инструкция',
    ],
  },
  {
    id: 'dizayn',
    icon: '🎨',
    art: '🎨',
    group: 'create',
    tone: ['#a21caf', '#e879f9'],
    name: ['Dizayn', 'Design', 'Дизайн'],
    text: [
      'Logotip, banner, poster, vizitka va ijtimoiy tarmoq uchun rasmlar',
      'Logo, banner, poster, business card and social media images',
      'Логотип, баннер, постер, визитка и картинки для соцсетей',
    ],
    hint: [
      'Nima kerak, o‘lcham, ranglar, matn va namuna (bo‘lsa — fayl biriktiring)',
      'What you need, size, colours, text and an example (attach a file if you have one)',
      'Что нужно, размер, цвета, текст и пример (приложите файл, если есть)',
    ],
    result: [
      'Tayyor rasm fayllari (PNG, PDF)',
      'Finished image files (PNG, PDF)',
      'Готовые файлы (PNG, PDF)',
    ],
  },
  {
    id: 'tarjima',
    icon: '🌍',
    art: '🌍',
    group: 'business',
    tone: ['#0e7490', '#22d3ee'],
    name: ['Tarjima', 'Translation', 'Перевод'],
    text: [
      'O‘zbek, rus va ingliz tillari o‘rtasida matn va hujjat tarjimasi',
      'Texts and documents between Uzbek, Russian and English',
      'Тексты и документы между узбекским, русским и английским',
    ],
    hint: [
      'Qaysi tildan qaysi tilga, hajmi, mavzusi (faylni biriktiring)',
      'From which language into which, length, subject (attach the file)',
      'С какого языка на какой, объём, тематика (приложите файл)',
    ],
    result: [
      'Tarjima qilingan matn yoki hujjat fayli',
      'The translated text or document file',
      'Переведённый текст или документ',
    ],
  },
  {
    id: 'hujjat',
    icon: '📝',
    art: '🗂️',
    group: 'business',
    tone: ['#b45309', '#fbbf24'],
    name: ['Hujjat va rasmiylashtirish', 'Documents and formatting', 'Документы и оформление'],
    text: [
      'Word va Excel’da matnni tartiblash, jadval, rezyume, ariza va xatlar',
      'Tidy Word and Excel files, tables, CVs, applications and letters',
      'Оформление в Word и Excel, таблицы, резюме, заявления и письма',
    ],
    hint: [
      'Qanday hujjat, nima o‘zgarishi kerak, talablar (faylni biriktiring)',
      'Which document, what to change, the requirements (attach the file)',
      'Какой документ, что изменить, требования (приложите файл)',
    ],
    result: [
      'Tartibga keltirilgan Word yoki Excel fayli',
      'A tidy Word or Excel file',
      'Оформленный файл Word или Excel',
    ],
  },
  {
    id: 'video',
    icon: '🎬',
    art: '🎬',
    group: 'create',
    tone: ['#be123c', '#fb7185'],
    name: ['Video montaj', 'Video editing', 'Видеомонтаж'],
    text: [
      'Taqdimot videosi, reklama roligi, subtitr va musiqa qo‘shish',
      'Presentation videos, promo clips, subtitles and music',
      'Видео к защите, рекламный ролик, субтитры и музыка',
    ],
    hint: [
      'Video nima haqida, davomiyligi, materiallar qayerda (havola yoki fayl)',
      'What the video is about, length, where the footage is (link or file)',
      'О чём видео, длительность, где материалы (ссылка или файл)',
    ],
    result: [
      'Tayyor video fayli yoki havolasi (MP4)',
      'The finished video file or link (MP4)',
      'Готовый видеофайл или ссылка (MP4)',
    ],
  },
  {
    id: 'boshqa',
    icon: '✨',
    art: '🚀',
    group: 'business',
    tone: ['#334155', '#94a3b8'],
    name: ['Boshqa xizmat', 'Something else', 'Другая услуга'],
    text: [
      'Ro‘yxatda yo‘q ishni yozing — imkoni bo‘lsa, tayyorlab beramiz',
      'Describe work that is not listed — we will do it if we can',
      'Опишите работу, которой нет в списке, — сделаем, если сможем',
    ],
    hint: [
      'Nima kerakligini batafsil yozing',
      'Describe in detail what you need',
      'Подробно опишите, что нужно',
    ],
    result: [
      'Kelishilgan natija — qabul qilishda yozib beriladi',
      'The agreed result — confirmed when we accept the order',
      'Согласованный результат — фиксируется при приёме заказа',
    ],
  },
];
export const serviceKind = (id: string) =>
  SERVICE_KINDS.find((k) => k.id === id) || (isProduct(id) ? PRODUCTS[id] : undefined);

/* ---------- 🛍 tayyor mahsulotlar: narx belgilanmaydi — foydalanuvchi qancha to'lagan bo'lsa, shuni yozib chek
   skrinshotini yuklaydi; administrator chekni qabul qilishi bilan o'zi ochiladi ---------- */
export type ProductId = 'yakuniy-test' | 'premium' | 'premium-oy' | 'premium-yil';
export type Product = ServiceKind & {
  id: ProductId;
  /** obuna: true — muddatni administrator qabul qilayotganda tanlaydi (1 oy / 1 yil) */
  premium?: boolean;
  /** eski (narxli) obuna yozuvlari: muddati belgilangan, yangi xarid uchun ko'rsatilmaydi */
  days?: number;
  legacy?: boolean;
};
const PREMIUM_BASE = {
  icon: '💎',
  art: '💎',
  group: 'study' as const,
  tone: ['#7c3aed', '#c084fc'] as [string, string],
  hint: ['', '', ''] as Tri,
  premium: true,
};
export const PRODUCTS: Record<ProductId, Product> = {
  'yakuniy-test': {
    id: 'yakuniy-test',
    icon: '🎯',
    art: '🎯',
    group: 'study',
    tone: ['#b91c1c', '#f87171'],
    name: ['Yakuniy testga tayyorgarlik', 'Final exam preparation', 'Подготовка к итоговому тесту'],
    text: [
      '«Tadbirkorlik asoslari»: 15 mavzu bo‘yicha 450 ta test, xatolar tahlili va yakuniy sinov — o‘tganlarga sertifikat',
      '“Fundamentals of Entrepreneurship”: 450 questions on 15 topics, mistake review and a final exam with a certificate',
      '«Основы предпринимательства»: 450 вопросов по 15 темам, разбор ошибок и итоговый тест с сертификатом',
    ],
    hint: ['', '', ''],
  },
  premium: {
    ...PREMIUM_BASE,
    id: 'premium',
    name: ['Premium obuna', 'Premium', 'Подписка'],
    text: [
      'Profil bezagi, avatar, kutubxonadagi 💎 manbalar, video darslarni yuklab olish',
      'Profile style, avatar, 💎 library items, video lesson downloads',
      'Оформление профиля, аватар, 💎 материалы библиотеки, скачивание видеоуроков',
    ],
  },
  'premium-oy': {
    ...PREMIUM_BASE,
    id: 'premium-oy',
    name: ['Premium obuna · 1 oy', 'Premium · 1 month', 'Подписка · 1 месяц'],
    text: ['', '', ''],
    days: 30,
    legacy: true,
  },
  'premium-yil': {
    ...PREMIUM_BASE,
    id: 'premium-yil',
    name: ['Premium obuna · 1 yil', 'Premium · 1 year', 'Подписка · 1 год'],
    text: ['', '', ''],
    days: 365,
    legacy: true,
  },
};
export function isProduct(id: string): id is ProductId {
  return Object.prototype.hasOwnProperty.call(PRODUCTS, id);
}
/** To'lov summasi chegarasi (so'm): foydalanuvchi qancha to'laganini yozadi. */
export const PAY_MIN = 1000;
/** Administrator Premium'ni qabul qilayotganda tanlaydigan muddatlar (kun). */
export const PREMIUM_TERMS = [30, 365] as const;
/** 💎 Muddat matni: 30 → «1 oy», 365 → «1 yil», 7 → «7 kun». */
export function termText(days: number, lang: string) {
  const t = (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
  if (days % 365 === 0) return days / 365 + ' ' + t('yil', days === 365 ? 'year' : 'years', 'г.');
  if (days % 30 === 0) return days / 30 + ' ' + t('oy', days === 30 ? 'month' : 'months', 'мес.');
  return days + ' ' + t('kun', 'days', 'дн.');
}

/** Administrator sozlamasi (serviceCatalog/<xizmat>). state yo'q — ishlayapti; paused — vaqtincha to'xtatilgan (kartada
    ko'rinadi, buyurtma olinmaydi); archived — katalogdan olingan (eski buyurtmalar o'z shartlari bilan qoladi). */
export type ServiceState = 'paused' | 'archived';
export type ServiceSetting = {
  name?: string;
  text?: string;
  result?: string;
  price?: ServicePrice;
  days?: string;
  /** 🧮 14: hisoblagich tarifi; ok bo'lmasa (tasdiqlanmagan) foydalanuvchiga ko'rinmaydi */
  tariff?: Tariff;
  state?: ServiceState;
  /** odatdagi ijrochi: yangi buyurtma unga biriktiriladi */
  exec?: { id: string; name: string };
  dirs?: ServiceDir[];
  /** administrator qo'shgan xizmat (own) */
  own?: true;
  group?: ServiceGroup;
  art?: string;
  /** eski yozuv: yopiq yo'nalish (= archived) */
  off?: boolean;
  at?: number;
  by?: string;
  v?: number;
};
/** Xizmat rasmi uchun tanlov (chizilgan rasmlar — lib/emoji-art.ts). */
export const SERVICE_ARTS = [
  '🚀',
  '📊',
  '📘',
  '📝',
  '🔬',
  '🎓',
  '📚',
  '🎨',
  '🌐',
  '🎬',
  '💼',
  '🌍',
  '🗂️',
] as const;
const OWN_TONE: Record<ServiceGroup, [string, string]> = {
  study: ['#1d4ed8', '#60a5fa'],
  create: ['#a21caf', '#e879f9'],
  tech: ['#4338ca', '#818cf8'],
  business: ['#15803d', '#4ade80'],
};
/** Katalogdagi yo'nalish: asosiy ma'lumot + administrator sozlamasi + nechta odam foydalangani / kutayotgani. */
export type ServiceCard = ServiceKind & {
  price: ServicePrice;
  days?: string;
  tariff?: Tariff;
  state?: ServiceState;
  own?: true;
  /** faqat administratorga: odatdagi ijrochi va versiya */
  exec?: { id: string; name: string };
  v?: number;
  /** shu xizmatga buyurtma bergan foydalanuvchilar soni */
  used: number;
  /** «tez orada» paytida shu xizmatni kutayotganini bildirganlar soni */
  wants: number;
};
const same = (v: string): Tri => [v, v, v];
/** Asosiy yo'nalish (yoki administrator qo'shgan xizmat) + sozlama → karta. */
export function cardOf(
  id: string,
  base: ServiceKind | undefined,
  s: ServiceSetting,
  used = 0,
  wants = 0,
): ServiceCard | null {
  if (!base && !(s.own && s.name)) return null;
  const group = base?.group || s.group || 'business';
  const kind: ServiceKind = base || {
    id,
    icon: '✨',
    art: s.art || '🚀',
    group,
    tone: OWN_TONE[group],
    name: same(s.name!),
    text: same(s.text || ''),
    hint: [
      'Nima kerakligini batafsil yozing',
      'Describe in detail what you need',
      'Подробно опишите, что нужно',
    ],
    ...(group === 'study' ? { help: true } : {}),
  };
  const state = s.state || (s.off ? 'archived' : undefined);
  const dirs = kind.help ? (s.dirs?.length ? s.dirs : kind.dirs || ['consult']) : undefined;
  return {
    ...kind,
    ...(s.name ? { name: same(s.name) } : {}),
    ...(s.text ? { text: same(s.text) } : {}),
    ...(s.result ? { result: same(s.result) } : {}),
    ...(dirs ? { dirs } : {}),
    price: s.price || DEFAULT_PRICE,
    ...(s.days ? { days: String(s.days) } : {}),
    ...(s.tariff ? { tariff: s.tariff } : {}),
    ...(state ? { state } : {}),
    ...(s.own ? { own: true as const } : {}),
    ...(s.exec ? { exec: s.exec } : {}),
    v: s.v || 0,
    used,
    wants,
  };
}

/** Buyurtma berilgan paytdagi shartlar nusxasi. Katalog keyin o'zgarsa ham buyurtmada shu qoladi. */
export type ServiceTerms = {
  name: Tri;
  price: ServicePrice;
  days?: string;
  result?: Tri;
  dir?: ServiceDir;
  at: number;
};

/** Buyurtmaning umumiy holati (to'lov, fayl va hisob qoidalari shunga bog'langan). */
export const SERVICE_STATUSES = ['work', 'review', 'done', 'cancel'] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];
/** Bosqich — buyurtmachi va xodimga ko'rinadigan aniq holat. new…check bosqichlari umumiy holatda «work». */
export const ORDER_STAGES = [
  'new',
  'seen',
  'accepted',
  'work',
  'check',
  'review',
  'done',
  'cancel',
] as const;
export type OrderStage = (typeof ORDER_STAGES)[number];
export const STAGE_LABEL: Record<OrderStage, Tri> = {
  new: ['Yangi', 'New', 'Новый'],
  seen: ['Ko‘rib chiqilmoqda', 'Under review', 'Рассматривается'],
  accepted: ['Qabul qilindi', 'Accepted', 'Принят'],
  work: ['Bajarilmoqda', 'In progress', 'Выполняется'],
  check: ['Tekshirishga yuborildi', 'Being checked', 'На проверке'],
  review: ['Tayyor', 'Ready', 'Готово'],
  done: ['Yakunlandi', 'Completed', 'Завершён'],
  cancel: ['Bekor qilindi', 'Cancelled', 'Отменён'],
};
/** Buyurtmachiga: hozir nima bo'lyapti va keyin nima bo'ladi. */
export const STAGE_TEXT: Record<OrderStage, Tri> = {
  new: [
    'Buyurtma yuborildi. Ko‘rib chiqib, javob yozamiz.',
    'Your order has been sent. We will review it and reply.',
    'Заказ отправлен. Мы рассмотрим его и ответим.',
  ],
  seen: [
    'Talablaringizni ko‘rib chiqyapmiz. Savol bo‘lsa, yozishmada so‘raymiz.',
    'We are going through your requirements. We will ask questions in the chat.',
    'Изучаем ваши требования. Вопросы зададим в переписке.',
  ],
  accepted: [
    'Buyurtma qabul qilindi, ish navbatda.',
    'The order is accepted and queued.',
    'Заказ принят и стоит в очереди.',
  ],
  work: [
    'Ish bajarilmoqda. Tayyor bo‘lgach bildirishnoma keladi.',
    'Work is in progress. You will be notified when it is ready.',
    'Идёт работа. Когда будет готово, придёт уведомление.',
  ],
  check: [
    'Ish tugadi, sifatini tekshiryapmiz. Keyin sizga yuboramiz.',
    'The work is finished and we are checking it. Then we send it to you.',
    'Работа закончена, проверяем качество. Затем отправим вам.',
  ],
  review: [
    'Natija yuborildi. Ko‘rib chiqing: qabul qiling yoki tuzatish so‘rang.',
    'The result is here. Accept it or ask for changes.',
    'Результат отправлен. Примите его или попросите правки.',
  ],
  done: ['Buyurtma yakunlandi.', 'The order is completed.', 'Заказ завершён.'],
  cancel: ['Buyurtma bekor qilindi.', 'The order was cancelled.', 'Заказ отменён.'],
};
/** Kuzatuv chizig'i: bekor qilinganidan tashqari hamma bosqich. */
export const TRACK = ORDER_STAGES.filter((s) => s !== 'cancel');
/** Vazifa hali tugamagan (buyurtmachi bir vaqtda ko'pi bilan ACTIVE_MAX tasini ochiq tutadi). */
export const isActive = (s: ServiceStatus) => s !== 'done' && s !== 'cancel';
export const ACTIVE_MAX = 5;
/** 🧪 Sinov tarifi: har buyurtma narxi (so'm) — administrator «Sinov tarifi»ni yoqqanda. */
export const TRIAL_PRICE = 2000;
export const hasTrialDebt = (order: { trialChargedAt?: number; payOk?: number }) =>
  Boolean(order.trialChargedAt && !order.payOk);
export const BUDGET_MIN = 5000;
export const BUDGET_MAX = 50_000_000;
/** 150000 → «150 000 so'm». */
export const formatSum = (n: number) =>
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' so‘m';

/** Narx matni: «150 000 so'm», «50 000 so'mdan», «sahifasi 5 000 so'm», «Narxi kelishiladi». */
export function priceText(p: ServicePrice | undefined, lang = 'uz') {
  const t = (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
  const sum = p?.amount ? formatSum(p.amount) : '';
  if (!p || p.mode === 'agree' || !sum)
    return t('Narxi kelishiladi', 'Price by agreement', 'Цена по договорённости');
  if (p.mode === 'from') return t(sum + 'dan', 'from ' + sum, 'от ' + sum);
  if (p.mode === 'page') return t('sahifasi ' + sum, sum + ' per page', sum + ' за страницу');
  if (p.mode === 'hour') return t('soati ' + sum, sum + ' per hour', sum + ' в час');
  return sum;
}

/** Kartadagi narx: tasdiqlangan tarif bo'lsa — birlik narxi, aks holda katalogdagi narx tartibi. */
export function cardPrice(k: Pick<ServiceCard, 'price' | 'tariff'>, lang = 'uz') {
  if (!k.tariff?.ok) return priceText(k.price, lang);
  const i = lang === 'en' ? 1 : lang === 'ru' ? 2 : 0;
  return `${formatSum(k.tariff.base)} / ${UNITS[k.tariff.unit][i]}`;
}
/** Jami oldindan ma'lum emas: buyurtma o'rniga taklif so'raladi. */
export const asksOffer = (k: Pick<ServiceCard, 'price' | 'tariff'>) =>
  !k.tariff?.ok && !(k.price.mode === 'fixed' && k.price.amount);

/** Narx matni aniq so‘m summasi bo‘lsa, saralash uchun songa aylantiradi. */
export function priceAmount(price?: string): number | undefined {
  const match = price
    ?.trim()
    .match(/^(\d+|\d{1,3}(?:[ \u00a0\u202f]+\d{3})+)(?:\s*(?:so['‘’ʻʼ]?m|uzs|сум))?$/iu);
  if (!match) return;
  const amount = Number(match[1].replace(/\s/g, ''));
  if (Number.isSafeInteger(amount)) return amount;
}

/* ---------- 📎 fayllar ---------- */
/** Vercel bitta so'rovda 4,5 MB dan ortiq qabul qilmaydi — fayl 2,5 MB lik bo'laklarga bo'linib yuklanadi va
    yuklab olishda brauzerda qayta yig'iladi. */
export const FILE_CHUNK = 2.5 * 1024 * 1024;
/** talaba biriktiradigan fayl (namuna, talablar), jamoa yuklaydigan tayyor ish va 🧾 to'lov cheki (rasm yoki PDF) */
export const FILE_MAX = {
  in: 10 * 1024 * 1024,
  out: 30 * 1024 * 1024,
  pay: 5 * 1024 * 1024,
} as const;
export const FILES_PER_ORDER = { in: 3, out: 6, pay: 3 } as const;
/** chek uchun qabul qilinadigan turlar */
export const RECEIPT_EXT = ['png', 'jpg', 'jpeg', 'webp', 'pdf'] as const;
/** tayyor ish topshirilgandan keyin fayllar shuncha kun saqlanadi */
export const KEEP_DAYS = 90;

export const FILE_TYPES = {
  pdf: { mime: 'application/pdf', icon: '📕' },
  docx: {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    icon: '📘',
  },
  doc: { mime: 'application/msword', icon: '📘' },
  pptx: {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    icon: '📙',
  },
  ppt: { mime: 'application/vnd.ms-powerpoint', icon: '📙' },
  xlsx: { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', icon: '📗' },
  xls: { mime: 'application/vnd.ms-excel', icon: '📗' },
  zip: { mime: 'application/zip', icon: '🗜' },
  png: { mime: 'image/png', icon: '🖼' },
  jpg: { mime: 'image/jpeg', icon: '🖼' },
  jpeg: { mime: 'image/jpeg', icon: '🖼' },
  webp: { mime: 'image/webp', icon: '🖼' },
} as const;
export type FileExt = keyof typeof FILE_TYPES;
export const FILE_ACCEPT = Object.keys(FILE_TYPES)
  .map((e) => '.' + e)
  .join(',');
export const fileExt = (name: string): FileExt | null => {
  const ext = /\.([a-z0-9]+)$/i.exec(name.trim())?.[1]?.toLowerCase();
  return ext && ext in FILE_TYPES ? (ext as FileExt) : null;
};
/** 3 456 789 → «3,3 MB». */
export function fileSize(n: number) {
  if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
  return (Math.round((n / 1024 / 1024) * 10) / 10).toString().replace('.', ',') + ' MB';
}

/** in — buyurtmachi biriktirgan, out — administrator tayyorlagan natija, pay — buyurtmachining to'lov cheki. */
export type OrderFile = {
  id: string;
  side: 'in' | 'out' | 'pay';
  name: string;
  ext: FileExt;
  size: number;
  chunks: number;
  at: number;
  /** 16.1: nechanchi versiyaniki */
  ver?: number;
};
/** 📦 16.1: tayyor ish versiyasi — xodimga (fayllari bilan). */
export type WorkVersion = {
  n: number;
  at: number;
  by: string;
  note?: string;
  link?: string;
  /** mijozga topshirilgan vaqt */
  shown?: number;
  from: 'auto' | 'own' | 'none';
  total: number;
  pages: { w: number; h: number; from: string }[];
  files: { id: string; name: string; ext: FileExt; size: number; chunks: number }[];
};
/** Tuzatish kerak bo'lgan joy: namuna sahifasi (0 dan) va undagi nuqta (foizda). */
export type FixMark = {
  n: number;
  page?: number;
  x?: number;
  y?: number;
  where?: string;
  text: string;
  at: number;
};
/** Buyurtmachi ko'radigan oxirgi versiya: fayl id si va havolasiz (n = 0 — namunasi yasalmagan eski ish). */
export type WorkSeen = {
  n: number;
  at: number;
  note?: string;
  pages: { w: number; h: number }[];
  total: number;
  files: { name: string; ext: FileExt; size: number }[];
  link?: true;
};
export type OrderMsg = {
  id: string;
  /** user — buyurtmachi, team — administrator */
  from: 'user' | 'team';
  text: string;
  at: number;
};

export type ServiceOrder = {
  id: string;
  /** buyurtmachi (foydalanuvchi kaliti) */
  uk: string;
  kind: string;
  title: string;
  text: string;
  /** to'langan summa (so'm): foydalanuvchi «To'lov qildim»da yozadi (eski buyurtmalarda — taklif qilgan summasi) */
  budget: number;
  /** 🧪 sinov tarifi: buyurtma qat'iy narxda (TRIAL_PRICE), natija yuborilganda qarz yoziladi */
  trial?: true;
  trialChargedAt?: number;
  /** talaba xohlagan muddat (YYYY-MM-DD) */
  due?: string;
  /** telefon yoki Telegram (faqat buyurtmachi va administratorga) */
  contact?: string;
  status: ServiceStatus;
  stage: OrderStage;
  /** buyurtma paytidagi shartlar (10-bosqichdan oldingi buyurtmalarda yo'q) */
  terms?: ServiceTerms;
  /** kelishilgan umumiy narx (so'm) va buyurtmachi rozi bo'lgan vaqt */
  total?: number;
  agreedAt?: number;
  /** 🤝 14: rozi bo'lingan shartlar nusxasi; ready — amaldagi tayyor bo'lish kuni (YYYY-MM-DD) */
  deal?: Deal;
  ready?: string;
  /** bepul tuzatishlar soni va ishlatilgani (fixes yo'q — cheklanmagan, eski buyurtma) */
  fixes?: number;
  fixUsed?: number;
  /** jamoa taklifi — rozilik kutilmoqda */
  offer?: Offer;
  /** qo'shimcha xarajat — alohida rozilik kutilmoqda */
  extra?: ExtraCost;
  /** yangi muddat so'rovi — ikkinchi tomon javobi kutilmoqda */
  move?: Move;
  /** bepul tuzatishlar tugagach so'ralgan tuzatish — narxi kelishilmoqda */
  fixAsk?: { text: string; at: number };
  /** ijrochi biriktirilgan; ochiq sahifasi bo'lsa — nomi va kaliti */
  hasExec?: true;
  maker?: { id: string; name: string };
  /** ijrochi shu ishdan namuna ko'rsatishga ruxsat so'ragan (yoki berilgan) */
  sample?: { id: string; exec: string; title: string; state: 'wait' | 'yes' | 'no' };
  at: number;
  upd: number;
  /** buyurtmachi «To'lov qildim» degan vaqt va izohi (chek raqami) */
  paidAt?: number;
  paidNote?: string;
  /** administrator to'lovni tasdiqlagan vaqt */
  payOk?: number;
  /** 🛍 mahsulot ochilgan vaqt (administrator chekni qabul qilganda) */
  granted?: number;
  /** 💎 Premium qancha kunga ochilgan */
  days?: number;
  /** 📥 tayyor ish fayllarini yuklab olish ochiq (to'lov qabul qilingan yoki administrator ochgan); yo'q bo'lsa —
      buyurtmachi ishni faqat havola orqali ko'radi */
  dl?: true;
  /** shu vaqtgacha topshirilgan fayllar to'langan (keyin qo'shimcha haq kelishilgan bo'lsa ham ochiq) */
  openTill?: number;
  /** 💳 15: xaridi — buyurtma raqami, kelishilgan va to'langan summa (tiyin); claim — to'lov xabari tekshirilmoqda */
  bill?: {
    id: string;
    no: string;
    amount: number;
    received: number;
    returned: number;
    state: 'open' | 'paid' | 'refunded' | 'cancelled';
    claim?: 'checking' | 'question';
    at: number;
  };
  deliveredAt?: number;
  doneAt?: number;
  /** bekor qilish sababi */
  reason?: string;
  /** natija havolasi (katta fayl, sayt manzili, Google Drive …) */
  link?: string;
  /** fayllar muddati o'tib o'chirilgan */
  expired?: boolean;
  /** buyurtmachining bahosi (1–5) va fikri */
  rating?: number;
  review?: string;
  files: OrderFile[];
  msgs: OrderMsg[];
  /** 📦 16.1 («order-care» yoqilgan): himoyalangan namuna; fixDay — tuzatish so'ralsa yangi muddat */
  care?: true;
  work?: WorkSeen;
  marks?: FixMark[];
  fixDay?: string;
  /** 🛟 shu buyurtmaning oxirgi murojaati (qisqa) */
  help?: CaseBrief;
};
/** 🛟 16.1-2: murojaat yoki pul qaytarish so'rovi — kartada ko'rinadigan qismi. */
export type CaseBrief = {
  id: string;
  type: 'help' | 'refund';
  state: 'open' | 'question' | 'closed';
  waits: '' | 'buyer' | 'exec';
  outcome?: 'refund' | 'revise' | 'answer' | 'rejected' | 'withdrawn';
  amount: number;
  at: number;
};
/** Administrator ko'radigan vazifa: buyurtmachi ma'lumotlari bilan. */
export type AdminOrder = ServiceOrder & {
  name: string;
  group?: string;
  email?: string;
  role?: string;
  exec?: { id: string; name: string };
  /** 📦 16.1: hamma versiyalar va ijrochi tayyorlagan, hali yuborilmagan namuna */
  works?: WorkVersion[];
  sampleNow?: Pick<WorkVersion, 'at' | 'from' | 'total' | 'pages'>;
  /** 🔒 ichki izohlar: faqat administrator va biriktirilgan ijrochi ko'radi */
  notes: { id: string; by: string; text: string; at: number }[];
};
/** Ijrochi ko'radigan buyurtma: to'lov, chek, aloqa va e-pochta yo'q. */
export type WorkOrder = Omit<
  AdminOrder,
  | 'email'
  | 'contact'
  | 'budget'
  | 'paidAt'
  | 'paidNote'
  | 'payOk'
  | 'trial'
  | 'trialChargedAt'
  | 'total'
  | 'agreedAt'
  | 'deal'
  | 'offer'
  | 'extra'
  | 'sample'
  | 'maker'
  | 'rating'
  | 'review'
>;
export type WorkView = { orders: WorkOrder[] };
/** ⛔ Pullik xizmatlardan blok: «To'lov qildim» dedi, lekin to'lov topilmadi. account — saytga kirish ham yopilgan. */
export type ServiceBan = {
  uk: string;
  uid: string;
  name: string;
  at: number;
  by: string;
  account?: boolean;
  title?: string;
};
/** 🎉 Natijasi yuborilgan, hali yakunlanmagan buyurtma: saytga har kirganda «Xizmatingiz tayyor» oynasi chiqadi
    (mijoz qabul qilguncha yoki administrator buyurtmani o'chirguncha). */
export type ReadyOrder = { id: string; title: string; kind: string; at: number; paid?: true };
export type ServicesView = {
  trial: boolean;
  balance?: number;
  /** bo'lim ishga tushganmi; yo'q bo'lsa — «tez orada» oynasi va taklif yuborish, buyurtma qabul qilinmaydi */
  open: boolean;
  /** 🔒 bo'lim menyuda ko'rinadimi; yo'q bo'lsa — vaqtincha yopiq (faqat administrator ko'radi) */
  shown: boolean;
  catalog: ServiceCard[];
  /** xizmatlardan foydalangan / kutayotgan odamlar soni (har biri bir marta sanaladi) */
  people: number;
  fans: number;
  /** bajarilgan buyurtmalar soni */
  done: number;
  /** ⛔ to'lov topilmagani uchun pullik xizmatlar yopilgan */
  banned?: boolean;
  signedIn: boolean;
  /** to'lov yo'riqnomasi (faqat kirgan foydalanuvchiga) */
  how?: string;
  /** mening buyurtmalarim */
  orders?: ServiceOrder[];
  /** ish kunlari (1 — dushanba … 7 — yakshanba) */
  workdays: number[];
  /** sahifasi ochiq ijrochilar (faqat kirgan foydalanuvchiga) */
  makers?: Maker[];
};
/** Ijrochining ochiq sahifasi: faqat o'zi ko'rsatishga rozi bo'lgan va administrator tasdiqlagan ma'lumot. */
export type Maker = {
  id: string;
  name: string;
  /** xizmat yo'nalishlari (katalog id lari) */
  kinds: string[];
  /** baholar soni va o'rtachasi (baho bo'lmasa — yo'q) */
  votes: number;
  avg?: number;
};
export type MakerPage = Maker & {
  exp: string[];
  samples: { id: string; title: string; kind: string }[];
};
export type ServicesAdminView = {
  trial: boolean;
  open: boolean;
  shown: boolean;
  catalog: ServiceCard[];
  people: number;
  fans: number;
  how: string;
  orders: AdminOrder[];
  /** buyurtma biriktirsa bo'ladigan xodimlar */
  execs: { id: string; name: string }[];
  workdays: number[];
  /** 🔁 16.1: bepul tuzatishga necha ish kuni beriladi */
  fixDays?: number;
  /** 🧑‍🔧 ijrochilar sahifalari (tasdiq kutayotganlari oldinda) */
  makers: AdminMaker[];
  /** ⛔ to'lovi topilmagani uchun bloklanganlar */
  bans: ServiceBan[];
  /** saqlangan fayllarning umumiy hajmi */
  used: number;
};

/* ---------- 🧑‍🔧 14: ijrochi sahifasi (server — lib/server/service-makers.ts) ---------- */
export type MakerSample = {
  id: string;
  title: string;
  kind: string;
  /** ijrochining o'z ishi (buyurtmadan emas) */
  own: boolean;
  /** ish egasining javobi */
  ask?: 'wait' | 'yes' | 'no';
  /** administrator shaxsiy ma'lumotdan tozalanganini tekshirgan */
  clean: boolean;
  /** hozir hammaga ko'rinadimi */
  shown: boolean;
};
type MakerDraft = {
  exp: { id: string; text: string; ok: boolean }[];
  samples: MakerSample[];
  want: boolean;
  v: number;
};
export type MyMaker = Maker &
  MakerDraft & { open: boolean; orders: { ref: string; title: string }[] };
export type AdminMaker = Maker &
  MakerDraft & { ok: boolean; /** hozir ham vakolati bor */ can: boolean };
