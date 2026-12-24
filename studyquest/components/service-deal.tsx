'use client';
import { useState } from 'react';
import { CalendarClock, CalendarPlus, ImageIcon, ReceiptText } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { orderKind } from './order-stage';
import { dayText, tr } from '@/lib/points';
import { formatSum, isProduct, type ServiceOrder } from '@/lib/services';
import type { Vars } from '@/lib/cms/runtime';

/* 🤝 14: buyurtmachidan javob kutayotgan narsalar — bitta joyda, har birida bitta asosiy tugma:
   yangi taklif, qo'shimcha xarajat, yangi muddat, namunaga ruxsat, kechikkan baho.
   Hech biri roziliksiz kuchga kirmaydi (qoidalar — lib/server/service-deal.ts). */
type Act = (input: Record<string, unknown>, key: string, done?: string) => Promise<boolean>;
const useL = () => {
  const { lang } = useApp();
  return {
    lang,
    L: (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
      tr(lang, uz, en, ru, key, vars),
  };
};

export function DealBoxes({
  order: o,
  act,
  busy,
}: {
  order: ServiceOrder;
  act: Act;
  busy: string;
}) {
  const { lang, L } = useL();
  const work = o.status === 'work';
  const live = work || o.status === 'review';
  // 14 dan oldingi buyurtmada offer yo'q — jami va rozilik bo'yicha
  const offer = o.offer || (o.total && !o.agreedAt ? { total: o.total, at: 0 } : undefined);
  if (isProduct(o.kind)) return null;
  return (
    <>
      {work && offer && (
        <div className="os-price" role="status">
          <b>
            {L(
              'Taklif qilingan narx',
              'Proposed price',
              'Предложенная цена',
              'services.proposed-price.text',
            )}
            : {formatSum(offer.total)}
          </b>
          {/* narx, muddat va natija — bittasi ham yo'qolib qolmasin: aytilmagani «Kelishiladi» */}
          <dl className="sd-facts">
            <div>
              <dt>
                {L('Nima olaman?', 'What do I get?', 'Что я получу?', 'services.what-do-get.label')}
              </dt>
              <dd>
                {offer.result ||
                  (o.terms?.result ? tr(lang, ...o.terms.result) : orderKind(lang, o))}
                {offer.fixes !== undefined &&
                  ' · ' +
                    L(
                      'Bepul tuzatish: {n} marta',
                      'Free revisions: {n}',
                      'Бесплатных правок: {n}',
                      'services.free-revisions.text',
                      { n: offer.fixes },
                    )}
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
                {offer.ready
                  ? dayText(offer.ready, lang)
                  : o.terms?.days ||
                    L(
                      'Kelishiladi',
                      'By agreement',
                      'По договорённости',
                      'services.by-agreement.text',
                    )}
              </dd>
            </div>
            <div>
              <dt>{L('Jami', 'Total', 'Итого', 'services.total.label')}</dt>
              <dd>{formatSum(offer.total)}</dd>
            </div>
          </dl>
          <p>
            {o.agreedAt
              ? L(
                  'Rozi bo‘lmaguningizcha avvalgi kelishuv kuchda: {sum}.',
                  'Until you agree, the earlier agreement stays in force: {sum}.',
                  'Пока вы не согласились, действует прежняя договорённость: {sum}.',
                  'services.until-agree-earlier.text',
                  { sum: formatSum(o.total || 0) },
                )
              : L(
                  'Rozi bo‘lsangiz tasdiqlang — keyin ish boshlanadi. Savol bo‘lsa, yozishmada so‘rang.',
                  'Confirm it and the work starts. Ask in the chat if you have questions.',
                  'Подтвердите — и работа начнётся. Вопросы можно задать в переписке.',
                  'services.confirm-it-work-starts.text',
                )}
          </p>
          <Button
            disabled={!!busy}
            onClick={() =>
              void act(
                { op: 'agree', total: offer.total, ...(offer.at ? { at: offer.at } : {}) },
                'agree',
                L(
                  'Narx tasdiqlandi.',
                  'The price is confirmed.',
                  'Цена подтверждена.',
                  'services.price-confirmed.text',
                ),
              )
            }
          >
            {L(
              'Narxni tasdiqlash',
              'Confirm the price',
              'Подтвердить цену',
              'services.confirm-price.button',
            )}
          </Button>
        </div>
      )}

      {live && o.extra && (
        <div className="os-price" role="status">
          <b>
            <ReceiptText size={18} aria-hidden="true" />{' '}
            {L('Qo‘shimcha xarajat', 'Extra cost', 'Доплата', 'services.extra-cost.title')}: +
            {formatSum(o.extra.sum)}
          </b>
          <p>{o.extra.why}</p>
          <p className="muted">
            {L(
              'Rozi bo‘lsangiz yangi jami: {sum}.',
              'If you agree, the new total is {sum}.',
              'Если согласны, новая сумма: {sum}.',
              'services.if-agree-new-total.text',
              { sum: formatSum((o.total || 0) + o.extra.sum) },
            )}{' '}
            {o.extra.ready &&
              L(
                'Tayyor bo‘ladi: {date}.',
                'Ready on {date}.',
                'Готово: {date}.',
                'services.ready-on.text',
                {
                  date: dayText(o.extra.ready, lang),
                },
              )}
          </p>
          <Answer
            busy={busy}
            yes={L('Roziman', 'I agree', 'Согласен(на)', 'services.agree.button')}
            no={L('Rozi emasman', 'I do not agree', 'Не согласен(на)', 'services.disagree.button')}
            on={(ok) =>
              act(
                { op: 'extra', eid: o.extra!.id, ok },
                'extra',
                ok
                  ? L(
                      'Qo‘shimcha xarajat qabul qilindi.',
                      'The extra cost is accepted.',
                      'Доплата принята.',
                      'services.extra-accepted.message',
                    )
                  : L(
                      'Rad etildi. Avvalgi narx o‘zgarmadi.',
                      'Declined. The earlier price stays.',
                      'Отклонено. Прежняя цена не изменилась.',
                      'services.extra-declined.message',
                    ),
              )
            }
          />
        </div>
      )}
      {live && o.fixAsk && !o.extra && (
        <p className="svc-note" role="status">
          🔁{' '}
          {L(
            'Bepul tuzatishlar tugagan. So‘rovingiz yuborildi: narxi aytilgach, roziligingiz bilan davom etamiz.',
            'The free revisions are used up. Your request is sent: we will tell you the price and continue with your consent.',
            'Бесплатные правки закончились. Запрос отправлен: назовём цену и продолжим с вашего согласия.',
            'services.free-revisions-used.text',
          )}
        </p>
      )}

      {work && o.move?.by === 'team' && (
        <div className="os-price" role="status">
          <b>
            <CalendarClock size={18} aria-hidden="true" />{' '}
            {L('Yangi muddat', 'New deadline', 'Новый срок', 'services.new-deadline.title')}:{' '}
            {dayText(o.move.to, lang)}
          </b>
          <p>
            {o.ready &&
              L(
                'Hozirgi muddat: {date}.',
                'Current: {date}.',
                'Сейчас: {date}.',
                'services.current-deadline.text',
                {
                  date: dayText(o.ready, lang),
                },
              )}{' '}
            {L('Sababi', 'Reason', 'Причина', 'services.move-reason.text')}: {o.move.why}
          </p>
          <Answer
            busy={busy}
            yes={L('Roziman', 'I agree', 'Согласен(на)', 'services.agree.button')}
            no={L('Rozi emasman', 'I do not agree', 'Не согласен(на)', 'services.disagree.button')}
            on={(ok) =>
              act(
                { op: 'moveAnswer', to: o.move!.to, ok },
                'move',
                ok
                  ? L(
                      'Yangi muddat kelishildi.',
                      'The new deadline is agreed.',
                      'Новый срок согласован.',
                      'services.move-agreed.message',
                    )
                  : L(
                      'Avvalgi muddat qoldi.',
                      'The earlier deadline stays.',
                      'Прежний срок сохранён.',
                      'services.move-declined.message',
                    ),
              )
            }
          />
        </div>
      )}
      {work && o.move?.by === 'user' && (
        <p className="svc-note" role="status">
          📅{' '}
          {L(
            'Siz so‘ragan yangi muddat: {date}. Javob kutilmoqda.',
            'You asked for a new deadline: {date}. Waiting for an answer.',
            'Вы попросили новый срок: {date}. Ждём ответа.',
            'services.move-waiting.text',
            { date: dayText(o.move.to, lang) },
          )}
        </p>
      )}

      {o.sample && <SampleAsk order={o} act={act} busy={busy} />}
      {o.status === 'done' && !o.rating && <LateRate act={act} busy={busy} />}
    </>
  );
}

function Answer({
  yes,
  no,
  on,
  busy,
}: {
  yes: string;
  no: string;
  on: (ok: boolean) => Promise<boolean>;
  busy: string;
}) {
  return (
    <div className="svc-row">
      <Button size="sm" disabled={!!busy} onClick={() => void on(true)}>
        {yes}
      </Button>
      <Button size="sm" variant="outline" disabled={!!busy} onClick={() => void on(false)}>
        {no}
      </Button>
    </div>
  );
}

/** 🖼 Ijrochi shu ishdan namuna so'radi. Ruxsat istalgan payt qaytarib olinadi. */
function SampleAsk({ order: o, act, busy }: { order: ServiceOrder; act: Act; busy: string }) {
  const { L } = useL();
  const s = o.sample!;
  return (
    <div className="sd-sample" role="group" aria-label={s.title}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/services/sample?m=${encodeURIComponent(s.exec)}&s=${s.id}`}
        alt={s.title}
        loading="lazy"
      />
      <div>
        <b>
          <ImageIcon size={16} aria-hidden="true" />{' '}
          {s.state === 'yes'
            ? L(
                'Bu rasm ijrochi sahifasida ko‘rinadi',
                'This picture is shown on the specialist’s page',
                'Это изображение видно на странице исполнителя',
                'services.sample-shown.text',
              )
            : L(
                'Ijrochi shu rasmni namuna qilib ko‘rsatmoqchi',
                'The specialist wants to show this picture as a sample',
                'Исполнитель хочет показать это изображение как пример',
                'services.sample-asked.text',
              )}
        </b>
        <p className="muted">
          {L(
            'Ruxsatsiz hech kimga ko‘rinmaydi. Ismingiz va buyurtma fayllari ko‘rsatilmaydi.',
            'Nobody sees it without your permission. Your name and order files are never shown.',
            'Без разрешения никто не увидит. Ваше имя и файлы заказа не показываются.',
            'services.sample-privacy.text',
          )}
        </p>
        <div className="svc-row">
          {s.state !== 'yes' && (
            <Button
              size="sm"
              disabled={!!busy}
              onClick={() =>
                void act(
                  { op: 'sample', sid: s.id, ok: true },
                  'sample',
                  L(
                    'Ruxsat berildi.',
                    'Permission given.',
                    'Разрешение дано.',
                    'services.sample-yes.message',
                  ),
                )
              }
            >
              {L('Ruxsat beraman', 'I allow it', 'Разрешаю', 'services.sample-allow.button')}
            </Button>
          )}
          {s.state !== 'no' && (
            <Button
              size="sm"
              variant="outline"
              disabled={!!busy}
              onClick={() =>
                void act(
                  { op: 'sample', sid: s.id, ok: false },
                  'sample',
                  L(
                    'Namuna yopildi.',
                    'The sample is hidden.',
                    'Пример скрыт.',
                    'services.sample-no.message',
                  ),
                )
              }
            >
              {s.state === 'yes'
                ? L(
                    'Ruxsatni qaytarib olish',
                    'Withdraw permission',
                    'Отозвать разрешение',
                    'services.sample-withdraw.button',
                  )
                : L(
                    'Ruxsat bermayman',
                    'I do not allow it',
                    'Не разрешаю',
                    'services.sample-refuse.button',
                  )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** ⭐ Buyurtmani administrator yakunlagan bo'lsa ham egasi bir marta baho qo'ya oladi. */
function LateRate({ act, busy }: { act: Act; busy: string }) {
  const { L } = useL();
  const [n, setN] = useState(0);
  const [text, setText] = useState('');
  return (
    <form
      className="mk-review-box"
      onSubmit={(e) => {
        e.preventDefault();
        void act(
          { op: 'rate', rating: n, ...(text.trim() ? { review: text.trim() } : {}) },
          'rate',
          L(
            'Bahoyingiz uchun rahmat!',
            'Thanks for the rating!',
            'Спасибо за оценку!',
            'services.rate-thanks.message',
          ),
        );
      }}
    >
      <b>⭐ {L('Ishni baholang', 'Rate the work', 'Оцените работу', 'services.rate-work.title')}</b>
      <div
        className="mk-rate"
        role="radiogroup"
        aria-label={L('Baho', 'Rating', 'Оценка', 'services.rating.aria')}
      >
        {[1, 2, 3, 4, 5].map((x) => (
          <button
            key={x}
            type="button"
            role="radio"
            aria-checked={n === x}
            aria-label={x + ' / 5'}
            className={x <= n ? 'on' : ''}
            onClick={() => setN(x)}
          >
            ★
          </button>
        ))}
      </div>
      {n > 0 && (
        <>
          <input
            className="input"
            maxLength={500}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={L(
              'Fikringiz (ixtiyoriy)',
              'Your feedback (optional)',
              'Отзыв (необязательно)',
              'services.feedback-optional.placeholder',
            )}
            aria-label={L('Fikringiz', 'Feedback', 'Отзыв', 'services.feedback.aria')}
          />
          <small className="muted">
            {L(
              'Baho bir marta qo‘yiladi va keyin o‘zgarmaydi.',
              'You can rate once; it cannot be changed later.',
              'Оценка ставится один раз и не меняется.',
              'services.rate-once.text',
            )}
          </small>
          <Button type="submit" size="sm" disabled={!!busy}>
            {L(
              'Bahoni yuborish',
              'Send the rating',
              'Отправить оценку',
              'services.send-rating.button',
            )}
          </Button>
        </>
      )}
    </form>
  );
}

/** 📅 Yangi muddat so'rash (buyurtmachi — uch tilda; ijrochi va administratorda ham shu forma). */
export function MoveAsk({ ready, act, busy }: { ready?: string; act: Act; busy: string }) {
  const { L } = useL();
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState('');
  const [why, setWhy] = useState('');
  const today = new Date(Date.now() + 5 * 3600_000).toISOString().slice(0, 10);
  if (!open)
    return (
      <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(true)}>
        <CalendarPlus size={15} aria-hidden="true" />{' '}
        {L(
          'Yangi muddat so‘rash',
          'Ask for a new deadline',
          'Попросить новый срок',
          'services.ask-new-deadline.button',
        )}
      </Button>
    );
  return (
    <form
      className="sd-move"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await act(
            { op: 'move', to, why: why.trim() },
            'move',
            L(
              'So‘rov yuborildi. Ikkinchi tomon rozi bo‘lguncha muddat o‘zgarmaydi.',
              'Request sent. The deadline changes only when the other side agrees.',
              'Запрос отправлен. Срок изменится только с согласия второй стороны.',
              'services.move-sent.message',
            ),
          )
        ) {
          setOpen(false);
          setWhy('');
        }
      }}
    >
      <label className="ad-field">
        {L('Yangi muddat', 'New deadline', 'Новый срок', 'services.new-deadline.title')}
        <input
          className="input"
          type="date"
          required
          min={today}
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
      </label>
      <label className="ad-field">
        {L('Sababi', 'Reason', 'Причина', 'services.move-reason.text')}
        <input
          className="input"
          required
          minLength={3}
          maxLength={300}
          value={why}
          onChange={(e) => setWhy(e.target.value)}
        />
      </label>
      <div className="svc-row">
        <Button
          type="submit"
          size="sm"
          disabled={!!busy || !to || to === ready || why.trim().length < 3}
        >
          {L('So‘rash', 'Ask', 'Попросить', 'services.ask-move.button')}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setOpen(false)}>
          {L('Bekor', 'Cancel', 'Отмена', 'services.cancel.button')}
        </Button>
      </div>
    </form>
  );
}
