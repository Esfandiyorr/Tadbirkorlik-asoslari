'use client';
import { useCallback, useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { Button } from '../../ui/button';
import { Confirm, LoadFail, timeText, useSend } from '../../admin/kit';
import { PAGES, defaultText, textDef } from '@/lib/cms/registry';
import {
  ANY,
  PERM_TITLE,
  itemId,
  type CmsPerm,
  type HistoryRow,
  type ItemRef,
  type ItemValue,
} from '@/lib/cms/types';
import type { Lang } from '@/lib/types';
import { useDesk } from '../desk';
import { LANG_TITLE, ValueView, refTitle } from './bits';

/* 🧾 «O'zgarishlar tarixi»: kim, qachon, qayerda, nimani o'zgartirgani; eski va yangi qiymat; bittasini yoki butun
   nashrni ortga qaytarish. Tiklash ham tarixga yangi yozuv bo'lib tushadi — hech narsa o'chmaydi. */
const ACTION: Record<HistoryRow['action'], string> = {
  publish: 'Nashr qilindi',
  restore: 'Oldingi versiya tiklandi',
  reset: 'Standartga qaytarildi',
  mode: 'Tizim holati o‘zgardi',
  perms: 'Vakolat o‘zgardi',
  theme: 'Dizayn o‘zgardi',
  plan: 'Reja o‘zgardi',
  media: 'Kutubxona o‘zgardi',
  import: 'Dizayn import qilindi',
};
const KIND: Record<string, string> = {
  text: 'Matn',
  image: 'Rasm',
  layout: 'Bo‘limlar tartibi',
  theme: 'Dizayn',
  plan: 'Reja',
  media: 'Rasm fayli',
  config: 'Sozlama',
};
const MODE: Record<string, string> = {
  test: 'yopiq sinov',
  all: 'hammaga ochiq',
  off: 'o‘chirilgan',
};
const STATUS: Record<string, string> = {
  draft: 'qoralama',
  published: 'nashr qilingan',
  off: 'vaqtincha o‘chirilgan',
  archived: 'arxivda',
  active: 'kutubxonada',
};
const ACCESS: Record<string, string> = {
  all: 'hammaga',
  premium: 'Premium',
  admin: 'administrator sinovi',
  pilot: 'sinov guruhi',
  period: 'muddatli',
};
/** Sozlama yozuvlari ham oddiy tilda (JSON ko'rsatilmaydi). */
export function plainValue(kind: string, v: unknown): string {
  if (v === null || v === undefined || (typeof v === 'object' && 'none' in (v as object)))
    return '—';
  if (kind === 'config')
    return Array.isArray(v)
      ? v.length
        ? v.map((x) => PERM_TITLE[x as CmsPerm] || x).join(', ')
        : 'vakolatsiz'
      : MODE[String(v)] || String(v);
  const x = v as Record<string, unknown>;
  if (kind === 'theme')
    return `«${x.name}», ${STATUS[String(x.status)] || x.status}, ${ACCESS[String(x.access)] || ''}${x.n ? `, ${x.n}-versiya` : ''}`;
  if (kind === 'plan')
    return `«${x.title}», ${timeText(Number(x.start))} — ${timeText(Number(x.end))}${x.on ? '' : ', o‘chirilgan'}`;
  if (kind === 'media')
    return `«${x.name}»${x.n ? `, ${x.n}-versiya` : ''}${x.status ? `, ${STATUS[String(x.status)] || x.status}` : ''}`;
  return String(v);
}
const isItem = (x: HistoryRow) => ['text', 'image', 'layout'].includes(x.kind);

export function HistoryLog() {
  const desk = useDesk();
  const send = useSend();
  const [page, setPage] = useState('');
  const [kind, setKind] = useState('');
  const [rows, setRows] = useState<HistoryRow[] | null>(null);
  const [next, setNext] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [back, setBack] = useState<{ rev: number; count: number } | null>(null);
  const load = useCallback(
    async (before = '') => {
      setBusy(true);
      try {
        const v = await send<{ rows: HistoryRow[]; next: string }>(
          '/api/cms?' + new URLSearchParams({ view: 'history', before, page, kind }),
        );
        setRows((r) => (before ? [...(r || []), ...v.rows] : v.rows));
        setNext(v.next);
        setError('');
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [send, page, kind],
  );
  useEffect(() => {
    setRows(null);
    void load();
  }, [load]);
  const revs = new Map<number, number>();
  for (const x of rows || [])
    if (isItem(x) && x.action === 'publish') revs.set(x.rev, (revs.get(x.rev) || 0) + 1);
  let last = 0;
  return (
    <>
      <div className="bo-card st-filters">
        <label className="ad-field">
          Nima
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="">Hammasi</option>
            {Object.entries(KIND).map(([k, name]) => (
              <option key={k} value={k}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="ad-field">
          Sahifa
          <select value={page} onChange={(e) => setPage(e.target.value)}>
            <option value="">Hamma sahifalar</option>
            {Object.entries(PAGES).map(([id, [name]]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && <LoadFail detail={error} retry={() => void load()} busy={busy} />}
      {!rows && !error && <div className="skeleton h-64" />}
      {rows?.length === 0 && <p className="empty-state">Bu tanlov bo‘yicha o‘zgarish yo‘q.</p>}
      <ol className="st-history">
        {rows?.map((x) => {
          const item = isItem(x);
          const r = {
            kind: x.kind,
            key: x.key,
            lang: x.lang || '*',
            design: x.design || ANY,
          } as ItemRef;
          const t = item ? refTitle(r) : null;
          const def = x.kind === 'text' ? textDef(x.key) : undefined;
          const base = def && x.lang !== '*' ? defaultText(def, x.lang as Lang) : undefined;
          const live = item ? desk.items.get(itemId(r)) : undefined;
          const now = item && live?.v === x.rev;
          const first = item && x.action === 'publish' && x.rev !== last;
          last = x.rev;
          return (
            <li key={x.id}>
              {first && (revs.get(x.rev) || 0) > 1 && (
                <p className="st-rev">
                  <b>{x.rev}-nashr</b>: {revs.get(x.rev)} ta o‘zgarish
                  {x.note && ` — ${x.note}`}
                  {desk.can('restore') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setBack({ rev: x.rev, count: revs.get(x.rev)! })}
                    >
                      <RotateCcw size={14} />
                      Butun nashrni ortga qaytarish
                    </Button>
                  )}
                </p>
              )}
              <div className="st-history-head">
                <b>{ACTION[x.action]}</b>
                <small>
                  {timeText(x.at)}, {x.n}
                </small>
              </div>
              <small>
                {t
                  ? `${t.page} → ${t.section} · ${t.name}`
                  : KIND[x.kind] + (x.kind === 'config' && x.note ? ` · ${x.note}` : '')}
                {item && x.lang && x.lang !== '*' && ` · ${LANG_TITLE[x.lang as Lang]}`}
                {item && x.design && x.design !== ANY && ` · «${desk.designName(x.design)}»`}
                {now && ' · hozir saytda'}
              </small>
              <div className="st-diff">
                <span>
                  <small>Oldin</small>
                  {item ? (
                    <ValueView kind={x.kind} value={x.old as ItemValue} base={base} />
                  ) : (
                    plainValue(x.kind, x.old)
                  )}
                </span>
                <span>
                  <small>Keyin</small>
                  {item ? (
                    <ValueView kind={x.kind} value={x.new as ItemValue} base={base} />
                  ) : (
                    plainValue(x.kind, x.new)
                  )}
                </span>
              </div>
              {item && desk.can('restore') && (
                <span className="ad-actions">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!desk.busy}
                    onClick={() =>
                      void desk
                        .act(
                          'restore',
                          {
                            op: 'restore',
                            h: x.id,
                            side: now ? 'old' : 'new',
                            base:
                              x.kind === 'layout' && r.design.startsWith('d-')
                                ? desk.themes?.themes.find((d) => d.id === r.design)?.v || 0
                                : live?.v || 0,
                          },
                          'Tiklandi va nashr qilindi',
                        )
                        .then((ok) => ok && load())
                    }
                  >
                    <RotateCcw size={14} />
                    {now ? 'Oldingi versiyani tiklash' : 'Shu holatni tiklash'}
                  </Button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {next && (
        <Button variant="outline" disabled={busy} onClick={() => void load(next)}>
          Yana ko‘rsatish
        </Button>
      )}
      {back && (
        <Confirm
          title="Nashrni ortga qaytarish"
          text="Shu nashrdagi o‘zgarishlar oldingi holatiga qaytadi va yangi nashr bo‘lib yoziladi. Undan keyin yana o‘zgartirilgan elementlarga tegilmaydi."
          count={back.count}
          yes="Ortga qaytarish"
          busy={!!desk.busy}
          onClose={() => setBack(null)}
          onYes={() =>
            void desk
              .act<{ back: number; skipped: number }>(
                'rollback',
                { op: 'rollback', rev: back.rev },
                'Nashr ortga qaytarildi',
              )
              .then((ok) => {
                setBack(null);
                if (ok) void load();
              })
          }
        />
      )}
    </>
  );
}
