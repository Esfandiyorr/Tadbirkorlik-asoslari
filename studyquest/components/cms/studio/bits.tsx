'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { PAGES, textDef, textName } from '@/lib/cms/registry';
import { slotOf } from '@/lib/cms/slots';
import { ANY, LAYOUT_KEY, type ImageValue, type ItemRef, type ItemValue } from '@/lib/cms/types';
import type { Lang } from '@/lib/types';
import { useDesk } from '../desk';

/* 🧩 Studiya bo'limlari uchun mayda umumiy qismlar. */
export const LANG_TITLE: Record<Lang, string> = { uz: 'O‘zbekcha', ru: 'Ruscha', en: 'Inglizcha' };
export const LANGS: Lang[] = ['uz', 'ru', 'en'];

export function Seg<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: readonly { id: T; name: ReactNode; off?: boolean }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="st-seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          disabled={disabled || o.off}
          onClick={() => onChange(o.id)}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}
export function Badge({ tone, children }: { tone: 'draft' | 'live' | 'off'; children: ReactNode }) {
  return <span className={'st-badge is-' + tone}>{children}</span>;
}
/** Dizayn tanlash: hamma dizaynlar yoki bittasi. */
/** Yopiq «Nashr qilish» tugmasi yonida sababi aytiladi — aks holda administrator buni nosozlik deb o'ylaydi. */
export function NoPublish() {
  return useDesk().can('publish') ? null : (
    <p className="bo-hint cv-nopublish">
      Sizda «Nashr qilish» vakolati yo‘q. Qoralamani saqlang — uni vakolatli administrator nashr
      qiladi.
    </p>
  );
}
export function DesignSelect({
  value,
  onChange,
  any = true,
  label = 'Dizayn',
}: {
  value: string;
  onChange: (v: string) => void;
  any?: boolean;
  label?: string;
}) {
  const { themes } = useDesk();
  return (
    <label className="ad-field">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {any && <option value={ANY}>Hamma dizaynlarda</option>}
        {themes?.builtins.map((x) => (
          <option key={x.id} value={x.id}>
            Faqat «{x.name}»
          </option>
        ))}
        {themes?.themes
          .filter((x) => x.status !== 'archived' || x.id === value)
          .map((x) => (
            <option key={x.id} value={x.id}>
              Faqat «{x.name}»
            </option>
          ))}
      </select>
    </label>
  );
}
/** Element nomi oddiy tilda: sahifa → bo'lim va nomi. */
export function refTitle(r: Pick<ItemRef, 'kind' | 'key'>) {
  if (r.kind === 'text') {
    const d = textDef(r.key);
    return d
      ? { page: PAGES[d.p]?.[0] || d.p, section: d.s, name: textName(d) }
      : { page: '', section: '', name: 'O‘chirilgan matn' };
  }
  if (r.key === LAYOUT_KEY)
    return { page: 'Bosh sahifa', section: 'Bo‘limlar', name: 'Bo‘limlar tartibi' };
  const s = slotOf(r.key);
  return s
    ? { page: PAGES[s.p]?.[0] || s.p, section: s.s, name: s.name }
    : { page: '', section: '', name: 'Rasm' };
}
/** Qiymatni ko'rsatish: matn, rasm yoki tartib. */
export function ValueView({
  kind,
  value,
  base,
}: {
  kind: string;
  value: ItemValue | { none: true } | undefined;
  /** qiymat yo'q bo'lsa ko'rinadigan standart */
  base?: ReactNode;
}) {
  const none =
    value === null || value === undefined || (typeof value === 'object' && 'none' in value);
  if (none) return <span className="st-value is-none">{base || 'Standart'}</span>;
  if (kind === 'image') {
    const v = value as ImageValue;
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="st-value-img" src={v.small || v.src} alt="" loading="lazy" />;
  }
  if (kind === 'layout') return <span className="st-value">Bo‘limlar tartibi o‘zgartirilgan</span>;
  return <span className="st-value">{String(value)}</span>;
}
/** Maydon ochilganda fokus — oyna ichida ishlaydi (autoFocus <dialog> bilan har doim ishlamaydi). */
export function useFocusOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (matchMedia('(pointer: fine)').matches) ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}
