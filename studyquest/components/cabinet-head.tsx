'use client';
import type { ReactNode } from 'react';
import {
  ArrowRight,
  AtSign,
  CalendarDays,
  KeyRound,
  LogOut,
  Pencil,
  UserRound,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { achievementsOf } from '@/lib/achievements';
import { useCabinet } from './cabinet-feed';
import { Pic, type T } from './cabinet-parts';
import { Portrait } from './portrait';
import { SubscriberMark, usePremium } from './premium';
import { hashOf, Lost, type Mine } from './today';
import { Button } from './ui/button';
import { got, lost } from '@/lib/cabinet';
import { roleLabel, t } from '@/lib/i18n';
import { courseTotals, dateText, durationText, num } from '@/lib/points';
import { groupState } from '@/lib/today';

/** Kabinet tepasi: profil rasmi, ism, o'zi haqidagi ma'lumot, asosiy tugmalar va natijalar. Bu yerda faqat hisobda
    haqiqatan bor narsa turadi: kiritilmagan maydon chiqmaydi, o'qib bo'lmagani «Ma'lumot olinmadi» deydi. */
export function Head({ mine, L }: { mine: Mine; L: T }) {
  const { data, lang, logout } = useApp();
  const { premium } = usePremium();
  const { feed } = useCabinet();
  const d = data!,
    u = d.user!;
  const staff = u.role !== 'student' || !!u.duties?.length;
  const state = premium?.state;
  const me = got(feed?.me);
  const g = u.closed?.includes('lessons') ? null : groupState(d);
  return (
    <header className="cb-head panel">
      <span className="cb-deco" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <Portrait />
      <div className="cb-who">
        <p className="cb-eyebrow">
          {L('Shaxsiy kabinet', 'My account', 'Личный кабинет', 'cabinet.account.text')}
        </p>
        <h1>
          {u.name}
          {state?.active && !state.staff && <SubscriberMark />}
        </h1>
        <ul className="cb-facts">
          <Fact icon={UserRound}>{roleLabel(lang, u.role, u.learnerType, d.mode)}</Fact>
          {g && (g.state === 'approved' || g.state === 'pending') && (
            <Fact icon={Users} name={L('Guruh', 'Group', 'Группа', 'cabinet.group.label')}>
              {g.group}
            </Fact>
          )}
          {me?.login && (
            <Fact icon={KeyRound} name={L('Login', 'Login', 'Логин', 'cabinet.login.label')}>
              {me.login}
            </Fact>
          )}
          {me?.email && (
            <Fact icon={AtSign} name={L('E-pochta', 'E-mail', 'Эл. почта', 'cabinet.e-mail.label')}>
              {me.email}
            </Fact>
          )}
          {me && (
            <Fact
              icon={CalendarDays}
              name={L('Ro‘yxatdan o‘tgan', 'Joined', 'С нами с', 'cabinet.joined.label')}
            >
              {dateText(me.since, lang)}
            </Fact>
          )}
        </ul>
        {lost(feed?.me) && <Lost retry={mine.retry} />}
      </div>
      <a className="cb-edit" href="#profile/sozlamalar">
        <Pencil size={16} aria-hidden="true" />
        <span>{L('Tahrirlash', 'Edit', 'Изменить', 'cabinet.edit.label')}</span>
      </a>
      <div className="cb-acts">
        <a className="cb-main" href={staff ? '#ishlar' : '#home'}>
          {staff
            ? L('Bugungi ishlar', 'Work queue', 'Рабочие задачи', 'cabinet.work-queue.label')
            : L('Bugungi ishlarim', 'My tasks today', 'Мои дела сегодня', 'cabinet.today.label')}
          {!staff && mine.todo > 0 && <b className="cb-todo">{mine.todo}</b>}
          <ArrowRight size={17} aria-hidden="true" />
        </a>
        <Button variant="outline" className="cb-out" onClick={() => void logout()}>
          <LogOut size={16} aria-hidden="true" />
          {t(lang, 'logout', 'cabinet.log-out.button')}
        </Button>
      </div>
      <Stats mine={mine} L={L} />
    </header>
  );
}

function Fact({
  icon: Icon,
  name,
  children,
}: {
  icon: LucideIcon;
  name?: string;
  children: ReactNode;
}) {
  return (
    <li>
      <Icon size={16} aria-hidden="true" />
      <span>
        {name && <small>{name}: </small>}
        {children}
      </span>
    </li>
  );
}

type Stat = {
  id: string;
  pic: string;
  value: string;
  label: string;
  href?: string;
  /** 0–100: ostidagi yo'lakcha */
  pct?: number;
  className?: string;
};

/** Natijalar qatori. Kurs o'qiydiganga — ball, mavzular, vaqt va yutuqlar; boshqalarga — haqiqatan bor narsalari
    (buyurtma, kitob, savol, sertifikat). Soxta «0» yozilmaydi: ma'lumot kelmagan bo'lsa ko'rsatkich chiqmaydi. */
function Stats({ mine, L }: { mine: Mine; L: T }) {
  const { data, lang } = useApp();
  const { feed } = useCabinet();
  // bekor qilingan sertifikat sanalmaydi
  const certs = got(feed?.certs)?.filter((c) => !c.off);
  const d = data!,
    u = d.user!;
  const list: Stat[] = [];
  // shaxsiy natija guruh tasdiqlanmagan bo'lsa ham ochiq
  if (u.role === 'student' && u.readingHistory && mine.learning) {
    const totals = courseTotals(d);
    const course = 'course/' + mine.input.d.courses.find((c) => !c.extra)?.id;
    list.push(
      {
        id: 'points',
        pic: '🏅',
        value: num(u.academicPoints ?? totals.points),
        label: L('ball', 'points', 'баллов', 'cabinet.points.text'),
        href: course,
        className: 'cb-score',
      },
      {
        id: 'topics',
        pic: '📚',
        value: totals.read + '/' + totals.lessons,
        label: L('mavzu o‘qilgan', 'topics read', 'тем прочитано', 'cabinet.read-count.text'),
        href: course,
        pct: totals.lessons ? (totals.read * 100) / totals.lessons : 0,
      },
      {
        id: 'time',
        pic: '⏱️',
        value: durationText(totals.seconds, lang),
        label: L('o‘qish vaqti', 'reading time', 'время чтения', 'cabinet.reading-time-2.text'),
      },
    );
    if (!u.closed?.includes('badges')) {
      const all = achievementsOf(d),
        earned = all.filter((a) => a.value >= a.goal).length;
      list.push({
        id: 'badges',
        pic: '🏆',
        value: earned + '/' + all.length,
        label: L('yutuq', 'achievements', 'достижений', 'cabinet.achievements-2.text'),
        href: 'badges',
        pct: all.length ? (earned * 100) / all.length : 0,
      });
    }
  } else {
    const add = (id: string, pic: string, n: number | undefined, label: string, href: string) => {
      if (n) list.push({ id, pic, value: String(n), label, href });
    };
    add(
      'orders',
      '🧾',
      got(feed?.orders)?.filter((o) => o.active).length,
      L('faol buyurtma', 'active orders', 'активных заказов', 'cabinet.active-orders.text'),
      'services/mine',
    );
    add(
      'books',
      '📚',
      got(feed?.books)?.length,
      L('saqlangan kitob', 'saved books', 'сохранённых книг', 'cabinet.saved-books.text'),
      'library',
    );
    add(
      'asks',
      '💬',
      got(feed?.asks)?.length,
      L('savol', 'questions', 'вопросов', 'cabinet.questions.text'),
      'savollar',
    );
    add(
      'certs',
      '🏆',
      certs?.length,
      L('sertifikat', 'certificates', 'сертификатов', 'cabinet.certificates.text'),
      'sertifikat/' + certs?.[0]?.id,
    );
  }
  if (!list.length) return null;
  return (
    <ul className="cb-stats">
      {list.map((x) => {
        const inside = (
          <>
            <Pic id={'stat-' + x.id} icon={x.pic} />
            <span className={x.className}>
              <b>{x.value}</b> <small>{x.label}</small>
            </span>
            {x.pct !== undefined && (
              <i className="cb-bar" aria-hidden="true">
                <i style={{ width: Math.min(100, x.pct) + '%' }} />
              </i>
            )}
          </>
        );
        return (
          <li key={x.id} data-stat={x.id}>
            {x.href ? <a href={hashOf(x.href)}>{inside}</a> : <div>{inside}</div>}
          </li>
        );
      })}
    </ul>
  );
}
