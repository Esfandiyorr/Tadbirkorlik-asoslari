'use client';
import { useCallback, type ReactNode } from 'react';
import { Languages, Signal, Star, UserRound } from 'lucide-react';
import { useApp } from '../provider';
import { CourseArt } from '../topic-art';
import { tr } from '@/lib/points';
import { courseFile, type WorkLevel } from '@/lib/courses/draft';
import type { Course, Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 📚 16: o'qituvchi kurslarining umumiy qismlari — matn, muqova, til va daraja. */
export function useL() {
  const { lang } = useApp();
  return useCallback(
    (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
      tr(lang, uz, en, ru, key, vars),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [lang],
  );
}

export function useLevels() {
  const L = useL();
  const names: Record<WorkLevel, string> = {
    start: L('Boshlang‘ich', 'Beginner', 'Начальный', 'courses.beginner.text'),
    middle: L('O‘rta', 'Intermediate', 'Средний', 'courses.intermediate.text'),
    high: L('Yuqori', 'Advanced', 'Продвинутый', 'courses.advanced.text'),
  };
  return names;
}
export const LANG_NAME: Record<Lang, string> = {
  uz: 'O‘zbekcha',
  en: 'English',
  ru: 'Русский',
};

const LINK = /(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)])/g;
/** Qalin (**matn**) va havola. Boshqa hech narsa bajarilmaydi: HTML oddiy yozuv bo'lib chiqadi. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*)/g).flatMap((part, i) => {
    if (/^\*\*[^*\n]+\*\*$/.test(part)) return [<b key={i}>{part.slice(2, -2)}</b>];
    return part.split(LINK).map((x, k) =>
      k % 2 ? (
        <a key={i + '-' + k} href={x} target="_blank" rel="noopener noreferrer nofollow">
          {x}
        </a>
      ) : (
        x
      ),
    );
  });
}
/** Oddiy matn: bo'sh qator — yangi abzas, «# » — sarlavha, «- » — ro'yxat, «1. » — tartibli ro'yxat. */
export function RichText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let list: { kind: 'ul' | 'ol'; rows: string[] } | null = null,
    lines: string[] = [];
  const flush = () => {
    if (lines.length)
      out.push(
        <p key={out.length}>
          {lines.flatMap((l, i) => (i ? [<br key={'b' + i} />, ...inline(l)] : inline(l)))}
        </p>,
      );
    if (list) {
      const Tag = list.kind;
      out.push(
        <Tag key={out.length}>
          {list.rows.map((r, i) => (
            <li key={i}>{inline(r)}</li>
          ))}
        </Tag>,
      );
    }
    lines = [];
    list = null;
  };
  for (const raw of text.split('\n')) {
    const l = raw.trimEnd();
    const item = /^\s*(?:([-•*])|\d{1,3}[.)])\s+(.*)$/.exec(l);
    if (!l.trim()) flush();
    else if (/^#{1,3}\s/.test(l)) {
      flush();
      out.push(<h3 key={out.length}>{inline(l.replace(/^#+\s+/, ''))}</h3>);
    } else if (item) {
      const kind = item[1] ? 'ul' : 'ol';
      if (lines.length || (list && list.kind !== kind)) flush();
      list = list || { kind, rows: [] };
      list.rows.push(item[2]);
    } else {
      if (list) flush();
      lines.push(l);
    }
  }
  flush();
  return <div className="cx-text">{out}</div>;
}

/** Muqova: yuklangan rasm; bo'lmasa — kurs nomidan yasalgan rangli muqova. */
export function CourseCover({
  course,
  className = '',
}: {
  course: Pick<Course, 'id' | 'title' | 'illustration' | 'cover'>;
  className?: string;
}) {
  if (!course.cover)
    return <CourseArt id={course.id} title={course.title} kind={course.illustration} />;
  return (
    <span className={('cx-cover ' + className).trim()}>
      <img src={courseFile(course.cover)} alt="" loading="lazy" decoding="async" />
    </span>
  );
}

export function StarsText({ stars }: { stars?: { avg: number; count: number } }) {
  const L = useL();
  if (!stars?.count) return null;
  return (
    <span
      className="cx-stars"
      aria-label={L(
        'Baho: {avg} (5 dan), {count} ta fikr',
        'Rating: {avg} of 5, {count} reviews',
        'Оценка: {avg} из 5, отзывов: {count}',
        'courses.rating-5-reviews.aria',
        { avg: stars.avg, count: stars.count },
      )}
    >
      <Star size={14} aria-hidden="true" /> {stars.avg}
      <small>({stars.count})</small>
    </span>
  );
}
/** Muallif, til, daraja va baho — kurs kartasi va sahifasida. */
export function CourseFacts({ course }: { course: Course }) {
  const levels = useLevels();
  return (
    <span className="cx-facts">
      {course.author && (
        <span>
          <UserRound size={14} aria-hidden="true" /> {course.author}
        </span>
      )}
      {course.lang && (
        <span>
          <Languages size={14} aria-hidden="true" /> {LANG_NAME[course.lang]}
        </span>
      )}
      {course.level && (
        <span>
          <Signal size={14} aria-hidden="true" /> {levels[course.level]}
        </span>
      )}
      <StarsText stars={course.stars} />
    </span>
  );
}

export const fileSize = (n: number) =>
  n >= 1024 * 1024
    ? (n / 1024 / 1024).toFixed(1).replace('.0', '') + ' MB'
    : Math.max(1, Math.round(n / 1024)) + ' KB';
