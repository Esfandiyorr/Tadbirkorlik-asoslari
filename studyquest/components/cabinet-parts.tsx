'use client';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { useCabinet } from './cabinet-feed';
import { SiteVisual } from './site-content';
import { hashOf, Lost, type Mine } from './today';
import { got, type Part } from '@/lib/cabinet';
import { visualPath } from '@/lib/site-visuals';
import type { Vars } from '@/lib/cms/runtime';

/* 🗂 Kabinet bo'limlari uchun umumiy qismlar. Har bo'limning o'z rasmi va rangi bor: asl dizaynda — chizilgan rasm
   (public/art), «Daftar»da — qalamda chizilgan doiradagi belgi, administrator «Rasmlar»da o'zinikini qo'yishi
   mumkin (joy kaliti: visual.cabinet.<bo'lim>). Rang — app/cabinet.css dagi --tint. */
export type T = (uz: string, en: string, ru: string, key?: string, vars?: Vars) => string;

export const Pic = ({
  id,
  icon,
  className = '',
}: {
  id: string;
  icon: string;
  className?: string;
}) => (
  <SiteVisual className={'cb-pic ' + className} imageKey={visualPath('cabinet', id)} icon={icon} />
);

/** Bitta bo'lim: rasmi, sarlavhasi, soni, ko'pi bilan bir necha qator va bitta «hammasi» tugmasi. */
export function Box({
  id,
  pic,
  title,
  count,
  all,
  className = '',
  children,
}: {
  id: string;
  /** bezak emojisi: rasmi lib/emoji-art.ts va lib/daftar-icons.ts dan */
  pic: string;
  title: string;
  /** 0 va noma'lum son ko'rsatilmaydi */
  count?: number;
  all?: { href: string; label: string };
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={'cb-box panel ' + className} data-box={id} aria-labelledby={'cb-' + id}>
      <header className="cb-box-head">
        <Pic id={id} icon={pic} />
        <h2 id={'cb-' + id}>{title}</h2>
        {!!count && <span className="cb-count">{count}</span>}
      </header>
      {children}
      {all && (
        <a className="cb-all" href={hashOf(all.href)}>
          {all.label} <ArrowRight size={16} aria-hidden="true" />
        </a>
      )}
    </section>
  );
}

export function Line({
  href,
  title,
  note,
  mark,
}: {
  href: string;
  title: string;
  note?: string;
  /** diqqat: new — yangilik (javob keldi, natija tayyor), late — muddati bugun yoki o'tgan */
  mark?: 'new' | 'late' | false;
}) {
  return (
    <li>
      <a href={hashOf(href)}>
        <span>
          <b>{title}</b>
          {note && <small className={mark ? 'is-' + mark : undefined}>{note}</small>}
        </span>
        <ArrowRight size={16} aria-hidden="true" />
      </a>
    </li>
  );
}

/** Manba holati: yo'lda, o'qib bo'lmadi yoki kelgan ro'yxat. */
export function Source<V>({
  part,
  mine,
  children,
}: {
  part: Part<V> | undefined;
  mine: Mine;
  children: (v: V) => ReactNode;
}) {
  const v = got(part);
  if (v !== undefined) return children(v);
  return mine.waiting ? <p className="cb-wait" aria-busy="true" /> : <Lost retry={mine.retry} />;
}

/** Bo'lim yopiq: javob kelgan, lekin shu maydon yo'q (xato emas). */
export const useClosed = () => {
  const { feed } = useCabinet();
  return (part: Part<unknown> | undefined) => !!feed && !part;
};
