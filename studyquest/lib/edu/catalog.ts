/* 🎮 «O'yin maydoni» katalogi (EduMetod): bo'limlar, o'yinlar, 50 ta interaktiv vosita, talaba xizmatlari va
   foydali saytlar. Kod ichidagi yozuvlar — standart; administrator ularni «Sayt boshqaruvi → 🎮 O'yin maydoni
   katalogi»da o'zgartiradi, yashiradi, rasm qo'yadi, yangi bo'lim va havolalar qo'shadi (site/edu, lib/server/edu-catalog.ts).
   Bu fayl brauzerda ham, serverda ham ishlatiladi. */

export type Tri = readonly [string, string, string];
export const T3 = (lang: string, x: Tri) => (lang === 'en' ? x[1] : lang === 'ru' ? x[2] : x[0]);

export type EduTag = 'solo' | 'live' | 'team' | 'print' | 'invite' | 'new' | 'popular' | 'link';
export type EduCat = {
  id: string;
  icon: string;
  tone: string;
  title: Tri;
  desc: Tri;
  /** administrator qo'shgan bo'lim */
  custom?: boolean;
  order: number;
};
export type EduItem = {
  id: string;
  /** EduMetod qo'llanmasidagi raqami (1–50) */
  n?: number;
  cats: string[];
  icon: string;
  tone: string;
  title: Tri;
  desc: Tri;
  tags: EduTag[];
  /** ichki yo'l (arena/…) yoki tashqi havola (https://…) yoki sayt sahifasi (/poyga) */
  to: string;
  custom?: boolean;
  hidden?: boolean;
  order?: number;
};

export const TONES = [
  'violet',
  'blue',
  'green',
  'amber',
  'pink',
  'teal',
  'orange',
  'red',
  'slate',
  'indigo',
] as const;

export const BUILTIN_CATS: EduCat[] = [
  {
    id: 'games',
    icon: '🎮',
    tone: 'violet',
    order: 1,
    title: ['O‘yinlar', 'Games', 'Игры'],
    desc: [
      'Poyga, biznes, puzzle va jonli test — kursdoshlar bilan',
      'Race, business, puzzle and live quiz — with classmates',
      'Гонка, бизнес, пазл и живой тест — с однокурсниками',
    ],
  },
  {
    id: 'interactive',
    icon: '🧩',
    tone: 'blue',
    order: 2,
    title: ['Interaktiv o‘yinlar', 'Interactive games', 'Интерактивные игры'],
    desc: [
      'Krossvord, mosini topish, flesh-kartalar, g‘ildirak va boshqalar',
      'Crossword, matching, flashcards, the wheel and more',
      'Кроссворд, соответствия, карточки, колесо и другое',
    ],
  },
  {
    id: 'methods',
    icon: '🧠',
    tone: 'green',
    order: 3,
    title: ['Pedagogik metodlar', 'Teaching methods', 'Педагогические методы'],
    desc: [
      'SWOT, klaster, aqliy hujum, FSMU, keys-stadi — darsda ishlatish uchun',
      'SWOT, cluster, brainstorming, case study — for your lessons',
      'SWOT, кластер, мозговой штурм, кейс — для уроков',
    ],
  },
  {
    id: 'live',
    icon: '⚡',
    tone: 'amber',
    order: 4,
    title: ['Jonli auditoriya', 'Live audience', 'Живая аудитория'],
    desc: [
      'So‘rovnoma, so‘zlar buluti, savol-javob, taymer — telefon orqali',
      'Polls, word cloud, Q&A, timer — from phones',
      'Опросы, облако слов, вопросы, таймер — с телефонов',
    ],
  },
  {
    id: 'tools',
    icon: '🛠️',
    tone: 'pink',
    order: 5,
    title: ['Qo‘shimcha vositalar', 'More tools', 'Доп. инструменты'],
    desc: [
      'Millioner, bingo, sirli qutilar, imtihon biletlari, test generatori',
      'Millionaire, bingo, mystery boxes, exam tickets, test maker',
      'Миллионер, бинго, коробки, билеты, генератор тестов',
    ],
  },
  {
    id: 'student',
    icon: '🎓',
    tone: 'teal',
    order: 6,
    title: ['O‘qish uchun xizmatlar', 'Study services', 'Сервисы для учёбы'],
    desc: [
      'Titul varaq, adabiyotlar ro‘yxati, biznes kalkulyatorlar, lotin↔kirill',
      'Title page, references, business calculators, Latin↔Cyrillic',
      'Титульный лист, литература, бизнес-калькуляторы, латиница↔кириллица',
    ],
  },
  {
    id: 'sites',
    icon: '🌐',
    tone: 'indigo',
    order: 7,
    title: ['Foydali saytlar', 'Useful sites', 'Полезные сайты'],
    desc: [
      'O‘qish, ilmiy ish va tadbirkorlik uchun ishonchli saytlar',
      'Trusted sites for study, research and business',
      'Надёжные сайты для учёбы, науки и бизнеса',
    ],
  },
  {
    id: 'courses',
    icon: '🎓',
    tone: 'orange',
    order: 8,
    title: ['Onlayn kurslar', 'Online courses', 'Онлайн-курсы'],
    desc: [
      'Administrator tavsiya qiladigan bepul kurslar',
      'Free courses recommended by the administrator',
      'Бесплатные курсы от администратора',
    ],
  },
  {
    id: 'apps',
    icon: '🧰',
    tone: 'slate',
    order: 9,
    title: ['Dasturlar va ilovalar', 'Apps and software', 'Программы и приложения'],
    desc: [
      'O‘qish va ish uchun foydali dasturlar',
      'Useful apps for study and work',
      'Полезные программы для учёбы и работы',
    ],
  },
  {
    id: 'more-games',
    icon: '🕹️',
    tone: 'red',
    order: 10,
    title: ['Boshqa o‘yinlar', 'More games', 'Другие игры'],
    desc: [
      'Administrator qo‘shadigan qiziqarli ta’limiy o‘yinlar',
      'Educational games added by the administrator',
      'Обучающие игры от администратора',
    ],
  },
  {
    id: 'teacher',
    icon: '📌',
    tone: 'blue',
    order: 11,
    title: ['O‘qituvchi tavsiyalari', 'Teacher’s picks', 'Советы преподавателя'],
    desc: [
      'O‘qituvchi tanlagan materiallar va havolalar',
      'Materials and links picked by the teacher',
      'Материалы и ссылки от преподавателя',
    ],
  },
];

const tri = (uz: string, en: string, ru: string): Tri => [uz, en, ru];
const tool = (
  id: string,
  n: number | undefined,
  cats: string[],
  icon: string,
  tone: string,
  title: Tri,
  desc: Tri,
  tags: EduTag[],
  to = 'arena/t/' + id,
): EduItem => ({ id, n, cats, icon, tone, title, desc, tags, to });

/** O'yinlar (o'yin maydonida qolganlari) va EduMetod qo'llanmasidagi 50 ta vosita. */
export const BUILTIN_ITEMS: EduItem[] = [
  // ---- 🎮 O'yinlar ----
  tool(
    'poyga',
    undefined,
    ['games'],
    '🏁',
    'orange',
    tri('Jamoaviy poyga', 'Team race', 'Командная гонка'),
    tri(
      'Ikki jamoa, ikki mashina: tez va to‘g‘ri javob bergan jamoa marraga birinchi yetadi',
      'Two teams, two cars: the team that answers fast and right wins',
      'Две команды, две машины: кто быстрее и точнее отвечает — побеждает',
    ),
    ['team', 'live', 'popular'],
    '/poyga',
  ),
  tool(
    'biznes',
    undefined,
    ['games'],
    '💼',
    'green',
    tri('Biznes', 'Business', 'Бизнес'),
    tri(
      '12 oylik tadbirkorlik bellashuvi: bot yoki kursdosh bilan, kim ko‘proq pul ishlaydi?',
      'A 12-month business duel with a bot or a classmate: who earns more?',
      '12-месячная бизнес-дуэль с ботом или однокурсником',
    ),
    ['invite', 'solo', 'popular'],
    'arena/biznes',
  ),
  tool(
    'brand',
    undefined,
    ['games'],
    '🏷️',
    'pink',
    tri('Brendni top', 'Guess the brand', 'Угадай бренд'),
    tri(
      '50 dan ortiq mashhur brend belgisi: nomini toping, faktini bilib oling',
      'Over 50 famous logos: name them and learn a fact',
      'Более 50 логотипов: угадайте и узнайте факт',
    ),
    ['solo'],
    'arena/brand',
  ),
  tool(
    'puzzle',
    undefined,
    ['games'],
    '🧩',
    'violet',
    tri('Puzzle', 'Jigsaw puzzle', 'Пазл'),
    tri(
      'Yolg‘iz (16–200 bo‘lak), kursdosh bilan duel yoki jamoa bo‘lib bitta rasmni yig‘ing',
      'Alone (16–200 pieces), a duel with a classmate or one picture as a team',
      'Один (16–200 деталей), дуэль с однокурсником или командой',
    ),
    ['solo', 'invite', 'team'],
    'arena/puzzle',
  ),
  tool(
    'jonli-test',
    2,
    ['games', 'interactive', 'live'],
    '⚡',
    'amber',
    tri('Jonli test', 'Live quiz', 'Живой тест'),
    tri(
      'O‘z savollaringizdan test tuzing, PIN yoki havola bilan kursdoshlarni taklif qiling',
      'Build a quiz from your questions and invite classmates by PIN or link',
      'Соберите тест из своих вопросов и пригласите по PIN или ссылке',
    ),
    ['live', 'invite', 'team', 'popular'],
    'arena/jonli',
  ),
  tool(
    'yozuv',
    undefined,
    ['games'],
    '⌨️',
    'orange',
    tri('Yozuv marafoni', 'Typing marathon', 'Марафон набора'),
    tri(
      'Tez yozing — yuguruvchingiz marraga chopadi; mashq yoki jonli poyga',
      'Type fast — your runner races to the finish',
      'Печатайте быстро — бегун мчится к финишу',
    ),
    ['solo', 'live'],
    'arena/play/yozuv',
  ),
  tool(
    'krossvord',
    1,
    ['games', 'interactive'],
    '✏️',
    'slate',
    tri('Krossvord yasash', 'Crossword maker', 'Конструктор кроссвордов'),
    tri(
      'Savol-javoblardan krossvord o‘zi tuziladi; javobli va javobsiz PDF',
      'Clues become a crossword; PDF with and without answers',
      'Кроссворд из вопросов; PDF с ответами и без',
    ),
    ['solo', 'print', 'popular'],
    'arena/play/kross',
  ),
  // ---- 🧩 Interaktiv o'yinlar va bilim tekshiruvi (3–12) ----
  tool(
    'matching',
    3,
    ['interactive'],
    '🔗',
    'blue',
    tri('Mosini topish', 'Matching', 'Найди пару'),
    tri(
      'Atamani ta’rifi bilan bog‘lang: bosish yoki sudrab olib borish, 3 daraja',
      'Link each term to its meaning: tap or drag, 3 levels',
      'Соедините термин с определением: нажатием или перетаскиванием',
    ),
    ['solo', 'print'],
  ),
  tool(
    'wordsearch',
    4,
    ['interactive'],
    '🔎',
    'teal',
    tri('So‘zlarni qidirish', 'Word search', 'Поиск слов'),
    tri(
      '8×8 dan 20×20 gacha jadval, barcha yo‘nalishlar, ta’rif bo‘yicha rejim, PDF',
      'Grids from 8×8 to 20×20, all directions, clue mode, PDF',
      'Сетка от 8×8 до 20×20, все направления, режим определений, PDF',
    ),
    ['solo', 'print'],
  ),
  tool(
    'flashcards',
    5,
    ['interactive'],
    '🃏',
    'violet',
    tri('Flesh-kartalar', 'Flashcards', 'Флеш-карточки'),
    tri(
      'Ikki tomonli kartalar, ovozli o‘qish, «bilaman / o‘rganyapman», takrorlash tizimi',
      'Two-sided cards, read aloud, know / learning, spaced repetition',
      'Двусторонние карточки, озвучка, «знаю / учу», интервальное повторение',
    ),
    ['solo', 'print', 'popular'],
  ),
  tool(
    'wheel',
    6,
    ['interactive', 'live'],
    '🎡',
    'pink',
    tri('Tasodifiy g‘ildirak', 'Spin the wheel', 'Колесо фортуны'),
    tri(
      'Ismlar, savollar yoki mavzular: aylantiring, chiqqanini olib tashlang, tarix',
      'Names, questions or topics: spin, remove the winner, history',
      'Имена, вопросы или темы: крутите, убирайте выпавшее, история',
    ),
    ['solo', 'popular'],
  ),
  tool(
    'truefalse',
    7,
    ['interactive'],
    '✅',
    'green',
    tri('To‘g‘ri yoki noto‘g‘ri', 'True or false', 'Верно или нет'),
    tri(
      'Tasdiqlar, izohlar, taymer va ketma-ketlik bonusi',
      'Statements with explanations, a timer and a streak bonus',
      'Утверждения с пояснениями, таймер и бонус за серию',
    ),
    ['solo'],
  ),
  tool(
    'anagram',
    8,
    ['interactive'],
    '🔤',
    'orange',
    tri('Anagramma', 'Anagram', 'Анаграмма'),
    tri(
      'Aralashgan harflardan so‘z yasang: ta’rif, birinchi harf yordami, darajalar',
      'Unscramble the word: a clue, first-letter help, levels',
      'Составьте слово из букв: подсказка, первая буква, уровни',
    ),
    ['solo'],
  ),
  tool(
    'jeopardy',
    9,
    ['interactive', 'live'],
    '🏆',
    'indigo',
    tri('Zakovat (Jeopardy)', 'Jeopardy', 'Своя игра'),
    tri(
      '5–6 bo‘lim × 100–500 ball, 2–8 jamoa, final savoli va stavka — proyektor uchun',
      '5–6 categories × 100–500, 2–8 teams, a final wager — for the projector',
      '5–6 тем × 100–500, 2–8 команд, финал со ставкой — для проектора',
    ),
    ['team', 'popular'],
  ),
  tool(
    'ordering',
    10,
    ['interactive'],
    '🔢',
    'amber',
    tri('Ketma-ketlik', 'Put in order', 'Последовательность'),
    tri(
      'Bosqichlarni to‘g‘ri tartibga keltiring: qisman ball va xatolarni ko‘rsatish',
      'Put the steps in order: partial scoring and mistakes shown',
      'Расставьте шаги по порядку: частичные баллы и ошибки',
    ),
    ['solo'],
  ),
  tool(
    'memory',
    11,
    ['interactive'],
    '🧠',
    'red',
    tri('Xotira o‘yini', 'Memory game', 'Игра на память'),
    tri(
      'Juftlarni toping: 4×4, 4×6, 6×6, urinish va vaqt hisobi, rekordlar',
      'Find the pairs: 4×4, 4×6, 6×6, moves, time and records',
      'Найдите пары: 4×4, 4×6, 6×6, ходы, время и рекорды',
    ),
    ['solo', 'team'],
  ),
  tool(
    'blanks',
    12,
    ['interactive'],
    '📝',
    'blue',
    tri('Bo‘sh joyni to‘ldirish', 'Fill in the blanks', 'Заполни пропуски'),
    tri(
      'Matndan muhim so‘zlar olib tashlanadi: yozish, tanlash yoki sudrab qo‘yish',
      'Key words are removed: type, choose or drag them back',
      'Ключевые слова убраны: впишите, выберите или перетащите',
    ),
    ['solo', 'print'],
  ),
  // ---- 🧠 Pedagogik metodlar (13–30) ----
  tool(
    'swot',
    13,
    ['methods'],
    '🧭',
    'green',
    tri('SWOT tahlil', 'SWOT analysis', 'SWOT-анализ'),
    tri(
      'Kuchli, zaif tomonlar, imkoniyat va xavflar: stikerlar, ovoz berish, eksport',
      'Strengths, weaknesses, opportunities, threats: sticky notes, votes, export',
      'Сильные и слабые стороны, возможности, угрозы: стикеры, голосование',
    ),
    ['solo', 'live', 'print', 'popular'],
  ),
  tool(
    'cluster',
    14,
    ['methods'],
    '🕸️',
    'teal',
    tri('Klaster metodi', 'Cluster method', 'Метод кластера'),
    tri(
      'Markazda mavzu, atrofida tushunchalar: tarmoq qo‘shing, rang bering, rasm sifatida saqlang',
      'A topic in the centre with linked ideas: add branches, colour, save as image',
      'Тема в центре и связанные понятия: ветви, цвета, сохранение картинкой',
    ),
    ['solo', 'print'],
  ),
  tool(
    'mindmap',
    15,
    ['methods'],
    '🗺️',
    'violet',
    tri('Aqliy xarita', 'Mind map', 'Карта мыслей'),
    tri(
      'Cheksiz tarmoqlar, ochish-yopish, radial yoki daraxt ko‘rinishi, SVG/PNG',
      'Unlimited branches, fold and unfold, radial or tree view, SVG/PNG',
      'Неограниченные ветви, сворачивание, радиальный или древовидный вид',
    ),
    ['solo', 'print'],
  ),
  tool(
    'venn',
    16,
    ['methods'],
    '⭕',
    'blue',
    tri('Venn diagrammasi', 'Venn diagram', 'Диаграмма Венна'),
    tri(
      '2 yoki 3 tushunchani taqqoslang: xususiyatlarni to‘g‘ri hududga joylang',
      'Compare 2 or 3 ideas: place features in the right region',
      'Сравните 2–3 понятия: разместите признаки в нужной области',
    ),
    ['solo', 'print'],
  ),
  tool(
    'fishbone',
    17,
    ['methods'],
    '🐟',
    'orange',
    tri('Baliq skeleti', 'Fishbone', 'Рыбья кость'),
    tri(
      'Muammo va sabablar: 6M shabloni, sabab va dalillar, ustuvorlik',
      'A problem and its causes: the 6M template, causes, evidence, priority',
      'Проблема и причины: шаблон 6M, причины, доказательства',
    ),
    ['solo', 'print'],
  ),
  tool(
    'bbb',
    18,
    ['methods'],
    '📚',
    'amber',
    tri('BBB metodi', 'KWL chart', 'Метод ЗХУ'),
    tri(
      'Bilaman — Bilishni xohlayman — Bilib oldim: dars boshida va oxirida',
      'Know — Want to know — Learned: at the start and end of a lesson',
      'Знаю — Хочу узнать — Узнал: в начале и в конце урока',
    ),
    ['solo', 'live', 'print'],
  ),
  tool(
    'brainstorm',
    19,
    ['methods', 'live'],
    '💡',
    'amber',
    tri('Aqliy hujum', 'Brainstorming', 'Мозговой штурм'),
    tri(
      'Qatnashchilar telefondan g‘oya yuboradi, umumiy doskada guruhlanadi va ovoz beriladi',
      'Participants send ideas from phones to a shared board, then group and vote',
      'Участники присылают идеи с телефонов на общую доску, затем голосуют',
    ),
    ['live', 'invite', 'popular'],
  ),
  tool(
    'fsmu',
    20,
    ['methods'],
    '🗣️',
    'indigo',
    tri('FSMU metodi', 'FSMU method', 'Метод FSMU'),
    tri(
      'Fikr — Sabab — Misol — Umumlashtirish: to‘rt maydon va baholash mezonlari',
      'Opinion — Reason — Example — Summary: four fields and criteria',
      'Мнение — Причина — Пример — Обобщение: четыре поля и критерии',
    ),
    ['solo', 'live', 'print'],
  ),
  tool(
    'case',
    21,
    ['methods'],
    '💼',
    'slate',
    tri('Keys-stadi', 'Case study', 'Кейс-стади'),
    tri(
      'Amaliy vaziyat: muammo, ishtirokchilar, raqamlar, savollar, qaror va namunaviy yechim',
      'A real situation: problem, people, numbers, questions, decision and model answer',
      'Практическая ситуация: проблема, участники, цифры, вопросы, решение',
    ),
    ['solo', 'team', 'print'],
  ),
  tool(
    'debate',
    22,
    ['methods'],
    '⚖️',
    'red',
    tri('Debat', 'Debate', 'Дебаты'),
    tri(
      'Tarafdor va qarshi jamoalar, nutq navbati va taymer, o‘qituvchi bahosi va zal ovozi',
      'Pro and con teams, speaking turns and a timer, teacher score and audience vote',
      'Команды «за» и «против», очередь и таймер, оценка и голос зала',
    ),
    ['team', 'live'],
  ),
  tool(
    'hats',
    23,
    ['methods'],
    '🎩',
    'blue',
    tri('Olti fikrlash qalpog‘i', 'Six thinking hats', 'Шесть шляп'),
    tri(
      'Oq, qizil, qora, sariq, yashil, ko‘k: har qalpoq uchun savollar va rollar',
      'White, red, black, yellow, green, blue: questions and roles for each hat',
      'Белая, красная, чёрная, жёлтая, зелёная, синяя: вопросы и роли',
    ),
    ['solo', 'team', 'print'],
  ),
  tool(
    'cinquain',
    24,
    ['methods'],
    '✍️',
    'pink',
    tri('Sinkveyn', 'Cinquain', 'Синквейн'),
    tri(
      'Besh qatorli she’r: ot, 2 sifat, 3 fe’l, 4 so‘zli fikr, 1 xulosa so‘z — so‘zlar soni tekshiriladi',
      'A five-line poem: noun, 2 adjectives, 3 verbs, a 4-word line, 1 word',
      'Пятистишие: существительное, 2 прилагательных, 3 глагола, фраза, итог',
    ),
    ['solo', 'print'],
  ),
  tool(
    'tchart',
    25,
    ['methods'],
    '📊',
    'teal',
    tri('T-jadval', 'T-chart', 'Т-таблица'),
    tri(
      'Ikki ustunli taqqoslash: afzallik va kamchilik, sabab va oqibat',
      'Two-column comparison: pros and cons, causes and effects',
      'Сравнение в два столбца: плюсы и минусы, причины и следствия',
    ),
    ['solo', 'live', 'print'],
  ),
  tool(
    'insert',
    26,
    ['methods'],
    '🖍️',
    'green',
    tri('INSERT metodi', 'INSERT method', 'Метод INSERT'),
    tri(
      'Matnni o‘qib belgilang: V bilardim, + yangi, − zid, ? tushunmadim — jadval o‘zi tuziladi',
      'Mark the text: V knew, + new, − contradicts, ? unclear — a table is built',
      'Отметьте текст: V знал, + новое, − противоречит, ? непонятно',
    ),
    ['solo', 'print'],
  ),
  tool(
    'boomerang',
    27,
    ['methods'],
    '🪃',
    'orange',
    tri('Bumerang metodi', 'Boomerang (jigsaw)', 'Метод бумеранга'),
    tri(
      'Mavzu qismlarga bo‘linadi, guruhlar o‘rganadi, ekspert guruhlarda bir-biriga tushuntiradi',
      'The topic is split, groups study parts and teach each other in expert groups',
      'Тема делится на части, группы изучают и объясняют друг другу',
    ),
    ['team'],
  ),
  tool(
    'scamper',
    28,
    ['methods'],
    '🚀',
    'violet',
    tri('SCAMPER', 'SCAMPER', 'SCAMPER'),
    tri(
      'Mahsulot g‘oyasini 7 savol bilan yangilang va g‘oyalarni baholang',
      'Improve a product idea with 7 prompts and rate the ideas',
      'Улучшите идею продукта 7 вопросами и оцените идеи',
    ),
    ['solo', 'print'],
  ),
  tool(
    'whys',
    29,
    ['methods'],
    '❓',
    'amber',
    tri('Besh marta «Nega?»', '5 Whys', '5 «Почему?»'),
    tri(
      'Muammoning ildiz sababigacha zanjir: dalil, yechim, mas’ul va muddat',
      'A chain down to the root cause: evidence, fix, owner and deadline',
      'Цепочка до корневой причины: доказательство, решение, срок',
    ),
    ['solo', 'print'],
  ),
  tool(
    'roleplay',
    30,
    ['methods'],
    '🎭',
    'pink',
    tri('Rolli o‘yin', 'Role play', 'Ролевая игра'),
    tri(
      'Vaziyat, rollar, maxfiy topshiriqlar va baholash mezonlari — tasodifiy taqsimlash',
      'A situation, roles, secret tasks and criteria — randomly assigned',
      'Ситуация, роли, секретные задания и критерии — случайно',
    ),
    ['team', 'print'],
  ),
  // ---- ⚡ Jonli auditoriya (31–40) ----
  tool(
    'poll',
    31,
    ['live'],
    '📊',
    'blue',
    tri('Jonli so‘rovnoma', 'Live poll', 'Живой опрос'),
    tri(
      'Bitta yoki bir nechta javob, ha/yo‘q, 1–10 baho, yulduzcha, saralash, ochiq javob',
      'Single or multiple choice, yes/no, 1–10, stars, ranking, open answers',
      'Один или несколько ответов, да/нет, 1–10, звёзды, ранжирование',
    ),
    ['live', 'invite', 'popular'],
  ),
  tool(
    'cloud',
    32,
    ['live'],
    '☁️',
    'teal',
    tri('So‘zlar buluti', 'Word cloud', 'Облако слов'),
    tri(
      'Qatnashchilar so‘z yuboradi — ko‘p takrorlangani kattaroq ko‘rinadi, PNG sifatida saqlang',
      'Participants send words — frequent ones grow bigger, save as PNG',
      'Участники присылают слова — частые крупнее, сохранение в PNG',
    ),
    ['live', 'invite', 'popular'],
  ),
  tool(
    'qa',
    33,
    ['live'],
    '🙋',
    'green',
    tri('Jonli savol-javob', 'Live Q&A', 'Живые вопросы'),
    tri(
      'Ism bilan yoki anonim savollar, ovoz berish, «Javob berildi» holatlari',
      'Named or anonymous questions, votes, answered states',
      'Вопросы с именем или анонимно, голоса, статусы ответов',
    ),
    ['live', 'invite'],
  ),
  tool(
    'battle',
    34,
    ['live'],
    '⚔️',
    'red',
    tri('Jamoaviy bellashuv', 'Team battle', 'Командная битва'),
    tri(
      '2–10 jamoa, ballar server vaqti bilan, final raund — jonli reyting',
      '2–10 teams, scores by server time, a final round, live ranking',
      '2–10 команд, очки по времени сервера, финальный раунд',
    ),
    ['live', 'team', 'invite'],
  ),
  tool(
    'groups',
    35,
    ['live'],
    '👥',
    'violet',
    tri('Tasodifiy guruhlar', 'Random groups', 'Случайные группы'),
    tri(
      'Ro‘yxatni guruhlarga bo‘ling: soni bo‘yicha, sardor, nomlar va ranglar, Excel',
      'Split a list into groups: by count, leaders, names and colours, Excel',
      'Деление списка на группы: лидеры, названия и цвета, Excel',
    ),
    ['solo', 'print'],
  ),
  tool(
    'whiteboard',
    36,
    ['live'],
    '🖊️',
    'slate',
    tri('Hamkorlik doskasi', 'Whiteboard', 'Совместная доска'),
    tri(
      'Rangli stikerlar, chizish, matn, shakllar — bir doskada birga ishlang',
      'Sticky notes, drawing, text and shapes — work together on one board',
      'Стикеры, рисование, текст и фигуры — вместе на одной доске',
    ),
    ['live', 'invite'],
  ),
  tool(
    'exit',
    37,
    ['live'],
    '🚪',
    'orange',
    tri('Dars yakuni (Exit ticket)', 'Exit ticket', 'Выходной билет'),
    tri(
      'Dars oxirida 1–5 daqiqalik tezkor so‘rov: nimani o‘rgandingiz, nima tushunarsiz',
      'A 1–5 minute check at the end: what you learned, what is unclear',
      'Быстрый опрос в конце урока: что узнали, что непонятно',
    ),
    ['live', 'invite'],
  ),
  tool(
    'leaderboard',
    38,
    ['live'],
    '🥇',
    'amber',
    tri('Jonli reyting', 'Live leaderboard', 'Живой рейтинг'),
    tri(
      'O‘yinlardagi natijalaringiz: kunlik, haftalik, oylik va o‘yinlar bo‘yicha',
      'Your results from the games: daily, weekly, monthly and per game',
      'Ваши результаты в играх: за день, неделю, месяц и по играм',
    ),
    ['solo'],
  ),
  tool(
    'timer',
    39,
    ['live'],
    '⏱️',
    'indigo',
    tri('Auditoriya taymeri', 'Classroom timer', 'Таймер для класса'),
    tri(
      'Ortga sanash, sekundomer, Pomodoro 25/5, interval; to‘liq ekran va telefonlarda birga',
      'Countdown, stopwatch, Pomodoro 25/5, intervals; fullscreen and synced to phones',
      'Обратный отсчёт, секундомер, Помодоро, интервалы; на телефонах синхронно',
    ),
    ['solo', 'live', 'popular'],
  ),
  tool(
    'peer',
    40,
    ['live'],
    '🤝',
    'pink',
    tri('O‘zaro baholash', 'Peer assessment', 'Взаимооценка'),
    tri(
      'Ishlar tasodifiy taqsimlanadi, mezonlar bo‘yicha baholanadi, o‘z ishini baholab bo‘lmaydi',
      'Work is shared out randomly and scored by criteria — nobody grades their own',
      'Работы распределяются случайно и оцениваются по критериям',
    ),
    ['live', 'invite'],
  ),
  // ---- 🛠 Qo'shimcha vositalar (41–50) ----
  tool(
    'sorting',
    41,
    ['tools'],
    '🗂️',
    'green',
    tri('So‘zlarni guruhlash', 'Group sorting', 'Сортировка по группам'),
    tri(
      'Elementlarni to‘g‘ri bo‘limga sudrab joylang: avtomatik baholash va taymer',
      'Drag items into the right group: automatic scoring and a timer',
      'Перетащите элементы в нужные группы: автопроверка и таймер',
    ),
    ['solo'],
  ),
  tool(
    'label',
    42,
    ['tools'],
    '📍',
    'blue',
    tri('Rasm ustida belgilash', 'Label the diagram', 'Подпиши схему'),
    tri(
      'Rasm yuklang, nuqtalarni belgilang — qatnashchilar nomlarini joyiga qo‘yadi',
      'Upload a picture, mark points — participants place the labels',
      'Загрузите картинку, отметьте точки — участники подписывают',
    ),
    ['solo'],
  ),
  tool(
    'millionaire',
    43,
    ['tools'],
    '💰',
    'amber',
    tri('Millioner o‘yini', 'Millionaire quiz', 'Миллионер'),
    tri(
      '15 savol, xavfsiz bosqichlar, 50/50, savolni almashtirish va zal yordami',
      '15 questions, safe levels, 50/50, swap the question, ask the audience',
      '15 вопросов, несгораемые суммы, 50/50, замена, помощь зала',
    ),
    ['solo', 'popular'],
  ),
  tool(
    'bingo',
    44,
    ['tools'],
    '🎱',
    'pink',
    tri('Ta’limiy bingo', 'Educational bingo', 'Учебное бинго'),
    tri(
      '3×3, 4×4 yoki 5×5 kartochkalar, ta’rif e’lon qilinadi — qator to‘lsa bingo!',
      '3×3, 4×4 or 5×5 cards, a clue is called — complete a line for bingo!',
      'Карточки 3×3–5×5, объявляется определение — соберите линию!',
    ),
    ['team', 'print'],
  ),
  tool(
    'boxes',
    45,
    ['tools'],
    '🎁',
    'violet',
    tri('Sirli qutilar', 'Open the box', 'Тайные коробки'),
    tri(
      '6–30 ta raqamli quti: ichida savol, topshiriq yoki bonus — jamoalar navbat bilan',
      '6–30 numbered boxes with a question, task or bonus — teams take turns',
      '6–30 коробок с вопросом, заданием или бонусом — команды по очереди',
    ),
    ['team'],
  ),
  tool(
    'escape',
    46,
    ['tools'],
    '🔐',
    'slate',
    tri('Ta’limiy sarguzasht', 'Escape room', 'Квест-комната'),
    tri(
      'Ketma-ket xonalar: jumboq yechilsa keyingi eshik ochiladi, umumiy taymer',
      'Room after room: solve the puzzle to open the next door, one timer',
      'Комната за комнатой: решите загадку — откроется дверь',
    ),
    ['solo', 'team'],
  ),
  tool(
    'picker',
    47,
    ['tools'],
    '🎯',
    'teal',
    tri('Tasodifiy qatnashchi', 'Random name picker', 'Случайный участник'),
    tri(
      'Ro‘yxatdan adolatli tanlash: lototron animatsiyasi, tanlanganlar tarixi',
      'A fair pick from a list: lottery animation and history',
      'Честный выбор из списка: анимация лотереи и история',
    ),
    ['solo'],
  ),
  tool(
    'video',
    48,
    ['tools'],
    '🎬',
    'red',
    tri('Interaktiv video dars', 'Interactive video', 'Интерактивное видео'),
    tri(
      'YouTube videoning kerakli joyiga savol qo‘ying — video to‘xtab, javobni kutadi',
      'Add questions at moments in a YouTube video — it pauses for the answer',
      'Вопросы в нужных местах YouTube-видео — видео ждёт ответа',
    ),
    ['solo'],
  ),
  tool(
    'tickets',
    49,
    ['tools'],
    '🎫',
    'indigo',
    tri('Imtihon biletlari', 'Exam tickets', 'Экзаменационные билеты'),
    tri(
      'Savollar bankidan teng murakkablikdagi biletlar, universitet sarlavhasi, javoblar kaliti',
      'Balanced tickets from a question bank, a university header, an answer key',
      'Сбалансированные билеты, шапка вуза, ключ ответов',
    ),
    ['print', 'popular'],
  ),
  tool(
    'testgen',
    50,
    ['tools'],
    '🧪',
    'green',
    tri('Universal test generatori', 'Test maker', 'Генератор тестов'),
    tri(
      'Matndan yoki kurs bankidan test: 10 xil savol turi, Bloom darajasi, Word/PDF/Excel/GIFT',
      'Tests from text or the course bank: 10 question types, Bloom levels, Word/PDF/Excel/GIFT',
      'Тесты из текста или банка курса: 10 типов, Блум, Word/PDF/Excel/GIFT',
    ),
    ['print', 'popular'],
  ),
  // ---- 🎓 Talaba xizmatlari ----
  tool(
    'titlepage',
    undefined,
    ['student'],
    '📄',
    'blue',
    tri('Titul varaq', 'Title page', 'Титульный лист'),
    tri(
      'Referat, mustaqil ish va kurs ishi uchun universitet titul varag‘i — chop etishga tayyor',
      'A university title page for essays and coursework — ready to print',
      'Титульный лист для реферата и курсовой — готов к печати',
    ),
    ['print', 'popular', 'new'],
  ),
  tool(
    'cite',
    undefined,
    ['student'],
    '📚',
    'green',
    tri('Adabiyotlar ro‘yxati', 'Reference list', 'Список литературы'),
    tri(
      'Kitob, maqola va sayt manbasini GOST yoki APA uslubida to‘g‘ri yozish',
      'Format books, articles and websites in GOST or APA style',
      'Оформление книг, статей и сайтов по ГОСТ или APA',
    ),
    ['print', 'new'],
  ),
  tool(
    'calc',
    undefined,
    ['student'],
    '🧮',
    'amber',
    tri('Biznes kalkulyatorlar', 'Business calculators', 'Бизнес-калькуляторы'),
    tri(
      'Zararsizlik nuqtasi, foyda va ustama, kredit to‘lovi, ROI va NPV',
      'Break-even, profit and markup, loan payments, ROI and NPV',
      'Точка безубыточности, прибыль и наценка, кредит, ROI и NPV',
    ),
    ['solo', 'new', 'popular'],
  ),
  tool(
    'translit',
    undefined,
    ['student'],
    '🔁',
    'teal',
    tri('Lotin ↔ Kirill', 'Latin ↔ Cyrillic', 'Латиница ↔ кириллица'),
    tri(
      'O‘zbek matnini lotin va kirill yozuvlari orasida bir bosishda o‘girish',
      'Convert Uzbek text between Latin and Cyrillic in one click',
      'Перевод узбекского текста между латиницей и кириллицей',
    ),
    ['solo', 'new'],
  ),
  tool(
    'counter',
    undefined,
    ['student'],
    '🔣',
    'violet',
    tri('So‘z va belgi sanagich', 'Word counter', 'Счётчик слов'),
    tri(
      'Insho va maqolada so‘z, belgi, gap soni va o‘qish vaqti',
      'Words, characters, sentences and reading time of your essay',
      'Слова, символы, предложения и время чтения',
    ),
    ['solo', 'new'],
  ),
  tool(
    'qr',
    undefined,
    ['student'],
    '🔳',
    'slate',
    tri('QR-kod yasash', 'QR code maker', 'QR-код'),
    tri(
      'Havola yoki matndan QR-kod — taqdimot va e’lon uchun PNG',
      'A QR code from a link or text — PNG for slides and posters',
      'QR-код из ссылки или текста — PNG для слайдов',
    ),
    ['solo', 'print', 'new'],
  ),
  tool(
    'planner',
    undefined,
    ['student'],
    '🗓️',
    'pink',
    tri('Topshiriqlar rejasi', 'Assignment planner', 'План заданий'),
    tri(
      'Mustaqil ish va imtihon muddatlari: necha kun qoldi, nima birinchi',
      'Deadlines for assignments and exams: days left and what comes first',
      'Сроки заданий и экзаменов: сколько дней осталось',
    ),
    ['solo', 'new'],
  ),
];

/** 🌐 Foydali saytlar (administrator o'zgartiradi, yashiradi, rasmini almashtiradi va yangisini qo'shadi). */
const site = (
  id: string,
  icon: string,
  tone: string,
  title: Tri,
  desc: Tri,
  url: string,
  cats = ['sites'],
): EduItem => ({ id, cats, icon, tone, title, desc, tags: ['link'], to: url });
export const BUILTIN_SITES: EduItem[] = [
  site(
    's-lex',
    '⚖️',
    'blue',
    tri('Lex.uz', 'Lex.uz', 'Lex.uz'),
    tri(
      'O‘zbekiston qonunchilik bazasi: tadbirkorlik, soliq va mehnat qonunlari',
      'Uzbekistan’s legislation database: business, tax and labour laws',
      'База законодательства Узбекистана: бизнес, налоги, труд',
    ),
    'https://lex.uz',
  ),
  site(
    's-mygov',
    '🏛️',
    'teal',
    tri('my.gov.uz', 'my.gov.uz', 'my.gov.uz'),
    tri(
      'Yagona interaktiv davlat xizmatlari portali: ariza va ma’lumotnomalar',
      'The single portal of public services: applications and certificates',
      'Единый портал госуслуг: заявления и справки',
    ),
    'https://my.gov.uz',
  ),
  site(
    's-soliq',
    '🧾',
    'green',
    tri('Soliq qo‘mitasi', 'Tax Committee', 'Налоговый комитет'),
    tri(
      'Soliq turlari, stavkalar va tadbirkor uchun elektron xizmatlar',
      'Tax types, rates and e-services for entrepreneurs',
      'Налоги, ставки и электронные услуги для предпринимателей',
    ),
    'https://soliq.uz',
  ),
  site(
    's-stat',
    '📈',
    'amber',
    tri('Statistika agentligi', 'Statistics agency', 'Агентство статистики'),
    tri(
      'Rasmiy statistika: aholi, narxlar, sanoat — biznes-reja va referat uchun',
      'Official statistics: population, prices, industry — for plans and essays',
      'Официальная статистика: население, цены, промышленность',
    ),
    'https://stat.uz',
  ),
  site(
    's-cbu',
    '🏦',
    'indigo',
    tri('Markaziy bank', 'Central Bank', 'Центральный банк'),
    tri(
      'Valyuta kurslari, asosiy stavka va moliyaviy savodxonlik',
      'Exchange rates, the key rate and financial literacy',
      'Курсы валют, ключевая ставка и финансовая грамотность',
    ),
    'https://cbu.uz',
  ),
  site(
    's-ziyonet',
    '🎓',
    'violet',
    tri('ZiyoNET', 'ZiyoNET', 'ZiyoNET'),
    tri(
      'Ta’lim portali: darsliklar, referatlar va o‘quv materiallari',
      'An education portal: textbooks, essays and learning materials',
      'Образовательный портал: учебники и материалы',
    ),
    'https://ziyonet.uz',
  ),
  site(
    's-natlib',
    '📖',
    'orange',
    tri('Milliy kutubxona', 'National Library', 'Национальная библиотека'),
    tri(
      'Alisher Navoiy nomidagi O‘zbekiston Milliy kutubxonasi — elektron katalog',
      'The National Library of Uzbekistan — electronic catalogue',
      'Национальная библиотека Узбекистана — электронный каталог',
    ),
    'https://natlib.uz',
  ),
  site(
    's-scholar',
    '🔬',
    'blue',
    tri('Google Scholar', 'Google Scholar', 'Google Академия'),
    tri(
      'Ilmiy maqola va dissertatsiyalarni qidirish, iqtibos olish',
      'Search scholarly articles and theses, copy citations',
      'Поиск научных статей и диссертаций, цитирование',
    ),
    'https://scholar.google.com',
  ),
  site(
    's-wiki',
    '🌍',
    'slate',
    tri('Vikipediya', 'Wikipedia', 'Википедия'),
    tri(
      'Erkin ensiklopediya — o‘zbek, rus va ingliz tillarida',
      'The free encyclopedia — in Uzbek, Russian and English',
      'Свободная энциклопедия — на узбекском, русском и английском',
    ),
    'https://uz.wikipedia.org',
  ),
  site(
    's-coursera',
    '🎓',
    'blue',
    tri('Coursera', 'Coursera', 'Coursera'),
    tri(
      'Dunyo universitetlarining onlayn kurslari: biznes, marketing, moliya',
      'Online courses from world universities: business, marketing, finance',
      'Онлайн-курсы мировых вузов: бизнес, маркетинг, финансы',
    ),
    'https://www.coursera.org',
    ['sites', 'courses'],
  ),
  site(
    's-khan',
    '🧑‍🏫',
    'green',
    tri('Khan Academy', 'Khan Academy', 'Khan Academy'),
    tri(
      'Bepul darslar: iqtisod, moliya, matematika — mashqlar bilan',
      'Free lessons: economics, finance, maths — with practice',
      'Бесплатные уроки: экономика, финансы, математика',
    ),
    'https://www.khanacademy.org',
    ['sites', 'courses'],
  ),
  site(
    's-edx',
    '🏫',
    'red',
    tri('edX', 'edX', 'edX'),
    tri(
      'Harvard, MIT va boshqa universitetlarning bepul kurslari',
      'Free courses from Harvard, MIT and other universities',
      'Бесплатные курсы Гарварда, MIT и других вузов',
    ),
    'https://www.edx.org',
    ['sites', 'courses'],
  ),
  site(
    's-duolingo',
    '🦉',
    'green',
    tri('Duolingo', 'Duolingo', 'Duolingo'),
    tri(
      'Ingliz va boshqa tillarni har kuni 10 daqiqada o‘rganish',
      'Learn English and other languages in 10 minutes a day',
      'Английский и другие языки по 10 минут в день',
    ),
    'https://www.duolingo.com',
    ['sites', 'apps'],
  ),
  site(
    's-canva',
    '🎨',
    'pink',
    tri('Canva', 'Canva', 'Canva'),
    tri(
      'Taqdimot, poster, logotip va rezyume dizayni — tayyor shablonlar',
      'Design slides, posters, logos and CVs with ready templates',
      'Дизайн презентаций, постеров, логотипов и резюме',
    ),
    'https://www.canva.com',
    ['sites', 'apps'],
  ),
  site(
    's-gdocs',
    '📝',
    'blue',
    tri('Google Hujjatlar', 'Google Docs', 'Google Документы'),
    tri(
      'Hujjat, jadval va taqdimotni birga yozish — bepul va onlayn',
      'Write documents, sheets and slides together — free and online',
      'Совместные документы, таблицы и презентации — бесплатно',
    ),
    'https://docs.google.com',
    ['sites', 'apps'],
  ),
  site(
    's-translate',
    '🈯',
    'teal',
    tri('Google Tarjimon', 'Google Translate', 'Google Переводчик'),
    tri(
      'O‘zbek, rus, ingliz va 100 dan ortiq til orasida tarjima',
      'Translate between Uzbek, Russian, English and 100+ languages',
      'Перевод между узбекским, русским, английским и 100+ языками',
    ),
    'https://translate.google.com',
    ['sites', 'apps'],
  ),
  site(
    's-zotero',
    '🗃️',
    'red',
    tri('Zotero', 'Zotero', 'Zotero'),
    tri(
      'Manbalarni yig‘ish va adabiyotlar ro‘yxatini avtomatik tuzish',
      'Collect sources and build reference lists automatically',
      'Сбор источников и автоматический список литературы',
    ),
    'https://www.zotero.org',
    ['sites', 'apps'],
  ),
  site(
    's-desmos',
    '📐',
    'green',
    tri('Desmos', 'Desmos', 'Desmos'),
    tri(
      'Grafik kalkulyator: talab-taklif va xarajat funksiyalarini chizish',
      'A graphing calculator: plot supply, demand and cost curves',
      'Графический калькулятор: спрос, предложение, издержки',
    ),
    'https://www.desmos.com/calculator',
    ['sites', 'apps'],
  ),
  site(
    's-trello',
    '📋',
    'blue',
    tri('Trello', 'Trello', 'Trello'),
    tri(
      'Jamoaviy loyiha va topshiriqlarni kartochkalarda rejalashtirish',
      'Plan team projects and tasks on boards and cards',
      'Планирование проектов и задач на досках',
    ),
    'https://trello.com',
    ['sites', 'apps'],
  ),
];

export const ALL_BUILTIN = [...BUILTIN_ITEMS, ...BUILTIN_SITES];
export const builtinItem = (id: string) => ALL_BUILTIN.find((x) => x.id === id);
export const builtinCat = (id: string) => BUILTIN_CATS.find((x) => x.id === id);

/* ---------- administrator o'zgarishlari (site/edu) ---------- */

export type CatRecord = {
  t?: string;
  d?: string;
  icon?: string;
  tone?: string;
  o?: number;
  hidden?: boolean;
  custom?: boolean;
  at?: number;
};
export type ItemRecord = {
  t?: string;
  d?: string;
  url?: string;
  cat?: string;
  icon?: string;
  tone?: string;
  o?: number;
  hidden?: boolean;
  custom?: boolean;
  badge?: 'new' | 'popular' | '';
  at?: number;
};
export type EduData = {
  cats?: Record<string, CatRecord>;
  items?: Record<string, ItemRecord>;
  rev?: number;
};

const one = (s: string): Tri => [s, s, s];
/** Kod ichidagi katalog + administrator o'zgarishlari = saytda ko'rinadigan katalog. */
export function mergeCatalog(data: EduData | null | undefined, withHidden = false) {
  const cr = data?.cats || {},
    ir = data?.items || {};
  const cats: (EduCat & { hidden?: boolean })[] = [];
  for (const c of BUILTIN_CATS) {
    const r = cr[c.id] || {};
    cats.push({
      ...c,
      ...(r.t ? { title: one(r.t) } : {}),
      ...(r.d ? { desc: one(r.d) } : {}),
      icon: r.icon || c.icon,
      tone: r.tone || c.tone,
      order: typeof r.o === 'number' ? r.o : c.order,
      hidden: !!r.hidden,
    });
  }
  for (const [id, r] of Object.entries(cr))
    if (r?.custom && r.t && !builtinCat(id))
      cats.push({
        id,
        icon: r.icon || '📁',
        tone: r.tone || 'violet',
        title: one(r.t),
        desc: one(r.d || ''),
        custom: true,
        order: typeof r.o === 'number' ? r.o : 100,
        hidden: !!r.hidden,
      });
  cats.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  const catIds = new Set(cats.map((c) => c.id));
  const items: EduItem[] = [];
  for (const x of ALL_BUILTIN) {
    const r = ir[x.id] || {};
    const tags: EduTag[] = x.tags.filter((t) => t !== 'new' && t !== 'popular');
    const badge =
      r.badge === undefined ? x.tags.find((t) => t === 'new' || t === 'popular') : r.badge;
    if (badge) tags.push(badge);
    items.push({
      ...x,
      ...(r.t ? { title: one(r.t) } : {}),
      ...(r.d ? { desc: one(r.d) } : {}),
      ...(r.url && x.tags.includes('link') ? { to: r.url } : {}),
      ...(r.cat && catIds.has(r.cat) ? { cats: [r.cat] } : {}),
      icon: r.icon || x.icon,
      tone: r.tone || x.tone,
      tags,
      hidden: !!r.hidden,
      order: typeof r.o === 'number' ? r.o : undefined,
    });
  }
  for (const [id, r] of Object.entries(ir))
    if (r?.custom && r.t && !builtinItem(id))
      items.push({
        id,
        cats: [r.cat && catIds.has(r.cat) ? r.cat : 'sites'],
        icon: r.icon || '🔗',
        tone: r.tone || 'blue',
        title: one(r.t),
        desc: one(r.d || ''),
        tags: ['link', ...(r.badge ? [r.badge] : [])],
        to: r.url || '#',
        custom: true,
        hidden: !!r.hidden,
        order: typeof r.o === 'number' ? r.o : r.at ? -Math.floor(r.at / 1000) : 0,
      });
  const hiddenCats = new Set(cats.filter((c) => c.hidden).map((c) => c.id));
  return {
    cats: withHidden ? cats : cats.filter((c) => !c.hidden),
    items: withHidden
      ? items
      : items.filter((x) => !x.hidden && x.cats.some((c) => !hiddenCats.has(c))),
  };
}
export const isExternal = (to: string) => /^https?:\/\//i.test(to);
/** Rasm kaliti. Avvalgi o'yin kartochkalariga yuklangan rasmlar saqlanib qolsin — eski kalitlar ishlatiladi. */
const LEGACY_IMAGE: Record<string, string> = {
  biznes: '/visuals/arena/biznes',
  yozuv: '/visuals/arena/play-yozuv',
  krossvord: '/visuals/arena/play-kross',
  'jonli-test': '/visuals/arena/play-live',
  puzzle: '/visuals/arena/play-puzzle',
};
export const EDU_IMAGE = (id: string) => LEGACY_IMAGE[id] || '/visuals/edu/' + id;
