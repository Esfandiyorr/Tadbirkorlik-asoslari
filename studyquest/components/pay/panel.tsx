'use client';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { usePay } from './store';
import { tr } from '@/lib/points';
import { money } from '@/lib/commerce/money';
import type { Vars } from '@/lib/cms/runtime';
import type { ProductKind } from '@/lib/commerce/types';

const PayWindow = dynamic(() => import('./window').then((m) => m.PayWindow), { ssr: false });

/* 💳 15: kurs kartasi va buyurtma ichidagi to'lov qatori: hozirgi holat va bitta asosiy tugma. */
export function PayPanel({
  kind,
  product,
  quiet,
  rest,
  soft,
}: {
  kind: ProductKind;
  product: string;
  /** 📦 16.1: tayyor ish topshirilgan — tugma doim «Qolgan summani to'lash» */
  rest?: boolean;
  /** shu ekranda boshqa asosiy tugma bor */
  soft?: boolean;
  /** hali to'lab bo'lmasa hech narsa ko'rsatilmaydi (sahifaning o'zida boshqa yo'l bor) */
  quiet?: boolean;
}) {
  const { lang, data, refresh } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { status: s, error, load, set } = usePay(kind, product);
  const [open, setOpen] = useState(false);
  // to'lov tasdiqlangan, sahifa esa kursni hali yopiq deb turibdi — holat bir marta yangilanadi
  const behind =
    kind === 'course' && s?.purchase?.state === 'paid' && data?.paid?.[product]?.ok === false;
  useEffect(() => {
    if (behind) void refresh();
  }, [behind, refresh]);
  if (!s)
    return error && !quiet ? (
      <div className="pw-panel">
        <span role="alert">
          {L(
            'To‘lov holati olinmadi.',
            'Could not load the payment status.',
            'Не удалось получить статус оплаты.',
            'pay.could-not-load-payment.text',
          )}
        </span>
        <Button size="sm" variant="outline" onClick={() => void load()}>
          {L('Qayta urinish', 'Try again', 'Повторить', 'pay.try-again.button')}
        </Button>
      </div>
    ) : null;
  const p = s.purchase && s.purchase.state !== 'refunded' ? s.purchase : undefined;
  const c = p?.claim;
  if (quiet && !p && !s.can) return null;
  const word =
    p?.state === 'paid'
      ? L(
          'To‘lov tasdiqlandi',
          'Payment confirmed',
          'Оплата подтверждена',
          'pay.payment-confirmed-2.text',
        )
      : c?.state === 'checking'
        ? L(
            'To‘lov tekshirilmoqda. Qayta pul o‘tkazmang.',
            'Payment is being checked. Do not transfer money again.',
            'Платёж проверяется. Не переводите деньги повторно.',
            'pay.payment-being-checked-do.text',
          )
        : c?.state === 'question'
          ? L(
              'Administrator to‘lov haqida savol berdi.',
              'The administrator asked about your payment.',
              'Администратор задал вопрос об оплате.',
              'pay.administrator-asked-about-payment.text',
            )
          : c?.state === 'rejected' && !s.why
            ? L(
                'To‘lov tasdiqlanmadi. Sababini ko‘ring.',
                'Payment not confirmed. See the reason.',
                'Оплата не подтверждена. Посмотрите причину.',
                'pay.payment-not-confirmed-see.text',
              )
            : p && !s.why && !p.received && p.until <= Date.now()
              ? L(
                  'Narx muddati tugadi. Oching va yangilang.',
                  'The price has expired. Open to refresh it.',
                  'Срок цены истёк. Откройте и обновите.',
                  'pay.price-has-expired-open.text',
                )
              : p && !s.why
                ? p.received > p.returned
                  ? L(
                      'Yana {rest} to‘lash kerak.',
                      '{rest} left to pay.',
                      'Осталось оплатить {rest}.',
                      'pay.left-pay.text',
                      { rest: money(p.rest, lang) },
                    )
                  : L(
                      'To‘lash kerak: {rest}',
                      'To pay: {rest}',
                      'К оплате: {rest}',
                      'pay.pay.text',
                      {
                        rest: money(p.rest, lang),
                      },
                    )
                : s.why === 'agree'
                  ? L(
                      'Narx kelishilib, buyurtma qabul qilingach to‘lash ochiladi. Hozir pul kerak emas.',
                      'Payment opens once the price is agreed and the order is accepted. Nothing to pay now.',
                      'Оплата откроется, когда цена согласована и заказ принят. Сейчас платить не нужно.',
                      'pay.payment-opens-once-price.text',
                    )
                  : s.can && s.price
                    ? L('Narxi: {price}', 'Price: {price}', 'Цена: {price}', 'pay.price.text', {
                        price: money(s.price, lang),
                      })
                    : L(
                        'To‘lov hozircha ochilmagan.',
                        'Payment is not open yet.',
                        'Оплата пока не открыта.',
                        'pay.payment-not-open-yet-2.text',
                      );
  const tone =
    p?.state === 'paid'
      ? ' is-ok'
      : c?.state === 'question' || (c?.state === 'rejected' && !s.why)
        ? ' is-ask'
        : '';
  const main = s.can || (!!p && !s.why && p.state === 'open');
  const label =
    c?.state === 'checking' || p?.state === 'paid'
      ? L('Tafsilot', 'Details', 'Подробнее', 'pay.details.text')
      : c?.state === 'question'
        ? L('Javob berish', 'Answer', 'Ответить', 'pay.answer.text')
        : p?.received || rest
          ? L('Qolgan summani to‘lash', 'Pay the rest', 'Оплатить остаток', 'pay.pay-rest.text')
          : p
            ? L(
                'To‘lovni davom ettirish',
                'Continue payment',
                'Продолжить оплату',
                'pay.continue-payment.text',
              )
            : kind === 'course'
              ? L('Kursni sotib olish', 'Buy the course', 'Купить курс', 'pay.buy-course.text')
              : L('To‘lash', 'Pay', 'Оплатить', 'pay.pay-2.text');
  return (
    <div className={'pw-panel' + tone}>
      <span role="status">
        {word}
        {p && <small>{p.no}</small>}
      </span>
      {(main || p?.state === 'paid' || c?.state === 'checking') && (
        <Button
          variant={main && !soft && c?.state !== 'checking' ? 'default' : 'outline'}
          onClick={() => setOpen(true)}
        >
          {main && c?.state !== 'checking' && <CreditCard size={16} aria-hidden="true" />}
          {label}
        </Button>
      )}
      {open && <PayWindow status={s} set={set} load={load} onClose={() => setOpen(false)} />}
    </div>
  );
}
