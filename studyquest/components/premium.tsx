'use client';
import { useCallback, useEffect, useReducer, useState } from 'react';
import {
  BadgeCheck,
  ChevronRight,
  Clapperboard,
  Crown,
  LibraryBig,
  Palette,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from './provider';
import { settingsPath } from './nav';
import { Button } from './ui/button';
import { dueText, tr } from '@/lib/points';
import type { PremiumInfo, PremiumState } from '@/lib/library';
import { isClosed } from '@/lib/student-limits';
import { PREMIUM_CHANGED } from './premium-event';
import type { Vars } from '@/lib/cms/runtime';
import { PremiumMarkEditor, PremiumMine, PremiumOffer } from './parts';

/* 💎 Obuna (premium): holatini o'qish, «obuna bo'lish» oynasi va kichik belgi. Talaba o'zi obuna bo'ladi
   (components/premium-subscribe.tsx): karta → «To'lov qildim» → avval chek, keyin summa va so'rov → obuna administrator tasdiqlagach ochiladi;
   administrator «💎 Obuna»da tekshiradi (lib/server/premium.ts). */

export type PremiumData = {
  state: PremiumState;
  info: PremiumInfo;
  now: number;
  /** 🏅 obunachi o'zi yuklagan belgi rasmi (yo'q bo'lsa — asl TerDU belgisi) */
  mark?: string;
};

/** Obuna tugash sanasi — yili bilan («26.11.2027»), Toshkent vaqti: 1 yillik obunada yil muhim. */
export const untilDate = (t: number) =>
  new Intl.DateTimeFormat('ru-RU', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(t);

/* 🏅 Ism yonidagi Premium belgisi: hamma joyda bitta holat (bosh sahifa, profil) — bir marta o'qiladi. */
export const MARK_DEFAULT = '/premium-belgi.webp';
let myMark: { uid: string; src: string | null } | null = null;
const markListeners = new Set<() => void>();
export function setMyMark(uid: string, src: string | null) {
  myMark = { uid, src };
  markListeners.forEach((f) => f());
}
/* Obuna holati bitta so'rov bilan olinadi: yon menyu, bosh sahifa va profil bir vaqtda so'rasa ham serverga bir marta
   boradi. Mustaqil rejimda to'lov moduli o'chiq bo'lsa — umuman so'ralmaydi. */
type Request = ReturnType<typeof useApp>['request'];
const SHARE_MS = 10_000;
let shared: { uid: string; at: number; v: Promise<PremiumData | null> } | null = null;
function loadPremium(uid: string, request: Request, fresh = false): Promise<PremiumData | null> {
  if (!fresh && shared?.uid === uid && Date.now() - shared.at < SHARE_MS) return shared.v;
  const v = request('/api/platform?view=premium').then(async (r) => {
    if (!r.ok) return null;
    const got = (await r.json()) as PremiumData | null;
    // kutilmagan javob (holatsiz) — sahifa buzilmasin
    if (!got || typeof got !== 'object' || !got.state) return null;
    setMyMark(uid, got.mark || null);
    return got;
  });
  const mine = { uid, at: Date.now(), v };
  shared = mine;
  // olinmagan javob saqlanmaydi — keyingi joy qayta so'raydi
  v.catch(() => shared === mine && (shared = null));
  return v;
}
const paymentsOn = (d: ReturnType<typeof useApp>['data']) =>
  !d?.enabledModules || d.enabledModules.includes('payments');
function useMyMark() {
  const { data, request } = useApp();
  const uid = data?.user?.id || '';
  const on = paymentsOn(data);
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    markListeners.add(rerender);
    if (uid && on && myMark?.uid !== uid) loadPremium(uid, request).catch(() => {});
    return () => void markListeners.delete(rerender);
  }, [uid, on, request]);
  return myMark?.uid === uid ? myMark.src : null;
}

/** Kirgan foydalanuvchining obuna holati (mehmonda va to'lov moduli o'chiq bo'lsa — null). */
export function usePremium() {
  const { data, request } = useApp();
  const uid = data?.user?.id || '';
  const on = paymentsOn(data);
  const [premium, setPremium] = useState<PremiumData | null>(null);
  const load = useCallback(
    async (fresh = true) => {
      if (!uid || !on) return setPremium(null);
      try {
        const v = await loadPremium(uid, request, fresh);
        if (v) setPremium(v);
      } catch {}
    },
    [uid, on, request],
  );
  useEffect(() => {
    void load(false);
    // boshqa joyda obuna bo'linsa (obuna oynasi) — hamma joyda yangilanadi
    const again = () => void load();
    window.addEventListener(PREMIUM_CHANGED, again);
    return () => window.removeEventListener(PREMIUM_CHANGED, again);
  }, [load]);
  return { premium, reload: load };
}

export function PremiumBadge({ state }: { state: PremiumState | null | undefined }) {
  const { lang } = useApp();
  if (!state?.active) return null;
  return (
    <span className="premium-badge">
      <Crown size={14} />
      {state.staff
        ? tr(lang, 'Hammasi ochiq', 'Full access', 'Полный доступ', 'premium.full-access.text')
        : tr(lang, 'Obuna', 'Premium', 'Подписка', 'premium.premium.text') +
          (state.until ? ' · ' + dueText(state.until, lang, Date.now()).date : '')}
    </span>
  );
}

/** 🏅 Faol obunachining belgisi — ismdan keyin. Bosilsa: o'z rasmini (telefondan) qo'yish yoki asl belgiga qaytish. */
export function SubscriberMark({ editable = true }: { editable?: boolean }) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const label = L(
    'Faol Premium obuna',
    'Active Premium subscription',
    'Активная подписка',
    'premium.active-premium-subscription.text',
  );
  const mark = useMyMark();
  const [open, setOpen] = useState(false);
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      loading="lazy"
      decoding="async"
      src={mark || MARK_DEFAULT}
      alt={label}
      width={256}
      height={256}
      draggable={false}
    />
  );
  if (!editable)
    return (
      <span className="subscriber-mark" title={label}>
        {img}
      </span>
    );
  return (
    <>
      <button
        type="button"
        className="subscriber-mark is-editable"
        title={L(
          'Belgini almashtirish',
          'Change the badge',
          'Сменить значок',
          'premium.change-badge.aria',
        )}
        aria-haspopup="dialog"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
      >
        {img}
      </button>
      {open && <PremiumMarkEditor current={mark} onClose={() => setOpen(false)} />}
    </>
  );
}

/** 💎 Obuna bo'lmaganlarga doimiy karta: «Obuna bo'ling va quyidagi xizmatlardan foydalaning» — imkoniyatlar ro'yxati,
    bosilsa obuna oynasi ochiladi. Kompyuterda chap menyuning pastida, telefonda bosh sahifada (className bilan). */
export function PremiumSideCard({ className = '' }: { className?: string }) {
  const { lang, data } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { premium } = usePremium();
  const [offer, setOffer] = useState(false);
  const [mine, setMine] = useState(false);
  const role = data?.user?.role;
  if (!data?.user || role === 'admin' || role === 'teacher' || !premium) return null;
  // 🎚 «Obuna bo'lish» yopilgan talabaga obuna taklifi ko'rsatilmaydi (faol obuna bo'lsa — ko'rinadi)
  if (!premium.state.active && isClosed(data.user, 'premium')) return null;
  // 💎 obunachi: chap menyuda «Premium faol» va imkoniyatlari qayerda (bosh sahifada ko'rsatilmaydi)
  if (premium.state.active) {
    if (className.includes('is-home')) return null;
    const until = premium.state.until;
    return (
      <>
        <section
          className={'premium-side is-active ' + className}
          aria-label={L(
            'Premium obuna',
            'Premium subscription',
            'Подписка Premium',
            'premium.premium-subscription.aria',
          )}
          onClick={() => setMine(true)}
        >
          <div className="premium-side-head">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              loading="lazy"
              decoding="async"
              src="/premium-belgi.webp"
              alt=""
              width={48}
              height={48}
            />
            <div>
              <b>
                {L('Premium faol', 'Premium is on', 'Premium активен', 'premium.premium-on.text')}
              </b>
              {until > 0 && (
                <small>
                  {L('{date} gacha', 'until {date}', 'до {date}', 'premium.until.text', {
                    date: untilDate(until),
                  })}
                </small>
              )}
            </div>
          </div>
          <Button
            size="sm"
            className="premium-side-btn"
            onClick={(e) => {
              e.stopPropagation();
              setMine(true);
            }}
          >
            {L(
              'Imkoniyatlarim',
              'My Premium perks',
              'Мои возможности',
              'premium.my-premium-perks.button',
            )}
          </Button>
        </section>
        {mine && (
          <PremiumMine
            until={until}
            onClose={() => setMine(false)}
            onExtend={() => {
              setMine(false);
              setOffer(true);
            }}
          />
        )}
        {offer && <PremiumOffer info={premium.info} onClose={() => setOffer(false)} />}
      </>
    );
  }
  return (
    <>
      <section
        className={'premium-side ' + className}
        aria-label={L(
          'Premium obuna',
          'Premium subscription',
          'Подписка Premium',
          'premium.premium-subscription-2.aria',
        )}
        onClick={() => setOffer(true)}
      >
        <div className="premium-side-head">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            loading="lazy"
            decoding="async"
            src="/premium-belgi.webp"
            alt=""
            width={56}
            height={56}
          />
          <div>
            <b>
              {L('Obuna bo‘ling', 'Get Premium', 'Оформите подписку', 'premium.get-premium.text')}
            </b>
            <small>
              {L(
                'va quyidagi xizmatlardan foydalaning:',
                'and enjoy these extras:',
                'и пользуйтесь дополнительно:',
                'premium.enjoy-these-extras.text',
              )}
            </small>
          </div>
        </div>
        <PremiumPerks compact />
        <Button
          size="sm"
          className="premium-side-btn"
          onClick={(e) => {
            e.stopPropagation();
            setOffer(true);
          }}
        >
          {L('Obuna bo‘lish', 'Subscribe', 'Подписаться', 'premium.subscribe.button')}
        </Button>
      </section>
      {offer && <PremiumOffer info={premium.info} onClose={() => setOffer(false)} />}
    </>
  );
}

/** 💎 Obuna bo'lganlarga nimalar ochiladi (taklif oynasi, profil, chap menyu). links — obunachiga: har biri qayerda. */
export function PremiumPerks({
  compact = false,
  links = false,
  onGo,
}: {
  compact?: boolean;
  links?: boolean;
  onGo?: () => void;
}) {
  const { data, lang } = useApp();
  const profile = '#' + settingsPath(data);
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const items: [LucideIcon, string, string, string, string][] = [
    [
      Palette,
      L(
        'Profil bezagi (12 xil)',
        'Profile style (12 kinds)',
        'Оформление профиля (12 видов)',
        'premium.profile-style-12-kinds.text',
      ),
      L(
        'Profil bezagi — 12 xildan tanlaysiz, reytingda ismingiz ajralib turadi',
        'A profile style — pick one of 12, your name stands out in the leaderboard',
        'Оформление профиля — 12 вариантов, ваше имя выделяется в рейтинге',
        'premium.profile-style-pick-one.text',
      ),
      profile,
      L(
        'Profil → 💎 Premium',
        'Profile → 💎 Premium',
        'Профиль → 💎 Premium',
        'premium.profile-premium.text',
      ),
    ],
    [
      BadgeCheck,
      L(
        'Ism yonida Premium belgisi',
        'Premium badge by your name',
        'Значок Premium у имени',
        'premium.premium-badge-by-name.text',
      ),
      L(
        'Ismingiz yonida Premium belgisi — ustiga bosib o‘z rasmingizni qo‘yasiz',
        'A Premium badge by your name — tap it to put your own picture',
        'Значок Premium у имени — нажмите, чтобы поставить свою картинку',
        'premium.premium-badge-by-name-2.text',
      ),
      profile,
      L(
        'Profildagi belgini bosing',
        'Tap the badge in Profile',
        'Нажмите значок в профиле',
        'premium.tap-badge-in-profile.text',
      ),
    ],
    [
      UserRound,
      L(
        'Avatar — top-10 siz ham',
        'An avatar without top 10',
        'Аватар без топ-10',
        'premium.avatar-without-top-10.text',
      ),
      L(
        'Avatar — top-10 ga kirmasangiz ham (obuna davomida)',
        'An avatar — even outside the top 10 (while subscribed)',
        'Аватар — даже вне топ-10 (пока действует подписка)',
        'premium.avatar-even-outside-top.text',
      ),
      '#home',
      L(
        'Bosh sahifa → «Avatar qo‘yish»',
        'Home → “Set avatar”',
        'Главная → «Аватар»',
        'premium.home-set-avatar.text',
      ),
    ],
    [
      LibraryBig,
      L(
        'Kutubxonaning 💎 manbalari',
        '💎 library items',
        '💎 материалы библиотеки',
        'premium.library-items.text',
      ),
      L(
        'Kutubxonadagi 💎 belgili kitob, qo‘llanma va namunalar',
        'Books, guides and templates marked 💎 in the library',
        'Книги, пособия и шаблоны со значком 💎 в библиотеке',
        'premium.books-guides-templates-marked.text',
      ),
      '#library',
      L('Kutubxona', 'Library', 'Библиотека', 'premium.library.text'),
    ],
    [
      Clapperboard,
      L(
        'Videolarni yuklab olish',
        'Video downloads',
        'Скачивание видео',
        'premium.video-downloads.text',
      ),
      L(
        'Ruxsatingiz bor darslarning videolarini yuklab olib, internetsiz ko‘rish',
        'Download videos from lessons you can access and watch offline',
        'Скачивайте видео доступных вам уроков для просмотра без сети',
        'premium.download-videos-from-lessons.text',
      ),
      '#courses',
      L(
        'Mavzudagi video → «Yuklab olish»',
        'Topic video → “Download”',
        'Видео темы → «Скачать»',
        'premium.topic-video-download.text',
      ),
    ],
  ];
  // links — obunachiga: har bir imkoniyat qayerda ochilishi (bosilsa o'sha bo'limga o'tadi)
  if (links)
    return (
      <ul className="premium-perks is-links">
        {items.map(([Icon, short, full, href, where]) => (
          <li key={short}>
            <a href={href} onClick={() => onGo?.()}>
              <Icon size={18} aria-hidden="true" />
              <span>
                <b>{full}</b>
                <small>{where}</small>
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    );
  // compact — chap menyudagi karta uchun qisqa ro'yxat
  return (
    <ul className={'premium-perks' + (compact ? ' is-compact' : '')}>
      {items.map(([Icon, short, full]) => (
        <li key={short}>
          <Icon size={compact ? 13 : 16} aria-hidden="true" /> {compact ? short : full}
        </li>
      ))}
    </ul>
  );
}
