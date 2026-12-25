'use client';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { MapPin, Paperclip, RotateCcw, X } from 'lucide-react';
import { Button } from '../ui/button';
import { Sheet } from '../admin/kit';
import { useL } from '../courses/parts';
import { useApp } from '../provider';
import { dayText } from '@/lib/points';
import type { FixMark, ServiceOrder, WorkSeen } from '@/lib/services';

/* 👁 16.1-1: himoyalangan namuna oynasi. Sahifalar — serverda suv belgisi bosilgan rasmlar; asl fayl, uning manzili
   va qolgan sahifalar brauzerga kelmaydi. Shu oynaning o'zida joyni belgilab tuzatish so'raladi. */
export const pageUrl = (o: string, n: number, p: number) =>
  `/api/order-care?o=${encodeURIComponent(o)}&v=${n}&p=${p}`;
export type Spot = { page?: number; x?: number; y?: number };

/** Bitta sahifa. Ochilmasa — bo'sh joy emas, sababi va «Qayta urinish». */
export function SamplePage({
  src,
  w,
  h,
  no,
  pins = [],
  spot,
  onSpot,
}: {
  src: string;
  w: number;
  h: number;
  no: number;
  pins?: { x: number; y: number; no: number }[];
  spot?: Spot;
  onSpot?: (s: Spot) => void;
}) {
  const L = useL();
  const [bad, setBad] = useState(0);
  const name = L('{n}-sahifa', 'Page {n}', 'Страница {n}', 'services.page.text', { n: no + 1 });
  const here = spot?.page === no;
  if (bad % 2)
    return (
      <div className="cr-page is-bad" role="alert">
        <p>
          {L(
            'Sahifa ochilmadi. Yangi versiya chiqqan bo‘lishi mumkin.',
            'The page did not open. A new version may have been sent.',
            'Страница не открылась. Возможно, появилась новая версия.',
            'services.page-did-not-open.text',
          )}
        </p>
        <Button size="sm" variant="outline" onClick={() => setBad(bad + 1)}>
          <RotateCcw size={15} aria-hidden="true" />
          {L('Qayta urinish', 'Try again', 'Повторить', 'services.try-again.button')}
        </Button>
      </div>
    );
  return (
    <figure className={'cr-page' + (onSpot ? ' is-pick' : '') + (here ? ' is-here' : '')}>
      <div className="cr-paper">
        <img
          src={src + (bad ? '&r=' + bad : '')}
          width={w}
          height={h}
          alt={name}
          loading={no ? 'lazy' : 'eager'}
          draggable={false}
          onError={() => setBad(bad + 1)}
          onClick={
            onSpot &&
            ((e) => {
              const r = e.currentTarget.getBoundingClientRect();
              onSpot({
                page: no,
                x: Math.round(((e.clientX - r.left) / r.width) * 1000) / 10,
                y: Math.round(((e.clientY - r.top) / r.height) * 1000) / 10,
              });
            })
          }
        />
        {pins.map((p) => (
          <span key={p.no} className="cr-pin" style={{ left: p.x + '%', top: p.y + '%' }}>
            {p.no}
          </span>
        ))}
        {here && spot.x !== undefined && (
          <span className="cr-pin is-new" style={{ left: spot.x + '%', top: spot.y + '%' }}>
            <MapPin size={16} aria-hidden="true" />
          </span>
        )}
      </div>
      <figcaption>
        {name}
        {onSpot && (
          <button type="button" className="sm-link" onClick={() => onSpot({ page: no })}>
            {here
              ? L('Belgilandi', 'Marked', 'Отмечено', 'services.marked.button')
              : L(
                  'Shu sahifani belgilash',
                  'Mark this page',
                  'Отметить эту страницу',
                  'services.mark-this-page.button',
                )}
          </button>
        )}
      </figcaption>
    </figure>
  );
}
/** Belgilangan nuqtalar: shu versiyaning shu sahifasidagilar. */
export const pinsOf = (marks: FixMark[] | undefined, n: number, page: number) =>
  (marks || []).flatMap((m, i) =>
    m.n === n && m.page === page && m.x !== undefined && m.y !== undefined
      ? [{ x: m.x, y: m.y, no: i + 1 }]
      : [],
  );

export type FixAsk = {
  text: string;
  mark: { n: number; where?: string } & Spot;
  file: File | null;
};
/** Mijoz oynasi: ko'rish va (kerak bo'lsa) tuzatish so'rash. */
export function WorkViewer({
  order: o,
  work: w,
  fixing,
  busy,
  accept,
  onFixing,
  onSend,
  onClose,
}: {
  order: ServiceOrder;
  work: WorkSeen;
  fixing: boolean;
  busy: boolean;
  accept: string;
  /** undefined — hozir tuzatish so'rab bo'lmaydi */
  onFixing?: (on: boolean) => void;
  onSend: (v: FixAsk) => void;
  onClose: () => void;
}) {
  const L = useL();
  const { lang } = useApp();
  const [spot, setSpot] = useState<Spot>({});
  const [where, setWhere] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const hint = useId();
  useEffect(() => {
    if (fixing) form.current?.querySelector('textarea')?.focus({ preventScroll: true });
  }, [fixing]);
  const left = (o.fixes || 0) - (o.fixUsed || 0);
  const paidFix = o.fixes !== undefined && left <= 0;
  const send = (e: FormEvent) => {
    e.preventDefault();
    onSend({
      text: text.trim(),
      mark: { n: w.n, ...spot, ...(where.trim() ? { where: where.trim() } : {}) },
      file,
    });
  };
  return (
    <Sheet
      wide
      title={
        fixing
          ? L(
              'Tuzatish so‘rash',
              'Ask for changes',
              'Попросить правки',
              'services.ask-for-changes.aria',
            )
          : L('Namuna', 'Preview', 'Образец', 'services.preview.aria')
      }
      closeLabel={L('Yopish', 'Close', 'Закрыть', 'services.close.label')}
      onClose={onClose}
    >
      <div className="cr-view">
        {!!w.pages.length && (
          <p className="pw-note">
            {L(
              '{n}-versiya. Bu himoyalangan namuna: sahifalar serverda tayyorlangan, asl fayl to‘lovdan keyin ochiladi.',
              'Version {n}. This is a protected preview made on the server; the original opens after payment.',
              'Версия {n}. Это защищённый образец, подготовленный на сервере; оригинал откроется после оплаты.',
              'services.version-this-protected-preview.text',
              { n: w.n },
            )}
            {w.total > w.pages.length &&
              ' ' +
                L(
                  'Jami {total} sahifadan {n} tasi ko‘rsatilgan.',
                  '{n} of {total} pages are shown.',
                  'Показано {n} из {total} страниц.',
                  'services.pages-shown.text',
                  { n: w.pages.length, total: w.total },
                )}
          </p>
        )}
        {fixing && !!w.pages.length && (
          <p className="cr-hint" id={hint}>
            <MapPin size={16} aria-hidden="true" />
            {L(
              'Tuzatish kerak bo‘lgan joyni rasm ustida bosing.',
              'Tap the place that needs changing.',
              'Нажмите на место, которое нужно исправить.',
              'services.tap-place-that-needs.text',
            )}
          </p>
        )}
        <div className="cr-pages">
          {w.pages.map((p, i) => (
            <SamplePage
              key={w.n + '-' + i}
              src={pageUrl(o.uk + '/' + o.id, w.n, i)}
              w={p.w}
              h={p.h}
              no={i}
              pins={pinsOf(o.marks, w.n, i)}
              spot={spot}
              onSpot={fixing ? setSpot : undefined}
            />
          ))}
        </div>
        {!w.pages.length && !fixing && (
          <p className="pw-note">
            {L(
              'Bu ishning namunasi yo‘q. Administratordan so‘rang.',
              'This work has no preview. Ask the administrator.',
              'У этой работы нет образца. Обратитесь к администратору.',
              'services.this-work-has-no.text',
            )}
          </p>
        )}
        {fixing ? (
          <form className="cr-fix" ref={form} onSubmit={send}>
            <p className="cr-spot" role="status">
              <b>{L('Joyi', 'Place', 'Место', 'services.place.text')}:</b>{' '}
              {spot.page === undefined
                ? L('butun ish', 'the whole work', 'вся работа', 'services.whole-work.text')
                : L('{n}-sahifa', 'Page {n}', 'Страница {n}', 'services.page-2.text', {
                    n: spot.page + 1,
                  }) +
                  (spot.x !== undefined
                    ? L(
                        ', belgilangan nuqta',
                        ', marked point',
                        ', отмеченная точка',
                        'services.marked-point.text',
                      )
                    : '')}
              {spot.page !== undefined && (
                <button type="button" className="sm-link" onClick={() => setSpot({})}>
                  {L('Olib tashlash', 'Clear', 'Убрать', 'services.clear.button')}
                </button>
              )}
            </p>
            {!w.pages.length && (
              <label className="ad-field">
                {L('Qaysi joyi?', 'Which part?', 'Какое место?', 'services.which-part.label')}
                <input
                  className="input"
                  maxLength={160}
                  value={where}
                  onChange={(e) => setWhere(e.target.value)}
                  placeholder={L(
                    'Masalan: 3-sahifa, ikkinchi jadval',
                    'For example: page 3, second table',
                    'Например: страница 3, вторая таблица',
                    'services.for-example-page-3.placeholder',
                  )}
                />
              </label>
            )}
            <label className="ad-field">
              {L(
                'Nimani tuzatish kerak?',
                'What should change?',
                'Что исправить?',
                'services.what-should-change.label',
              )}
              <textarea
                className="input"
                rows={3}
                required
                minLength={3}
                maxLength={1000}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <div className="cr-file">
              {file ? (
                <span>
                  <Paperclip size={15} aria-hidden="true" /> {file.name}
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label={L(
                      'Faylni olib tashlash',
                      'Remove the file',
                      'Убрать файл',
                      'services.remove-file.aria',
                    )}
                    onClick={() => setFile(null)}
                  >
                    <X size={16} />
                  </button>
                </span>
              ) : (
                <label className="svc-attach-btn is-small">
                  <Paperclip size={15} aria-hidden="true" />
                  {L(
                    'Fayl qo‘shish (ixtiyoriy)',
                    'Add a file (optional)',
                    'Добавить файл (необязательно)',
                    'services.add-file-optional.label',
                  )}
                  <input
                    type="file"
                    accept={accept}
                    onChange={(e) => {
                      setFile(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                </label>
              )}
            </div>
            <ul className="cr-terms">
              {o.fixes !== undefined && (
                <li>
                  {paidFix
                    ? L(
                        'Bepul tuzatishlar tugagan. Avval narxini aytamiz, siz rozi bo‘lsangiz ish boshlanadi.',
                        'The free revisions are used up. We will name the price first; work starts only if you agree.',
                        'Бесплатные правки закончились. Сначала назовём цену, работа начнётся только с вашего согласия.',
                        'services.free-revisions-used-up.text',
                      )
                    : L(
                        'Bepul tuzatish: {n} ta qoldi, shundan bittasi ishlatiladi.',
                        'Free revisions left: {n}. This one uses one of them.',
                        'Осталось бесплатных правок: {n}. Будет использована одна.',
                        'services.free-revisions-left-this.text',
                        { n: left },
                      )}
                </li>
              )}
              {!paidFix && o.fixDay && (
                <li>
                  {L('Yangi muddat', 'New deadline', 'Новый срок', 'services.new-deadline.text')}:{' '}
                  <b>{dayText(o.fixDay, lang)}</b>
                </li>
              )}
            </ul>
            <div className="ad-actions">
              <Button type="submit" disabled={busy || text.trim().length < 3}>
                {busy
                  ? L('Yuborilmoqda…', 'Sending…', 'Отправка…', 'services.sending-3.button')
                  : L(
                      'Tuzatishni yuborish',
                      'Send the request',
                      'Отправить правку',
                      'services.send-request.button',
                    )}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => onFixing?.(false)}
              >
                {L('Orqaga', 'Back', 'Назад', 'services.back.button')}
              </Button>
            </div>
          </form>
        ) : (
          onFixing && (
            <div className="ad-actions">
              <Button variant="outline" onClick={() => onFixing(true)}>
                {L(
                  'Tuzatish so‘rash',
                  'Ask for changes',
                  'Попросить правки',
                  'services.ask-for-changes-2.button',
                )}
              </Button>
            </div>
          )
        )}
      </div>
    </Sheet>
  );
}
