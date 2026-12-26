'use client';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from './provider';
import { achievementsOf } from '@/lib/achievements';
import { Activity } from './cabinet-activity';
import { useCabinet } from './cabinet-feed';
import { Head } from './cabinet-head';
import { Box, Line, Pic, Source, useClosed, type T } from './cabinet-parts';
import { useCmsImage } from './cms/live';
import { CmsImg } from './cms/picture';
import { useLearnFeed } from './learn-feed';
import { useMenu } from './menu-place';
import { adminChatPath } from './nav';
import { daysText, hashOf, Lost, TodayStart, useMine, type Mine } from './today';
import { PremiumSideCard } from './premium';
import { useSkin } from './skin';
import { skinsShown } from './skin-names';
import { usePayOn } from './pay/store';
import { got, lost, type CabinetPay } from '@/lib/cabinet';
import { courseSlot } from '@/lib/cms/slots';
import { lessonHref } from '@/lib/lesson-questions';
import type { ApplyState } from '@/lib/teacher-apply';
import { dueText, tr } from '@/lib/points';
import { STAGE_LABEL } from '@/lib/services';
import { money } from '@/lib/commerce/money';
import { dayDot } from '@/lib/passport';
import { bookHref, deadlines, groupState, learns } from '@/lib/today';
import { studiedCourses } from '@/lib/home-facts';

/* 🗂 12: shaxsiy kabinet (#profile) — tarix va boshqaruv bitta joyda. Tepada profil kartasi (cabinet-head.tsx), keyin
   kurslar yo'li va rasmli bo'limlar, yon ustunda guruh, muddatlar va so'nggi faollik (cabinet-activity.tsx), oxirida
   sozlamalar. Har qator o'z joyiga olib boradi (dars — aynan slaydga, kitob — betga, savol — o'sha suhbatga,
   buyurtma — o'sha buyurtmaga). Bu yerda hech narsa saqlanmaydi: hammasi o'z bo'limidan o'qiladi (GET /api/cabinet,
   /api/learn). Yopiq bo'lim umuman chiqmaydi; o'qib bo'lmagani «Ma'lumot olinmadi» va «Qayta urinish» bilan turadi. */
const SHOWN = 3,
  DUE = 4;

export function Cabinet() {
  const mine = useMine();
  const { data, lang } = useApp();
  if (!mine || !data?.user) return null;
  const L: T = (uz, en, ru, key, vars) => tr(lang, uz, en, ru, key, vars);
  const student = data.user.role === 'student';
  return (
    <div className="cabinet" data-testid="cabinet">
      <Head mine={mine} L={L} />
      <div className="cb-cols">
        <Courses mine={mine} L={L} />
        <div className="cb-side">
          {/* guruh — kursga yozilganga, muddatlar — kursi yoki muddatli ishi borga, boshlash — kurssiz odamga */}
          {student && <Group L={L} />}
          {student && <Deadlines mine={mine} L={L} />}
          {student && <Start mine={mine} L={L} />}
          <Premium />
          <Activity mine={mine} L={L} />
        </div>
        <div className="cb-tiles">
          <Orders mine={mine} L={L} />
          <Purchases mine={mine} L={L} />
          <Asks mine={mine} L={L} />
          <Saved mine={mine} L={L} />
          <Grants mine={mine} L={L} />
          <Passport mine={mine} L={L} />
          <Awards mine={mine} L={L} />
          <Teach mine={mine} L={L} />
          <Invite L={L} />
        </div>
      </div>
      <Setup L={L} />
    </div>
  );
}

/** Obuna kartasi: chap menyuda turgan bo'lsa takrorlanmaydi; ko'rinish qoidasi — o'zida (premium.tsx). */
function Premium() {
  const { layout, mini } = useMenu();
  return layout === 'side' && !mini ? null : <PremiumSideCard className="is-cabinet" />;
}

function Start({ mine, L }: { mine: Mine; L: T }) {
  if (mine.learning || mine.waiting) return null;
  return (
    <Box
      id="start"
      pic="🧭"
      title={L(
        'Nimadan boshlash',
        'Where to start',
        'С чего начать',
        'cabinet.where-to-start.title',
      )}
    >
      <TodayStart />
    </Box>
  );
}

/** Kurs rasmi: administrator qo'ygan muqova yoki kurs belgisi. */
function CoursePic({ id, service }: { id: string; service: boolean }) {
  const placed = useCmsImage(courseSlot(id));
  if (placed)
    return (
      <span className="cb-pic cb-cover" aria-hidden="true">
        <CmsImg img={placed} sizes="72px" />
      </span>
    );
  return <Pic id={service ? 'course-service' : 'course'} icon={service ? '🤵' : '🚀'} />;
}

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
      pic="🎓"
      title={L('Kurslarim', 'My courses', 'Мои курсы', 'cabinet.my-courses.aria')}
      count={list.length}
      all={{
        href: 'courses',
        label: L('Hamma kurslar', 'All courses', 'Все курсы', 'cabinet.all-courses.label'),
      }}
    >
      {list.length > 0 ? (
        <ol className="cb-road">
          {list.slice(0, 4).map((c) => {
            const p = places?.[c.id];
            const course = d.courses.find((x) => x.id === c.id);
            const read = c.fact.kind === 'read' ? c.fact.read : null,
              total = c.fact.total;
            const done = read !== null && total > 0 && read >= total;
            const state = done ? 'done' : p || read ? 'now' : 'new';
            const spot =
              p &&
              L(
                '{topic}-mavzu, {slide}-slayd',
                'topic {topic}, slide {slide}',
                'тема {topic}, слайд {slide}',
                'cabinet.topic-slide.text',
                { topic: p.topic, slide: p.slide + 1 },
              );
            const topics =
              read !== null &&
              L(
                '{read}/{total} mavzu',
                '{read}/{total} topics',
                'Темы: {read}/{total}',
                'cabinet.topics-read-of.text',
                { read, total },
              );
            return (
              <li key={c.id} data-state={state}>
                <a href={hashOf(p ? lessonHref(p.lesson, p.slide) : 'course/' + c.id)}>
                  <CoursePic id={c.id} service={course?.illustration === 'service'} />
                  <span className="cb-road-text">
                    <b>{course?.title || c.id}</b>
                    <small>{[spot, topics].filter(Boolean).join(' · ')}</small>
                    {read !== null && (
                      <i className="cb-bar" aria-hidden="true">
                        <i style={{ width: (total ? (read * 100) / total : 0) + '%' }} />
                      </i>
                    )}
                  </span>
                  <span className="cb-tag" data-tag={state}>
                    {done
                      ? L('Tugallangan', 'Completed', 'Пройден', 'cabinet.completed.text')
                      : state === 'now'
                        ? L('O‘qilmoqda', 'In progress', 'В процессе', 'cabinet.in-progress.text')
                        : L('Boshlanmagan', 'Not started', 'Не начат', 'cabinet.not-started.text')}
                  </span>
                  <span className="cb-go" aria-hidden="true">
                    <ArrowRight size={18} />
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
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
      pic="👥"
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
  const failed = lost(feed?.orders) || lost(feed?.grants) || (!feed && !mine.waiting);
  if (!list.length && !mine.learning && !failed) return null;
  return (
    <Box
      id="deadlines"
      pic="📅"
      title={L('Muddatlar', 'Deadlines', 'Сроки', 'cabinet.deadlines.aria')}
      count={list.length}
    >
      {list.length > 0 ? (
        <ul>
          {list.slice(0, all ? 50 : DUE).map((x) => {
            const byDay = x.kind === 'order' || x.kind === 'grant';
            const when = byDay ? null : dueText(x.due, lang);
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
                  byDay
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
      {!all && list.length > DUE && (
        <button type="button" className="cb-all" onClick={() => setAll(true)}>
          {L('Yana {n} ta', '{n} more', 'Ещё {n}', 'cabinet.more.text', { n: list.length - DUE })}
        </button>
      )}
      {failed && <Lost retry={mine.retry} />}
    </Box>
  );
}

/** 💳 15: xaridlar va to'lov holati. Birorta xarid bo'lmasa — bo'lim chiqmaydi (bo'sh quti kerak emas). */
function Purchases({ mine, L }: { mine: Mine; L: T }) {
  const { lang } = useApp();
  const { feed } = useCabinet();
  const list = got(feed?.pays);
  if (!feed?.pays || (list && !list.length)) return null;
  const note = (p: CabinetPay) =>
    p.need === 'question'
      ? L(
          'Savolga javob kerak',
          'A question to answer',
          'Нужен ваш ответ',
          'cabinet.question-answer.text',
        )
      : p.need === 'rejected'
        ? L(
            'To‘lov tasdiqlanmadi',
            'Payment not confirmed',
            'Оплата не подтверждена',
            'cabinet.payment-not-confirmed.text',
          )
        : p.state === 'checking'
          ? L('Tekshirilmoqda', 'Being checked', 'Проверяется', 'cabinet.being-checked.text')
          : p.state === 'paid'
            ? L('To‘langan', 'Paid', 'Оплачено', 'cabinet.paid.text')
            : p.state === 'refunded'
              ? L('Pul qaytarilgan', 'Refunded', 'Деньги возвращены', 'cabinet.refunded.text')
              : L('To‘lanmagan', 'Not paid', 'Не оплачено', 'cabinet.not-paid.text');
  return (
    <Box
      id="purchases"
      pic="💳"
      title={L('Xaridlarim', 'My purchases', 'Мои покупки', 'cabinet.my-purchases.aria')}
      count={list?.length}
      all={{
        href: 'xaridlar',
        label: L('Hamma xaridlar', 'All purchases', 'Все покупки', 'cabinet.all-purchases.label'),
      }}
    >
      <Source part={feed.pays} mine={mine}>
        {(v) => (
          <ul>
            {[...v]
              .sort((a, b) => Number(!!b.need) - Number(!!a.need) || b.at - a.at)
              .slice(0, SHOWN)
              .map((p) => (
                <Line
                  key={p.id}
                  href={'xaridlar/' + p.id}
                  title={p.title}
                  note={note(p) + ' · ' + money(p.amount, lang)}
                  mark={!!p.need && 'new'}
                />
              ))}
          </ul>
        )}
      </Source>
    </Box>
  );
}

/** 🎓 16.1: «O'qituvchi bo'lish» — har kimga ochiq; ariza yuborilgan bo'lsa holati shu yerda ko'rinadi. */
function Teach({ mine, L }: { mine: Mine; L: T }) {
  const { feed } = useCabinet();
  if (!feed?.teach) return null;
  const s = got(feed.teach)?.state;
  const line: Record<ApplyState, string> = {
    draft: L(
      'Arizangiz qoralamada turibdi.',
      'Your application is a draft.',
      'Ваша заявка в черновике.',
      'cabinet.application-draft.text',
    ),
    sent: L(
      'Arizangiz tekshirilmoqda.',
      'Your application is being reviewed.',
      'Ваша заявка на проверке.',
      'cabinet.application-being-reviewed.text',
    ),
    question: L(
      'Administrator savol berdi.',
      'The administrator has a question.',
      'Администратор задал вопрос.',
      'cabinet.administrator-has-question.text',
    ),
    approved: L(
      'Arizangiz tasdiqlandi.',
      'Your application is approved.',
      'Ваша заявка одобрена.',
      'cabinet.application-approved.text',
    ),
    rejected: L(
      'Ariza rad etildi. Sababini ko‘ring.',
      'Your application was declined. See why.',
      'Заявка отклонена. Посмотрите причину.',
      'cabinet.application-was-declined-see.text',
    ),
    withdrawn: '',
  };
  return (
    <Box
      id="teach"
      pic="🎓"
      title={L(
        'O‘qituvchi bo‘lish',
        'Become a teacher',
        'Стать преподавателем',
        'cabinet.become-teacher.aria',
      )}
      all={{
        href: 'ariza',
        label:
          s === 'question'
            ? L('Javob berish', 'Answer', 'Ответить', 'cabinet.answer.label')
            : s === 'approved'
              ? L('Keyingi qadamlar', 'Next steps', 'Следующие шаги', 'cabinet.next-steps.label')
              : s
                ? L(
                    'Arizani ochish',
                    'Open application',
                    'Открыть заявку',
                    'cabinet.open-application.label',
                  )
                : L('Ariza yozish', 'Apply', 'Подать заявку', 'cabinet.apply.label'),
      }}
    >
      <Source part={feed.teach} mine={mine}>
        {(v) => (
          <p className="cb-empty">
            {v?.state === 'question' ? (
              <small className="is-new">{line.question}</small>
            ) : v ? (
              line[v.state]
            ) : (
              L(
                'Bilganingizni boshqalarga o‘rgating. Kurs yoki guruh shart emas.',
                'Teach others what you know. No course or group is required.',
                'Учите других тому, что знаете. Курс или группа не нужны.',
                'cabinet.teach-others-what-know.empty',
              )
            )}
          </p>
        )}
      </Source>
    </Box>
  );
}

/** 🌍 17: saqlangan imkoniyatlar — eng yaqin muddat va o'zgargan e'lonlar. */
function Grants({ mine, L }: { mine: Mine; L: T }) {
  const { lang } = useApp();
  const { feed } = useCabinet();
  if (!feed?.grants) return null;
  const v = got(feed.grants);
  return (
    <Box
      id="grants"
      pic="🌍"
      title={L('Grantlarim', 'My grants', 'Мои гранты', 'cabinet.my-grants.aria')}
      count={v?.n}
      all={
        v?.n
          ? {
              href: 'grantlar/saqlangan',
              label: L(
                'Hamma saqlanganlar',
                'All saved',
                'Все сохранённые',
                'cabinet.all-saved-grants.label',
              ),
            }
          : {
              href: 'grantlar',
              label: L(
                'Imkoniyat tanlash',
                'Find an opportunity',
                'Найти возможность',
                'cabinet.find-opportunity.label',
              ),
            }
      }
    >
      <Source part={feed.grants} mine={mine}>
        {(g) =>
          g.next || g.changed ? (
            <ul>
              {g.next && (
                <Line
                  href={'grantlar/' + g.next.id}
                  title={g.next.title}
                  note={daysText(g.next.days, lang)}
                  mark={g.next.days <= 0 && 'late'}
                />
              )}
              {g.changed > 0 && (
                <Line
                  href="grantlar/saqlangan"
                  title={L(
                    'Yangilangan e’lonlar: {n}',
                    'Updated listings: {n}',
                    'Обновлено объявлений: {n}',
                    'cabinet.updated-listings.text',
                    { n: g.changed },
                  )}
                  mark="new"
                />
              )}
            </ul>
          ) : (
            <p className="cb-empty">
              {g.n
                ? L(
                    'Yaqin muddat yo‘q yoki u noma’lum.',
                    'No upcoming deadline, or it is unknown.',
                    'Ближайшего срока нет или он неизвестен.',
                    'cabinet.no-grant-deadline.empty',
                  )
                : L(
                    'Grant, yozgi maktab va stajirovkalarni saqlab, muddatini kuzating.',
                    'Save grants, summer schools and internships to follow their deadlines.',
                    'Сохраняйте гранты, летние школы и стажировки, чтобы следить за сроками.',
                    'cabinet.save-grants-follow.empty',
                  )}
            </p>
          )
        }
      </Source>
    </Box>
  );
}

/** 🪪 19: yutuqlar pasporti — necha foiz to'ldirilgani, tekshiruvdagi yozuvlar va ochiq havola. */
function Passport({ mine, L }: { mine: Mine; L: T }) {
  const { feed } = useCabinet();
  if (!feed?.passport) return null;
  return (
    <Box
      id="passport"
      pic="📄"
      title={L('Pasport va CV', 'Passport and CV', 'Паспорт и CV', 'cabinet.passport-cv.title')}
      all={{
        href: 'pasport/cv',
        label: L('CV tayyorlash', 'Make a CV', 'Создать CV', 'cabinet.make-cv.label'),
      }}
    >
      <Source part={feed.passport} mine={mine}>
        {(p) => (
          <ul>
            <Line
              href="pasport"
              title={
                p.percent === null
                  ? L(
                      'Birinchi yozuvni qo‘shish',
                      'Add your first entry',
                      'Добавить первую запись',
                      'cabinet.first-entry.text',
                    )
                  : L(
                      'To‘ldirilgan: {n} %',
                      'Completed: {n} %',
                      'Заполнено: {n} %',
                      'cabinet.passport-percent.text',
                      { n: p.percent },
                    )
              }
            />
            {p.back > 0 && (
              <Line
                href="pasport"
                title={L(
                  'Qaytarilgan hujjat: {n}',
                  'Returned documents: {n}',
                  'Возвращено документов: {n}',
                  'cabinet.documents-returned.text',
                  { n: p.back },
                )}
                mark="late"
              />
            )}
            {p.waiting > 0 && (
              <Line
                href="pasport"
                title={L(
                  'Tekshiruvda: {n}',
                  'Being checked: {n}',
                  'На проверке: {n}',
                  'cabinet.documents-checking.text',
                  { n: p.waiting },
                )}
              />
            )}
            {p.link && (
              <Line
                href="pasport/havola"
                title={
                  'over' in p.link
                    ? L(
                        'Havola muddati tugagan',
                        'The link has expired',
                        'Срок ссылки истёк',
                        'cabinet.link-expired.text',
                      )
                    : L(
                        'Portfolio havolasi ochiq',
                        'Your portfolio link is open',
                        'Ссылка на портфолио открыта',
                        'cabinet.link-open.text',
                      )
                }
                note={
                  'until' in p.link && p.link.until
                    ? L('{date} gacha', 'until {date}', 'до {date}', 'cabinet.link-until.text', {
                        date: dayDot(p.link.until),
                      })
                    : undefined
                }
              />
            )}
          </ul>
        )}
      </Source>
    </Box>
  );
}

/** 🎁 16.1: do'stni taklif qilish — faqat modul yoqilganda va to'lov mumkin bo'lgan joyda. */
function Invite({ L }: { L: T }) {
  const { data } = useApp();
  if (!usePayOn() || !data?.enabledModules?.includes('referral')) return null;
  return (
    <Box
      id="invite"
      pic="🤝"
      title={L(
        'Do‘stni taklif qilish',
        'Invite a friend',
        'Пригласить друга',
        'cabinet.invite-friend.aria',
      )}
      all={{
        href: 'taklif',
        label: L('Havolamni olish', 'Get my link', 'Получить ссылку', 'cabinet.get-my-link.label'),
      }}
    >
      <p className="cb-empty">
        {L(
          'Do‘stingiz birinchi xaridini qilsa, siz chegirma olasiz.',
          'When your friend makes a first purchase, you get a discount.',
          'Когда друг сделает первую покупку, вы получите скидку.',
          'cabinet.when-friend-makes-first.empty',
        )}
      </p>
    </Box>
  );
}

function Orders({ mine, L }: { mine: Mine; L: T }) {
  const { lang } = useApp();
  const { feed } = useCabinet();
  const closed = useClosed();
  if (closed(feed?.orders)) return null;
  const n = got(feed?.orders)?.length;
  return (
    <Box
      id="orders"
      pic="🧾"
      title={L('Buyurtmalarim', 'My orders', 'Мои заказы', 'cabinet.my-orders.aria')}
      count={n}
      all={
        n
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
                        : o.need === 'extra'
                          ? ' · ' +
                            L(
                              'qo‘shimcha xarajat',
                              'extra cost',
                              'доплата',
                              'cabinet.extra-cost.text',
                            )
                          : o.need === 'move'
                            ? ' · ' +
                              L(
                                'yangi muddat',
                                'new deadline',
                                'новый срок',
                                'cabinet.new-deadline.text',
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
      pic="💬"
      title={L('Savollarim', 'My questions', 'Мои вопросы', 'cabinet.my-questions.aria')}
      count={asks.length + (chat ? 1 : 0)}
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
            ? {
                href: 'savollar',
                label: L(
                  'Savol berish',
                  'Ask a question',
                  'Задать вопрос',
                  'cabinet.ask-question.label',
                ),
              }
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
          {asks.slice(0, chat ? SHOWN - 1 : SHOWN).map((x) => (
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
      pic="📚"
      title={L('Saqlanganlar', 'Saved', 'Сохранённое', 'cabinet.saved.aria')}
      count={got(feed?.books)?.length}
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
      pic="🏆"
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
              note={
                c.off
                  ? L(
                      'Bekor qilingan. Sababini oching',
                      'Revoked. Open to see why',
                      'Аннулирован. Откройте причину',
                      'cabinet.certificate-revoked.text',
                    )
                  : L(
                      'Natija: {pct}%',
                      'Result: {pct}%',
                      'Результат: {pct}%',
                      'cabinet.result.text',
                      {
                        pct: c.pct,
                      },
                    )
              }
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
  const tiles = [
    {
      id: 'security',
      pic: '🛡️',
      href: 'profile/sozlamalar',
      title: L(
        'Profil va xavfsizlik',
        'Profile and security',
        'Профиль и безопасность',
        'cabinet.profile-security.aria',
      ),
      note: L(
        'Ism, parol, bildirishnomalar',
        'Name, password, notifications',
        'Имя, пароль, уведомления',
        'cabinet.name-password-notifications.text',
      ),
    },
    ...(ready && skinsShown(view)
      ? [
          {
            id: 'design',
            pic: '🎨',
            href: 'dizaynlar',
            title: L('Sayt ko‘rinishi', 'Site design', 'Вид сайта', 'cabinet.site-design.aria'),
            note: L(
              'Dizayn va rasm tanlash',
              'Choose a design and picture',
              'Выбор дизайна и картинки',
              'cabinet.choose-design-picture.text',
            ),
          },
        ]
      : []),
    {
      id: 'app',
      pic: '🚀',
      href: 'app',
      title: L(
        'Ilovani o‘rnatish',
        'Install the app',
        'Установить приложение',
        'cabinet.install-app.aria',
      ),
      note: L(
        'Telefon yoki kompyuterga',
        'On your phone or computer',
        'На телефон или компьютер',
        'cabinet.on-phone-computer.text',
      ),
    },
  ];
  return (
    <Box
      id="settings"
      pic="⚙️"
      title={L('Sozlamalar', 'Settings', 'Настройки', 'cabinet.settings.aria')}
    >
      <ul className="cb-setup">
        {tiles.map((x) => (
          <li key={x.id}>
            <a href={hashOf(x.href)}>
              <Pic id={x.id} icon={x.pic} />
              <span>
                <b>{x.title}</b>
                <small>{x.note}</small>
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </Box>
  );
}
