'use client';
import { useEffect, useState } from 'react';
import { Pause, Play, Plus } from 'lucide-react';
import { useApp } from './provider';
import { SitePicture, useSiteContent } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { ROTATE_MS, useClamped, useNews } from './announcements';
import { NewsReader } from './parts';
import { dueText, tr } from '@/lib/points';
import { FRESH_MS, PROMO_KIND, type PromoItem, type PromoKind } from '@/lib/promo';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 🛍 2-e'lon oynasi — yon menyu pastida (telefonda bosh sahifada): mahsulotlar, kurslar va grant dasturlari
   reklamasi. Har 10 soniyada almashadi; e'lon ustiga bosilsa — to'liq matni ochiladi. Ma'lumot e'lonlar bilan bitta
   so'rovda keladi (useNews → promo).
   Administrator «Sayt boshqaruvi → 🛍 2-e'lon oynasi»da qo'shadi va o'chiradi. */

const external = (link: string) =>
  link.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};

export function PromoSlide({
  item,
  lang,
  now,
  onOpen,
}: {
  item: PromoItem;
  lang: Lang;
  now: number;
  /** bosilganda to'liq matn (bo'lmasa — oddiy ko'rinish, masalan boshqaruvdagi namuna) */
  onOpen?: () => void;
}) {
  const k = PROMO_KIND[item.kind] || PROMO_KIND.other;
  const [ref, clamped] = useClamped<HTMLSpanElement>();
  const hasImage = Boolean(useSiteContent().images[visualPath('promo', item.id)] || item.img);
  const body = (
    <>
      <SitePicture
        className="promo-img"
        imageKey={visualPath('promo', item.id)}
        original={item.img}
      />
      <span className="promo-kind">
        <span aria-hidden="true">{k.icon}</span> {tr(lang, ...k.name)}
        {now - item.at < FRESH_MS && (
          <em>{tr(lang, 'YANGI', 'NEW', 'НОВОЕ', 'news.new-4.text')}</em>
        )}
      </span>
      <b>{item.h}</b>
      {item.t && (
        <span className="promo-text" ref={ref}>
          {item.t}
        </span>
      )}
      {clamped && onOpen && (
        <span className="promo-more">
          {tr(lang, 'To‘liq o‘qish', 'Read all', 'Читать полностью', 'news.read-all.text')} →
        </span>
      )}
    </>
  );
  return (
    <div className={'promo-slide is-' + item.kind + (hasImage ? ' has-img' : '')}>
      {onOpen ? (
        <button type="button" className="promo-open" aria-haspopup="dialog" onClick={onOpen}>
          {body}
        </button>
      ) : (
        <div className="promo-open">{body}</div>
      )}
      {item.link && (
        <a className="promo-cta" href={item.link} {...external(item.link)}>
          {item.cta || tr(lang, 'Batafsil', 'Learn more', 'Подробнее', 'news.learn-more-5.label')} →
        </a>
      )}
    </div>
  );
}

/** Yon menyudagi (yoki telefonda bosh sahifadagi) 2-e'lon oynasi. E'lon bo'lmasa — faqat administratorga ko'rinadi. */
export function PromoBox({ className = '' }: { className?: string }) {
  const { lang, data } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { data: d, now } = useNews();
  const items = d?.promo || [];
  const admin = data?.user?.role === 'admin';
  const [index, setIndex] = useState(0),
    [hover, setHover] = useState(false),
    [paused, setPaused] = useState(false),
    [reading, setReading] = useState<PromoItem | null>(null);
  const count = items.length,
    current = count ? index % count : 0;
  useEffect(() => {
    if (count < 2 || hover || paused || reading) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), ROTATE_MS);
    return () => clearInterval(t);
  }, [count, hover, paused, reading]);
  if (!count && !admin) return null;
  return (
    <section
      className={'promo-box ' + className}
      aria-roledescription="carousel"
      aria-label={L(
        'Takliflar va imkoniyatlar',
        'Offers and opportunities',
        'Предложения',
        'news.offers-opportunities.aria',
      )}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="promo-stage" key={count ? items[current].id : 'empty'}>
        {count ? (
          <PromoSlide
            item={items[current]}
            lang={lang}
            now={now()}
            onOpen={() => setReading(items[current])}
          />
        ) : (
          <div className="promo-slide promo-empty">
            <span className="promo-kind">
              🛍️ {L('2-E’LON OYNASI', 'SECOND BOX', '2-Е ОКНО', 'news.second-box.empty')}
            </span>
            <p>
              {L(
                'Bu yerda mahsulotlar, kurslar va grant dasturlari reklamasi chiqadi. Hozircha bo‘sh — foydalanuvchilar bu oynani ko‘rmaydi.',
                'Ads for products, courses and grant programmes appear here. Empty for now — users do not see this box.',
                'Здесь будет реклама товаров, курсов и грантов. Пока пусто — пользователи это окно не видят.',
                'news.ads-for-products-courses.empty',
              )}
            </p>
          </div>
        )}
      </div>
      {(count > 1 || admin) && (
        <div className="promo-foot">
          {count > 1 && (
            <>
              <div
                className="promo-dots"
                role="tablist"
                aria-label={L('Takliflar', 'Offers', 'Предложения', 'news.offers.aria')}
              >
                {items.map((x, i) => (
                  <button
                    key={x.id}
                    type="button"
                    role="tab"
                    aria-selected={i === current}
                    aria-label={i + 1 + ' / ' + count}
                    className={i === current ? 'on' : ''}
                    onClick={() => setIndex(i)}
                  />
                ))}
              </div>
              <button
                type="button"
                className="promo-btn"
                aria-label={
                  paused
                    ? L('Davom ettirish', 'Play', 'Продолжить', 'news.play-2.aria')
                    : L('To‘xtatish', 'Pause', 'Пауза', 'news.pause-2.aria')
                }
                onClick={() => setPaused(!paused)}
              >
                {paused ? <Play size={12} /> : <Pause size={12} />}
              </button>
            </>
          )}
          {admin && (
            <button
              type="button"
              className="promo-btn"
              onClick={() => {
                // Boshqaruv → 🛠 Sayt boshqaruvi → 🛍 2-e'lon oynasi.
                try {
                  sessionStorage.setItem('sq-staff-tab', 'site');
                  sessionStorage.setItem('sq-bo-section', 'promo');
                } catch {}
                location.hash = 'admin';
              }}
              aria-label={L(
                'Reklama qo‘shish',
                'Add an offer',
                'Добавить предложение',
                'news.add-offer.aria',
              )}
              title={L(
                'Reklama qo‘shish',
                'Add an offer',
                'Добавить предложение',
                'news.add-offer-2.aria',
              )}
            >
              <Plus size={14} />
            </button>
          )}
        </div>
      )}
      {reading && (
        <NewsReader
          tone="promo"
          kicker={
            <>
              {PROMO_KIND[reading.kind].icon} {tr(lang, ...PROMO_KIND[reading.kind].name)}
            </>
          }
          title={reading.h}
          text={reading.t}
          imageKey={visualPath('promo', reading.id)}
          img={reading.img}
          link={reading.link}
          cta={reading.cta}
          meta={
            reading.until
              ? L('Amal qiladi', 'Valid until', 'Действует до', 'news.valid-until.text') +
                ': ' +
                dueText(reading.until, lang, now()).date
              : undefined
          }
          onClose={() => setReading(null)}
        />
      )}
    </section>
  );
}

export type Form = {
  kind: PromoKind;
  h: string;
  t: string;
  link: string;
  cta: string;
  until: string;
  pop: boolean;
};
export const EMPTY: Form = {
  kind: 'course',
  h: '',
  t: '',
  link: '',
  cta: '',
  until: '',
  pop: true,
};
