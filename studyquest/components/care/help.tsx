'use client';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Banknote,
  ChevronRight,
  LifeBuoy,
  Paperclip,
  PencilLine,
  ShieldQuestion,
  X,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Sheet } from '../admin/kit';
import { sumInput, sumStart, sumValue } from '../admin/finance/common';
import { useL } from '../courses/parts';
import { money, toTiyin } from '@/lib/commerce/money';
import { stamp } from '@/lib/commerce/time';
import { responseError } from '@/lib/outcome';
import { HELP_TOPICS } from '@/lib/commerce/types';
import type { CaseView, HelpTopic, HelpView, ProductKind } from '@/lib/commerce/types';
import type { CaseBrief } from '@/lib/services';

/* 🛟 16.1-2: «Buyurtma bo'yicha yordam» — uchta amal: tuzatish, administratorga murojaat, pul qaytarish so'rovi.
   Bitta buyurtmada bitta ochiq murojaat: u bor bo'lsa oyna darhol uning holatini va keyingi qadamni ko'rsatadi. */
const FILES = 6,
  FILE_MB = 10;
export const HELP_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf';

export function useTopics() {
  const L = useL();
  const names: Record<HelpTopic, string> = {
    quality: L(
      'Ish sifati',
      'Quality of the work',
      'Качество работы',
      'services.quality-work.text',
    ),
    late: L('Muddat o‘tdi', 'The deadline passed', 'Срок прошёл', 'services.deadline-passed.text'),
    terms: L(
      'Shartlarga mos emas',
      'Does not match the terms',
      'Не соответствует условиям',
      'services.does-not-match-terms.text',
    ),
    access: L('Ochilmayapti', 'Cannot open it', 'Не открывается', 'services.cannot-open-it.text'),
    other: L('Boshqa', 'Other', 'Другое', 'services.other.text'),
  };
  return names;
}
/** Murojaat holati bir jumlada: hozir nima bo'lyapti va keyin nima bo'ladi. */
export function useCaseText() {
  const L = useL();
  return (
    c: Pick<CaseView, 'state' | 'waits' | 'outcome' | 'type'> & { refund?: CaseView['refund'] },
  ) => {
    if (c.state !== 'closed')
      return c.waits === 'buyer'
        ? L(
            'Administrator savol berdi. Javobingizni kutmoqda.',
            'The administrator asked a question and is waiting for your answer.',
            'Администратор задал вопрос и ждёт вашего ответа.',
            'services.administrator-asked-question.text',
          )
        : c.waits === 'exec'
          ? L(
              'Administrator ijrochidan izoh so‘radi. Javob kelgach qaror chiqadi.',
              'The administrator asked the specialist to explain. A decision follows.',
              'Администратор запросил пояснение у исполнителя. Затем будет решение.',
              'services.administrator-asked-specialist.text',
            )
          : L(
              'Ko‘rib chiqilmoqda. Qaror chiqqach bildirishnoma keladi.',
              'Under review. You will be notified of the decision.',
              'На рассмотрении. О решении придёт уведомление.',
              'services.under-review-will-be.text',
            );
    if (c.refund?.state === 'done')
      return L(
        'Pul qaytarildi.',
        'The money has been returned.',
        'Деньги возвращены.',
        'services.money-has-been-returned.text',
      );
    if (c.refund?.state === 'approved')
      return L(
        'Qaytarish tasdiqlandi. Pul hali o‘tkazilmagan — o‘tkazilgach bildirishnoma keladi.',
        'Refund approved. The money has not been sent yet; you will be notified when it is.',
        'Возврат одобрен. Деньги ещё не отправлены — сообщим, когда переведём.',
        'services.refund-approved-money-has.text',
      );
    if (c.refund?.state === 'cancelled')
      return L(
        'Qaytarish bekor qilindi.',
        'The refund was cancelled.',
        'Возврат отменён.',
        'services.refund-was-cancelled.text',
      );
    const by: Record<NonNullable<CaseView['outcome']>, string> = {
      refund: L(
        'Qaytarish tasdiqlandi.',
        'Refund approved.',
        'Возврат одобрен.',
        'services.refund-approved.text',
      ),
      revise: L(
        'Ish tuzatishga yuborildi. Yangi versiya chiqqach xabar beramiz.',
        'The work was sent back for changes. We will notify you about the new version.',
        'Работа отправлена на доработку. Сообщим о новой версии.',
        'services.work-was-sent-back.text',
      ),
      answer: L(
        'Administrator javob berdi.',
        'The administrator replied.',
        'Администратор ответил.',
        'services.administrator-replied.text',
      ),
      rejected: L(
        'So‘rov rad etildi.',
        'The request was declined.',
        'Запрос отклонён.',
        'services.request-was-declined.text',
      ),
      withdrawn: L(
        'Siz qaytarib oldingiz.',
        'You withdrew it.',
        'Вы отозвали запрос.',
        'services.withdrew-it.text',
      ),
    };
    return c.outcome ? by[c.outcome] : '';
  };
}

export function HelpButton({
  kind,
  product,
  brief,
  onFix,
  canCancel,
  onChanged,
}: {
  kind: ProductKind;
  product: string;
  /** kartadagi qisqa holat (bo'lsa) */
  brief?: CaseBrief;
  /** «Tuzatish so'rash» (faqat xizmatda va hozir mumkin bo'lsa) */
  onFix?: () => void;
  canCancel?: boolean;
  onChanged?: () => void;
}) {
  const L = useL();
  const say = useCaseText();
  const [open, setOpen] = useState(false);
  const live = brief && brief.state !== 'closed';
  return (
    <div className={'cr-help' + (live ? ' is-live' : '')}>
      {brief && (live || brief.outcome !== 'withdrawn') && (
        <p role="status">
          <LifeBuoy size={16} aria-hidden="true" />
          <span>
            <b>
              {brief.type === 'refund'
                ? L(
                    'Pul qaytarish so‘rovi',
                    'Refund request',
                    'Запрос на возврат',
                    'services.refund-request.text',
                  )
                : L('Murojaat', 'Request', 'Обращение', 'services.request.text')}
              :
            </b>{' '}
            {say(brief)}
          </span>
        </p>
      )}
      <Button
        size="sm"
        variant={brief?.waits === 'buyer' ? 'default' : 'ghost'}
        onClick={() => setOpen(true)}
      >
        <LifeBuoy size={16} aria-hidden="true" />
        {brief?.waits === 'buyer'
          ? L('Javob berish', 'Answer', 'Ответить', 'services.answer.button')
          : L(
              'Buyurtma bo‘yicha yordam',
              'Help with this order',
              'Помощь по заказу',
              'services.help-with-this-order.button',
            )}
      </Button>
      {open && (
        <HelpSheet
          kind={kind}
          product={product}
          onFix={
            onFix &&
            (() => {
              setOpen(false);
              onFix();
            })
          }
          canCancel={canCancel}
          onClose={() => setOpen(false)}
          onChanged={onChanged}
        />
      )}
    </div>
  );
}

function HelpSheet({
  kind,
  product,
  onFix,
  canCancel,
  onClose,
  onChanged,
}: {
  kind: ProductKind;
  product: string;
  onFix?: () => void;
  canCancel?: boolean;
  onClose: () => void;
  onChanged?: () => void;
}) {
  const { lang, request, toast } = useApp();
  const L = useL();
  const [v, setV] = useState<HelpView | null>(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<'' | 'help' | 'refund'>('');
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  const load = useCallback(async () => {
    setError('');
    try {
      const r = await request(
        `/api/order-care?kind=${kind}&product=${encodeURIComponent(product)}`,
      );
      if (!r.ok) throw await responseError(r);
      const next = (await r.json()) as HelpView;
      if (alive.current) setV(next);
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    }
  }, [request, kind, product]);
  useEffect(() => void load(), [load]);
  /** Muvaffaqiyatda server yangi holatni qaytaradi; xatoda yozilgan matn joyida qoladi. */
  async function send(input: Record<string, unknown>, files: File[], done: string) {
    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('input', JSON.stringify(input));
      for (const f of files) form.append('file', f);
      const r = await request('/api/order-care', { method: 'POST', body: form });
      if (!r.ok) throw await responseError(r);
      setV((await r.json()) as HelpView);
      setMode('');
      toast(done);
      onChanged?.();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const title =
    mode === 'help'
      ? L(
          'Administratorga murojaat',
          'Contact the administrator',
          'Обращение к администратору',
          'services.contact-administrator.text',
        )
      : mode === 'refund'
        ? L(
            'Pulni qaytarishni so‘rash',
            'Ask for a refund',
            'Запросить возврат денег',
            'services.ask-for-refund.text',
          )
        : L(
            'Buyurtma bo‘yicha yordam',
            'Help with this order',
            'Помощь по заказу',
            'services.help-with-this-order.text',
          );
  return (
    <Sheet
      title={title}
      closeLabel={L('Yopish', 'Close', 'Закрыть', 'services.close-2.label')}
      onClose={onClose}
    >
      <div className="cr-sheet">
        {!v && !error && (
          <p className="muted">
            {L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'services.loading.text')}
          </p>
        )}
        {!v && error && (
          <div className="ad-fail" role="alert">
            <span>
              <b>
                {L(
                  'Ma’lumot olinmadi',
                  'Could not load',
                  'Не удалось загрузить',
                  'services.could-not-load.text',
                )}
              </b>
              <small>{error}</small>
            </span>
            <Button size="sm" variant="outline" onClick={() => void load()}>
              {L('Qayta urinish', 'Try again', 'Повторить', 'services.try-again-2.button')}
            </Button>
          </div>
        )}
        {v && <p className="cr-what">{v.title}</p>}
        {v?.open && <OpenCase c={v.open} busy={busy} error={error} send={send} />}
        {v && !v.open && !mode && (
          <>
            {v.money && <MoneyFacts v={v} />}
            <ul className="cr-acts">
              {kind === 'service' && (
                <Act
                  icon={<PencilLine size={20} aria-hidden="true" />}
                  title={L(
                    'Tuzatish so‘rash',
                    'Ask for changes',
                    'Попросить правки',
                    'services.ask-for-changes-2.aria',
                  )}
                  text={
                    onFix
                      ? L(
                          'Joyini belgilang va nimani o‘zgartirish kerakligini yozing.',
                          'Mark the place and say what to change.',
                          'Отметьте место и напишите, что изменить.',
                          'services.mark-place-say-what.text',
                        )
                      : L(
                          'Tayyor ish topshirilgach ochiladi.',
                          'Opens once the work is delivered.',
                          'Откроется, когда работа будет сдана.',
                          'services.opens-once-work-delivered.text',
                        )
                  }
                  onClick={onFix}
                />
              )}
              <Act
                icon={<ShieldQuestion size={20} aria-hidden="true" />}
                title={L(
                  'Administratorga murojaat',
                  'Contact the administrator',
                  'Обращение к администратору',
                  'services.contact-administrator.aria',
                )}
                text={L(
                  'Ijrochi bilan kelisholmasangiz: sababini va dalilini yuboring.',
                  'If you cannot agree with the specialist: send the reason and proof.',
                  'Если не удалось договориться с исполнителем: укажите причину и приложите доказательства.',
                  'services.if-cannot-agree-with.text',
                )}
                onClick={() => setMode('help')}
              />
              <Act
                icon={<Banknote size={20} aria-hidden="true" />}
                title={L(
                  'Pulni qaytarishni so‘rash',
                  'Ask for a refund',
                  'Запросить возврат денег',
                  'services.ask-for-refund.aria',
                )}
                text={
                  v.stop === 'unpaid'
                    ? canCancel
                      ? L(
                          'Bu buyurtmaga hali pul to‘lanmagan. Kerak bo‘lmasa, uni bekor qiling yoki tuzatish so‘rang.',
                          'Nothing has been paid yet. Cancel the order or ask for changes instead.',
                          'По этому заказу ещё не платили. Можно отменить заказ или попросить правки.',
                          'services.nothing-has-been-paid.text',
                        )
                      : L(
                          'Bu buyurtmaga hali pul to‘lanmagan. Tuzatish so‘rang yoki administratorga yozing.',
                          'Nothing has been paid yet. Ask for changes or contact the administrator.',
                          'По этому заказу ещё не платили. Попросите правки или напишите администратору.',
                          'services.nothing-has-been-paid-2.text',
                        )
                    : v.stop === 'late'
                      ? L(
                          'So‘rash muddati tugagan. Administratorga murojaat qiling.',
                          'The time to ask has passed. Contact the administrator.',
                          'Срок для запроса истёк. Обратитесь к администратору.',
                          'services.time-ask-has-passed.text',
                        )
                      : v.stop === 'none'
                        ? L(
                            'Qaytariladigan qoldiq yo‘q.',
                            'There is nothing left to refund.',
                            'Нет суммы для возврата.',
                            'services.there-nothing-left-refund.text',
                          )
                        : v.until
                          ? L(
                              '{date} gacha so‘rash mumkin.',
                              'You can ask until {date}.',
                              'Можно запросить до {date}.',
                              'services.can-ask-until.text',
                              { date: stamp(v.until) },
                            )
                          : L(
                              'To‘langan pulning hammasi yoki bir qismi.',
                              'All or part of what you paid.',
                              'Вся оплаченная сумма или её часть.',
                              'services.all-part-what-paid.text',
                            )
                }
                onClick={v.stop ? undefined : () => setMode('refund')}
              />
            </ul>
          </>
        )}
        {v && !v.open && mode && (
          <CaseForm
            v={v}
            type={mode}
            busy={busy}
            error={error}
            onBack={() => {
              setMode('');
              setError('');
            }}
            onSend={(input, files) =>
              void send(
                { op: 'open', kind, product, type: mode, ...input },
                files,
                L(
                  'Murojaat yuborildi.',
                  'Your request was sent.',
                  'Обращение отправлено.',
                  'services.request-was-sent.text',
                ),
              )
            }
          />
        )}
        {v && !mode && !!v.past.length && (
          <details className="svc-details">
            <summary>
              {L(
                'Oldingi murojaatlar',
                'Earlier requests',
                'Прошлые обращения',
                'services.earlier-requests.button',
              )}{' '}
              · {v.past.length}
            </summary>
            <ul className="cr-past">
              {v.past.map((c) => (
                <PastCase key={c.id} c={c} lang={lang} />
              ))}
            </ul>
          </details>
        )}
      </div>
    </Sheet>
  );
}
function Act({
  icon,
  title,
  text,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  onClick?: () => void;
}) {
  return (
    <li>
      <button type="button" disabled={!onClick} onClick={onClick}>
        {icon}
        <span>
          <b>{title}</b>
          <small>{text}</small>
        </span>
        {onClick && <ChevronRight size={18} aria-hidden="true" />}
      </button>
    </li>
  );
}
function MoneyFacts({ v }: { v: HelpView }) {
  const { lang } = useApp();
  const L = useL();
  const m = v.money!;
  return (
    <dl className="pw-facts">
      <div>
        <dt>{L('To‘langan', 'Paid', 'Оплачено', 'services.paid-2.label')}</dt>
        <dd>{money(m.received, lang)}</dd>
      </div>
      {m.returned > 0 && (
        <div>
          <dt>
            {L(
              'Avval qaytarilgan',
              'Already refunded',
              'Уже возвращено',
              'services.already-refunded.label',
            )}
          </dt>
          <dd>{money(m.returned, lang)}</dd>
        </div>
      )}
      {m.held > 0 && (
        <div>
          <dt>
            {L(
              'Qaytarish tasdiqlangan, hali o‘tkazilmagan',
              'Refund approved, not sent yet',
              'Возврат одобрен, ещё не переведён',
              'services.refund-approved-not-sent.label',
            )}
          </dt>
          <dd>{money(m.held, lang)}</dd>
        </div>
      )}
      <div>
        <dt>
          {L(
            'Qaytarish mumkin',
            'Can be refunded',
            'Можно вернуть',
            'services.can-be-refunded.label',
          )}
        </dt>
        <dd>{money(m.free, lang)}</dd>
      </div>
    </dl>
  );
}
/** Fayl tanlash: turi va hajmini server ham tekshiradi. */
export function Proofs({
  files,
  onChange,
  left = FILES,
}: {
  files: File[];
  onChange: (f: File[]) => void;
  left?: number;
}) {
  const L = useL();
  const { toast } = useApp();
  return (
    <div className="cr-file">
      {files.map((f, i) => (
        <span key={f.name + i}>
          <Paperclip size={15} aria-hidden="true" /> {f.name}
          <button
            type="button"
            className="ad-icon"
            aria-label={
              L('Olib tashlash', 'Remove', 'Убрать', 'services.remove-2.aria') + ': ' + f.name
            }
            onClick={() => onChange(files.filter((_, k) => k !== i))}
          >
            <X size={16} />
          </button>
        </span>
      ))}
      {files.length < left && (
        <label className="svc-attach-btn is-small">
          <Paperclip size={15} aria-hidden="true" />
          {L(
            'Dalil qo‘shish: rasm yoki PDF',
            'Add proof: image or PDF',
            'Добавить доказательство: фото или PDF',
            'services.add-proof-image-pdf.label',
          )}
          <input
            type="file"
            multiple
            accept={HELP_ACCEPT}
            onChange={(e) => {
              const add = Array.from(e.target.files || []);
              e.target.value = '';
              if (add.some((f) => f.size > FILE_MB * 1024 * 1024))
                toast(
                  L(
                    'Bitta fayl {mb} MB dan oshmasin.',
                    'Each file must be under {mb} MB.',
                    'Файл не должен превышать {mb} МБ.',
                    'services.each-file-must-be.message',
                    { mb: FILE_MB },
                  ),
                );
              onChange(
                [...files, ...add.filter((f) => f.size <= FILE_MB * 1024 * 1024)].slice(0, left),
              );
            }}
          />
        </label>
      )}
    </div>
  );
}
function CaseForm({
  v,
  type,
  busy,
  error,
  onSend,
  onBack,
}: {
  v: HelpView;
  type: 'help' | 'refund';
  busy: boolean;
  error: string;
  onSend: (input: Record<string, unknown>, files: File[]) => void;
  onBack: () => void;
}) {
  const { lang } = useApp();
  const L = useL();
  const topics = useTopics();
  const [topic, setTopic] = useState<HelpTopic>('quality');
  const [text, setText] = useState('');
  const free = v.money?.free || 0;
  const [sum, setSum] = useState(type === 'refund' ? sumStart(free) : '');
  const [files, setFiles] = useState<File[]>([]);
  const value = sumValue(sum);
  const over = toTiyin(value) > free;
  const bad = over || (type === 'refund' && value <= 0);
  return (
    <form
      className="fn-form"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSend({ topic, text: text.trim(), ...(value > 0 ? { sum: value } : {}) }, files);
      }}
    >
      <button type="button" className="ask-back" onClick={onBack}>
        <ArrowLeft size={16} aria-hidden="true" />{' '}
        {L('Orqaga', 'Back', 'Назад', 'services.back-2.button')}
      </button>
      {type === 'refund' && <MoneyFacts v={v} />}
      <label className="ad-field">
        {L('Sababi', 'Reason', 'Причина', 'services.reason.label')}
        <select
          className="input"
          value={topic}
          onChange={(e) => setTopic(e.target.value as HelpTopic)}
        >
          {HELP_TOPICS.map((t) => (
            <option key={t} value={t}>
              {topics[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="ad-field">
        {L('Nima bo‘ldi?', 'What happened?', 'Что случилось?', 'services.what-happened.label')}
        <textarea
          className="input"
          rows={4}
          required
          minLength={3}
          maxLength={1500}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <small>
          {L(
            'Karta raqamini yozmang.',
            'Do not write your card number.',
            'Не указывайте номер карты.',
            'services.do-not-write-card.text',
          )}
        </small>
      </label>
      {free > 0 && (
        <label className="ad-field">
          {type === 'refund'
            ? L(
                'Qancha qaytarilsin? (so‘m)',
                'How much to refund? (so‘m)',
                'Сколько вернуть? (сум)',
                'services.how-much-refund-som.label',
              )
            : L(
                'Bahsli summa (so‘m, ixtiyoriy)',
                'Disputed amount (so‘m, optional)',
                'Спорная сумма (сум, необязательно)',
                'services.disputed-amount-som-optional.label',
              )}
          <input
            className="input"
            inputMode="decimal"
            value={sum}
            aria-invalid={over || undefined}
            onChange={(e) => setSum(sumInput(e.target.value))}
          />
          <small>
            {L('Ko‘pi bilan {sum}.', 'Up to {sum}.', 'Не больше {sum}.', 'services.up.text', {
              sum: money(free, lang),
            })}{' '}
            {type === 'help' &&
              L(
                'Qaror chiqquncha faqat shu qismi ijrochiga berilmaydi.',
                'Only this part is held back from the specialist until a decision.',
                'До решения исполнителю не выплачивается только эта часть.',
                'services.only-this-part-held.text',
              )}
          </small>
        </label>
      )}
      <Proofs files={files} onChange={setFiles} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="ad-actions">
        <Button type="submit" disabled={busy || bad || text.trim().length < 3}>
          {busy
            ? L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'services.sending-4.button')
            : type === 'refund'
              ? L(
                  'So‘rovni yuborish',
                  'Send the request',
                  'Отправить запрос',
                  'services.send-request-2.button',
                )
              : L('Murojaatni yuborish', 'Send', 'Отправить обращение', 'services.send.button')}
        </Button>
      </div>
    </form>
  );
}
function Thread({ c }: { c: CaseView }) {
  const L = useL();
  return (
    <ul className="pw-thread">
      <li>
        <small>
          {L('Siz', 'You', 'Вы', 'services.you-2.text')} · {stamp(c.at)}
        </small>
        {c.text}
      </li>
      {c.thread.map((m, i) => (
        <li key={i} className={m.by === 'admin' ? 'is-admin' : ''}>
          <small>
            {m.by === 'admin'
              ? L(
                  'Administrator',
                  'Administrator',
                  'Администратор',
                  'services.administrator-2.text',
                )
              : L('Siz', 'You', 'Вы', 'services.you-3.text')}{' '}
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
              'services.administrators-decision.text',
            )}
            {c.decidedAt ? ' · ' + stamp(c.decidedAt) : ''}
          </small>
          {c.answer}
        </li>
      )}
    </ul>
  );
}
const proofUrl = (c: CaseView, id: string) =>
  `/api/order-care?case=${encodeURIComponent(c.id)}&file=${encodeURIComponent(id)}`;
function CaseFiles({ c }: { c: CaseView }) {
  return c.files.length ? (
    <ul className="cr-proofs">
      {c.files.map((f) => (
        <li key={f.id}>
          <a href={proofUrl(c, f.id)} target="_blank" rel="noreferrer">
            <Paperclip size={14} aria-hidden="true" /> {f.name}
          </a>
        </li>
      ))}
    </ul>
  ) : null;
}
function OpenCase({
  c,
  busy,
  error,
  send,
}: {
  c: CaseView;
  busy: boolean;
  error: string;
  send: (input: Record<string, unknown>, files: File[], done: string) => Promise<boolean>;
}) {
  const { lang } = useApp();
  const L = useL();
  const topics = useTopics();
  const say = useCaseText();
  const [text, setText] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const mine = c.waits === 'buyer';
  return (
    <>
      <div className={'pw-state' + (mine ? ' is-ask' : '')} role="status">
        <span>
          <b>
            {c.type === 'refund'
              ? L(
                  'Pul qaytarish so‘rovi',
                  'Refund request',
                  'Запрос на возврат',
                  'services.refund-request-2.text',
                )
              : L('Murojaat', 'Request', 'Обращение', 'services.request-2.text')}
            {' · '}
            {topics[c.topic]}
          </b>
          <small>{say(c)}</small>
          {c.amount > 0 && (
            <small>
              {L('Summa', 'Amount', 'Сумма', 'services.amount.text')}: {money(c.amount, lang)}
            </small>
          )}
        </span>
      </div>
      <Thread c={c} />
      <CaseFiles c={c} />
      <form
        className="fn-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await send(
              { op: 'reply', id: c.id, text: text.trim() },
              files,
              L('Yuborildi.', 'Sent.', 'Отправлено.', 'services.sent.text'),
            )
          ) {
            setText('');
            setFiles([]);
          }
        }}
      >
        <label className="ad-field">
          {mine
            ? L('Javobingiz', 'Your answer', 'Ваш ответ', 'services.answer.label')
            : L('Qo‘shimcha yozish', 'Add something', 'Дополнить', 'services.add-something.label')}
          <textarea
            className="input"
            rows={3}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Proofs files={files} onChange={setFiles} left={Math.max(0, FILES - c.files.length)} />
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="ad-actions">
          <Button
            type="submit"
            variant={mine ? 'default' : 'outline'}
            disabled={busy || text.trim().length < 3}
          >
            {L('Yuborish', 'Send', 'Отправить', 'services.send-2.button')}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            onClick={() => {
              if (
                window.confirm(
                  L(
                    'Murojaatni qaytarib olasizmi?',
                    'Withdraw this request?',
                    'Отозвать обращение?',
                    'services.withdraw-this-request.message',
                  ),
                )
              )
                void send(
                  { op: 'drop', id: c.id },
                  [],
                  L(
                    'Murojaat qaytarib olindi.',
                    'Request withdrawn.',
                    'Обращение отозвано.',
                    'services.request-withdrawn.text',
                  ),
                );
            }}
          >
            {L(
              'Murojaatni qaytarib olish',
              'Withdraw',
              'Отозвать обращение',
              'services.withdraw.button',
            )}
          </Button>
        </div>
      </form>
    </>
  );
}
function PastCase({ c, lang }: { c: CaseView; lang: 'uz' | 'en' | 'ru' }) {
  const L = useL();
  const topics = useTopics();
  const say = useCaseText();
  return (
    <li>
      <b>
        {c.type === 'refund'
          ? L(
              'Pul qaytarish so‘rovi',
              'Refund request',
              'Запрос на возврат',
              'services.refund-request-3.text',
            )
          : L('Murojaat', 'Request', 'Обращение', 'services.request-3.text')}{' '}
        · {topics[c.topic]}
      </b>
      <p>
        {say(c)}
        {c.refund && ` ${money(c.refund.amount, lang)} · ${stamp(c.refund.at)}`}
      </p>
      <Thread c={c} />
      <CaseFiles c={c} />
    </li>
  );
}
