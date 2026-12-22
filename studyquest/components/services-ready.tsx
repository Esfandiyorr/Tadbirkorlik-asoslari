'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import { serviceKind } from '@/lib/services';
import { isPlayApp } from '@/lib/play-app';
import type { Vars } from '@/lib/cms/runtime';

/* 🎉 «Xizmatingiz tayyor bo'ldi»: natijasi yuborilgan buyurtma bor ekan — saytga har kirganda (har seansda bir
   marta) katta oyna chiqadi. Buyurtmachi ishni qabul qilsa (yakunlansa) yoki administrator buyurtmani o'chirsa —
   ro'yxat bo'shaydi va oyna chiqmaydi. Ma'lumot: asosiy sahifa holatidagi servicesReady (lib/server/services.ts). */

const KEY = 'sq-svc-ready';
const seenIds = () => {
  try {
    return (sessionStorage.getItem(KEY) || '').split(',').filter(Boolean);
  } catch {
    return [];
  }
};
const remember = (ids: string[]) => {
  try {
    sessionStorage.setItem(KEY, [...new Set([...seenIds(), ...ids])].join(','));
  } catch {}
};

export function ServicesReadyPopup() {
  const { data, lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const ready = data?.servicesReady || [];
  const ids = ready.map((r) => r.id);
  const key = ids.join(',');
  // brauzerda aniqlanadi: shu seansda ko'rilganlar, Play Market ilovasi (u yerda pullik xizmatlar yo'q), manzil
  const [seen, setSeen] = useState<string[] | null>(null),
    [play, setPlay] = useState(false),
    [hash, setHash] = useState('');
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setSeen(seenIds());
    setPlay(isPlayApp());
    const sync = () => setHash(location.hash);
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const onServices = hash.startsWith('#services');
  // «Pullik xizmatlar» sahifasining o'zida bo'lsa — ishni ko'rib turibdi, shu seansda qayta chiqmaydi
  useEffect(() => {
    if (!key || !onServices) return;
    remember(key.split(','));
    setSeen(seenIds());
  }, [key, onServices]);
  const show = seen !== null && !play && !onServices && ids.some((id) => !seen.includes(id));
  const close = () => {
    remember(ids);
    setSeen(seenIds());
  };
  useEffect(() => {
    if (!show) return;
    okRef.current?.focus();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      remember(key.split(','));
      setSeen(seenIds());
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [show, key]);
  if (!show) return null;
  const paid = ready.every((r) => r.paid);
  const many = ready.length > 1;
  return createPortal(
    <div className="modal-backdrop news-pop-backdrop svc-ready-backdrop">
      <section
        className="news-pop svc-ready-pop"
        role="dialog"
        aria-modal="true"
        aria-labelledby="svc-ready-h"
        aria-describedby="svc-ready-t"
      >
        <header>
          <span className="news-pop-kicker">
            <i className="news-ping" aria-hidden="true" />
            💼{' '}
            {L(
              'PULLIK XIZMATLAR',
              'PAID SERVICES',
              'ПЛАТНЫЕ УСЛУГИ',
              'services.paid-services.text',
            )}
            {many && <em>{ready.length}</em>}
          </span>
          <button
            type="button"
            className="news-pop-x"
            aria-label={L('Yopish', 'Close', 'Закрыть', 'services.close-3.aria')}
            title={L('Yopish', 'Close', 'Закрыть', 'services.close-4.aria')}
            onClick={close}
          >
            <X size={20} />
          </button>
        </header>
        <div className="news-pop-live-ic" aria-hidden="true">
          🎉
        </div>
        <h2 id="svc-ready-h">
          {many
            ? L(
                '{count} ta xizmatingiz tayyor bo‘ldi!',
                '{count} of your orders are ready!',
                'Готово заказов: {count}!',
                'services.orders-ready.title',
                { count: ready.length },
              )
            : L(
                'Sizning xizmatingiz tayyor bo‘ldi!',
                'Your order is ready!',
                'Ваш заказ готов!',
                'services.order-ready.title',
              )}
        </h2>
        <ul className="svc-ready-list">
          {ready.map((r) => (
            <li key={r.id}>
              <span aria-hidden="true">{serviceKind(r.kind)?.icon || '📦'}</span>
              <b>{r.title}</b>
              {r.paid && (
                <small>
                  ✅{' '}
                  {L(
                    'to‘lov qabul qilingan',
                    'payment accepted',
                    'оплата принята',
                    'services.payment-accepted-2.text',
                  )}
                </small>
              )}
            </li>
          ))}
        </ul>
        <p id="svc-ready-t" className="news-pop-text">
          {paid
            ? L(
                'To‘lovingiz qabul qilingan — tayyor fayllarni yuklab oling va hammasi to‘g‘ri bo‘lsa «Qabul qilish»ni bosing.',
                'Your payment is accepted — download the finished files and press “Accept” if everything is right.',
                'Оплата принята — скачайте готовые файлы и, если всё верно, нажмите «Принять».',
                'services.payment-accepted-download-finished.text',
              )
            : L(
                'Ishni ko‘rib chiqing: hammasi to‘g‘ri bo‘lsa — to‘lov qilib, «Qabul qilish»ni bosing. Tuzatish kerak bo‘lsa — «Tuzatish kerak»ni bosing.',
                'Check the work: if everything is right, pay and press “Accept”. If something needs fixing, press “Needs changes”.',
                'Проверьте работу: если всё верно — оплатите и нажмите «Принять». Если нужно исправить — нажмите «Нужны исправления».',
                'services.check-work-if-everything.text',
              )}
        </p>
        <div className="news-pop-actions">
          <button
            ref={okRef}
            type="button"
            className="news-pop-ok"
            onClick={() => {
              close();
              location.hash = 'services/mine';
            }}
          >
            📥{' '}
            {L('Ishni ko‘rish', 'View the work', 'Посмотреть работу', 'services.view-work.button')}{' '}
            →
          </button>
          <button type="button" className="news-pop-link" onClick={close}>
            {L('Keyinroq', 'Later', 'Позже', 'services.later-3.button')}
          </button>
        </div>
        <small className="news-pop-hint">
          {L(
            'Bu oyna ishni qabul qilmaguningizcha saytga har kirganingizda chiqadi.',
            'This window appears each time you open the site until you accept the work.',
            'Это окно появляется при каждом входе на сайт, пока вы не примете работу.',
            'services.this-window-appears-each.text',
          )}
        </small>
      </section>
    </div>,
    document.body,
  );
}
