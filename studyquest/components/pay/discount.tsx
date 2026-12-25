'use client';
import { useState } from 'react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useL } from '../courses/parts';
import { money, percentOff } from '@/lib/commerce/money';
import { stamp } from '@/lib/commerce/time';
import { responseError, type RequestError } from '@/lib/outcome';
import type { PayStatus, PromoCheck } from '@/lib/commerce/types';

/* 🏷 16.1-4/6: chegirma — promokod yoki taklif bonusi. Bitta xaridga bittasi: ikkalasi bo'lsa, odam o'zi tanlaydi.
   Narx va moslikni doim server hisoblaydi; bu yerda faqat uning javobi ko'rsatiladi. */
export type Pick = { code?: string; bonus?: string };
type Say = ReturnType<typeof useL>;

/** Nega chegirma ishlamadi — uch tilda. O'zbekchada serverning aniq (sanali) javobi. */
export function discountText(e: unknown, L: Say, lang: string) {
  const x = e as RequestError;
  if (lang === 'uz' || !x.code?.startsWith('PROMO_')) return x.message;
  switch (x.code) {
    case 'PROMO_NONE':
      return L(
        'Bunday promokod yo‘q yoki u to‘xtatilgan.',
        'This promo code does not exist or has been stopped. Check the spelling.',
        'Такого промокода нет или он остановлен. Проверьте написание.',
        'pay.this-promo-code-does.text',
      );
    case 'PROMO_SOON':
      return L(
        'Bu promokod hali boshlanmagan.',
        'This promo code has not started yet.',
        'Этот промокод ещё не действует.',
        'pay.this-promo-code-has.text',
      );
    case 'PROMO_ENDED':
      return L(
        'Bu promokod muddati tugagan.',
        'This promo code has expired.',
        'Срок действия промокода истёк.',
        'pay.this-promo-code-has-2.text',
      );
    case 'PROMO_PRODUCT':
      return L(
        'Bu promokod shu mahsulotga amal qilmaydi.',
        'This promo code does not apply to this item.',
        'Промокод не действует на этот товар.',
        'pay.this-promo-code-does-2.text',
      );
    case 'PROMO_GROUP':
      return L(
        'Bu promokod faqat tanlangan guruhlarda tasdiqlanganlarga.',
        'This promo code is only for approved members of selected groups.',
        'Промокод только для подтверждённых участников выбранных групп.',
        'pay.this-promo-code-only.text',
      );
    case 'PROMO_FIRST':
      return L(
        'Bu promokod faqat birinchi pullik xarid uchun.',
        'This promo code is only for a first paid purchase.',
        'Промокод только для первой платной покупки.',
        'pay.this-promo-code-only-2.text',
      );
    case 'PROMO_MINE':
      return L(
        'Siz bu promokodni allaqachon ishlatgansiz.',
        'You have already used this promo code.',
        'Вы уже использовали этот промокод.',
        'pay.have-already-used-this.text',
      );
    case 'PROMO_LIMIT':
      return L(
        'Promokod joylari tugagan.',
        'All uses of this promo code are taken.',
        'Все места по этому промокоду закончились.',
        'pay.all-uses-this-promo.text',
      );
    case 'PROMO_BUSY':
      return L(
        'Hozir hamma joy band. Keyinroq urinib ko‘ring.',
        'All places are reserved right now. If someone does not pay, a place opens — try later.',
        'Сейчас все места заняты. Если кто-то не оплатит, место освободится — попробуйте позже.',
        'pay.all-places-reserved-right.text',
      );
    case 'PROMO_BONUS':
      return L(
        'Bu taklif chegirmasi hozir ishlamaydi.',
        'This referral discount is not available right now.',
        'Эта скидка за приглашение сейчас недоступна.',
        'pay.this-referral-discount-not.text',
      );
    case 'PROMO_ONE':
      return L(
        'Bitta xaridga bitta chegirma ishlaydi. Bittasini tanlang.',
        'Only one discount per purchase. Choose one.',
        'На одну покупку действует одна скидка. Выберите одну.',
        'pay.only-one-discount-per.text',
      );
    default:
      return L(
        'Bu yerda chegirma qo‘llanmaydi.',
        'No discount can be applied here.',
        'Здесь скидка не применяется.',
        'pay.no-discount-can-be.text',
      );
  }
}

/** Dastlabki narx → chegirma → to'lanadigan summa. */
export function Sums({ list, off, name }: { list: number; off: number; name: string }) {
  const { lang } = useApp();
  const L = useL();
  return (
    <dl className="pw-facts pw-sums">
      <div>
        <dt>
          {L('Dastlabki narx', 'Original price', 'Исходная цена', 'pay.original-price.label')}
        </dt>
        <dd>{money(list, lang)}</dd>
      </div>
      <div className="is-off">
        <dt>
          {L('Chegirma', 'Discount', 'Скидка', 'pay.discount.label')} ({name})
        </dt>
        <dd>−{money(off, lang)}</dd>
      </div>
      <div className="is-sum">
        <dt>{L('To‘lanadi', 'To pay', 'К оплате', 'pay.pay.label')}</dt>
        <dd>{money(list - off, lang)}</dd>
      </div>
    </dl>
  );
}

export function DiscountBox({
  s,
  busy,
  pick,
  onPick,
  now,
}: {
  s: PayStatus;
  busy: boolean;
  pick: Pick;
  onPick: (p: Pick) => void;
  /** ochiq buyurtmada — tanlov darrov xaridga qo'llanadi */
  now?: (p: Pick) => Promise<unknown>;
}) {
  const { lang, request } = useApp();
  const L = useL();
  const list = s.price || 0;
  const bonuses = s.bonuses || [];
  const [mode, setMode] = useState<string>(
    pick.bonus || (pick.code || !bonuses.length ? 'code' : ''),
  );
  const [text, setText] = useState(pick.code || '');
  const [got, setGot] = useState<PromoCheck | null>(null);
  const [error, setError] = useState('');
  const [wait, setWait] = useState(false);
  if ((!s.promo && !bonuses.length) || !list) return null;
  const type = (v: string) => {
    setText(v);
    setGot(null);
    setError('');
    // «Qo'llash» bosilmasa ham kod yo'qolmaydi — xaridni ochishda server tekshiradi
    if (!now) onPick(v.trim() ? { code: v.trim() } : {});
  };
  const apply = async () => {
    setError('');
    if (now) return void (await now({ code: text.trim() }));
    setWait(true);
    try {
      const r = await request('/api/promo-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'check', kind: s.kind, product: s.product, code: text.trim() }),
      });
      if (!r.ok) throw await responseError(r);
      const v = (await r.json()) as PromoCheck;
      setGot(v);
      setText(v.code);
      onPick({ code: v.code });
    } catch (e) {
      setGot(null);
      setError(discountText(e, L, lang));
    } finally {
      setWait(false);
    }
  };
  const choose = (v: string) => {
    setMode(v);
    setError('');
    setGot(null);
    if (v === 'code') return onPick(text.trim() && !now ? { code: text.trim() } : {});
    onPick(v ? { bonus: v } : {});
    if (v && now) void now({ bonus: v });
  };
  const field = (
    <div className="pw-code">
      <label className="ad-field">
        {bonuses.length ? (
          <span className="sr-only">
            {L('Promokod', 'Promo code', 'Промокод', 'pay.promo-code.label')}
          </span>
        ) : (
          L(
            'Promokod (bo‘lsa)',
            'Promo code (if any)',
            'Промокод (если есть)',
            'pay.promo-code-if-any.label',
          )
        )}
        <input
          value={text}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          disabled={busy || wait}
          onChange={(e) => type(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (text.trim() && !busy && !wait) void apply();
            }
          }}
        />
      </label>
      <Button
        type="button"
        variant="outline"
        disabled={busy || wait || !text.trim() || !!got}
        onClick={() => void apply()}
      >
        {wait
          ? L('Tekshirilmoqda…', 'Checking…', 'Проверяем…', 'pay.checking.button')
          : L('Qo‘llash', 'Apply', 'Применить', 'pay.apply.button')}
      </Button>
    </div>
  );
  const bonus = bonuses.find((b) => b.id === mode);
  return (
    <div className="pw-pick">
      {bonuses.length ? (
        <fieldset disabled={busy || wait}>
          <legend>
            {L(
              'Chegirma — bitta xaridga bittasi',
              'Discount — one per purchase',
              'Скидка — одна на покупку',
              'pay.discount-one-per-purchase.label',
            )}
          </legend>
          {bonuses.map((b) => (
            <label key={b.id} className="pw-radio">
              <input
                type="radio"
                name="pw-pick"
                checked={mode === b.id}
                onChange={() => choose(b.id)}
              />
              <span>
                {L(
                  'Do‘st taklifi uchun −{percent}%',
                  'Referral reward −{percent}%',
                  'За приглашение друга −{percent}%',
                  'pay.referral-reward.label',
                  { percent: b.percent },
                )}
                <small>
                  {L('{stamp} gacha', 'until {stamp}', 'до {stamp}', 'pay.until.text', {
                    stamp: stamp(b.until),
                  })}
                </small>
              </span>
            </label>
          ))}
          {s.promo && (
            <label className="pw-radio">
              <input
                type="radio"
                name="pw-pick"
                checked={mode === 'code'}
                onChange={() => choose('code')}
              />
              <span>{L('Promokod', 'Promo code', 'Промокод', 'pay.promo-code-2.label')}</span>
            </label>
          )}
          {!now && (
            <label className="pw-radio">
              <input type="radio" name="pw-pick" checked={!mode} onChange={() => choose('')} />
              <span>{L('Chegirmasiz', 'No discount', 'Без скидки', 'pay.no-discount.label')}</span>
            </label>
          )}
        </fieldset>
      ) : null}
      {s.promo && mode === 'code' && field}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {got && mode === 'code' && (
        <div role="status">
          <Sums list={got.list} off={got.off} name={`${got.code}, ${got.percent}%`} />
        </div>
      )}
      {bonus && !now && (
        <Sums list={list} off={percentOff(list, bonus.percent)} name={bonus.percent + '%'} />
      )}
    </div>
  );
}
