'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Flag, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { useLearnFeed } from './learn-feed';
import { tr } from '@/lib/points';
import { outage, responseError } from '@/lib/outcome';
import { askKey, type AskThread, type ReportKind } from '@/lib/lesson-questions';
import type { Vars } from '@/lib/cms/runtime';

/* 🐞 10: «Muammo haqida xabar» — Arena xonasi yoki kutubxona materiali haqida. Xabar xodimlarning murojaatlar
   bo'limiga tushadi, javob «Savollarim»da ko'rinadi. Internet uzilsa matn oynada qoladi; qayta yuborilganda o'sha
   kalit ishlatiladi — ikkinchi murojaat ochilmaydi. Xizmat serverda o'chirilgan bo'lsa tugma ko'rinmaydi. */
export function ReportProblem({
  kind,
  about,
  subject,
  children,
}: {
  kind: ReportKind;
  about?: string;
  /** nima haqida — oynada ko'rsatiladi */
  subject: string;
  children?: ReactNode;
}) {
  const { data, lang } = useApp();
  const { feed } = useLearnFeed();
  const [open, setOpen] = useState(false);
  if (!data?.user || !feed?.reports) return null;
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="report-button"
        onClick={() => setOpen(true)}
      >
        <Flag size={15} aria-hidden="true" />{' '}
        {children ||
          tr(
            lang,
            'Muammo haqida xabar',
            'Report a problem',
            'Сообщить о проблеме',
            'help.report-problem.button',
          )}
      </Button>
      {open && (
        <ReportDialog kind={kind} about={about} subject={subject} onClose={() => setOpen(false)} />
      )}
    </>
  );
}

function ReportDialog({
  kind,
  about,
  subject,
  onClose,
}: {
  kind: ReportKind;
  about?: string;
  subject: string;
  onClose: () => void;
}) {
  const { request, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [text, setText] = useState('');
  const [rid] = useState(askKey);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState<AskThread | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    area.current?.focus();
    // material oynasi ustida ochiladi: Esc faqat shu oynani yopadi
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, [onClose]);
  async function send(e: FormEvent) {
    e.preventDefault();
    if (text.trim().length < 3 || busy) return;
    setBusy(true);
    setErr('');
    try {
      const r = await request('/api/lesson-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          op: 'report',
          kind,
          text: text.trim(),
          rid,
          ...(about ? { about } : {}),
        }),
      });
      if (!r.ok) throw await responseError(r, 'Xabar yuborilmadi');
      setSent(((await r.json()) as { item: AskThread }).item);
    } catch (x) {
      setErr(
        outage(x)
          ? L(
              'Internet yoki server javob bermadi. Matn saqlanib turibdi — yana «Yuborish»ni bosing.',
              'No connection. Your text is kept — press “Send” again.',
              'Нет связи. Текст сохранён — нажмите «Отправить» ещё раз.',
              'help.no-connection-text-kept.text',
            )
          : (x as Error).message,
      );
    } finally {
      setBusy(false);
    }
  }
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        className="panel ask-form"
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-h"
        onSubmit={(e) => void send(e)}
      >
        <button
          type="button"
          className="av-close"
          aria-label={L('Yopish', 'Close', 'Закрыть', 'help.close.aria')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <h2 id="report-h">
          {L(
            'Muammo haqida xabar',
            'Report a problem',
            'Сообщить о проблеме',
            'help.report-problem.title',
          )}
        </h2>
        {sent ? (
          <div className="ask-sent" role="status">
            <p>
              <b>
                {L(
                  'Xabaringiz yuborildi.',
                  'Your report was sent.',
                  'Сообщение отправлено.',
                  'help.report-was-sent.text',
                )}
              </b>
            </p>
            <p className="muted">
              {L(
                'Javob kelganda «Bugun» sahifasida ko‘rinadi.',
                'The reply will appear on your “Today” page.',
                'Ответ появится на странице «Сегодня».',
                'help.reply-will-appear-on.text',
              )}
            </p>
            <div className="ask-actions">
              <Button asChild variant="outline">
                <a href={'#savollar/' + sent.ref}>
                  {L('Xabarni ko‘rish', 'View report', 'Открыть', 'help.view-report.label')}
                </a>
              </Button>
              <Button type="button" onClick={onClose}>
                {L('Yopish', 'Close', 'Закрыть', 'help.close.button')}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <p className="ask-context">
              <b>{subject}</b>
            </p>
            <label>
              {L(
                'Nima ishlamadi?',
                'What went wrong?',
                'Что не работает?',
                'help.what-went-wrong.label',
              )}
              <textarea
                ref={area}
                className="input"
                rows={4}
                maxLength={2000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            {err && (
              <p className="ask-note is-error" role="alert">
                {err}
              </p>
            )}
            <div className="ask-actions">
              <Button type="button" variant="ghost" onClick={onClose}>
                {L('Bekor qilish', 'Cancel', 'Отмена', 'help.cancel.button')}
              </Button>
              <Button type="submit" disabled={busy || text.trim().length < 3}>
                {busy
                  ? L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'help.sending-2.button')
                  : L('Yuborish', 'Send', 'Отправить', 'help.send-2.button')}
              </Button>
            </div>
          </>
        )}
      </form>
    </div>,
    document.body,
  );
}
