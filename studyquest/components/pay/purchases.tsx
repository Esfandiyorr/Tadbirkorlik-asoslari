'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudOff, ReceiptText, RotateCcw } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { BackToCabinet } from '../cabinet-back';
import { HelpButton } from '../care/help';
import { PayPanel } from './panel';
import { tr } from '@/lib/points';
import { money } from '@/lib/commerce/money';
import { stamp } from '@/lib/commerce/time';
import { responseError } from '@/lib/outcome';
import type { Vars } from '@/lib/cms/runtime';
import type { PurchaseView } from '@/lib/commerce/types';

/* 🧾 15: «Xaridlarim» — #xaridlar, bitta xarid: #xaridlar/<id> (bildirishnomadagi havola shu yerga olib keladi). */
export function PurchasesPage({ focus = '' }: { focus?: string }) {
  const { lang, request, data } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [list, setList] = useState<PurchaseView[] | null>(null);
  const [error, setError] = useState('');
  const at = useRef<HTMLLIElement>(null);
  const care = !!data?.enabledModules?.includes('order-care');
  const load = useCallback(async () => {
    try {
      const r = await request('/api/pay?my=1');
      if (!r.ok) throw await responseError(r);
      setList((await r.json()).purchases);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [request]);
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (list && focus) at.current?.scrollIntoView({ block: 'center' });
  }, [list, focus]);
  const stateText = (p: PurchaseView) =>
    p.state === 'paid'
      ? L('To‘langan', 'Paid', 'Оплачено', 'pay.paid.text')
      : p.state === 'refunded'
        ? L('Pul qaytarilgan', 'Refunded', 'Деньги возвращены', 'pay.refunded.text')
        : p.claim?.state === 'checking'
          ? L('Tekshirilmoqda', 'Being checked', 'Проверяется', 'pay.being-checked.text')
          : p.claim?.state === 'question'
            ? L(
                'Savolga javob kerak',
                'Needs your answer',
                'Нужен ваш ответ',
                'pay.needs-answer.text',
              )
            : p.claim?.state === 'rejected'
              ? L('Tasdiqlanmadi', 'Not confirmed', 'Не подтверждено', 'pay.not-confirmed.text')
              : L(
                  'To‘lov kutilmoqda',
                  'Awaiting payment',
                  'Ожидает оплаты',
                  'pay.awaiting-payment.text',
                );
  return (
    <div className="px">
      {data?.cabinet && <BackToCabinet />}
      <h1>{L('Xaridlarim', 'My purchases', 'Мои покупки', 'pay.my-purchases.title')}</h1>
      {error && !list && (
        <div className="ad-fail" role="alert">
          <CloudOff size={20} aria-hidden="true" />
          <span>
            <b>
              {L(
                'Ma’lumot olinmadi',
                'Could not load',
                'Не удалось загрузить',
                'pay.could-not-load.text',
              )}
            </b>
            <small>{error}</small>
          </span>
          <Button size="sm" variant="outline" onClick={() => void load()}>
            <RotateCcw size={15} aria-hidden="true" />
            {L('Qayta urinish', 'Try again', 'Повторить', 'pay.try-again-2.button')}
          </Button>
        </div>
      )}
      {!list && !error && (
        <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'pay.loading.text')}</p>
      )}
      {list && !list.length && (
        <section className="panel px-empty">
          <ReceiptText size={30} aria-hidden="true" />
          <p>
            {L(
              'Hali xarid yo‘q. Pullik kurs yoki xizmat sotib olsangiz, shu yerda ko‘rinadi.',
              'No purchases yet. Paid courses and services you buy will appear here.',
              'Покупок пока нет. Платные курсы и услуги появятся здесь после покупки.',
              'pay.no-purchases-yet-paid.empty',
            )}
          </p>
          <Button asChild variant="outline">
            <a href="#courses">
              {L('Kurslarni ko‘rish', 'See courses', 'Посмотреть курсы', 'pay.see-courses.label')}
            </a>
          </Button>
        </section>
      )}
      {!!list?.length && (
        <ul className="px-list">
          {list.map((p) => (
            <li
              key={p.id}
              ref={p.id === focus ? at : undefined}
              className={'panel px-item is-' + p.state + (p.id === focus ? ' is-focus' : '')}
            >
              <header>
                <span>
                  <small>
                    {p.kind === 'course'
                      ? L('Kurs', 'Course', 'Курс', 'pay.course.text')
                      : L('Xizmat', 'Service', 'Услуга', 'pay.service.text')}{' '}
                    · {p.no} · {stamp(p.at)}
                  </small>
                  <b>{p.title}</b>
                </span>
                <em
                  className={
                    'px-badge is-' + (p.state === 'open' ? p.claim?.state || 'open' : p.state)
                  }
                >
                  {stateText(p)}
                </em>
              </header>
              <dl className="pw-facts">
                <div>
                  <dt>{L('Narxi', 'Price', 'Цена', 'pay.price.label')}</dt>
                  <dd>
                    {p.discount > 0 && <s>{money(p.list, lang)}</s>} {money(p.amount, lang)}
                  </dd>
                </div>
                {p.received > 0 && (
                  <div>
                    <dt>
                      {L(
                        'Tasdiqlangan to‘lov',
                        'Confirmed payment',
                        'Подтверждённая оплата',
                        'pay.confirmed-payment.label',
                      )}
                    </dt>
                    <dd>{money(p.received, lang)}</dd>
                  </div>
                )}
                {p.disc && (
                  <div>
                    <dt>{L('Chegirma', 'Discount', 'Скидка', 'pay.discount.label')}</dt>
                    <dd>
                      {p.disc.label} (−{money(p.discount, lang)})
                    </dd>
                  </div>
                )}
                {p.refunds
                  .filter((r) => r.state !== 'cancelled')
                  .map((r, i) => (
                    <div key={i}>
                      <dt>
                        {r.state === 'done'
                          ? L(
                              'Pul qaytarildi',
                              'Money returned',
                              'Деньги возвращены',
                              'pay.money-returned.label',
                            )
                          : L(
                              'Qaytarish tasdiqlandi, pul hali yo‘lda',
                              'Refund approved, money on its way',
                              'Возврат одобрен, деньги ещё в пути',
                              'pay.refund-approved-money-on.label',
                            )}
                      </dt>
                      <dd>
                        {money(r.amount, lang)} · {stamp(r.at)}
                      </dd>
                    </div>
                  ))}
              </dl>
              {p.state === 'open' && <PayPanel kind={p.kind} product={p.product} />}
              {p.state !== 'open' && p.access && (
                <Button asChild variant="outline" size="sm">
                  <a
                    href={
                      p.kind === 'course'
                        ? '#course/' + p.product
                        : '#services/mine/' + (p.product.split('/')[1] || '')
                    }
                  >
                    {p.kind === 'course'
                      ? L(
                          'Kursni ochish',
                          'Open the course',
                          'Открыть курс',
                          'pay.open-course.label',
                        )
                      : L(
                          'Buyurtmani ko‘rish',
                          'View the order',
                          'Посмотреть заказ',
                          'pay.view-order.label',
                        )}
                  </a>
                </Button>
              )}
              {care && p.received > 0 && (
                <HelpButton kind={p.kind} product={p.product} onChanged={() => void load()} />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
