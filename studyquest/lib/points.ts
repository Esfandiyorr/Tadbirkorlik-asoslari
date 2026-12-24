import type { Data, Lang, LessonAccess, ReadingHistory } from './types';
import catalog from './catalog.generated.json';
import { cmsText, type Vars } from './cms/runtime';

/** Uch tilli matn: o'zbekcha, inglizcha, ruscha. key — barqaror kalit (administrator matnni shu kalit bo'yicha
    o'zgartiradi, scripts/cms-keys.mjs qo'yadi); vars — matndagi {name}, {count} o'rniga qo'yiladigan qiymatlar. */
export const tr = (lang: Lang, uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
  cmsText(lang, uz, en, ru, key, vars);

export type TopicPoints = {
  slides: number;
  time: number;
  test: number;
  task?: number;
  total: number;
  remaining: number;
};

/** Mavzu bali: 30 — slaydlar, 20 — o'qish vaqti (1 soat), 50 — test (8-mavzuda: test 25 + logotip 25). Jami 100. */
export function topicPoints(h?: ReadingHistory): TopicPoints {
  const p = h?.parts || { slides: 0, time: 0, test: 0 };
  const sum = Math.round((p.slides + p.time + p.test + (p.task || 0)) * 10) / 10;
  const total = Math.min(100, h?.score !== undefined ? h.score : sum);
  return { ...p, total, remaining: Math.max(0, Math.round((100 - total) * 10) / 10) };
}

/** 08: mavzu o'zlashtirilgan hisoblanadigan chegara — mavzu testida 60 % va undan ko'p (yakuniy imtihon bilan
 *  bir xil). Sahifani ochish, barcha slaydlarni ko'rish yoki o'qish vaqti o'zlashtirish hisoblanmaydi. */
export const MASTERY_PCT = 60;
export type Mastery = {
  /** new — boshlanmagan; reading — o'qilmoqda (test ishlanmagan yoki 60 % dan kam); mastered — o'zlashtirilgan */
  state: 'new' | 'reading' | 'mastered';
  /** mavzu testidagi to'g'ri javoblar ulushi (0–100); test ishlanmagan bo'lsa — null */
  pct: number | null;
};
export function topicMastery(h?: ReadingHistory): Mastery {
  if (!h) return { state: 'new', pct: null };
  const total = Math.max(1, h.quizTotal || 15),
    correct = Math.max(0, h.correctAnswers || 0),
    pct = correct ? Math.min(100, Math.floor((correct * 100) / total)) : null;
  // aniq hisob (yaxlitlamasdan): 15 tadan 9 tasi (60 %) o'tadi, 8 tasi o'tmaydi
  if (correct * 100 >= MASTERY_PCT * total) return { state: 'mastered', pct };
  const started = h.status !== 'new' || h.seenSlides > 0 || h.seconds > 0 || correct > 0;
  return { state: started ? 'reading' : 'new', pct };
}

/** 74.5 → «74,5»; butun sonlar o'zgarishsiz. */
export const num = (n: number) =>
  Number.isInteger(n) ? String(n) : (Math.round(n * 10) / 10).toFixed(1).replace('.', ',');

/** Talaba uchun mavzu holati; o'qituvchi/administrator va noma'lum holatda — undefined. */
export function accessOf(d: Data, id: string): LessonAccess | undefined {
  const role = d.user?.role;
  if (!d.user || role === 'teacher' || role === 'admin') return undefined;
  return d.lessonAccess?.[id];
}

const TZ = 18000000; // Toshkent vaqti (UTC+5)
const monthsUz = [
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
];
const monthsEn = [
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
const monthsRu = [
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
];
/** Faqat sana (vaqtsiz): '2027-01-08' → «8-yanvar». */
export function dayText(day: string, lang: Lang) {
  const [, m, d] = day.split('-').map(Number);
  return m >= 1 && m <= 12
    ? tr(lang, `${d}-${monthsUz[m - 1]}`, `${monthsEn[m - 1]} ${d}`, `${d} ${monthsRu[m - 1]}`)
    : day;
}
/** Muddat: «8-noyabr, 23:59» va «4 kun qoldi». */
export function dueText(due: number, lang: Lang, now = Date.now()) {
  const d = new Date(due + TZ),
    day = d.getUTCDate(),
    m = d.getUTCMonth(),
    time =
      String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0');
  const date = tr(
    lang,
    `${day}-${monthsUz[m]}, ${time}`,
    `${monthsEn[m]} ${day}, ${time}`,
    `${day} ${monthsRu[m]}, ${time}`,
  );
  const ms = Math.max(0, due - now),
    days = Math.floor(ms / 86400000),
    hours = Math.floor((ms % 86400000) / 3600000);
  const left =
    ms <= 0
      ? tr(lang, 'muddat tugadi', 'deadline passed', 'срок истёк', 'points.deadline-passed.text')
      : days >= 1
        ? tr(
            lang,
            '{days} kun qoldi',
            '{days} days left',
            'осталось {days} дн.',
            'points.days-left.text',
            { days },
          )
        : hours >= 1
          ? tr(
              lang,
              '{hours} soat qoldi',
              '{hours} hours left',
              'осталось {hours} ч',
              'points.hours-left.text',
              { hours },
            )
          : tr(lang, 'oz qoldi', 'almost over', 'почти истёк', 'points.almost-over.text');
  return { date, left, urgent: ms < 2 * 86400000 };
}

/** Sana: «12-sentabr, 2026» (Toshkent vaqti). */
export function dateText(at: number, lang: Lang) {
  const d = new Date(at + TZ),
    day = d.getUTCDate(),
    m = d.getUTCMonth(),
    y = d.getUTCFullYear();
  return tr(
    lang,
    `${day}-${monthsUz[m]}, ${y}`,
    `${monthsEn[m]} ${day}, ${y}`,
    `${day} ${monthsRu[m]} ${y}`,
  );
}
/** Qachon bo'lgani kun aniqligida: «Bugun», «Kecha», «3 kun oldin», undan eskisi — sana (Toshkent kuni). */
export function agoText(at: number, lang: Lang, now = Date.now()) {
  const day = (t: number) => Math.floor((t + TZ) / 86400000);
  const n = Math.max(0, day(now) - day(at));
  if (n === 0) return tr(lang, 'Bugun', 'Today', 'Сегодня', 'points.ago-today.text');
  if (n === 1) return tr(lang, 'Kecha', 'Yesterday', 'Вчера', 'points.ago-yesterday.text');
  if (n < 7)
    return tr(lang, '{n} kun oldin', '{n} days ago', '{n} дн. назад', 'points.ago-days.text', {
      n,
    });
  return dateText(at, lang);
}

export type Hint = { key: 'slides' | 'time' | 'test' | 'task'; text: string; points: number };
/** Qolgan ballni qanday olish mumkin — aniq qadamlar. */
export function pointHints(h: ReadingHistory | undefined, lang: Lang): Hint[] {
  if (!h) return [];
  const p = topicPoints(h),
    out: Hint[] = [];
  const slidesLeft = Math.max(0, h.totalSlides - h.seenSlides);
  if (p.slides < 30 && slidesLeft > 0)
    out.push({
      key: 'slides',
      text: tr(
        lang,
        'Yana {slidesLeft} ta slaydni oching',
        'Open {slidesLeft} more slides',
        'Откройте ещё {slidesLeft} слайд(ов)',
        'points.open-more-slides.text',
        { slidesLeft },
      ),
      points: Math.round((30 - p.slides) * 10) / 10,
    });
  const minutes = Math.ceil(Math.max(0, 3600 - h.seconds) / 60);
  if (p.time < 20 && minutes > 0)
    out.push({
      key: 'time',
      text: tr(
        lang,
        'Yana {minutes} daqiqa o‘qing',
        'Read for {minutes} more minutes',
        'Читайте ещё {minutes} мин',
        'points.read-for-more-minutes.text',
        { minutes },
      ),
      points: Math.round((20 - p.time) * 10) / 10,
    });
  const total = h.quizTotal || 15,
    missing = Math.max(0, total - h.correctAnswers),
    testMax = h.testMax ?? 50;
  if (p.test < testMax && missing > 0)
    out.push({
      key: 'test',
      text: h.correctAnswers
        ? tr(
            lang,
            'Testda yana {missing} ta to‘g‘ri javob',
            '{missing} more correct test answers',
            'Ещё {missing} верных ответов в тесте',
            'points.more-correct-test-answers.text',
            { missing },
          )
        : tr(
            lang,
            'Yakuniy testni ishlang',
            'Take the final test',
            'Пройдите итоговый тест',
            'points.take-final-test.text',
          ),
      points: Math.round((testMax - p.test) * 10) / 10,
    });
  if (h.taskMax && p.task === undefined)
    out.push({
      key: 'task',
      text: tr(
        lang,
        'Logotip topshirig‘ini yuboring — o‘qituvchi baholaydi',
        'Send the logo assignment — the teacher grades it',
        'Отправьте задание «Логотип» — его оценит преподаватель',
        'points.send-logo-assignment-teacher.text',
      ),
      points: h.taskMax,
    });
  return out;
}

/** Bitta kursning yig'indisi. Qo'shimcha kurslarda akademik ball hisoblanmaydi. */
export function courseTotals(d: Data, courseId?: string) {
  const selected = courseId ?? d.courses?.find((c) => !c.extra)?.id ?? d.lessons[0]?.courseId,
    academic = !d.courses?.find((c) => c.id === selected)?.extra;
  const h = d.user?.readingHistory || {},
    ids = d.lessons.filter((l) => !selected || l.courseId === selected).map((l) => l.id);
  let points = 0,
    read = 0,
    started = 0,
    seconds = 0,
    perfect = 0,
    fullTest = 0,
    fullTime = 0,
    grade5 = 0;
  for (const id of ids) {
    const x = h[id];
    if (!x) continue;
    const p = topicPoints(x);
    if (academic) points += p.total;
    if (x.status === 'read') read++;
    if (x.status !== 'new') started++;
    seconds += x.seconds || 0;
    if (academic && p.total >= 99.95) perfect++;
    if (academic && p.test >= 49.95) fullTest++;
    if (academic && p.time >= 19.95) fullTime++;
    if (academic && x.grade === 5) grade5++;
  }
  return {
    points: Math.round(points * 10) / 10,
    max: academic ? ids.length * 100 : 0,
    academic,
    read,
    started,
    seconds,
    perfect,
    fullTest,
    fullTime,
    grade5,
    lessons: ids.length,
  };
}

/** 4500 s → «1 soat 15 daq». */
export function durationText(seconds: number, lang: Lang) {
  const h = Math.floor(seconds / 3600),
    m = Math.floor((seconds % 3600) / 60);
  if (h)
    return tr(
      lang,
      '{hours} soat {minutes} daq',
      '{hours} h {minutes} min',
      '{hours} ч {minutes} мин',
      'points.h-min.text',
      { hours: h, minutes: m },
    );
  return tr(lang, '{minutes} daq', '{minutes} min', '{minutes} мин', 'points.min.text', {
    minutes: m,
  });
}

/** Joriy slayd qancha ball beradi (dars oynasidagi «ball qatori» uchun). Slaydlar jami 30 ball (har biri 30 ÷ slaydlar
 *  soni), o'qish vaqti 20 ball (1 soat), test 50 ball — o'qituvchi baholaydigan topshirig'i bor mavzuda (8-mavzu)
 *  test (50 − task) va topshiriq task ball. Slayd turi taqdimotdagi nomidan aniqlanadi. */
export type SlidePoints = {
  kind: 'slide' | 'test' | 'task';
  /** bitta yangi slaydni ochish uchun */
  slide: number;
  /** testning (krossvord, masalalar) jami bali, bitta to'g'ri javob bali va savollar soni */
  test: number;
  perAnswer: number;
  questions: number;
  /** o'qituvchi baholaydigan topshiriq bali (bo'lmasa 0) */
  task: number;
  /** test o'rnida krossvord yoki masalalar */
  testKind: 'test' | 'crossword' | 'tasks';
};
export function slidePoints(topic: string, title: string, slideCount: number): SlidePoints {
  const t = (catalog.topics as { id: string; quiz?: number; task?: number }[]).find(
    (x) => x.id === topic,
  );
  const task = Math.max(0, Math.min(50, Number(t?.task) || 0)),
    test = 50 - task,
    questions = Math.max(1, Number(t?.quiz) || 15),
    name = title.trim();
  const testKind: SlidePoints['testKind'] = /KROSSVORD/i.test(name)
    ? 'crossword'
    : /MASALALAR/i.test(name)
      ? 'tasks'
      : 'test';
  return {
    kind:
      task && /topshiriq: logotip/i.test(name)
        ? 'task'
        : /^TEST\b|KROSSVORD|MASALALAR/i.test(name)
          ? 'test'
          : 'slide',
    slide: Math.round(3000 / Math.max(1, slideCount)) / 100,
    test,
    perAnswer: Math.round((test / questions) * 100) / 100,
    questions,
    task,
    testKind,
  };
}

/** 1.25 → «1,25», 2 → «2», 1.6667 → «1,67» (ball qatori uchun, 2 xonagacha). */
export const num2 = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');
