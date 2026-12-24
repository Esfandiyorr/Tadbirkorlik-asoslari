'use client';
import { Check, Lock } from 'lucide-react';
import { useApp } from './provider';
import { navigate } from './nav';
import { accessOf, tr } from '@/lib/points';
import type { Course, Data, Lang, Lesson } from '@/lib/types';
import { Emo } from './emo';

/** Darsni ochish: yopiq mavzuga kiritmaydi, mehmonni kirishga yuboradi. */
export function useOpenLesson() {
  const { data, call, toast, setLogin, lang } = useApp();
  return async (l: Lesson) => {
    const d = data!;
    const access = accessOf(d, l.id);
    if (access?.state === 'locked') {
      toast(
        tr(
          lang,
          '🔒 Bu mavzu hali ochilmagan — o‘qituvchi darsda ochadi.',
          '🔒 This topic is not open yet — the teacher opens it in class.',
          '🔒 Эта тема ещё закрыта — преподаватель откроет её на занятии.',
          'topics.this-topic-not-open.message',
        ),
      );
      return;
    }
    // ⏳ tayyorlanayotgan dars — reja sahifasi; 📚 katalogdagi qo'shimcha fan bazada yo'q — «enroll» shart emas
    if (l.draft || d.courses.find((c) => c.id === l.courseId)?.extra)
      return navigate('lesson/' + l.id);
    if (d.mode === 'legacy' || d.limited) return navigate('lesson/' + l.id);
    if (!d.user) {
      if (d.mode === 'demo') navigate('login');
      else setLogin(true);
      return;
    }
    try {
      await call('enroll', { courseId: l.courseId });
      navigate('lesson/' + l.id);
    } catch (e) {
      toast((e as Error).message);
    }
  };
}

export const sortedLessons = (d: Data, courseId = d.courses?.find((c) => !c.extra)?.id) =>
  d.lessons
    .filter((l) => !courseId || l.courseId === courseId)
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id, undefined, { numeric: true }));

/* ============================== KURSLAR VA MAVZULAR ============================== */
/** 🔒 Yopiq fan belgisi: fan hali tayyorlanmoqda — faqat o'qituvchi va administrator ko'radi. */
/** Qo'shimcha fan belgisi: 🔒 hammaga yopiq yoki 💳 pullik (ruxsat bo'lsa — ✅ sizga ochiq). */
export function CourseChip({ course }: { course: Course }) {
  const { data, lang } = useApp();
  if (course.closed) return <ClosedCourseChip lang={lang} />;
  const open = data?.user?.role === 'admin' || data?.paid?.[course.id]?.ok;
  return open ? (
    <span className="course-paid-chip is-open">
      <Check size={12} />
      {tr(lang, 'Sizga ochiq', 'Open to you', 'Вам открыт', 'courses.open.text')}
    </span>
  ) : (
    <span className="course-paid-chip">
      <Emo e="💳" />{' '}
      {tr(lang, 'Pullik kurs', 'Paid course', 'Платный курс', 'courses.paid-course.text')}
    </span>
  );
}
export function ClosedCourseChip({ lang }: { lang: Lang }) {
  return (
    <span className="course-closed-chip">
      <Lock size={12} />
      {tr(
        lang,
        'Hammaga yopiq',
        'Closed to everyone',
        'Закрыт для всех',
        'courses.closed-everyone.text',
      )}
    </span>
  );
}
