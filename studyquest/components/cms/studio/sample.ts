import type { Data, Lesson, Role, User } from '@/lib/types';

/* 🧪 Oldindan ko'rish uchun sun'iy foydalanuvchilar. Hech biri bazada yo'q: ism, guruh, ball va natijalar shu
   yerda o'ylab topilgan. Kurs va mavzular ro'yxati — saytning hammaga ochiq ma'lumoti. */
export const VIEWERS = [
  { id: 'student', name: 'Oddiy foydalanuvchi' },
  { id: 'premium', name: 'Premium foydalanuvchi' },
  { id: 'independent', name: 'Mustaqil foydalanuvchi' },
  { id: 'teacher', name: 'O‘qituvchi' },
  { id: 'guest', name: 'Mehmon' },
] as const;
export type Viewer = (typeof VIEWERS)[number]['id'];
export const SAMPLE_ID = 'namuna';
const DAY = 86_400_000;
const NAME: Record<Exclude<Viewer, 'guest'>, string> = {
  student: 'Namuna Foydalanuvchi',
  premium: 'Namuna Premium',
  independent: 'Namuna Foydalanuvchi',
  teacher: 'Namuna O‘qituvchi',
};
const history = (l: Lesson, share: number) => ({
  seenSlides: Math.round(18 * share),
  totalSlides: 18,
  lastSlide: 0,
  seconds: Math.round(3600 * share),
  correctAnswers: Math.round(15 * share),
  quizTotal: 15,
  parts: { slides: 30 * share, time: 20 * share, test: 50 * share },
  status: share >= 1 ? 'read' : share ? 'started' : 'new',
  score: Math.round(100 * share),
  grade: share >= 0.86 ? 5 : share >= 0.7 ? 4 : share ? 3 : 0,
});

/** Ochiq (mehmonga beriladigan) holat ustiga sun'iy foydalanuvchi qo'yiladi. */
export function samplePlatform(open: Data, who: Viewer): Data {
  const now = Date.now();
  if (who === 'guest') return open;
  const teacher = who === 'teacher';
  const course = open.courses.find((c) => !c.extra) || open.courses[0];
  const lessons = open.lessons
    .filter((l) => l.courseId === course?.id)
    .sort((a, b) => a.order - b.order);
  const shares = [1, 1, 0.45];
  const user = {
    id: SAMPLE_ID,
    uid: SAMPLE_ID,
    name: NAME[who],
    role: (teacher ? 'teacher' : who === 'independent' ? 'independent' : 'student') as Role,
    classId: teacher || who === 'independent' ? '' : 'NM-101',
    learnerType: who === 'independent' ? 'independent' : 'university',
    xp: teacher ? 0 : 1240,
    streak: teacher ? 0 : 4,
    leaderboardVisible: true,
    createdAt: now - 60 * DAY,
    ...(teacher
      ? {}
      : {
          lastStudyDay: new Date(now).toISOString().slice(0, 10),
          academicPoints: 245,
          readingHistory: Object.fromEntries(
            lessons.map((l, i) => [l.id, history(l, shares[i] || 0)]),
          ),
        }),
  } as unknown as User;
  return {
    ...open,
    user,
    progress: teacher
      ? []
      : lessons.slice(0, 3).map((l, i) => ({
          id: SAMPLE_ID + '_' + l.id,
          userId: SAMPLE_ID,
          lessonId: l.id,
          courseId: l.courseId,
          startedAt: now - (6 - i) * DAY,
          updatedAt: now - (3 - i) * 3600_000,
          seen: [0, 1, 2],
          last: 2,
          completed: shares[i] === 1,
        })),
    attempts: [],
    earned: teacher ? [] : ['first', 'explorer'],
    notifications: [],
    reminders: [],
    course: { ok: true, via: teacher ? 'staff' : 'student' } as unknown as Data['course'],
    lessonAccess: Object.fromEntries(
      lessons.map((l, i) => [
        l.id,
        i < 2
          ? { state: 'read' as const }
          : i < 4
            ? { state: 'score' as const, due: now + (i + 1) * DAY }
            : { state: 'locked' as const },
      ]),
    ),
  };
}

/** Qolgan o'qish so'rovlari: javob shakli serverdagidek, mazmuni sun'iy. */
export function sampleView(url: URL, who: Viewer): unknown | undefined {
  const premium = who === 'premium' || who === 'teacher';
  const state = { active: premium, until: 0, staff: who === 'teacher' };
  const info = { price: '', how: '', card: '', holder: '' };
  const now = Date.now();
  if (url.pathname === '/api/platform')
    switch (url.searchParams.get('view')) {
      case 'news':
        return {
          news:
            who === 'guest'
              ? []
              : [
                  {
                    id: 'namuna-1',
                    h: 'Namuna e’lon',
                    t: 'Bu — oldindan ko‘rish uchun yozilgan namuna matn. Haqiqiy e’lonlar bu yerda chiqmaydi.',
                    at: now - 3600_000,
                  },
                ],
          live: null,
          promo: [],
          reminders: { items: [], auto: { topics: true, live: true } },
          mine: '',
          now,
        };
      case 'newsSeen':
        return { seen: [] };
      case 'premium':
        return { state, info, now };
      case 'academic':
        return {
          leaderboard: [
            {
              id: 'n1',
              name: 'Namuna Birinchi',
              classId: 'NM-101',
              academicPoints: 310,
              today: 12,
              week: 60,
            },
            {
              id: SAMPLE_ID,
              name: 'Namuna Foydalanuvchi',
              classId: 'NM-101',
              academicPoints: 245,
              today: 8,
              week: 45,
            },
            {
              id: 'n3',
              name: 'Namuna Uchinchi',
              classId: 'NM-102',
              academicPoints: 190,
              today: 0,
              week: 30,
            },
          ],
          avatars: null,
        };
      case 'deletion':
        return { pending: null };
      default:
        return undefined;
    }
  if (url.pathname === '/api/learn')
    return { ask: null, resume: null, mistakes: null, reports: false };
  if (url.pathname === '/api/announcements') return { news: [] };
  if (url.pathname === '/api/arena')
    return {
      open: true,
      canHost: who === 'teacher',
      official: false,
      points: 0,
      active: [],
      hosted: [],
      recent: [],
      review: [],
      topics: [],
      sets: [],
    };
  return undefined;
}
