'use client';
import type { Ref } from 'react';
import { Plane } from 'lucide-react';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import { travelHref, type TravelStyle } from '@/lib/travel-link';

/* ✈️ «Travel» — turfirma saytiga havola (lib/travel-link.ts). Bitta tugma, menyu qayerda bo'lsa o'sha yerda:
   tepada «Yana»dan keyin, chapda ustunning pastida, telefonda ☰ menyuda; ustun yig'ilganda faqat samolyot belgisi. */
export function TravelLink({
  look,
  mini = false,
  ref,
}: {
  look: TravelStyle;
  /** ustun yig'ilgan: yozuvsiz, nomi sichqoncha ustida chiqadi */
  mini?: boolean;
  ref?: Ref<HTMLAnchorElement>;
}) {
  const { lang } = useApp();
  const name = tr(lang, 'Travel', 'Travel', 'Travel', 'menu.travel.label');
  return (
    <a
      ref={ref}
      className={'travel-link is-' + look + (mini ? ' is-mini' : '')}
      href={travelHref(lang)}
      target="_blank"
      rel="noopener"
      title={mini ? name : undefined}
      aria-label={tr(
        lang,
        '{name} — yangi oynada ochiladi',
        '{name} — opens in a new window',
        '{name} — откроется в новом окне',
        'menu.travel.aria',
        { name },
      )}
    >
      <Plane size={18} aria-hidden="true" />
      {!mini && <span>{name}</span>}
    </a>
  );
}
