'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Lock,
  MessageCircleQuestion,
  RotateCcw,
  Trophy,
  UserRoundCheck,
} from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { useLearnFeed } from './learn-feed';
import { outage, responseError } from '@/lib/outcome';
import {
  ASK_STATUS_LABEL,
  REPORT_LABEL,
  askKey,
  lessonHref,
  routeLabel,
  type AskSummary,
  type AskThread,
  type AskView,
} from '@/lib/lesson-questions';

/* 💬 08: «Savollar» (#savollar, #savollar/<ref>). Talaba — o'z savollari va javoblar; o'qituvchi — o'ziga kelgan
   savollar; administrator — hammasi. Ochilganda «ko'rildi» deb belgilanadi (xodim ochsa — «Ko'rib chiqilmoqda»).
   10: xodim murojaatni boshqasiga biriktiradi, qayta ochadi va ichki izoh yozadi (izoh talabaga yuborilmaydi).
   «Darsga qaytish» savol berilgan slaydni ochadi. Ruxsat serverda tekshiriladi: boshqaning savoli «topilmadi». */
type Req = (u: string, i?: RequestInit) => Promise<Response>;
async function act<T>(request: Req, body: unknown) {
  const r = await request('/api/lesson-questions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw await responseError(r, 'Amal bajarilmadi');
  return (await r.json()) as T;
}
const when = (t: number) =>
  new Date(t).toLocaleString('uz-UZ', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
const place = (s: AskSummary) =>
  s.kind
    ? REPORT_LABEL[s.kind]
    : `${s.courseTitle} · ${s.topic}-mavzu${typeof s.slide === 'number' ? ` · ${s.slide + 1}-slayd` : ''}`;
/** Javob kutmoqda — serverdagi hisob bilan bir xil shart. */
const waits = (i: AskSummary) =>
  i.status !== 'closed' &&
  (i.status === 'sent' || i.unread > 0 || i.lastBy === 'student' || !!i.reopened);
function Chip({ s }: { s: AskSummary }) {
  return <span className={'ask-chip is-' + s.status}>{ASK_STATUS_LABEL[s.status]}</span>;
}

export function QuestionsPage({ sub }: { sub: string }) {
  const { request, data } = useApp();
  const duties = !!data?.user?.duties?.length;
  const [box, setBox] = useState<'staff' | 'mine'>('staff');
  const [view, setView] = useState<AskView | null>(null);
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await request('/api/lesson-questions' + (box === 'mine' ? '?box=mine' : ''));
      if (r.status === 404) {
        const v = await r.json().catch(() => ({}));
        if (v.code === 'MODULE_DISABLED') return setClosed(true);
      }
      if (!r.ok) throw await responseError(r, 'Savollar yuklanmadi');
      setView(await r.json());
      setError('');
    } catch (e) {
      setError(
        outage(e)
          ? 'Internet yoki server javob bermadi — birozdan keyin «Qayta urinish»ni bosing.'
          : (e as Error).message,
      );
    }
  }, [request, box]);
  useEffect(() => {
    void load();
  }, [load, sub]);
  if (closed)
    return (
      <section className="panel feature-closed" role="status">
        <span aria-hidden="true">🔒</span>
        <h1>Bu bo‘lim hozircha yoqilmagan</h1>
      </section>
    );
  if (sub) return <Thread key={sub} refId={sub} onChange={load} />;
  return (
    <section className="ask-page" aria-labelledby="ask-page-h">
      <header className="ask-head">
        <MessageCircleQuestion size={22} aria-hidden="true" />
        <div>
          <h1 id="ask-page-h">{view?.staff ? 'Talabalar savollari' : 'Savollarim'}</h1>
          <p className="muted">
            {view?.staff
              ? 'Darsdan kelgan savollar va muammo xabarlari. Javob talabaning «Bugun» sahifasida ko‘rinadi.'
              : 'Dars ichidagi «Savol berish» tugmasi bilan yuborgan savollaringiz va o‘qituvchi javoblari.'}
          </p>
        </div>
      </header>
      {error && (
        <div className="ask-note is-error" role="alert">
          {error}{' '}
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Qayta urinish
          </Button>
        </div>
      )}
      {(duties || view?.both) && (
        <div className="ask-tabs" role="group" aria-label="Qaysi murojaatlar">
          <button type="button" aria-pressed={box === 'staff'} onClick={() => setBox('staff')}>
            Menga kelgan
          </button>
          <button type="button" aria-pressed={box === 'mine'} onClick={() => setBox('mine')}>
            O‘zim yuborgan
          </button>
        </div>
      )}
      {!view && !error && <p className="muted">Yuklanmoqda…</p>}
      {view && <List key={String(view.staff)} view={view} />}
    </section>
  );
}

function List({ view }: { view: AskView }) {
  const [only, setOnly] = useState(view.staff);
  const items = only ? view.items.filter(waits) : view.items;
  return (
    <>
      {view.staff && (
        <div className="ask-tabs" role="group" aria-label="Saralash">
          <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>
            Javob kutmoqda ({view.waiting})
          </button>
          <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>
            Hammasi ({view.items.length})
          </button>
        </div>
      )}
      {!items.length ? (
        <p className="ask-empty muted">
          {view.staff
            ? only
              ? 'Javob kutayotgan savol yo‘q.'
              : 'Hali savol kelmagan.'
            : 'Hali savol bermagansiz. Dars ichidagi «Savol berish» tugmasini bosing — savol o‘qituvchiga boradi.'}
        </p>
      ) : (
        <ul className="ask-list">
          {items.map((s) => (
            <li key={s.ref} className={s.unread ? 'is-unread' : ''}>
              <a href={'#savollar/' + s.ref}>
                <span className="ask-row-top">
                  <Chip s={s} />
                  {s.unread > 0 && (
                    <span className="ask-unread" aria-label={`${s.unread} ta yangi xabar`}>
                      {s.unread}
                    </span>
                  )}
                  <time dateTime={new Date(s.upd).toISOString()}>{when(s.upd)}</time>
                </span>
                <b>{s.lessonTitle}</b>
                <span className="muted">
                  {view.staff && s.name ? `${s.name}${s.group ? ' (' + s.group + ')' : ''} · ` : ''}
                  {place(s)}
                </span>
                {s.last && (
                  <span className="ask-last">
                    {s.lastBy === 'staff' ? 'Javob: ' : ''}
                    {s.last}
                  </span>
                )}
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Thread({ refId, onChange }: { refId: string; onChange: () => void }) {
  const { request, toast } = useApp();
  const { reload } = useLearnFeed();
  const [item, setItem] = useState<AskThread | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [k, setK] = useState(askKey);
  const [busy, setBusy] = useState(false);
  const staff = item?.side === 'staff';
  const load = useCallback(async () => {
    try {
      // ochildi: xodim uchun «Ko'rib chiqilmoqda», talaba uchun javoblar o'qildi
      const r = await act<{ item: AskThread }>(request, { op: 'seen', ref: refId });
      setItem(r.item);
      setError('');
      void reload();
    } catch (e) {
      setError(
        outage(e)
          ? 'Internet yoki server javob bermadi — birozdan keyin qayta urinib ko‘ring.'
          : (e as Error).message,
      );
    }
  }, [request, refId, reload]);
  useEffect(() => {
    void load();
  }, [load]);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (text.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      // o'sha kalit bilan qayta yuborilsa ham bir marta yoziladi
      const r = await act<{ item: AskThread }>(request, {
        op: 'reply',
        ref: refId,
        text: text.trim(),
        k,
      });
      setItem(r.item);
      setText('');
      setK(askKey());
      onChange();
      void reload();
    } catch (err) {
      toast(
        outage(err)
          ? 'Yuborilmadi: internet yoki server javob bermadi. Matn saqlanib turibdi — yana «Yuborish»ni bosing.'
          : (err as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  /** Bitta amal (yopish, qayta ochish, biriktirish, izoh); boshqa xodim o'zgartirgan bo'lsa — yangi holat ko'rsatiladi. */
  async function run(body: object, done = '') {
    setBusy(true);
    try {
      const r = await act<{ item: AskThread }>(request, { ref: refId, ...body });
      setItem(r.item);
      onChange();
      void reload();
      if (done) toast(done);
      return true;
    } catch (err) {
      toast(
        outage(err)
          ? 'Bajarilmadi: internet yoki server javob bermadi. Qayta urinib ko‘ring.'
          : (err as Error).message,
      );
      if ((err as { code?: string }).code === 'STALE') void load();
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ask-page ask-thread" aria-labelledby="ask-thread-h">
      <a className="ask-back" href="#savollar">
        <ArrowLeft size={16} /> {staff ? 'Barcha savollar' : 'Savollarim'}
      </a>
      {error && (
        <div className="ask-note is-error" role="alert">
          {error}{' '}
          <Button size="sm" variant="outline" onClick={() => void load()}>
            Qayta urinish
          </Button>
        </div>
      )}
      {!item && !error && <p className="muted">Yuklanmoqda…</p>}
      {item && (
        <>
          <header className="ask-head">
            <div>
              <h1 id="ask-thread-h">{item.lessonTitle}</h1>
              <p className="muted">
                {place(item) === item.lessonTitle ? '' : place(item) + ' · '}
                {when(item.at)}
              </p>
              <p className="ask-meta">
                <Chip s={item} />
                <span className="muted">
                  {staff && item.name
                    ? `${item.name}${item.group ? ' (' + item.group + ')' : ''} · `
                    : ''}
                  {routeLabel(item.route, item.toName)}
                </span>
              </p>
            </div>
            {item.lesson ? (
              <Button asChild variant="outline">
                <a
                  href={'#' + lessonHref(item.lesson, item.slide)}
                  data-testid="ask-back-to-lesson"
                >
                  <BookOpen size={16} />{' '}
                  {staff && typeof item.slide === 'number'
                    ? `${item.slide + 1}-slaydni ochish`
                    : staff
                      ? 'Darsni ochish'
                      : 'Darsga qaytish'}
                </a>
              </Button>
            ) : item.about && (staff || item.kind === 'library') ? (
              <Button asChild variant="outline">
                <a href={(item.kind === 'arena' ? '#arena/hisobot/' : '#library/') + item.about}>
                  {item.kind === 'arena' ? <Trophy size={16} /> : <BookOpen size={16} />}{' '}
                  {item.kind === 'arena' ? 'Xona hisoboti' : 'Materialni ochish'}
                </a>
              </Button>
            ) : null}
          </header>
          <ol className="ask-msgs">
            {item.msgs.map((m, i) => (
              <li key={i} className={'is-' + m.by}>
                <span className="ask-who">
                  {m.by === 'staff' ? m.name || 'O‘qituvchi' : staff ? m.name : 'Siz'}
                  <time dateTime={new Date(m.at).toISOString()}>{when(m.at)}</time>
                </span>
                <p>{m.text}</p>
              </li>
            ))}
          </ol>
          {item.status === 'closed' ? (
            <div className="ask-closed">
              <p className="muted">
                {staff
                  ? 'Murojaat yopilgan.'
                  : 'Murojaat yopilgan. Yangi savolni dars ichidan bering.'}
              </p>
              {staff && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void run({ op: 'reopen' }, 'Murojaat qayta ochildi')}
                >
                  <RotateCcw size={16} /> Qayta ochish
                </Button>
              )}
            </div>
          ) : (
            <form className="ask-reply" onSubmit={(e) => void send(e)}>
              <label>
                {staff ? 'Javobingiz' : 'Qo‘shimcha savol yoki izoh'}
                <textarea
                  className="input"
                  rows={3}
                  maxLength={2000}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <div className="ask-actions">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => void run({ op: 'close' })}
                >
                  {item.kind ? 'Murojaatni yopish' : 'Savolni yopish'}
                </Button>
                <Button type="submit" disabled={busy || text.trim().length < 3}>
                  {busy ? 'Yuborilmoqda…' : staff ? 'Javob berish' : 'Yuborish'}
                </Button>
              </div>
            </form>
          )}
          {staff && <Desk item={item} busy={busy} run={run} />}
        </>
      )}
    </section>
  );
}

type Person = { id: string; name: string; role: string; questions: boolean; reports: boolean };
/** 🔒 Xodim qismi: mas'ulni tanlash va ichki izohlar. Talabaga yuborilmaydi (server ham qaytarmaydi). */
function Desk({
  item,
  busy,
  run,
}: {
  item: AskThread;
  busy: boolean;
  run: (body: object, done?: string) => Promise<boolean>;
}) {
  const { request } = useApp();
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [to, setTo] = useState(item.to || '');
  const [note, setNote] = useState('');
  const [k, setK] = useState(askKey);
  useEffect(() => setTo(item.to || ''), [item.to]);
  const load = useCallback(() => {
    setFailed(false);
    request('/api/lesson-questions?people=1')
      .then(async (r) => {
        if (!r.ok) throw new Error();
        setPeople(((await r.json()) as { people: Person[] }).people);
      })
      .catch(() => setFailed(true));
  }, [request]);
  useEffect(load, [load]);
  const fit = (people || []).filter((p) => (item.kind ? p.reports : p.questions));
  return (
    <section className="ask-desk" aria-labelledby="ask-desk-h">
      <h2 id="ask-desk-h">
        <Lock size={16} aria-hidden="true" /> Xodimlar uchun
      </h2>
      <p className="muted">Bu qism talabaga ko‘rinmaydi.</p>
      <form
        className="ask-assign"
        onSubmit={(e) => {
          e.preventDefault();
          void run({ op: 'assign', to, was: item.to || '' }, 'Murojaat biriktirildi');
        }}
      >
        <label>
          Mas’ul xodim
          <select
            className="input"
            value={to}
            disabled={!people || busy}
            onChange={(e) => setTo(e.target.value)}
          >
            <option value="">Administratorlar (umumiy)</option>
            {item.to && !fit.some((p) => p.id === item.to) && (
              <option value={item.to}>{item.toName}</option>
            )}
            {fit.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {p.role}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="outline" disabled={busy || to === (item.to || '')}>
          <UserRoundCheck size={16} /> Biriktirish
        </Button>
      </form>
      {failed && (
        <p className="ask-note is-error" role="alert">
          Xodimlar ro‘yxati olinmadi.{' '}
          <Button type="button" size="sm" variant="outline" onClick={load}>
            Qayta urinish
          </Button>
        </p>
      )}
      {!!item.notes?.length && (
        <ul className="ask-notes" aria-label="Ichki izohlar">
          {item.notes.map((n) => (
            <li key={n.id}>
              <span className="ask-who">
                {n.by}
                <time dateTime={new Date(n.at).toISOString()}>{when(n.at)}</time>
              </span>
              <p>{n.text}</p>
            </li>
          ))}
        </ul>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (note.trim().length < 2) return;
          void run({ op: 'note', text: note.trim(), k }).then((ok) => {
            if (!ok) return;
            setNote('');
            setK(askKey());
          });
        }}
      >
        <label>
          Ichki izoh
          <textarea
            className="input"
            rows={2}
            maxLength={1000}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <div className="ask-actions">
          <Button type="submit" variant="outline" disabled={busy || note.trim().length < 2}>
            Izohni saqlash
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Menyu bandi: bo'lim ochiq bo'lsa — talabaga «Savollarim» (javoblar soni), xodimga «Savollar» (kutayotganlar). */
export function QuestionsNavLink({ active }: { active: boolean }) {
  const { data } = useApp();
  const { feed } = useLearnFeed();
  const ask = feed?.ask;
  if (!data?.user || !ask || !(ask.open || ask.replies)) return null;
  const staff = data.user.role === 'teacher' || data.user.role === 'admin';
  const n = staff ? ask.waiting || 0 : ask.replies || 0;
  return (
    <a className={active ? 'active' : ''} href="#savollar">
      <MessageCircleQuestion size={19} />
      {staff ? 'Savollar' : 'Savollarim'}
      {n > 0 && (
        <span
          className="nav-badge"
          aria-label={staff ? `${n} ta savol javob kutmoqda` : `${n} ta yangi javob`}
        >
          {n}
        </span>
      )}
    </a>
  );
}
