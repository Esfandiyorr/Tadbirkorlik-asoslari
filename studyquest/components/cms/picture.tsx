'use client';
import { useState, type ReactNode } from 'react';
import { useApp } from '../provider';
import type { LiveImage } from '@/lib/cms/types';
import { useCmsImage } from './live';

/** Rasm tavsifi hozirgi tilda (bo'lmasa — o'zbekchasi); bezak rasmda bo'sh qoladi. */
const altOf = (img: LiveImage, lang: string) => img.alt?.[lang as 'uz'] || img.alt?.uz || '';

/** Nashr qilingan (yoki qoralamadagi) rasm: kichik nusxa, markaziy nuqta, tavsif. Yuklanmasa — oldingi rasm. */
export function CmsImg({
  img,
  className,
  sizes,
  alt,
  priority = false,
  onError,
  ...rest
}: {
  img: LiveImage;
  className?: string;
  sizes?: string;
  alt?: string;
  priority?: boolean;
  onError?: () => void;
} & Record<`data-${string}`, string | undefined>) {
  const { lang } = useApp();
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      className={className}
      src={img.src}
      srcSet={
        img.small && img.w ? `${img.small} ${img.smallW || 640}w, ${img.src} ${img.w}w` : undefined
      }
      sizes={img.small && img.w ? sizes || '(max-width: 760px) 92vw, 640px' : undefined}
      width={img.w}
      height={img.h}
      alt={altOf(img, lang) || alt || ''}
      style={img.focus ? { objectPosition: img.focus } : undefined}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      onError={onError}
    />
  );
}

/** Rasm joyi: nashr qilingan rasm bo'lsa — o'sha, bo'lmasa yoki yuklanmasa — children (saytning asl rasmi). */
export function CmsSlot({
  slot,
  className,
  sizes,
  alt,
  priority,
  children = null,
}: {
  slot: string;
  className?: string;
  sizes?: string;
  alt?: string;
  priority?: boolean;
  children?: ReactNode;
}) {
  const img = useCmsImage(slot);
  const [broken, setBroken] = useState('');
  if (!img || broken === img.src) return <>{children}</>;
  return (
    <CmsImg
      img={img}
      className={className}
      sizes={sizes}
      alt={alt}
      priority={priority}
      onError={() => setBroken(img.src)}
      data-cms-slot={slot}
    />
  );
}
