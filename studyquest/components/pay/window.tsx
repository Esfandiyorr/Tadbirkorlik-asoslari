'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, Clock3, Copy, CreditCard, RotateCcw, ShieldCheck } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Sheet } from '../admin/kit';
import { ReceiptPick } from '../receipt';
import { DiscountBox, Sums, discountText, type Pick } from './discount';
import { tr } from '@/lib/points';
import { money, toTiyin } from '@/lib/commerce/money';
import { stamp, tashDay, tashTime } from '@/lib/commerce/time';
import { responseError, unknownOutcome } from '@/lib/outcome';
import type { Vars } from '@/lib/cms/runtime';
import type { ClaimView, PayStatus, PurchaseView, Requisites } from '@/lib/commerce/types';

/* 💳 15: to'lov oynasi. Bir vaqtda bitta qadam va bitta asosiy tugma:
   narx → rekvizit va buyurtma raqami → «To'lov qildim» shakli → tekshirilmoqda / savol / rad / tasdiqlandi.
   Narx, kim to'layotgani va holat faqat serverdan keladi. Karta raqami, muddat, PIN, CVV va SMS kod so'ralmaydi. */
const useL = () => {
  const { lang } = useApp();
  return {
    lang,
    L: (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
      tr(lang, uz, en, ru, key, vars),
  };
};
export type PaySend = (
  body: Record<string, unknown>,
  receipt?: Blob | null,
) => Promise<PayStatus | null>;

/** «Nusxalash»: brauzer ruxsat bermasa — matn belgilanadi, odam o'zi nusxalaydi. */
export function CopyRow({ name, value, big }: { name: string; value: string; big?: boolean }) {
  const { L } = useL();
  const [done, setDone] = useState(false);
  return (
    <div className={'pw-copy' + (big ? ' is-big' : '')}>
      <span>
        <small>{name}</small>
        <b>{value}</b>
      </span>
      <Button
        size="sm"
        variant="outline"
        aria-label={L('Nusxalash: {name}', 'Copy: {name}', 'Копировать: {name}', 'pay.copy.aria', {
          name,
        })}
        onClick={async (e) => {
          const text = e.currentTarget.parentElement?.querySelector('b');
          try {
            await navigator.clipboard.writeText(
              value.replace(/\s+/g, /^[\d\s]+$/.test(value) ? '' : ' '),
            );
            setDone(true);
            setTimeout(() => setDone(false), 1800);
          } catch {
            if (text) getSelection()?.selectAllChildren(text);
          }
        }}
      >
        {done ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
        <span aria-live="polite">
          {done
            ? L('Nusxalandi', 'Copied', 'Скопировано', 'pay.copied.button')
            : L('Nusxalash', 'Copy', 'Копировать', 'pay.copy.button')}
        </span>
      </Button>
    </div>
  );
}
const cardText = (v: string) => v.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ');

function Where({ to, p }: { to: Requisites; p: PurchaseView }) {
  const { lang, L } = useL();
  return (
    <div className="pw-where">
      <CopyRow
        big
        name={L('Summa', 'Amount', 'Сумма', 'pay.amount.label')}
        value={money(p.rest, lang)}
      />
      <CopyRow
        big
        name={L('Buyurtma raqami', 'Order number', 'Номер заказа', 'pay.order-number.label')}
        value={p.no}
      />
      <p className="pw-tip">
        {L(
          'Bank ilovasida izoh joyi bo‘lsa, shu raqamni yozing — to‘lovingiz tezroq topiladi.',
          'If your bank app has a comment field, write this number there — your payment will be found faster.',
          'Если в приложении банка есть поле для комментария, укажите этот номер — платёж найдут быстрее.',
          'pay.if-bank-app-has.text',
        )}
      </p>
      <CopyRow
        name={L('Qabul qiluvchi', 'Recipient', 'Получатель', 'pay.recipient.label')}
        value={to.receiver}
      />
      {to.card && (
        <CopyRow
          name={L('Karta raqami', 'Card number', 'Номер карты', 'pay.card-number.label')}
          value={cardText(to.card)}
        />
      )}
      {to.account && (
        <CopyRow
          name={L('Hisob raqami', 'Account number', 'Расчётный счёт', 'pay.account-number.label')}
          value={to.account}
        />
      )}
      {to.bank && <CopyRow name={L('Bank', 'Bank', 'Банк', 'pay.bank.label')} value={to.bank} />}
      {to.mfo && <CopyRow name={L('MFO', 'MFO', 'МФО', 'pay.mfo.label')} value={to.mfo} />}
      {to.inn && <CopyRow name={L('STIR', 'TIN', 'ИНН', 'pay.tin.label')} value={to.inn} />}
      {to.note && <p className="pw-tip">{to.note}</p>}
    </div>
  );
}

/** «To'lov qildim» shakli (yangi xabar, rad etilganini tuzatish va savolga javobda ma'lumotni to'g'rilash). */
function ClaimForm({
  p,
  old,
  busy,
  error,
  onSend,
  onBack,
}: {
  p: PurchaseView;
  old?: ClaimView;
  busy: boolean;
  error: string;
  onSend: (v: Record<string, unknown>, receipt: Blob | null) => void;
  onBack: () => void;
}) {
  const { L } = useL();
  const { data } = useApp();
  const [payer, setPayer] = useState(old?.payer || '');
  const [amount, setAmount] = useState(String(Math.round((old?.amount || p.rest) / 100)));
  const [date, setDate] = useState(tashDay(old?.paidAt || Date.now()));
  const [time, setTime] = useState(old ? tashTime(old.paidAt) : '');
  const [opNo, setOpNo] = useState(old?.opNo || '');
  const [receipt, setReceipt] = useState<Blob | null>(null);
  const sum = Number(amount.replace(/\D/g, '')) || 0;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!busy) onSend({ payer: payer.trim(), amount: sum, date, time, opNo: opNo.trim() }, receipt);
  };
  return (
    <form className="pw-form" onSubmit={submit}>
      <label className="ad-field">
        {L(
          'Kim nomidan o‘tkazildi?',
          'Whose name was the transfer made from?',
          'От чьего имени сделан перевод?',
          'pay.whose-name-was-transfer.label',
        )}
        <input
          required
          minLength={2}
          maxLength={120}
          autoComplete="off"
          value={payer}
          onChange={(e) => setPayer(e.target.value)}
        />
        <small>
          {L(
            'Bankda ko‘rinadigan ism. Boshqa odam to‘lagan bo‘lsa — o‘sha odamning ismi.',
            'The name shown by the bank. If someone else paid, enter that person’s name.',
            'Имя, которое видно в банке. Если платил другой человек — его имя.',
            'pay.name-shown-by-bank.text',
          )}{' '}
          {data?.user?.name && payer !== data.user.name && (
            <button type="button" className="sm-link" onClick={() => setPayer(data.user!.name)}>
              {L(
                'O‘zim to‘ladim',
                'I paid myself',
                'Я платил(а) сам(а)',
                'pay.i-paid-myself.button',
              )}
            </button>
          )}
        </small>
      </label>
      <label className="ad-field">
        {L(
          'Qancha o‘tkazildi? (so‘m)',
          'How much was transferred? (so‘m)',
          'Сколько переведено? (сум)',
          'pay.how-much-was-transferred.label',
        )}
        <input
          required
          inputMode="numeric"
          value={amount.replace(/\D/g, '').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}
          onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 10))}
        />
        {toTiyin(sum) !== p.rest && sum > 0 && (
          <small className="pw-warn">
            {L(
              'Buyurtma summasidan farq qiladi. Haqiqatda o‘tkazgan summangizni yozing.',
              'This differs from the order amount. Enter the amount you actually transferred.',
              'Отличается от суммы заказа. Укажите фактически переведённую сумму.',
              'pay.this-differs-from-order.text',
            )}
          </small>
        )}
      </label>
      <div className="pw-two">
        <label className="ad-field">
          {L('Sana', 'Date', 'Дата', 'pay.date.label')}
          <input
            type="date"
            required
            max={tashDay(Date.now())}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="ad-field">
          {L('Taxminiy vaqt', 'Approximate time', 'Примерное время', 'pay.approximate-time.label')}
          <input type="time" required value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      <small className="pw-note">
        {L(
          'Vaqt Toshkent bo‘yicha.',
          'Tashkent time.',
          'Время по Ташкенту.',
          'pay.tashkent-time.text',
        )}
      </small>
      <label className="ad-field">
        {L(
          'Tranzaksiya raqami (bo‘lsa)',
          'Transaction number (if any)',
          'Номер операции (если есть)',
          'pay.transaction-number-if-any.label',
        )}
        <input
          maxLength={60}
          autoComplete="off"
          value={opNo}
          onChange={(e) => setOpNo(e.target.value)}
        />
      </label>
      <details className="pw-more" open={!!receipt || undefined}>
        <summary>
          {old?.receipt
            ? L(
                'Chek biriktirilgan — almashtirish',
                'Receipt attached — replace it',
                'Чек прикреплён — заменить',
                'pay.receipt-attached-replace-it.button',
              )
            : L(
                'Chek rasmi (ixtiyoriy)',
                'Receipt picture (optional)',
                'Фото чека (необязательно)',
                'pay.receipt-picture-optional.button',
              )}
        </summary>
        <p className="pw-tip">
          {L(
            'Rasmda karta raqami to‘liq yoki boshqa ortiqcha ma’lumot ko‘rinsa, avval yopib qo‘ying. Chekni faqat siz va to‘lovni tekshiruvchi administrator ko‘radi.',
            'If the picture shows a full card number or other extra details, hide them first. Only you and the administrator checking the payment can see the receipt.',
            'Если на фото виден полный номер карты или лишние данные, сначала закройте их. Чек видите только вы и администратор, который проверяет платёж.',
            'pay.if-picture-shows-full.text',
          )}
        </p>
        <ReceiptPick
          big
          value={receipt}
          accept="image/png,image/jpeg,image/webp"
          onChange={setReceipt}
        />
      </details>
      <p className="pw-safe">
        <ShieldCheck size={16} aria-hidden="true" />
        {L(
          'Karta raqamini to‘liq, amal muddatini, PIN, CVV yoki SMS kodni hech kimga yozmang. Biz ularni so‘ramaymiz.',
          'Never share a full card number, expiry date, PIN, CVV or SMS code. We never ask for them.',
          'Никому не сообщайте полный номер карты, срок действия, PIN, CVV или код из SMS. Мы их не спрашиваем.',
          'pay.never-share-full-card.text',
        )}
      </p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="pw-actions">
        <Button type="submit" disabled={busy}>
          {busy
            ? L('Yuborilmoqda…', 'Sending…', 'Отправляем…', 'pay.sending.button')
            : L(
                'Tekshirishga yuborish',
                'Send for checking',
                'Отправить на проверку',
                'pay.send-for-checking.button',
              )}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onBack}>
          {L('Orqaga', 'Back', 'Назад', 'pay.back.button')}
        </Button>
      </div>
    </form>
  );
}

function Track({ step }: { step: 0 | 1 | 2 }) {
  const { L } = useL();
  const steps = [
    L('Pul o‘tkazing', 'Transfer the money', 'Переведите деньги', 'pay.transfer-money.text'),
    L('Xabar bering', 'Tell us', 'Сообщите нам', 'pay.tell-us.text'),
    L('Tasdiqlanadi', 'Confirmed', 'Подтверждение', 'pay.confirmed.text'),
  ];
  return (
    <ol className="pw-track">
      {steps.map((t, i) => (
        <li
          key={i}
          className={i < step ? 'is-done' : i === step ? 'is-now' : ''}
          aria-current={i === step ? 'step' : undefined}
        >
          <i aria-hidden="true">{i < step ? '✓' : i + 1}</i>
          {t}
        </li>
      ))}
    </ol>
  );
}
function Thread({ c }: { c: ClaimView }) {
  const { L } = useL();
  if (!c.thread.length) return null;
  return (
    <ul className="pw-thread">
      {c.thread.map((m, i) => (
        <li key={i} className={'is-' + m.by}>
          <small>
            {m.by === 'admin'
              ? L('Administrator', 'Administrator', 'Администратор', 'pay.administrator.text')
              : L('Siz', 'You', 'Вы', 'pay.you.text')}{' '}
            · {stamp(m.at)}
          </small>
          {m.text}
        </li>
      ))}
    </ul>
  );
}
function Sent({ c }: { c: ClaimView }) {
  const { lang, L } = useL();
  return (
    <dl className="pw-facts">
      <div>
        <dt>{L('Kim nomidan', 'From', 'От кого', 'pay.from.label')}</dt>
        <dd>{c.payer}</dd>
      </div>
      <div>
        <dt>{L('Summa', 'Amount', 'Сумма', 'pay.amount-2.label')}</dt>
        <dd>{money(c.amount, lang)}</dd>
      </div>
      <div>
        <dt>{L('Vaqt', 'Time', 'Время', 'pay.time.label')}</dt>
        <dd>{stamp(c.paidAt)}</dd>
      </div>
      {c.opNo && (
        <div>
          <dt>{L('Tranzaksiya', 'Transaction', 'Операция', 'pay.transaction.label')}</dt>
          <dd>{c.opNo}</dd>
        </div>
      )}
      {c.receipt && (
        <div>
          <dt>{L('Chek', 'Receipt', 'Чек', 'pay.receipt.label')}</dt>
          <dd>
            <a href={'/api/pay?receipt=' + c.id} target="_blank" rel="noreferrer">
              {L('Ochish', 'Open', 'Открыть', 'pay.open.label')}
            </a>
          </dd>
        </div>
      )}
    </dl>
  );
}

export function PayWindow({
  status: s,
  set,
  load,
  onClose,
}: {
  status: PayStatus;
  set: (s: PayStatus) => void;
  load: () => Promise<void>;
  onClose: () => void;
}) {
  const { lang, L } = useL();
  const { request, refresh } = useApp();
  const [form, setForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reply, setReply] = useState('');
  const [fix, setFix] = useState(false);
  const [lost, setLost] = useState(false);
  const [pick, setPick] = useState<Pick>({});
  const p = s.purchase && s.purchase.state !== 'refunded' ? s.purchase : undefined;
  const c = p?.claim;
  // narx (va chegirma joyi) muddati oyna ochiq turganda tugasa ham ekran o'zi yangilanadi
  const [, tick] = useState(0);
  const until = p?.state === 'open' && !p.received ? p.until : 0;
  useEffect(() => {
    const left = until - Date.now();
    if (left <= 0 || left > 86400_000) return;
    const t = setTimeout(() => tick((n) => n + 1), left + 500);
    return () => clearTimeout(t);
  }, [until]);
  const send: PaySend = useCallback(
    async (body, receipt) => {
      setBusy(true);
      setError('');
      try {
        let init: RequestInit;
        if (receipt) {
          const f = new FormData();
          f.set('input', JSON.stringify(body));
          f.set('receipt', receipt, 'chek');
          init = { method: 'POST', body: f };
        } else
          init = {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          };
        const r = await request('/api/pay', init);
        if (!r.ok) throw await responseError(r);
        const v = await r.json();
        if (v.url) {
          location.href = v.url;
          return null;
        }
        if (v.kind) set(v as PayStatus);
        else await load();
        return v.kind ? (v as PayStatus) : null;
      } catch (e) {
        // javob kelmadi: server xabarni olgan bo'lishi mumkin — avval holat tekshiriladi, qayta pul so'ralmaydi
        if (unknownOutcome(e)) {
          await load();
          setError(
            L(
              'Internet uzildi. Holatni tekshirdik — quyida ko‘ring. Qayta pul o‘tkazmang.',
              'The connection dropped. We checked the status — see below. Do not transfer money again.',
              'Связь прервалась. Мы проверили статус — смотрите ниже. Не переводите деньги повторно.',
              'pay.connection-dropped-we-checked.error',
            ),
          );
        } else setError(discountText(e, L, lang));
        return null;
      } finally {
        setBusy(false);
      }
    },
    [request, set, load, lang],
  );
  const leave = async (hash: string) => {
    onClose();
    await refresh();
    location.hash = hash;
  };
  const title = L('To‘lov', 'Payment', 'Оплата', 'pay.payment.text');
  const head = (
    <p className="pw-what">
      <b>{s.title}</b>
      {p ? (
        <span>
          {p.discount > 0 && <s>{money(p.list, lang)}</s>} {money(p.amount, lang)}
        </span>
      ) : (
        !!s.price && <span>{money(s.price, lang)}</span>
      )}
    </p>
  );
  let body;
  if (p?.state === 'paid')
    body = (
      <>
        <div className="pw-state is-ok" role="status">
          <Check size={26} aria-hidden="true" />
          <span>
            <b>
              {L(
                'To‘lov tasdiqlandi',
                'Payment confirmed',
                'Оплата подтверждена',
                'pay.payment-confirmed.text',
              )}
            </b>
            <small>
              {L('Buyurtma: {no}', 'Order: {no}', 'Заказ: {no}', 'pay.order.text', { no: p.no })} ·{' '}
              {money(p.received - p.returned, lang)}
            </small>
          </span>
        </div>
        <div className="pw-actions">
          {p.kind === 'course' ? (
            <Button onClick={() => void leave('course/' + p.product)}>
              {L('Kursni ochish', 'Open the course', 'Открыть курс', 'pay.open-course.button')}
            </Button>
          ) : (
            <Button onClick={() => void leave('services/mine/' + (p.product.split('/')[1] || ''))}>
              {L(
                'Buyurtmani ko‘rish',
                'View the order',
                'Посмотреть заказ',
                'pay.view-order.button',
              )}
            </Button>
          )}
        </div>
      </>
    );
  else if (p && c?.state === 'checking')
    body = (
      <>
        <Track step={2} />
        <div className="pw-state" role="status">
          <Clock3 size={26} aria-hidden="true" />
          <span>
            <b>
              {L(
                'Tekshirilmoqda. Qayta pul o‘tkazmang.',
                'Being checked. Do not transfer money again.',
                'Проверяется. Не переводите деньги повторно.',
                'pay.being-checked-do-not.text',
              )}
            </b>
            <small>
              {L(
                'Administrator pul tushganini bankdan tekshiradi. Natija shu yerda va qo‘ng‘iroqchada chiqadi.',
                'The administrator checks with the bank that the money arrived. The result appears here and under the bell.',
                'Администратор проверит поступление в банке. Результат появится здесь и в уведомлениях.',
                'pay.administrator-checks-with-bank.text',
              )}
            </small>
          </span>
        </div>
        <Sent c={c} />
        <Thread c={c} />
        <div className="pw-actions">
          <Button
            variant="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await load();
              setBusy(false);
            }}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {L(
              'Holatni yangilash',
              'Refresh status',
              'Обновить статус',
              'pay.refresh-status.button',
            )}
          </Button>
        </div>
      </>
    );
  else if (p && c?.state === 'question')
    body = fix ? (
      <ClaimForm
        p={p}
        old={c}
        busy={busy}
        error={error}
        onBack={() => setFix(false)}
        onSend={async (v, receipt) => {
          if (
            await send(
              {
                op: 'answer',
                id: c.id,
                text:
                  reply.trim() ||
                  L(
                    'Ma’lumotni tuzatdim.',
                    'I corrected the details.',
                    'Данные исправлены.',
                    'pay.i-corrected-details.text',
                  ),
                fix: v,
              },
              receipt,
            )
          ) {
            setFix(false);
            setReply('');
          }
        }}
      />
    ) : (
      <>
        <div className="pw-state is-ask" role="status">
          <b className="pw-mark" aria-hidden="true">
            ?
          </b>
          <span>
            <b>
              {L(
                'Administratorda savol bor',
                'The administrator has a question',
                'У администратора есть вопрос',
                'pay.administrator-has-question.text',
              )}
            </b>
            <small>
              {L(
                'Shu yerda javob bering. Ikkinchi marta pul o‘tkazmang.',
                'Answer here. Do not transfer money a second time.',
                'Ответьте здесь. Второй раз деньги не переводите.',
                'pay.answer-here-do-not.text',
              )}
            </small>
          </span>
        </div>
        <Thread c={c} />
        <form
          className="pw-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await send({ op: 'answer', id: c.id, text: reply.trim() })) setReply('');
          }}
        >
          <label className="ad-field">
            {L('Javobingiz', 'Your answer', 'Ваш ответ', 'pay.answer.label')}
            <textarea
              required
              maxLength={600}
              rows={3}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
          </label>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <div className="pw-actions">
            <Button type="submit" disabled={busy || !reply.trim()}>
              {L(
                'Javobni yuborish',
                'Send the answer',
                'Отправить ответ',
                'pay.send-answer.button',
              )}
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setFix(true)}>
              {L(
                'Ma’lumotni tuzatish',
                'Correct the details',
                'Исправить данные',
                'pay.correct-details.button',
              )}
            </Button>
          </div>
        </form>
      </>
    );
  else if (p && form)
    body = (
      <>
        <Track step={1} />
        <ClaimForm
          p={p}
          old={c?.state === 'rejected' ? c : undefined}
          busy={busy}
          error={error}
          onBack={() => setForm(false)}
          onSend={async (v, receipt) => {
            if (await send({ op: 'claim', id: p.id, ...v }, receipt)) setForm(false);
          }}
        />
      </>
    );
  else if (p && s.why)
    // ochiq buyurtma bor, lekin mahsulot hozir to'lanmaydi (masalan, bepul ruxsat berilgan yoki narx kelishilmoqda)
    body = <Stop s={s} />;
  else if (p) {
    const online = s.methods.filter((m) => m !== 'bank');
    const stale = !p.received && p.until <= Date.now();
    const discount = p.disc ? (
      <div className="pw-pick">
        <Sums
          list={p.list}
          off={p.discount}
          name={`${p.disc.label || L('do‘st taklifi', 'referral', 'приглашение', 'pay.referral.label')}, ${p.disc.percent}%`}
        />
        {!p.received && (
          <p className="pw-note">
            {L(
              'Chegirma joyi {stamp} gacha siz uchun band.',
              'Your discount place is reserved until {stamp}.',
              'Место по скидке закреплено за вами до {stamp}.',
              'pay.discount-place-reserved-until.text',
              { stamp: stamp(p.until) },
            )}{' '}
            {!c && (
              <button
                type="button"
                className="sm-link"
                disabled={busy}
                onClick={() => void send({ op: 'drop', id: p.id })}
              >
                {L(
                  'Chegirmani olib tashlash',
                  'Remove the discount',
                  'Убрать скидку',
                  'pay.remove-discount.button',
                )}
              </button>
            )}
          </p>
        )}
      </div>
    ) : (
      !p.received &&
      !c && (
        <DiscountBox
          s={s}
          busy={busy}
          pick={{}}
          onPick={() => setError('')}
          now={(v) => send({ op: 'open', kind: s.kind, product: s.product, ...v })}
        />
      )
    );
    body = (
      <>
        {c?.state === 'rejected' && (
          <div className="pw-state is-no" role="status">
            <b className="pw-mark" aria-hidden="true">
              !
            </b>
            <span>
              <b>
                {L(
                  'To‘lov tasdiqlanmadi',
                  'Payment not confirmed',
                  'Оплата не подтверждена',
                  'pay.payment-not-confirmed.text',
                )}
              </b>
              <small>
                {L('Sabab', 'Reason', 'Причина', 'pay.reason.text')}: {c.reason}
              </small>
            </span>
          </div>
        )}
        {p.received > 0 && (
          <p className="pw-tip">
            {L(
              '{received} qabul qilindi. Qolgani: {rest}.',
              '{received} received. Remaining: {rest}.',
              'Получено {received}. Осталось: {rest}.',
              'pay.received-remaining.text',
              { received: money(p.received - p.returned, lang), rest: money(p.rest, lang) },
            )}
          </p>
        )}
        {stale ? (
          <div className="pw-state is-ask" role="status">
            <Clock3 size={26} aria-hidden="true" />
            <span>
              <b>
                {L(
                  'Narx muddati tugadi',
                  'The price has expired',
                  'Срок действия цены истёк',
                  'pay.price-has-expired.text',
                )}
              </b>
              <small>
                {p.discount > 0
                  ? L(
                      'Eski summani o‘tkazmang: chegirma joyi bo‘shatildi. Avval narxni yangilang.',
                      'Do not transfer the old amount: the discount place was released. Refresh the price first.',
                      'Не переводите старую сумму: место по скидке освобождено. Сначала обновите цену.',
                      'pay.do-not-transfer-old.text',
                    )
                  : L(
                      'Eski summani o‘tkazmang. Avval narxni yangilang.',
                      'Do not transfer the old amount. Refresh the price first.',
                      'Не переводите старую сумму. Сначала обновите цену.',
                      'pay.do-not-transfer-old-2.text',
                    )}
              </small>
            </span>
          </div>
        ) : s.to ? (
          <>
            <Track step={0} />
            {discount}
            <Where to={s.to} p={p} />
            <p className="pw-note">
              {L(
                'Narx {stamp} gacha saqlanadi.',
                'The price is held until {stamp}.',
                'Цена действует до {stamp}.',
                'pay.price-held-until.text',
                { stamp: stamp(p.until) },
              )}
            </p>
          </>
        ) : (
          !online.length && (
            <p className="pw-warn" role="status">
              {L(
                'To‘lov hozircha to‘xtatilgan. Pul o‘tkazmang.',
                'Payments are paused for now. Do not transfer money.',
                'Оплата временно остановлена. Не переводите деньги.',
                'pay.payments-paused-for-now.text',
              )}
            </p>
          )
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="pw-actions">
          {stale && c?.state !== 'rejected' && (
            <Button
              disabled={busy}
              onClick={async () => {
                const again =
                  p.disc?.kind === 'promo' && p.disc.label ? { code: p.disc.label } : {};
                const base = { op: 'open', kind: s.kind, product: s.product };
                // kod endi ishlamasa — sababi ko'rinadi va «chegirmasiz davom etish» chiqadi
                if (!(await send({ ...base, ...again })) && again.code) setLost(true);
              }}
            >
              <RotateCcw size={15} aria-hidden="true" />
              {L(
                'Narxni yangilash',
                'Refresh the price',
                'Обновить цену',
                'pay.refresh-price.button',
              )}
            </Button>
          )}
          {stale && lost && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={async () => {
                if (await send({ op: 'open', kind: s.kind, product: s.product })) setLost(false);
              }}
            >
              {L(
                'Chegirmasiz davom etish',
                'Continue without a discount',
                'Продолжить без скидки',
                'pay.continue-without-discount.button',
              )}
            </Button>
          )}
          {(s.to || stale) && (
            <Button
              variant={stale && c?.state !== 'rejected' ? 'ghost' : 'default'}
              disabled={busy}
              onClick={() => {
                setError('');
                setForm(true);
              }}
            >
              {c?.state === 'rejected'
                ? L(
                    'Tuzatib qayta yuborish',
                    'Correct and resend',
                    'Исправить и отправить снова',
                    'pay.correct-resend.button',
                  )
                : stale
                  ? L(
                      'Men vaqtida o‘tkazganman',
                      'I already transferred in time',
                      'Я уже перевёл(а) вовремя',
                      'pay.i-already-transferred-in.button',
                    )
                  : L('To‘lov qildim', 'I have paid', 'Я оплатил(а)', 'pay.i-have-paid.button')}
            </Button>
          )}
          {(stale ? [] : online).map((m) => (
            <Button
              key={m}
              variant="outline"
              disabled={busy}
              onClick={() => void send({ op: 'checkout', id: p.id, method: m })}
            >
              {m === 'click' ? 'Click' : 'Payme'}
            </Button>
          ))}
          {!p.received && !c && (
            <Button
              variant="ghost"
              disabled={busy}
              onClick={async () => {
                await send({ op: 'cancel', id: p.id });
                onClose();
              }}
            >
              {L(
                'Buyurtmani bekor qilish',
                'Cancel the order',
                'Отменить заказ',
                'pay.cancel-order.button',
              )}
            </Button>
          )}
        </div>
      </>
    );
  } else if (s.can)
    body = (
      <>
        <p className="pw-tip">
          {L(
            'Pulni bank ilovangiz orqali o‘zingiz o‘tkazasiz. Administrator bankdan tekshirgach, mahsulot ochiladi.',
            'You transfer the money yourself in your bank app. Once the administrator checks it with the bank, access opens.',
            'Вы сами переводите деньги в приложении банка. После проверки администратором в банке доступ откроется.',
            'pay.transfer-money-yourself-in.text',
          )}
        </p>
        <DiscountBox s={s} busy={busy} pick={pick} onPick={setPick} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="pw-actions">
          <Button
            disabled={busy}
            onClick={() => void send({ op: 'open', kind: s.kind, product: s.product, ...pick })}
          >
            <CreditCard size={16} aria-hidden="true" />
            {L(
              'To‘lashga o‘tish',
              'Continue to payment',
              'Перейти к оплате',
              'pay.continue-payment.button',
            )}
          </Button>
        </div>
      </>
    );
  else body = <Stop s={s} />;
  return (
    <Sheet
      title={title}
      onClose={onClose}
      closeLabel={L('Yopish', 'Close', 'Закрыть', 'pay.close.label')}
    >
      <div className="pw">
        {head}
        {body}
      </div>
    </Sheet>
  );
}
/** Nega hozir to'lab bo'lmaydi — aniq sabab va keyingi qadam. */
export function Stop({ s }: { s: PayStatus }) {
  const { L } = useL();
  const text =
    s.why === 'agree'
      ? L(
          'Narx kelishilib, buyurtma qabul qilingach to‘lash shu yerda ochiladi. Hozir pul o‘tkazmang.',
          'Payment opens here once the price is agreed and the order is accepted. Do not transfer money yet.',
          'Оплата откроется здесь, когда цена согласована и заказ принят. Пока не переводите деньги.',
          'pay.payment-opens-here-once.text',
        )
      : s.why === 'owned' || s.why === 'paid'
        ? L(
            'Bu allaqachon sizga ochiq. Qayta to‘lash kerak emas.',
            'You already have access. No need to pay again.',
            'Доступ уже открыт. Повторно платить не нужно.',
            'pay.already-have-access-no.text',
          )
        : s.why === 'free'
          ? L(
              'Bu bepul. To‘lash kerak emas.',
              'This is free. No payment needed.',
              'Это бесплатно. Платить не нужно.',
              'pay.this-free-no-payment.text',
            )
          : s.why === 'legacy'
            ? L(
                'Avval yuborgan chekingiz tekshirilmoqda. Qayta pul o‘tkazmang.',
                'The receipt you sent earlier is being checked. Do not transfer money again.',
                'Ранее отправленный чек проверяется. Не переводите деньги повторно.',
                'pay.receipt-sent-earlier-being.text',
              )
            : L(
                'To‘lov hozircha ochilmagan. Pul o‘tkazmang — savol bo‘lsa, administratorga yozing.',
                'Payment is not open yet. Do not transfer money — write to the administrator if you have questions.',
                'Оплата пока не открыта. Не переводите деньги — по вопросам напишите администратору.',
                'pay.payment-not-open-yet.text',
              );
  return (
    <p className="pw-tip" role="status">
      {text}
    </p>
  );
}
