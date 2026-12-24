'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { dueText, tr } from '@/lib/points';
import type { PremiumInfo } from '@/lib/library';
import { isPlayApp } from '@/lib/play-app';
import { CLOSED_TEXT, isClosed } from '@/lib/student-limits';
import { LOOKS, lookOf } from '@/lib/premium-look';
import { PremiumSubscribe } from './premium-subscribe';
import { Emo } from './emo';
import type { Vars } from '@/lib/cms/runtime';
import { PremiumPerks, untilDate, usePremium } from './premium';

/** «💎 Obuna bo'lish» oynasi: nimalar ochiladi, narx va qanday to'lash. */
export function PremiumOffer({
  info,
  onClose,
}: {
  info: PremiumInfo | null | undefined;
  onClose: () => void;
}) {
  const { lang, data } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const signedIn = !!data?.user;
  // Play Market ilovasida narx va to'lov yo'riqnomasi ko'rsatilmaydi (Google qoidasi) — lib/play-app.ts
  const [play, setPlay] = useState(false);
  useEffect(() => setPlay(isPlayApp()), []);
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className="panel premium-offer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="premium-h"
      >
        <button
          ref={closeRef}
          type="button"
          className="av-close"
          aria-label={L('Yopish', 'Close', 'Закрыть', 'premium.close-2.aria')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <span className="premium-offer-crown" aria-hidden="true">
          💎
        </span>
        <h2 id="premium-h">
          {L(
            'Obuna bilan ko‘proq imkoniyat',
            'More with Premium',
            'Больше с подпиской',
            'premium.more-with-premium.title',
          )}
        </h2>
        <PremiumPerks />
        {signedIn && isClosed(data?.user, 'premium') ? (
          <p className="premium-offer-how" role="status">
            🔒 {L(CLOSED_TEXT.uz, CLOSED_TEXT.en, CLOSED_TEXT.ru, 'status.feature-closed.text')}
          </p>
        ) : signedIn && !play ? (
          <div className="premium-plans">
            <PremiumSubscribe />
          </div>
        ) : signedIn ? (
          <p className="premium-offer-how">
            {L(
              'Obuna saytda (www.tadbirkorlik-asoslari.uz) ochiladi. Ochilgach, shu hisob bilan ilovada ham ishlaydi.',
              'Premium is bought on the website (www.tadbirkorlik-asoslari.uz). Then it works in the app with this account too.',
              'Подписка оформляется на сайте (www.tadbirkorlik-asoslari.uz). Затем работает и в приложении с этим аккаунтом.',
              'premium.premium-bought-on-website.text',
            )}
          </p>
        ) : (
          play && (
            <p className="premium-offer-how">
              {L(
                'Bu imkoniyatlar obunachilar uchun. Obunangiz bo‘lsa, shu hisob bilan kirganingizda hammasi o‘zi ochiladi.',
                'These features are for subscribers. If you have Premium, everything opens once you sign in with that account.',
                'Эти возможности доступны подписчикам. Если у вас есть подписка, всё откроется после входа в этот аккаунт.',
                'premium.these-features-for-subscribers.text',
              )}
            </p>
          )
        )}
        <div className="premium-offer-actions">
          {!signedIn && (
            <Button
              onClick={() => {
                onClose();
                location.hash = 'login';
              }}
            >
              {L('Kirish', 'Sign in', 'Войти', 'premium.sign-in.button')}
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            {L('Yopish', 'Close', 'Закрыть', 'premium.close.button')}
          </Button>
        </div>
      </section>
    </div>,
    document.body,
  );
}

/** 💎 Profil sahifasidagi Premium kartasi: obunachi — bezagini tanlaydi (5 xil); obunasi yo'q — taklif. */
export function PremiumCard({
  name,
  premium,
  reload,
}: { name: string } & ReturnType<typeof usePremium>) {
  const { lang, call, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [offer, setOffer] = useState(false);
  const [busy, setBusy] = useState('');
  if (!premium || premium.state.staff) return null;
  const st = premium.state;
  return (
    <section className="panel profile-card premium-card" aria-labelledby="premium-card-h">
      <h2 id="premium-card-h">
        <Emo e="💎" /> Premium{' '}
        {st.active && st.until ? (
          <small className="muted">
            ·{' '}
            {L('{date} gacha', 'until {date}', 'до {date}', 'premium.until-2.text', {
              date: dueText(st.until, lang, Date.now()).date,
            })}
          </small>
        ) : null}
      </h2>
      {st.active ? (
        <>
          <p className="muted">
            {L(
              'Profil bezagini tanlang — reytingda ismingiz shunday ko‘rinadi.',
              'Pick your profile style — this is how your name looks in the leaderboard.',
              'Выберите оформление — так ваше имя выглядит в рейтинге.',
              'premium.pick-profile-style-this.text',
            )}
          </p>
          <ul className="pm-looks ranking-list rk-list" role="radiogroup">
            {LOOKS.map((l) => {
              const on = lookOf(st.look).id === l.id;
              return (
                <li key={l.id} className={'rk-row pm pm-' + l.id + (on ? ' is-on' : '')}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={!!busy}
                    onClick={async () => {
                      setBusy(l.id);
                      try {
                        await call('premiumLook', { look: l.id });
                        await reload();
                        toast(
                          L(
                            '💎 Bezak saqlandi',
                            '💎 Style saved',
                            '💎 Оформление сохранено',
                            'premium.style-saved.message',
                          ),
                        );
                      } catch (e) {
                        toast((e as Error).message);
                      } finally {
                        setBusy('');
                      }
                    }}
                  >
                    <span className="rk-who">
                      <b>
                        <span className="rk-name">{name}</span>
                        <span className="pm-chip">{l.icon}</span>
                      </b>
                      <small>
                        {tr(lang, ...l.name)} — {tr(lang, ...l.text)}
                      </small>
                    </span>
                    <span className="pm-look-check" aria-hidden="true">
                      {on ? '✓' : ''}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <>
          <p>
            {L(
              'Obuna bo‘lganlarga quyidagilar ochiladi:',
              'Premium opens the following:',
              'С подпиской открывается:',
              'premium.premium-opens-following.text',
            )}
          </p>
          <PremiumPerks />
          <Button onClick={() => setOffer(true)}>
            💎{' '}
            {L('Obuna bo‘lish', 'Get Premium', 'Оформить подписку', 'premium.get-premium.button')}
          </Button>
        </>
      )}
      {offer && <PremiumOffer info={premium.info} onClose={() => setOffer(false)} />}
    </section>
  );
}

/** 💎 Obunachining imkoniyatlari: har biri qayerda ochilishi bilan (chap menyudagi «Imkoniyatlarim»). */
export function PremiumMine({
  until,
  onClose,
  onExtend,
}: {
  until: number;
  onClose: () => void;
  onExtend: () => void;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className="panel premium-offer premium-mine"
        role="dialog"
        aria-modal="true"
        aria-labelledby="premium-mine-h"
      >
        <button
          ref={closeRef}
          type="button"
          className="av-close"
          aria-label={L('Yopish', 'Close', 'Закрыть', 'premium.close-3.aria')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          loading="lazy"
          decoding="async"
          className="premium-mine-badge"
          src="/premium-belgi.webp"
          alt=""
          width={64}
          height={64}
        />
        <h2 id="premium-mine-h">
          {L(
            'Premium imkoniyatlaringiz',
            'Your Premium perks',
            'Ваши возможности Premium',
            'premium.premium-perks.title',
          )}
        </h2>
        {until > 0 && (
          <p className="muted">
            {L(
              'Obunangiz {date} gacha amal qiladi.',
              'Your Premium is active until {date}.',
              'Подписка действует до {date}.',
              'premium.premium-active-until.text',
              { date: untilDate(until) },
            )}
          </p>
        )}
        <PremiumPerks links onGo={onClose} />
        <div className="premium-offer-actions">
          <Button variant="outline" onClick={onExtend}>
            💎{' '}
            {L(
              'Obunani uzaytirish',
              'Extend Premium',
              'Продлить подписку',
              'premium.extend-premium.button',
            )}
          </Button>
          <Button onClick={onClose}>
            {L('Yopish', 'Close', 'Закрыть', 'premium.close-2.button')}
          </Button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
