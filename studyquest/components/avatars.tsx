'use client';
import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { useApp } from './provider';
import { AvatarPicker } from './parts';
import { BUILTIN_AVATARS, type AvatarItem, type AvatarShop } from '@/lib/avatars';
import { tr } from '@/lib/points';
import type { Lang } from '@/lib/types';
import type { Vars } from '@/lib/cms/runtime';

/* 🎭 Avatarlar: kutubxona (tanlash oynasi), bosh sahifadagi avatar kartochkasi va umumiy reyting ma'lumoti. */

export type BoardEntry = {
  id: string;
  name: string;
  classId: string;
  academicPoints?: number;
  today?: number;
  /** shu hafta (dushanbadan, Toshkent) to'plangan ball */
  week?: number;
  avatar?: string;
  /** 💎 obunachi profil bezagi (lib/premium-look.ts) */
  pm?: string;
};
export type AvatarMe = {
  place: number;
  top: boolean;
  allowed: boolean;
  can: boolean;
  avatar: string | null;
  /** 💎 obuna orqali */
  premium?: boolean;
  /** 💳 sotib olingan muddat tugash vaqti */
  pass?: number | null;
  via?: 'top' | 'allow' | 'premium' | 'pass' | 'admin' | null;
  /** huquq tugagani uchun bo'shatilgan avatar (bir marta ko'rsatiladi) */
  lost?: { a: string; at: number } | null;
  /** «to'lov qildim» so'rovi yuborilgan vaqt */
  order?: number | null;
  canBuy?: boolean;
};
type AvatarState = {
  owners: Record<string, string>;
  me: AvatarMe | null;
  catalog?: AvatarItem[];
  shop?: AvatarShop;
};
export type BoardResponse = { leaderboard?: BoardEntry[]; avatars?: AvatarState; error?: string };

/* Kutubxona ro'yxati (asl qahramonlar + administrator yuklaganlari) serverdan reyting bilan birga keladi.
   Kelguncha — asl 10 tasi. */
export let catalog = new Map<string, AvatarItem>(BUILTIN_AVATARS.map((a) => [a.id, a]));
let catalogList: AvatarItem[] = BUILTIN_AVATARS;
export function setAvatarCatalog(list?: AvatarItem[]) {
  if (!list?.length) return;
  catalogList = list;
  catalog = new Map(list.map((a) => [a.id, a]));
}
export const avatarList = () => catalogList;

/** Umumiy reyting va avatarlar holati (reyting sahifasi va bosh sahifa uchun). */
export function useAcademicBoard(enabled = true) {
  const { request } = useApp();
  const [rows, setRows] = useState<BoardEntry[]>([]),
    [avatars, setAvatars] = useState<AvatarState>({ owners: {}, me: null }),
    [loading, setLoading] = useState(enabled),
    [error, setError] = useState('');
  const apply = useCallback((v: BoardResponse) => {
    setAvatarCatalog(v.avatars?.catalog);
    setRows(v.leaderboard || []);
    setAvatars(v.avatars || { owners: {}, me: null });
  }, []);
  const load = useCallback(async () => {
    const r = await request('/api/platform?view=academic'),
      v = (await r.json()) as BoardResponse;
    if (!r.ok) throw new Error(v.error);
    apply(v);
    setError('');
  }, [request, apply]);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    setLoading(true);
    load()
      .catch((e) => live && setError((e as Error).message))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [load, enabled]);
  return { rows, avatars, loading, error, apply, load };
}
export type AcademicBoard = ReturnType<typeof useAcademicBoard>;

/** Avatar rasmi yoki rangsiz soya (avatar hali yo'q). */
export function AvatarFigure({ id, className = '' }: { id?: string | null; className?: string }) {
  const item = id ? catalog.get(id) : undefined;
  if (item)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        loading="lazy"
        decoding="async"
        className={'av-figure ' + className}
        src={item.src}
        alt=""
        draggable={false}
      />
    );
  return (
    <svg className={'av-figure av-empty ' + className} viewBox="0 0 64 80" aria-hidden="true">
      <circle cx="32" cy="21" r="14" />
      <path d="M5 80c0-21 11.5-33 27-33s27 12 27 33z" />
    </svg>
  );
}

export const avatarName = (id: string, lang: Lang) => {
  const item = catalog.get(id);
  return item ? tr(lang, ...item.name) : '';
};

/** Bosh sahifadan avatar tanlash yoki almashtirish. */
export function HeroAvatar({
  board,
  compact = false,
}: {
  board: AcademicBoard;
  compact?: boolean;
}) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [open, setOpen] = useState(false);
  const me = board.avatars.me,
    id = me?.avatar;
  return (
    <>
      <button
        type="button"
        className={'hero-avatar' + (id ? ' has' : '') + (compact ? ' is-compact' : '')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        aria-label={
          id
            ? L('Avatarim', 'My avatar', 'Мой аватар', 'home.my-avatar.aria') +
              ': ' +
              avatarName(id, lang) +
              ' — ' +
              L('almashtirish', 'change', 'сменить', 'home.change.aria')
            : L('Avatar qo‘yish', 'Set an avatar', 'Поставить аватар', 'home.set-avatar.aria')
        }
      >
        {id ? (
          <>
            <span className="hero-avatar-stage">
              <AvatarFigure id={id} />
            </span>
            <span className="hero-avatar-swap" aria-hidden="true">
              <RefreshCw size={15} />
            </span>
          </>
        ) : (
          <>
            {/* avatar hali yo'q — joy bo'sh turadi; bosilsa avatarlar rasmlari ochiladi */}
            <span className="hero-avatar-stage hero-avatar-empty" aria-hidden="true">
              <Plus size={34} strokeWidth={2.4} />
            </span>
            <span className="hero-avatar-label">
              <b>
                {L('Avatar qo‘yish', 'Set an avatar', 'Поставить аватар', 'home.set-avatar.button')}
              </b>
              {me?.lost && (
                <small>
                  {L(
                    'Avatar bo‘shatildi',
                    'Avatar freed',
                    'Аватар освобождён',
                    'home.avatar-freed.text',
                  )}
                </small>
              )}
            </span>
          </>
        )}
      </button>
      {open && <AvatarPicker board={board} onClose={() => setOpen(false)} />}
    </>
  );
}
