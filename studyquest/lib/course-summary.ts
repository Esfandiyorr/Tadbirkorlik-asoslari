/* 📊 08: kurs sahifasidagi xulosa — o'zlashtirish darajasi, tugatilgan mavzular, davom etayotgan mavzu, testlar va
   topshiriqlar. Faqat brauzerdagi ma'lumotdan hisoblanadi (ball va o'qish tarixini server yozadi).
   O'zlashtirish = mavzu testida 60 % va undan ko'p (lib/points.ts topicMastery): sahifani ochish, oxirgi slaydga
   o'tish yoki o'qish vaqti mavzuni tugatgan hisoblanmaydi. */
import { accessOf, MASTERY_PCT, topicMastery } from './points';
import { outlineSections, type TopicOutline } from './topic-outline';
import type { Place } from './learn';
import type { Course, Data, Lesson } from './types';

export type CourseSummary = {
  /** mavzular o'zlashtirish bo'yicha kuzatiladimi (asosiy fan, o'qish tarixi bor foydalanuvchi) */
  tracked: boolean;
  lessons: number;
  /** testi bor mavzular va ulardan o'zlashtirilgani */
  testable: number;
  mastered: number;
  /** test kamida bir marta ishlangan mavzular */
  tested: number;
  /** barcha slaydlari ko'rilgan (o'qib chiqilgan) mavzular — o'zlashtirish emas */
  read: number;
  tasks: number | null;
  exams: number;
  current: {
    lesson: Lesson;
    number: number;
    slide: number;
    slides: number;
    /** hali boshlanmagan mavzu («Boshlash») */
    fresh: boolean;
  } | null;
};

export function masteryLevel(pct: number) {
  return pct <= 0
    ? (['Hali boshlanmagan', 'Not started yet', 'Ещё не начато'] as const)
    : pct < 40
      ? (['Boshlang‘ich', 'Beginner', 'Начальный'] as const)
      : pct < 75
        ? (['O‘rta', 'Intermediate', 'Средний'] as const)
        : pct < 100
          ? (['Yuqori', 'Advanced', 'Высокий'] as const)
          : (['To‘liq o‘zlashtirilgan', 'Fully mastered', 'Полностью освоено'] as const);
}

export function courseSummary(
  d: Data,
  course: Course,
  lessons: Lesson[],
  outlines: Record<string, TopicOutline> | null,
  place?: Place | null,
): CourseSummary {
  const h = d.user?.readingHistory || {},
    tracked = !course.extra && !!d.user?.readingHistory,
    real = lessons.filter((l) => !l.draft && !l.exam);
  const progressOf = (l: Lesson) => d.progress?.find((p) => p.lessonId === l.id);
  const seenOf = (l: Lesson) => {
    const p = progressOf(l);
    return Math.max(h[l.id]?.seenSlides || 0, p?.seen.length || 0, p?.legacySeen || 0);
  };
  const isRead = (l: Lesson) =>
    h[l.id]?.status === 'read' ||
    !!progressOf(l)?.completed ||
    (l.slideCount > 0 && seenOf(l) >= l.slideCount);
  const quizIds = (l: Lesson) => d.quizzes.filter((q) => q.lessonId === l.id).map((q) => q.id);
  const hasTest = (l: Lesson) =>
    l.legacyFile
      ? outlines
        ? !!outlineSections(outlines[l.id]).test?.length
        : !!h[l.id]?.quizTotal
      : quizIds(l).length > 0;
  /** platformadagi (asl taqdimot bo'lmagan) darsda — eng yaxshi urinish 60 % va undan ko'p */
  const attemptPct = (l: Lesson) => {
    const ids = quizIds(l);
    let best: number | null = null;
    for (const a of d.attempts || [])
      if (ids.includes(a.quizId) && a.submittedAt) {
        const pct = a.passed
          ? 100
          : a.questionIds.length
            ? ((a.correct || 0) * 100) / a.questionIds.length
            : 0;
        best = Math.max(best ?? 0, pct);
      }
    return best;
  };
  const mastery = (l: Lesson) => {
    if (h[l.id]) return topicMastery(h[l.id]);
    const pct = attemptPct(l);
    return {
      state: pct !== null && pct >= MASTERY_PCT ? 'mastered' : seenOf(l) ? 'reading' : 'new',
      pct,
    } as const;
  };
  const testable = real.filter(hasTest);
  const open = (l: Lesson) => !l.draft && accessOf(d, l.id)?.state !== 'locked';
  const number = (l: Lesson) => lessons.findIndex((x) => x.id === l.id) + 1;
  let current: CourseSummary['current'] = null;
  const resumed = place && lessons.find((l) => l.id === place.lesson && open(l));
  if (resumed)
    current = {
      lesson: resumed,
      number: number(resumed),
      slide: place!.slide,
      slides: resumed.slideCount || place!.slides,
      fresh: false,
    };
  else {
    const going = real.find(
      (l) => open(l) && !isRead(l) && (h[l.id] || progressOf(l)) && seenOf(l),
    );
    // kuzatiladigan kursda — testi hali 60 % dan past mavzu; boshqasida — hali o'qib chiqilmagani
    const done = (l: Lesson) => mastery(l).state === 'mastered' || (!tracked && isRead(l));
    const next = going || real.find((l) => open(l) && !done(l));
    if (next)
      current = {
        lesson: next,
        number: number(next),
        slide: going
          ? Math.min(
              Math.max(0, next.slideCount - 1),
              h[next.id]?.lastSlide ?? progressOf(next)?.last ?? 0,
            )
          : 0,
        slides: next.slideCount,
        fresh: !going,
      };
  }
  return {
    tracked,
    lessons: real.length,
    testable: testable.length,
    mastered: testable.filter((l) => mastery(l).state === 'mastered').length,
    tested: testable.filter((l) => mastery(l).pct !== null).length,
    read: real.filter(isRead).length,
    tasks: outlines
      ? real.filter((l) => !!outlineSections(outlines[l.id]).task?.length || !!l.plan?.task).length
      : null,
    exams: lessons.filter((l) => l.exam).length,
    current,
  };
}
