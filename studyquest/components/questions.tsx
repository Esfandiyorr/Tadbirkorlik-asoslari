'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, BookOpen, MessageCircleQuestion } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { useLearnFeed } from './learn-feed';
import { outage, responseError } from '@/lib/outcome';
import {
  ASK_STATUS_LABEL,
  askKey,
  lessonHref,
  routeLabel,
  type AskSummary,
  type AskThread,
  type AskView,
} from '@/lib/lesson-questions';

/* 💬 08: «Savollar» (#savollar, #savollar/<ref>). Talaba — o'z savollari va javoblar; o'qituvchi — o'ziga kelgan
   savollar; administrator — hammasi. Ochilganda «ko'rildi» deb belgilanadi (xodim ochsa — «Ko'rib chiqilmoqda»).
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
  `${s.courseTitle} · ${s.topic}-mavzu${typeof s.slide === 'number' ? ` · ${s.slide + 1}-slayd` : ''}`;
function Chip({ s }: { s: AskSummary }) {
  return <span className={'ask-chip is-' + s.status}>{ASK_STATUS_LABEL[s.status]}</span>;
}

export function QuestionsPage({ sub }: { sub: string }) {
  const { request, data } = useApp();
  const staffRole = data?.user?.role === 'teacher' || data?.user?.role === 'admin';
  const [view, setView] = useState<AskView | null>(null);
  const [error, setError] = useState('');
  const [closed, setClosed] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await request('/api/lesson-questions');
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
  }, [request]);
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
  if (sub) return <Thread key={sub} refId={sub} staff={staffRole} onChange={load} />;
  return (
    <section className="ask-page" aria-labelledby="ask-page-h">
      <header className="ask-head">
        <MessageCircleQuestion size={22} aria-hidden="true" />
        <div>
          <h1 id="ask-page-h">{view?.staff ? 'Talabalar savollari' : 'Savollarim'}</h1>
          <p className="muted">
            {view?.staff
              ? 'Darsdan kelgan savollar: kurs, mavzu va slayd bilan. Javob talabaning «Bugun» sahifasida ko‘rinadi.'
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
      {!view && !error && <p className="muted">Yuklanmoqda…</p>}
      {view && <List view={view} />}
    </section>
  );
}

function List({ view }: { view: AskView }) {
  const [only, setOnly] = useState(view.staff);
  const items = only ? view.items.filter((i) => i.status === 'sent' || i.unread > 0) : view.items;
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

function Thread({
  refId,
  staff,
  onChange,
}: {
  refId: string;
  staff: boolean;
  onChange: () => void;
}) {
  const { request, toast } = useApp();
  const { reload } = useLearnFeed();
  const [item, setItem] = useState<AskThread | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [k, setK] = useState(askKey);
  const [busy, setBusy] = useState(false);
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
  async function close() {
    setBusy(true);
    try {
      const r = await act<{ item: AskThread }>(request, { op: 'close', ref: refId });
      setItem(r.item);
      onChange();
      void reload();
    } catch (err) {
      toast((err as Error).message);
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
                {place(item)} · {when(item.at)}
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
            <Button asChild variant="outline">
              <a href={'#' + lessonHref(item.lesson, item.slide)} data-testid="ask-back-to-lesson">
                <BookOpen size={16} /> Darsga qaytish
              </a>
            </Button>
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
            <p className="muted ask-closed">Savol yopilgan. Yangi savolni dars ichidan bering.</p>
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
                <Button type="button" variant="ghost" disabled={busy} onClick={() => void close()}>
                  Savolni yopish
                </Button>
                <Button type="submit" disabled={busy || text.trim().length < 3}>
                  {busy ? 'Yuborilmoqda…' : staff ? 'Javob berish' : 'Yuborish'}
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </section>
  );
}

/** Menyu bandi: bo'lim ochiq bo'lsa — talabaga «Savollarim» (javoblar soni), xodimga «Savollar» (kutayotganlar). */
export function QuestionsNavLink({ active }: { active: boolean }) {
  const { data } = useApp();
  const { feed } = useLearnFeed();
  if (!data?.user || !feed?.ask?.open) return null;
  const staff = data.user.role === 'teacher' || data.user.role === 'admin';
  const n = staff ? feed.ask.waiting || 0 : feed.ask.replies || 0;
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
