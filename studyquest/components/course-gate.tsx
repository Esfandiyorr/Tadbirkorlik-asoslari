'use client';
import { unknownOutcome } from '@/lib/outcome';
import { UnknownPayment } from './save-status';
import { useEffect, useState } from 'react';
import { CreditCard, GraduationCap, Hand, Lock, ReceiptText } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { adminChatPath, navigate } from './nav';
import { ReceiptPick } from './receipt';
import { PayPanel } from './pay/panel';
import { usePay, usePayOn } from './pay/store';
import { dueText, tr } from '@/lib/points';
import { isPlayApp } from '@/lib/play-app';
import {
  COURSE_RECEIPT_MAX,
  MAIN_COURSE_ID,
  type CourseEntry,
  type CourseShop,
} from '@/lib/course-access';
import { formatSum, priceAmount } from '@/lib/services';
import { EmoText } from './emo';
import type { Vars } from '@/lib/cms/runtime';

/** Narx va shartlar ko'rinadimi (Play Market ilovasida — yo'q, Google qoidasi). */
function usePriceShown() {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!isPlayApp()), []);
  return show;
}
function useCoursePayments() {
  const { data } = useApp();
  // to'lov moduli yopiq bo'lsa (mustaqil rejim) — chek yuklash yo'q: narx, shartlar va so'rov yuborish qoladi
  return usePriceShown() && (!data?.enabledModules || data.enabledModules.includes('payments'));
}

function CoursePrice({ shop }: { shop?: CourseShop }) {
  if (!shop?.price && !shop?.how) return null;
  const amount = priceAmount(shop.price);
  return (
    <div className="paid-gate-price">
      {shop.price && <b>{amount === undefined ? shop.price : formatSum(amount)}</b>}
      {shop.how && <p>{shop.how}</p>}
    </div>
  );
}

function CourseCheckout({ course, entry }: { course: string; entry?: CourseEntry }) {
  const { lang, request, refresh, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState<Blob | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // 🌩 javob kelmadi — chek yuborilgan bo'lishi mumkin: holat tekshirilmaguncha qayta yuborilmaydi
  const [unknown, setUnknown] = useState(false);

  async function send() {
    if (!receipt || busy || unknown) return;
    if (receipt.size > COURSE_RECEIPT_MAX) {
      setError(
        L(
          'Chek rasmi 1 MB gacha bo‘lsin.',
          'Choose a receipt up to 1 MB.',
          'Загрузите чек размером до 1 МБ.',
          'courses.choose-receipt-up-1.error',
        ),
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.set('course', course);
      form.set('receipt', receipt, 'chek');
      form.set('note', note);
      const r = await request('/api/course-payment', { method: 'POST', body: form });
      const result = await r.json().catch(() => ({}));
      if (!r.ok)
        throw Object.assign(new Error(result.error || 'Xatolik'), {
          status: r.status,
          code: result.code,
        });
      if (result.receiptSubmitted)
        toast(
          L(
            'Chek tekshiruvga yuborildi.',
            'Receipt submitted for review.',
            'Чек отправлен на проверку.',
            'courses.receipt-submitted-for-review.message',
          ),
        );
      setOpen(false);
      setReceipt(null);
      setNote('');
      await refresh();
    } catch (e) {
      if (unknownOutcome(e)) setUnknown(true);
      else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (entry?.receiptSubmitted)
    return (
      <div className="course-gate-pending">
        <span role="status">
          {L(
            'Chek yuborildi. Administrator to‘lovni tasdiqlagach, darslar ochiladi.',
            'Receipt submitted. Lessons open after the administrator confirms the payment.',
            'Чек отправлен. Уроки откроются после подтверждения оплаты администратором.',
            'courses.receipt-submitted-lessons-open.text',
          )}
        </span>
        <Button size="sm" variant="outline" onClick={() => void refresh()}>
          {L(
            'Holatni tekshirish',
            'Check status',
            'Проверить статус',
            'courses.check-status.button',
          )}
        </Button>
      </div>
    );

  if (!open)
    return (
      <>
        {entry?.receiptRejected && (
          <p role="status">
            {L(
              'Chek qabul qilinmadi. To‘lov ma’lumotlarini tekshirib, chekni qayta yuborishingiz mumkin.',
              'The receipt was not accepted. Check the payment details and resubmit the receipt.',
              'Чек не принят. Проверьте данные оплаты и отправьте чек снова.',
              'courses.receipt-was-not-accepted.text',
            )}
          </p>
        )}
        <div className="course-gate-actions">
          <Button onClick={() => setOpen(true)}>
            <ReceiptText size={16} />{' '}
            {L('To‘lov qildim', 'I paid', 'Я оплатил', 'courses.i-paid.button')}
          </Button>
        </div>
      </>
    );

  return (
    <form
      className="course-gate-ask"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <ReceiptPick
        big
        value={receipt}
        accept="image/png,image/jpeg,image/webp"
        onChange={(value) => {
          setReceipt(value);
          setError('');
        }}
      />
      <label>
        {L(
          'Izoh (ixtiyoriy)',
          'Note (optional)',
          'Комментарий (необязательно)',
          'courses.note-optional.label',
        )}
        <input
          className="input"
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {unknown && (
        <UnknownPayment
          lang={lang}
          busy={busy}
          onCheck={async () => {
            setBusy(true);
            await refresh();
            setBusy(false);
            setUnknown(false);
          }}
        />
      )}
      <div className="course-gate-actions">
        <Button type="submit" disabled={!receipt || busy || unknown}>
          {busy
            ? L('Yuborilmoqda…', 'Submitting…', 'Отправляем…', 'courses.submitting.button')
            : L(
                'Chekni yuborish',
                'Submit receipt',
                'Отправить чек',
                'courses.submit-receipt.button',
              )}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
          {L('Orqaga', 'Back', 'Назад', 'courses.back.button')}
        </Button>
      </div>
    </form>
  );
}

export function useCourseLocked() {
  const { data } = useApp();
  return !!data?.user && data.course?.ok === false;
}

/* 🎓 Mustaqil (UZCLOUD) rejim: kurs ichida guruh tanlash. Tanlov bilan (guruh yoki «Guruhim yo'q») darslar darhol
   ochiladi; guruh ro'yxati, guruh reytingi va o'qituvchi jurnaliga — o'qituvchi tasdiqlagach qo'shiladi.
   Server: /api/course-group (lib/server/unistay/course-groups.ts). */
function CourseJoin({ compact }: { compact?: boolean }) {
  const { data, lang, request, toast, refresh } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const entry = data?.course;
  const join = !!entry?.join && !entry.ok;
  const waiting = entry?.ok ? entry.group || '' : '';
  const [groups, setGroups] = useState<string[] | null>(null),
    [pick, setPick] = useState(''),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const need = join || open;
  useEffect(() => {
    if (!need || groups) return;
    let live = true;
    void request('/api/course-group')
      .then((r) => r.json())
      .then(
        (v: { groups?: string[] }) => live && setGroups(Array.isArray(v.groups) ? v.groups : []),
      )
      .catch(() => live && setGroups([]));
    return () => {
      live = false;
    };
  }, [need, groups, request]);
  async function choose(group: string) {
    setBusy(true);
    try {
      const r = await request('/api/course-group', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ group }),
      });
      const v = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(v.error || 'Xatolik');
      setOpen(false);
      setPick('');
      await refresh();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const chooser = (
    <form
      className="course-gate-ask"
      onSubmit={(e) => {
        e.preventDefault();
        if (pick) void choose(pick);
      }}
    >
      <label htmlFor="course-group-pick">
        {L('Guruhingiz', 'Your group', 'Ваша группа', 'courses.your-group.label')}
      </label>
      <select
        id="course-group-pick"
        className="input"
        value={pick}
        disabled={busy || !groups}
        onChange={(e) => setPick(e.target.value)}
      >
        <option value="">
          {groups
            ? L(
                'Guruhni tanlang',
                'Choose a group',
                'Выберите группу',
                'courses.choose-group.option',
              )
            : L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'courses.groups-loading.option')}
        </option>
        {(groups || []).map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
      <div className="course-gate-actions">
        <Button type="submit" disabled={busy || !pick}>
          {join
            ? L(
                'Guruh bilan boshlash',
                'Start with my group',
                'Начать с группой',
                'courses.start-with-group.button',
              )
            : L(
                'So‘rov yuborish',
                'Send request',
                'Отправить запрос',
                'courses.send-group-request.button',
              )}
        </Button>
        {join ? (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void choose('')}>
            {L('Guruhim yo‘q', 'I have no group', 'У меня нет группы', 'courses.no-group.button')}
          </Button>
        ) : (
          <Button type="button" variant="ghost" disabled={busy} onClick={() => setOpen(false)}>
            {L('Bekor qilish', 'Cancel', 'Отмена', 'courses.group-form-cancel.button')}
          </Button>
        )}
      </div>
    </form>
  );
  if (join)
    return (
      <section className={'panel course-gate' + (compact ? ' is-compact' : '')}>
        <span className="course-gate-lock" aria-hidden="true">
          <GraduationCap size={26} />
        </span>
        <div className="course-gate-body">
          <h2>
            {L('Kursni boshlash', 'Start the course', 'Начать курс', 'courses.start-course.title')}
          </h2>
          <p>
            {L(
              'Guruhingizni tanlang yoki «Guruhim yo‘q» ni bosing — darslar darhol ochiladi. Guruh reytingi va o‘qituvchi jurnalida o‘qituvchingiz tasdiqlagach ko‘rinasiz.',
              'Choose your group or press “I have no group” — lessons open right away. You appear in the group ranking and the teacher’s register once your teacher approves.',
              'Выберите группу или нажмите «У меня нет группы» — уроки откроются сразу. В рейтинге группы и журнале преподавателя вы появитесь после его подтверждения.',
              'courses.choose-group-lessons-open.text',
            )}
          </p>
          {chooser}
        </div>
      </section>
    );
  if (compact) return null;
  if (waiting)
    return (
      <section className="panel course-gate is-compact">
        <span className="course-gate-lock" aria-hidden="true">
          <GraduationCap size={26} />
        </span>
        <div className="course-gate-body">
          <div className="course-gate-pending" role="status">
            <p>
              {L(
                '{group} guruhiga qo‘shilish so‘rovi o‘qituvchiga yuborildi. Darslar ochiq; guruh reytingi va jurnalida tasdiqlangach ko‘rinasiz.',
                'Your request to join {group} was sent to the teacher. Lessons are open; you will appear in the group ranking and register once approved.',
                'Запрос на вступление в группу {group} отправлен преподавателю. Уроки открыты; в рейтинге группы и журнале вы появитесь после подтверждения.',
                'courses.group-request-sent.text',
                { group: waiting },
              )}
            </p>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void choose('')}>
              {L(
                'So‘rovni bekor qilish',
                'Cancel request',
                'Отменить запрос',
                'courses.cancel-group-request.button',
              )}
            </Button>
          </div>
        </div>
      </section>
    );
  // kursda guruhsiz o'qiyapti — keyinroq guruhga qo'shilish mumkin
  if (entry?.ok && entry.via === 'grant' && !data?.user?.classId)
    return open ? (
      <section className="panel course-gate is-compact">
        <span className="course-gate-lock" aria-hidden="true">
          <GraduationCap size={26} />
        </span>
        <div className="course-gate-body">{chooser}</div>
      </section>
    ) : (
      <button type="button" className="course-gate-student" onClick={() => setOpen(true)}>
        {L(
          'Guruhingiz bormi? Guruhga qo‘shilish',
          'Do you have a group? Join it',
          'Есть группа? Вступить в неё',
          'courses.join-group.button',
        )}
      </button>
    );
  return null;
}

export function CourseGate({ compact }: { compact?: boolean }) {
  const { data, lang } = useApp();
  const locked = useCourseLocked();
  const showPayments = useCoursePayments();
  // 💳 administrator asosiy kursni pullik qilgan (mustaqil rejim)
  if (data?.user && data.paid?.[MAIN_COURSE_ID]?.ok === false)
    return <PaidCourseCard courseId={MAIN_COURSE_ID} compact={compact} />;
  if (data?.user && data.enabledModules?.includes('course-groups') && data.user.role === 'student')
    return <CourseJoin compact={compact} />;
  if (locked) return <CourseGateCard compact={compact} showPayments={showPayments} />;
  if (data?.user || compact) return null;
  return (
    <section className="panel course-gate">
      <span className="course-gate-lock" aria-hidden="true">
        <Lock size={26} />
      </span>
      <div className="course-gate-body">
        <h2>
          {tr(
            lang,
            'Kursga kirish',
            'Course access',
            'Доступ к курсу',
            'courses.course-access.title',
          )}
        </h2>
        <p>
          {tr(
            lang,
            'Darslarni ochish yoki ruxsat so‘rash uchun hisobingizga kiring.',
            'Sign in to open lessons or request access.',
            'Войдите, чтобы открыть уроки или запросить доступ.',
            'courses.sign-in-open-lessons.text',
          )}
        </p>
        {showPayments && <CoursePrice shop={data?.courseShop} />}
        <Button onClick={() => navigate('login')}>
          {tr(lang, 'Kirish', 'Sign in', 'Войти', 'courses.sign-in.button')}
        </Button>
      </div>
    </section>
  );
}

function CourseGateCard({ compact, showPayments }: { compact?: boolean; showPayments: boolean }) {
  const { data, lang, request, toast, logout, refresh } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [note, setNote] = useState('');
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const entry = data?.course;
  const pending = entry?.pending;
  const pay = showPayments && !!(data?.courseShop?.price || data?.courseShop?.how);
  async function act(op: 'request' | 'cancel') {
    setBusy(true);
    try {
      const r = await request('/api/platform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'courseRequest',
          input: { op, ...(op === 'request' && note.trim() ? { note: note.trim() } : {}) },
        }),
      });
      const v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Xatolik');
      setAsking(false);
      setNote('');
      await refresh();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function asStudent() {
    try {
      localStorage.setItem('sq-auth-kind', 'student');
    } catch {}
    await logout();
    navigate('login');
  }
  return (
    <section className={'panel course-gate' + (compact ? ' is-compact' : '')}>
      <span className="course-gate-lock" aria-hidden="true">
        <Lock size={26} />
      </span>
      <div className="course-gate-body">
        <h2>
          {pending
            ? L(
                'So‘rov yuborilgan',
                'Request sent',
                'Запрос отправлен',
                'courses.request-sent.title',
              )
            : L(
                'Kursga kirish uchun ruxsat kerak',
                'Course access requires approval',
                'Для доступа нужно разрешение',
                'courses.course-access-requires-approval.title',
              )}
        </h2>
        {showPayments && <CoursePrice shop={data?.courseShop} />}
        {pay || entry?.receiptSubmitted ? (
          <CourseCheckout course={MAIN_COURSE_ID} entry={entry} />
        ) : pending ? (
          <div className="course-gate-pending" role="status">
            <span>
              {L(
                'Administrator so‘rovni tasdiqlagach, darslar ochiladi.',
                'Lessons open once the administrator approves your request.',
                'Уроки откроются после одобрения запроса администратором.',
                'courses.lessons-open-once-administrator.text',
              )}
            </span>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => void refresh()}>
              {L(
                'Holatni tekshirish',
                'Check status',
                'Проверить статус',
                'courses.check-status-2.button',
              )}
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void act('cancel')}>
              {L(
                'So‘rovni bekor qilish',
                'Cancel request',
                'Отменить запрос',
                'courses.cancel-request.button',
              )}
            </Button>
          </div>
        ) : asking ? (
          <form
            className="course-gate-ask"
            onSubmit={(e) => {
              e.preventDefault();
              void act('request');
            }}
          >
            <label>
              {L(
                'Izoh (ixtiyoriy) — o‘zingiz haqingizda yoki guruhingizni yozing',
                'Optional note — tell us about yourself or enter your group',
                'Комментарий по желанию — расскажите о себе или укажите группу',
                'courses.optional-note-tell-us.label',
              )}
              <input
                className="input"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <div className="course-gate-actions">
              <Button type="submit" disabled={busy}>
                <Hand size={16} />{' '}
                {L(
                  'So‘rov yuborish',
                  'Send request',
                  'Отправить запрос',
                  'courses.send-request.button',
                )}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
                {L('Orqaga', 'Back', 'Назад', 'courses.back-2.button')}
              </Button>
            </div>
          </form>
        ) : (
          <>
            <p>
              {L(
                'Kurs guruhi biriktirilgan qatnashchilar uchun ochiq. Darslarga kirish uchun administratordan ruxsat so‘rang.',
                'The course is open to participants with an assigned group. Ask the administrator for permission to access the lessons.',
                'Курс открыт для участников с назначенной группой. Для доступа к урокам запросите разрешение администратора.',
                'courses.course-open-students-with.text',
              )}
            </p>
            <div className="course-gate-actions">
              <Button onClick={() => setAsking(true)}>
                <Hand size={16} />{' '}
                {L(
                  'Ruxsat so‘rash',
                  'Request access',
                  'Запросить доступ',
                  'courses.request-access.button',
                )}
              </Button>
            </div>
          </>
        )}
        <button type="button" className="course-gate-student" onClick={() => void asStudent()}>
          <GraduationCap size={15} aria-hidden="true" />
          {L(
            'Kurs guruhiga qo‘shilgan hisobingiz bilan kiring',
            'Sign in with the account that has a course group',
            'Войдите в аккаунт, у которого есть группа курса',
            'courses.sign-in-with-student.button',
          )}
        </button>
      </div>
    </section>
  );
}

/* Pullik kurslar darslari administrator tasdiqlaganidan keyin ochiladi. */

/** Pullik kurs foydalanuvchi uchun yopiqmi (pullik bo'lmasa yoki ruxsat bo'lsa — false). */
export function usePaidLocked(courseId?: string) {
  const { data } = useApp();
  const c = courseId ? data?.courses.find((x) => x.id === courseId) : undefined;
  if (!c?.paid) return false;
  if (data?.user?.role === 'admin') return false;
  return data?.paid?.[c.id]?.ok !== true;
}

export function PaidCourseGate({ courseId, compact }: { courseId: string; compact?: boolean }) {
  return usePaidLocked(courseId) ? <PaidCourseCard courseId={courseId} compact={compact} /> : null;
}

/** 🎓 Kurs ba'zi guruhlarga bepul ochilgan: guruhini tanlaydi, o'qituvchi tasdiqlagach darslar ochiladi. */
function FreeGroup({ free }: { free: string[] }) {
  const { data, lang, request, toast, refresh } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [groups, setGroups] = useState<string[]>([]),
    [pick, setPick] = useState(''),
    [busy, setBusy] = useState(false);
  const waiting = data?.course?.group || '';
  useEffect(() => {
    let live = true;
    void request('/api/course-group')
      .then((r) => r.json())
      .then((v: { groups?: string[] }) => live && setGroups(v.groups || []))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [request]);
  async function choose(group: string) {
    setBusy(true);
    try {
      const r = await request('/api/course-group', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ group }),
      });
      const v = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(v.error || 'Xatolik');
      setPick('');
      await refresh();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (waiting)
    return (
      <div className="course-gate-pending" role="status">
        <span>
          🎓{' '}
          {free.includes(waiting)
            ? L(
                '{group} guruhiga so‘rov yuborildi. O‘qituvchi tasdiqlagach, kurs sizga bepul ochiladi.',
                'Your request to join {group} was sent. The course opens for free once your teacher approves.',
                'Запрос в группу {group} отправлен. После подтверждения преподавателя курс откроется бесплатно.',
                'courses.free-group-waiting.text',
                { group: waiting },
              )
            : L(
                '{group} guruhiga so‘rov yuborildi.',
                'Your request to join {group} was sent.',
                'Запрос в группу {group} отправлен.',
                'courses.group-waiting.text',
                { group: waiting },
              )}
        </span>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void choose('')}>
          {L(
            'So‘rovni bekor qilish',
            'Cancel request',
            'Отменить запрос',
            'courses.cancel-group-request.button',
          )}
        </Button>
      </div>
    );
  const open = groups.filter((g) => free.includes(g));
  if (!open.length) return null;
  return (
    <form
      className="course-gate-ask"
      onSubmit={(e) => {
        e.preventDefault();
        if (pick) void choose(pick);
      }}
    >
      <label htmlFor="free-group-pick">
        {L(
          'Bu guruhlarga kurs bepul. Guruhingiz shu yerdami?',
          'The course is free for these groups. Is yours here?',
          'Для этих групп курс бесплатный. Ваша среди них?',
          'courses.free-groups.label',
        )}
      </label>
      <select
        id="free-group-pick"
        className="input"
        value={pick}
        disabled={busy}
        onChange={(e) => setPick(e.target.value)}
      >
        <option value="">
          {L('Guruhni tanlang', 'Choose a group', 'Выберите группу', 'courses.choose-group.option')}
        </option>
        {open.map((g) => (
          <option key={g} value={g}>
            {g}
          </option>
        ))}
      </select>
      <div className="course-gate-actions">
        <Button type="submit" variant="outline" disabled={busy || !pick}>
          {L(
            'So‘rov yuborish',
            'Send request',
            'Отправить запрос',
            'courses.send-group-request.button',
          )}
        </Button>
      </div>
    </form>
  );
}

function PaidCourseCard({ courseId, compact }: { courseId: string; compact?: boolean }) {
  const { data, lang, request, toast, refresh } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const state = data?.paid?.[courseId],
    course = data?.courses.find((c) => c.id === courseId),
    signedIn = !!data?.user;
  const [pending, setPending] = useState<number | null>(state?.pending || null),
    [note, setNote] = useState(''),
    [asking, setAsking] = useState(false),
    [busy, setBusy] = useState(false);
  const showPayments = useCoursePayments(),
    showPrice = usePriceShown();
  const pay = showPayments && !!(state?.price || state?.how);
  // 💳 15: umumiy to'lov oynasi (modul «finance»). Rekvizit kiritilmagan bo'lsa — so'rov yo'li o'z holicha qoladi
  const payOn = usePayOn() && !state?.receiptSubmitted;
  const { status: bill } = usePay('course', courseId, payOn);
  const sells = payOn && !!bill && (bill.can || (!!bill.purchase && !bill.why));
  useEffect(() => setPending(state?.pending || null), [state?.pending]);
  async function act(op: 'request' | 'cancel') {
    setBusy(true);
    try {
      const r = await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'courseRequest',
            input: {
              op,
              course: courseId,
              ...(op === 'request' && note.trim() ? { note: note.trim() } : {}),
            },
          }),
        }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Xatolik');
      if (v.ok) {
        toast(
          '✅ ' +
            L('Kurs ochiq!', 'The course is open!', 'Курс открыт!', 'courses.course-open.message'),
        );
        await refresh();
        return;
      }
      setPending(v.pending || null);
      setAsking(false);
      setNote('');
      toast(
        op === 'request'
          ? '🙋 ' +
              L(
                'So‘rov yuborildi. Administrator ruxsat berishi bilan darslar ochiladi.',
                'Request sent. Lessons open as soon as the administrator approves.',
                'Запрос отправлен. Уроки откроются, как только администратор разрешит.',
                'courses.request-sent-lessons-open.message',
              )
          : L(
              'So‘rov bekor qilindi.',
              'Request cancelled.',
              'Запрос отменён.',
              'courses.request-cancelled.message',
            ),
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section
      className={'panel course-gate is-paid' + (compact ? ' is-compact' : '')}
      aria-labelledby={'paid-gate-h-' + courseId}
    >
      <span className="course-gate-lock" aria-hidden="true">
        <CreditCard size={26} />
      </span>
      <div className="course-gate-body">
        <h2 id={'paid-gate-h-' + courseId}>
          <EmoText
            text={L(
              '💳 Bu kurs pullik',
              '💳 This is a paid course',
              '💳 Это платный курс',
              'courses.this-paid-course.text',
            )}
          />
        </h2>
        <p>
          {sells
            ? L(
                '«{title}» darslari to‘lov tasdiqlangach ochiladi. Guruh va o‘qituvchi tasdig‘i kerak emas.',
                'The lessons of “{title}” open once the payment is confirmed. No group or teacher approval is needed.',
                'Уроки курса «{title}» откроются после подтверждения оплаты. Группа и одобрение преподавателя не нужны.',
                'courses.paid-opens-after-payment.text',
                { title: course?.title || '' },
              )
            : L(
                '«{title}» darslariga faqat administrator tasdiqlagan qatnashchilar kiradi.',
                'Only participants approved by the administrator can open the lessons of “{title}”.',
                'Уроки курса «{title}» открыты только участникам, которых одобрил администратор.',
                'courses.only-participants-approved-by.text',
                { title: course?.title || '' },
              )}
        </p>
        {showPrice && !sells && <CoursePrice shop={state} />}
        {!signedIn ? (
          <div className="course-gate-actions">
            <Button onClick={() => navigate('login')}>
              {L(
                'Kirish yoki ro‘yxatdan o‘tish',
                'Sign in or register',
                'Войти или зарегистрироваться',
                'courses.sign-in-register.button',
              )}
            </Button>
          </div>
        ) : sells ? (
          <PayPanel kind="course" product={courseId} />
        ) : pay || state?.receiptSubmitted ? (
          <CourseCheckout key={courseId} course={courseId} entry={state} />
        ) : pending ? (
          <div className="course-gate-pending" role="status">
            <span>
              ⏳{' '}
              {L(
                'So‘rov yuborilgan ({date}). Administrator ko‘rib chiqmoqda.',
                'Request sent ({date}). The administrator is reviewing it.',
                'Запрос отправлен ({date}). Администратор рассматривает его.',
                'courses.request-sent-administrator.text',
                { date: dueText(pending, lang, Date.now()).date },
              )}
            </span>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void act('cancel')}>
              {L('Bekor qilish', 'Cancel', 'Отменить', 'courses.cancel.button')}
            </Button>
          </div>
        ) : asking ? (
          <form
            className="course-gate-ask"
            onSubmit={(e) => {
              e.preventDefault();
              void act('request');
            }}
          >
            <label>
              {L(
                'Izoh (ixtiyoriy): kimsiz, qayerda ishlaysiz, to‘lov cheki raqami',
                'Note (optional): who you are, where you work, receipt number',
                'Комментарий (необязательно): кто вы, где работаете, номер чека',
                'courses.note-optional-who-where.label',
              )}
              <input
                className="input"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <div className="course-gate-actions">
              <Button type="submit" disabled={busy}>
                <Hand size={16} />{' '}
                {L(
                  'So‘rov yuborish',
                  'Send request',
                  'Отправить запрос',
                  'courses.send-request-2.button',
                )}
              </Button>
              <Button type="button" variant="ghost" onClick={() => setAsking(false)}>
                {L('Orqaga', 'Back', 'Назад', 'courses.back-3.button')}
              </Button>
            </div>
          </form>
        ) : (
          <div className="course-gate-actions">
            <Button onClick={() => setAsking(true)}>
              <Hand size={16} />{' '}
              {L(
                'Qatnashish uchun so‘rov',
                'Request to join',
                'Запрос на участие',
                'courses.request-join.button',
              )}
            </Button>
            {(showPayments || (showPrice && !data?.user?.closed?.includes('chat'))) && (
              <Button variant="outline" onClick={() => navigate(adminChatPath(data))}>
                {L(
                  'Administratorga yozish',
                  'Write to the administrator',
                  'Написать администратору',
                  'courses.write-administrator.button',
                )}
              </Button>
            )}
          </div>
        )}
        {signedIn && !!state?.groups?.length && !data?.user?.classId && (
          <FreeGroup free={state.groups} />
        )}
      </div>
    </section>
  );
}
