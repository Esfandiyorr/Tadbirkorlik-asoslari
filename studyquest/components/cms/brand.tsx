'use client';
import { useEffect, useState } from 'react';
import { useApp } from '../provider';
import { cmsText } from '@/lib/cms/runtime';
import { MEDIA_KEY } from '@/lib/illustrations';
import type { LiveImage } from '@/lib/cms/types';
import { useCmsImage, useCmsPublic } from './live';
import { CmsImg } from './picture';

/* 🏷 Logotip va brend. Yorug' va qorong'i rejim logotipi alohida; qo'yilmagan bo'lsa — asosiy logotip, u ham
   bo'lmasa — saytning o'z logotipi. Ko'rinadiganini html.dark sinfi tanlaydi (.wordmark-light / .wordmark-dark). */
type Size = { className?: string; width: number; height: number; alt?: string };
export function Wordmark({
  className = '',
  width,
  height,
  alt = 'Unistay — Biz bilan qoling',
}: Size) {
  const main = useCmsImage('brand.logo.main'),
    light = useCmsImage('brand.logo.light') || main,
    dark = useCmsImage('brand.logo.dark') || main;
  return (
    <>
      <Logo
        img={light}
        slot="brand.logo.light"
        src="/unistay-wordmark.svg"
        className={className + ' wordmark-light'}
        {...{ width, height, alt }}
      />
      <Logo
        img={dark}
        slot="brand.logo.dark"
        src="/unistay-wordmark-dark.svg"
        className={className + ' wordmark-dark'}
        {...{ width, height, alt }}
      />
    </>
  );
}
/** Kvadrat belgi (mobil logotip): kurs kartasi, huquqiy sahifalar, poyga. */
export function BrandMark({
  src = '/unistay-logo.svg',
  slot = 'brand.logo.mobile',
  ...size
}: Size & { src?: string; slot?: string }) {
  return <Logo img={useCmsImage(slot)} slot={slot} src={src} {...size} />;
}
function Logo({
  img,
  slot,
  src,
  className = '',
  width,
  height,
  alt = '',
}: Size & { img: LiveImage | undefined; slot: string; src: string }) {
  const [broken, setBroken] = useState('');
  if (img && broken !== img.src)
    return (
      <CmsImg
        img={img}
        className={className.trim() + ' cms-logo'}
        alt={alt}
        sizes={width + 'px'}
        priority
        onError={() => setBroken(img.src)}
        data-cms-slot={slot}
      />
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className.trim() || undefined}
      src={src}
      alt={alt}
      width={width}
      height={height}
      data-cms-slot={slot}
    />
  );
}

/* Brauzer yorlig'i nomi, tavsifi, belgisi va ilova manifesti — nashr qilinganda almashadi. Manzillarda rasm kaliti
   yoki nashr raqami bor: brauzer va telefondagi eski nusxa o'zi yangilanadi. */
export function BrandHead() {
  const { lang } = useApp();
  const pub = useCmsPublic();
  const icon = useCmsImage('brand.favicon');
  const app = useCmsImage('brand.pwa');
  const name = cmsText(lang, 'Unistay', 'Unistay', 'Unistay', 'brand.name');
  const texts = pub.layers['*']?.texts;
  const own =
    !!texts &&
    Object.values(texts).some((t) => t && ('brand.name' in t || 'brand.description' in t));
  const about = own ? cmsText(lang, '', '', '', 'brand.description') : '';
  useEffect(() => {
    const clean = name.replace(/[\uFEFF\u200C\u2060]/g, '');
    if (clean && document.title !== clean) document.title = clean;
  }, [name]);
  useEffect(() => {
    if (about)
      document
        .querySelector('meta[name="description"]')
        ?.setAttribute('content', about.replace(/[\uFEFF\u200C\u2060]/g, ''));
  }, [about]);
  useEffect(() => {
    const key = (x: LiveImage | undefined) => {
      const k = x?.src.replace('/api/site/img/', '') || '';
      return MEDIA_KEY.test(k) ? k : '';
    };
    const link = (rel: string, href: string) => {
      const el = document.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!el) return;
      el.dataset.cmsHref ??= el.getAttribute('href') || '';
      const next = href || el.dataset.cmsHref;
      if (el.getAttribute('href') !== next) {
        if (rel === 'icon' && href) el.type = 'image/png';
        else if (rel === 'icon') el.type = 'image/svg+xml';
        el.setAttribute('href', next);
      }
    };
    const fav = key(icon),
      pwa = key(app);
    link('icon', fav ? `/api/site/icon?k=${fav}&s=32` : '');
    link('apple-touch-icon', pwa ? `/api/site/icon?k=${pwa}&s=180` : '');
    link('manifest', pub.rev && (own || pwa) ? '/api/site/manifest?v=' + pub.rev : '');
  }, [icon, app, pub.rev, own]);
  return null;
}

/** Sahifa foni: faqat o'qish va test bo'lmagan sahifalarda (uslubi — app/cms-theme.css). */
export function PageBackground() {
  const img = useCmsImage('design.background');
  if (!img) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="cms-page-bg"
      src={img.src}
      srcSet={
        img.small && img.w ? `${img.small} ${img.smallW || 640}w, ${img.src} ${img.w}w` : undefined
      }
      sizes="100vw"
      alt=""
      aria-hidden="true"
      decoding="async"
      style={img.focus ? { objectPosition: img.focus } : undefined}
      onError={(e) => (e.currentTarget.hidden = true)}
    />
  );
}
/** Kirish oynasi illustratsiyasi: qo'yilmagan bo'lsa — hech narsa chizilmaydi. */
export function LoginArt() {
  const img = useCmsImage('login.art');
  const [broken, setBroken] = useState('');
  if (!img || broken === img.src) return null;
  return (
    <CmsImg
      img={img}
      className="la-placed"
      sizes="320px"
      priority
      onError={() => setBroken(img.src)}
      data-cms-slot="login.art"
    />
  );
}
