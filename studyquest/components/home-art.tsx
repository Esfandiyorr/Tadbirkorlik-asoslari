'use client';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from 'react';
import { ArrowLeftRight, Check, Images, X } from 'lucide-react';
import { useApp } from './provider';
import { OfflineSaved, useSkin } from './skin';
import { tr } from '@/lib/points';
import {
  heroChoices,
  heroKey,
  heroRotation,
  nextHero,
  resolveHero,
  type Illustration,
} from '@/lib/illustrations';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';
import { HERO_KINDS, heroSlot, type HeroKind } from '@/lib/cms/slots';
import type { LiveImage } from '@/lib/cms/types';
import { useCmsImage } from './cms/live';

/* 🖼 Shaxsiy bosh sahifa rasmi («Daftar» dizayni). Rasmni almashtirish — faqat ataylab qilingan harakat bilan:
     telefon va planshet: barmoqni rasm ustida ~300 ms ushlab turish → rasm sal kichrayadi (tayyor) → o'ngga
     surish (rasm barmoqqa ergashadi) → rasm kengligining 20 foizidan o'tib qo'yib yuborilsa — keyingi rasm;
     yetmasa — joyiga qaytadi. Kompyuterda sichqoncha bilan xuddi shunday; klaviaturada ← → tugmalari;
     rasm burchagidagi kichik tugmalar — «keyingi rasm» va «rasm tanlash» oynasi (neytral rasm shu yerda).
   Oddiy bosish, sahifani yuqoriga-pastga aylantirish (touch-action: pan-y) va ekranni kattalashtirish
   (pinch-zoom) rasmni almashtirmaydi; bir harakatda faqat bitta rasm almashadi; ikkinchi barmoq tegsa — bekor.
   Navbat: yigit → qiz → yigit (administrator kutubxonada boshqasini ham navbatga qo'shishi mumkin).
   Tanlov hisobga yoziladi (components/skin.tsx); ko'rib chiqish rejimida — faqat shu oynada. */

export const HOLD_MS = 300;
const MOVE_TOLERANCE = 8;
export const SWIPE_RATIO = 0.2;
const OUT_MS = 130;
const IN_MS = 170;
/** «Harakatni kamaytirish» yoqilgan yoki yengil rejim (kuchsiz qurilma, components/skin.tsx). */
const calm = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
    !!document.documentElement.dataset.lite);

const ROLE_NAMES: Record<string, [string, string, string]> = {
  boy: ['Talaba yigit', 'Student (young man)', 'Студент'],
  girl: ['Talaba qiz', 'Student (young woman)', 'Студентка'],
  neutral: ['Neytral chizma', 'Neutral drawing', 'Нейтральный рисунок'],
};
export const heroName = (x: Illustration, lang: Lang) =>
  x.builtin && ROLE_NAMES[x.slot] ? tr(lang, ...ROLE_NAMES[x.slot]) : x.name;

const SIZES = '(max-width: 760px) 360px, (max-width: 1099px) 440px, 560px';
/** <picture>: AVIF (tayyor rasmlarda) → WebP; kichik va katta nusxa — ekranga mos. */
/* 10.2: administrator yigit, qiz yoki neytral rasm o'rniga boshqasini qo'ygan bo'lsa — o'sha ko'rinadi. Rasmning
   roli (boy, girl, neutral) o'zgarmaydi: talabaning tanlovi va surib almashtirish avvalgidek ishlaydi. */
const slotOf = (x: Illustration | undefined) =>
  x?.builtin && x.kind === 'hero' && HERO_KINDS.includes(x.slot as HeroKind)
    ? heroSlot(x.slot as HeroKind)
    : '';
function placed(x: Illustration, img: LiveImage | undefined): Illustration {
  if (!img) return x;
  return {
    ...x,
    src: img.src,
    small: img.small,
    smallW: img.smallW,
    avif: undefined,
    avifSmall: undefined,
    thumb: img.small || img.src,
    w: img.w || x.w,
    h: img.h || x.h,
  };
}
function useHeroItems(list: Illustration[] | undefined): Illustration[] {
  const boy = useCmsImage(heroSlot('boy')),
    girl = useCmsImage(heroSlot('girl')),
    neutral = useCmsImage(heroSlot('neutral'));
  return useMemo(() => {
    const by: Record<string, LiveImage | undefined> = {
      [heroSlot('boy')]: boy,
      [heroSlot('girl')]: girl,
      [heroSlot('neutral')]: neutral,
    };
    return (list || []).map((x) => placed(x, by[slotOf(x)]));
  }, [list, boy, girl, neutral]);
}

export function ArtPicture({
  item,
  sizes = SIZES,
  priority = false,
  className,
  onError,
}: {
  item: Illustration;
  sizes?: string;
  priority?: boolean;
  className?: string;
  onError?: () => void;
}) {
  const webp = item.small
    ? `${item.small} ${item.smallW || 560}w, ${item.src} ${item.w}w`
    : undefined;
  const avif =
    item.avif && item.avifSmall
      ? `${item.avifSmall} ${item.smallW || 560}w, ${item.avif} ${item.w}w`
      : undefined;
  return (
    <picture>
      {avif && <source type="image/avif" srcSet={avif} sizes={sizes} />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className={className}
        src={item.src}
        srcSet={webp}
        sizes={webp ? sizes : undefined}
        width={item.w}
        height={item.h}
        alt=""
        decoding="async"
        draggable={false}
        fetchPriority={priority ? 'high' : 'auto'}
        loading={priority ? 'eager' : 'lazy'}
        onError={onError}
        data-cms-slot={slotOf(item) || undefined}
        {...(item.origin ? { 'data-se-visual': item.origin, 'data-se-original': item.src } : {})}
      />
    </picture>
  );
}

/** Keyingi rasmni oldindan tayyorlash (faqat foydalanuvchi almashtirishni boshlaganda). */
function preload(item: Illustration | undefined) {
  if (!item || typeof document === 'undefined') return;
  const href = item.avif || item.src;
  if (document.head.querySelector(`link[data-hero-preload="${item.id}"]`)) return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.dataset.heroPreload = item.id;
  if (item.avif && item.avifSmall) {
    link.type = 'image/avif';
    link.setAttribute(
      'imagesrcset',
      `${item.avifSmall} ${item.smallW || 560}w, ${item.avif} ${item.w}w`,
    );
  } else if (item.small)
    link.setAttribute(
      'imagesrcset',
      `${item.small} ${item.smallW || 560}w, ${item.src} ${item.w}w`,
    );
  link.setAttribute('imagesizes', SIZES);
  link.href = href;
  document.head.appendChild(link);
}

type Phase = 'idle' | 'armed' | 'snap' | 'out' | 'in';
/** Bosib turib surish harakati. Har pointermove’da React qayta chizilmaydi — siljish CSS o'zgaruvchisida. */
function useHoldSwipe(onSwipe: () => void, onArm: () => void) {
  const box = useRef<HTMLDivElement | null>(null);
  const g = useRef<{
    id: number;
    x: number;
    y: number;
    armed: boolean;
    timer?: ReturnType<typeof setTimeout>;
  } | null>(null);
  const touching = useRef(new Set<number>());
  const busy = useRef(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (f: () => void, ms: number) => timers.current.push(setTimeout(f, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const shift = (px: number) => box.current?.style.setProperty('--hs-x', px + 'px');
  const reset = useCallback((snap: boolean) => {
    const cur = g.current;
    if (cur?.timer) clearTimeout(cur.timer);
    g.current = null;
    if (cur?.armed && snap) {
      setPhase('snap');
      shift(0);
      later(() => setPhase('idle'), 230);
    } else if (cur?.armed) setPhase('idle');
  }, []);
  /** Almashtirish animatsiyasi: eski rasm o'ngga ketadi → yangi rasm chapdan joyiga keladi (~300 ms). */
  const play = useCallback(
    (from: number) => {
      if (busy.current) return;
      // harakat kamaytirilgan yoki kuchsiz qurilma — darhol almashadi
      if (calm()) {
        shift(0);
        setPhase('idle');
        return onSwipe();
      }
      busy.current = true;
      shift(from);
      setPhase('out');
      later(() => {
        onSwipe();
        shift(0);
        setPhase('in');
        later(() => {
          setPhase('idle');
          busy.current = false;
        }, IN_MS);
      }, OUT_MS);
    },
    [onSwipe],
  );
  const handlers = {
    onPointerDown(e: RPointerEvent) {
      touching.current.add(e.pointerId);
      if (touching.current.size > 1) return reset(true); // ikki barmoq (kattalashtirish) — bekor
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (busy.current) return;
      const id = e.pointerId;
      const target = e.currentTarget as HTMLElement;
      g.current = {
        id,
        x: e.clientX,
        y: e.clientY,
        armed: false,
        timer: setTimeout(() => {
          const cur = g.current;
          if (!cur || cur.id !== id) return;
          cur.armed = true;
          try {
            target.setPointerCapture(id);
          } catch {
            /* barmoq allaqachon ko'tarilgan */
          }
          setPhase('armed');
          onArm();
        }, HOLD_MS),
      };
    },
    onPointerMove(e: RPointerEvent) {
      const cur = g.current;
      if (!cur || cur.id !== e.pointerId) return;
      const dx = e.clientX - cur.x,
        dy = e.clientY - cur.y;
      if (!cur.armed) {
        // ushlab turish tugamasdan siljidi — bu sahifani aylantirish yoki oddiy harakat
        if (Math.hypot(dx, dy) > MOVE_TOLERANCE) reset(false);
        return;
      }
      // o'ngga — barmoqqa ergashadi; chapga — sal qarshilik bilan (almashtirmaydi)
      shift(dx > 0 ? dx : Math.max(dx / 4, -24));
    },
    onPointerUp(e: RPointerEvent) {
      touching.current.delete(e.pointerId);
      const cur = g.current;
      if (!cur || cur.id !== e.pointerId) return;
      if (!cur.armed) return reset(false);
      const dx = e.clientX - cur.x;
      const width = box.current?.getBoundingClientRect().width || 1;
      clearTimeout(cur.timer);
      g.current = null;
      if (dx >= width * SWIPE_RATIO) play(dx);
      else {
        setPhase('snap');
        shift(0);
        later(() => setPhase('idle'), 230);
      }
    },
    onPointerCancel(e: RPointerEvent) {
      touching.current.delete(e.pointerId);
      if (g.current?.id === e.pointerId) reset(true);
    },
    onLostPointerCapture(e: RPointerEvent) {
      if (g.current?.id === e.pointerId && g.current.armed) {
        touching.current.delete(e.pointerId);
        reset(true);
      }
    },
    // uzoq bosilganda rasmning brauzer menyusi («Rasmni saqlash») chiqmaydi — faqat harakat paytida
    onContextMenu(e: React.MouseEvent) {
      if (g.current || phase !== 'idle') e.preventDefault();
    },
    onDragStart(e: React.DragEvent) {
      e.preventDefault();
    },
  };
  return { box, phase, handlers, play };
}

/** O'ngdagi (telefonda — tugma ostidagi) bosh sahifa rasmi. */
export function DaftarHero() {
  const { data, lang, toast } = useApp();
  const { def, hero, setHero, saveHero, view, preview, dismissHint } = useSkin();
  const uid = data?.user?.id || '';
  const skin = def?.key || '';
  const items = useHeroItems(view?.art?.items);
  const current = resolveHero(items, skin, hero, uid, view?.art?.hero[skin]);
  const rotation = heroRotation(items, skin);
  const [picker, setPicker] = useState(false);
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  // saqlanadi faqat Daftar haqiqatan qo'llangan bo'lsa (ko'rib chiqishda — faqat shu oynada)
  const keep = !!view?.open && !preview && view.skin === skin;
  const choose = useCallback(
    (x: Illustration | undefined) => {
      if (!x) return;
      const key = heroKey(x);
      if (!keep) return void setHero(key);
      saveHero(key).catch((e) =>
        toast(
          e instanceof OfflineSaved
            ? L(
                'Internet yo‘q: rasm shu qurilmada saqlandi, internet qaytganda hisobingizga yoziladi.',
                'Offline: the picture is kept on this device and saved to your account when you are back online.',
                'Нет интернета: картинка сохранена на устройстве и попадёт в аккаунт, когда связь вернётся.',
                'home.offline-picture-kept-on.message',
              )
            : (e as Error).message,
        ),
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [keep, saveHero, setHero, toast, lang],
  );
  const next = nextHero(items, skin, current, 1);
  const { box, phase, handlers, play } = useHoldSwipe(
    () => choose(nextHero(items, skin, current, 1)),
    () => preload(next),
  );
  if (!def || !current) return null;
  const count = rotation.length;
  const place = rotation.findIndex((x) => x.id === current.id);
  const step = (dir: 1 | -1) => {
    const target = nextHero(items, skin, current, dir);
    if (!target || target.id === current.id) return;
    preload(target);
    if (dir > 0) play(24);
    else choose(target);
  };
  const label = L(
    'Bosh sahifa rasmi: {heroName}. Almashtirish uchun bosib turib o‘ngga suring yoki ← → tugmalarini bosing.',
    'Home picture: {heroName}. Press and hold, then swipe right, or use the ← → keys to change it.',
    'Картинка главной: {heroName}. Удерживайте и проведите вправо или нажмите ← →, чтобы сменить.',
    'home.home-picture-press-hold.text',
    { heroName: heroName(current, lang) },
  );
  return (
    <figure className="dh-pic">
      <div
        ref={box}
        className={'dh-pic-stage hs-' + phase}
        tabIndex={0}
        role="group"
        aria-roledescription={L(
          'almashadigan rasm',
          'changeable picture',
          'сменяемая картинка',
          'home.changeable-picture.aria',
        )}
        aria-label={label}
        data-hero={heroKey(current)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            step(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            step(-1);
          }
        }}
        {...handlers}
      >
        <ArtPicture key={current.id + ':' + current.version} item={current} priority />
      </div>
      <figcaption className="dh-pic-tools">
        {count > 1 && (
          <button
            type="button"
            className="dh-pic-tool"
            aria-label={L(
              'Keyingi rasm',
              'Next picture',
              'Следующая картинка',
              'home.next-picture.aria',
            )}
            title={L(
              'Keyingi rasm',
              'Next picture',
              'Следующая картинка',
              'home.next-picture-2.aria',
            )}
            onClick={() => step(1)}
          >
            <ArrowLeftRight size={18} aria-hidden="true" />
          </button>
        )}
        {count > 1 && place >= 0 && (
          <span className="dh-pic-dots" aria-hidden="true">
            {rotation.map((x) => (
              <i key={x.id} className={x.id === current.id ? 'on' : ''} />
            ))}
          </span>
        )}
        {heroChoices(items, skin).length > count && (
          <button
            type="button"
            className="dh-pic-tool"
            aria-haspopup="dialog"
            aria-label={L(
              'Rasm tanlash',
              'Choose a picture',
              'Выбрать картинку',
              'home.choose-picture.aria',
            )}
            title={L(
              'Rasm tanlash',
              'Choose a picture',
              'Выбрать картинку',
              'home.choose-picture-2.aria',
            )}
            onClick={() => setPicker(true)}
          >
            <Images size={18} aria-hidden="true" />
          </button>
        )}
      </figcaption>
      {keep && view?.hint && <SwipeHint onClose={() => void dismissHint()} />}
      {picker && (
        <HeroDialog
          current={current}
          onClose={() => setPicker(false)}
          onPick={(x) => {
            setPicker(false);
            choose(x);
          }}
        />
      )}
    </figure>
  );
}

/** Birinchi marta: «Rasmni bosib turib o'ngga suring» — qo'lda chizilgandek strelka bilan. Rasmni yopmaydi. */
function SwipeHint({ onClose }: { onClose: () => void }) {
  const { lang } = useApp();
  return (
    <div className="dh-hint" role="note">
      <svg className="dh-hint-arrow" viewBox="0 0 96 40" aria-hidden="true">
        <path d="M6 30 C 26 8, 52 6, 82 18" />
        <path d="M70 8 L 84 18 L 69 27" />
      </svg>
      <span>
        {tr(
          lang,
          'Rasmni bosib turib o‘ngga suring',
          'Press and hold the picture, then swipe right',
          'Удерживайте картинку и проведите вправо',
          'home.press-hold-picture-then.text',
        )}
      </span>
      <button
        type="button"
        className="dh-hint-close"
        aria-label={tr(
          lang,
          'Ko‘rsatmani yopish',
          'Close the tip',
          'Закрыть подсказку',
          'home.close-tip.aria',
        )}
        onClick={onClose}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

/** Rasm tanlash oynasi (neytral va administrator qo'shgan rasmlar ham shu yerda). */
function HeroDialog({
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
          'Bosh sahifadagi rasm. Uni bosh sahifada bosib turib o‘ngga surib ham almashtirasiz. Profil, ball va reyting o‘zgarmaydi.',
          'The picture on your home page. You can also change it there by pressing and swiping right. Your profile, points and rank do not change.',
          'Картинка на главной. Её можно сменить и там: удерживайте и проведите вправо. Профиль, баллы и рейтинг не меняются.',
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
