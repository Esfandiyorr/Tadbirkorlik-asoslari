'use client';
import { useCallback, useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { ReceiptPick } from './receipt';
import { tr } from '@/lib/points';
import { unknownOutcome } from '@/lib/outcome';
import { UnknownPayment } from './save-status';
import { BUDGET_MAX, PAY_MIN } from '@/lib/services';
import { PLANS, type MyClaim, type PlanId } from '@/lib/premium-plans';
import type { PremiumInfo, PremiumState } from '@/lib/library';
import type { Vars } from '@/lib/cms/runtime';

export const PREMIUM_CHANGED = 'sq-premium-changed';
type View = {
  state: PremiumState;
  info: PremiumInfo;
  now: number;
  claim?: MyClaim;
  blocked?: true;
};
const toBase64 = (b: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('Rasmni o‘qib bo‘lmadi.'));
    r.readAsDataURL(b);
  });

export function PremiumSubscribe({ onDone }: { onDone?: () => void }) {
  const { lang, request, toast, refresh } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [view, setView] = useState<View | null>(null);
  const [step, setStep] = useState<'pay' | 'confirm'>('pay');
  const [plan, setPlan] = useState<PlanId>('oy');
  const [amount, setAmount] = useState('');
  const [receipt, setReceipt] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  // 🌩 javob kelmadi — to'lov yuborilgan bo'lishi mumkin: holat tekshirilmaguncha qayta yuborilmaydi
  const [unknown, setUnknown] = useState(false);
  const [copied, setCopied] = useState(false);
  const load = useCallback(async () => {
    try {
      const r = await request('/api/premium');
      if (r.ok) setView(await r.json());
    } catch {}
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);
  if (!view) return <div className="skeleton ps-skeleton" />;
  const date = (t: number) =>
    new Intl.DateTimeFormat('ru-RU', {
      timeZone: 'Asia/Tashkent',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(t);

  if (view.blocked)
    return (
      <p className="ps-note is-bad" role="status">
        ⛔{' '}
        {L(
          'Obunangizni administrator yopgan: to‘lovingiz topilmagan. Savol bo‘lsa, «Adminga xabar» orqali yozing.',
          'The administrator closed your Premium: the payment was not found. Write via “Message the admin” if you have questions.',
          'Администратор закрыл подписку: оплата не найдена. Вопросы — через «Написать админу».',
          'premium.administrator-closed-premium.text',
        )}
      </p>
    );
  if (view.claim?.status === 'new')
    return (
      <div className="ps-done" role="status">
        <b>
          {L(
            'To‘lov tekshiruvda',
            'Payment under review',
            'Оплата на проверке',
            'premium.payment-under-review.text',
          )}
        </b>
        <small>
          {L(
            'Administrator tasdiqlagach, obuna faollashadi yoki uzayadi.',
            'Your subscription will start or extend once the administrator confirms payment.',
            'Подписка начнётся или продлится после подтверждения оплаты администратором.',
            'premium.subscription-will-start-extend.text',
          )}
        </small>
        {view.state.active && (
          <small>
            {L(
              'Amaldagi obuna',
              'Current subscription',
              'Текущая подписка',
              'premium.current-subscription.text',
            )}{' '}
            — {date(view.state.until)}
            {L(' gacha', '', '', 'premium.gacha.text')}
          </small>
        )}
      </div>
    );

  const info = view.info;
  const sum = Number(amount.replace(/\D/g, '')) || 0;
  // avval chek, keyin so'rov: chek yuklanmaguncha yuborib bo'lmaydi
  const ready = !!receipt && sum >= PAY_MIN && sum <= BUDGET_MAX;

  async function send() {
    if (unknown) return;
    setBusy(true);
    setErr('');
    try {
      const body: Record<string, unknown> = { op: 'subscribe', plan, amount: sum };
      if (receipt) body.receipt = await toBase64(receipt);
      const r = await request('/api/premium', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const v = await r.json().catch(() => ({}));
      if (!r.ok)
        throw Object.assign(new Error(v.error || 'Xatolik'), { status: r.status, code: v.code });
      setView(v);
      setStep('pay');
      setReceipt(null);
      window.dispatchEvent(new Event(PREMIUM_CHANGED));
      void refresh();
      toast(
        '💎 ' +
          L(
            'To‘lov tekshiruvga yuborildi.',
            'Payment submitted for review.',
            'Оплата отправлена на проверку.',
            'premium.payment-submitted-for-review.message',
          ),
      );
      onDone?.();
    } catch (e) {
      if (unknownOutcome(e)) setUnknown(true);
      else setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="ps">
      {view.claim?.status === 'removed' && (
        <p className="ps-note is-bad" role="status">
          {L(
            'Oxirgi to‘lov tasdiqlanmadi.',
            'Your last payment was declined.',
            'Последняя оплата не подтверждена.',
            'premium.last-payment-was-declined.text',
          )}
        </p>
      )}
      {view.state.active && (
        <p className="ps-note" role="status">
          ✅{' '}
          {L('Obunangiz ochiq', 'Premium is on', 'Подписка открыта', 'premium.premium-on-2.text')} —{' '}
          {date(view.state.until)}
          {L(
            ' gacha. Uzaytirsangiz, muddat ustiga qo‘shiladi.',
            '. Extending adds to it.',
            '. Продление прибавляется.',
            'premium.extending-adds-it.text',
          )}
        </p>
      )}
      {step === 'pay' ? (
        <>
          <div
            className="ps-plans"
            role="radiogroup"
            aria-label={L(
              'Obuna muddati',
              'Subscription period',
              'Срок подписки',
              'premium.subscription-period.aria',
            )}
          >
            {PLANS.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={plan === p.id}
                className={'ps-plan' + (plan === p.id ? ' is-on' : '')}
                onClick={() => setPlan(p.id)}
              >
                {tr(lang, p.name[0], p.name[1], p.name[2])}
              </button>
            ))}
          </div>
          <p className="ps-lead">
            {L(
              'Narx ixtiyoriy: istalgan summani to‘lang.',
              'No fixed price: pay any amount you like.',
              'Цена не фиксирована: оплатите любую сумму.',
              'premium.no-fixed-price-pay.text',
            )}
          </p>
          <div className="ps-card">
            <small>
              💳{' '}
              {L(
                'Shu kartaga to‘lang',
                'Pay to this card',
                'Оплатите на карту',
                'premium.pay-this-card.text',
              )}
            </small>
            {info.card ? (
              <>
                <div className="ps-card-no">
                  <b>{info.card}</b>
                  <button
                    type="button"
                    className="ps-copy"
                    onClick={() =>
                      void navigator.clipboard
                        ?.writeText(info.card.replace(/\s/g, ''))
                        .then(() => {
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        })
                        .catch(() => {})
                    }
                    aria-label={L(
                      'Karta raqamini nusxalash',
                      'Copy the card number',
                      'Скопировать номер',
                      'premium.copy-card-number.aria',
                    )}
                  >
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </button>
                </div>
                {info.holder && <span className="ps-holder">{info.holder}</span>}
              </>
            ) : (
              <p className="ps-how">
                {info.how ||
                  L(
                    'Karta raqamini bilish uchun «Adminga xabar» orqali yozing.',
                    'Write via “Message the admin” to get the card number.',
                    'Узнайте номер карты через «Написать админу».',
                    'premium.write-via-message-admin.text',
                  )}
              </p>
            )}
            {info.card && info.how && <p className="ps-how">{info.how}</p>}
          </div>
          <Button
            className="ps-main"
            onClick={() => {
              setStep('confirm');
              setErr('');
            }}
          >
            ✅ {L('To‘lov qildim', 'I have paid', 'Я оплатил', 'premium.i-have-paid.button')}
          </Button>
        </>
      ) : (
        <>
          <p className="ps-chosen">
            💎 {L('Obuna', 'Premium', 'Подписка', 'premium.premium-2.text')}:{' '}
            <b>{tr(lang, ...PLANS.find((p) => p.id === plan)!.name)}</b>
          </p>
          <h4 className="ps-step">
            <span>1</span>{' '}
            {L(
              'To‘lov chekini yuklang',
              'Upload the payment receipt',
              'Загрузите чек об оплате',
              'premium.upload-payment-receipt.title',
            )}
          </h4>
          <ReceiptPick big value={receipt} onChange={setReceipt} />
          <h4 className="ps-step">
            <span>2</span>{' '}
            {L('Summani yozing', 'Enter the amount', 'Укажите сумму', 'premium.enter-amount.title')}
          </h4>
          <label className="ps-field">
            <span>
              💳{' '}
              {L(
                'Qancha to‘ladingiz? (so‘m)',
                'How much did you pay? (so‘m)',
                'Сколько вы оплатили? (сум)',
                'premium.how-much-did-pay.label',
              )}
            </span>
            <input
              className="input"
              inputMode="numeric"
              value={amount}
              placeholder="10 000"
              onChange={(e) =>
                setAmount(
                  e.target.value
                    .replace(/\D/g, '')
                    .replace(/^0+/, '')
                    .slice(0, 9)
                    .replace(/\B(?=(\d{3})+(?!\d))/g, ' '),
                )
              }
            />
          </label>
          {!receipt && (
            <p className="ps-note is-info">
              {L(
                'Avval chekni yuklang — shundan keyin so‘rov yuborish tugmasi yonadi.',
                'Upload the receipt first — then the request button turns on.',
                'Сначала загрузите чек — затем кнопка отправки станет активной.',
                'premium.upload-receipt-first-then.text',
              )}
            </p>
          )}
          {err && (
            <p className="ps-note is-bad" role="alert">
              {err}
            </p>
          )}
          {unknown && (
            <UnknownPayment
              lang={lang}
              busy={busy}
              onCheck={async () => {
                setBusy(true);
                await load();
                setBusy(false);
                setUnknown(false);
                void refresh();
              }}
            />
          )}
          <div className="ps-actions">
            <Button variant="outline" disabled={busy} onClick={() => setStep('pay')}>
              {L('Orqaga', 'Back', 'Назад', 'premium.back.button')}
            </Button>
            <Button
              className="ps-main"
              disabled={busy || !ready || unknown}
              onClick={() => void send()}
            >
              📤{' '}
              {busy
                ? L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'premium.sending.button')
                : L(
                    'So‘rov yuborish',
                    'Send the request',
                    'Отправить запрос',
                    'premium.send-request.button',
                  )}
            </Button>
          </div>
          <small className="muted">
            {L(
              'Administrator to‘lovni tasdiqlagach, obuna faollashadi yoki uzayadi.',
              'Premium starts or extends after the administrator confirms payment.',
              'Подписка начнётся или продлится после подтверждения оплаты администратором.',
              'premium.premium-starts-extends-after.text',
            )}
          </small>
        </>
      )}
    </div>
  );
}
