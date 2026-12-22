'use client';
import {
  Lightbulb,
  MessageCircleQuestion,
  FlaskConical,
  Landmark,
  Calculator,
  LayoutGrid,
  HeartHandshake,
  Megaphone,
  Presentation,
  ShoppingCart,
  Tag,
  Wallet,
  ChartLine,
  Ship,
  ShieldCheck,
  BookOpen,
  ConciergeBell,
  SprayCan,
  UtensilsCrossed,
  Languages,
  Salad,
  Globe,
  ClipboardList,
  CreditCard,
  MessageCircleHeart,
  Clock,
  GraduationCap,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { SiteVisual, useSiteContent } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { coverArt } from '@/lib/illustrations';
import { useShownSkin, useSkinArt } from './skin';
import { useCmsImage } from './cms/live';
import { CmsImg } from './cms/picture';
import { BrandMark } from './cms/brand';
import { courseSlot, coverSlot } from '@/lib/cms/slots';

/* Har mavzuning o'z rangi, belgisi va ikkita «jonli» emojisi — kartochka va dars sarlavhasida ishlatiladi. */
export const topicThemes: Record<
  string,
  { icon: typeof BookOpen; from: string; to: string; emoji: [string, string] }
> = {
  m1: { icon: Lightbulb, from: '#7c3aed', to: '#db2777', emoji: ['💡', '🚀'] },
  m2: { icon: MessageCircleQuestion, from: '#0e7490', to: '#22c3e6', emoji: ['🧑‍🤝‍🧑', '❓'] },
  m3: { icon: FlaskConical, from: '#15803d', to: '#65c23a', emoji: ['🧪', '💰'] },
  m4: { icon: Landmark, from: '#1d4ed8', to: '#4f9cf9', emoji: ['📜', '✅'] },
  m5: { icon: Calculator, from: '#c2410c', to: '#f5a524', emoji: ['🧾', '🧮'] },
  m6: { icon: LayoutGrid, from: '#7e22ce', to: '#5b6cf0', emoji: ['🧩', '📊'] },
  m7: { icon: HeartHandshake, from: '#be185d', to: '#f06aa8', emoji: ['🤝', '💬'] },
  m8: { icon: Megaphone, from: '#ea580c', to: '#f2b705', emoji: ['📣', '🚚'] },
  m9: { icon: Presentation, from: '#0f766e', to: '#2cc6b0', emoji: ['🎤', '🌟'] },
  m10: { icon: ShoppingCart, from: '#1e40af', to: '#08a5c8', emoji: ['🛒', '🤝'] },
  m11: { icon: Tag, from: '#a21caf', to: '#ec6aa8', emoji: ['🏷️', '💵'] },
  m12: { icon: Wallet, from: '#047857', to: '#21b884', emoji: ['💸', '🏦'] },
  m13: { icon: ChartLine, from: '#b91c1c', to: '#f2792b', emoji: ['📈', '📉'] },
  m14: { icon: Ship, from: '#0369a1', to: '#6d4bd8', emoji: ['🗺️', '🚢'] },
  m15: { icon: ShieldCheck, from: '#4338ca', to: '#14a89a', emoji: ['👥', '🛡️'] },
  // 🍽️ Restoran xodimlari malakasini oshirish (RS 24)
  r1: { icon: ConciergeBell, from: '#9a3412', to: '#f59e0b', emoji: ['🤵', '👋'] },
  r2: { icon: SprayCan, from: '#0f766e', to: '#34d399', emoji: ['🧼', '⚠️'] },
  r3: { icon: UtensilsCrossed, from: '#7c2d12', to: '#fb7185', emoji: ['🍽️', '🥂'] },
  r4: { icon: Languages, from: '#1d4ed8', to: '#38bdf8', emoji: ['🌍', '💬'] },
  r5: { icon: Salad, from: '#15803d', to: '#a3e635', emoji: ['🥜', '📋'] },
  r6: { icon: Globe, from: '#6d28d9', to: '#f472b6', emoji: ['🏅', '🍱'] },
  r7: { icon: ClipboardList, from: '#b45309', to: '#fbbf24', emoji: ['🧾', '👨‍🍳'] },
  r8: { icon: CreditCard, from: '#0369a1', to: '#22d3ee', emoji: ['☕', '💳'] },
  r9: { icon: MessageCircleHeart, from: '#be123c', to: '#fb923c', emoji: ['🙏', '♿'] },
  r10: { icon: Clock, from: '#4338ca', to: '#10b981', emoji: ['🔁', '⭐'] },
  r11: { icon: GraduationCap, from: '#1e3a8a', to: '#7c3aed', emoji: ['📝', '🎓'] },
  r12: { icon: Trophy, from: '#9d174d', to: '#f59e0b', emoji: ['🏆', '🍽️'] },
};
/* 08: rasmi va tayyor sahnasi yo'q mavzu (masalan, administrator qo'shgan yangi kurs) — vaqtinchalik muqova: kurs
   ranglari (kurs id sidan barqaror tanlanadi), kitob belgisi, ustida mavzu raqami va nomi (kartochka yozuvi).
   Emoji ishlatilmaydi; administrator «Rasmlar kutubxonasi»da kurs va mavzu id bo'yicha haqiqiy muqova biriktiradi. */
const coursePalette: [string, string][] = [
  ['#6d28d9', '#2563eb'],
  ['#0f766e', '#22c55e'],
  ['#b45309', '#f59e0b'],
  ['#be123c', '#fb7185'],
  ['#1d4ed8', '#06b6d4'],
  ['#4338ca', '#a855f7'],
  ['#065f46', '#14b8a6'],
  ['#9a3412', '#f97316'],
];
const stableHash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export const themeOf = (id: string, course?: string) => {
  if (topicThemes[id]) return topicThemes[id];
  const [from, to] = coursePalette[stableHash(course || id) % coursePalette.length];
  return { icon: BookOpen, from, to, emoji: ['📘', '✨'] as [string, string] };
};

/** Mavzuga mos chizilgan muqova sahnasi (public/covers, scripts/topic-covers.mjs); admin o'rniga foto yuklashi mumkin. */
export const topicCover = (id: string) => (id in topicThemes ? `/covers/${id}.svg` : '');
export const topicCoverKey = (id: string) => visualPath('topics', id + '-cover');

/* Muqova ustuvorligi (07): dizayn ichida — 1) administrator biriktirgan muqova (kutubxonaga qo'shilgan, kurs va
   mavzu id bo'yicha); 2) dizaynning tayyor muqovasi (almashtirilgan versiyasi bilan). Ular bo'lmasa yoki rasm
   yuklanmasa — 3) asl dizayndagi standart muqova (administrator rasmi yoki chizilgan sahna); 4) oddiy belgi.
   Muqova faqat bezak: rasm ochilmasa ham kartochka bosiladi va dars ochiladi. */
export function TopicArt({
  id,
  course,
  number,
  compact = false,
}: {
  id: string;
  course?: string;
  number?: number;
  compact?: boolean;
}) {
  const t = themeOf(id, course),
    known = id in topicThemes,
    Icon = t.icon,
    images = useSiteContent().images,
    coverKey = topicCoverKey(id),
    photo = images[coverKey],
    scene = compact ? '' : topicCover(id);
  const skin = useShownSkin();
  const art = useSkinArt();
  const [broken, setBroken] = useState('');
  const own = coverArt(art, skin, course, id);
  const sizes = compact ? '96px' : '(max-width: 760px) 92vw, 360px';
  // 10.1: «Kurs muqovalari»da shu mavzuga qo'yilgan rasm — birinchi navbatda
  const slot = course ? coverSlot(course, id) : '';
  const placed = useCmsImage(slot);
  if (placed && broken !== placed.src)
    return (
      <div
        className={'topic-art has-photo is-placed' + (compact ? ' compact' : '')}
        data-cms-slot={slot}
        aria-hidden="true"
      >
        <span className="topic-art-photo">
          <CmsImg img={placed} sizes={sizes} onError={() => setBroken(placed.src)} />
        </span>
        {number !== undefined && (
          <span className="topic-art-number">{String(number).padStart(2, '0')}</span>
        )}
      </div>
    );
  if (own && broken !== own.src)
    return (
      <div
        className={'topic-art has-photo is-skin' + (compact ? ' compact' : '')}
        data-cms-slot={slot || undefined}
        aria-hidden="true"
      >
        <span
          className="topic-art-photo"
          {...(own.origin ? { 'data-se-visual': own.origin, 'data-se-original': own.src } : {})}
        >
          {/* AVIF (tayyor muqovalar) — telefonda ~2,5 baravar yengil; qo'llamaydigan brauzer WebP oladi */}
          <picture>
            {own.avif && own.avifSmall && (
              <source
                type="image/avif"
                srcSet={`${own.avifSmall} ${own.smallW || 360}w, ${own.avif} ${own.w}w`}
                sizes={sizes}
              />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={compact && own.small ? own.small : own.src}
              srcSet={
                own.small ? `${own.small} ${own.smallW || 360}w, ${own.src} ${own.w}w` : undefined
              }
              sizes={own.small ? sizes : undefined}
              width={own.w}
              height={own.h}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setBroken(own.src)}
            />
          </picture>
        </span>
        {number !== undefined && (
          <span className="topic-art-number">{String(number).padStart(2, '0')}</span>
        )}
      </div>
    );
  return (
    <div
      className={
        'topic-art' +
        (compact ? ' compact' : '') +
        (photo ? ' has-photo' : scene ? ' has-scene' : known ? '' : ' is-placeholder')
      }
      style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}
      data-cms-slot={slot || undefined}
      aria-hidden="true"
    >
      {photo ? (
        // admin yuklagan haqiqiy rasm butun muqovani egallaydi
        <span className="topic-art-photo" data-se-visual={coverKey} data-se-original={photo}>
          <img src={photo} alt="" loading="lazy" decoding="async" />
        </span>
      ) : (
        <>
          <span className="topic-art-orb one" />
          <span className="topic-art-orb two" />
          {scene && (
            <span className="topic-art-scene" data-se-visual={coverKey} data-se-original={scene}>
              <img src={scene} alt="" loading="lazy" decoding="async" />
            </span>
          )}
          <SiteVisual
            className="topic-art-icon"
            imageKey={visualPath('topics', id + '-icon')}
            icon={t.emoji[0]}
          >
            <Icon size={compact ? 26 : 38} strokeWidth={1.9} />
          </SiteVisual>
          {/* chizilgan sahna bo'lsa (yoki vaqtinchalik muqovada), kichik stikerlar faqat admin o'z rasmini
              yuklagan bo'lsa chiqadi */}
          {t.emoji.map((icon, index) => {
            const key = visualPath('topics', id + '-' + (index + 1));
            return (scene || !known) && !images[key] ? null : (
              <SiteVisual
                key={index}
                className={'topic-art-emoji ' + (index ? 'b' : 'a')}
                imageKey={key}
                icon={icon}
              />
            );
          })}
        </>
      )}
      {number !== undefined && (
        <span className="topic-art-number">{String(number).padStart(2, '0')}</span>
      )}
    </div>
  );
}

/* Fan (kurs) rasmi: platforma (Unistay) belgisi va tadbirkorlik belgilari bilan ajralib turadi. */
export function CourseArt({
  title,
  kind,
  id,
  slot = id ? courseSlot(id) : '',
}: {
  title: string;
  kind?: string;
  id?: string;
  slot?: string;
}) {
  const placed = useCmsImage(slot);
  const [broken, setBroken] = useState('');
  // «service» — restoran xizmati kursi: o'z rangi va belgilari bilan.
  const service = kind === 'service',
    emoji = service ? ['🤵', '🥗', '☕', '🧾'] : ['🚀', '💡', '📈', '💼'];
  if (placed && broken !== placed.src)
    return (
      <div className="course-hero-art is-placed" data-cms-slot={slot} aria-hidden="true">
        <CmsImg
          img={placed}
          className="course-hero-photo"
          sizes="(max-width: 760px) 92vw, 480px"
          onError={() => setBroken(placed.src)}
        />
        <b className="course-hero-title">{title}</b>
      </div>
    );
  return (
    <div
      className={'course-hero-art' + (service ? ' is-service' : '')}
      data-cms-slot={slot || undefined}
      aria-hidden="true"
    >
      <span className="course-hero-glow" />
      {service ? (
        <SiteVisual
          className="course-hero-logo course-hero-mark"
          imageKey={visualPath('courses', 'restaurant-logo')}
          icon="🍽️"
        />
      ) : (
        <BrandMark className="course-hero-logo" width={64} height={64} />
      )}
      {emoji.map((e, i) => (
        <SiteVisual
          className={'course-hero-emoji e' + (i + 1)}
          key={e}
          imageKey={visualPath('courses', (service ? 'restaurant-' : 'business-') + (i + 1))}
          icon={e}
        />
      ))}
      <b className="course-hero-title">{title}</b>
    </div>
  );
}
