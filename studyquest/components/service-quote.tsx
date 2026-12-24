'use client';
import { useEffect, useMemo, useRef } from 'react';
import { Minus, Plus, Zap } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { dayText, tr } from '@/lib/points';
import { UNITS, quoteOf, readyDay, type Pick, type Quote, type Tariff } from '@/lib/service-tariff';
import { formatSum, type Tri } from '@/lib/services';
import type { Vars } from '@/lib/cms/runtime';

/* 🧮 14: narx hisoblagichi va tasdiq oynasi. Bu yerdagi raqam — taxminiy: yakuniy jami va kunni server hisoblaydi,
   buyurtmachi tasdiqlashdan oldin aynan serverdan kelganini ko'radi (components/services.tsx → op 'quote'). */
const plusSum = (sum: number) => '+' + formatSum(sum);

export function QuotePick({
  tariff: t,
  pick,
  workdays,
  onPick,
  disabled,
}: {
  tariff: Tariff;
  pick: Pick;
  workdays: number[];
  onPick: (p: Pick) => void;
  disabled?: boolean;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const q = useMemo(() => quoteOf(t, pick), [t, pick]);
  const ready = readyDay(Date.now(), q.days, workdays);
  const unit = tr(lang, ...UNITS[t.unit]);
  const set = (n: number) =>
    onPick({ ...pick, qty: Math.min(t.max, Math.max(t.min, Math.round(n) || t.min)) });
  return (
    <fieldset className="sq-calc" disabled={disabled}>
      <legend>
        {L('Hajm va narx', 'Volume and price', 'Объём и цена', 'services.volume-price.label')}
      </legend>
      {t.max > t.min && (
        <div className="sq-qty">
          <label htmlFor="sq-qty">
            {L('Hajm', 'Volume', 'Объём', 'services.volume.label')} <small>({unit})</small>
          </label>
          <div>
            <button
              type="button"
              aria-label={L('Kamaytirish', 'Less', 'Меньше', 'services.less.aria')}
              disabled={pick.qty <= t.min}
              onClick={() => set(pick.qty - 1)}
            >
              <Minus size={16} aria-hidden="true" />
            </button>
            <input
              id="sq-qty"
              className="input"
              type="number"
              inputMode="numeric"
              min={t.min}
              max={t.max}
              value={pick.qty}
              onChange={(e) =>
                onPick({ ...pick, qty: Math.max(0, Math.floor(Number(e.target.value))) })
              }
              onBlur={() => set(pick.qty)}
              aria-describedby="sq-qty-note"
            />
            <button
              type="button"
              aria-label={L('Ko‘paytirish', 'More', 'Больше', 'services.more.aria')}
              disabled={pick.qty >= t.max}
              onClick={() => set(pick.qty + 1)}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          <small id="sq-qty-note" className="muted">
            {L(
              '{min} dan {max} gacha · bittasi {sum}',
              '{min} to {max} · {sum} each',
              'от {min} до {max} · {sum} за единицу',
              'services.volume-range.text',
              { min: t.min, max: t.max, sum: formatSum(t.base) },
            )}
          </small>
        </div>
      )}
      {!!t.extras?.length && (
        <div className="sq-extras">
          <b>{L('Qo‘shimchalar', 'Extras', 'Дополнительно', 'services.extras.label')}</b>
          {t.extras.map((x) => (
            <label key={x.id}>
              <input
                type="checkbox"
                checked={pick.extras.includes(x.id)}
                onChange={(e) =>
                  onPick({
                    ...pick,
                    extras: e.target.checked
                      ? [...pick.extras, x.id]
                      : pick.extras.filter((i) => i !== x.id),
                  })
                }
              />
              <span>{tr(lang, ...x.name)}</span>
              <em>
                {x.price
                  ? plusSum(x.price) +
                    (x.unit
                      ? L(' / har biri', ' / each', ' / за ед.', 'services.extra-each.text')
                      : '')
                  : L(
                      'narx kelishiladi',
                      'price by agreement',
                      'цена договорная',
                      'services.extra-by-agreement.text',
                    )}
              </em>
            </label>
          ))}
        </div>
      )}
      {t.rush && (
        <label className="sq-rush">
          <input
            type="checkbox"
            checked={pick.rush}
            onChange={(e) => onPick({ ...pick, rush: e.target.checked })}
          />
          <Zap size={16} aria-hidden="true" />
          <span>
            {L(
              'Shoshilinch: {days} kun oldin',
              'Urgent: {days} days sooner',
              'Срочно: на {days} дн. раньше',
              'services.urgent.label',
              { days: t.rush.cut },
            )}
          </span>
          <em>+{t.rush.pct}%</em>
        </label>
      )}
      <p className="sq-sum" role="status">
        <span>
          {L('Taxminiy narx', 'Estimated price', 'Ориентировочно', 'services.estimated-price.text')}
          <b>
            {q.total === null
              ? L(
                  'Narx kelishiladi',
                  'Price by agreement',
                  'Цена договорная',
                  'services.price-by-agreement.text',
                )
              : formatSum(q.total)}
          </b>
        </span>
        <span>
          {L('Taxminan tayyor', 'Ready around', 'Будет готово', 'services.ready-around.text')}
          <b>{dayText(ready, lang)}</b>
        </span>
      </p>
    </fieldset>
  );
}

/** Tasdiqdan oldingi bitta oyna: nima olaman, qachon tayyor, jami. Raqamlar serverdan kelgan. */
export function QuoteConfirm({
  name,
  result,
  quote: q,
  ready,
  busy,
  error,
  onYes,
  onBack,
}: {
  name: string;
  result?: Tri;
  quote: Quote;
  ready: string;
  busy: string;
  error: string;
  onYes: () => void;
  onBack: () => void;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);
  const line = (l: Quote['lines'][number]) =>
    l.k === 'base'
      ? `${name} · ${q.qty} ${tr(lang, ...UNITS[q.unit])}`
      : l.k === 'rush'
        ? L('Shoshilinch', 'Urgent', 'Срочно', 'services.urgent-line.text')
        : tr(lang, ...l.name!);
  return (
    <section className="sq-confirm" aria-labelledby="sq-confirm-h">
      <h2 id="sq-confirm-h" ref={head} tabIndex={-1}>
        {L(
          'Buyurtmani tekshiring',
          'Check your order',
          'Проверьте заказ',
          'services.check-order.title',
        )}
      </h2>
      <dl>
        <div>
          <dt>
            {L('Nima olaman?', 'What do I get?', 'Что я получу?', 'services.what-do-get.label')}
          </dt>
          <dd>
            {result ? tr(lang, ...result) : name}
            <ul>
              {q.lines.map((l, i) => (
                <li key={i}>
                  <span>{line(l)}</span>
                  <b>{l.sum === null ? '—' : formatSum(l.sum)}</b>
                </li>
              ))}
            </ul>
            <small>
              {q.fixes
                ? L(
                    'Bepul tuzatish: {n} marta',
                    'Free revisions: {n}',
                    'Бесплатных правок: {n}',
                    'services.free-revisions.text',
                    { n: q.fixes },
                  )
                : L(
                    'Tuzatish alohida kelishiladi',
                    'Revisions are agreed separately',
                    'Правки оговариваются отдельно',
                    'services.revisions-separately.text',
                  )}
            </small>
          </dd>
        </div>
        <div>
          <dt>
            {L(
              'Qachon tayyor?',
              'When is it ready?',
              'Когда будет готово?',
              'services.when-ready.label',
            )}
          </dt>
          <dd>
            <b>{dayText(ready, lang)}</b>
            <small>
              {L('{n} ish kuni', '{n} working days', '{n} раб. дн.', 'services.working-days.text', {
                n: q.days,
              })}
            </small>
          </dd>
        </div>
        <div className="is-total">
          <dt>{L('Jami', 'Total', 'Итого', 'services.total.label')}</dt>
          <dd>
            <b>{formatSum(q.total || 0)}</b>
          </dd>
        </div>
      </dl>
      <p className="muted">
        {L(
          'Shu narx, muddat va shartlar buyurtmangizga yozib qo‘yiladi. Qo‘shimcha xarajat faqat roziligingiz bilan qo‘shiladi.',
          'This price, date and terms are saved in your order. Extra costs are added only with your consent.',
          'Цена, срок и условия сохранятся в заказе. Доплаты — только с вашего согласия.',
          'services.price-date-terms-saved.text',
        )}
      </p>
      {error && (
        <p className="error-state" role="alert">
          {error}
        </p>
      )}
      <div className="svc-form-actions">
        <Button type="button" disabled={!!busy} onClick={onYes}>
          {busy ||
            L(
              'Tasdiqlab buyurtma berish',
              'Confirm and order',
              'Подтвердить и заказать',
              'services.confirm-order.button',
            )}
        </Button>
        <Button type="button" variant="outline" disabled={!!busy} onClick={onBack}>
          {L('O‘zgartirish', 'Change', 'Изменить', 'services.change-order.button')}
        </Button>
      </div>
    </section>
  );
}
