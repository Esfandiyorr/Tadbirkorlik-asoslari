'use client';
import type { DesignCard } from '@/lib/cms/types';
import { CmsImg } from './picture';

/** Dizayn namunasi: muqovasi bo'lsa — rasm, bo'lmasa — dizaynning o'z ranglaridan chizilgan kichik sahifa. */
export function DesignSwatch({ design }: { design: Pick<DesignCard, 'cover' | 'colors'> }) {
  if (design.cover) return <CmsImg img={design.cover} className="cms-swatch-img" sizes="240px" />;
  const c = design.colors.light;
  return (
    <svg className="cms-swatch-img" viewBox="0 0 240 160" aria-hidden="true">
      <rect width="240" height="160" fill={c.page} />
      <rect width="240" height="26" fill={c.menu} />
      <rect x="14" y="9" width="44" height="8" rx="4" fill={c.title} />
      <rect x="182" y="7" width="44" height="12" rx="6" fill={c.button} />
      <rect x="14" y="42" width="120" height="12" rx="6" fill={c.title} />
      <rect x="14" y="62" width="150" height="7" rx="3.5" fill={c.muted} />
      <g fill={c.card} stroke={c.border}>
        <rect x="14" y="84" width="66" height="60" rx="8" />
        <rect x="87" y="84" width="66" height="60" rx="8" />
        <rect x="160" y="84" width="66" height="60" rx="8" />
      </g>
      {[22, 95, 168].map((x, i) => (
        <g key={x}>
          <rect x={x} y="94" width="38" height="7" rx="3.5" fill={c.text} />
          <rect x={x} y="108" width="50" height="5" rx="2.5" fill={c.border} />
          <rect x={x} y="108" width={16 + i * 12} height="5" rx="2.5" fill={c.progress} />
          <rect x={x} y="124" width="28" height="11" rx="5.5" fill={c.button} />
        </g>
      ))}
    </svg>
  );
}
