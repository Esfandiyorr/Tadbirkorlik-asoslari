'use client';
import { BookOpen, ChevronRight, LogIn, UserPlus } from 'lucide-react';
import { useApp } from './provider';
import { navigate } from './nav';
import catalog from '@/lib/catalog.generated.json';
import { Button } from './ui/button';
import { TopicArt, CourseArt } from './topic-art';
import { BrandMark } from './cms/brand';
import { HomeTop } from './cms/home';
import { SiteVisual } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { tr } from '@/lib/points';
import { sortedLessons } from './course-bits';

/* ============================== MEHMON SAHIFASI ============================== */
export function GuestHome() {
  const { data, lang, setLogin } = useApp(),
    d = data!,
    lessons = sortedLessons(d);
  const login = () => (d.mode === 'demo' ? navigate('login') : setLogin(true));
  const features: [string, string, string][] = [
    [
      '📑',
      tr(
        lang,
        '15 ta interaktiv mavzu',
        '15 interactive topics',
        '15 интерактивных тем',
        'guest.15-interactive-topics.text',
      ),
      tr(
        lang,
        'Telefon, planshet va kompyuterda qulay o‘qiladi',
        'Comfortable on phone, tablet and computer',
        'Удобно на телефоне, планшете и компьютере',
        'guest.comfortable-on-phone-tablet.text',
      ),
    ],
    [
      '🧪',
      tr(
        lang,
        'Testlar va amaliy topshiriqlar',
        'Tests and practical tasks',
        'Тесты и практика',
        'guest.tests-practical-tasks.text',
      ),
      tr(
        lang,
        'Krossvord, masalalar va yakuniy testlar',
        'Crosswords, problems and final tests',
        'Кроссворды, задачи и итоговые тесты',
        'guest.crosswords-problems-final-tests.text',
      ),
    ],
    [
      '🏆',
      tr(
        lang,
        'Ball va reyting',
        'Points and ranking',
        'Баллы и рейтинг',
        'guest.points-ranking.text',
      ),
      tr(
        lang,
        'Har mavzu 100 ball: slayd, vaqt va test',
        'Each topic is 100 points: slides, time and test',
        'Каждая тема — 100 баллов: слайды, время и тест',
        'guest.each-topic-100-points.text',
      ),
    ],
    [
      '🎮',
      tr(lang, 'Arena', 'Arena', 'Арена', 'guest.arena.text'),
      tr(
        lang,
        'Jonli test, jamoaviy poyga va «Brendni top»',
        'Live quiz, team race and “Guess the brand”',
        'Живой тест, командная гонка и «Угадай бренд»',
        'guest.live-quiz-team-race.text',
      ),
    ],
  ];
  return (
    <div className="guest-home">
      <HomeTop />
      <section className="guest-hero">
        <div className="guest-hero-text">
          <span className="guest-badge">
            <BrandMark width={26} height={26} />
            {tr(
              lang,
              'Unistay · o‘quv va xizmatlar platformasi',
              'Unistay · learning and services platform',
              'Unistay · платформа для учёбы и услуг',
              'guest.unistay-student-platform.text',
            )}
          </span>
          <h1>
            Unistay
            <span>
              {tr(
                lang,
                'o‘rganish va xizmatlar uchun interaktiv platforma',
                'an interactive platform for learning and services',
                'интерактивная платформа для учёбы и услуг',
                'guest.interactive-platform-for-students.title',
              )}
            </span>
          </h1>
          <p>
            {tr(
              lang,
              '«Tadbirkorlik asoslari» va boshqa kurslar: ma’ruzalar — ko‘rgazmali taqdimotlar, bilim — testlar, jonli viktorina, o‘yinlar va reyting bilan mustahkamlanadi. Fan o‘qituvchisi — {teacher}.',
              '“Fundamentals of Entrepreneurship” and other courses: lectures come as visual presentations; knowledge is reinforced with tests, a live quiz, games and a leaderboard. Course teacher: {teacher}.',
              '«Основы предпринимательства» и другие курсы: лекции — наглядные презентации, знания закрепляются тестами, живой викториной, играми и рейтингом. Преподаватель — {teacher}.',
              'guest.about.text',
              { teacher: String((catalog as { teacherName?: string }).teacherName || '') },
            )}
          </p>
          <div className="guest-actions">
            <Button size="lg" onClick={login}>
              <LogIn size={18} />
              {tr(lang, 'Kirish', 'Log in', 'Войти', 'guest.log-in.button')}
            </Button>
            <Button size="lg" variant="outline" onClick={login}>
              <UserPlus size={18} />
              {tr(lang, 'Ro‘yxatdan o‘tish', 'Register', 'Регистрация', 'guest.register.button')}
            </Button>
            <Button size="lg" variant="ghost" onClick={() => navigate('courses')}>
              <BookOpen size={18} />
              {tr(
                lang,
                'Mavzularni ko‘rish',
                'Browse topics',
                'Смотреть темы',
                'guest.browse-topics.button',
              )}
            </Button>
          </div>
        </div>
        <CourseArt
          slot="visual.guest.hero"
          title={tr(
            lang,
            'Tadbirkorlik asoslari',
            'Entrepreneurship',
            'Предпринимательство',
            'guest.entrepreneurship.aria',
          )}
        />
      </section>
      <section className="guest-features">
        {features.map(([e, h, p], index) => (
          <div className="guest-feature panel" key={h}>
            <SiteVisual imageKey={visualPath('home', 'guest-' + (index + 1))} icon={e} />
            <b>{h}</b>
            <p>{p}</p>
          </div>
        ))}
      </section>
      <section className="guest-steps panel">
        <h2>
          🚀{' '}
          {tr(lang, 'Qanday boshlanadi?', 'How to start', 'Как начать?', 'guest.how-start.title')}
        </h2>
        <ol>
          <li>
            {tr(
              lang,
              'Mavzularni oching va o‘qing — ro‘yxatdan o‘tish shart emas.',
              'Open the topics and read — no registration needed.',
              'Открывайте темы и читайте — регистрация не нужна.',
              'guest.open-topics-read-no.text',
            )}
          </li>
          <li>
            {tr(
              lang,
              'Test ishlash va ball to‘plash uchun hisobingizga kiring yoki ro‘yxatdan o‘ting.',
              'Log in or register to take tests and earn points.',
              'Чтобы проходить тесты и набирать баллы, войдите или зарегистрируйтесь.',
              'guest.log-in-register-take.text',
            )}
          </li>
          <li>
            {data?.mode === 'standalone'
              ? tr(
                  lang,
                  'Ro‘yxatdan o‘tib, saytdan darhol foydalanasiz; kursda guruhingizni tanlaysiz yoki guruhsiz o‘qiysiz.',
                  'Sign up and use the site right away; in the course choose your group or study without one.',
                  'После регистрации сайт доступен сразу; в курсе выберите группу или учитесь без неё.',
                  'guest.sign-up-use-site.text',
                )
              : tr(
                  lang,
                  'Guruhga qo‘shilishni o‘qituvchi tasdiqlaydi; guruhsiz ham o‘qish mumkin.',
                  'The teacher approves joining a group; you can also study without one.',
                  'Вступление в группу подтверждает преподаватель; учиться можно и без группы.',
                  'guest.teacher-approves-student-accounts.text',
                )}
          </li>
        </ol>
      </section>
      <section>
        <div className="section-heading">
          <h2>
            📚{' '}
            {tr(lang, 'Fan mavzulari', 'Course topics', 'Темы курса', 'guest.course-topics.title')}
          </h2>
          <button onClick={() => navigate('courses')}>
            {tr(lang, 'Hammasi', 'All', 'Все', 'guest.all.button')}
            <ChevronRight size={15} />
          </button>
        </div>
        <div className="guest-topics">
          {lessons.slice(0, 6).map((l) => (
            <button
              key={l.id}
              className="guest-topic panel"
              onClick={() => navigate('course/' + l.courseId)}
            >
              <TopicArt id={l.id} course={l.courseId} compact />
              <span>
                <small>
                  {l.order + 1}-{tr(lang, 'mavzu', 'topic', 'тема', 'guest.topic.text')}
                </small>
                <b>{l.title}</b>
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
