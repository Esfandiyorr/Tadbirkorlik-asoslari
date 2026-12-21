'use client';
import {
  Compass,
  Flame,
  Gem,
  Mountain,
  Rocket,
  Shield,
  Star,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { TEAMS, type ArenaMode } from '@/lib/arena/core';
import type { ArenaLogo } from '@/lib/arena/types';
import type { Lang } from '@/lib/types';

/* 🎨 09: Arena rasmlari — o'zimiz chizgan SVG (tashqi fayl yo'q, tez yuklanadi). Ranglar sayt o'zgaruvchilaridan
   (--violet, --surface …): «Daftar» dizaynida o'z-o'zidan daftar rangiga o'tadi. Harakat — yengil suzish, faqat
   «harakatni kamaytirish» o'chiq bo'lsa (app/arena.css). */

/** Bosh sahifa: sahna — katta ekranda savol kartasi, to'rtta javob, shohsupa va konfetti. */
export function ArenaHeroArt() {
  return (
    <svg className="ar-hero-art" viewBox="0 0 320 220" role="presentation" aria-hidden="true">
      <defs>
        <linearGradient id="ar-screen" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--violet)" stopOpacity="0.18" />
          <stop offset="1" stopColor="var(--violet)" stopOpacity="0.04" />
        </linearGradient>
      </defs>
      <ellipse cx="160" cy="200" rx="140" ry="14" fill="var(--violet)" opacity="0.08" />
      {/* ekran */}
      <g className="ar-float ar-f1">
        <rect
          x="58"
          y="18"
          width="204"
          height="122"
          rx="16"
          fill="var(--surface)"
          stroke="var(--border)"
          strokeWidth="2"
        />
        <rect x="58" y="18" width="204" height="122" rx="16" fill="url(#ar-screen)" />
        <rect x="78" y="34" width="110" height="10" rx="5" fill="var(--text)" opacity="0.78" />
        <rect x="78" y="50" width="76" height="8" rx="4" fill="var(--muted)" opacity="0.45" />
        <circle cx="236" cy="44" r="13" fill="none" stroke="var(--border)" strokeWidth="4" />
        <path
          d="M236 31 a13 13 0 0 1 12.4 17"
          fill="none"
          stroke="var(--violet)"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <rect x="78" y="70" width="80" height="24" rx="8" fill="#2563eb" opacity="0.9" />
        <rect x="164" y="70" width="80" height="24" rx="8" fill="#ea580c" opacity="0.9" />
        <rect x="78" y="100" width="80" height="24" rx="8" fill="#16a34a" opacity="0.9" />
        <rect x="164" y="100" width="80" height="24" rx="8" fill="#7c3aed" opacity="0.9" />
        <path
          d="M112 82 l6 6 l12 -12"
          fill="none"
          stroke="#fff"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      {/* shohsupa */}
      <g>
        <rect
          x="104"
          y="160"
          width="40"
          height="36"
          rx="6"
          fill="var(--soft-violet)"
          stroke="var(--border)"
        />
        <rect x="144" y="146" width="40" height="50" rx="6" fill="var(--violet)" opacity="0.85" />
        <rect
          x="184"
          y="170"
          width="40"
          height="26"
          rx="6"
          fill="var(--soft-violet)"
          stroke="var(--border)"
        />
        <text x="164" y="178" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff">
          1
        </text>
        <text
          x="124"
          y="185"
          textAnchor="middle"
          fontSize="14"
          fontWeight="800"
          fill="var(--muted)"
        >
          2
        </text>
        <text
          x="204"
          y="188"
          textAnchor="middle"
          fontSize="13"
          fontWeight="800"
          fill="var(--muted)"
        >
          3
        </text>
      </g>
      {/* konfetti */}
      <g className="ar-float ar-f2">
        <circle cx="34" cy="56" r="5" fill="#ea580c" opacity="0.8" />
        <rect
          x="282"
          y="76"
          width="9"
          height="9"
          rx="2"
          fill="#16a34a"
          opacity="0.75"
          transform="rotate(18 286 80)"
        />
        <circle cx="292" cy="30" r="4" fill="var(--violet)" opacity="0.7" />
        <rect
          x="24"
          y="120"
          width="8"
          height="8"
          rx="2"
          fill="#2563eb"
          opacity="0.7"
          transform="rotate(-20 28 124)"
        />
        <path
          d="M270 150 l5 9 l9 -5"
          fill="none"
          stroke="#ca8a04"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/** Tur kartasi rasmi: klassik (savol va taymer), poyga (yo'laklar va bayroq), brend (belgilar to'ri). */
export function ModeArt({ mode }: { mode: ArenaMode }) {
  if (mode === 'race')
    return (
      <svg className="ar-mode-art" viewBox="0 0 120 72" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <rect
              x="6"
              y={10 + i * 20}
              width="108"
              height="14"
              rx="7"
              fill="var(--surface-soft)"
              stroke="var(--border)"
            />
            <circle
              className={'ar-float ar-f' + (i + 1)}
              cx={[70, 48, 30][i]}
              cy={17 + i * 20}
              r="6"
              fill={['#2563eb', '#ea580c', '#16a34a'][i]}
            />
          </g>
        ))}
        <path
          d="M104 4 v62"
          stroke="var(--text)"
          strokeWidth="2"
          strokeDasharray="4 3"
          opacity="0.5"
        />
        <path d="M104 4 h10 l-3 4 l3 4 h-10" fill="var(--violet)" />
      </svg>
    );
  if (mode === 'brand')
    return (
      <svg className="ar-mode-art" viewBox="0 0 120 72" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect
            key={i}
            x={10 + (i % 3) * 34}
            y={8 + Math.floor(i / 3) * 30}
            width="28"
            height="24"
            rx="6"
            fill="var(--surface-soft)"
            stroke="var(--border)"
          />
        ))}
        <circle cx="27" cy="20" r="6" fill="#db2777" opacity="0.85" />
        <path d="M54 26 l7 -12 l7 12 z" fill="#2563eb" opacity="0.85" />
        <rect x="84" y="14" width="18" height="12" rx="3" fill="#16a34a" opacity="0.85" />
        <g className="ar-float ar-f2">
          <circle
            cx="78"
            cy="48"
            r="11"
            fill="var(--surface)"
            stroke="var(--violet)"
            strokeWidth="3"
          />
          <path d="M86 56 l10 10" stroke="var(--violet)" strokeWidth="4" strokeLinecap="round" />
        </g>
      </svg>
    );
  return (
    <svg className="ar-mode-art" viewBox="0 0 120 72" aria-hidden="true">
      <rect
        x="10"
        y="6"
        width="100"
        height="60"
        rx="10"
        fill="var(--surface)"
        stroke="var(--border)"
        strokeWidth="1.5"
      />
      <rect x="20" y="15" width="52" height="6" rx="3" fill="var(--text)" opacity="0.7" />
      <rect x="20" y="36" width="36" height="10" rx="4" fill="#2563eb" opacity="0.85" />
      <rect x="62" y="36" width="36" height="10" rx="4" fill="#ea580c" opacity="0.85" />
      <rect x="20" y="50" width="36" height="10" rx="4" fill="#16a34a" opacity="0.85" />
      <rect x="62" y="50" width="36" height="10" rx="4" fill="#7c3aed" opacity="0.85" />
      <g className="ar-float ar-f1">
        <circle cx="94" cy="19" r="8" fill="none" stroke="var(--border)" strokeWidth="3" />
        <path
          d="M94 11 a8 8 0 0 1 7.6 10.5"
          fill="none"
          stroke="var(--violet)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

const ICON: Record<string, LucideIcon> = {
  rocket: Rocket,
  compass: Compass,
  mountain: Mountain,
  star: Star,
  zap: Zap,
  gem: Gem,
  flame: Flame,
  shield: Shield,
};
export const teamName = (key: string, lang: Lang) => {
  const t = TEAMS[key];
  if (!t) return key.toUpperCase();
  return lang === 'en' ? t.en : lang === 'ru' ? t.ru : t.uz;
};
/** Jamoa belgisi: rangli doira ichida ikonka va nomi (rang yolg'iz emas). */
export function TeamBadge({ team, lang, size = 34 }: { team: string; lang: Lang; size?: number }) {
  const t = TEAMS[team];
  const Icon = ICON[t?.icon || 'star'] || Star;
  return (
    <span className="ar-team-badge" style={{ ['--team' as string]: t?.color || '#475569' }}>
      <span className="ar-team-dot" style={{ width: size, height: size }} aria-hidden="true">
        <Icon size={Math.round(size * 0.55)} />
      </span>
      <b>{teamName(team, lang)}</b>
    </span>
  );
}

/** Brend belgisi (SVG yo'li). */
export function BrandLogo({ logo, size = 120 }: { logo: ArenaLogo; size?: number }) {
  return (
    <svg
      className="ar-logo"
      viewBox={logo.vb || '0 0 24 24'}
      width={size}
      height={size}
      role="img"
      aria-label="Brend belgisi"
    >
      <path d={logo.d} fill={/^#(?:f{3}|f{6})$/i.test(logo.hex) ? '#111827' : logo.hex} />
    </svg>
  );
}
