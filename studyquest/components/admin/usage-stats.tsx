'use client';
import { useState } from 'react';
import { BookOpen, BriefcaseBusiness, GraduationCap, TriangleAlert } from 'lucide-react';
import { useApp } from '../provider';
import { tr } from '@/lib/points';
import { USAGE_DAYS, type UsagePath, type UsagePathView, type UsageView } from '@/lib/usage';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';
import { LoadFail, useAdminData } from './kit';

/* 📈 11: «Foydalanish statistikasi» (faqat administrator): uchta yo'l — kim emas, nechta tashrif. Ma'lumot olinmasa
   «0» emas, «Ma'lumot olinmadi» chiqadi; hali hech narsa yig'ilmagan bo'lsa — shuni aytadi. */
type L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) => string;
const useL = (): { L: L; lang: Lang } => {
  const { lang } = useApp();
  return { lang, L: (uz, en, ru, key, vars) => tr(lang, uz, en, ru, key, vars) };
};
const num = (n: number) => n.toLocaleString('ru-RU').replace(/\u00a0/g, ' ');
const dayText = (d: string) => d.split('-').reverse().join('.');

const ICON: Record<UsagePath, typeof BookOpen> = {
  service: BriefcaseBusiness,
  book: BookOpen,
  lesson: GraduationCap,
};
/** Yo'l nomi va bosqichlari: nima qildi / shu yerda to'xtasa nima degani. */
function words(id: UsagePath, L: L) {
  if (id === 'service')
    return {
      title: L('Xizmat tanlash', 'Choosing a service', 'Выбор услуги'),
      browsed: L(
        'Xizmatlarni ko‘rib chiqdi, tanlamadi',
        'Looked through services, chose none',
        'Посмотрели услуги, не выбрали',
      ),
      steps: {
        look: L('Xizmatlar ro‘yxati', 'List of services', 'Список услуг'),
        pick: L('Xizmatni tanladi', 'Chose a service', 'Выбрали услугу'),
        fill: L('Buyurtmani to‘ldira boshladi', 'Started the order form', 'Начали заполнять заказ'),
        done: L('Buyurtma yubordi', 'Sent the order', 'Отправили заказ'),
      } as Record<string, string>,
    };
  if (id === 'book')
    return {
      title: L('Kitob ochish', 'Opening a book', 'Открытие книги'),
      browsed: L(
        'Kutubxonani ko‘rib chiqdi, tanlamadi',
        'Looked through the library, chose none',
        'Посмотрели библиотеку, не выбрали',
      ),
      steps: {
        look: L('Kutubxona ro‘yxati', 'Library list', 'Список библиотеки'),
        pick: L('Kitobni tanladi', 'Chose a book', 'Выбрали книгу'),
        read: L('«O‘qish»ni bosdi', 'Pressed “Read”', 'Нажали «Читать»'),
        done: L('Birinchi beti ochildi', 'First page opened', 'Открылась первая страница'),
      } as Record<string, string>,
    };
  return {
    title: L(
      'Kursdan birinchi darsgacha',
      'From course to first lesson',
      'От курса до первого урока',
    ),
    browsed: L(
      'Kurslarni ko‘rib chiqdi, tanlamadi',
      'Looked through courses, chose none',
      'Посмотрели курсы, не выбрали',
    ),
    steps: {
      look: L('Kurslar ro‘yxati', 'List of courses', 'Список курсов'),
      pick: L('Kursni ochdi', 'Opened a course', 'Открыли курс'),
      open: L('Darsni bosdi', 'Pressed a lesson', 'Нажали на урок'),
      done: L('Dars ko‘rindi', 'The lesson appeared', 'Урок открылся'),
    } as Record<string, string>,
  };
}

function PathCard({ p }: { p: UsagePathView }) {
  const { L } = useL();
  const w = words(p.id, L);
  const Icon = ICON[p.id];
  const share = (n: number) => (p.started ? Math.round((n / p.started) * 100) : 0);
  const worst = p.steps.reduce((a, b) => (b.left > a.left ? b : a), p.steps[0]);
  return (
    <section className="us-path" aria-labelledby={'us-' + p.id} data-path={p.id}>
      <h2 id={'us-' + p.id}>
        <Icon size={20} aria-hidden="true" /> {w.title}
      </h2>
      {p.started ? (
        <>
          <dl className="us-sum">
            <div>
              <dt>{L('Boshlagan', 'Started', 'Начали')}</dt>
              <dd data-testid="started">{num(p.started)}</dd>
            </div>
            <div>
              <dt>{L('Tugatgan', 'Finished', 'Завершили')}</dt>
              <dd data-testid="finished">
                {num(p.finished)} <small>{share(p.finished)}%</small>
              </dd>
            </div>
          </dl>
          <ol className="us-steps">
            {p.steps.map((s) => (
              <li key={s.step} data-step={s.step}>
                <span className="us-step">
                  <b>{w.steps[s.step]}</b>
                  <em>{num(s.n)}</em>
                </span>
                <span className="us-bar" aria-hidden="true">
                  <i style={{ width: share(s.n) + '%' }} />
                </span>
                {s.left > 0 && (
                  <small className={s === worst ? 'is-worst' : ''}>
                    {L(
                      '{n} tasi shu yerda to‘xtagan',
                      '{n} stopped here',
                      'Остановились здесь: {n}',
                      undefined,
                      {
                        n: num(s.left),
                      },
                    )}
                  </small>
                )}
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="muted">
          {L(
            'Bu davrda hech kim boshlamagan.',
            'Nobody started in this period.',
            'За этот период никто не начинал.',
          )}
        </p>
      )}
      {p.browsed > 0 && (
        <p className="us-note">
          {w.browsed}: <b>{num(p.browsed)}</b>.{' '}
          {L('Bu muvaffaqiyatsizlik emas.', 'This is not a failure.', 'Это не неудача.')}
        </p>
      )}
      {p.errors.length > 0 && (
        <ul
          className="us-errors"
          aria-label={L('Texnik xatolar', 'Technical errors', 'Технические ошибки')}
        >
          {p.errors.map((e) => (
            <li key={e.step}>
              <TriangleAlert size={16} aria-hidden="true" />{' '}
              {L(
                'Texnik xato — {step}: {n} ta tashrifda',
                'Technical error — {step}: {n} visits',
                'Техническая ошибка — {step}: визитов {n}',
                undefined,
                { step: w.steps[e.step], n: num(e.n) },
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function UsageStats() {
  const { L } = useL();
  const [days, setDays] = useState<number>(30);
  const { data, error, busy, load } = useAdminData<UsageView>('/api/admin/usage?days=' + days);
  const shown = data?.days === days ? data : null;
  return (
    <div className="us" data-testid="usage-stats">
      <div className="us-days" role="group" aria-label={L('Davr', 'Period', 'Период')}>
        {USAGE_DAYS.map((d) => (
          <button key={d} type="button" aria-pressed={d === days} onClick={() => setDays(d)}>
            {L('{n} kun', '{n} days', '{n} дней', undefined, { n: d })}
          </button>
        ))}
      </div>
      {error ? (
        <LoadFail
          text={L('Ma’lumot olinmadi', 'Could not load', 'Данные не получены')}
          detail={error.message}
          retry={() => void load()}
          busy={!!busy}
        />
      ) : !shown ? (
        <div className="us-wait" aria-busy="true">
          <div className="skeleton h-64" />
        </div>
      ) : !shown.since ? (
        <p className="soft-empty panel">
          {L(
            'Hali ma’lumot yig‘ilmagan. Foydalanuvchilar kirib xizmat, kitob yoki kursni ochgach, sonlar shu yerda chiqadi.',
            'No data yet. Numbers appear after users sign in and open a service, a book or a course.',
            'Данных пока нет. Числа появятся, когда пользователи войдут и откроют услугу, книгу или курс.',
          )}
        </p>
      ) : (
        <>
          <p className="muted">
            {dayText(shown.from)} – {dayText(shown.to)}
            {shown.since > shown.from &&
              ' · ' +
                L(
                  '{day} dan beri sanaladi',
                  'counted since {day}',
                  'учёт ведётся с {day}',
                  undefined,
                  {
                    day: dayText(shown.since),
                  },
                )}
          </p>
          <div className="us-paths">
            {shown.paths.map((p) => (
              <PathCard key={p.id} p={p} />
            ))}
          </div>
          {shown.site > 0 && (
            <p className="us-errors">
              <TriangleAlert size={16} aria-hidden="true" />{' '}
              {L(
                'Boshqa bo‘limlar yuklanmagan yoki xato bergan tashriflar: {n}',
                'Visits where another section failed: {n}',
                'Визиты с ошибкой в других разделах: {n}',
                undefined,
                { n: num(shown.site) },
              )}
            </p>
          )}
        </>
      )}
      <details className="us-how">
        <summary>
          {L('Bu sonlar qanday sanaladi?', 'How is this counted?', 'Как это считается?')}
        </summary>
        <ul>
          <li>
            {L(
              'Odam emas, tashrif sanaladi. Bitta tashrif — saytni bitta oynada ochib ishlatish. Oyna yopilsa yoki 30 daqiqa hech narsa bosilmasa, keyingi kirish yangi tashrif bo‘ladi.',
              'Visits are counted, not people. A visit is one use of the site in one window. After the window closes or 30 idle minutes pass, the next entry is a new visit.',
              'Считаются визиты, а не люди. Визит — одно использование сайта в одном окне. Если окно закрыто или 30 минут нет действий, следующий вход — новый визит.',
            )}
          </li>
          <li>
            {L(
              'Bir tashrifda bitta bosqich bir marta sanaladi: sahifa yangilansa yoki uchta kitob ochilsa ham «1». Kechqurun yana kirgan odam 2 ta tashrif bo‘ladi, shuning uchun bu sonlar odamlar sonidan ko‘p chiqadi.',
              'Each step counts once per visit: reloading or opening three books is still 1. Someone who returns in the evening makes 2 visits, so these numbers are higher than the number of people.',
              'Каждый шаг считается один раз за визит: обновление страницы или три книги — всё равно 1. Кто вернулся вечером — это 2 визита, поэтому числа больше количества людей.',
            )}
          </li>
          <li>
            {L(
              'Faqat kirgan foydalanuvchilar sanaladi. Administrator, o‘qituvchi va vakolatli xodimlar sanalmaydi. Darsda faqat shu kursni hali boshlamaganlar sanaladi.',
              'Only signed-in users are counted. Administrators, teachers and staff are not. The lesson path counts only those who have not started that course yet.',
              'Считаются только вошедшие пользователи. Администраторы, преподаватели и сотрудники — нет. В пути урока считаются только те, кто ещё не начал этот курс.',
            )}
          </li>
          <li>
            {L(
              'Hozir saytda turgan odam ham vaqtincha «to‘xtagan» bo‘lib ko‘rinadi.',
              'Someone still on the site is temporarily shown as “stopped”.',
              'Тот, кто сейчас на сайте, временно виден как «остановившийся».',
            )}
          </li>
          <li>
            {L(
              'Ism, login, IP, xabar, qidiruv matni, qurilma izi, xizmat, kitob yoki kurs nomi yig‘ilmaydi. Bazada faqat kunlik sonlar turadi va 400 kundan keyin o‘chadi.',
              'Names, logins, IPs, messages, search text, device marks and the names of services, books or courses are not collected. Only daily totals are stored and deleted after 400 days.',
              'Имена, логины, IP, сообщения, поисковые запросы, отпечатки устройств, названия услуг, книг и курсов не собираются. Хранятся только дневные суммы, через 400 дней они удаляются.',
            )}
          </li>
        </ul>
      </details>
    </div>
  );
}
