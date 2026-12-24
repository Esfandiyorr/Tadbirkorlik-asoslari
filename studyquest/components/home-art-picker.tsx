'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { useApp } from './provider';
import { OfflineSaved, useSkin } from './skin';
import { tr } from '@/lib/points';
import { heroChoices, heroKey, resolveHero, type Illustration } from '@/lib/illustrations';
import { heroName, useHeroItems } from './home-art';

/** Rasm tanlash oynasi (neytral va administrator qo'shgan rasmlar ham shu yerda). */
export function HeroDialog({
  current,
  onPick,
  onClose,
}: {
  current: Illustration;
  onPick: (x: Illustration) => void;
  onClose: () => void;
}) {
  const { lang } = useApp();
  const ref = useRef<HTMLDialogElement | null>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="dh-dialog"
      aria-labelledby="dh-dialog-title"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <header>
        <h2 id="dh-dialog-title">
          {tr(
            lang,
            'Bosh sahifa rasmi',
            'Home picture',
            'Картинка главной',
            'home.home-picture.title',
          )}
        </h2>
        <button
          type="button"
          className="dh-hint-close"
          aria-label={tr(lang, 'Yopish', 'Close', 'Закрыть', 'home.close.aria')}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <HeroOptions current={current} onPick={onPick} />
    </dialog>
  );
}

/** Rasm variantlari (oyna va «Kabinet → Sozlamalar → Bosh sahifa rasmi» uchun bitta komponent). */
export function HeroOptions({
  current,
  onPick,
  busy = false,
}: {
  current: Illustration | undefined;
  onPick: (x: Illustration) => void;
  busy?: boolean;
}) {
  const { lang } = useApp();
  const { def, view } = useSkin();
  const items = heroChoices(useHeroItems(view?.art?.items), def?.key || '');
  return (
    <div
      className="hero-options"
      role="radiogroup"
      aria-label={tr(
        lang,
        'Bosh sahifa rasmi',
        'Home picture',
        'Картинка главной',
        'home.home-picture.aria',
      )}
    >
      {items.map((x) => {
        const on = current?.id === x.id;
        return (
          <button
            type="button"
            role="radio"
            aria-checked={on}
            key={x.id}
            disabled={busy}
            className={'hero-option' + (on ? ' on' : '')}
            onClick={() => onPick(x)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={x.thumb}
              alt=""
              width={160}
              height={Math.round((160 * x.h) / x.w)}
              loading="lazy"
              decoding="async"
            />
            <span>
              {heroName(x, lang)}
              {on && <Check size={16} aria-hidden="true" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Kabinet → Sozlamalar → Bosh sahifa rasmi (Daftar qo'llangan bo'lsa). */
export function HomeArtSettings() {
  const { data, lang, toast } = useApp();
  const { def, hero, view, preview, saveHero } = useSkin();
  const [busy, setBusy] = useState(false);
  const skin = def?.key || '';
  if (!view?.open || preview || view.skin !== skin || !view.art) return null;
  const current = resolveHero(
    view.art.items,
    skin,
    hero,
    data?.user?.id || '',
    view.art.hero[skin],
  );
  if (!current) return null;
  return (
    <section className="home-art-settings" aria-labelledby="home-art-title" id="bosh-sahifa-rasmi">
      <h3 id="home-art-title">
        {tr(
          lang,
          'Bosh sahifa rasmi',
          'Home picture',
          'Картинка главной',
          'designs.home-picture.title',
        )}
      </h3>
      <p className="muted">
        {tr(
          lang,
          'Bosh sahifadagi rasm. Uni bosh sahifada ustiga ikki marta bosib ham almashtirasiz. Profil, ball va reyting o‘zgarmaydi.',
          'The picture on your home page. You can also change it there: double-click the picture. Your profile, points and rank do not change.',
          'Картинка на главной. Её можно сменить и там: нажмите на неё дважды. Профиль, баллы и рейтинг не меняются.',
          'designs.picture-on-home-page.text',
        )}
      </p>
      <HeroOptions
        current={current}
        busy={busy}
        onPick={async (x) => {
          setBusy(true);
          try {
            await saveHero(heroKey(x));
            toast(
              tr(
                lang,
                'Rasm saqlandi',
                'Picture saved',
                'Картинка сохранена',
                'designs.picture-saved.message',
              ),
            );
          } catch (e) {
            toast(
              e instanceof OfflineSaved
                ? tr(
                    lang,
                    'Internet yo‘q: rasm shu qurilmada saqlandi, internet qaytganda hisobingizga yoziladi.',
                    'Offline: kept on this device, saved to your account when you are back online.',
                    'Нет интернета: сохранено на устройстве, попадёт в аккаунт при подключении.',
                    'designs.offline-kept-on-this.message',
                  )
                : (e as Error).message,
            );
          } finally {
            setBusy(false);
          }
        }}
      />
    </section>
  );
}
