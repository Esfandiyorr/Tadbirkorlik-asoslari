'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { Wordmark } from './cms/brand';
import { TravelLink } from './travel-link';
import type { TravelStyle } from '@/lib/travel-link';

/** Menyu tepada (components/menu-place.tsx): UniStay belgisi, asosiy bo'limlar, «Yana», «Travel» va «Kabinet» — hamma dizaynda. */
export function DaftarNav({
  links,
  active,
  cabinet,
  cabinetHref = '#profile',
  more,
  tools,
  travel,
}: {
  links: { id: string; label: string }[];
  active: string;
  cabinet: string;
  cabinetHref?: string;
  /** «Yana» tugmasi yozuvi */
  more: string;
  /** savollar va xodim bo'limlari (yon menyudagi bilan bir xil) */
  tools: ReactNode;
  /** ✈️ «Travel» tugmasi ko'rinishi (yo'q — o'chirilgan) */
  travel?: TravelStyle;
}) {
  const nav = useRef<HTMLElement>(null),
    ruler = useRef<HTMLDivElement>(null),
    box = useRef<HTMLDivElement>(null),
    trip = useRef<HTMLAnchorElement>(null);
  // qatorga nechta havola sig'adi: qolgani «Yana» ichida (til, kenglik yoki bo'limlar soni o'zgarsa qayta hisoblanadi)
  const [fit, setFit] = useState(links.length),
    [open, setOpen] = useState(false);
  const names = links.map((l) => l.label).join('|');
  useLayoutEffect(() => {
    const el = nav.current,
      row = ruler.current;
    if (!el || !row) return;
    const measure = () => {
      const width = el.clientWidth;
      if (!width) return; // telefonda bu menyu ko'rinmaydi
      const gap = 4,
        sizes = Array.from(row.children, (x) => x.getBoundingClientRect().width + gap),
        button = sizes.pop() || 0;
      // «Travel» doim ko'rinadi: joyi avvaldan ajratiladi
      let used = button + (trip.current ? trip.current.offsetWidth + gap * 2 : 0),
        n = 0;
      while (n < sizes.length && used + sizes[n] <= width) used += sizes[n++];
      setFit(n);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    watch.observe(row); // shrift yuklanganda yozuvlar kengayadi
    return () => watch.disconnect();
  }, [names, more, travel]);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      box.current?.querySelector('button')?.focus();
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  const link = (l: { id: string; label: string }) => (
    <a
      key={l.id}
      href={'#' + l.id}
      className={active === l.id ? 'active' : ''}
      aria-current={active === l.id ? 'page' : undefined}
    >
      {l.label}
    </a>
  );
  return (
    <>
      <a className="daftar-brand" href="#home">
        <Wordmark width={120} height={46} alt="Unistay" />
      </a>
      <nav className="daftar-nav" aria-label="Menyu" ref={nav}>
        <div className="daftar-ruler" aria-hidden="true" ref={ruler}>
          {links.map((l) => (
            <span key={l.id}>{l.label}</span>
          ))}
          <span>
            {more} <ChevronDown size={16} />
          </span>
        </div>
        {links.slice(0, fit).map(link)}
        <div className="daftar-more" ref={box}>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="daftar-more-panel"
            onClick={() => setOpen(!open)}
          >
            {more} <ChevronDown size={16} aria-hidden="true" />
          </button>
          <div
            id="daftar-more-panel"
            className="daftar-more-panel"
            hidden={!open}
            onClick={(e) => {
              if ((e.target as Element).closest('a')) setOpen(false);
            }}
          >
            {links.slice(fit).map(link)}
            {tools}
          </div>
        </div>
        {travel && <TravelLink look={travel} ref={trip} />}
      </nav>
      <a className="daftar-cabinet" href={cabinetHref}>
        {cabinet} <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </>
  );
}
