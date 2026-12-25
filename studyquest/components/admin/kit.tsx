'use client';
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, CloudOff, RotateCcw, X } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { responseError, type RequestError } from '@/lib/outcome';

/* 🧰 10: admin bo'limlari uchun umumiy qismlar — so'rov, oyna (klaviatura bilan boshqariladi), tasdiq, sahifalash. */

/** JSON so'rov: xatoda server matni, holati va kodi saqlanadi. Tarmoq uzilsa — tushunarli matn. */
export function useSend() {
  const { request } = useApp();
  return useCallback(
    async <T,>(url: string, body?: unknown): Promise<T> => {
      let r: Response;
      try {
        r = await request(
          url,
          body === undefined
            ? undefined
            : {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
              },
        );
      } catch (e) {
        if (!(e instanceof TypeError)) throw e;
        throw Object.assign(
          new Error('Internet yoki server javob bermadi. Qayta urinib ko‘ring.'),
          {
            status: 0,
          },
        );
      }
      if (!r.ok) throw await responseError(r, 'Amal bajarilmadi. Qayta urining.');
      return (await r.json()) as T;
    },
    [request],
  );
}
/** Bo'lim ma'lumoti: yuklash, qayta urinish va amal. Amal javobi — yangi holat (server doim to'liq qaytaradi). */
export function useAdminData<T>(url: string) {
  const send = useSend();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState('');
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    setBusy('load');
    try {
      const v = await send<T>(url);
      if (mine === turn.current) {
        setData(v);
        setError(null);
      }
    } catch (e) {
      if (mine === turn.current) setError(e as RequestError);
    } finally {
      if (mine === turn.current) setBusy('');
    }
  }, [send, url]);
  useEffect(() => {
    void load();
    return () => {
      turn.current++;
    };
  }, [load]);
  return { data, setData, error, busy, setBusy, load, send };
}

/** «Ma'lumot olinmadi» — soxta 0 o'rniga. */
export function LoadFail({
  text = 'Ma’lumot olinmadi',
  detail,
  retry,
  busy,
}: {
  text?: string;
  detail?: string;
  retry: () => void;
  busy?: boolean;
}) {
  return (
    <div className="ad-fail" role="alert">
      <CloudOff size={20} aria-hidden="true" />
      <span>
        <b>{text}</b>
        {detail && <small>{detail}</small>}
      </span>
      <Button size="sm" variant="outline" disabled={busy} onClick={retry}>
        <RotateCcw size={15} />
        Qayta urinish
      </Button>
    </div>
  );
}

/** Oyna: brauzerning <dialog> i — Esc yopadi, fokus ichida qoladi va yopilganda joyiga qaytadi. */
export function Sheet({
  title,
  onClose,
  children,
  wide,
  closeLabel = 'Yopish',
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  /** foydalanuvchi oynalarida — tanlangan tilda */
  closeLabel?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const d = ref.current;
    const back = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={'ad-sheet' + (wide ? ' is-wide' : '')}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="ad-sheet-in">
        <header>
          <h3 id={id}>{title}</h3>
          <button type="button" className="ad-icon" aria-label={closeLabel} onClick={onClose}>
            <X size={19} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

/** Tasdiq: nechta yozuvga ta'sir qilishi va qaytarib bo'ladimi — aniq aytiladi. */
export function Confirm({
  title,
  text,
  count,
  yes,
  no = 'Bekor qilish',
  danger,
  busy,
  onYes,
  onClose,
  children,
}: {
  title: string;
  text: string;
  count?: number;
  yes: string;
  no?: string;
  danger?: boolean;
  busy?: boolean;
  onYes: () => void;
  onClose: () => void;
  children?: ReactNode;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="ad-text">{text}</p>
      {count !== undefined && (
        <p className="ad-count">
          Ta’sir qiladigan yozuvlar: <b>{count} ta</b>
        </p>
      )}
      {children}
      <div className="ad-actions">
        <Button variant={danger ? 'danger' : 'default'} disabled={busy} onClick={onYes}>
          {yes}
        </Button>
        <Button variant="outline" onClick={onClose}>
          {no}
        </Button>
      </div>
    </Sheet>
  );
}

export function Pager({
  page,
  pages,
  total,
  onPage,
}: {
  page: number;
  pages: number;
  total: number;
  onPage: (p: number) => void;
}) {
  if (pages < 2) return null;
  return (
    <nav className="ad-pager" aria-label="Sahifalar">
      <Button
        size="sm"
        variant="outline"
        aria-label="Oldingi sahifa"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft size={16} />
      </Button>
      <span role="status">
        {page} / {pages} · jami {total} ta
      </span>
      <Button
        size="sm"
        variant="outline"
        aria-label="Keyingi sahifa"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        <ChevronRight size={16} />
      </Button>
    </nav>
  );
}

const TZ = { timeZone: 'Asia/Tashkent' } as const;
/** «22.12, 14:05» — Toshkent vaqti. */
export const timeText = (at: number) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      ...TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .formatToParts(new Date(at))
      .map((x) => [x.type, x.value]),
  );
  const year = new Intl.DateTimeFormat('en-GB', { ...TZ, year: 'numeric' }).format(new Date());
  return `${p.day}.${p.month}${p.year === year ? '' : '.' + p.year}, ${p.hour}:${p.minute}`;
};
/** Toshkent vaqti (UTC+5, yozgi vaqt yo'q): <input type="datetime-local"> ↔ millisekund. */
export const toLocalInput = (at: number | undefined) =>
  at ? new Date(at + 5 * 3600_000).toISOString().slice(0, 16) : '';
export const fromLocalInput = (v: string) =>
  v ? Date.parse(v + ':00Z') - 5 * 3600_000 : undefined;
export const isStale = (e: unknown) => (e as RequestError)?.code === 'STALE';
