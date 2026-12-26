'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Banknote,
  BookMarked,
  BookOpenCheck,
  Briefcase,
  ChartNoAxesColumn,
  Gamepad2,
  Globe2,
  IdCard,
  GraduationCap,
  LibraryBig,
  MessageCircleQuestion,
  PackageCheck,
  Target,
  TicketPercent,
  Timer,
  Trophy,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { openCourses } from './resume';
import { SiteVisual } from './site-content';
import type { AcademicBoard } from './avatars';
import { money } from '@/lib/commerce/money';
import { homeFacts, type HomeFact } from '@/lib/home-facts';
import { lessonHref } from '@/lib/lesson-questions';
import { tashDay } from '@/lib/commerce/time';
import { dayText, durationText, num, tr } from '@/lib/points';
import { isPlayApp } from '@/lib/play-app';
import { STAGE_LABEL } from '@/lib/services';
import { visualPath } from '@/lib/site-visuals';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 📊 Bosh sahifadagi ko'rsatkichlar: qaysi biri chiqishini lib/home-facts.ts tanlaydi (kurslar soni, buyurtma va
   hokazoga qarab), bu yerda — yozuvi va ko'rinishi. Har biri havola: bosilsa o'sha bo'lim ochiladi.
   Ma'lumot kelguncha joyi bo'sh turadi (sahifa sakramaydi); kelmasa — «Ma'lumot olinmadi» va «Qayta urinish». */
const ICONS: Record<HomeFact['kind'], LucideIcon> = {
  points: Award,
  rank: Trophy,
  read: BookOpenCheck,
  stop: GraduationCap,
  mine: GraduationCap,
  time: Timer,
  earning: Target,
  questions: MessageCircleQuestion,
  usage: ChartNoAxesColumn,
  learners: UsersRound,
  share: Banknote,
  bonus: TicketPercent,
  grant: Globe2,
  passport: IdCard,
  order: PackageCheck,
  book: BookMarked,
  arena: Gamepad2,
  start: GraduationCap,
  library: LibraryBig,
  services: Briefcase,
};
type View = {
  value: string;
  /** qiymat yonidagi kichik yozuv (asl dizayn) */
  unit?: string;
  label: string;
  of?: string;
  href: string;
  /** qiymat — so'z (raqam emas): kichikroq yoziladi */
  word?: boolean;
  /** asl dizayndagi belgi: rasm kaliti va emoji */
  icon: [string, string];
};

function view(f: HomeFact, lang: Lang, card: boolean): View {
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  // uzun ro'yxat qisqaradi: birinchi ikkitasi va qolganlari soni
  const names = (titles: string[]) =>
    titles.slice(0, 2).join(', ') +
    (titles.length > 2
      ? ' ' +
        L('va yana {n} ta', 'and {n} more', 'и ещё {n}', 'home.fact-more.text', {
          n: titles.length - 2,
        })
      : '');
  const pieces = (n: number) => L('{n} ta', '{n}', '{n}', 'home.fact-count.text', { n });
  switch (f.kind) {
    case 'points':
      return {
        value: num(f.value),
        label: card
          ? L('Umumiy ball', 'Total points', 'Общий балл', 'home.total-points.text')
          : L('Umumiy ball', 'Total points', 'Общий балл', 'home.total-points.label'),
        of: f.place
          ? L(
              '{group} guruhida {place}-o‘rin',
              '#{place} in group {group}',
              '{place}-е место в группе {group}',
              'home.fact-place.text',
              { group: f.group || '', place: f.place },
            )
          : card
            ? undefined
            : L('Barcha kurslar', 'All courses', 'Все курсы', 'home.all-courses.text'),
        href: 'course/' + f.course,
        icon: ['points', '🏅'],
      };
    case 'rank':
      return {
        value: L('{place}-o‘rin', '#{place}', '{place}-е место', 'home.orin.text', {
          place: f.place,
        }),
        label: L('Guruh reytingi', 'Group rank', 'Место в группе', 'home.group-rank.label'),
        of: L('{group} guruhi', 'Group {group}', 'Группа {group}', 'home.group.text', {
          group: f.group,
        }),
        href: 'ranking',
        icon: ['rank', '🏆'],
      };
    case 'read':
      return {
        value: card ? String(f.read) : `${f.read}/${f.total}`,
        unit: card ? ` / ${f.total}` : undefined,
        label: card
          ? L('O‘qilgan mavzular', 'Topics read', 'Прочитано тем', 'home.topics-read.text')
          : L('O‘qilgan mavzu', 'Topics read', 'Прочитано тем', 'home.topics-read.label'),
        of: card && f.only ? undefined : f.title,
        href: 'course/' + f.course,
        icon: ['reading', '📖'],
      };
    case 'stop':
      return f.place
        ? {
            value: `${f.place.topic}/${f.total}`,
            label: L(
              'To‘xtagan mavzuingiz',
              'Topic you are on',
              'Вы на теме',
              'home.fact-stop.label',
            ),
            of: f.title,
            href: lessonHref(f.place.lesson, f.place.slide),
            icon: ['course', '🎓'],
          }
        : {
            value: pieces(f.total),
            label: L(
              'Kursingizdagi mavzular',
              'Topics in your course',
              'Тем в вашем курсе',
              'home.fact-owned.label',
            ),
            of: f.title,
            href: 'course/' + f.course,
            icon: ['course', '🎓'],
          };
    case 'mine':
      return {
        value: pieces(f.n),
        label: L('Kurslarim', 'My courses', 'Мои курсы', 'home.fact-mine.label'),
        of: L('Yana: {titles}', 'Also: {titles}', 'Ещё: {titles}', 'home.fact-also.text', {
          titles: names(f.titles),
        }),
        href: 'courses',
        icon: ['course', '🎓'],
      };
    case 'time':
      return {
        value: durationText(f.seconds, lang),
        label: L('O‘qish vaqti', 'Reading time', 'Время чтения', 'home.reading-time.text'),
        href: 'course/' + f.course,
        word: true,
        icon: ['time', '⏱️'],
      };
    case 'earning':
      return {
        value: String(f.n),
        unit: ' ' + L('mavzu', 'topics', 'тем', 'home.topics-2.text'),
        label: L(
          'Ball beriladigan',
          'Earning points now',
          'Сейчас с баллами',
          'home.earning-points-now.text',
        ),
        href: 'course/' + f.course,
        icon: ['scoring', '🎯'],
      };
    case 'questions':
      return {
        value: pieces(f.n),
        label: L(
          'Javob kutayotgan savol',
          'Questions to answer',
          'Вопросы ждут ответа',
          'home.fact-questions.label',
        ),
        of: L('Darslardan kelgan', 'From lessons', 'Из уроков', 'home.fact-questions.text'),
        href: 'savollar',
        icon: ['questions', '💬'],
      };
    case 'learners':
      return {
        value: num(f.n),
        label: L('O‘quvchilaringiz', 'Your learners', 'Ваши ученики', 'home.learners.label'),
        of: L('{n} ta kursda', 'In {n} courses', 'Курсов: {n}', 'home.in-courses.text', {
          n: f.courses,
        }),
        href: 'muharrir',
        icon: ['course', '🎓'],
      };
    case 'share':
      return {
        value: money(f.sum, lang),
        word: true,
        label: L(
          'Yechish mumkin',
          'Available to withdraw',
          'Можно вывести',
          'home.available-withdraw.label',
        ),
        of: L('Ulushingiz', 'Your share', 'Ваша доля', 'home.share.text'),
        href: 'daromad/yechish',
        icon: ['points', '💸'],
      };
    case 'bonus':
      return {
        value: '−' + String(f.percent).replace('.', ',') + '%',
        label: L(
          'Tayyor chegirmangiz',
          'Your discount is ready',
          'Ваша скидка готова',
          'home.discount-ready.label',
        ),
        of: L('{day} gacha', 'Until {day}', 'До {day}', 'home.until-2.text', {
          day: dayText(tashDay(f.until), lang),
        }),
        href: 'taklif',
        icon: ['discount', '🏷️'],
      };
    case 'grant':
      return {
        value: f.days
          ? L('{n} kun', '{n} days', '{n} дн.', 'home.fact-days.text', { n: f.days })
          : L('Bugun', 'Today', 'Сегодня', 'home.fact-today.text'),
        word: !f.days,
        label: L(
          'Grant muddatigacha',
          'Until the grant deadline',
          'До срока гранта',
          'home.fact-grant.label',
        ),
        of: f.title,
        href: 'grantlar/' + f.id,
        icon: ['grants', '🌍'],
      };
    case 'passport':
      return {
        value: f.percent + '%',
        label: L(
          'Pasportingiz to‘ldirilgan',
          'Your passport is filled in',
          'Паспорт достижений заполнен',
          'home.fact-passport.label',
        ),
        of: L(
          'Yutuqlar pasporti va CV',
          'Achievement passport and CV',
          'Паспорт достижений и CV',
          'home.fact-passport.text',
        ),
        href: 'pasport',
        icon: ['passport', '🪪'],
      };
    case 'usage':
      return {
        value: Math.round((f.done / f.started) * 100) + '%',
        label: L(
          'Boshlagan ishini tugatgan',
          'Finished what they started',
          'Завершили начатое',
          'home.fact-usage.label',
        ),
        of: L(
          '7 kunda {started} tadan {done} tasi',
          '{done} of {started} in 7 days',
          '{done} из {started} за 7 дней',
          'home.fact-usage.text',
          { done: num(f.done), started: num(f.started) },
        ),
        href: 'ishlar/foydalanish',
        icon: ['usage', '📈'],
      };
    case 'order': {
      const more =
        f.n > 1
          ? ' ' +
            L('va yana {n} ta', 'and {n} more', 'и ещё {n}', 'home.fact-more.text', { n: f.n - 1 })
          : '';
      // muddati belgilangan va hali o'tmagan ish — necha kun qolgani; qolgan hollarda bosqichi
      const timed = f.stage !== 'review' && f.days !== undefined && f.days >= 0;
      return {
        value: !timed
          ? tr(lang, ...STAGE_LABEL[f.stage])
          : f.days
            ? L('{n} kun', '{n} days', '{n} дн.', 'home.fact-days.text', { n: f.days! })
            : L('Bugun', 'Today', 'Сегодня', 'home.fact-today.text'),
        label: timed
          ? L('Buyurtma muddati', 'Order deadline', 'Срок заказа', 'home.fact-due.label')
          : L('Buyurtmangiz', 'Your order', 'Ваш заказ', 'home.fact-order.label'),
        of: f.title + more,
        href: 'services/mine',
        word: !timed || !f.days,
        icon: ['order', '💼'],
      };
    }
    case 'book':
      return {
        value: f.percent + '%',
        label: L(
          'O‘qiyotgan kitobingiz',
          'Book you are reading',
          'Вы читаете книгу',
          'home.fact-book.label',
        ),
        of: f.title,
        href: 'library/read/' + f.id,
        icon: ['book', '📕'],
      };
    case 'arena':
      return {
        value: num(f.points),
        label: L('Arena bali', 'Arena points', 'Баллы Арены', 'home.fact-arena.label'),
        of: L(
          'Bahoga qo‘shilmaydi',
          'Not part of grades',
          'Не входит в оценки',
          'home.fact-arena.text',
        ),
        href: 'arena',
        icon: ['arena', '🎮'],
      };
    case 'start': {
      const [first] = f.courses;
      return f.courses.length === 1
        ? {
            value: pieces(first.topics),
            label: L(
              'Mavzu o‘qish mumkin',
              'Topics to read',
              'Тем можно изучить',
              'home.fact-start.label',
            ),
            of: first.title,
            href: 'course/' + first.id,
            icon: ['course', '🎓'],
          }
        : {
            value: pieces(f.courses.length),
            label: L(
              'Kurs boshlash mumkin',
              'Courses to start',
              'Курсы, которые можно начать',
              'home.fact-courses.label',
            ),
            of: names(f.courses.map((c) => c.title)),
            href: 'courses',
            icon: ['course', '🎓'],
          };
    }
    case 'library':
      return {
        value: pieces(f.n),
        label: L(
          'Kitob va qo‘llanma',
          'Books and guides',
          'Книги и пособия',
          'home.fact-library.label',
        ),
        of: L('Kutubxonada', 'In the library', 'В библиотеке', 'home.fact-library.text'),
        href: 'library',
        icon: ['library', '📚'],
      };
    case 'services':
      return {
        value: pieces(f.n),
        label: L('Xizmat turi', 'Services available', 'Видов услуг', 'home.fact-services.label'),
        of: L(
          'Buyurtma berish mumkin',
          'Open for orders',
          'Можно заказать',
          'home.fact-services.text',
        ),
        href: 'services',
        icon: ['services', '💼'],
      };
  }
}

/** Joriy odam uchun ko'rsatkichlar. board berilsa (Daftar) — guruhdagi o'rni ham. */
function useFacts(max: number, study: boolean, board?: AcademicBoard, ranking = false) {
  const { data } = useApp();
  const { feed, failed, reload } = useLearnFeed();
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  const d = data!,
    u = d.user!;
  const place =
    board && ranking
      ? board.rows
          .filter((r) => r.classId === u.classId)
          .sort((a, b) => (b.academicPoints || 0) - (a.academicPoints || 0))
          .findIndex((r) => r.id === u.id) + 1
      : 0;
  const facts = useMemo(
    () =>
      homeFacts({
        d,
        max,
        study,
        places: feed?.resume?.by,
        mine: feed?.mine,
        waiting: feed?.ask?.waiting,
        rank: place ? { place, group: u.classId || '' } : null,
        waitRank: ranking && !!board?.loading,
        open: openCourses(d, true).map((x) => ({
          id: x.course.id,
          title: x.course.title,
          topics: x.count,
        })),
        servicesOn: !!d.servicesShown && !play && !u.closed?.includes('services'),
        now: Date.now(),
      }),
    [d, u, max, study, feed, place, ranking, board?.loading, play],
  );
  // o'z ma'lumoti hali kelmagan: joy vaqtincha boshqa narsa bilan to'ldirilmaydi (keyin sakramasin)
  const waiting = !feed && !failed;
  return {
    facts: waiting ? facts.filter((f) => f.kind !== 'start') : facts,
    waiting,
    failed: !feed && failed,
    reload,
  };
}

function Retry({ reload }: { reload: () => void }) {
  const { lang } = useApp();
  return (
    <button type="button" className="facts-retry" onClick={() => reload()}>
      {tr(lang, 'Qayta urinish', 'Try again', 'Повторить', 'home.fact-retry.button')}
    </button>
  );
}
const useFailedText = () =>
  tr(
    useApp().lang,
    'Ma’lumot olinmadi',
    'Could not load',
    'Не удалось загрузить',
    'home.fact-failed.error',
  );

/** «Daftar»: salomlashuv ostidagi 3 ta joy. */
export function DaftarFacts({ board, ranking }: { board: AcademicBoard; ranking: boolean }) {
  const { lang } = useApp();
  const { facts, waiting, failed, reload } = useFacts(3, false, board, ranking);
  const trouble = useFailedText();
  return (
    <dl className="dh-stats" aria-busy={waiting || undefined}>
      {facts.map((f) => {
        const v = view(f, lang, false);
        const key = f.kind === 'read' || f.kind === 'stop' ? f.kind + f.course : f.kind;
        return (
          <div key={key} className={'dh-stat is-' + f.kind}>
            <dt>
              <a href={'#' + v.href}>{v.label}</a>
              {v.of && <small>{v.of}</small>}
            </dt>
            <dd className={v.word ? 'is-word' : undefined}>
              {v.value}
              {v.unit}
            </dd>
          </div>
        );
      })}
      {failed && facts.length < 3 && (
        <div className="dh-stat is-failed" role="alert">
          <dt>{trouble}</dt>
          <dd>
            <Retry reload={reload} />
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Asl dizayn: ko'rsatkich kartalari. */
export function FactCards() {
  const { lang } = useApp();
  const { facts, waiting, failed, reload } = useFacts(4, true);
  const trouble = useFailedText();
  return (
    <section className="stats-grid" aria-busy={waiting || undefined}>
      {facts.map((f) => {
        const v = view(f, lang, true),
          Icon = ICONS[f.kind];
        const key = f.kind === 'read' || f.kind === 'stop' ? f.kind + f.course : f.kind;
        return (
          <a key={key} className={'stat-card is-' + f.kind} href={'#' + v.href}>
            <SiteVisual
              className="stat-emoji"
              imageKey={visualPath('home', v.icon[0])}
              icon={v.icon[1]}
            >
              <Icon size={22} />
            </SiteVisual>
            <div>
              <small>{v.label}</small>
              <strong className={v.word ? 'stat-text' : undefined}>
                {v.value}
                {v.unit && <em>{v.unit}</em>}
              </strong>
              {v.of && <span className="stat-of">{v.of}</span>}
            </div>
          </a>
        );
      })}
      {failed && facts.length < 4 && (
        <div className="stat-card is-failed" role="alert">
          <div>
            <small>{trouble}</small>
            <Retry reload={reload} />
          </div>
        </div>
      )}
    </section>
  );
}
