import { course, extraCourses, extraLessons, lessons } from './seed';
import type { AboutCourse } from '@/components/info-pages';

/** «Loyiha haqida» sahifasidagi kurslar: katalogdan, hammaga ochiq bo'lganlari va tayyor mavzulari soni. */
export function aboutCourses(): AboutCourse[] {
  return [course, ...extraCourses]
    .filter((c) => c.published && !c.closed)
    .map((c) => ({
      id: c.id,
      title: c.title,
      topics: [...lessons, ...extraLessons].filter(
        (l) => l.courseId === c.id && l.published && !l.draft && !l.exam,
      ).length,
    }))
    .filter((c) => c.topics > 0);
}
