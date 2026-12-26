'use client';
import { useState } from 'react';
import { BadgeCheck, EyeOff, Library, Lock, Pencil, Play } from 'lucide-react';
import { useApp } from '../provider';
import { useCmsImage } from '../cms/live';
import { tri } from './api';
import { BANK_CAT, arenaImg, type BankCat } from '@/lib/arena/bank';
import { gameOf, type ArenaGame } from '@/lib/arena/games';
import type { ArenaSetCard } from '@/lib/arena/types';

/* 🃏 Arena kartalari: o'yin (muqova va nomi) va savollar blankasi. Ranglar faqat sayt o'zgaruvchilaridan —
   hozirgi ikki dizayn, tungi rejim va keyin qo'shiladigan dizaynlar o'z-o'zidan qo'llanadi (app/arena-hub.css). */

/** O'yin muqovasi. Administrator «Dizayn va kontent → Brend → Arena muqovalari»da almashtiradi. */
export function GameCover({ id, eager }: { id: string; eager?: boolean }) {
  const slot = 'arena.cover.' + id;
  const own = useCmsImage(slot);
  const [broken, setBroken] = useState('');
  const base = gameOf(id)?.cover || '';
  const src = own && broken !== own.src ? own.src : base;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="ar-cover-img"
      src={src}
      alt=""
      width={800}
      height={500}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      style={own?.focus ? { objectPosition: own.focus } : undefined}
      onError={() => own && setBroken(own.src)}
      data-cms-slot={slot}
    />
  );
}

export function GameCard({ game, eager }: { game: ArenaGame; eager?: boolean }) {
  const { lang } = useApp();
  const L = tri(lang);
  return (
    <a className={'ar-game g-' + game.id} href={'#' + game.to}>
      <span className="ar-cover">
        <GameCover id={game.id} eager={eager} />
        <span className="ar-game-go" aria-hidden="true">
          <Play size={20} />
        </span>
      </span>
      <b>{L(...game.name)}</b>
      <small>{L(...game.text)}</small>
    </a>
  );
}

/** Blanka muqovasi: egasi qo'ygan rasm, bo'lmasa — yo'nalish belgisi va rangidan yig'ilgan bezak. */
export function SetCover({ cat, cover, eager }: { cat: BankCat; cover?: string; eager?: boolean }) {
  const [broken, setBroken] = useState('');
  const c = BANK_CAT[cat] || BANK_CAT.other;
  if (cover && broken !== cover)
    return (
      <span className="ar-cover">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="ar-cover-img"
          src={arenaImg(cover)}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setBroken(cover)}
        />
      </span>
    );
  return (
    <span
      className="ar-cover ar-cover-art"
      style={{ '--h': c.hue } as React.CSSProperties}
      aria-hidden="true"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={'/art/' + c.art + '.svg'} alt="" width={72} height={72} loading="lazy" />
    </span>
  );
}

export function useCatName() {
  const { lang } = useApp();
  const L = tri(lang);
  return (cat: BankCat) => L(...(BANK_CAT[cat] || BANK_CAT.other).name);
}

/** Muallif: UniStay, o'qituvchi (tasdiqlangan belgi bilan) yoki foydalanuvchi taxallusi. */
export function SetAuthor({ set }: { set: ArenaSetCard }) {
  const { lang } = useApp();
  const L = tri(lang);
  if (set.mine) return <>{L('Meniki', 'Mine', 'Мой', 'arena.mine-2.text')}</>;
  return (
    <>
      {set.by || L('Foydalanuvchi', 'User', 'Пользователь', 'arena.user.text')}
      {(set.staff || set.ready) && (
        <BadgeCheck
          size={14}
          className="ar-badge-ok"
          aria-label={
            set.ready
              ? L(
                  'UniStay tayyorlagan',
                  'Made by UniStay',
                  'Подготовил UniStay',
                  'arena.made-by-unistay.aria',
                )
              : L(
                  'O‘qituvchi tuzgan',
                  'Made by a teacher',
                  'Составил преподаватель',
                  'arena.made-by-teacher.aria',
                )
          }
        />
      )}
    </>
  );
}

export function SetTile({ set, to, eager }: { set: ArenaSetCard; to: string; eager?: boolean }) {
  const { lang } = useApp();
  const L = tri(lang);
  const cat = useCatName();
  return (
    <a className="ar-set" href={'#' + to}>
      <SetCover cat={set.cat} cover={set.cover} eager={eager} />
      <span className="ar-set-n">
        {L('{n} savol', '{n} questions', '{n} вопр.', 'arena.questions-3.label', { n: set.n })}
      </span>
      {set.hidden ? (
        <span className="ar-set-flag is-hidden">
          <EyeOff size={13} aria-hidden="true" />{' '}
          <span>{L('Yashirilgan', 'Hidden', 'Скрыт', 'arena.hidden.label')}</span>
        </span>
      ) : (
        set.mine && (
          <span className="ar-set-flag">
            {set.shared ? (
              <Library size={13} aria-hidden="true" />
            ) : (
              <Lock size={13} aria-hidden="true" />
            )}{' '}
            <span>
              {set.shared
                ? L('Kutubxonada', 'In the library', 'В библиотеке', 'arena.in-library.label')
                : L('Shaxsiy', 'Private', 'Личный', 'arena.private.label')}
            </span>
          </span>
        )
      )}
      <b>{set.title}</b>
      <small>
        {cat(set.cat)} · <SetAuthor set={set} />
      </small>
    </a>
  );
}

/** «Yangi blanka tuzish» — kutubxona to'rining birinchi kartasi. */
export function NewSetTile() {
  const { lang } = useApp();
  const L = tri(lang);
  return (
    <a className="ar-set ar-set-new" href="#arena/blanka/yangi">
      <span className="ar-cover" aria-hidden="true">
        <Pencil size={30} />
      </span>
      <b>
        {L(
          'Yangi blanka tuzish',
          'Create a question set',
          'Создать бланк',
          'arena.create-question-set.label',
        )}
      </b>
      <small>
        {L(
          'O‘z savollaringiz, nomi va rasmi bilan',
          'Your own questions, title and picture',
          'Свои вопросы, название и картинка',
          'arena.own-questions-title-picture.text',
        )}
      </small>
    </a>
  );
}
