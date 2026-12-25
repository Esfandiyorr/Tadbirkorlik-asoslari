'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useL } from '../courses/parts';
import { useTopics } from './help';
import { money } from '@/lib/commerce/money';
import { stamp } from '@/lib/commerce/time';
import { responseError } from '@/lib/outcome';
import type { PartyCase } from '@/lib/commerce/types';

/* 🛟 16.1-2: ijrochi yoki o'qituvchi tomoni — administrator savoli, qaror va keyingi qadam. Xaridorning matni va
   dalillari bu yerga kelmaydi. */
export function usePartyCases() {
  const { request } = useApp();
  const [cases, setCases] = useState<PartyCase[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const r = await request('/api/order-care?view=mine');
      if (!r.ok) throw await responseError(r);
      setCases((await r.json()).cases);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [request]);
  useEffect(() => void load(), [load]);
  return { cases, setCases, error, load };
}
export function PartyCases({
  cases,
  onCases,
  link,
}: {
  cases: PartyCase[];
  onCases: (c: PartyCase[]) => void;
  /** buyurtma sahifasiga havola ko'rsatilsinmi */
  link?: boolean;
}) {
  const { lang, request, toast } = useApp();
  const L = useL();
  const topics = useTopics();
  const [text, setText] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  async function reply(c: PartyCase) {
    setBusy(c.id);
    try {
      const r = await request('/api/order-care', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'reply', id: c.id, text: (text[c.id] || '').trim() }),
      });
      if (!r.ok) throw await responseError(r);
      onCases((await r.json()).cases);
      setText((t) => ({ ...t, [c.id]: '' }));
      toast(
        L(
          'Javob yuborildi.',
          'Your answer was sent.',
          'Ответ отправлен.',
          'income.answer-was-sent.message',
        ),
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  const next = (c: PartyCase) =>
    c.waits === 'exec'
      ? L(
          'Administrator sizdan izoh so‘radi. Javob yozing.',
          'The administrator asked you to explain. Please answer.',
          'Администратор просит вашего пояснения. Напишите ответ.',
          'income.administrator-asked-explain-please.text',
        )
      : c.state !== 'closed'
        ? L(
            'Administrator ko‘rib chiqyapti. Bahsli summa qarorgacha ushlab turiladi.',
            'The administrator is reviewing it. The disputed amount is held until a decision.',
            'Администратор рассматривает. Спорная сумма удерживается до решения.',
            'income.administrator-reviewing-it.text',
          )
        : c.outcome === 'refund'
          ? L(
              'Qaytarish tasdiqlandi: ulushingiz shu summaga mos kamayadi.',
              'A refund was approved: your share is reduced accordingly.',
              'Возврат одобрен: ваша доля уменьшится соответственно.',
              'income.refund-was-approved-share.text',
            )
          : c.outcome === 'revise'
            ? L(
                'Ish tuzatishga qaytdi. Yangi versiyani yuboring.',
                'The work came back for changes. Send a new version.',
                'Работа вернулась на доработку. Отправьте новую версию.',
                'income.work-came-back-for.text',
              )
            : L(
                'Murojaat yopildi. Ushlab turilgan summa bo‘shatildi.',
                'The request is closed. The held amount was released.',
                'Обращение закрыто. Удержанная сумма освобождена.',
                'income.request-closed-held-amount.text',
              );
  return (
    <ul className="cr-party">
      {cases.map((c) => (
        <li key={c.id} className={c.waits === 'exec' ? 'is-ask' : ''}>
          <header>
            <b>
              {c.type === 'refund'
                ? L(
                    'Pul qaytarish so‘rovi',
                    'Refund request',
                    'Запрос на возврат',
                    'income.refund-request.text',
                  )
                : L('Murojaat', 'Request', 'Обращение', 'income.request.text')}{' '}
              · {topics[c.topic]}
            </b>
            <small>
              {c.title} · {stamp(c.at)}
              {c.amount > 0 && ' · ' + money(c.amount, lang)}
            </small>
          </header>
          <p role="status">{next(c)}</p>
          {(!!c.thread.length || !!c.answer) && (
            <ul className="pw-thread">
              {c.thread.map((m, i) => (
                <li key={i} className={m.by === 'admin' ? 'is-admin' : ''}>
                  <small>
                    {m.by === 'admin'
                      ? L(
                          'Administrator',
                          'Administrator',
                          'Администратор',
                          'income.administrator.text',
                        )
                      : L('Siz', 'You', 'Вы', 'income.you.text')}{' '}
                    · {stamp(m.at)}
                  </small>
                  {m.text}
                </li>
              ))}
              {c.answer && (
                <li className="is-admin">
                  <small>
                    {L(
                      'Administrator qarori',
                      'Administrator’s decision',
                      'Решение администратора',
                      'income.administrators-decision.text',
                    )}
                    {c.decidedAt ? ' · ' + stamp(c.decidedAt) : ''}
                  </small>
                  {c.answer}
                </li>
              )}
            </ul>
          )}
          {c.waits === 'exec' && (
            <form
              className="fn-form"
              onSubmit={(e) => {
                e.preventDefault();
                void reply(c);
              }}
            >
              <label className="ad-field">
                {L('Izohingiz', 'Your explanation', 'Ваше пояснение', 'income.explanation.label')}
                <textarea
                  className="input"
                  rows={3}
                  maxLength={1000}
                  value={text[c.id] || ''}
                  onChange={(e) => setText({ ...text, [c.id]: e.target.value })}
                />
              </label>
              <div className="ad-actions">
                <Button type="submit" disabled={!!busy || (text[c.id] || '').trim().length < 3}>
                  {L(
                    'Javobni yuborish',
                    'Send the answer',
                    'Отправить ответ',
                    'income.send-answer.button',
                  )}
                </Button>
              </div>
            </form>
          )}
          {link && c.kind === 'service' && c.waits !== 'exec' && (
            <a className="sm-link" href={'#ishlar/buyurtma/' + c.product}>
              {L('Buyurtmani ochish', 'Open the order', 'Открыть заказ', 'income.open-order.label')}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}
