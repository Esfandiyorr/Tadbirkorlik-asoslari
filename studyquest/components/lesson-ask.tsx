'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { MessageCircleQuestion, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { useLearnFeed } from './learn-feed';
import { outage, responseError } from '@/lib/outcome';
import { ASK_STATUS_LABEL, askKey, type AskThread } from '@/lib/lesson-questions';

/* 💬 08: dars ichidagi «Savol berish». Savol yuborishdan oldin unga nima biriktirilishi ko'rsatiladi (kurs, mavzu,
   slayd, vaqt). Matn qurilmada qoralama bo'lib turadi (sq-ask-<hisob>-<dars>): internet uzilsa yo'qolmaydi va aloqa
   tiklanganda o'zi qayta yuboriladi. Qoralama kaliti (rid) o'zgarmaydi — server ikkinchi murojaat ochmaydi. */
type Draft = { text: string; rid: string; slide?: number; pending?: boolean; at: number };
const draftKey = (uid: string, lesson: string) => `sq-ask-${uid}-${lesson}`;
function readDraft(key: string): Draft | null {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null') as Draft | null;
    return v && typeof v.text === 'string' && typeof v.rid === 'string' ? v : null;
  } catch {
    return null;
  }
}
function writeDraft(key: string, d: Draft | null) {
  try {
    if (d) localStorage.setItem(key, JSON.stringify(d));
    else localStorage.removeItem(key);
  } catch {}
}

type Ctx = {
  lesson: string;
  slide: number;
  lessonTitle: string;
  courseTitle: string;
  topic: number;
};
async function sendAsk(
  request: (u: string, i?: RequestInit) => Promise<Response>,
  lesson: string,
  d: Draft,
) {
  const r = await request('/api/lesson-questions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      op: 'ask',
      lesson,
      text: d.text,
      rid: d.rid,
      ...(typeof d.slide === 'number' ? { slide: d.slide } : {}),
    }),
  });
  if (!r.ok) throw await responseError(r, 'Savol yuborilmadi');
  return (await r.json()) as { item: AskThread; created?: boolean };
}

/** Dars panelidagi tugma: faqat talabaga va bo'lim unga ochiq bo'lsa. */
export function AskButton(ctx: Ctx) {
  const { data, request, toast } = useApp();
  const { feed } = useLearnFeed();
  const [open, setOpen] = useState(false);
  const uid = data?.user?.id || '';
  const student = data?.user?.role === 'student';
  const enabled = student && !!feed?.ask?.open;
  const key = draftKey(uid, ctx.lesson);
  // aloqa tiklanganda yuborilmay qolgan savol o'zi yuboriladi (o'sha kalit — takror murojaat ochilmaydi)
  useEffect(() => {
    if (!enabled) return;
    const flush = async () => {
      const d = readDraft(key);
      if (!d?.pending || !navigator.onLine) return;
      try {
        await sendAsk(request, ctx.lesson, d);
        writeDraft(key, null);
        toast('Savolingiz yuborildi — javob kelganda «Bugun» sahifasida ko‘rinadi.');
      } catch (e) {
        if (!outage(e)) writeDraft(key, { ...d, pending: false });
      }
    };
    void flush();
    window.addEventListener('online', flush);
    return () => window.removeEventListener('online', flush);
  }, [enabled, key, request, toast, ctx.lesson]);
  if (!enabled) return null;
  return (
    <>
      <Button
        variant="outline"
        className="reader-video-button ask-button"
        title="O‘qituvchiga savol berish"
        onClick={() => setOpen(true)}
      >
        <MessageCircleQuestion size={17} />
        <span>Savol berish</span>
      </Button>
      {open && <AskDialog {...ctx} storeKey={key} onClose={() => setOpen(false)} />}
    </>
  );
}

function AskDialog({
  lesson,
  slide,
  lessonTitle,
  courseTitle,
  topic,
  storeKey,
  onClose,
}: Ctx & { storeKey: string; onClose: () => void }) {
  const { request } = useApp();
  const [draft, setDraft] = useState<Draft>(() => {
    const d = readDraft(storeKey);
    // qoralama boshqa slaydda yozilgan bo'lsa — o'sha slayd saqlanadi (savol o'sha sahifa haqida)
    return d || { text: '', rid: askKey(), slide, at: Date.now() };
  });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: 'offline' | 'error'; text: string } | null>(null);
  const [sent, setSent] = useState<AskThread | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    area.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const update = useCallback(
    (text: string) => {
      const next = { ...draft, text, at: Date.now() };
      setDraft(next);
      writeDraft(storeKey, text.trim() ? next : null);
    },
    [draft, storeKey],
  );
  const ready = draft.text.trim().length >= 3;
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setNote(null);
    const d = { ...draft, text: draft.text.trim() };
    try {
      const r = await sendAsk(request, lesson, d);
      writeDraft(storeKey, null);
      setSent(r.item);
    } catch (err) {
      if (outage(err)) {
        writeDraft(storeKey, { ...d, pending: true });
        setNote({
          kind: 'offline',
          text: 'Internet yoki server javob bermadi — savol qurilmada saqlandi. Aloqa tiklanganda o‘zi yuboriladi (ikki marta ketmaydi).',
        });
      } else setNote({ kind: 'error', text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }
  const at = new Date(draft.at || Date.now());
  const time = at.toLocaleTimeString('uz-UZ', { hour: '2-digit', minute: '2-digit' });
  const shownSlide = typeof draft.slide === 'number' ? draft.slide + 1 : null;
  const host =
    (typeof document !== 'undefined' && (document.fullscreenElement as HTMLElement)) ||
    document.body;
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="panel ask-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ask-h"
        onSubmit={(e) => void send(e)}
      >
        <button type="button" className="av-close" aria-label="Yopish" onClick={onClose}>
          <X size={20} />
        </button>
        <h2 id="ask-h">O‘qituvchiga savol</h2>
        {sent ? (
          <div className="ask-sent" role="status">
            <p>
              <b>Savolingiz yuborildi.</b> Holati:{' '}
              <span className="ask-chip is-sent">{ASK_STATUS_LABEL[sent.status]}</span>
            </p>
            <p className="muted">Javob kelganda «Bugun» sahifasida va bildirishnomada ko‘rinadi.</p>
            <div className="ask-actions">
              <Button asChild variant="outline">
                <a href={'#savollar/' + sent.ref}>Savollarim</a>
              </Button>
              <Button type="button" onClick={onClose}>
                Darsni davom ettirish
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="ask-context" data-testid="ask-context">
              <span>Savolga biriktiriladi:</span>
              <b>{courseTitle}</b> · <b>{topic}-mavzu</b> «{lessonTitle}»
              {shownSlide ? (
                <>
                  {' '}
                  · <b>{shownSlide}-slayd</b>
                </>
              ) : null}{' '}
              · {time}
            </p>
            <label>
              Savolingiz
              <textarea
                ref={area}
                className="input"
                rows={5}
                maxLength={2000}
                value={draft.text}
                placeholder="Nimani tushunmadingiz? Masalan: «3-slayddagi bozor hajmini qanday hisoblaymiz?»"
                onChange={(e) => update(e.target.value)}
              />
            </label>
            <p className="muted ask-privacy">
              Savolni faqat siz va kurs o‘qituvchisi (bo‘lmasa platforma xodimlari) ko‘radi.
              Yozganingiz shu qurilmada qoralama bo‘lib turadi.
            </p>
            {note && (
              <p className={'ask-note is-' + note.kind} role="alert">
                {note.text}
              </p>
            )}
            <div className="ask-actions">
              <Button type="button" variant="ghost" onClick={onClose}>
                Keyinroq
              </Button>
              <Button type="submit" disabled={!ready || busy}>
                {busy ? 'Yuborilmoqda…' : 'Yuborish'}
              </Button>
            </div>
          </>
        )}
      </form>
    </div>,
    host,
  );
}
