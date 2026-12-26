import type { ChoiceKey, Question } from './answers';
import type { Say } from './passport-text';

/* 🧭 19: tayyor «Men haqimda» savollari matni: administrator uni «Dizayn va kontent»da o'zgartiradi (o'zi qo'shgan savol
   matni esa savolning o'zida saqlanadi).
   Bosqich, yo'nalish va til nomlari grantlar bo'limidan (components/grants/names.tsx). */
export const questionWords = (
  L: Say,
): Record<Question, { title: string; hint?: string; short: string }> => ({
  goals: {
    title: L(
      'Yaqin 1–2 yilda nimaga erishmoqchisiz?',
      'What do you want to achieve in the next 1–2 years?',
      'Чего вы хотите добиться за ближайшие 1–2 года?',
      'passport.q-goals.title',
    ),
    hint: L(
      'Eng muhim 3 tasigacha tanlang.',
      'Choose up to 3 that matter most.',
      'Выберите до 3 самых важных.',
      'passport.q-goals.hint',
    ),
    short: L('Maqsadim', 'My goals', 'Мои цели', 'passport.q-goals.label'),
  },
  level: {
    title: L(
      'Ta’lim bosqichingiz qaysi?',
      'What stage of education are you at?',
      'На каком этапе образования вы сейчас?',
      'passport.q-level.title',
    ),
    short: L('Bosqichim', 'My stage', 'Мой этап', 'passport.q-level.label'),
  },
  busy: {
    title: L(
      'Hozir nima bilan bandsiz?',
      'What are you busy with now?',
      'Чем вы сейчас заняты?',
      'passport.q-busy.title',
    ),
    hint: L(
      'Bir nechtasini tanlasangiz bo‘ladi.',
      'You can choose more than one.',
      'Можно выбрать несколько.',
      'passport.q-busy.hint',
    ),
    short: L('Hozirgi mashg‘ulotim', 'What I do now', 'Чем занимаюсь', 'passport.q-busy.label'),
  },
  fields: {
    title: L(
      'Qaysi yo‘nalishda o‘qiysiz yoki ishlaysiz?',
      'What field do you study or work in?',
      'В каком направлении вы учитесь или работаете?',
      'passport.q-fields.title',
    ),
    hint: L(
      '3 tagacha tanlang. Hali aniq bo‘lmasa, o‘rganmoqchi bo‘lganingizni belgilang.',
      'Choose up to 3. Not sure yet? Choose what you would like to learn.',
      'Выберите до 3. Если ещё не решили, отметьте то, чему хотите научиться.',
      'passport.q-fields.hint',
    ),
    short: L('Yo‘nalishim', 'My field', 'Моё направление', 'passport.q-fields.label'),
  },
  gpa: {
    title: L(
      'O‘rtacha bahongiz (GPA) qancha?',
      'What is your grade average (GPA)?',
      'Какой у вас средний балл (GPA)?',
      'passport.q-gpa.title',
    ),
    hint: L(
      'Ko‘p grantlarda shunga qarab saralashadi.',
      'Many grants select by it.',
      'Во многих грантах отбирают по нему.',
      'passport.q-gpa.hint',
    ),
    short: L('O‘rtacha bahom', 'My grade average', 'Мой средний балл', 'passport.q-gpa.label'),
  },
  langs: {
    title: L(
      'Qaysi chet tillarini bilasiz?',
      'Which foreign languages do you know?',
      'Какие иностранные языки вы знаете?',
      'passport.q-langs.title',
    ),
    hint: L(
      'Darajasini bilmasangiz, bo‘sh qoldiring. IELTS kabi test topshirgan bo‘lsangiz, natijasini yozing.',
      'If you do not know the level, leave it empty. If you took a test such as IELTS, enter the result.',
      'Если не знаете уровень, оставьте пустым. Если сдавали тест, например IELTS, укажите результат.',
      'passport.q-langs.hint',
    ),
    short: L('Tillarim', 'My languages', 'Мои языки', 'passport.q-langs.label'),
  },
  wants: {
    title: L(
      'Qanday imkoniyatlar haqida bilmoqchisiz?',
      'Which opportunities do you want to hear about?',
      'О каких возможностях вы хотите узнавать?',
      'passport.q-wants.title',
    ),
    hint: L(
      'Xohlagancha tanlang.',
      'Choose as many as you like.',
      'Выберите сколько угодно.',
      'passport.q-wants.hint',
    ),
    short: L(
      'Qiziqtirgan imkoniyatlar',
      'What interests me',
      'Что мне интересно',
      'passport.q-wants.label',
    ),
  },
  where: {
    title: L(
      'Qayerda qatnasha olasiz?',
      'Where can you take part?',
      'Где вы можете участвовать?',
      'passport.q-where.title',
    ),
    hint: L(
      'Bir nechtasini tanlasangiz bo‘ladi.',
      'You can choose more than one.',
      'Можно выбрать несколько.',
      'passport.q-where.hint',
    ),
    short: L(
      'Qatnasha oladigan joyim',
      'Where I can take part',
      'Где могу участвовать',
      'passport.q-where.label',
    ),
  },
  past: {
    title: L(
      'Oldin nimalarda qatnashgansiz?',
      'What have you taken part in before?',
      'В чём вы уже участвовали?',
      'passport.q-past.title',
    ),
    hint: L(
      'Bir nechtasini tanlasangiz bo‘ladi.',
      'You can choose more than one.',
      'Можно выбрать несколько.',
      'passport.q-past.hint',
    ),
    short: L(
      'Qatnashganlarim',
      'What I took part in',
      'В чём участвовал(а)',
      'passport.q-past.label',
    ),
  },
  time: {
    title: L(
      'Haftasiga necha soat ajrata olasiz?',
      'How many hours a week can you spare?',
      'Сколько часов в неделю вы можете уделять?',
      'passport.q-time.title',
    ),
    short: L('Bo‘sh vaqtim', 'My free time', 'Моё свободное время', 'passport.q-time.label'),
  },
  money: {
    title: L(
      'Qatnashish uchun pul to‘lay olasizmi?',
      'Can you pay to take part?',
      'Можете ли вы платить за участие?',
      'passport.q-money.title',
    ),
    hint: L(
      'Shunga qarab faqat o‘zingizga to‘g‘ri keladiganlari tavsiya qilinadi.',
      'This helps suggest only what suits you.',
      'Это поможет предлагать только подходящее.',
      'passport.q-money.hint',
    ),
    short: L('To‘lov', 'Cost', 'Оплата', 'passport.q-money.label'),
  },
  block: {
    title: L(
      'Sizga nima ko‘proq xalaqit beryapti?',
      'What gets in your way most?',
      'Что вам больше всего мешает?',
      'passport.q-block.title',
    ),
    hint: L('3 tagacha tanlang.', 'Choose up to 3.', 'Выберите до 3.', 'passport.q-block.hint'),
    short: L('Xalaqit berayotgani', 'What gets in my way', 'Что мешает', 'passport.q-block.label'),
  },
  idea: {
    title: L(
      'Amalga oshirmoqchi bo‘lgan g‘oyangiz bormi?',
      'Do you have an idea you want to bring to life?',
      'Есть ли у вас идея, которую вы хотите воплотить?',
      'passport.q-idea.title',
    ),
    hint: L(
      'Bir necha gapda yozing: nima qilmoqchisiz va u kimga kerak.',
      'Write a few sentences: what you want to do and who needs it.',
      'Напишите в нескольких предложениях: что хотите сделать и кому это нужно.',
      'passport.q-idea.hint',
    ),
    short: L('G‘oyam', 'My idea', 'Моя идея', 'passport.q-idea.label'),
  },
  more: {
    title: L(
      'Yana nima qo‘shmoqchisiz?',
      'Anything else you would like to add?',
      'Что ещё вы хотите добавить?',
      'passport.q-more.title',
    ),
    hint: L(
      'Savollarda bo‘lmagan, lekin siz haqingizda muhim narsani yozing.',
      'Write anything important about you that the questions missed.',
      'Напишите важное о себе, о чём мы не спросили.',
      'passport.q-more.hint',
    ),
    short: L('Qo‘shimcha', 'Anything else', 'Дополнительно', 'passport.q-more.label'),
  },
});
/** «Boshqa» varianti — hamma savolda bitta matn. */
export const otherWord = (L: Say) =>
  L('Boshqa, o‘zim yozaman', 'Other, I will write it', 'Другое, напишу', 'passport.a-other.option');
/** Yo'nalish va bosqich nomlari — grantlar bo'limidan, «Boshqa» — otherWord. */
export const choiceWords = (
  L: Say,
): Record<Exclude<ChoiceKey, 'fields'>, Record<string, string>> => ({
  goals: {
    grant: L(
      'Grant yoki stipendiya yutish',
      'Win a grant or scholarship',
      'Получить грант или стипендию',
      'passport.a-goals-grant.option',
    ),
    abroad: L(
      'Chet elda o‘qish',
      'Study abroad',
      'Учиться за границей',
      'passport.a-goals-abroad.option',
    ),
    study: L(
      'O‘qishda yaxshi natija olish',
      'Do well in my studies',
      'Хорошо учиться',
      'passport.a-goals-study.option',
    ),
    language: L(
      'Chet tilini o‘rganish',
      'Learn a foreign language',
      'Выучить иностранный язык',
      'passport.a-goals-language.option',
    ),
    job: L('Ish topish', 'Find a job', 'Найти работу', 'passport.a-goals-job.option'),
    skill: L(
      'Yangi kasb yoki ko‘nikma o‘rganish',
      'Learn a new trade or skill',
      'Освоить новую профессию или навык',
      'passport.a-goals-skill.option',
    ),
    business: L(
      'O‘z biznesimni boshlash',
      'Start my own business',
      'Открыть своё дело',
      'passport.a-goals-business.option',
    ),
    project: L(
      'Loyiha yoki startap qilish',
      'Build a project or startup',
      'Сделать проект или стартап',
      'passport.a-goals-project.option',
    ),
  },
  busy: {
    study: L('O‘qiyapman', 'I study', 'Учусь', 'passport.a-busy-study.option'),
    job: L('Ishlayapman', 'I work', 'Работаю', 'passport.a-busy-job.option'),
    own: L(
      'O‘z ishim bor',
      'I run my own business',
      'У меня своё дело',
      'passport.a-busy-own.option',
    ),
    search: L(
      'Ish qidiryapman',
      'I am looking for a job',
      'Ищу работу',
      'passport.a-busy-search.option',
    ),
  },
  wants: {
    grant: L(
      'Grant va stipendiyalar',
      'Grants and scholarships',
      'Гранты и стипендии',
      'passport.a-wants-grant.option',
    ),
    exchange: L(
      'Almashinuv va yozgi maktablar',
      'Exchanges and summer schools',
      'Обмены и летние школы',
      'passport.a-wants-exchange.option',
    ),
    internship: L(
      'Stajirovkalar',
      'Internships',
      'Стажировки',
      'passport.a-wants-internship.option',
    ),
    contest: L(
      'Tanlov va olimpiadalar',
      'Contests and olympiads',
      'Конкурсы и олимпиады',
      'passport.a-wants-contest.option',
    ),
    hackathon: L('Hakatonlar', 'Hackathons', 'Хакатоны', 'passport.a-wants-hackathon.option'),
    project: L(
      'Loyiha va startap dasturlari',
      'Project and startup programmes',
      'Программы для проектов и стартапов',
      'passport.a-wants-project.option',
    ),
    volunteer: L(
      'Volontyorlik',
      'Volunteering',
      'Волонтёрство',
      'passport.a-wants-volunteer.option',
    ),
    course: L(
      'Kurs va treninglar',
      'Courses and trainings',
      'Курсы и тренинги',
      'passport.a-wants-course.option',
    ),
    event: L(
      'Konferensiya va uchrashuvlar',
      'Conferences and meetups',
      'Конференции и встречи',
      'passport.a-wants-event.option',
    ),
  },
  where: {
    uz: L('O‘zbekistonda', 'In Uzbekistan', 'В Узбекистане', 'passport.a-where-uz.option'),
    abroad: L('Chet elda', 'Abroad', 'За границей', 'passport.a-where-abroad.option'),
    online: L('Onlayn', 'Online', 'Онлайн', 'passport.a-where-online.option'),
  },
  past: {
    grant: L(
      'Grant yoki stipendiya',
      'Grant or scholarship',
      'Грант или стипендия',
      'passport.a-past-grant.option',
    ),
    exchange: L(
      'Almashinuv dasturi',
      'Exchange programme',
      'Программа обмена',
      'passport.a-past-exchange.option',
    ),
    contest: L(
      'Tanlov yoki olimpiada',
      'Contest or olympiad',
      'Конкурс или олимпиада',
      'passport.a-past-contest.option',
    ),
    project: L(
      'Loyiha yoki startap',
      'Project or startup',
      'Проект или стартап',
      'passport.a-past-project.option',
    ),
    volunteer: L(
      'Volontyorlik',
      'Volunteering',
      'Волонтёрство',
      'passport.a-past-volunteer.option',
    ),
    event: L(
      'Konferensiya yoki trening',
      'Conference or training',
      'Конференция или тренинг',
      'passport.a-past-event.option',
    ),
    none: L('Hali qatnashmaganman', 'Nothing yet', 'Пока ни в чём', 'passport.a-past-none.option'),
  },
  time: {
    '2': L('2 soatgacha', 'Up to 2 hours', 'До 2 часов', 'passport.a-time-up-2.option'),
    '5': L('3–5 soat', '3–5 hours', '3–5 часов', 'passport.a-time-3-5.option'),
    '10': L('6–10 soat', '6–10 hours', '6–10 часов', 'passport.a-time-6-10.option'),
    more: L(
      '10 soatdan ko‘p',
      'More than 10 hours',
      'Больше 10 часов',
      'passport.a-time-more.option',
    ),
  },
  money: {
    free: L(
      'Faqat bepul bo‘lsa',
      'Only if it is free',
      'Только если бесплатно',
      'passport.a-money-free.option',
    ),
    part: L(
      'Bir qismini to‘lay olaman',
      'I can pay part of it',
      'Могу оплатить часть',
      'passport.a-money-part.option',
    ),
    pay: L('To‘lay olaman', 'I can pay', 'Могу платить', 'passport.a-money-pay.option'),
  },
  block: {
    info: L(
      'Imkoniyatlardan xabarim yo‘q',
      'I do not hear about opportunities',
      'Не знаю о возможностях',
      'passport.a-block-info.option',
    ),
    start: L(
      'Nimadan boshlashni bilmayman',
      'I do not know where to start',
      'Не знаю, с чего начать',
      'passport.a-block-start.option',
    ),
    language: L(
      'Tilni yaxshi bilmayman',
      'My language level is low',
      'Слабо знаю язык',
      'passport.a-block-language.option',
    ),
    papers: L(
      'Ariza yozish qiyin',
      'Applications are hard to write',
      'Трудно писать заявки',
      'passport.a-block-papers.option',
    ),
    skill: L(
      'Tajribam kam',
      'I have little experience',
      'Мало опыта',
      'passport.a-block-skill.option',
    ),
    time: L(
      'Vaqt yetmaydi',
      'Not enough time',
      'Не хватает времени',
      'passport.a-block-time.option',
    ),
    money: L(
      'Pul yetmaydi',
      'Not enough money',
      'Не хватает денег',
      'passport.a-block-money.option',
    ),
    fear: L(
      'O‘zimga ishonchim kam',
      'I am not confident enough',
      'Не уверен(а) в себе',
      'passport.a-block-fear.option',
    ),
  },
});
