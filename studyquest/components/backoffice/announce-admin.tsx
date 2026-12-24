'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BellRing,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  TriangleAlert,
  Users,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { SitePicture } from '../site-content';
import { markLocalSeen, refreshNews } from '../announcements';
import { NewsAdmin } from './news-admin';
import { visualPath } from '@/lib/site-visuals';
import { Confirm, LoadFail, Pager, isStale, timeText, useAdminData } from '../admin/kit';
import { AnnounceForm, announceSend } from './announce-form';
import {
  ANNOUNCE_STATE,
  LEVEL_INFO,
  type AnnounceAdminView,
  type AnnounceItem,
  type AnnounceState,
} from '@/lib/announce';

/* 📢 10: Sayt boshqaruvi → E'lonlar. Ro'yxat holat bo'yicha (muddati tugagani o'zi arxivda), yangi e'lon oldin
   ko'rib chiqiladi — qanday ko'rinishi va kimlarga borishi, keyin nashr qilinadi. */
const PAGE = 20;
const plain = (s: string) => s.toLowerCase().replace(/[‘’ʻʼ'`]/g, '');
type Ask = { op: 'off' | 'remove'; item: AnnounceItem };

export function AnnounceAdmin({ openLive }: { openLive?: () => void }) {
  const { request, toast } = useApp();
  const {
    data,
    setData,
    error,
    busy: loading,
    load,
  } = useAdminData<AnnounceAdminView>('/api/announcements?view=admin');
  const [show, setShow] = useState<AnnounceState>('live');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<AnnounceItem | 'new' | null>(null);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [busy, setBusy] = useState(false);
  const items = useMemo(() => data?.items || [], [data]);
  const words = plain(q).split(/\s+/).filter(Boolean);
  const list = items.filter(
    (x) =>
      x.state === show && words.every((w) => plain([x.h, x.t, x.audName].join(' ')).includes(w)),
  );
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const at = Math.min(page, pages);
  const saved = useCallback(
    (v: AnnounceAdminView & { id?: string }) => {
      setData(v);
      // o'zi yozgan e'lon administratorning o'ziga katta oynada chiqmasin
      if (v.id) {
        markLocalSeen(v.id);
        const own = v.items.find((x) => x.id === v.id);
        if (own) setShow(own.state);
      }
      void refreshNews();
    },
    [setData],
  );
  // bildirishnoma natijasi (necha qurilmaga) javobdan keyin tayyor bo'ladi
  const waiting = items.some((x) => x.push && !x.pushed && x.state === 'live');
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => void load(), 4000);
    return () => clearTimeout(t);
  }, [waiting, load]);

  async function run(input: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      saved(await announceSend(request, input));
      setAsk(null);
      toast(done);
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) {
        setAsk(null);
        await load();
      }
    } finally {
      setBusy(false);
    }
  }
  // bo'lim o'chirilgan bo'lsa — avvalgi e'lonlar oynasi
  if (!data && (error as { code?: string } | null)?.code === 'MODULE_DISABLED')
    return <NewsAdmin openCourseControls={openLive} />;
  return (
    <section className="panel news-manage">
      <div className="an-head">
        <h2>E’lonlar</h2>
        <Button size="sm" disabled={!data} onClick={() => setEdit('new')}>
          <Plus size={15} aria-hidden="true" /> Yangi e’lon
        </Button>
      </div>
      {!data && error ? (
        <LoadFail detail={error.message} retry={() => void load()} busy={!!loading} />
      ) : !data ? (
        <div className="skeleton h-40" />
      ) : (
        <>
          <div className="an-find">
            <div className="sc-filters" role="group" aria-label="Holat">
              {(Object.keys(ANNOUNCE_STATE) as AnnounceState[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={show === s}
                  className={show === s ? 'is-on' : ''}
                  onClick={() => {
                    setShow(s);
                    setPage(1);
                  }}
                >
                  {ANNOUNCE_STATE[s]} <em>{items.filter((x) => x.state === s).length}</em>
                </button>
              ))}
            </div>
            {items.length > 5 && (
              <label className="ad-search">
                <Search size={16} aria-hidden="true" />
                <input
                  value={q}
                  aria-label="E’lon qidirish"
                  placeholder="Sarlavha, matn yoki guruh"
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
            )}
          </div>
          <ul className="lb-list news-admin-list">
            {list.slice((at - 1) * PAGE, at * PAGE).map((x) => (
              <li key={x.id} className={'is-' + x.state}>
                <SitePicture
                  className="lb-cover"
                  imageKey={visualPath('news', x.id)}
                  original={x.img}
                />
                <div className="lb-main">
                  <b>{x.h}</b>
                  <span className="an-text">{x.t}</span>
                  <span className="lb-tags">
                    {x.level !== 'info' && (
                      <span className={'news-level is-' + x.level}>{LEVEL_INFO[x.level].name}</span>
                    )}
                    <span className="lb-tag">
                      <Users size={13} aria-hidden="true" /> {x.audName}
                    </span>
                  </span>
                  <small>
                    {timeText(x.from)} dan
                    {x.until ? `, ${timeText(x.until)} gacha` : ', muddatsiz'}
                  </small>
                  <PushLine
                    item={x}
                    busy={busy}
                    retry={() =>
                      void run({ op: 'push', id: x.id, v: x.v }, 'Bildirishnoma yuborilmoqda.')
                    }
                  />
                </div>
                <div className="sc-acts">
                  {!x.old && (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={'Tahrirlash: ' + x.h}
                      onClick={() => setEdit(x)}
                    >
                      <Pencil size={14} aria-hidden="true" /> Tahrirlash
                    </Button>
                  )}
                  {!x.old && (x.state === 'live' || x.state === 'planned') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={'Arxivlash: ' + x.h}
                      onClick={() => setAsk({ op: 'off', item: x })}
                    >
                      <Archive size={14} aria-hidden="true" /> Arxivlash
                    </Button>
                  )}
                  {(x.old || x.state === 'draft' || x.state === 'archived') && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={'O‘chirish: ' + x.h}
                      onClick={() => setAsk({ op: 'remove', item: x })}
                    >
                      <Trash2 size={14} aria-hidden="true" /> O‘chirish
                    </Button>
                  )}
                </div>
              </li>
            ))}
            {!list.length && (
              <li className="is-empty muted">
                {q ? 'Bu so‘z bo‘yicha e’lon topilmadi.' : 'Bu yerda e’lon yo‘q.'}
              </li>
            )}
          </ul>
          <Pager page={at} pages={pages} total={list.length} onPage={setPage} />
        </>
      )}
      {edit && data && (
        <AnnounceForm
          item={edit === 'new' ? null : edit}
          view={data}
          onSaved={saved}
          onReload={load}
          onClose={() => setEdit(null)}
        />
      )}
      {ask && (
        <Confirm
          title={ask.op === 'off' ? 'E’lonni arxivlash' : 'E’lonni o‘chirish'}
          text={
            ask.op === 'off'
              ? `«${ask.item.h}» foydalanuvchilarga ko‘rinmay qoladi. Keyin qayta nashr qilish mumkin.`
              : `«${ask.item.h}» butunlay o‘chadi. Qaytarib bo‘lmaydi.`
          }
          count={1}
          yes={ask.op === 'off' ? 'Arxivlash' : 'O‘chirish'}
          danger={ask.op === 'remove'}
          busy={busy}
          onYes={() =>
            void run(
              ask.op === 'off'
                ? { op: 'state', id: ask.item.id, v: ask.item.v, to: 'off' }
                : { op: 'remove', id: ask.item.id, v: ask.item.v },
              ask.op === 'off' ? 'E’lon arxivlandi.' : 'E’lon o‘chirildi.',
            )
          }
          onClose={() => setAsk(null)}
        />
      )}
    </section>
  );
}

/** Bildirishnoma holati — haqiqiy natija: nechta qurilmaga ketgani yoki nega ketmagani. */
function PushLine({ item, busy, retry }: { item: AnnounceItem; busy: boolean; retry: () => void }) {
  const p = item.pushed;
  if (!item.push && !p) return null;
  if (p?.err)
    return (
      <small className="lb-warn an-push">
        <TriangleAlert size={13} aria-hidden="true" /> Bildirishnoma yuborilmadi.
        <button type="button" disabled={busy} onClick={retry}>
          <RotateCcw size={13} aria-hidden="true" /> Qayta yuborish
        </button>
      </small>
    );
  return (
    <small className="an-push">
      <BellRing size={13} aria-hidden="true" />{' '}
      {!p
        ? item.state === 'planned'
          ? 'Bildirishnoma boshlanish vaqtida yuboriladi.'
          : item.state === 'live'
            ? 'Bildirishnoma yuborilmoqda…'
            : 'Bildirishnoma yuborilmagan.'
        : p.same
          ? 'Xuddi shu e’lon yaqinda yuborilgan — bildirishnoma takrorlanmadi.'
          : p.sent === undefined
            ? 'Bildirishnoma yuborildi, natijasi olinmadi.'
            : p.sent
              ? `Bildirishnoma ${p.sent} ta qurilmaga yuborildi.`
              : 'Bildirishnoma yoqqan qurilma topilmadi.'}
    </small>
  );
}
