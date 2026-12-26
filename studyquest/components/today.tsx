'use client';
import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  CreditCard,
  Globe2,
  GraduationCap,
  LibraryBig,
  MessageCircle,
  MessageCircleQuestion,
  NotebookPen,
  PackageCheck,
  PlayCircle,
  Radio,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { useCabinet } from './cabinet-feed';
import { useLearnFeed } from './learn-feed';
import { useResume } from './resume';
import { canJoinLive, gameName, gamePath, useNews } from './announcements';
import { adminChatPath } from './nav';
import type { ReminderCard } from './home-reminders';
import { isPlayApp } from '@/lib/play-app';
import { DEFAULT_REMINDERS } from '@/lib/reminders';
import { STAGE_LABEL } from '@/lib/services';
import { tr } from '@/lib/points';
import {
  feedLost,
  freshAccount,
  groupState,
  learns,
  toDo,
  todayItems,
  type TodayInput,
  type TodayItem,
} from '@/lib/today';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 📌 12: «Bugun» — eng muhim navbatdagi amal birinchi va katta kartada, qolganlari ostida bittadan qatorda, har
   birida bitta tugma. Qaysi ish oldin turishini lib/today.ts hal qiladi; bu yerda — yozuvi, belgisi va tugmasi.
   Ikkala dizayn (asl va «Daftar») shu bitta komponentni ishlatadi. Faqat foydalanuvchiga: xodimning «Bugungi
   ishlar» bo'limi (#ishlar) alohida. Yangi hisobda — kutubxona, xizmatlar va ixtiyoriy kurslar; soxta nol, bo'sh
   reyting yoki guruh talabi yo'q. */
export type Mine = {
  items: TodayItem[];
  input: TodayInput;
  /** kurs o'qiydi yoki kursga yozilgan */
  learning: boolean;
  fresh: boolean;
  /** shaxsiy ma'lumot hali yo'lda */
  waiting: boolean;
  /** bir qismini yoki hammasini o'qib bo'lmadi */
  lost: boolean;
  /** 0 dan katta — odamning o'zi bajaradigan ishlar */
  todo: number;
  retry: () => void;
};
export const hashOf = (href: string) => (href.startsWith('/') ? href : '#' + href);

/** Kabinet va «Bugun» uchun umumiy manba; modul yopiq yoki kirilmagan bo'lsa — null. */
export function useMine(): Mine | null {
  const { data, lang } = useApp();
  const cabinet = useCabinet();
  const learn = useLearnFeed();
  const { place } = useResume();
  const { data: news, now } = useNews();
  if (!data?.cabinet || !data.user) return null;
  const auto = (news?.reminders || DEFAULT_REMINDERS).auto;
  const g = auto.live ? news?.live : null;
  const input: TodayInput = {
    d: data,
    feed: cabinet.feed,
    place,
    practice: learn.feed?.mistakes,
    live:
      g && canJoinLive(data.user, g)
        ? { start: g.start, end: g.end, title: gameName(g, lang), href: gamePath(g) }
        : null,
    topics: auto.topics,
    chatHref: adminChatPath(data),
    now: now(),
  };
  const items = todayItems(input);
  const places = learn.feed?.resume?.by;
  const waiting = (!cabinet.feed && !cabinet.failed) || (!learn.feed && !learn.failed);
  const lost =
    !waiting &&
    (!cabinet.feed ||
      !learn.feed ||
      feedLost(cabinet.feed).length > 0 ||
      !!learn.feed.lost?.some((x) => x !== 'ask'));
  return {
    items,
    input,
    learning: learns(data, places),
    fresh: !waiting && !lost && freshAccount(input, items, places),
    waiting,
    lost,
    todo: toDo(items),
    retry: () => {
      void cabinet.reload();
      void learn.reload();
    },
  };
}
/** Bosh sahifada «Bugun» kartasi chiqadimi (faqat foydalanuvchiga; xodim sahifasi o'zgarmaydi). */
export function useToday(): Mine | null {
  const { data } = useApp();
  const mine = useMine();
  return data?.user?.role === 'student' ? mine : null;
}

type Row = {
  icon: LucideIcon;
  kicker: string;
  title: string;
  note?: string;
  go: string;
  urgent?: true;
};
const clock = (t: number) => new Date(t + 18000000).toISOString().slice(11, 16);

/** Kun hisobidagi muddat yozuvi (buyurtma): bugun, o'tgan yoki necha kun qolgan. */
export function daysText(days: number, lang: Lang) {
  return days < 0
    ? tr(
        lang,
        'Muddati {n} kun o‘tdi',
        '{n} days overdue',
        'Просрочено на {n} дн.',
        'home.days-overdue.text',
        {
          n: -days,
        },
      )
    : days === 0
      ? tr(lang, 'Muddati bugun', 'Due today', 'Срок сегодня', 'home.due-today.text')
      : tr(
          lang,
          'Muddatiga {n} kun qoldi',
          '{n} days left',
          'До срока {n} дн.',
          'home.days-left.text',
          {
            n: days,
          },
        );
}
export function rowOf(x: TodayItem, lang: Lang, now: number): Row {
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const spot = (p: { topic: number; slide: number; slides: number }) =>
    L('{slide}-slayd', 'Slide {slide}', 'Слайд {slide}', 'home.slide.text', {
      slide: p.slide + 1,
    }) + (p.slides ? ' / ' + p.slides : '');
  const topic = (n: number, title: string) =>
    L(
      '{topic}-mavzu: {title}',
      'Topic {topic}: {title}',
      'Тема {topic}: {title}',
      'home.topic.text',
      {
        topic: n,
        title,
      },
    );
  switch (x.kind) {
    case 'topic':
      return {
        icon: ClipboardCheck,
        kicker: L(
          'Ball beriladigan mavzu',
          'Topic with points',
          'Тема с баллами',
          'home.topic-with-points.text',
        ),
        title: topic(x.topic, x.title),
        note:
          x.due <= now
            ? L('Muddati o‘tdi', 'Overdue', 'Срок истёк', 'home.overdue.text')
            : L(
                'Bugun {time} gacha',
                'Until {time} today',
                'Сегодня до {time}',
                'home.until-today.text',
                {
                  time: clock(x.due),
                },
              ),
        go: x.place
          ? L('Davom etish', 'Continue', 'Продолжить', 'home.continue.text')
          : L('Mavzuni ochish', 'Open the topic', 'Открыть тему', 'home.open-topic.text'),
        urgent: true,
      };
    case 'live':
      return {
        icon: Radio,
        kicker: L('Jonli o‘yin', 'Live game', 'Живая игра', 'home.live-game.text'),
        title: x.title,
        note:
          x.start <= now
            ? L('Hozir boshlandi', 'On now', 'Уже идёт', 'home.on-now.text')
            : L('Bugun {time} da', 'Today at {time}', 'Сегодня в {time}', 'home.today.text', {
                time: clock(x.start),
              }),
        go: L('Kirish', 'Join', 'Войти', 'home.join.text'),
      };
    case 'order': {
      const stage = STAGE_LABEL[x.stage][lang === 'en' ? 1 : lang === 'ru' ? 2 : 0];
      const due = x.days === undefined ? '' : daysText(x.days, lang);
      const [note, go] =
        x.need === 'ready'
          ? [
              L(
                'Natija tayyor',
                'The result is ready',
                'Результат готов',
                'home.result-ready.text',
              ),
              L(
                'Natijani ko‘rish',
                'See the result',
                'Посмотреть результат',
                'home.see-result.text',
              ),
            ]
          : x.need === 'price'
            ? [
                L(
                  'Narx tasdig‘ingizni kutmoqda',
                  'The price awaits your answer',
                  'Цена ждёт вашего ответа',
                  'home.price-awaits-answer.text',
                ),
                L('Narxni ko‘rish', 'See the price', 'Посмотреть цену', 'home.see-price.text'),
              ]
            : x.need === 'extra'
              ? [
                  L(
                    'Qo‘shimcha xarajat rozilik kutmoqda',
                    'An extra cost awaits your consent',
                    'Доплата ждёт вашего согласия',
                    'home.extra-cost-awaits.text',
                  ),
                  L('Ko‘rish', 'Review it', 'Посмотреть', 'home.review-extra-cost.text'),
                ]
              : x.need === 'move'
                ? [
                    L(
                      'Yangi muddat taklif qilindi',
                      'A new deadline is proposed',
                      'Предложен новый срок',
                      'home.new-deadline-proposed.text',
                    ),
                    L('Javob berish', 'Answer', 'Ответить', 'home.answer-deadline.text'),
                  ]
                : x.need === 'message'
                  ? [
                      L(
                        'Sizga xabar keldi',
                        'You have a message',
                        'Вам пришло сообщение',
                        'home.have-message.text',
                      ),
                      L(
                        'Xabarni o‘qish',
                        'Read the message',
                        'Прочитать сообщение',
                        'home.read-message.text',
                      ),
                    ]
                  : [
                      stage,
                      L(
                        'Buyurtmani ochish',
                        'Open the order',
                        'Открыть заказ',
                        'home.open-order.text',
                      ),
                    ];
      return {
        icon: PackageCheck,
        kicker: L('Buyurtma', 'Order', 'Заказ', 'home.today-order.text'),
        title: x.title,
        note: [note, due].filter(Boolean).join(' · '),
        go,
        ...(x.days !== undefined && x.days <= 0 ? { urgent: true as const } : {}),
      };
    }
    case 'pay':
      return {
        icon: CreditCard,
        kicker: L('To‘lov', 'Payment', 'Оплата', 'home.payment.text'),
        title: x.title,
        note:
          x.need === 'question'
            ? L(
                'Administrator savol berdi',
                'The administrator asked a question',
                'Администратор задал вопрос',
                'home.administrator-asked-question.text',
              )
            : x.need === 'rejected'
              ? L(
                  'To‘lov tasdiqlanmadi',
                  'Payment not confirmed',
                  'Оплата не подтверждена',
                  'home.payment-not-confirmed.text',
                )
              : L(
                  'Tekshirilmoqda. Qayta pul o‘tkazmang',
                  'Being checked. Do not pay again',
                  'Проверяется. Не платите повторно',
                  'home.being-checked-do-not.text',
                ),
        go:
          x.need === 'question'
            ? L('Javob berish', 'Answer', 'Ответить', 'home.answer.text')
            : x.need === 'rejected'
              ? L(
                  'Sababini ko‘rish',
                  'See the reason',
                  'Посмотреть причину',
                  'home.see-reason.text',
                )
              : L(
                  'Holatini ko‘rish',
                  'See the status',
                  'Посмотреть статус',
                  'home.see-status.text',
                ),
      };
    case 'ask':
      return {
        icon: MessageCircleQuestion,
        kicker: x.report
          ? L(
              'Muammo haqida xabar',
              'Problem report',
              'Сообщение о проблеме',
              'home.problem-report.text',
            )
          : L('Savolingiz', 'Your question', 'Ваш вопрос', 'home.question.text'),
        title: x.title,
        note: x.reply
          ? L('Javob keldi', 'Answered', 'Есть ответ', 'home.answered.text')
          : L(
              'Javob kutilmoqda',
              'Waiting for a reply',
              'Ждёт ответа',
              'home.waiting-for-reply.text',
            ),
        go: x.reply
          ? L('Javobni o‘qish', 'Read the reply', 'Прочитать ответ', 'home.read-reply.text')
          : L('Suhbatni ochish', 'Open the thread', 'Открыть переписку', 'home.open-thread.text'),
      };
    case 'chat':
      return {
        icon: MessageCircle,
        kicker: L(
          'Adminga xabar',
          'Message to the admin',
          'Сообщение админу',
          'home.message-admin.text',
        ),
        title: L(
          'Administrator bilan suhbat',
          'Chat with the administrator',
          'Переписка с администратором',
          'home.chat-with-administrator.label',
        ),
        note: x.reply
          ? L('Javob keldi', 'Answered', 'Есть ответ', 'home.answered-2.text')
          : L(
              'Javob kutilmoqda',
              'Waiting for a reply',
              'Ждёт ответа',
              'home.waiting-for-reply-2.text',
            ),
        go: x.reply
          ? L('Javobni o‘qish', 'Read the reply', 'Прочитать ответ', 'home.read-reply-2.text')
          : L('Suhbatni ochish', 'Open the thread', 'Открыть переписку', 'home.open-thread-2.text'),
      };
    case 'lesson':
      return {
        icon: PlayCircle,
        kicker: x.place.courseTitle,
        title: topic(x.place.topic, x.place.lessonTitle),
        note: spot(x.place),
        go: L('Davom etish', 'Continue', 'Продолжить', 'home.continue-3.text'),
      };
    case 'begin':
      return {
        icon: GraduationCap,
        kicker: L('Kursingiz', 'Your course', 'Ваш курс', 'home.course.text'),
        title: x.title,
        note: L('{n} ta mavzu', '{n} topics', 'Тем: {n}', 'home.course-topics.text', {
          n: x.topics,
        }),
        go: L(
          'Birinchi mavzuni ochish',
          'Open the first topic',
          'Открыть первую тему',
          'home.open-first-topic.text',
        ),
      };
    case 'practice':
      return {
        icon: NotebookPen,
        kicker: L('Xatolarim daftari', 'My mistakes', 'Мои ошибки', 'home.my-mistakes.text'),
        title: x.active
          ? L(
              'Boshlangan mashqni yakunlang',
              'Finish the practice you started',
              'Завершите начатую тренировку',
              'home.finish-practice-started.label',
            )
          : L(
              '5 daqiqalik mashq',
              'A 5-minute practice',
              'Тренировка на 5 минут',
              'home.5-minute-practice.label',
            ),
        ...(x.active
          ? {}
          : {
              note: L(
                '{n} ta xato savol',
                '{n} missed questions',
                'Вопросов с ошибкой: {n}',
                'home.missed-questions.text',
                {
                  n: x.due,
                },
              ),
            }),
        go: L(
          'Mashqni ochish',
          'Open the practice',
          'Открыть тренировку',
          'home.open-practice.text',
        ),
      };
    case 'book':
      return {
        icon: BookOpen,
        kicker: L(
          'O‘qiyotgan kitobingiz',
          'The book you are reading',
          'Вы читаете книгу',
          'home.book-reading.text',
        ),
        title: x.title,
        note: L(
          '{page}-bet / {pages}',
          'Page {page} / {pages}',
          'Стр. {page} / {pages}',
          'home.page.text',
          {
            page: x.page,
            pages: x.pages,
          },
        ),
        go: L('O‘qishda davom etish', 'Keep reading', 'Читать дальше', 'home.keep-reading.text'),
      };
    case 'grant':
      return {
        icon: Globe2,
        kicker: L(
          'Saqlagan imkoniyatingiz',
          'Your saved opportunity',
          'Сохранённая возможность',
          'home.saved-opportunity.text',
        ),
        title: x.title,
        note: [
          daysText(x.days, lang),
          x.left
            ? L(
                '{n} ta hujjat tayyor emas',
                '{n} documents not ready',
                'Не готово документов: {n}',
                'home.documents-not-ready.text',
                { n: x.left },
              )
            : '',
        ]
          .filter(Boolean)
          .join(' · '),
        go: L(
          'Hujjatlarni ko‘rish',
          'See the documents',
          'Посмотреть документы',
          'home.see-documents.text',
        ),
        ...(x.days <= 0 ? { urgent: true as const } : {}),
      };
    case 'saved':
      return {
        icon: Bookmark,
        kicker: L('Saqlangan kitob', 'Saved book', 'Сохранённая книга', 'home.saved-book.text'),
        title: x.title,
        go: L('Kitobni ochish', 'Open the book', 'Открыть книгу', 'home.open-book.text'),
      };
  }
}

/** Salomlashuv ostidagi bir gaplik xulosa («Daftar»): faqat aniq bo'lgan holat yoziladi. */
export function todayLead(mine: Mine, lang: Lang) {
  if (mine.waiting) return '';
  if (mine.fresh)
    return tr(
      lang,
      'Kutubxona va xizmatlar siz uchun ochiq. Kurs o‘qish ixtiyoriy.',
      'The library and services are open to you. Taking a course is optional.',
      'Библиотека и услуги открыты для вас. Учиться на курсе необязательно.',
      'home.library-services-open-taking.text',
    );
  if (mine.todo)
    return tr(
      lang,
      'Bugun {count} ta ishingiz bor.',
      'Things to do today: {count}.',
      'Дел на сегодня: {count}.',
      'home.tasks-count.text',
      {
        count: mine.todo,
      },
    );
  if (mine.lost) return '';
  return tr(
    lang,
    'Bugun shoshilinch ish yo‘q.',
    'Nothing urgent today.',
    'Сегодня срочных дел нет.',
    'home.nothing-urgent-today-2.text',
  );
}

const MORE = 4;
export function TodayCard({
  mine,
  className = 'panel',
  notes = [],
  link = true,
}: {
  mine: Mine;
  className?: string;
  /** administrator eslatmalari: havolasi borida bitta tugma, qolgani — matn */
  notes?: ReminderCard[];
  /** sarlavhadagi «Kabinet» havolasi (sahifaning o'zida bor bo'lsa — kerak emas) */
  link?: boolean;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { items, input } = mine;
  const [first, ...rest] = items;
  const top = first && rowOf(first, lang, input.now);
  const TopIcon = top?.icon;
  return (
    <section
      className={'td ' + className + (mine.waiting && !first ? ' is-wait' : '')}
      id="bugungi-ishlar"
      tabIndex={-1}
      aria-labelledby="td-title"
      aria-busy={mine.waiting || undefined}
      data-testid="today"
    >
      <header className="td-head">
        <h2 id="td-title">{L('Bugun', 'Today', 'Сегодня', 'home.today.title')}</h2>
        {link && (
          <a href="#profile">
            {L('Kabinet', 'Account', 'Кабинет', 'home.account-2.label')}{' '}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
        )}
      </header>
      {top && TopIcon ? (
        <article className={'td-first' + (top.urgent ? ' is-urgent' : '')} data-kind={first.kind}>
          <span className="td-icon" aria-hidden="true">
            <TopIcon size={26} />
          </span>
          <div className="td-text">
            <p className="td-kicker">{top.kicker}</p>
            <h3>{top.title}</h3>
            {top.note && <p className="td-note">{top.note}</p>}
          </div>
          <a className="td-go" href={hashOf(first.href)}>
            {top.go} <ArrowRight size={17} aria-hidden="true" />
          </a>
        </article>
      ) : mine.waiting ? (
        <div className="td-first is-empty" aria-hidden="true" />
      ) : mine.fresh ? (
        <TodayStart />
      ) : (
        !mine.lost && (
          <p className="td-calm">
            {L(
              'Hozir shoshilinch ish yo‘q.',
              'Nothing urgent right now.',
              'Срочных дел сейчас нет.',
              'home.nothing-urgent-right-now.text',
            )}
          </p>
        )
      )}
      {rest.length > 0 && (
        <ul className="td-rows">
          {rest.slice(0, MORE).map((x) => {
            const r = rowOf(x, lang, input.now);
            return (
              <li key={x.key} data-kind={x.kind}>
                <r.icon size={19} aria-hidden="true" />
                <span>
                  <b>{r.title}</b>
                  <small className={r.urgent ? 'is-urgent' : undefined}>
                    {[r.kicker, r.note].filter(Boolean).join(' · ')}
                  </small>
                </span>
                <a href={hashOf(x.href)} aria-label={r.go + ': ' + r.title}>
                  {r.go}
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {rest.length > MORE && (
        <a className="td-all" href="#profile">
          {L(
            'Yana {n} ta — kabinetda',
            '{n} more in your account',
            'Ещё {n} — в кабинете',
            'home.more-in-account.text',
            {
              n: rest.length - MORE,
            },
          )}
        </a>
      )}
      {mine.lost && <Lost retry={mine.retry} />}
      {notes.length > 0 && (
        <ul className="td-notes">
          {notes.map((x) => (
            <li key={x.key}>
              <span>{x.title}</span>
              {x.go && (
                <button type="button" onClick={x.go}>
                  {L('Ochish', 'Open', 'Открыть', 'home.open.button')}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** «Ma'lumot olinmadi» va «Qayta urinish» («0» yoki bo'sh ro'yxat emas). */
export function Lost({ retry }: { retry: () => void }) {
  const { lang } = useApp();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!busy) return;
    const t = setTimeout(() => setBusy(false), 1500);
    return () => clearTimeout(t);
  }, [busy]);
  return (
    <p className="td-lost" role="alert">
      {tr(
        lang,
        'Ma’lumot olinmadi.',
        'Could not load.',
        'Не удалось загрузить.',
        'home.could-not-load.text',
      )}{' '}
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          retry();
        }}
      >
        <RefreshCw size={15} aria-hidden="true" />{' '}
        {tr(lang, 'Qayta urinish', 'Try again', 'Повторить', 'home.try-again.button')}
      </button>
    </p>
  );
}

/** Yangi hisob: nimadan boshlash mumkin. Yopiq bo'lim tugmasi chiqmaydi; kurs — ixtiyoriy. */
export function TodayStart() {
  const { data, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  const shut = data?.user?.closed || [];
  const links = [
    !shut.includes('library') && {
      href: '#library',
      icon: LibraryBig,
      go: L(
        'Kutubxonani ochish',
        'Open the library',
        'Открыть библиотеку',
        'home.open-library.text',
      ),
      hint: L(
        'Kitob, qo‘llanma va namunalar',
        'Books, guides and templates',
        'Книги, пособия и образцы',
        'home.books-guides-templates.text',
      ),
    },
    !!data?.servicesShown &&
      !play &&
      !shut.includes('services') && {
        href: '#services',
        icon: Briefcase,
        go: L(
          'Xizmatlarni ko‘rish',
          'See the services',
          'Посмотреть услуги',
          'home.see-services.text',
        ),
        hint: L(
          'Taqdimot, dizayn, tarjima',
          'Slides, design, translation',
          'Презентации, дизайн, перевод',
          'home.start-services.text',
        ),
      },
    !shut.includes('lessons') && {
      href: '#courses',
      icon: GraduationCap,
      go: L('Kurslarni ko‘rish', 'See the courses', 'Посмотреть курсы', 'home.see-courses.text'),
      hint: L(
        'Ixtiyoriy: xohlasangiz o‘qiysiz',
        'Optional: study if you like',
        'По желанию: учитесь, если хотите',
        'home.optional-study-if-like.text',
      ),
    },
  ].filter((x) => x !== false);
  return (
    <div className="td-start">
      <p>
        {L(
          'Saytdan kurssiz ham foydalanasiz. Nimadan boshlaysiz?',
          'You can use the site without a course. Where would you like to start?',
          'Сайтом можно пользоваться и без курса. С чего начнёте?',
          'home.can-use-site-without.text',
        )}
      </p>
      <nav aria-label={L('Boshlash', 'Start', 'Начать', 'home.start.aria')}>
        {links.map((x) => (
          <a key={x.href} href={x.href}>
            <x.icon size={22} aria-hidden="true" />
            <span>
              <b>{x.go}</b>
              <small>{x.hint}</small>
            </span>
            <ArrowRight size={17} aria-hidden="true" />
          </a>
        ))}
      </nav>
    </div>
  );
}

/** Guruh reytingi o'rnida: guruhi hali tasdiqlanmagan yoki guruhsiz o'qiydigan odamga (bo'sh jadval emas). */
export function NoGroupRanking() {
  const { data, lang } = useApp();
  const pending = data && groupState(data)?.state === 'pending';
  return (
    <div className="soft-empty panel" data-testid="no-group-ranking">
      <p>
        {pending
          ? tr(
              lang,
              'Guruh reytingi so‘rovingiz tasdiqlangach ochiladi. O‘z ballaringiz kabinetda ko‘rinadi.',
              'The group ranking opens once your request is approved. Your own points are in your account.',
              'Рейтинг группы откроется после подтверждения запроса. Ваши баллы видны в кабинете.',
              'points.group-ranking-opens-once.empty',
            )
          : tr(
              lang,
              'Reyting guruh ichida yuritiladi. O‘z ballaringiz kabinetda ko‘rinadi.',
              'The ranking is kept within a group. Your own points are in your account.',
              'Рейтинг ведётся внутри группы. Ваши баллы видны в кабинете.',
              'points.ranking-kept-within-group.empty',
            )}
      </p>
      <a href="#profile">{tr(lang, 'Kabinet', 'Account', 'Кабинет', 'points.account.label')}</a>
    </div>
  );
}
