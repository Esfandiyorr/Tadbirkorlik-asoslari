'use client';
import { useState, type ReactNode } from 'react';
import {
  ArrowRight,
  Award,
  Bookmark,
  CalendarClock,
  GraduationCap,
  LogOut,
  MessageCircleQuestion,
  PackageCheck,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { achievementsOf } from './achievements';
import { useCabinet } from './cabinet-feed';
import { useLearnFeed } from './learn-feed';
import { adminChatPath } from './nav';
import { daysText, hashOf, Lost, useMine, type Mine } from './today';
import { SubscriberMark, usePremium } from './premium';
import { useSkin } from './skin';
import { skinsShown } from './skin-names';
import { Button } from './ui/button';
import { got, lost, type Part } from '@/lib/cabinet';
import { lessonHref } from '@/lib/lesson-questions';
import { roleLabel, t } from '@/lib/i18n';
import { courseTotals, dueText, num, tr } from '@/lib/points';
import { STAGE_LABEL } from '@/lib/services';
import { bookHref, deadlines, groupState, learns } from '@/lib/today';
import { studiedCourses } from '@/lib/home-facts';
import type { Vars } from '@/lib/cms/runtime';

/* 🗂 12: shaxsiy kabinet (#profile) — tarix va boshqaruv bitta joyda: 8 ta ixcham bo'lim, har biri o'z joyiga olib
   boradi (dars — aynan slaydga, kitob — betga, savol — o'sha suhbatga, buyurtma — o'sha buyurtmaga). Navbatdagi ish
   — «Bugun»da. Bu yerda hech narsa saqlanmaydi: hammasi o'z bo'limidan o'qiladi (GET /api/cabinet, /api/learn).
   Yopiq bo'lim umuman chiqmaydi; o'qib bo'lmagani «Ma'lumot olinmadi» va «Qayta urinish» bilan turadi. */
type T = (uz: string, en: string, ru: string, key?: string, vars?: Vars) => string;
const SHOWN = 4;

export function Cabinet() {
  const mine = useMine();
  const { data, lang } = useApp();
  if (!mine || !data?.user) return null;
  const L: T = (uz, en, ru, key, vars) => tr(lang, uz, en, ru, key, vars);
  const student = data.user.role === 'student';
  return (
    <div className="cabinet" data-testid="cabinet">
      <Head mine={mine} L={L} />
      <div className="cb-grid">
        <Courses mine={mine} L={L} />
        {/* tegishli bo'limlar: guruh — kursga yozilganga, muddatlar — kursi yoki muddatli ishi borga */}
        {student && <Group L={L} />}
        {student && <Deadlines mine={mine} L={L} />}
        <Orders mine={mine} L={L} />
        <Asks mine={mine} L={L} />
        <Saved mine={mine} L={L} />
        <Awards mine={mine} L={L} />
        <Setup L={L} />
      </div>
    </div>
  );
}

function Head({ mine, L }: { mine: Mine; L: T }) {
  const { data, lang, logout } = useApp();
  const { premium } = usePremium();
  const d = data!,
    u = d.user!;
  const staff = u.role !== 'student' || !!u.duties?.length;
  const totals = courseTotals(d);
  const state = premium?.state;
  return (
    <header className="cb-head">
      <span className="profile-avatar" aria-hidden="true">
        {u.name
          .split(' ')
          .map((x) => x[0])
          .slice(0, 2)
          .join('')}
      </span>
      <div className="cb-who">
        <h1>{L('Kabinet', 'Account', 'Кабинет', 'cabinet.account.title')}</h1>
        <p>
          {u.name}
          {state?.active && !state.staff && <SubscriberMark />}
          {' · '}
          {roleLabel(lang, u.role, u.learnerType, d.mode)}
        </p>
        {/* shaxsiy natija guruh tasdiqlanmagan bo'lsa ham ochiq; kurs o'qimaydigan odamga soxta «0» chiqmaydi */}
        {u.role === 'student' && u.readingHistory && mine.learning && (
          <p className="cb-score">
            <b>{num(u.academicPoints ?? totals.points)}</b>{' '}
            {L('ball', 'points', 'баллов', 'cabinet.points.text')} ·{' '}
            <b>
              {totals.read}/{totals.lessons}
            </b>{' '}
            {L('mavzu o‘qilgan', 'topics read', 'тем прочитано', 'cabinet.read-count.text')}
          </p>
        )}
      </div>
      {staff ? (
        <a className="cb-main" href="#ishlar">
          {L('Bugungi ishlar', 'Work queue', 'Рабочие задачи', 'cabinet.work-queue.label')}{' '}
          <ArrowRight size={17} aria-hidden="true" />
        </a>
      ) : (
        <a className="cb-main" href="#home">
          {mine.todo
            ? L('Bugun: {n} ta ish', 'Today: {n}', 'Сегодня: {n}', 'cabinet.today.text', {
                n: mine.todo,
              })
            : L('Bugun', 'Today', 'Сегодня', 'cabinet.today.label')}{' '}
          <ArrowRight size={17} aria-hidden="true" />
        </a>
      )}
      <Button variant="outline" className="cb-out" onClick={() => void logout()}>
        <LogOut size={16} aria-hidden="true" />
        {t(lang, 'logout', 'cabinet.log-out.button')}
      </Button>
    </header>
  );
}

/** Bitta bo'lim: sarlavha, ko'pi bilan bir necha qator va bitta «hammasi» havolasi. */
function Box({
  id,
  icon: Icon,
  title,
  all,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  all?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section className="cb-box panel" data-box={id} aria-labelledby={'cb-' + id}>
      <h2 id={'cb-' + id}>
        <Icon size={19} aria-hidden="true" /> {title}
      </h2>
      {children}
      {all && (
        <a className="cb-all" href={hashOf(all.href)}>
          {all.label} <ArrowRight size={15} aria-hidden="true" />
        </a>
      )}
    </section>
  );
}
function Line({
  href,
  title,
  note,
  mark,
}: {
  href: string;
  title: string;
  note?: string;
  /** diqqat: new — yangilik (javob keldi, natija tayyor), late — muddati bugun yoki o'tgan */
  mark?: 'new' | 'late' | false;
}) {
  return (
    <li>
      <a href={hashOf(href)}>
        <span>
          <b>{title}</b>
          {note && <small className={mark ? 'is-' + mark : undefined}>{note}</small>}
        </span>
        <ArrowRight size={16} aria-hidden="true" />
      </a>
    </li>
  );
}
/** Manba holati: yo'lda, o'qib bo'lmadi yoki kelgan ro'yxat. */
function Source<V>({
  part,
  mine,
  children,
}: {
  part: Part<V> | undefined;
  mine: Mine;
  children: (v: V) => ReactNode;
}) {
  const v = got(part);
  if (v !== undefined) return children(v);
  return mine.waiting ? <p className="cb-wait" aria-busy="true" /> : <Lost retry={mine.retry} />;
}
/** Bo'lim yopiq: javob kelgan, lekin shu maydon yo'q (xato emas). */
const useClosed = () => {
  const { feed } = useCabinet();
  return (part: Part<unknown> | undefined) => !!feed && !part;
};

function Courses({ mine, L }: { mine: Mine; L: T }) {
  const { data } = useApp();
  const learn = useLearnFeed();
  const d = data!;
  if (d.user?.closed?.includes('lessons')) return null;
  const places = learn.feed?.resume?.by;
  const list = studiedCourses({ d, places });
  const failed = (!learn.feed && learn.failed) || !!learn.feed?.lost?.includes('resume');
  return (
    <Box
      id="courses"
      icon={GraduationCap}
      title={L('Kurslarim', 'My courses', 'Мои курсы', 'cabinet.my-courses.aria')}
      all={{
        href: 'courses',
        label: L('Hamma kurslar', 'All courses', 'Все курсы', 'cabinet.all-courses.label'),
      }}
    >
      {list.length > 0 ? (
        <ul>
          {list.slice(0, SHOWN).map((c) => {
            const p = places?.[c.id];
            const read =
              c.fact.kind === 'read'
                ? L(
                    '{read}/{total} mavzu',
                    '{read}/{total} topics',
                    'Темы: {read}/{total}',
                    'cabinet.topics-read-of.text',
                    {
                      read: c.fact.read,
                      total: c.fact.total,
                    },
                  )
                : '';
            const spot =
              p &&
              L(
                '{topic}-mavzu, {slide}-slayd',
                'topic {topic}, slide {slide}',
                'тема {topic}, слайд {slide}',
                'cabinet.topic-slide.text',
                { topic: p.topic, slide: p.slide + 1 },
              );
            return (
              <Line
                key={c.id}
                href={p ? lessonHref(p.lesson, p.slide) : 'course/' + c.id}
                title={d.courses.find((x) => x.id === c.id)?.title || c.id}
                note={[spot, read].filter(Boolean).join(' · ')}
              />
            );
          })}
        </ul>
      ) : (
        !failed && (
          <p className="cb-empty">
            {L(
              'Kurs boshlamagansiz. Kurs o‘qish ixtiyoriy.',
              'You have not started a course. Courses are optional.',
              'Вы ещё не начали курс. Учиться необязательно.',
              'cabinet.have-not-started-course.empty',
            )}
          </p>
        )
      )}
      {failed && <Lost retry={mine.retry} />}
    </Box>
  );
}

function Group({ L }: { L: T }) {
  const { data } = useApp();
  const d = data!,
    u = d.user!;
  const g = groupState(d);
  // kursga kirmagan odamdan guruh so'ralmaydi
  if (!g || g.state === 'out' || u.closed?.includes('lessons')) return null;
  const hidden = u.leaderboardVisible === false;
  return (
    <Box
      id="group"
      icon={Users}
      title={L('Guruhim', 'My group', 'Моя группа', 'cabinet.my-group.aria')}
      all={{
        href: 'course/' + g.course,
        label:
          g.state === 'approved'
            ? L('Kursni ochish', 'Open the course', 'Открыть курс', 'cabinet.open-course.label')
            : g.state === 'pending'
              ? L(
                  'Kursda o‘zgartirish',
                  'Change it in the course',
                  'Изменить в курсе',
                  'cabinet.change-it-in-course.label',
                )
              : L(
                  'Kurs ichida tanlash',
                  'Choose inside the course',
                  'Выбрать внутри курса',
                  'cabinet.choose-inside-course.label',
                ),
      }}
    >
      <div className="cb-group" data-state={g.state}>
        {g.state === 'approved' ? (
          <>
            <p>
              <b>{g.group}</b>
              <span className="cb-tag is-ok">
                {L('Tasdiqlangan', 'Approved', 'Подтверждена', 'cabinet.approved.text')}
              </span>
            </p>
            <small>
              {hidden
                ? L(
                    'Reytingda ko‘rinmaysiz (sozlamalarda o‘zgartiriladi).',
                    'You are hidden in the ranking (change it in settings).',
                    'Вас не видно в рейтинге (меняется в настройках).',
                    'cabinet.hidden-in-ranking-change.text',
                  )
                : L(
                    'Guruhni o‘qituvchi yoki administrator almashtiradi.',
                    'A teacher or the administrator can change the group.',
                    'Группу меняет преподаватель или администратор.',
                    'cabinet.teacher-administrator-can-change.text',
                  )}
            </small>
            {!u.closed?.includes('ranking') && (
              <a className="cb-in" href="#ranking">
                {L(
                  'Guruh reytingi',
                  'Group ranking',
                  'Рейтинг группы',
                  'cabinet.group-ranking.label',
                )}
              </a>
            )}
          </>
        ) : g.state === 'pending' ? (
          <>
            <p>
              <b>{g.group}</b>
              <span className="cb-tag">
                {L(
                  'Tasdiq kutilmoqda',
                  'Awaiting approval',
                  'Ждёт подтверждения',
                  'cabinet.awaiting-approval.text',
                )}
              </span>
            </p>
            <small>
              {L(
                'Darslar va o‘z natijangiz ochiq. Guruh jurnali va reytingi tasdiqdan keyin ochiladi.',
                'Lessons and your own results are open. The group journal and ranking open after approval.',
                'Уроки и ваши результаты открыты. Журнал и рейтинг группы откроются после подтверждения.',
                'cabinet.lessons-own-results-open.text',
              )}
            </small>
          </>
        ) : (
          <p className="cb-empty">
            {L(
              'Guruhsiz o‘qiyapsiz. Istasangiz, kurs ichida guruh tanlaysiz.',
              'You study without a group. You can choose one inside the course.',
              'Вы учитесь без группы. При желании выберите её внутри курса.',
              'cabinet.study-without-group-can.empty',
            )}
          </p>
        )}
      </div>
    </Box>
  );
}

function Deadlines({ mine, L }: { mine: Mine; L: T }) {
  const { lang } = useApp();
  const [all, setAll] = useState(false);
  const { feed } = useCabinet();
  const list = deadlines(mine.input);
  const failed = lost(feed?.orders) || (!feed && !mine.waiting);
  if (!list.length && !mine.learning && !failed) return null;
  return (
    <Box
      id="deadlines"
      icon={CalendarClock}
      title={L('Muddatlar', 'Deadlines', 'Сроки', 'cabinet.deadlines.aria')}
    >
      {list.length > 0 ? (
        <ul>
          {list.slice(0, all ? 50 : SHOWN).map((x) => {
            const when = x.kind === 'order' ? null : dueText(x.due, lang);
            return (
              <Line
                key={x.key}
                href={x.href}
                title={
                  x.kind === 'topic'
                    ? L(
                        '{topic}-mavzu: {title}',
                        'Topic {topic}: {title}',
                        'Тема {topic}: {title}',
                        'cabinet.topic.text',
                        {
                          topic: x.topic,
                          title: x.title,
                        },
                      )
                    : x.title
                }
                note={
                  x.kind === 'order'
                    ? daysText(x.days, lang)
                    : x.kind === 'live'
                      ? when!.date
                      : when!.date + ' · ' + when!.left
                }
                mark={x.days <= 0 && 'late'}
              />
            );
          })}
        </ul>
      ) : (
        !failed &&
        !mine.waiting && (
          <p className="cb-empty">
            {L(
              'Yaqin muddat yo‘q.',
              'No upcoming deadlines.',
              'Ближайших сроков нет.',
              'cabinet.no-upcoming-deadlines.empty',
            )}
          </p>
        )
      )}
      {!all && list.length > SHOWN && (
        <button type="button" className="cb-all" onClick={() => setAll(true)}>
          {L('Yana {n} ta', '{n} more', 'Ещё {n}', 'cabinet.more.text', { n: list.length - SHOWN })}
        </button>
      )}
      {failed && <Lost retry={mine.retry} />}
    </Box>
  );
}

function Orders({ mine, L }: { mine: Mine; L: T }) {
  const { lang } = useApp();
  const { feed } = useCabinet();
  const closed = useClosed();
  if (closed(feed?.orders)) return null;
  const has = !!got(feed?.orders)?.length;
  return (
    <Box
      id="orders"
      icon={PackageCheck}
      title={L('Buyurtmalarim', 'My orders', 'Мои заказы', 'cabinet.my-orders.aria')}
      all={
        has
          ? {
              href: 'services/mine',
              label: L('Hamma buyurtmalar', 'All orders', 'Все заказы', 'cabinet.all-orders.label'),
            }
          : {
              href: 'services',
              label: L(
                'Xizmatlarni ko‘rish',
                'See the services',
                'Посмотреть услуги',
                'cabinet.see-services.label',
              ),
            }
      }
    >
      <Source part={feed?.orders} mine={mine}>
        {(list) =>
          list.length ? (
            <ul>
              {[...list]
                .sort((a, b) => Number(b.active) - Number(a.active) || b.at - a.at)
                .slice(0, SHOWN)
                .map((o) => (
                  <Line
                    key={o.id}
                    href={'services/mine/' + o.id}
                    title={o.title}
                    note={
                      STAGE_LABEL[o.stage][lang === 'en' ? 1 : lang === 'ru' ? 2 : 0] +
                      (o.need === 'message'
                        ? ' · ' +
                          L(
                            'yangi xabar',
                            'new message',
                            'новое сообщение',
                            'cabinet.new-message.text',
                          )
                        : '')
                    }
                    mark={!!o.need && 'new'}
                  />
                ))}
            </ul>
          ) : (
            <p className="cb-empty">
              {L(
                'Buyurtma bermagansiz.',
                'You have no orders.',
                'Заказов нет.',
                'cabinet.have-no-orders.empty',
              )}
            </p>
          )
        }
      </Source>
    </Box>
  );
}

function Asks({ mine, L }: { mine: Mine; L: T }) {
  const { data } = useApp();
  const { feed } = useCabinet();
  const closed = useClosed();
  const noAsks = closed(feed?.asks),
    noChat = closed(feed?.chat);
  if (noAsks && noChat) return null;
  const chat = got(feed?.chat);
  const asks = got(feed?.asks) || [];
  const failed = lost(feed?.asks) || lost(feed?.chat) || (!feed && !mine.waiting);
  const reply = L('Javob keldi', 'Answered', 'Есть ответ', 'cabinet.answered.text'),
    wait = L(
      'Javob kutilmoqda',
      'Waiting for a reply',
      'Ждёт ответа',
      'cabinet.waiting-for-reply.text',
    ),
    seen = L('Javob o‘qilgan', 'Reply read', 'Ответ прочитан', 'cabinet.reply-read.text');
  return (
    <Box
      id="asks"
      icon={MessageCircleQuestion}
      title={L('Savollarim', 'My questions', 'Мои вопросы', 'cabinet.my-questions.aria')}
      all={
        !noAsks && asks.length > 0
          ? {
              href: 'savollar',
              label: L(
                'Hamma savollar',
                'All questions',
                'Все вопросы',
                'cabinet.all-questions.label',
              ),
            }
          : noChat
            ? undefined
            : {
                href: adminChatPath(data),
                label: L(
                  'Adminga yozish',
                  'Message the admin',
                  'Написать админу',
                  'cabinet.message-admin.label',
                ),
              }
      }
    >
      {(chat || asks.length > 0) && (
        <ul>
          {chat && (
            <Line
              href={adminChatPath(data)}
              title={L(
                'Administrator bilan suhbat',
                'Chat with the administrator',
                'Переписка с администратором',
                'cabinet.chat-with-administrator.aria',
              )}
              note={chat.reply ? reply : chat.wait ? wait : seen}
              mark={chat.reply && 'new'}
            />
          )}
          {asks.slice(0, SHOWN).map((x) => (
            <Line
              key={x.ref}
              href={'savollar/' + x.ref}
              title={x.title}
              note={x.reply ? reply : x.wait ? wait : seen}
              mark={x.reply && 'new'}
            />
          ))}
        </ul>
      )}
      {!chat && !asks.length && !failed && !mine.waiting && (
        <p className="cb-empty">
          {L(
            'Savol yubormagansiz.',
            'You have not asked anything yet.',
            'Вопросов пока нет.',
            'cabinet.have-not-asked-anything.empty',
          )}
        </p>
      )}
      {failed && <Lost retry={mine.retry} />}
    </Box>
  );
}

function Saved({ mine, L }: { mine: Mine; L: T }) {
  const { feed } = useCabinet();
  const closed = useClosed();
  if (closed(feed?.books)) return null;
  return (
    <Box
      id="saved"
      icon={Bookmark}
      title={L('Saqlanganlar', 'Saved', 'Сохранённое', 'cabinet.saved.aria')}
      all={{
        href: 'library',
        label: L(
          'Kutubxonani ochish',
          'Open the library',
          'Открыть библиотеку',
          'cabinet.open-library.label',
        ),
      }}
    >
      <Source part={feed?.books} mine={mine}>
        {(list) =>
          list.length ? (
            <ul>
              {list.slice(0, SHOWN).map((b) => (
                <Line
                  key={b.id}
                  href={bookHref(b)}
                  title={b.title}
                  note={
                    b.page
                      ? L(
                          '{page}-betda to‘xtagansiz',
                          'You stopped at page {page}',
                          'Вы остановились на стр. {page}',
                          'cabinet.stopped-page.text',
                          {
                            page: b.page,
                          },
                        )
                      : b.done
                        ? L('O‘qib bo‘lingan', 'Finished', 'Прочитана', 'cabinet.finished.text')
                        : L('Saqlangan', 'Saved', 'Сохранена', 'cabinet.saved.text')
                  }
                />
              ))}
            </ul>
          ) : (
            <p className="cb-empty">
              {L(
                'Kutubxonada ❤️ bosilgan kitoblar shu yerda turadi.',
                'Books you mark with ❤️ in the library appear here.',
                'Здесь будут книги, отмеченные ❤️ в библиотеке.',
                'cabinet.books-mark-with-in.empty',
              )}
            </p>
          )
        }
      </Source>
    </Box>
  );
}

function Awards({ mine, L }: { mine: Mine; L: T }) {
  const { data, lang } = useApp();
  const { feed } = useCabinet();
  const d = data!;
  const badges = d.user?.role === 'student' && !d.user.closed?.includes('badges') && learns(d);
  const got_ = badges ? achievementsOf(d).filter((a) => a.value >= a.goal) : [];
  const certs = got(feed?.certs) || [];
  const failed = lost(feed?.certs) || (!feed && !mine.waiting);
  const i = lang === 'en' ? 1 : lang === 'ru' ? 2 : 0;
  return (
    <Box
      id="awards"
      icon={Award}
      title={L(
        'Yutuqlar va sertifikatlar',
        'Achievements and certificates',
        'Достижения и сертификаты',
        'cabinet.achievements-certificates.aria',
      )}
      {...(badges
        ? {
            all: {
              href: 'badges',
              label: L(
                'Hamma yutuqlar',
                'All achievements',
                'Все достижения',
                'cabinet.all-achievements.label',
              ),
            },
          }
        : {})}
    >
      {certs.length > 0 && (
        <ul>
          {certs.slice(0, SHOWN).map((c) => (
            <Line
              key={c.id}
              href={'sertifikat/' + c.id}
              title={L(
                'Yakuniy test sertifikati',
                'Final test certificate',
                'Сертификат итогового теста',
                'cabinet.final-test-certificate.aria',
              )}
              note={L(
                'Natija: {pct}%',
                'Result: {pct}%',
                'Результат: {pct}%',
                'cabinet.result.text',
                {
                  pct: c.pct,
                },
              )}
            />
          ))}
        </ul>
      )}
      {got_.length > 0 && (
        <p className="cb-badges">
          {got_.slice(-6).map((a) => (
            <span key={a.id}>{a.name[i]}</span>
          ))}
        </p>
      )}
      {!certs.length && !got_.length && !failed && !mine.waiting && (
        <p className="cb-empty">
          {L(
            'Kurs o‘qisangiz, yutuq va sertifikatlaringiz shu yerda turadi.',
            'If you take a course, your achievements and certificates appear here.',
            'Если будете учиться на курсе, достижения и сертификаты появятся здесь.',
            'cabinet.if-take-course-achievements.empty',
          )}
        </p>
      )}
      {failed && <Lost retry={mine.retry} />}
    </Box>
  );
}

function Setup({ L }: { L: T }) {
  // dizayn tanlash hammaga ochiq emas (06): yopiq bo'lsa qulfli sahifaga olib boradigan qator chiqmaydi
  const { view, ready } = useSkin();
  return (
    <Box
      id="settings"
      icon={Settings}
      title={L('Sozlamalar', 'Settings', 'Настройки', 'cabinet.settings.aria')}
    >
      <ul>
        <Line
          href="profile/sozlamalar"
          title={L(
            'Profil va xavfsizlik',
            'Profile and security',
            'Профиль и безопасность',
            'cabinet.profile-security.aria',
          )}
          note={L(
            'Ism, parol, bildirishnomalar',
            'Name, password, notifications',
            'Имя, пароль, уведомления',
            'cabinet.name-password-notifications.text',
          )}
        />
        {ready && skinsShown(view) && (
          <Line
            href="dizaynlar"
            title={L('Sayt ko‘rinishi', 'Site design', 'Вид сайта', 'cabinet.site-design.aria')}
            note={L(
              'Dizayn va rasm tanlash',
              'Choose a design and picture',
              'Выбор дизайна и картинки',
              'cabinet.choose-design-picture.text',
            )}
          />
        )}
      </ul>
    </Box>
  );
}
