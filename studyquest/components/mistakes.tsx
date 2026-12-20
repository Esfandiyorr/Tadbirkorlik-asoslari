'use client';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { ArrowRight, CheckCircle2, NotebookPen, XCircle } from 'lucide-react';
import { useApp } from './provider';
import { useLearnFeed } from './learn-feed';
import { outage, responseError } from '@/lib/outcome';
import type { MistakesFeed, MistakesView, PracticeItem } from '@/lib/learn';
import type { ReminderCard } from './home-reminders';

/* 📕 08: «Xatolarim daftari». Taqdimotdagi mavzu testida har javob serverga yuboriladi (server o'zi tekshiradi va
   xatolarni yozadi). Ertasi kuni «Bugun»da: «Bugun 5 daqiqa mashq qiling». Mashq (#mashq) — o'sha mavzuning boshqa
   test savollari; to'g'ri javob va izoh faqat javob berilgandan keyin serverdan keladi. Ball berilmaydi. Bo'lim
   yopiq bo'lsa — hech narsa yuborilmaydi va ko'rinmaydi. */
type Req = (u: string, i?: RequestInit) => Promise<Response>;
type Answer = { t: string; qi: number; ai: number; open: boolean | null; v: string };
const QUEUE = (uid: string) => 'sq-mist-' + uid;
const post = (request: Req, body: unknown) =>
  request('/api/mistakes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
function queued(uid: string): Answer[] {
  try {
    const v = JSON.parse(localStorage.getItem(QUEUE(uid)) || '[]');
    return Array.isArray(v) ? v.slice(-60) : [];
  } catch {
    return [];
  }
}
function keep(uid: string, list: Answer[]) {
  try {
    if (list.length) localStorage.setItem(QUEUE(uid), JSON.stringify(list.slice(-60)));
    else localStorage.removeItem(QUEUE(uid));
  } catch {
    // xotira to'la yoki yopiq — javob yo'qoladi, test o'zi buzilmaydi
  }
}

/** Dars sahifasi: taqdimotdagi mavzu testi javoblarini daftarga yuboradi (internet uzilsa — keyinroq). */
export function useMistakeRecorder(lesson: string, frame: RefObject<HTMLIFrameElement | null>) {
  const { data, request } = useApp();
  const { feed, reload } = useLearnFeed();
  const uid = data?.user?.id || '';
  const open = !!uid && !!feed?.mistakes?.open;
  const busy = useRef(false);
  const flush = useCallback(async () => {
    if (!uid || busy.current) return;
    busy.current = true;
    try {
      let list = queued(uid);
      while (list.length) {
        const r = await post(request, { op: 'answer', ...list[0] }).catch(() => null);
        // tarmoq yoki server ishlamayapti — navbat qoladi; boshqa javob (400, 404, yopiq) — tashlanadi
        if (!r || r.status >= 500) break;
        list = list.slice(1);
        keep(uid, list);
      }
    } finally {
      busy.current = false;
    }
  }, [uid, request]);
  useEffect(() => {
    if (!open) return;
    void flush();
    const online = () => void flush();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, [open, flush]);
  useEffect(() => {
    if (!open) return;
    let sent = false;
    const handle = (e: MessageEvent) => {
      const m = e.data;
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        m?.source !== 'studyquest-legacy' ||
        m.type !== 'quiz' ||
        m.topic !== lesson ||
        !Number.isInteger(m.qi) ||
        !Number.isInteger(m.ai)
      )
        return;
      const a: Answer = {
        t: lesson,
        qi: m.qi,
        ai: m.ai,
        open: typeof m.open === 'boolean' ? m.open : null,
        v: typeof m.v === 'string' ? m.v.slice(0, 24) : '',
      };
      keep(uid, [...queued(uid), a]);
      sent = true;
      void flush();
    };
    window.addEventListener('message', handle);
    return () => {
      window.removeEventListener('message', handle);
      // darsdan chiqqanda «Bugun» yangi holatni ko'rsatsin
      if (sent) void reload();
    };
  }, [open, lesson, frame, uid, flush, reload]);
}

const due = (m: MistakesFeed | null | undefined) =>
  !!m?.open && (m.active || (m.due > 0 && !m.today));
const dueText = (m: MistakesFeed) =>
  `${m.when === 'kecha' ? 'Kecha' : 'Oldingi kunlarda'} ${m.due} ta savolda xato qilgansiz.`;

/** «Daftar» dizaynidagi «Bugungi ishlar» qatori. */
export function mistakesCards(feed: { mistakes?: MistakesFeed | null } | null): ReminderCard[] {
  const m = feed?.mistakes;
  if (!m || !due(m)) return [];
  return [
    {
      key: 'mistakes',
      at: 0,
      kind: 'practice',
      title: m.active
        ? 'Boshlangan mashqni yakunlang'
        : `Bugun 5 daqiqa mashq qiling — ${dueText(m).replace(/\.$/, '')}`,
      go: () => {
        location.hash = 'mashq';
      },
    },
  ];
}

/** Asl dizayndagi bosh sahifa kartasi. */
export function MistakesCard() {
  const { feed } = useLearnFeed();
  const m = feed?.mistakes;
  if (!m || !due(m)) return null;
  return (
    <section
      className="resume-card is-practice"
      aria-labelledby="practice-h"
      data-testid="practice-card"
    >
      <span className="resume-icon" aria-hidden="true">
        <NotebookPen size={24} />
      </span>
      <div className="resume-text">
        <p className="resume-kicker">Xatolarim daftari</p>
        <h2 id="practice-h">
          {m.active ? 'Boshlangan mashqni yakunlang' : 'Bugun 5 daqiqa mashq qiling'}
        </h2>
        {!m.active && (
          <p className="muted">{dueText(m)} Ularni takrorlab, bilimingizni mustahkamlang.</p>
        )}
      </div>
      <a className="resume-go" href="#mashq">
        {m.active ? 'Davom etish' : 'Mashqni boshlash'} <ArrowRight size={17} aria-hidden="true" />
      </a>
    </section>
  );
}

/** #mashq — xatolar mavzular bo'yicha va mashq. */
export function MistakesPage() {
  const { request } = useApp();
  const { reload } = useLearnFeed();
  const [view, setView] = useState<MistakesView | null>(null);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fail = (e: unknown) =>
    setError(
      outage(e)
        ? 'Internet yoki server javob bermadi — birozdan keyin qayta urinib ko‘ring.'
        : (e as Error).message,
    );
  const load = useCallback(async () => {
    try {
      const r = await request('/api/mistakes');
      if (r.status === 404) {
        const v = await r.json().catch(() => ({}));
        if (v.code === 'MODULE_DISABLED') return setClosed(true);
      }
      if (!r.ok) throw await responseError(r, 'Daftar yuklanmadi');
      setView(await r.json());
      setError('');
    } catch (e) {
      fail(e);
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);
  async function act(body: unknown) {
    if (busy) return;
    setBusy(true);
    try {
      const r = await post(request, body);
      if (!r.ok) throw await responseError(r, 'Amal bajarilmadi');
      setView(await r.json());
      setError('');
      void reload();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  if (closed)
    return (
      <section className="panel feature-closed" role="status">
        <span aria-hidden="true">🔒</span>
        <h1>Bu bo‘lim hozircha yoqilmagan</h1>
      </section>
    );
  const s = view?.session;
  const live = s && !s.done ? s : null;
  return (
    <section className="ask-page mx-page" aria-labelledby="mx-h">
      <header className="ask-head">
        <NotebookPen size={26} aria-hidden="true" />
        <div>
          <h1 id="mx-h">Xatolarim daftari</h1>
          <p className="muted">
            Mavzu testlarida xato qilgan savollaringiz shu yerda yig‘iladi. Mashqda o‘sha mavzuning
            boshqa savollari beriladi — har javobdan keyin to‘g‘ri variant va izoh. Ball berilmaydi.
          </p>
        </div>
      </header>
      {error && (
        <div className="ask-note is-error" role="alert">
          {error}{' '}
          <button type="button" className="mx-link" onClick={() => void load()}>
            Qayta urinish
          </button>
        </div>
      )}
      {!view && !error && <p className="muted">Yuklanmoqda…</p>}
      {view && !s && !view.topics.length && (
        <p className="ask-empty muted">
          Hozircha xato yo‘q. Mavzu ichidagi testni ishlang — xato qilgan savollaringiz shu yerga
          tushadi.
        </p>
      )}
      {view && !!view.topics.length && !live && (
        <div className="mx-summary">
          <ul className="mx-topics">
            {view.topics.map((t) => (
              <li key={t.t}>
                <a href={'#lesson/' + t.t}>
                  {t.topic}-mavzu: {t.title}
                </a>
                <span>{t.n} ta xato</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="resume-go"
            disabled={busy}
            onClick={() => void act({ op: 'start' })}
          >
            {s?.done ? 'Yana mashq qilish' : 'Mashqni boshlash'}{' '}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}
      {s && (
        <div className="mx-session" data-testid="practice">
          <p className="mx-progress" aria-live="polite">
            {s.done
              ? `Mashq yakunlandi: ${s.right} / ${s.total} to‘g‘ri. Ball berilmaydi — bu faqat mashq.`
              : `${s.items.filter((x) => x.pick !== undefined).length} / ${s.total} savol`}
          </p>
          <ol className="mx-list">
            {s.items.map((it) => (
              <Question
                key={it.i}
                item={it}
                busy={busy || !!s.done}
                onPick={(ai) => void act({ op: 'pick', sid: s.id, i: it.i, ai })}
              />
            ))}
          </ol>
          {s.done && (
            <a className="resume-go" href="#home">
              Bosh sahifaga <ArrowRight size={17} aria-hidden="true" />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

function Question({
  item,
  busy,
  onPick,
}: {
  item: PracticeItem;
  busy: boolean;
  onPick: (ai: number) => void;
}) {
  const answered = item.pick !== undefined;
  if (item.gone)
    return (
      <li className="mx-q is-gone">
        <p className="muted">
          {item.topic}-mavzu: bu savol o‘zgartirilgan.{' '}
          {!answered && (
            <button type="button" className="mx-link" disabled={busy} onClick={() => onPick(0)}>
              O‘tkazib yuborish
            </button>
          )}
        </p>
      </li>
    );
  return (
    <li className={'mx-q' + (answered ? (item.ok ? ' is-ok' : ' is-no') : '')}>
      <p className="mx-topic">
        {item.topic}-mavzu · {item.title}
      </p>
      <p className="mx-text">{item.q}</p>
      <div className="mx-opts" role="group" aria-label="Javob variantlari">
        {item.a.map((a, ai) => {
          const mark = !answered
            ? ''
            : ai === item.c
              ? ' is-right'
              : ai === item.pick
                ? ' is-wrong'
                : '';
          return (
            <button
              key={ai}
              type="button"
              className={'mx-opt' + mark}
              disabled={busy || answered}
              aria-pressed={answered ? ai === item.pick : undefined}
              onClick={() => onPick(ai)}
            >
              <span className="mx-key">{'ABCD'[ai] || ai + 1})</span> {a}
            </button>
          );
        })}
      </div>
      {answered && (
        <p className={'mx-fb ' + (item.ok ? 'is-ok' : 'is-no')} role="status">
          {item.ok ? (
            <CheckCircle2 size={17} aria-hidden="true" />
          ) : (
            <XCircle size={17} aria-hidden="true" />
          )}
          <span>
            <b>{item.ok ? 'To‘g‘ri.' : 'Noto‘g‘ri.'}</b> {item.e}
          </span>
        </p>
      )}
    </li>
  );
}
