'use client';
import { useState } from 'react';
import { CircleAlert, MessageSquareWarning, RotateCw } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { tr } from '@/lib/points';

/** 08: dars fayli (taqdimot, PDF, video) ochilmasa — butun sahifa to'xtab qolmaydi: xabar, «Qayta urinish» va
 *  «Muammo haqida xabar berish». Xabar «Adminga xabar» suhbatiga (texnik muammo) boradi: qaysi kurs, mavzu va
 *  slayd, xato matni va aloqa holati bilan. Shaxsiy ma'lumot qo'shilmaydi. */
export function LoadFailure({
  message,
  onRetry,
  context,
}: {
  message: string;
  onRetry: () => void;
  /** qaysi sahifa: kurs, mavzu, slayd */
  context: string;
}) {
  const { lang, request, toast, data } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false);
  const report = async () => {
    if (!data?.user) {
      location.hash = 'login';
      return;
    }
    if (!navigator.onLine) {
      toast(
        L(
          'Internet aloqasi yo‘q. Aloqa tiklangach qayta yuboring.',
          'You are offline. Send again once you are back online.',
          'Нет подключения. Отправьте снова, когда связь восстановится.',
        ),
      );
      return;
    }
    setBusy(true);
    try {
      const text = (
        'Dars ochilmadi: ' +
        context +
        '. Xato: ' +
        (message || 'noma’lum') +
        '. Sahifa: ' +
        location.hash.slice(0, 80)
      ).slice(0, 1400);
      const r = await request('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', input: { text, cat: 'tech' } }),
      });
      const v = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(v.error || 'Xabar yuborilmadi');
      setSent(true);
      toast(
        L(
          'Xabar yuborildi. Javob «Adminga xabar» bo‘limida ko‘rinadi.',
          'Report sent. The answer appears in “Message the admin”.',
          'Сообщение отправлено. Ответ появится в «Написать админу».',
        ),
      );
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div role="alert" className="load-failure" data-testid="load-failure">
      <CircleAlert size={28} aria-hidden="true" />
      <h2>{L('Material ochilmadi', 'The material did not open', 'Материал не открылся')}</h2>
      <p>{message}</p>
      <p className="load-failure-hint">
        {L(
          'Internet aloqasini tekshirib, qayta urinib ko‘ring. Sahifaning boshqa qismlari ishlayveradi.',
          'Check your connection and try again. The rest of the page keeps working.',
          'Проверьте подключение и попробуйте снова. Остальная часть страницы работает.',
        )}
      </p>
      <div className="load-failure-actions">
        <Button onClick={onRetry}>
          <RotateCw size={16} />
          {L('Qayta urinish', 'Try again', 'Повторить')}
        </Button>
        <Button variant="outline" disabled={busy || sent} onClick={() => void report()}>
          <MessageSquareWarning size={16} />
          {sent
            ? L('Xabar yuborildi', 'Report sent', 'Сообщение отправлено')
            : L('Muammo haqida xabar berish', 'Report a problem', 'Сообщить о проблеме')}
        </Button>
      </div>
    </div>
  );
}
