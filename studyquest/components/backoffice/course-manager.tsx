'use client';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, Save, Settings2, X } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { dueText } from '@/lib/points';
import { useAdminView, useL } from './common';
import type { CourseAccessAdminView } from '@/lib/server/course-access';
import type { CourseRow } from '@/lib/course-access';

/* 🗂 «Kurslar va narxlar» (mustaqil rejim): hamma kurslar bitta ro'yxatda. Har kurs uchun — bepul yoki pullik, narx,
   shartlar, kimga bepul (guruh yoki alohida odam) va qatnashish so'rovlari. Yangi kurs ro'yxatga o'zi qo'shiladi.
   Qoida: lib/server/course-access.ts (courseRule, courseEntry, paidEntry). */
type Board = { list: CourseRow[]; groups: string[] };
type Person = { id: string; name: string; login: string | null; group: string | null };

export function CourseManager() {
  const L = useL();
  const { request } = useApp();
  const [board, setBoard] = useState<Board | null>(null),
    [error, setError] = useState(''),
    [course, setCourse] = useState('');
  const load = useCallback(async () => {
    try {
      const r = await request('/api/platform?view=courseAccessAdmin&list=1'),
        v = await r.json();
      if (!r.ok) throw new Error(v.error);
      setBoard(v);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [request]);
  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);
  if (error) return <p className="error-state">{error}</p>;
  if (!board) return <div className="skeleton h-64" />;
  const row = board.list.find((c) => c.id === course);
  if (row)
    return (
      <CourseSettings
        key={row.id}
        row={row}
        groups={board.groups}
        back={() => {
          setCourse('');
          void load();
        }}
      />
    );
  return (
    <div className="bo-live bo-course-access">
      <p className="bo-hint">
        {L(
          'Har kursni bepul yoki pullik qiling, narxi va shartlarini yozing, istagan odam yoki guruhga bepul oching. Yangi kurs qo‘shilsa, shu ro‘yxatda o‘zi chiqadi.',
          'Make each course free or paid, set its price and terms, and open it for free to anyone you choose. New courses appear in this list automatically.',
          'Сделайте курс бесплатным или платным, укажите цену и условия, откройте его бесплатно нужным людям или группам. Новые курсы появляются здесь сами.',
        )}
      </p>
      <ul className="bo-list bo-app-requests bo-course-list">
        {board.list.map((c) => (
          <li key={c.id}>
            <div>
              <b>{c.title}</b>
              <small>
                {c.paid
                  ? '💳 ' +
                    L('Pullik', 'Paid', 'Платный') +
                    (c.price
                      ? ' · ' + c.price
                      : ' · ' + L('narx yozilmagan', 'no price yet', 'цена не указана'))
                  : '🟢 ' + L('Hammaga bepul', 'Free for everyone', 'Бесплатно для всех')}
                {c.closed && ' · 🔒 ' + L('hali yopiq', 'still closed', 'пока закрыт')}
              </small>
              {c.paid && (
                <small>
                  {L(
                    `Bepul ochilgan: ${c.grants} odam, ${c.groups} guruh`,
                    `Opened for free: ${c.grants} people, ${c.groups} groups`,
                    `Открыт бесплатно: ${c.grants} чел., групп: ${c.groups}`,
                  )}
                </small>
              )}
              {c.requests > 0 && (
                <small className="bo-note">
                  🙋{' '}
                  {L(
                    `${c.requests} ta so‘rov`,
                    `${c.requests} requests`,
                    `Запросов: ${c.requests}`,
                  )}
                </small>
              )}
            </div>
            <span className="bo-row-btns">
              <Button
                size="sm"
                variant="outline"
                aria-label={L('Boshqarish', 'Manage', 'Управлять') + ': ' + c.title}
                onClick={() => setCourse(c.id)}
              >
                <Settings2 size={14} /> {L('Boshqarish', 'Manage', 'Управлять')}
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CourseSettings({
  row,
  groups,
  back,
}: {
  row: CourseRow;
  groups: string[];
  back: () => void;
}) {
  const L = useL();
  const { data, error, busy, act } = useAdminView<CourseAccessAdminView>(
    'courseAccessAdmin&course=' + encodeURIComponent(row.id),
    'courseAccessAdmin',
  );
  const head = (
    <div className="bo-actions">
      <Button size="sm" variant="outline" onClick={back}>
        <ArrowLeft size={14} /> {L('Hamma kurslar', 'All courses', 'Все курсы')}
      </Button>
    </div>
  );
  if (error)
    return (
      <>
        {head}
        <p className="error-state">{error}</p>
      </>
    );
  if (!data)
    return (
      <>
        {head}
        <div className="skeleton h-64" />
      </>
    );
  return (
    <div className="bo-live bo-course-access is-paid">
      {head}
      <h3 className="bo-course-name">{row.title}</h3>
      <PriceForm view={data} groups={groups} busy={busy} act={act} />
      {data.paid && <People view={data} busy={busy} act={act} />}
    </div>
  );
}

type Act = (input: unknown, key: string, done?: string) => Promise<CourseAccessAdminView>;
function PriceForm({
  view,
  groups,
  busy,
  act,
}: {
  view: CourseAccessAdminView;
  groups: string[];
  busy: string;
  act: Act;
}) {
  const L = useL();
  const [paid, setPaid] = useState(view.paid),
    [price, setPrice] = useState(view.shop.price),
    [how, setHow] = useState(view.shop.how),
    [free, setFree] = useState<string[]>(view.groups);
  const save = () => {
    if (
      paid &&
      !view.paid &&
      !confirm(
        L(
          'Kurs pullik bo‘ladi: siz bepul ochmagan hamma odam uchun darslar yopiladi (hozir o‘qiyotganlar uchun ham). Ballari saqlanadi. Davom etasizmi?',
          'The course becomes paid: lessons close for everyone you have not opened it to, including current learners. Their points are kept. Continue?',
          'Курс станет платным: уроки закроются для всех, кому вы не дали доступ, включая тех, кто уже учится. Баллы сохранятся. Продолжить?',
        ),
      )
    )
      return;
    void act(
      { op: 'shop', course: view.course, price: price.trim(), how: how.trim(), paid, groups: free },
      'shop',
      '💾 ' + L('Saqlandi', 'Saved', 'Сохранено'),
    ).catch(() => {});
  };
  return (
    <form
      className="bo-form"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <fieldset className="bo-course-mode">
        <legend>{L('Bu kurs kimga ochiq', 'Who can take this course', 'Кому открыт курс')}</legend>
        <label>
          <input type="radio" name="paid" checked={!paid} onChange={() => setPaid(false)} />
          <span>
            <b>🟢 {L('Hammaga bepul', 'Free for everyone', 'Бесплатно для всех')}</b>
          </span>
        </label>
        <label>
          <input type="radio" name="paid" checked={paid} onChange={() => setPaid(true)} />
          <span>
            <b>💳 {L('Pullik', 'Paid', 'Платный')}</b>
            <small>
              {L(
                'Darslarni faqat siz ruxsat bergan odam va guruhlar ochadi.',
                'Only people and groups you allow can open the lessons.',
                'Уроки открывают только люди и группы, которым вы дали доступ.',
              )}
            </small>
          </span>
        </label>
      </fieldset>
      {paid && (
        <>
          <label>
            {L('Narxi (hammaga ko‘rinadi)', 'Price (shown to everyone)', 'Цена (видна всем)')}
            <input
              className="input"
              maxLength={80}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              placeholder={L('Masalan: 450 000 so‘m', 'E.g. 450 000 so‘m', 'Например: 450 000 сум')}
            />
          </label>
          <label>
            {L('Shartlari va qanday to‘lanadi', 'Terms and how to pay', 'Условия и как оплатить')}
            <textarea
              className="input"
              rows={4}
              maxLength={600}
              value={how}
              onChange={(e) => setHow(e.target.value)}
              placeholder={L(
                'Masalan: kurs 1 oy davom etadi. To‘lovni … kartaga o‘tkazib, «Qatnashish uchun so‘rov» ni bosing.',
                'E.g. the course lasts 1 month. Transfer the fee to card …, then press “Request to join”.',
                'Например: курс длится 1 месяц. Переведите оплату на карту … и нажмите «Запрос на участие».',
              )}
            />
          </label>
          <fieldset className="bo-free-groups">
            <legend>
              {L('Qaysi guruhlarga bepul', 'Groups with free access', 'Каким группам бесплатно')}
            </legend>
            {groups.map((g) => (
              <label key={g}>
                <input
                  type="checkbox"
                  checked={free.includes(g)}
                  onChange={(e) =>
                    setFree(e.target.checked ? [...free, g] : free.filter((x) => x !== g))
                  }
                />{' '}
                {g}
              </label>
            ))}
            {!groups.length && (
              <small>
                {L(
                  'Hali guruh yo‘q. «Hisoblar» bo‘limida qo‘shasiz.',
                  'No groups yet. Add them in “Accounts”.',
                  'Групп пока нет. Добавьте их в «Аккаунтах».',
                )}
              </small>
            )}
          </fieldset>
        </>
      )}
      <div className="bo-actions">
        <Button type="submit" disabled={!!busy}>
          <Save size={15} /> {L('Saqlash', 'Save', 'Сохранить')}
        </Button>
      </div>
    </form>
  );
}

function People({ view, busy, act }: { view: CourseAccessAdminView; busy: string; act: Act }) {
  const L = useL();
  const { lang, request } = useApp();
  const [people, setPeople] = useState<Person[] | null>(null),
    [failed, setFailed] = useState(''),
    [q, setQ] = useState('');
  useEffect(() => {
    let on = true;
    void request('/api/accounts')
      .then(async (r) => {
        const v = await r.json();
        if (!r.ok) throw new Error(v.error);
        if (on) setPeople(v.students);
      })
      .catch((e: Error) => on && setFailed(e.message));
    return () => {
      on = false;
    };
  }, [request]);
  const now = Date.now(),
    course = view.course;
  const granted = L('Kurs ochildi', 'Course opened', 'Курс открыт');
  const norm = (v: string) => v.toLowerCase().replace(/['’‘ʻʼ`]/g, '');
  const needle = norm(q.trim());
  const has = new Set(view.grants.map((g) => g.uid));
  const found =
    needle.length > 1
      ? (people || [])
          .filter((p) => !has.has(p.id) && norm(p.name + ' ' + (p.login || '')).includes(needle))
          .slice(0, 8)
      : [];
  const row = (key: string, name: string, info: string, note: ReactNode, buttons: ReactNode) => (
    <li key={key}>
      <div>
        <b>{name}</b>
        {info && <small>{info}</small>}
        {note}
      </div>
      <span className="bo-row-btns">{buttons}</span>
    </li>
  );
  return (
    <>
      <div className="bo-card">
        <h3>
          🙋 {L('Qatnashish so‘rovlari', 'Requests to join', 'Запросы на участие')} (
          {view.requests.length})
        </h3>
        <ul className="bo-list bo-app-requests">
          {view.requests.map((r) =>
            row(
              r.uid,
              r.name,
              dueText(r.at, lang, now).date,
              r.note && <small className="bo-note">💬 {r.note}</small>,
              <>
                <Button
                  size="sm"
                  disabled={!!busy}
                  aria-label={L('Kursni ochish', 'Open the course', 'Открыть курс') + ': ' + r.name}
                  onClick={() =>
                    void act(
                      { op: 'approve', uid: r.uid, course, paymentId: r.payment?.id ?? null },
                      'ap' + r.uid,
                      granted,
                    ).catch(() => {})
                  }
                >
                  <Check size={14} /> {L('Ochish', 'Open', 'Открыть')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!!busy}
                  aria-label={L('Rad etish', 'Decline', 'Отклонить') + ': ' + r.name}
                  onClick={() =>
                    void act(
                      { op: 'reject', uid: r.uid, course, paymentId: r.payment?.id ?? null },
                      'rj' + r.uid,
                      L('So‘rov rad etildi', 'Request declined', 'Запрос отклонён'),
                    ).catch(() => {})
                  }
                >
                  <X size={14} />
                </Button>
              </>,
            ),
          )}
          {!view.requests.length && (
            <li className="muted">
              {L('Yangi so‘rov yo‘q.', 'No new requests.', 'Новых запросов нет.')}
            </li>
          )}
        </ul>
      </div>
      <div className="bo-card">
        <h3>
          ➕ {L('Odamga kursni ochish', 'Open the course to someone', 'Открыть курс человеку')}
        </h3>
        <label className="bo-find">
          {L('Ism yoki login', 'Name or login', 'Имя или логин')}
          <input
            className="input"
            type="search"
            maxLength={60}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        {failed && <p className="error-state">{failed}</p>}
        <ul className="bo-list bo-app-requests" aria-live="polite">
          {found.map((p) =>
            row(
              p.id,
              p.name,
              [p.login, p.group].filter(Boolean).join(' · '),
              null,
              <Button
                size="sm"
                disabled={!!busy}
                aria-label={L('Kursni ochish', 'Open the course', 'Открыть курс') + ': ' + p.name}
                onClick={() =>
                  void act(
                    { op: 'grantUser', uid: p.id, name: p.name.slice(0, 120), course },
                    'gr' + p.id,
                    granted,
                  )
                    .then(() => setQ(''))
                    .catch(() => {})
                }
              >
                <Check size={14} /> {L('Ochish', 'Open', 'Открыть')}
              </Button>,
            ),
          )}
          {needle.length > 1 && people && !found.length && (
            <li className="muted">
              {L(
                'Bunday odam topilmadi yoki unga kurs allaqachon ochiq.',
                'No such person, or the course is already open to them.',
                'Человек не найден или курс ему уже открыт.',
              )}
            </li>
          )}
        </ul>
      </div>
      <div className="bo-card">
        <h3>
          ✅ {L('Kurs ochiq odamlar', 'People with access', 'С доступом')} ({view.grants.length})
        </h3>
        <ul className="bo-list bo-app-requests">
          {view.grants.map((g) =>
            row(
              g.uid,
              g.name || g.uid,
              dueText(g.at, lang, now).date,
              null,
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy}
                aria-label={
                  L('Ruxsatni olib tashlash', 'Remove access', 'Убрать доступ') + ': ' + g.name
                }
                onClick={() =>
                  void act(
                    { op: 'revoke', uid: g.uid, course },
                    'rv' + g.uid,
                    L('Ruxsat olib tashlandi', 'Access removed', 'Доступ убран'),
                  ).catch(() => {})
                }
              >
                <X size={14} /> {L('Yopish', 'Close', 'Закрыть')}
              </Button>,
            ),
          )}
          {!view.grants.length && (
            <li className="muted">
              {L(
                'Hali hech kimga ochilmagan.',
                'Nobody has access yet.',
                'Доступа пока нет ни у кого.',
              )}
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
