import { describe, expect, it } from 'vitest';
import outlines from '../lib/topic-outline.generated.json';
import catalog from '../lib/catalog.generated.json';
import { outlineSections, slideKinds, type TopicOutline } from '../lib/topic-outline';
import { MASTERY_PCT, topicMastery } from '../lib/points';
import { courseSummary, masteryLevel } from '../lib/course-summary';
import type { Course, Data, Lesson, ReadingHistory } from '../lib/types';

/* 08: kurs va mavzu sahifasi. Mavzu tarkibi slayd sarlavhalaridan bo'limlarga ajratiladi (materiali yo'q bo'lim
   chiqmaydi); o'zlashtirish faqat mavzu testi bo'yicha (60 %) — o'qib chiqish yoki oxirgi slayd yetmaydi. */

const all = outlines as unknown as Record<string, TopicOutline>;

describe('mavzu tarkibi', () => {
  it('slayd sarlavhasini bo‘limga ajratadi', () => {
    expect(slideKinds('Muqova', 0)).toEqual([]);
    expect(slideKinds('TEST · Bilimni tekshirish', 20)).toEqual(['test']);
    expect(slideKinds('KROSSVORD', 17)).toEqual(['test']);
    expect(slideKinds('MASALALAR', 17)).toEqual(['test']);
    // «test» kichik harf bilan — oddiy mavzu slaydi
    expect(slideKinds('A/B test: taxmin emas, tajriba', 18)).toEqual(['examples']);
    expect(slideKinds('Test javoblari blankasi', 3)).toEqual(['theory']);
    expect(slideKinds('Xulosa va topshiriq', 14)).toEqual(['concepts', 'task']);
    expect(slideKinds('Xulosa va resurslar', 13)).toEqual(['concepts', 'extra']);
    expect(slideKinds('Maqsad va natijalar', 1)).toEqual(['concepts']);
    expect(slideKinds('Reja va lug‘at', 2)).toEqual(['concepts', 'glossary']);
    expect(slideKinds('Reja va fakt tahlili', 8)).toEqual(['theory']);
    expect(slideKinds('Misol: 30 mln so‘m', 8)).toEqual(['solved']);
    expect(slideKinds('Kredit to‘lovini hisoblash', 16)).toEqual(['solved']);
    expect(slideKinds('Namuna: to‘liq suhbat', 9)).toEqual(['examples']);
    expect(slideKinds('Amaliy keys: qaror qabul qiling', 14)).toEqual(['examples']);
    expect(slideKinds('Amaliy topshiriq', 15)).toEqual(['task']);
    expect(slideKinds('Amaliy mashq: yong‘oq allergiyasi', 13)).toEqual(['task']);
    expect(slideKinds('📺 Video dars', 20)).toEqual(['extra']);
    expect(slideKinds('Ishchi iboralar: cho‘ntak lug‘ati', 16)).toEqual(['glossary']);
    expect(slideKinds('Tadbirkorlik nima?', 3)).toEqual(['theory']);
  });

  it('har mavzu uchun: slaydlar soni mos, muqova hech qayerda yo‘q, bo‘sh bo‘lim chiqmaydi', () => {
    const topics = [...catalog.topics, ...catalog.more.flatMap((c) => c.topics)] as {
      id: string;
      slides: number;
      file?: string;
    }[];
    for (const t of topics.filter((x) => x.file)) {
      const o = all[t.id];
      expect(o, t.id).toBeTruthy();
      expect(o.uz).toHaveLength(t.slides);
      expect(o.uz.every(Boolean), t.id).toBe(true);
      const s = outlineSections(o);
      for (const [key, items] of Object.entries(s)) {
        expect(items!.length, t.id + ' ' + key).toBeGreaterThan(0);
        expect(items!.every((x) => x.slide > 0 && x.slide < t.slides)).toBe(true);
      }
      // har slayd (muqovadan tashqari) kamida bitta bo'limda
      const used = new Set(Object.values(s).flatMap((x) => x!.map((i) => i.slide)));
      expect(used.size, t.id).toBe(t.slides - 1);
    }
    // asosiy fanning 15 mavzusida test (yoki krossvord, masalalar) bor
    for (const t of catalog.topics) expect(outlineSections(all[t.id]).test, t.id).toHaveLength(1);
    // amaliy imtihonda test slaydi yo'q — «Mavzu testi» bo'limi chiqmaydi
    expect(outlineSections(all.r12).test).toBeUndefined();
    // lug'at faqat haqiqatan bor joyda
    expect(outlineSections(all.m10).glossary).toHaveLength(1);
    expect(outlineSections(all.m1).glossary).toBeUndefined();
  });

  it('inglizcha sarlavha bor bo‘lsa — inglizcha', () => {
    const uz = outlineSections(all.m1, 'uz').test![0],
      en = outlineSections(all.m1, 'en').test![0];
    expect(uz.slide).toBe(en.slide);
    expect(uz.title).toMatch(/TEST/);
    expect(en.title).not.toBe(uz.title);
  });
});

const hist = (o: Partial<ReadingHistory>): ReadingHistory => ({
  seenSlides: 0,
  totalSlides: 18,
  lastSlide: 0,
  seconds: 0,
  correctAnswers: 0,
  quizTotal: 15,
  status: 'new',
  ...o,
});

describe('o‘zlashtirish', () => {
  it(`faqat mavzu testida ${MASTERY_PCT} % va undan ko‘p`, () => {
    expect(topicMastery(undefined)).toEqual({ state: 'new', pct: null });
    expect(topicMastery(hist({ correctAnswers: 9 }))).toEqual({ state: 'mastered', pct: 60 });
    expect(topicMastery(hist({ correctAnswers: 8, status: 'started' })).state).toBe('reading');
    // hamma slayd ochilgan, 1 soat o'qilgan, lekin test ishlanmagan — o'zlashtirilmagan
    expect(
      topicMastery(hist({ seenSlides: 18, lastSlide: 17, seconds: 3600, status: 'read' })),
    ).toEqual({ state: 'reading', pct: null });
    // 20 savolli test: 12 tasi (60 %) — o'tadi, 11 tasi — yo'q (yaxlitlanmaydi)
    expect(topicMastery(hist({ correctAnswers: 12, quizTotal: 20 })).state).toBe('mastered');
    expect(topicMastery(hist({ correctAnswers: 11, quizTotal: 20 })).state).toBe('reading');
  });

  it('daraja nomi', () => {
    expect(masteryLevel(0)[0]).toBe('Hali boshlanmagan');
    expect(masteryLevel(13)[0]).toBe('Boshlang‘ich');
    expect(masteryLevel(60)[0]).toBe('O‘rta');
    expect(masteryLevel(80)[0]).toBe('Yuqori');
    expect(masteryLevel(100)[0]).toBe('To‘liq o‘zlashtirilgan');
  });
});

describe('kurs xulosasi', () => {
  const course: Course = {
    id: 'tad-asoslari',
    title: 'Tadbirkorlik asoslari',
    description: '',
    published: true,
    ownerId: 'system',
    difficulty: '',
    category: '',
    illustration: 'business',
  };
  const lesson = (id: string, order: number, slideCount: number): Lesson => ({
    id,
    courseId: course.id,
    moduleId: 'x',
    title: 'Mavzu ' + id,
    order,
    slides: [],
    slideCount,
    minSeconds: 0,
    published: true,
    legacyFile: 'mavzu-' + id.slice(1) + '.html',
  });
  const lessons = [lesson('m1', 0, 18), lesson('m2', 1, 24), lesson('m3', 2, 15)];
  const data = (history: Record<string, ReadingHistory>, extra: Partial<Data> = {}) =>
    ({
      courses: [course],
      modules: [],
      lessons,
      quizzes: [],
      mode: 'demo',
      user: { id: 'u1', role: 'student', readingHistory: history },
      ...extra,
    }) as unknown as Data;

  it('o‘qib chiqilgan ≠ o‘zlashtirilgan; davom etayotgan mavzu — oxirgi slaydi bilan', () => {
    const d = data({
      // hamma slayd ochilgan, test 3/15 — o'qilgan, lekin tugatilmagan
      m1: hist({ seenSlides: 18, lastSlide: 17, status: 'read', correctAnswers: 3 }),
      m2: hist({ seenSlides: 10, lastSlide: 9, status: 'started', correctAnswers: 12 }),
      m3: hist({ seenSlides: 4, lastSlide: 3, status: 'started', totalSlides: 15 }),
    });
    const s = courseSummary(d, course, lessons, all);
    expect(s).toMatchObject({ tracked: true, testable: 3, mastered: 1, tested: 2, read: 1 });
    // m2 o'zlashtirilgan, lekin o'qib chiqilmagan — davom ettiriladigan birinchi mavzu
    expect(s.current).toMatchObject({ number: 2, slide: 9, fresh: false });
    expect(s.current!.lesson.id).toBe('m2');
    expect(s.tasks).toBeGreaterThan(0);
  });

  it('serverdagi «oxirgi joy» ustun; yopiq mavzu tavsiya qilinmaydi', () => {
    const d = data(
      { m1: hist({ seenSlides: 18, status: 'read', correctAnswers: 15 }) },
      { lessonAccess: { m2: { state: 'locked' } } },
    );
    const place = {
      course: course.id,
      courseTitle: course.title,
      lesson: 'm1',
      lessonTitle: 'Mavzu m1',
      topic: 1,
      slide: 7,
      slides: 18,
      at: 1,
    };
    expect(courseSummary(d, course, lessons, all, place).current).toMatchObject({
      number: 1,
      slide: 7,
      fresh: false,
    });
    // joy yo'q: m1 o'zlashtirilgan, m2 yopiq — keyingisi m3 («Boshlash»)
    const next = courseSummary(d, course, lessons, all).current!;
    expect(next.lesson.id).toBe('m3');
    expect(next).toMatchObject({ fresh: true, slide: 0 });
    // yopiq mavzudagi joy ham tavsiya qilinmaydi
    expect(
      courseSummary(d, course, lessons, all, { ...place, lesson: 'm2' }).current!.lesson.id,
    ).toBe('m3');
  });

  it('qo‘shimcha kursda o‘zlashtirish kuzatilmaydi — o‘qib chiqilgani sanaladi', () => {
    const extra = { ...course, id: 'restoran', extra: true };
    const rows = [
      { ...lesson('r1', 0, 20), courseId: 'restoran' },
      { ...lesson('r2', 1, 21), courseId: 'restoran' },
    ];
    const d = data(
      {},
      {
        progress: [
          {
            id: 'p',
            userId: 'u1',
            lessonId: 'r1',
            courseId: 'restoran',
            startedAt: 1,
            updatedAt: 1,
            seen: Array.from({ length: 20 }, (_, i) => i),
            last: 19,
            completed: false,
          } as never,
        ],
      },
    );
    const s = courseSummary(d, extra, rows, all);
    expect(s).toMatchObject({ tracked: false, read: 1, lessons: 2 });
    expect(s.current!.lesson.id).toBe('r2');
  });
});
