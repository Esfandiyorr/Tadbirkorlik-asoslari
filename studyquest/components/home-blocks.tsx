'use client';
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Gamepad2,
  BriefcaseBusiness,
  GraduationCap,
  LibraryBig,
  Lightbulb,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from './provider';
import { ProgressBar, navigate } from './nav';
import { CourseArt } from './topic-art';
import { SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { t } from '@/lib/i18n';
import { isPlayApp } from '@/lib/play-app';
import { courseTotals, num, tr } from '@/lib/points';
import type { Feature } from '@/lib/student-limits';
import type { Vars } from '@/lib/cms/runtime';
import { sortedLessons, CourseChip } from './course-bits';
import { achievementsOf } from '@/lib/achievements';

/** Mening kurslarim: karta, mavzular soni va natija. */
export function HomeCourses() {
  const { data, lang } = useApp();
  const d = data!,
    u = d.user;
  const university = u?.learnerType !== 'independent';
  const hasAcademic = !!u?.readingHistory;
  return (
    <section>
      <div className="section-heading">
        <h2>
          <GraduationCap size={19} aria-hidden="true" />
          {tr(lang, 'Mening kurslarim', 'My courses', 'Мои курсы', 'home.my-courses.title')}
        </h2>
        <button onClick={() => navigate('courses')}>
          {tr(lang, 'Barcha mavzular', 'All topics', 'Все темы', 'home.all-topics.button')}
          <ChevronRight size={15} />
        </button>
      </div>
      <div className="course-grid">
        {d.courses.map((c) => {
          const topics = sortedLessons(d, c.id),
            scoped = courseTotals(d, c.id),
            done = topics.filter((l) => u?.readingHistory?.[l.id]?.status === 'read').length;
          return (
            <button className="course-card" key={c.id} onClick={() => navigate('course/' + c.id)}>
              <CourseArt id={c.id} title={c.title} kind={c.illustration} />
              <div className="course-card-body">
                <span className="course-level">
                  {c.closed || c.paid ? <CourseChip course={c} /> : 'TerDU · ' + c.difficulty}
                </span>
                <h3>{c.title}</h3>
                <p>
                  {topics.length} {tr(lang, 'ta mavzu', 'topics', 'тем', 'home.topics-3.text')}
                  <span>
                    {hasAcademic && university && !c.extra
                      ? `${num(scoped.points)} / ${scoped.max} ${tr(lang, 'ball', 'pts', 'баллов', 'home.pts.text')}`
                      : `${done}/${topics.length}`}
                  </span>
                </p>
                <ProgressBar
                  value={
                    hasAcademic && university && !c.extra
                      ? (scoped.points / Math.max(1, scoped.max)) * 100
                      : (done / Math.max(1, topics.length)) * 100
                  }
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
export function StudyTip() {
  const { lang } = useApp();
  return (
    <div className="study-tip">
      <span>
        <Lightbulb size={20} aria-hidden="true" />
      </span>
      <p>
        {tr(
          lang,
          'Har mavzu — 100 ball: 30 ball slaydlar, 20 ball 1 soat o‘qish, 50 ball yakuniy test.',
          'Each topic is worth 100 points: 30 for slides, 20 for one hour of reading, 50 for the final test.',
          'Каждая тема — 100 баллов: 30 за слайды, 20 за час чтения, 50 за итоговый тест.',
          'home.each-topic-worth-100.text',
        )}
      </p>
    </div>
  );
}
/** Bosh sahifadagi bo'lim kartalari: Kurslar, Arena, Kitoblar, Pullik xizmatlar — nomi, bitta ikonka va
    amal. Administrator «Sayt rasmlari»da ikonka o'rniga rasm qo'yishi mumkin (SiteVisual). */
export function QuickLinks({ only }: { only?: string }) {
  const { lang, data } = useApp();
  // 💼 Play Market ilovasida pullik xizmatlar ko'rsatilmaydi (lib/play-app.ts)
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const n = data?.courses.length || 0;
  const main = data?.courses[0]?.id;
  const topics = data && main ? sortedLessons(data, main).length : 0;
  // telefonda faqat asosiylari (Kurslar, Pullik xizmatlar); qolganlari — «extra» (☰ menyuda bor)
  const items: {
    id: string;
    icon: LucideIcon;
    emoji: string;
    name: string;
    hint: string;
    go: string;
    href?: string;
    extra?: boolean;
  }[] = [
    // 📚 bitta «Kurslar» kartasi: asosiy fan mavzulariga to'g'ri olib boradi (barcha kurslar ro'yxati — menyuda)
    main
      ? {
          id: 'courses',
          href: 'course/' + main,
          icon: BookOpen,
          emoji: '📚',
          name: L('Kurslar', 'Courses', 'Курсы', 'home.courses.label'),
          hint: L('{topics} ta mavzu', '{topics} topics', 'Тем: {topics}', 'home.topics.text', {
            topics,
          }),
          go: L('O‘qish', 'Study', 'Учиться', 'home.study.text'),
        }
      : {
          id: 'courses',
          icon: BookOpen,
          emoji: '📚',
          name: L('Kurslar', 'Courses', 'Курсы', 'home.courses-2.label'),
          hint: L('{count} ta kurs', '{count} courses', 'Курсов: {count}', 'home.courses.text', {
            count: n,
          }),
          go: L('Davom etish', 'Continue', 'Продолжить', 'home.continue.text'),
        },
    {
      id: 'arena',
      icon: Gamepad2,
      emoji: '🎮',
      name: L('Arena', 'Arena', 'Арена', 'home.arena.label'),
      hint: L(
        'Jonli test va jamoaviy poyga',
        'Live quiz and team race',
        'Живой тест и командная гонка',
        'home.live-quiz-team-race.text',
      ),
      go: L('Kirish', 'Open', 'Открыть', 'home.open.text'),
      extra: true,
    },
    {
      id: 'library',
      icon: LibraryBig,
      emoji: '📖',
      name: L('Kitoblar', 'Books', 'Книги', 'home.books.label'),
      hint: L(
        'Qo‘llanma va namunalar',
        'Guides and templates',
        'Пособия и шаблоны',
        'home.guides-templates.text',
      ),
      go: L('Ochish', 'Open', 'Открыть', 'home.open-2.text'),
      extra: true,
    },
    ...(!play && data?.servicesShown
      ? [
          {
            id: 'services',
            icon: BriefcaseBusiness,
            emoji: '💼',
            name: L(
              'Pullik xizmatlar',
              'Paid services',
              'Платные услуги',
              'home.paid-services.label',
            ),
            hint: L(
              'Taqdimot, dizayn, tarjima',
              'Slides, design, translation',
              'Слайды, дизайн, перевод',
              'home.slides-design-translation.text',
            ),
            go: L('Buyurtma berish', 'Order', 'Заказать', 'home.order.text'),
          },
        ]
      : []),
  ];
  // 🎚 guruh yoki talabaga yopilgan bo'limlar bosh sahifada ham ko'rinmaydi
  const shut = data?.user?.closed || [];
  const feature: Record<string, Feature> = {
    courses: 'lessons',
    arena: 'arena',
    library: 'library',
    services: 'services',
  };
  return (
    <nav
      className="quick-links home-sections"
      aria-label={L('Bo‘limlar', 'Sections', 'Разделы', 'home.sections.aria')}
    >
      {items
        .filter((x) => !shut.includes(feature[x.id]) && (!only || x.id === only))
        .map((x) => (
          <a
            key={x.id}
            href={'#' + (x.href || x.id)}
            className={'quick-link home-section is-' + x.id + (x.extra && !only ? ' is-extra' : '')}
          >
            <SiteVisual className="hs-icon" imageKey={visualPath('home', x.id)} icon={x.emoji}>
              <x.icon size={22} strokeWidth={2} />
            </SiteVisual>
            <b>{x.name}</b>
            <small>{x.hint}</small>
            <span className="hs-go">
              {x.go} <ChevronRight size={15} aria-hidden="true" />
            </span>
          </a>
        ))}
    </nav>
  );
}
export function AchievementsPreview() {
  const { data, lang } = useApp(),
    list = achievementsOf(data!),
    done = list.filter((a) => a.value >= a.goal),
    next = list.filter((a) => a.value < a.goal).sort((a, b) => b.value / b.goal - a.value / a.goal);
  const L = (x: [string, string, string]) => (lang === 'en' ? x[1] : lang === 'ru' ? x[2] : x[0]);
  return (
    <section className="panel badge-preview">
      <div className="section-heading">
        <h3>🏆 {t(lang, 'badges', 'home.achievements.title')}</h3>
        <button
          aria-label={t(lang, 'badges', 'home.achievements.aria')}
          onClick={() => navigate('badges')}
        >
          {done.length}/{list.length}
          <ArrowUpRight size={16} />
        </button>
      </div>
      <div className="badge-icons">
        {[...done.slice(-3), ...next].slice(0, 4).map((a) => (
          <div className={a.value >= a.goal ? 'earned' : ''} key={a.id} title={L(a.name)}>
            <span>{a.emoji}</span>
          </div>
        ))}
      </div>
      {next[0] && (
        <p>
          {tr(lang, 'Keyingisi', 'Next', 'Следующее', 'home.next.text')}: <b>{L(next[0].name)}</b> —{' '}
          {L(next[0].desc)}
        </p>
      )}
    </section>
  );
}
