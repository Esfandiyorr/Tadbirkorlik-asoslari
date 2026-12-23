/* ℹ️ Ochiq ma'lumot sahifalari matni: /about, /team, /contact, /brand, /partners, /terms — uch tilda.
   Faqat saytda haqiqatan bor narsalar yoziladi: soxta raqam, odam, hamkor yoki va'da yo'q. Kurslar ro'yxati
   katalogdan, aloqa va jamoa — administrator kiritgan ma'lumotdan olinadi (lib/server/site-contacts.ts). */
import { APP_NAME, type LegalDoc, type LegalLang, type LegalSection } from './legal';

export const TERMS_UPDATED = '2026-12-23';
export type InfoPath =
  | '/about'
  | '/team'
  | '/contact'
  | '/brand'
  | '/partners'
  | '/terms'
  | '/privacy'
  | '/delete-account';
export type InfoIcon =
  | 'book'
  | 'game'
  | 'library'
  | 'award'
  | 'phone'
  | 'chat'
  | 'teacher'
  | 'shield'
  | 'people'
  | 'support'
  | 'work'
  | 'school'
  | 'pen'
  | 'store'
  | 'code'
  | 'question'
  | 'alert';
export type InfoCard = { icon: InfoIcon; h: string; p: string };
export type InfoDoc = {
  title: string;
  lead: string;
  cardsTitle?: string;
  cards: InfoCard[];
  sections: LegalSection[];
};
type By<T> = Record<LegalLang, T>;

/** Sahifalar nomi (brauzer yorlig'i va qidiruv tizimlari uchun — o'zbekcha). */
export const INFO_META: Record<
  Exclude<InfoPath, '/privacy' | '/delete-account'>,
  [string, string]
> = {
  '/about': ['Loyiha haqida', 'Unistay nima, kimlar uchun va unda nimalar bor.'],
  '/team': ['Bizning jamoa', 'Unistay jamoasi: kim nima vazifa qiladi.'],
  '/contact': ['Biz bilan aloqa', 'Unistay jamoasiga savol, taklif yoki muammo haqida yozish.'],
  '/brand': ['Brend qo‘llanmasi', 'Unistay logotipi, ranglari va ulardan foydalanish qoidalari.'],
  '/partners': ['Hamkorlik', 'O‘quv yurtlari, mualliflar va tashkilotlar uchun hamkorlik.'],
  '/terms': ['Foydalanish shartlari', 'Unistay platformasidan foydalanish qoidalari.'],
};

export const ABOUT: By<InfoDoc & { courses: string; topics: (n: number) => string }> = {
  uz: {
    title: 'Loyiha haqida',
    lead: `${APP_NAME} — bilim olish, uni sinab ko‘rish va kerakli materiallarni bitta joydan topish uchun o‘quv platformasi. Kurslar, testlar, o‘yinlar va kutubxona bir hisobda, telefonda ham, kompyuterda ham ishlaydi.`,
    cardsTitle: 'Saytda nimalar bor',
    cards: [
      {
        icon: 'book',
        h: 'Kurslar',
        p: 'Ma’ruzalar ko‘rgazmali slaydlarda. Dars qayerda to‘xtagan bo‘lsa, keyingi safar o‘sha joydan ochiladi.',
      },
      {
        icon: 'award',
        h: 'Test, ball va sertifikat',
        p: 'Har mavzudan keyin test bor. Kursning yakuniy testi ochilgan bo‘lsa, undan o‘tganlar QR-kodli sertifikat oladi.',
      },
      {
        icon: 'game',
        h: 'Arena',
        p: 'Jonli test, jamoaviy poyga va brendni topish. Kod orqali kirib, guruh bilan birga o‘ynaladi.',
      },
      {
        icon: 'library',
        h: 'Kutubxona',
        p: 'Kitob, qo‘llanma va foydali havolalar. Ularni sayt ichida o‘qish mumkin.',
      },
      {
        icon: 'question',
        h: 'Savol-javob',
        p: 'Darsning o‘zida savol berasiz, javob o‘sha yerga keladi. Xato javoblar «Xatolarim daftari»da takrorlanadi.',
      },
      {
        icon: 'phone',
        h: 'Telefon ilovasi',
        p: 'Saytni telefonga ilova qilib o‘rnatish, eslatma va e’lonlarni bildirishnoma qilib olish mumkin.',
      },
    ],
    sections: [
      {
        h: 'Kimlar uchun',
        p: [
          'Istagan odam uchun. Kurs o‘qimoqchi bo‘lsangiz, kursni ochib guruhingizni tanlaysiz yoki guruhsiz o‘qiysiz. Kurs kerak bo‘lmasa, kutubxona va boshqa bo‘limlardan foydalanaverasiz.',
        ],
      },
      {
        h: 'Nimaga amal qilamiz',
        ul: [
          'Dars tushunarli tilda va qisqa bo‘laklarda beriladi.',
          'Ballni server hisoblaydi, qoidalar hamma uchun bir xil.',
          'Boshqa odamning shaxsiy ma’lumoti ko‘rsatilmaydi, ma’lumotlar sotilmaydi.',
          'Sayt o‘zbek, rus va ingliz tillarida ishlaydi.',
        ],
      },
    ],
    courses: 'Kurslar',
    topics: (n) => `${n} ta mavzu`,
  },
  ru: {
    title: 'О проекте',
    lead: `${APP_NAME} — учебная платформа, где можно получать знания, проверять их и находить нужные материалы в одном месте. Курсы, тесты, игры и библиотека работают в одном аккаунте на телефоне и компьютере.`,
    cardsTitle: 'Что есть на сайте',
    cards: [
      {
        icon: 'book',
        h: 'Курсы',
        p: 'Лекции в наглядных слайдах. Урок открывается с того места, где вы остановились.',
      },
      {
        icon: 'award',
        h: 'Тесты, баллы и сертификат',
        p: 'После каждой темы есть тест. Если открыт итоговый тест курса, сдавшие получают сертификат с QR-кодом.',
      },
      {
        icon: 'game',
        h: 'Арена',
        p: 'Живой тест, командная гонка и «угадай бренд». Вход по коду, играть можно всей группой.',
      },
      {
        icon: 'library',
        h: 'Библиотека',
        p: 'Книги, пособия и полезные ссылки. Читать можно прямо на сайте.',
      },
      {
        icon: 'question',
        h: 'Вопросы и ответы',
        p: 'Вопрос задаётся прямо в уроке, ответ приходит туда же. Ошибки повторяются в «Тетради ошибок».',
      },
      {
        icon: 'phone',
        h: 'Приложение',
        p: 'Сайт можно установить на телефон как приложение и получать напоминания и объявления.',
      },
    ],
    sections: [
      {
        h: 'Для кого',
        p: [
          'Для всех желающих. Если хотите учиться, откройте курс и выберите группу или учитесь без группы. Если курс не нужен, пользуйтесь библиотекой и другими разделами.',
        ],
      },
      {
        h: 'Наши принципы',
        ul: [
          'Материал подаётся понятным языком и небольшими частями.',
          'Баллы считает сервер, правила одинаковы для всех.',
          'Личные данные других людей не показываются, данные не продаются.',
          'Сайт работает на узбекском, русском и английском языках.',
        ],
      },
    ],
    courses: 'Курсы',
    topics: (n) => `Тем: ${n}`,
  },
  en: {
    title: 'About the project',
    lead: `${APP_NAME} is a learning platform where you gain knowledge, test it and find the materials you need in one place. Courses, tests, games and the library share one account, on a phone and on a computer.`,
    cardsTitle: 'What the site offers',
    cards: [
      {
        icon: 'book',
        h: 'Courses',
        p: 'Lectures come as visual slides. A lesson opens where you stopped last time.',
      },
      {
        icon: 'award',
        h: 'Tests, points and a certificate',
        p: 'Every topic ends with a test. When a course has its final test open, those who pass get a certificate with a QR code.',
      },
      {
        icon: 'game',
        h: 'Arena',
        p: 'A live quiz, a team race and a brand-guessing game. Join with a code and play with your group.',
      },
      {
        icon: 'library',
        h: 'Library',
        p: 'Books, guides and useful links that you can read right on the site.',
      },
      {
        icon: 'question',
        h: 'Questions and answers',
        p: 'Ask a question inside a lesson and get the answer there. Wrong answers come back in your mistakes notebook.',
      },
      {
        icon: 'phone',
        h: 'Phone app',
        p: 'Install the site on your phone as an app and get reminders and announcements as notifications.',
      },
    ],
    sections: [
      {
        h: 'Who it is for',
        p: [
          'For anyone. To study, open a course and choose your group, or study without one. If you do not need a course, use the library and the other sections.',
        ],
      },
      {
        h: 'What we stand by',
        ul: [
          'Lessons are written in clear language and split into short parts.',
          'Points are counted by the server and the rules are the same for everyone.',
          'Other people’s personal data is not shown, and data is never sold.',
          'The site works in Uzbek, Russian and English.',
        ],
      },
    ],
    courses: 'Courses',
    topics: (n) => `${n} topics`,
  },
};

export const TEAM: By<{
  title: string;
  lead: string;
  members: string;
  empty: string;
  failed: string;
  retry: string;
  rolesTitle: string;
  rolesLead: string;
  roles: InfoCard[];
  join: string;
  joinText: string;
  joinCta: string;
}> = {
  uz: {
    title: 'Bizning jamoa',
    lead: `${APP_NAME} ortida turgan odamlar va ularning vazifalari.`,
    members: 'Jamoa a’zolari',
    empty: 'Jamoa a’zolari bilan tanishtiruv tez orada shu yerda chiqadi.',
    failed: 'Jamoa ro‘yxati olinmadi. Birozdan keyin qayta urinib ko‘ring.',
    retry: 'Qayta urinish',
    rolesTitle: 'Kim nima bilan shug‘ullanadi',
    rolesLead: 'Savolingiz bo‘lsa, u shu odamlarga boradi.',
    roles: [
      {
        icon: 'teacher',
        h: 'O‘qituvchi',
        p: 'Darslarni tayyorlaydi, dars ichidagi savollarga javob beradi, amaliy ishni baholaydi va guruhini yuritadi.',
      },
      {
        icon: 'shield',
        h: 'Administrator',
        p: 'Hisoblar, kurslarga ruxsat, xavfsizlik va zaxira nusxalar uchun javob beradi, murojaatlarni ko‘radi.',
      },
      {
        icon: 'library',
        h: 'Kutubxona mas’uli',
        p: 'Kitob va qo‘llanmalarni tanlaydi, tekshiradi va tartibga soladi.',
      },
      {
        icon: 'support',
        h: 'Yordam xodimi',
        p: 'Kirish, dars yoki sayt ishlashi bo‘yicha savollarga javob beradi.',
      },
      {
        icon: 'work',
        h: 'Ijrochi',
        p: 'Xizmat buyurtmalarini bajaradi va natijani kelishilgan muddatda topshiradi.',
      },
      {
        icon: 'people',
        h: 'Moderator',
        p: 'E’lon va kontentni tekshiradi, qoidabuzarlik haqidagi xabarlarni ko‘rib chiqadi.',
      },
    ],
    join: 'Jamoaga qo‘shilmoqchimisiz?',
    joinText: 'Dars yozish, tarjima, dizayn yoki dasturlashda yordam bera olsangiz, bizga yozing.',
    joinCta: 'Biz bilan aloqa',
  },
  ru: {
    title: 'Наша команда',
    lead: `Люди, которые делают ${APP_NAME}, и их задачи.`,
    members: 'Участники команды',
    empty: 'Скоро здесь появится знакомство с участниками команды.',
    failed: 'Не удалось получить список команды. Попробуйте чуть позже.',
    retry: 'Повторить',
    rolesTitle: 'Кто чем занимается',
    rolesLead: 'Ваши вопросы попадают именно к этим людям.',
    roles: [
      {
        icon: 'teacher',
        h: 'Преподаватель',
        p: 'Готовит уроки, отвечает на вопросы внутри уроков, оценивает практику и ведёт свою группу.',
      },
      {
        icon: 'shield',
        h: 'Администратор',
        p: 'Отвечает за аккаунты, доступ к курсам, безопасность и резервные копии, рассматривает обращения.',
      },
      {
        icon: 'library',
        h: 'Ответственный за библиотеку',
        p: 'Подбирает, проверяет и упорядочивает книги и пособия.',
      },
      {
        icon: 'support',
        h: 'Сотрудник поддержки',
        p: 'Помогает со входом, уроками и работой сайта.',
      },
      {
        icon: 'work',
        h: 'Исполнитель',
        p: 'Выполняет заказы на услуги и сдаёт результат в согласованный срок.',
      },
      {
        icon: 'people',
        h: 'Модератор',
        p: 'Проверяет объявления и контент, рассматривает сообщения о нарушениях.',
      },
    ],
    join: 'Хотите в команду?',
    joinText: 'Если можете помочь с уроками, переводом, дизайном или разработкой, напишите нам.',
    joinCta: 'Связаться с нами',
  },
  en: {
    title: 'Our team',
    lead: `The people behind ${APP_NAME} and what each of them does.`,
    members: 'Team members',
    empty: 'An introduction to the team will appear here soon.',
    failed: 'The team list could not be loaded. Please try again a little later.',
    retry: 'Try again',
    rolesTitle: 'Who does what',
    rolesLead: 'These are the people your questions go to.',
    roles: [
      {
        icon: 'teacher',
        h: 'Teacher',
        p: 'Prepares lessons, answers questions asked inside them, grades practical work and runs a group.',
      },
      {
        icon: 'shield',
        h: 'Administrator',
        p: 'Looks after accounts, course access, security and backups, and reviews requests.',
      },
      {
        icon: 'library',
        h: 'Library keeper',
        p: 'Selects, checks and organises books and guides.',
      },
      {
        icon: 'support',
        h: 'Support staff',
        p: 'Helps with signing in, lessons and the way the site works.',
      },
      {
        icon: 'work',
        h: 'Service specialist',
        p: 'Carries out service orders and delivers the result by the agreed date.',
      },
      {
        icon: 'people',
        h: 'Moderator',
        p: 'Checks announcements and content and reviews reports of violations.',
      },
    ],
    join: 'Want to join the team?',
    joinText: 'If you can help with lessons, translation, design or development, write to us.',
    joinCta: 'Contact us',
  },
};

export const CONTACT: By<{
  title: string;
  lead: string;
  direct: string;
  email: string;
  phone: string;
  address: string;
  hours: string;
  social: string;
  none: string;
  inside: string;
  ways: (InfoCard & { cta: string; href: string })[];
  privacy: string;
}> = {
  uz: {
    title: 'Biz bilan aloqa',
    lead: 'Savol, taklif yoki muammo bo‘lsa, yozing. Quyidan o‘zingizga qulay yo‘lni tanlang.',
    direct: 'To‘g‘ridan-to‘g‘ri aloqa',
    email: 'Email',
    phone: 'Telefon',
    address: 'Manzil',
    hours: 'Ish vaqti',
    social: 'Ijtimoiy tarmoqlar',
    none: 'Hozircha eng tez yo‘l — sayt ichidan yozish.',
    inside: 'Sayt ichidan',
    ways: [
      {
        icon: 'chat',
        h: 'Adminga xabar',
        p: 'Kurs sahifasidagi «Adminga xabar» bo‘limi. Hisobingizga kirgan bo‘lishingiz kerak, javob o‘sha yerga keladi.',
        cta: 'Kurslarni ochish',
        href: '/#courses',
      },
      {
        icon: 'question',
        h: 'Dars bo‘yicha savol',
        p: 'Tushunmagan joyingizda darsning o‘zidan savol bering. U aynan qaysi sahifadan yozilganini o‘qituvchi ko‘radi.',
        cta: 'Savollarim',
        href: '/#savollar',
      },
      {
        icon: 'alert',
        h: 'Hisobga kira olmayapman',
        p: 'Kirish oynasida yordam so‘rang. Ismingiz va sizga javob yozish mumkin bo‘lgan aloqani qoldiring.',
        cta: 'Kirish oynasi',
        href: '/#login',
      },
    ],
    privacy:
      'Xabarga parol, karta raqami yoki boshqa maxfiy ma’lumot yozmang. Biz ularni hech qachon so‘ramaymiz.',
  },
  ru: {
    title: 'Связаться с нами',
    lead: 'Есть вопрос, предложение или проблема? Напишите. Выберите удобный способ ниже.',
    direct: 'Прямая связь',
    email: 'Email',
    phone: 'Телефон',
    address: 'Адрес',
    hours: 'Часы работы',
    social: 'Социальные сети',
    none: 'Сейчас быстрее всего написать прямо на сайте.',
    inside: 'На сайте',
    ways: [
      {
        icon: 'chat',
        h: 'Сообщение администратору',
        p: 'Раздел «Написать админу» на странице курса. Нужно войти в аккаунт, ответ придёт туда же.',
        cta: 'Открыть курсы',
        href: '/#courses',
      },
      {
        icon: 'question',
        h: 'Вопрос по уроку',
        p: 'Задайте вопрос прямо в уроке. Преподаватель увидит, с какой страницы он задан.',
        cta: 'Мои вопросы',
        href: '/#savollar',
      },
      {
        icon: 'alert',
        h: 'Не могу войти',
        p: 'Попросите помощи в окне входа. Укажите имя и контакт, по которому можно ответить.',
        cta: 'Окно входа',
        href: '/#login',
      },
    ],
    privacy:
      'Не пишите в сообщении пароль, номер карты и другие секретные данные. Мы никогда их не спрашиваем.',
  },
  en: {
    title: 'Contact us',
    lead: 'Have a question, an idea or a problem? Write to us in the way that suits you.',
    direct: 'Direct contact',
    email: 'Email',
    phone: 'Phone',
    address: 'Address',
    hours: 'Working hours',
    social: 'Social networks',
    none: 'For now the quickest way is to write from inside the site.',
    inside: 'Inside the site',
    ways: [
      {
        icon: 'chat',
        h: 'Message the admin',
        p: 'The “Message the admin” section on a course page. You need to be signed in, and the answer arrives there.',
        cta: 'Open courses',
        href: '/#courses',
      },
      {
        icon: 'question',
        h: 'A question about a lesson',
        p: 'Ask right inside the lesson. The teacher sees which page the question came from.',
        cta: 'My questions',
        href: '/#savollar',
      },
      {
        icon: 'alert',
        h: 'I cannot sign in',
        p: 'Ask for help in the sign-in window. Leave your name and a contact we can reply to.',
        cta: 'Sign-in window',
        href: '/#login',
      },
    ],
    privacy:
      'Do not put a password, card number or other secret data in a message. We never ask for them.',
  },
};

export const BRAND: By<{
  title: string;
  lead: string;
  logos: string;
  logoNames: { light: string; dark: string; mark: string };
  download: string;
  colors: string;
  colorNames: Record<'green' | 'gold' | 'violet' | 'blue' | 'amber', string>;
  sections: LegalSection[];
}> = {
  uz: {
    title: 'Brend qo‘llanmasi',
    lead: `${APP_NAME} haqida yozayotgan, e’lon yoki taqdimot tayyorlayotganlar uchun: logotip, ranglar va oddiy qoidalar.`,
    logos: 'Logotip',
    logoNames: {
      light: 'Yorug‘ fon uchun',
      dark: 'To‘q fon uchun',
      mark: 'Belgi (ilova va kichik joylar)',
    },
    download: 'Yuklab olish (SVG)',
    colors: 'Ranglar',
    colorNames: {
      green: 'Yashil — logotip yozuvi',
      gold: 'Oltin — shior',
      violet: 'Binafsha — belgi',
      blue: 'Ko‘k — belgi',
      amber: 'Sariq — belgidagi chiziq',
    },
    sections: [
      {
        h: 'Nom',
        p: [`Matnda «${APP_NAME}» deb, bitta so‘z qilib yoziladi. Shior: «Biz bilan qoling».`],
      },
      {
        h: 'Mumkin',
        ul: [
          'logotipni maqola, taqdimot yoki e’londa sayt manzili bilan birga ishlatish;',
          'logotip atrofida uning balandligining kamida to‘rtdan biricha bo‘sh joy qoldirish;',
          'to‘q fonda oq yozuvli nusxasini qo‘yish.',
        ],
      },
      {
        h: 'Mumkin emas',
        ul: [
          'logotip rangini, nisbatini yoki yozuvini o‘zgartirish, soya va effekt qo‘shish;',
          'uni o‘qib bo‘lmaydigan rangdor rasm ustiga qo‘yish;',
          `o‘z mahsulotingizni ${APP_NAME} nomidan chiqqandek ko‘rsatish.`,
        ],
      },
      {
        h: 'Savol bo‘lsa',
        p: [
          'Boshqa formatdagi fayl yoki ruxsat kerak bo‘lsa, «Biz bilan aloqa» sahifasidan yozing.',
        ],
      },
    ],
  },
  ru: {
    title: 'Бренд-гайд',
    lead: `Для тех, кто пишет о ${APP_NAME}, готовит объявление или презентацию: логотип, цвета и простые правила.`,
    logos: 'Логотип',
    logoNames: {
      light: 'Для светлого фона',
      dark: 'Для тёмного фона',
      mark: 'Знак (приложение и мелкие места)',
    },
    download: 'Скачать (SVG)',
    colors: 'Цвета',
    colorNames: {
      green: 'Зелёный — надпись логотипа',
      gold: 'Золотой — девиз',
      violet: 'Фиолетовый — знак',
      blue: 'Синий — знак',
      amber: 'Жёлтый — линия на знаке',
    },
    sections: [
      {
        h: 'Название',
        p: [
          `В тексте пишется «${APP_NAME}», одним словом. Девиз на узбекском: «Biz bilan qoling».`,
        ],
      },
      {
        h: 'Можно',
        ul: [
          'использовать логотип в статье, презентации или объявлении вместе с адресом сайта;',
          'оставлять вокруг логотипа свободное поле не меньше четверти его высоты;',
          'на тёмном фоне ставить вариант с белой надписью.',
        ],
      },
      {
        h: 'Нельзя',
        ul: [
          'менять цвет, пропорции или надпись логотипа, добавлять тени и эффекты;',
          'ставить его на пёструю картинку, где он не читается;',
          `выдавать свой продукт за продукт ${APP_NAME}.`,
        ],
      },
      {
        h: 'Если есть вопросы',
        p: ['Нужен другой формат или разрешение? Напишите через страницу «Связаться с нами».'],
      },
    ],
  },
  en: {
    title: 'Brand guide',
    lead: `For anyone writing about ${APP_NAME} or preparing a post or a presentation: the logo, the colours and a few simple rules.`,
    logos: 'Logo',
    logoNames: {
      light: 'For a light background',
      dark: 'For a dark background',
      mark: 'Mark (app and small places)',
    },
    download: 'Download (SVG)',
    colors: 'Colours',
    colorNames: {
      green: 'Green — the logo lettering',
      gold: 'Gold — the tagline',
      violet: 'Violet — the mark',
      blue: 'Blue — the mark',
      amber: 'Amber — the line on the mark',
    },
    sections: [
      {
        h: 'Name',
        p: [`Write “${APP_NAME}” as one word. The tagline in Uzbek is “Biz bilan qoling”.`],
      },
      {
        h: 'Do',
        ul: [
          'use the logo in an article, presentation or post together with the site address;',
          'leave clear space around the logo of at least a quarter of its height;',
          'use the white version on a dark background.',
        ],
      },
      {
        h: 'Do not',
        ul: [
          'change the logo’s colour, proportions or lettering, or add shadows and effects;',
          'place it on a busy picture where it cannot be read;',
          `present your own product as if it came from ${APP_NAME}.`,
        ],
      },
      {
        h: 'Questions',
        p: ['If you need another format or permission, write to us from the “Contact us” page.'],
      },
    ],
  },
};
export const BRAND_COLORS = {
  green: '#1E5B2B',
  gold: '#B9800F',
  violet: '#7C3AED',
  blue: '#2563EB',
  amber: '#FBBF24',
} as const;

export const PARTNERS: By<InfoDoc & { cta: string }> = {
  uz: {
    title: 'Hamkorlik',
    lead: 'Bilim va imkoniyatni ko‘proq odamga yetkazishni istagan tashkilot va mutaxassislar bilan ishlaymiz.',
    cardsTitle: 'Kimlar bilan ishlaymiz',
    cards: [
      {
        icon: 'school',
        h: 'O‘quv yurtlari',
        p: 'Guruhlaringiz uchun kurs, testlar, reyting va o‘qituvchi sahifasi.',
      },
      {
        icon: 'pen',
        h: 'Kurs va kitob mualliflari',
        p: 'Kursingizni slaydli darsga aylantirish, kitob yoki qo‘llanmangizni kutubxonaga qo‘yish.',
      },
      {
        icon: 'store',
        h: 'Tashkilot va korxonalar',
        p: 'Xodimlar uchun malaka oshirish kursi, grant, amaliyot va tanlovlar haqida e’lon.',
      },
      {
        icon: 'code',
        h: 'Mutaxassislar',
        p: 'Dizayn, tarjima, dasturlash va boshqa yo‘nalishlarda ijrochi yoki mentor bo‘lish.',
      },
    ],
    sections: [
      {
        h: 'Qanday boshlanadi',
        ol: [
          'Bizga yozing: kimsiz, nima taklif qilasiz va qaysi natijani kutasiz.',
          'Birga ko‘rib chiqamiz: mazmun, muddat va mas’uliyat aniqlanadi.',
          'Shartlar yozma kelishiladi, keyin ish sinov tarzida boshlanadi.',
        ],
      },
      {
        h: 'Shartlarimiz',
        ul: [
          'Material sizniki yoki uni joylashga ruxsatingiz bo‘lishi kerak.',
          'Foydalanuvchilarning shaxsiy ma’lumotlari hamkorlarga berilmaydi.',
          'Reklama va e’lon o‘quv jarayoniga xalaqit bermaydi va e’lon ekani ko‘rinib turadi.',
        ],
      },
    ],
    cta: 'Hamkorlik haqida yozish',
  },
  ru: {
    title: 'Сотрудничество',
    lead: 'Мы работаем с организациями и специалистами, которые хотят донести знания и возможности до большего числа людей.',
    cardsTitle: 'С кем мы работаем',
    cards: [
      {
        icon: 'school',
        h: 'Учебные заведения',
        p: 'Курс, тесты, рейтинг и страница преподавателя для ваших групп.',
      },
      {
        icon: 'pen',
        h: 'Авторы курсов и книг',
        p: 'Превратим ваш курс в уроки со слайдами, разместим книгу или пособие в библиотеке.',
      },
      {
        icon: 'store',
        h: 'Организации и предприятия',
        p: 'Курс повышения квалификации для сотрудников, объявления о грантах, практике и конкурсах.',
      },
      {
        icon: 'code',
        h: 'Специалисты',
        p: 'Можно стать исполнителем или наставником в дизайне, переводе, разработке и других направлениях.',
      },
    ],
    sections: [
      {
        h: 'С чего начать',
        ol: [
          'Напишите нам: кто вы, что предлагаете и какого результата ждёте.',
          'Вместе определим содержание, сроки и ответственность.',
          'Условия согласуем письменно, затем начнём с пробного этапа.',
        ],
      },
      {
        h: 'Наши условия',
        ul: [
          'Материал должен быть вашим, либо у вас должно быть право его размещать.',
          'Личные данные пользователей партнёрам не передаются.',
          'Реклама и объявления не мешают учёбе и обозначены как объявления.',
        ],
      },
    ],
    cta: 'Написать о сотрудничестве',
  },
  en: {
    title: 'Partnership',
    lead: 'We work with organisations and specialists who want to bring knowledge and opportunities to more people.',
    cardsTitle: 'Who we work with',
    cards: [
      {
        icon: 'school',
        h: 'Educational institutions',
        p: 'A course, tests, a leaderboard and a teacher page for your groups.',
      },
      {
        icon: 'pen',
        h: 'Course and book authors',
        p: 'We turn your course into slide lessons or place your book or guide in the library.',
      },
      {
        icon: 'store',
        h: 'Organisations and companies',
        p: 'Training for your staff, and announcements about grants, internships and contests.',
      },
      {
        icon: 'code',
        h: 'Specialists',
        p: 'Become a service specialist or a mentor in design, translation, development and other fields.',
      },
    ],
    sections: [
      {
        h: 'How it starts',
        ol: [
          'Write to us: who you are, what you offer and what result you expect.',
          'Together we agree on the content, dates and responsibilities.',
          'The terms are agreed in writing, then we begin with a trial stage.',
        ],
      },
      {
        h: 'Our conditions',
        ul: [
          'The material must be yours, or you must have the right to publish it.',
          'Users’ personal data is not given to partners.',
          'Ads and announcements do not get in the way of learning and are clearly marked.',
        ],
      },
    ],
    cta: 'Write about a partnership',
  },
};

export function termsDoc(l: LegalLang, operator: string): LegalDoc {
  if (l === 'ru')
    return {
      title: 'Условия использования',
      lead: `Это правила пользования платформой «${APP_NAME}» (сайт и приложение). Пользуясь платформой, вы соглашаетесь с ними.`,
      updated: 'Обновлено: ' + TERMS_UPDATED,
      sections: [
        {
          h: '1. О платформе',
          p: [
            `Платформой управляет: ${operator || `администрация платформы «${APP_NAME}»`}.`,
            'Платформа предназначена для учащихся старше 16 лет. Если вы младше, пользуйтесь ею с согласия родителей или опекунов.',
          ],
        },
        {
          h: '2. Аккаунт',
          ul: [
            'указывайте настоящие имя и фамилию: они попадают в журнал группы и в сертификат;',
            'один человек пользуется одним аккаунтом, пароль нельзя передавать другим;',
            'если вы заметили чужой вход, смените пароль и сообщите нам.',
          ],
        },
        {
          h: '3. Что запрещено',
          ul: [
            'входить в чужой аккаунт или проходить тест за другого человека;',
            'накручивать баллы программами, обходить защиту и мешать работе сайта;',
            'публиковать оскорбления, угрозы, чужие личные данные и вредоносные файлы;',
            'копировать курсы и продавать или распространять их без разрешения.',
          ],
          note: [
            'При нарушении доступ к разделу или аккаунту может быть ограничен. Вы можете написать нам и оспорить решение.',
          ],
        },
        {
          h: '4. Материалы и авторские права',
          p: [
            'Уроки, тесты и оформление принадлежат их авторам. Их можно использовать для личного обучения.',
            'Файлы и работы, которые вы загрузили, остаются вашими. Мы используем их только для того, чтобы оказать вам услугу.',
            'Если вы считаете, что материал нарушает ваши права, напишите нам: после проверки он будет удалён.',
          ],
        },
        {
          h: '5. Баллы, рейтинг и сертификат',
          ul: [
            'баллы считает сервер по одинаковым для всех правилам;',
            'если из-за ошибки баллы посчитаны неверно, они исправляются;',
            'результаты Арены не являются официальной оценкой;',
            'подлинность сертификата проверяется по QR-коду.',
          ],
        },
        {
          h: '6. Платные курсы и услуги',
          p: [
            'Цена, срок и условия показываются до заказа и сохраняются вместе с ним: последующие изменения на ваш заказ не влияют.',
            'Услуги помогают учиться, готовить и оформлять материал. Ответственность за то, как вы используете результат, и за соблюдение правил вашего учебного заведения несёте вы.',
            'По вопросам оплаты, ошибочного платежа или возврата напишите нам: каждое обращение рассматривается отдельно. Права, данные вам законом, сохраняются.',
          ],
        },
        {
          h: '7. Работа сайта',
          p: [
            'Мы стараемся, чтобы сайт работал без перерывов, и делаем резервные копии. Но возможны технические работы и сбои, поэтому полная непрерывность не гарантируется.',
            'На сайте есть ссылки на другие сайты. За их содержание отвечают их владельцы.',
          ],
        },
        {
          h: '8. Прекращение использования',
          p: [
            'Удалить аккаунт можно в любое время: «Профиль → Удалить аккаунт». Порядок описан на странице «Удаление аккаунта».',
          ],
        },
        {
          h: '9. Изменения и связь',
          p: [
            'Новая редакция публикуется на этой странице с новой датой, о важных изменениях сообщаем объявлением. Вопросы можно задать через страницу «Связаться с нами».',
          ],
        },
      ],
    };
  if (l === 'en')
    return {
      title: 'Terms of use',
      lead: `These are the rules for using the “${APP_NAME}” platform (the site and the app). By using the platform you agree to them.`,
      updated: 'Updated: ' + TERMS_UPDATED,
      sections: [
        {
          h: '1. About the platform',
          p: [
            `The platform is run by ${operator || `the administration of the “${APP_NAME}” platform`}.`,
            'The platform is meant for learners over 16. If you are younger, use it with the consent of a parent or guardian.',
          ],
        },
        {
          h: '2. Your account',
          ul: [
            'give your real first and last name: they appear in the group journal and on the certificate;',
            'one person uses one account, and passwords must not be shared;',
            'if you notice that someone else has signed in, change your password and tell us.',
          ],
        },
        {
          h: '3. What is not allowed',
          ul: [
            'using someone else’s account or taking a test for another person;',
            'boosting points with software, bypassing protection or disrupting the site;',
            'posting insults, threats, other people’s personal data or harmful files;',
            'copying the courses and selling or distributing them without permission.',
          ],
          note: [
            'If the rules are broken, access to a section or an account may be limited. You can write to us and dispute the decision.',
          ],
        },
        {
          h: '4. Materials and copyright',
          p: [
            'Lessons, tests and design belong to their authors. You may use them for your own study.',
            'Files and work you upload remain yours. We use them only to provide the service to you.',
            'If you believe that a material violates your rights, write to us: it will be removed after a check.',
          ],
        },
        {
          h: '5. Points, leaderboard and certificate',
          ul: [
            'points are counted by the server using the same rules for everyone;',
            'if points were counted wrongly because of an error, they are corrected;',
            'Arena results are not an official grade;',
            'a certificate can be verified with its QR code.',
          ],
        },
        {
          h: '6. Paid courses and services',
          p: [
            'The price, deadline and conditions are shown before you order and are saved with the order: later changes do not affect it.',
            'Services help you study, prepare and format material. You are responsible for how you use the result and for following the rules of your educational institution.',
            'For questions about a payment, a mistaken payment or a refund, write to us: every request is reviewed individually. Your rights under the law remain in force.',
          ],
        },
        {
          h: '7. How the site works',
          p: [
            'We try to keep the site running without interruption and make backups. Maintenance and faults are still possible, so uninterrupted work is not guaranteed.',
            'The site links to other sites. Their owners are responsible for their content.',
          ],
        },
        {
          h: '8. Leaving the platform',
          p: [
            'You can delete your account at any time: “Profile → Delete account”. The steps are described on the “Delete account” page.',
          ],
        },
        {
          h: '9. Changes and contact',
          p: [
            'A new version is published on this page with a new date, and important changes are announced. You can ask questions through the “Contact us” page.',
          ],
        },
      ],
    };
  return {
    title: 'Foydalanish shartlari',
    lead: `Bu «${APP_NAME}» platformasidan (sayt va ilova) foydalanish qoidalari. Platformadan foydalansangiz, shu qoidalarga rozi bo‘lasiz.`,
    updated: 'Yangilangan: ' + TERMS_UPDATED,
    sections: [
      {
        h: '1. Platforma haqida',
        p: [
          `Platformani ${operator || `«${APP_NAME}» platformasi ma’muriyati`} yuritadi.`,
          'Platforma 16 yoshdan katta o‘quvchilar uchun mo‘ljallangan. Yoshingiz kichik bo‘lsa, ota-onangiz yoki vasiyingiz roziligi bilan foydalaning.',
        ],
      },
      {
        h: '2. Hisob',
        ul: [
          'haqiqiy ism va familiyangizni yozing: ular guruh jurnali va sertifikatga tushadi;',
          'bir odam bitta hisobdan foydalanadi, parolni boshqaga berib bo‘lmaydi;',
          'hisobingizga boshqa odam kirganini sezsangiz, parolni almashtiring va bizga xabar bering.',
        ],
      },
      {
        h: '3. Nimalar mumkin emas',
        ul: [
          'boshqa odamning hisobiga kirish yoki uning o‘rniga test topshirish;',
          'dastur yordamida ball yig‘ish, himoyani aylanib o‘tish, sayt ishiga xalaqit berish;',
          'haqorat, tahdid, boshqalarning shaxsiy ma’lumoti va zararli fayl joylash;',
          'kurslarni nusxalab, ruxsatsiz sotish yoki tarqatish.',
        ],
        note: [
          'Qoida buzilsa, bo‘lim yoki hisobga kirish cheklanishi mumkin. Qarorga rozi bo‘lmasangiz, bizga yozasiz va u qayta ko‘rib chiqiladi.',
        ],
      },
      {
        h: '4. Materiallar va mualliflik huquqi',
        p: [
          'Darslar, testlar va dizayn ularning mualliflariga tegishli. Ulardan o‘zingiz o‘qish uchun foydalanasiz.',
          'Siz yuklagan fayl va ishlar sizniki bo‘lib qoladi. Biz ularni faqat sizga xizmat ko‘rsatish uchun ishlatamiz.',
          'Biror material huquqingizni buzgan deb hisoblasangiz, bizga yozing: tekshirilgach olib tashlanadi.',
        ],
      },
      {
        h: '5. Ball, reyting va sertifikat',
        ul: [
          'ballni server hamma uchun bir xil qoida bilan hisoblaydi;',
          'xato tufayli ball noto‘g‘ri hisoblangan bo‘lsa, to‘g‘rilanadi;',
          'Arena natijasi rasmiy baho emas;',
          'sertifikatning haqiqiyligi QR-kod orqali tekshiriladi.',
        ],
      },
      {
        h: '6. Pullik kurs va xizmatlar',
        p: [
          'Narx, muddat va shartlar buyurtmadan oldin ko‘rsatiladi va buyurtma bilan birga saqlanadi: keyingi o‘zgarishlar sizning buyurtmangizga ta’sir qilmaydi.',
          'Xizmatlar o‘rganish, material tayyorlash va rasmiylashtirishga yordam beradi. Natijadan qanday foydalanish va o‘quv yurtingiz qoidalariga amal qilish uchun o‘zingiz javob berasiz.',
          'To‘lov, xato o‘tkazilgan pul yoki uni qaytarish bo‘yicha bizga yozing: har bir murojaat alohida ko‘rib chiqiladi. Qonun bergan huquqlaringiz saqlanadi.',
        ],
      },
      {
        h: '7. Saytning ishlashi',
        p: [
          'Sayt uzluksiz ishlashiga harakat qilamiz va zaxira nusxa olamiz. Shunday bo‘lsa ham texnik ishlar va nosozlik bo‘lishi mumkin, uzilishsiz ishlashi kafolatlanmaydi.',
          'Saytda boshqa saytlarga havolalar bor. Ularning mazmuni uchun egalari javob beradi.',
        ],
      },
      {
        h: '8. Foydalanishni to‘xtatish',
        p: [
          'Hisobni istalgan payt o‘chirish mumkin: «Profil → Hisobni o‘chirish». Tartibi «Hisobni o‘chirish» sahifasida yozilgan.',
        ],
      },
      {
        h: '9. O‘zgarishlar va aloqa',
        p: [
          'Yangi tahriri shu sahifada yangi sana bilan chiqadi, muhim o‘zgarish haqida e’lon beramiz. Savollaringizni «Biz bilan aloqa» sahifasidan yozing.',
        ],
      },
    ],
  };
}
