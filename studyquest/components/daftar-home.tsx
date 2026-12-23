'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, ChevronDown } from 'lucide-react';
import { useApp } from './provider';
import { useSkin } from './skin';
import { NewsItemReader, useNews, type NewsItem } from './announcements';
import type { ReminderCard } from './home-reminders';
import { learnCards, useLearnFeed } from './learn-feed';
import { MistakesCard, mistakesCards } from './mistakes';
import { openCourses, ResumeCard, useResume } from './resume';
import { lessonHref } from '@/lib/lesson-questions';
import { homeReminders, todayLabel } from './home-banner';
import { useAcademicBoard } from './avatars';
import { DaftarHero, ArtPicture } from './home-art';
import { Wordmark } from './cms/brand';
import { Arranged, HomeOrders, HomeTop, useArrangement } from './cms/home';
import { CmsSlot } from './cms/picture';
import { visualSlot } from '@/lib/cms/slots';
import { isPlayApp } from '@/lib/play-app';
import { accessOf, courseTotals, num, tr } from '@/lib/points';
import { sectionArt } from '@/lib/illustrations';
import { levelRank } from '@/lib/announce';
import type { Lesson } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 📓 «Daftar» dizaynidagi bosh sahifa — faqat kunlik ishlar oynasi: sana, «Salom, {ism}!», bugungi vazifalar soni
   va eng yaqin muddat, bitta asosiy tugma («Bugungi ishlar»), kichik «Darsga qaytish» havolasi, ko'pi bilan 3 ta
   ko'rsatkich (qaysi guruh yoki kursga tegishli ekani yozilgan), «Bugungi ishlar» va «E'lonlar», keyin tezkor
   havolalar. Kursga oid batafsil ma'lumot faqat «Kurslar» sahifasida. Hamma ma'lumot — haqiqiy (o'ylab topilmagan).
   O'ngdagi rasm — components/home-art.tsx (bosib turib o'ngga surish, tanlov hisobga saqlanadi). */

const navigate = (view: string) => (location.hash = view);
/** Kirish animatsiyasi (salom, rasm, ko'rsatkichlar) sahifa ochilganda bir marta; qaytib kelganda takrorlanmaydi. */
let entered = false;

export function DaftarHome({
  lessons,
  open,
  courses,
  tips,
}: {
  lessons: Lesson[];
  open: (l: Lesson) => void;
  /** 10.3: bo'limlar tartibi belgilangan dizaynda chiqadigan qo'shimcha bo'limlar */
  courses: ReactNode;
  tips: ReactNode;
}) {
  const { data, lang } = useApp();
  const order = useArrangement();
  const [enter] = useState(() => !entered);
  useEffect(() => {
    entered = true;
  }, []);
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const d = data!,
    u = d.user!;
  const { data: news, now } = useNews();
  const n = now();
  const { feed } = useLearnFeed();
  // ▶️ 08: «Davom etish» — oxirgi o'qilgan kurs, mavzu va slayd (bo'lim yoqilgan bo'lsa); hali boshlamaganga —
  // ochiq kurs tavsiyasi
  const { open: resumeOn, place: spot } = useResume();
  const rec = resumeOn && !spot ? openCourses(d)[0] : undefined;
  const resumeCard: ReminderCard[] = spot
    ? [
        {
          key: 'resume',
          at: 0,
          kind: 'resume',
          title: L(
            '{topic}-mavzu «{lessonTitle}», {slide}-slayd',
            'Topic {topic} “{lessonTitle}”, slide {slide}',
            'Тема {topic} «{lessonTitle}», слайд {slide}',
            'home.topic-slide.label',
            { topic: spot.topic, lessonTitle: spot.lessonTitle, slide: spot.slide + 1 },
          ),
          go: () => {
            location.hash = lessonHref(spot.lesson, spot.slide);
          },
        },
      ]
    : rec
      ? [
          {
            key: 'resume-start',
            at: 0,
            kind: 'resume',
            title: L(
              'Boshlash: {title} ({count} ta mavzu)',
              'Start: {title} ({count} topics)',
              'Начать: {title} (тем: {count})',
              'home.start-topics.label',
              { title: rec.course.title, count: rec.count },
            ),
            go: () => {
              location.hash = rec.first ? 'lesson/' + rec.first.id : 'course/' + rec.course.id;
            },
          },
        ]
      : [];
  const items = [
    ...resumeCard,
    ...mistakesCards(feed, lang),
    ...learnCards(feed, u.role, lang),
    ...homeReminders(d, lessons, news?.live || null, news?.reminders, lang, open, n),
  ];
  const plans = items.filter(
    (x) => x.kind !== 'note' && x.kind !== 'reply' && x.kind !== 'resume' && x.kind !== 'practice',
  );
  const nearest = plans[0];
  const first =
    (u.name || '').trim().split(/\s+/)[0] || L('do‘st', 'friend', 'друг', 'home.friend.text');
  const totals = courseTotals(d);
  const shut = u.closed || [];
  const university = u.learnerType !== 'independent' && !!u.classId;
  const ranking = university && !shut.includes('ranking');
  const board = useAcademicBoard(ranking);
  const mates = board.rows
    .filter((r) => r.classId === u.classId)
    .sort((a, b) => (b.academicPoints || 0) - (a.academicPoints || 0));
  const place = mates.findIndex((r) => r.id === u.id) + 1;
  const course = d.courses.find((c) => !c.extra) || d.courses[0];
  const readCount = u.readingHistory
    ? totals.read
    : (d.progress || []).filter((p) => p.completed).length;
  const resume = lessons.find((l) => {
    const a = accessOf(d, l.id);
    return a && a.state !== 'locked' && u.readingHistory?.[l.id]?.status !== 'read';
  });
  const stats: { key: string; value: string; label: string; of: string }[] = [
    {
      key: 'points',
      value: num(u.academicPoints ?? totals.points),
      label: L('Umumiy ball', 'Total points', 'Общий балл', 'home.total-points.label'),
      of: L('Barcha kurslar', 'All courses', 'Все курсы', 'home.all-courses.text'),
    },
    ...(ranking && place
      ? [
          {
            key: 'rank',
            value: L('{place}-o‘rin', '#{place}', '{place}-е место', 'home.orin.text', { place }),
            label: L('Guruh reytingi', 'Group rank', 'Место в группе', 'home.group-rank.label'),
            of: L('{group} guruhi', 'Group {group}', 'Группа {group}', 'home.group.text', {
              group: u.classId,
            }),
          },
        ]
      : []),
    {
      key: 'read',
      value: `${readCount}/${lessons.length}`,
      label: L('O‘qilgan mavzu', 'Topics read', 'Прочитано тем', 'home.topics-read.label'),
      of: course?.title || '',
    },
  ].slice(0, 3);
  const lead = items.length
    ? L(
        'Bugun {count} ta vazifangiz bor.',
        'Tasks for today: {count}.',
        'Сегодня задач: {count}.',
        'home.tasks-for-today.text',
        { count: items.length },
      )
    : L(
        'Bugun shoshilinch vazifa yo‘q.',
        'Nothing urgent today.',
        'Сегодня срочных задач нет.',
        'home.nothing-urgent-today.text',
      );
  const near = nearest
    ? L(
        'Eng yaqini: {title} — {when}.',
        'Next: {title} — {when}.',
        'Ближайшее: {title} — {when}.',
        'home.next-2.text',
        { title: nearest.title, when: nearest.when },
      )
    : '';
  const [reading, setReading] = useState<NewsItem | null>(null);
  const latest = (news?.news || [])
    .slice()
    .sort((a, b) => levelRank(b.level) - levelRank(a.level) || b.at - a.at)
    .slice(0, 4);
  const hello = (
    <div className="dh-hero-text">
      <p className="dh-date">{todayLabel(lang, n)}</p>
      <h1 id="dh-hello" className="dh-hello">
        {L('Salom', 'Hello', 'Привет', 'home.hello.title')},{' '}
        <span className="dh-name">{first}</span>!
      </h1>
      <p className="dh-lead">
        {lead} {near && <span className="dh-near">{near}</span>}
      </p>
      <div className="dh-actions">
        <a
          className="dh-primary"
          href="#bugungi-ishlar"
          onClick={(e) => scrollTo(e, 'bugungi-ishlar')}
        >
          {L('Bugungi ishlar', 'Today’s tasks', 'Задачи на сегодня', 'home.todays-tasks.label')}{' '}
          <ArrowRight size={18} aria-hidden="true" />
        </a>
        {spot ? (
          <a className="dh-link" href={'#' + lessonHref(spot.lesson, spot.slide)}>
            {L('Davom etish', 'Continue', 'Продолжить', 'home.continue.label')}
          </a>
        ) : resume ? (
          <button type="button" className="dh-link" onClick={() => open(resume)}>
            {L(
              'Darsga qaytish',
              'Back to the lesson',
              'Вернуться к уроку',
              'home.back-lesson.button',
            )}
          </button>
        ) : (
          <a className="dh-link" href={course ? '#course/' + course.id : '#courses'}>
            {L('Kurslar', 'Courses', 'Курсы', 'home.courses-3.label')}
          </a>
        )}
      </div>
    </div>
  );
  const numbers = (
    <dl className="dh-stats">
      {stats.map((s) => (
        <div key={s.key} className={'dh-stat is-' + s.key}>
          <dt>
            {s.label}
            <small>{s.of}</small>
          </dt>
          <dd>{s.value}</dd>
        </div>
      ))}
    </dl>
  );
  const today = (list: ReminderCard[]) => (
    <section className="dh-card" id="bugungi-ishlar" aria-labelledby="dh-tasks-title" tabIndex={-1}>
      <header>
        <h2 id="dh-tasks-title">
          {L('Bugungi ishlar', 'Today’s tasks', 'Задачи на сегодня', 'home.todays-tasks.title')}
        </h2>
        <span className="dh-count">
          {L('{count} ta', '{count}', '{count}', 'home.ta.text', { count: list.length })}
        </span>
      </header>
      {list.length ? (
        <ul className="dh-tasks">
          {list.map((x) => (
            <TaskRow key={x.key} item={x} />
          ))}
        </ul>
      ) : (
        <p className="dh-empty">
          {L(
            'Bugun muddati tugaydigan ish yo‘q. Xohlasangiz, keyingi mavzuni o‘qing.',
            'Nothing is due today. You can read the next topic.',
            'Сегодня сроков нет. Можно прочитать следующую тему.',
            'home.nothing-due-today-can.empty',
          )}
        </p>
      )}
    </section>
  );
  const announcements = (
    <section className="dh-card dh-news" aria-labelledby="dh-news-title">
      <header>
        <h2 id="dh-news-title">
          {L('E’lonlar', 'Announcements', 'Объявления', 'home.announcements.title')}
        </h2>
      </header>
      {latest.length ? (
        <ul className="dh-news-list">
          {latest.map((x) => {
            const body = (
              <>
                <span className={'dh-dot is-' + (x.level || 'info')} aria-hidden="true" />
                <span className="dh-news-text">
                  {!!levelRank(x.level) && (
                    <em className={'news-level is-' + x.level}>
                      {x.level === 'urgent'
                        ? L('Shoshilinch', 'Urgent', 'Срочно', 'home.urgent.text')
                        : L('Muhim', 'Important', 'Важно', 'home.important.text')}
                    </em>
                  )}
                  <b>{x.h || x.t}</b>
                  {x.h && <small>{x.t}</small>}
                  <time dateTime={new Date(x.at).toISOString()}>{shortDate(x.at)}</time>
                </span>
              </>
            );
            return (
              <li key={x.id}>
                <button type="button" aria-haspopup="dialog" onClick={() => setReading(x)}>
                  {body}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="dh-empty">
          {L(
            'Hozircha e’lon yo‘q.',
            'No announcements yet.',
            'Пока объявлений нет.',
            'home.no-announcements-yet.empty',
          )}
        </p>
      )}
    </section>
  );
  const reader = reading && <NewsItemReader item={reading} onClose={() => setReading(null)} />;
  // 🧩 10.3: dizaynda bo'limlar tartibi belgilangan bo'lsa — aytilgan tartibda
  if (order) {
    const kind = (...k: ReminderCard['kind'][]) => items.filter((x) => k.includes(x.kind));
    const notes = kind('note', 'reply', 'news');
    return (
      <div className={'daftar-home' + (enter ? ' dh-enter' : '')}>
        <HomeTop />
        <Arranged
          order={order}
          row={{
            greeting: 'hero',
            hero: 'hero',
            today: 'cards',
            news: 'cards',
            reminders: 'cards',
            orders: 'cards',
            services: 'links',
            library: 'links',
            arena: 'links',
          }}
          blocks={{
            greeting: hello,
            hero: <DaftarHero />,
            today: today(
              items.filter(
                (x) => !['note', 'reply', 'news', 'resume', 'practice'].includes(x.kind),
              ),
            ),
            continue: (
              <>
                <ResumeCard />
                <MistakesCard />
              </>
            ),
            reminders: notes.length ? (
              <section className="dh-card">
                <header>
                  <h2>
                    {L('Eslatmalar', 'Reminders', 'Напоминания', 'home.daftar-reminders.title')}
                  </h2>
                </header>
                <ul className="dh-tasks">
                  {notes.map((x) => (
                    <TaskRow key={x.key} item={x} />
                  ))}
                </ul>
              </section>
            ) : null,
            news: announcements,
            points: numbers,
            courses,
            services: <DaftarLinks only="services" />,
            library: <DaftarLinks only="library" />,
            arena: <DaftarLinks only="arena" />,
            tips,
            orders: <HomeOrders />,
          }}
        />
        {reader}
      </div>
    );
  }
  return (
    <div className={'daftar-home' + (enter ? ' dh-enter' : '')}>
      <HomeTop />
      <section className="dh-hero" aria-labelledby="dh-hello">
        {hello}
        <DaftarHero />
        {numbers}
      </section>
      <div className="dh-grid">
        {today(items)}
        {announcements}
      </div>
      <DaftarLinks />
      {reader}
    </div>
  );
}

function scrollTo(e: { preventDefault: () => void }, id: string) {
  e.preventDefault();
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  el.focus({ preventScroll: true });
}
const shortDate = (t: number) =>
  new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
  }).format(t);

function TaskRow({ item }: { item: ReminderCard }) {
  const { lang } = useApp();
  const kind = {
    topic: tr(lang, 'Mavzu testi', 'Topic test', 'Тест по теме', 'home.topic-test.text'),
    quiz: tr(lang, 'Jonli test', 'Live quiz', 'Живой тест', 'home.live-quiz.text'),
    yz: tr(lang, 'Tez yozish', 'Typing race', 'Скоропечать', 'home.typing-race.text'),
    race: tr(lang, 'Poyga', 'Race', 'Гонка', 'home.race.text'),
    note: tr(lang, 'Eslatma', 'Reminder', 'Напоминание', 'home.reminder.text'),
    reply: tr(lang, 'Savol-javob', 'Questions', 'Вопросы', 'home.questions.text'),
    resume: tr(lang, 'Davom etish', 'Continue', 'Продолжить', 'home.continue-2.text'),
    practice: tr(lang, 'Mashq', 'Practice', 'Практика', 'home.practice.text'),
    news: tr(lang, 'E’lon', 'News', 'Объявление', 'home.news.text'),
  }[item.kind];
  // ochiq kurs tavsiyasi (hali boshlamagan foydalanuvchiga)
  const label =
    item.key === 'resume-start'
      ? tr(lang, 'Tavsiya', 'Suggested', 'Рекомендуем', 'home.suggested.text')
      : kind;
  const inner = (
    <>
      <span className="dh-time">{item.when || '•'}</span>
      <span className="dh-task-text">
        <b>{item.title}</b>
        <small>{label}</small>
      </span>
      {item.go && <ArrowUpRight size={18} aria-hidden="true" />}
    </>
  );
  return (
    <li>
      {item.go ? (
        <button type="button" className="dh-task" onClick={item.go}>
          {inner}
        </button>
      ) : (
        <div className="dh-task">{inner}</div>
      )}
    </li>
  );
}

/** Tezkor havolalar: bo'lim rasmlari dizaynniki (administrator tahrirlash rejimida almashtiradi). */
function DaftarLinks({ only }: { only?: string }) {
  const { data, lang } = useApp();
  const { def, view } = useSkin();
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  if (!def) return null;
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const shut = data?.user?.closed || [];
  const main = data?.courses.find((c) => !c.extra)?.id;
  const items = view?.art?.items || [];
  const u = data?.user;
  const ranking =
    !!u && u.learnerType !== 'independent' && !!u.classId && !shut.includes('ranking');
  const links = [
    {
      id: 'courses',
      href: main ? 'course/' + main : 'courses',
      slot: 'courses',
      name: L('Kurslar', 'Courses', 'Курсы', 'home.courses-4.label'),
      hint: L('Mavzular va testlar', 'Topics and tests', 'Темы и тесты', 'home.topics-tests.text'),
      closed: shut.includes('lessons'),
    },
    {
      id: 'library',
      href: 'library',
      slot: 'library',
      name: L('Kutubxona', 'Library', 'Библиотека', 'home.library.label'),
      hint: L(
        'Qo‘llanma va namunalar',
        'Guides and templates',
        'Пособия и шаблоны',
        'home.guides-templates-2.text',
      ),
      closed: shut.includes('library'),
    },
    {
      id: 'services',
      href: 'services',
      slot: 'services',
      name: L('Xizmatlar', 'Services', 'Услуги', 'home.services.label'),
      hint: L(
        'Taqdimot, dizayn, tarjima',
        'Slides, design, translation',
        'Слайды, дизайн, перевод',
        'home.slides-design-translation-2.text',
      ),
      closed: play || !data?.servicesShown || shut.includes('services'),
    },
    {
      id: 'arena',
      href: 'arena',
      slot: 'arena',
      name: L('Arena', 'Arena', 'Арена', 'home.arena-2.label'),
      hint: L(
        'Jonli test va jamoaviy poyga',
        'Live quiz and team race',
        'Живой тест и командная гонка',
        'home.live-quiz-team-race-2.text',
      ),
      closed: shut.includes('arena'),
    },
    {
      id: 'team',
      href: 'ranking',
      slot: 'team',
      name: L(
        'Birga o‘rganish',
        'Learning together',
        'Учимся вместе',
        'home.learning-together.label',
      ),
      hint: L('Guruh reytingi', 'Group ranking', 'Рейтинг группы', 'home.group-ranking.text'),
      closed: !ranking,
    },
  ].filter((x) => !x.closed && (!only || x.id === only));
  if (only && !links.length) return null;
  return (
    <section className="dh-links" aria-labelledby={only ? undefined : 'dh-links-title'}>
      {!only && (
        <h2 id="dh-links-title">
          {L('Tezkor havolalar', 'Quick links', 'Быстрые ссылки', 'home.quick-links.title')}
        </h2>
      )}
      <nav>
        {links.map((x) => (
          <a key={x.id} href={'#' + x.href} className={'dh-link-card is-' + x.id}>
            <span className="dh-link-pic">
              <LinkPicture slot={x.slot} item={sectionArt(items, def.key, x.slot)} />
            </span>
            <span className="dh-link-text">
              <b>{x.name}</b>
              <small>{x.hint}</small>
            </span>
            <ArrowUpRight size={18} aria-hidden="true" />
          </a>
        ))}
      </nav>
    </section>
  );
}

/** Menyu tepada (components/menu-place.tsx): UniStay belgisi, asosiy bo'limlar, «Yana» va «Kabinet» — hamma dizaynda. */
export function DaftarNav({
  links,
  active,
  cabinet,
  cabinetHref = '#profile',
  more,
  tools,
}: {
  links: { id: string; label: string }[];
  active: string;
  cabinet: string;
  cabinetHref?: string;
  /** «Yana» tugmasi yozuvi */
  more: string;
  /** savollar va xodim bo'limlari (yon menyudagi bilan bir xil) */
  tools: ReactNode;
}) {
  const nav = useRef<HTMLElement>(null),
    ruler = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDivElement>(null);
  // qatorga nechta havola sig'adi: qolgani «Yana» ichida (til, kenglik yoki bo'limlar soni o'zgarsa qayta hisoblanadi)
  const [fit, setFit] = useState(links.length),
    [open, setOpen] = useState(false);
  const names = links.map((l) => l.label).join('|');
  useLayoutEffect(() => {
    const el = nav.current,
      row = ruler.current;
    if (!el || !row) return;
    const measure = () => {
      const width = el.clientWidth;
      if (!width) return; // telefonda bu menyu ko'rinmaydi
      const gap = 4,
        sizes = Array.from(row.children, (x) => x.getBoundingClientRect().width + gap),
        button = sizes.pop() || 0;
      let used = button,
        n = 0;
      while (n < sizes.length && used + sizes[n] <= width) used += sizes[n++];
      setFit(n);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(row); // shrift yuklanganda yozuvlar kengayadi
    return () => watch.disconnect();
  }, [names, more]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      box.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  const link = (l: { id: string; label: string }) => (
    <a
      key={l.id}
      href={'#' + l.id}
      className={active === l.id ? 'active' : ''}
      aria-current={active === l.id ? 'page' : undefined}
    >
      {l.label}
    </a>
  );
  return (
    <>
      <a className="daftar-brand" href="#home">
        <Wordmark width={120} height={46} alt="Unistay" />
      </a>
      <nav className="daftar-nav" aria-label="Menyu" ref={nav}>
        <div className="daftar-ruler" aria-hidden="true" ref={ruler}>
          {links.map((l) => (
            <span key={l.id}>{l.label}</span>
          ))}
          <span>
            {more} <ChevronDown size={16} />
          </span>
        </div>
        {links.slice(0, fit).map(link)}
        <div className="daftar-more" ref={box}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="daftar-more-panel"
            onClick={() => setOpen(!open)}
          >
            {more} <ChevronDown size={16} aria-hidden="true" />
          </button>
          <div
            id="daftar-more-panel"
            className="daftar-more-panel"
            hidden={!open}
            onClick={(e) => {
              if ((e.target as Element).closest('a')) setOpen(false);
            }}
          >
            {links.slice(fit).map(link)}
            {tools}
          </div>
        </div>
      </nav>
      <a className="daftar-cabinet" href={cabinetHref}>
        {cabinet} <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </>
  );
}

/** Bo'lim rasmi (kutubxonadan). Yuklanmasa yoki yashirilgan bo'lsa — joy bo'sh qoladi, havola ishlaydi. */
function LinkPicture({ slot, item }: { slot: string; item: ReturnType<typeof sectionArt> }) {
  const [broken, setBroken] = useState(false);
  const key = visualSlot('/visuals/daftar/' + slot);
  return (
    <span className="dh-link-img" data-cms-slot={key}>
      <CmsSlot slot={key} sizes="88px">
        {item && !broken && <ArtPicture item={item} sizes="88px" onError={() => setBroken(true)} />}
      </CmsSlot>
    </span>
  );
}
