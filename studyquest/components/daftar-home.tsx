'use client';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from './provider';
import { useSkin } from './skin';
import { useNews } from './announcements';
import { followLink, type ReminderCard } from './home-reminders';
import { homeReminders, todayLabel } from './home-banner';
import { useAcademicBoard } from './avatars';
import { SitePicture, useSiteContent } from './site-content';
import { isPlayApp } from '@/lib/play-app';
import { accessOf, courseTotals, num, tr } from '@/lib/points';
import { heroIndex, heroLibrary, heroSmall } from '@/lib/skins';
import type { Lesson } from '@/lib/types';

/* 📓 «Daftar» dizaynidagi bosh sahifa — faqat kunlik ishlar oynasi: sana, «Salom, {ism}!», bugungi vazifalar soni
   va eng yaqin muddat, bitta asosiy tugma («Bugungi ishlar»), kichik «Darsga qaytish» havolasi, ko'pi bilan 3 ta
   ko'rsatkich (qaysi guruh yoki kursga tegishli ekani yozilgan), «Bugungi ishlar» va «E'lonlar», keyin tezkor
   havolalar. Kursga oid batafsil ma'lumot faqat «Kurslar» sahifasida. Hamma ma'lumot — haqiqiy (o'ylab topilmagan).
   O'ngdagi rasm: dizayn kutubxonasidan tasodifiy (har talabada barqaror); bosilsa yoki surilsa — keyingisi,
   tanlov hisobga saqlanadi (faqat Daftar qo'llanganda; ko'rib chiqishda — faqat shu oynada). */

const navigate = (view: string) => (location.hash = view);

export function DaftarHome({ lessons, open }: { lessons: Lesson[]; open: (l: Lesson) => void }) {
  const { data, lang } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const d = data!,
    u = d.user!;
  const { data: news, now } = useNews();
  const n = now();
  const items = homeReminders(d, lessons, news?.live || null, news?.reminders, lang, open, n);
  const plans = items.filter((x) => x.kind !== 'note');
  const nearest = plans[0];
  const first = (u.name || '').trim().split(/\s+/)[0] || L('do‘st', 'friend', 'друг');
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
      label: L('Umumiy ball', 'Total points', 'Общий балл'),
      of: L('Barcha kurslar', 'All courses', 'Все курсы'),
    },
    ...(ranking && place
      ? [
          {
            key: 'rank',
            value: L(`${place}-o‘rin`, `#${place}`, `${place}-е место`),
            label: L('Guruh reytingi', 'Group rank', 'Место в группе'),
            of: L(`${u.classId} guruhi`, `Group ${u.classId}`, `Группа ${u.classId}`),
          },
        ]
      : []),
    {
      key: 'read',
      value: `${readCount}/${lessons.length}`,
      label: L('O‘qilgan mavzu', 'Topics read', 'Прочитано тем'),
      of: course?.title || '',
    },
  ].slice(0, 3);
  const lead = items.length
    ? L(
        `Bugun ${items.length} ta vazifangiz bor.`,
        `You have ${items.length} ${items.length === 1 ? 'task' : 'tasks'} today.`,
        `Сегодня задач: ${items.length}.`,
      )
    : L('Bugun shoshilinch vazifa yo‘q.', 'Nothing urgent today.', 'Сегодня срочных задач нет.');
  const near = nearest
    ? L(
        `Eng yaqini: ${nearest.title} — ${nearest.when}.`,
        `Next: ${nearest.title} — ${nearest.when}.`,
        `Ближайшее: ${nearest.title} — ${nearest.when}.`,
      )
    : '';
  const latest = (news?.news || [])
    .slice()
    .sort((a, b) => b.at - a.at)
    .slice(0, 4);
  return (
    <div className="daftar-home">
      <section className="dh-hero" aria-labelledby="dh-hello">
        <div className="dh-hero-text">
          <p className="dh-date">{todayLabel(lang, n)}</p>
          <h1 id="dh-hello" className="dh-hello">
            {L('Salom', 'Hello', 'Привет')}, <span className="dh-name">{first}</span>!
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
              {L('Bugungi ishlar', 'Today’s tasks', 'Задачи на сегодня')}{' '}
              <ArrowRight size={18} aria-hidden="true" />
            </a>
            {resume ? (
              <button type="button" className="dh-link" onClick={() => open(resume)}>
                {L('Darsga qaytish', 'Back to the lesson', 'Вернуться к уроку')}
              </button>
            ) : (
              <a className="dh-link" href={course ? '#course/' + course.id : '#courses'}>
                {L('Kurslar', 'Courses', 'Курсы')}
              </a>
            )}
          </div>
        </div>
        <DaftarHero />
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
      </section>
      <div className="dh-grid">
        <section
          className="dh-card"
          id="bugungi-ishlar"
          aria-labelledby="dh-tasks-title"
          tabIndex={-1}
        >
          <header>
            <h2 id="dh-tasks-title">{L('Bugungi ishlar', 'Today’s tasks', 'Задачи на сегодня')}</h2>
            <span className="dh-count">
              {L(`${items.length} ta`, String(items.length), String(items.length))}
            </span>
          </header>
          {items.length ? (
            <ul className="dh-tasks">
              {items.map((x) => (
                <TaskRow key={x.key} item={x} />
              ))}
            </ul>
          ) : (
            <p className="dh-empty">
              {L(
                'Bugun muddati tugaydigan ish yo‘q. Xohlasangiz, keyingi mavzuni o‘qing.',
                'Nothing is due today. You can read the next topic.',
                'Сегодня сроков нет. Можно прочитать следующую тему.',
              )}
            </p>
          )}
        </section>
        <section className="dh-card dh-news" aria-labelledby="dh-news-title">
          <header>
            <h2 id="dh-news-title">{L('E’lonlar', 'Announcements', 'Объявления')}</h2>
          </header>
          {latest.length ? (
            <ul className="dh-news-list">
              {latest.map((x) => {
                const body = (
                  <>
                    <span className="dh-dot" aria-hidden="true" />
                    <span className="dh-news-text">
                      <b>{x.h || x.t}</b>
                      {x.h && <small>{x.t}</small>}
                      <time dateTime={new Date(x.at).toISOString()}>{shortDate(x.at)}</time>
                    </span>
                  </>
                );
                return (
                  <li key={x.id}>
                    {x.link ? (
                      <button type="button" onClick={() => followLink(x.link!)}>
                        {body}
                      </button>
                    ) : (
                      <div>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="dh-empty">
              {L('Hozircha e’lon yo‘q.', 'No announcements yet.', 'Пока объявлений нет.')}
            </p>
          )}
        </section>
      </div>
      <DaftarLinks />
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
    topic: tr(lang, 'Mavzu testi', 'Topic test', 'Тест по теме'),
    quiz: tr(lang, 'Jonli test', 'Live quiz', 'Живой тест'),
    yz: tr(lang, 'Tez yozish', 'Typing race', 'Скоропечать'),
    race: tr(lang, 'Poyga', 'Race', 'Гонка'),
    note: tr(lang, 'Eslatma', 'Reminder', 'Напоминание'),
  }[item.kind];
  const inner = (
    <>
      <span className="dh-time">{item.when || '•'}</span>
      <span className="dh-task-text">
        <b>{item.title}</b>
        <small>{kind}</small>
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

/** O'ngdagi rasm: bosish yoki surish — keyingi rasm; ← → tugmalari ham ishlaydi. */
function DaftarHero() {
  const { data, lang, toast } = useApp();
  const { def, hero, setHero, save, view, preview } = useSkin();
  const images = useSiteContent().images;
  const library = heroLibrary(def, images);
  const uid = data?.user?.id || '';
  const start = useRef<number | null>(null);
  const swiped = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  if (!def || !library.length) return null;
  const index =
    hero && library.includes(hero) ? library.indexOf(hero) : heroIndex(uid, library.length);
  const path = library[index];
  const src = images[path] || path;
  const small = !images[path] && heroSmall(path);
  // saqlanadi faqat Daftar haqiqatan qo'llangan bo'lsa (ko'rib chiqishda — faqat shu oynada)
  const keep = !!view?.open && !preview && view.skin === def.key;
  const go = (step: number) => {
    const next = library[(index + step + library.length) % library.length];
    setHero(next);
    if (!keep) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      save(def.key, next).catch((e) => toast((e as Error).message));
    }, 900);
  };
  const down = (e: ReactPointerEvent) => (start.current = e.clientX);
  const up = (e: ReactPointerEvent) => {
    const from = start.current;
    start.current = null;
    if (from === null) return;
    const dx = e.clientX - from;
    if (Math.abs(dx) > 40) {
      swiped.current = true;
      go(dx < 0 ? 1 : -1);
    }
  };
  const label = tr(
    lang,
    `Boshqa rasm (${index + 1}/${library.length})`,
    `Another picture (${index + 1}/${library.length})`,
    `Другая картинка (${index + 1}/${library.length})`,
  );
  return (
    <figure className="dh-pic">
      <button
        type="button"
        className="dh-pic-button"
        aria-label={label}
        title={label}
        onPointerDown={down}
        onPointerUp={up}
        onClick={() => {
          // surilgan bo'lsa — rasm allaqachon almashgan; oddiy bosish (klaviaturadan ham) — keyingisi
          if (swiped.current) swiped.current = false;
          else go(1);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(1);
          else if (e.key === 'ArrowLeft') go(-1);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          srcSet={small ? `${small} 560w, ${path} 1140w` : undefined}
          sizes={small ? '(max-width: 760px) 80vw, 560px' : undefined}
          alt=""
          decoding="async"
          draggable={false}
          data-se-visual={path}
          data-se-original={path}
        />
      </button>
      {library.length > 1 && (
        <figcaption className="dh-pic-nav">
          <button
            type="button"
            aria-label={tr(lang, 'Oldingi rasm', 'Previous picture', 'Предыдущая')}
            onClick={() => go(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span className="dh-pic-dots" aria-hidden="true">
            {library.map((p, i) => (
              <i key={p} className={i === index ? 'on' : ''} />
            ))}
          </span>
          <button
            type="button"
            aria-label={tr(lang, 'Keyingi rasm', 'Next picture', 'Следующая')}
            onClick={() => go(1)}
          >
            <ChevronRight size={18} />
          </button>
        </figcaption>
      )}
    </figure>
  );
}

/** Tezkor havolalar: bo'lim rasmlari dizaynniki (administrator tahrirlash rejimida almashtiradi). */
function DaftarLinks() {
  const { data, lang } = useApp();
  const { def } = useSkin();
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  if (!def) return null;
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const shut = data?.user?.closed || [];
  const main = data?.courses.find((c) => !c.extra)?.id;
  const links = [
    {
      id: 'courses',
      href: main ? 'course/' + main : 'courses',
      pic: def.sections.courses,
      name: L('Kurslar', 'Courses', 'Курсы'),
      hint: L('Mavzular va testlar', 'Topics and tests', 'Темы и тесты'),
      closed: shut.includes('lessons'),
    },
    {
      id: 'library',
      href: 'library',
      pic: def.sections.library,
      name: L('Kutubxona', 'Library', 'Библиотека'),
      hint: L('Qo‘llanma va namunalar', 'Guides and templates', 'Пособия и шаблоны'),
      closed: shut.includes('library'),
    },
    {
      id: 'services',
      href: 'services',
      pic: def.sections.services,
      name: L('Xizmatlar', 'Services', 'Услуги'),
      hint: L(
        'Taqdimot, dizayn, tarjima',
        'Slides, design, translation',
        'Слайды, дизайн, перевод',
      ),
      closed: play || !data?.servicesShown || shut.includes('services'),
    },
    {
      id: 'arena',
      href: 'arena',
      pic: def.sections.arena,
      name: L('Arena', 'Arena', 'Арена'),
      hint: L('Jonli test va o‘yinlar', 'Live quiz and games', 'Живой тест и игры'),
      closed: shut.includes('arena'),
    },
  ].filter((x) => !x.closed);
  return (
    <section className="dh-links" aria-labelledby="dh-links-title">
      <h2 id="dh-links-title">{L('Tezkor havolalar', 'Quick links', 'Быстрые ссылки')}</h2>
      <nav>
        {links.map((x) => (
          <a key={x.id} href={'#' + x.href} className={'dh-link-card is-' + x.id}>
            <span className="dh-link-pic">
              <SitePicture imageKey={x.pic} original={x.pic} />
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

/** Daftar: kompyuterda yuqori menyu (UniStay belgisi va asosiy bo'limlar) va «Kabinet». */
export function DaftarNav({
  links,
  active,
  cabinet,
}: {
  links: { id: string; label: string }[];
  active: string;
  cabinet: string;
}) {
  return (
    <>
      <a className="daftar-brand" href="#home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="wordmark-light"
          src="/unistay-wordmark.svg"
          alt="Unistay"
          width="120"
          height="46"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="wordmark-dark"
          src="/unistay-wordmark-dark.svg"
          alt="Unistay"
          width="120"
          height="46"
        />
      </a>
      <nav className="daftar-nav" aria-label="Menyu">
        {links.map((l) => (
          <a
            key={l.id}
            href={'#' + l.id}
            className={active === l.id ? 'active' : ''}
            aria-current={active === l.id ? 'page' : undefined}
          >
            {l.label}
          </a>
        ))}
      </nav>
      <a className="daftar-cabinet" href="#profile">
        {cabinet} <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </>
  );
}
