'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Archive,
  Crop as CropIcon,
  Images,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { Confirm, LoadFail, Pager, Sheet, timeText, useSend } from '../../admin/kit';
import {
  MEDIA_CATS,
  MEDIA_CAT_INFO,
  type ImageValue,
  type ItemRef,
  type MediaCat,
} from '@/lib/cms/types';
import { BRAND_SLOTS } from '@/lib/cms/slots';
import { allBuiltins } from '@/lib/illustrations';
import type { MediaPage, MediaView } from '@/lib/server/cms/media';
import { useDesk } from '../desk';
import { Badge, LANG_TITLE, LANGS, Seg, refTitle } from './bits';
import { Cropper, WHOLE, renderFit, type Fit } from './crop';

/* 🖼 «Rasmlar kutubxonasi»: yuklash (bir nechta ham), qidirish, saralash, toifalar, tavsif, versiyalar, qayerda
   ishlatilgani. Rasm tanlash oynasi (MediaPicker) ham shu ro'yxat. */
const kb = (n: number) =>
  n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1000)) + ' KB';
type Sort = 'new' | 'old' | 'name' | 'size' | 'used';
export type Picked = Pick<MediaView, 'id' | 'name' | 'src' | 'small' | 'w' | 'h' | 'alt'> & {
  builtin?: boolean;
};

export function CatInfo({ cat }: { cat: MediaCat }) {
  const c = MEDIA_CAT_INFO[cat];
  return (
    <p className="bo-hint st-cat-info">
      Tavsiya: <b>{c.size}</b>, nisbati <b>{c.ratio}</b>, format <b>{c.format}</b>. Fayl 4 MB gacha;
      kattasi avtomatik kichraytiriladi, WebP’ga o‘tkaziladi va shaffof foni saqlanadi.
    </p>
  );
}

type Job = {
  name: string;
  state: 'busy' | 'ok' | 'twin' | 'bad';
  text?: string;
  item?: MediaView;
  file?: File;
};
/** Bir nechta rasmni birga yuklash: har biri alohida, bittasi xato bo'lsa qolganlari davom etadi. */
export function Uploader({ cat, onDone }: { cat: MediaCat; onDone: (last?: MediaView) => void }) {
  const desk = useDesk();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const one = async (file: File, i: number, again = false) => {
    const put = (p: Partial<Job>) =>
      setJobs((l) => l.map((x, n) => (n === i ? { ...x, ...p } : x)));
    put({ state: 'busy', text: '' });
    try {
      const r = await desk.upload(file, { cat, again });
      put(
        r.duplicate
          ? { state: 'twin', text: `Bu rasm kutubxonada bor: «${r.item.name}»`, item: r.item, file }
          : { state: 'ok', text: `${r.item.w} × ${r.item.h} px, ${kb(r.item.size)}`, item: r.item },
      );
      return r.item;
    } catch (e) {
      put({ state: 'bad', text: (e as Error).message, file });
    }
  };
  const start = async (files: File[]) => {
    if (!files.length) return;
    const list = files.slice(0, 20);
    setJobs(list.map((f) => ({ name: f.name || 'Rasm', state: 'busy' })));
    let last: MediaView | undefined;
    for (let i = 0; i < list.length; i++) last = (await one(list[i], i)) || last;
    onDone(last);
  };
  return (
    <div
      className={'st-drop' + (over ? ' is-over' : '')}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        void start([...e.dataTransfer.files]);
      }}
    >
      <Button
        onClick={() => input.current?.click()}
        disabled={jobs.some((j) => j.state === 'busy')}
      >
        <Upload size={16} />
        Rasm yuklash
      </Button>
      <span className="bo-hint">
        Bir nechta rasmni birga tanlash yoki shu yerga tashlash mumkin.
      </span>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp,image/avif"
        hidden
        aria-label="Rasm fayllari"
        onChange={(e) => {
          const files = [...(e.target.files || [])];
          e.target.value = '';
          void start(files);
        }}
      />
      {jobs.length > 0 && (
        <ul className="st-jobs" role="status">
          {jobs.map((j, i) => (
            <li key={i} className={'is-' + j.state}>
              <b>{j.name}</b>
              <span>{j.state === 'busy' ? 'Yuklanmoqda…' : j.text || 'Yuklandi'}</span>
              {j.state === 'twin' && j.file && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void one(j.file!, i, true).then((x) => onDone(x))}
                >
                  Baribir qo‘shish
                </Button>
              )}
              {j.state === 'bad' && j.file && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void one(j.file!, i).then((x) => onDone(x))}
                >
                  Qayta urinish
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function useMediaList(cat: MediaCat | '', status: 'active' | 'archived') {
  const send = useSend();
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('new');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MediaPage | null>(null);
  const [error, setError] = useState('');
  const turn = useRef(0);
  const load = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const v = await send<MediaPage>(
        '/api/cms?' +
          new URLSearchParams({ view: 'media', q, cat, sort, status, page: String(page - 1) }),
      );
      if (mine !== turn.current) return;
      setData(v);
      setError('');
    } catch (e) {
      if (mine === turn.current) setError((e as Error).message);
    }
  }, [send, q, cat, sort, status, page]);
  useEffect(() => {
    // qidiruv: yozib bo'lgach bitta so'rov
    const t = setTimeout(() => void load(), q ? 300 : 0);
    return () => {
      clearTimeout(t);
      turn.current++;
    };
  }, [load, q]);
  useEffect(() => setPage(1), [q, cat, sort, status]);
  return { q, setQ, sort, setSort, page, setPage, data, error, load };
}

function Grid({
  list,
  onPick,
  picked,
}: {
  list: ReturnType<typeof useMediaList>;
  onPick: (m: MediaView) => void;
  picked?: string;
}) {
  if (list.error && !list.data)
    return <LoadFail detail={list.error} retry={() => void list.load()} />;
  if (!list.data) return <div className="skeleton h-64" />;
  if (!list.data.items.length)
    return (
      <p className="empty-state">
        Bu yerda hali rasm yo‘q. Yuqoridagi «Rasm yuklash» tugmasini bosing.
      </p>
    );
  return (
    <>
      <ul className="st-grid">
        {list.data.items.map((m) => (
          <li key={m.id}>
            <button type="button" aria-pressed={picked === m.id} onClick={() => onPick(m)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.small} alt={m.alt.uz || ''} loading="lazy" decoding="async" />
              <b>{m.name}</b>
              <small>
                {m.w} × {m.h} · {m.uses.length ? `${m.uses.length} joyda` : 'ishlatilmagan'}
              </small>
            </button>
          </li>
        ))}
      </ul>
      <Pager
        page={list.page}
        pages={list.data.pages}
        total={list.data.total}
        onPage={list.setPage}
      />
    </>
  );
}
function Finder({ list }: { list: ReturnType<typeof useMediaList> }) {
  return (
    <div className="st-filters">
      <label className="ad-search st-search">
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          value={list.q}
          onChange={(e) => list.setQ(e.target.value)}
          placeholder="Rasm nomi"
          aria-label="Rasm qidirish"
        />
      </label>
      <label className="ad-field">
        Saralash
        <select value={list.sort} onChange={(e) => list.setSort(e.target.value as Sort)}>
          <option value="new">Yangilari oldin</option>
          <option value="old">Eskilari oldin</option>
          <option value="name">Nomi bo‘yicha</option>
          <option value="size">Hajmi katta oldin</option>
          <option value="used">Ko‘p ishlatilgani oldin</option>
        </select>
      </label>
    </div>
  );
}
function CatSelect({
  value,
  onChange,
  counts,
}: {
  value: MediaCat | '';
  onChange: (c: MediaCat | '') => void;
  counts?: Record<string, number>;
}) {
  return (
    <label className="ad-field">
      Toifa
      <select value={value} onChange={(e) => onChange(e.target.value as MediaCat | '')}>
        <option value="">Hamma toifalar</option>
        {MEDIA_CATS.map((c) => (
          <option key={c} value={c}>
            {MEDIA_CAT_INFO[c].title}
            {counts?.[c] ? ` (${counts[c]})` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MediaLibrary() {
  const desk = useDesk();
  const [cat, setCat] = useState<MediaCat | ''>('');
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const [open, setOpen] = useState<MediaView | null>(null);
  const list = useMediaList(cat, status);
  return (
    <>
      <div className="bo-card">
        <Seg
          label="Holati"
          value={status}
          options={[
            { id: 'active', name: 'Kutubxona' },
            { id: 'archived', name: 'Arxiv' },
          ]}
          onChange={setStatus}
        />
        <div className="st-filters">
          <CatSelect value={cat} onChange={setCat} counts={list.data?.counts} />
        </div>
        {status === 'active' &&
          (desk.can('image') ? (
            <>
              <Uploader cat={cat || 'home'} onDone={() => void list.load()} />
              {cat ? (
                <CatInfo cat={cat} />
              ) : (
                <p className="bo-hint">
                  Toifani tanlab yuklang: tavsiya etilgan o‘lcham ham ko‘rinadi.
                </p>
              )}
            </>
          ) : (
            <p className="bo-hint">Rasm yuklash uchun «Rasm yuklash» vakolati kerak.</p>
          ))}
        <Finder list={list} />
      </div>
      <Grid list={list} onPick={setOpen} />
      {open && (
        <MediaSheet
          item={open}
          onClose={() => setOpen(null)}
          onChange={(m) => {
            setOpen(m);
            void list.load();
          }}
        />
      )}
    </>
  );
}

/** Bitta rasm: nomi, toifasi, tavsifi, versiyalari, qayerda turgani, almashtirish va tahrirlash. */
function MediaSheet({
  item: m,
  onClose,
  onChange,
}: {
  item: MediaView;
  onClose: () => void;
  onChange: (m: MediaView | null) => void;
}) {
  const desk = useDesk();
  const { toast } = useApp();
  const [form, setForm] = useState({ name: m.name, cat: m.cat, alt: { ...m.alt } });
  const [crop, setCrop] = useState(false);
  const [ask, setAsk] = useState<'archive' | 'delete' | ''>('');
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const image = desk.can('image');
  const run = async (body: Record<string, unknown>, done: string) => {
    const r = await desk.act<{ item: MediaView | null }>(
      'media',
      { id: m.id, v: m.v, ...body },
      done,
    );
    if (r) onChange(r.item);
    return r;
  };
  const replace = async (f: File, done: string) => {
    setBusy(true);
    try {
      const r = await desk.upload(f, { id: m.id });
      onChange(r.item);
      toast(done);
      return true;
    } catch (e) {
      // yangi rasm yuklanmasa — eskisi joyida qoladi
      toast((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  // shu rasm qo'yilgan, lekin eski versiyada turgan joylar
  const old = [...desk.items.values()].filter((x) => {
    const v = x.value as ImageValue | null;
    return x.kind === 'image' && v?.media === m.id && !v.crop && !v.turn && v.src !== m.src;
  });
  return (
    <Sheet title={m.name} onClose={onClose} wide>
      <div className="st-media">
        <div className="st-media-view">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.src} alt="" />
          <small>
            {m.w} × {m.h} px · {kb(m.size)} · WebP · {m.cur}-versiya, {timeText(m.at)}, {m.n}
          </small>
        </div>
        <div className="st-media-form">
          <label className="ad-field">
            Nomi
            <input
              value={form.name}
              maxLength={80}
              disabled={!image}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </label>
          <label className="ad-field">
            Toifa
            <select
              value={form.cat}
              disabled={!image}
              onChange={(e) => setForm({ ...form, cat: e.target.value as MediaCat })}
            >
              {MEDIA_CATS.map((c) => (
                <option key={c} value={c}>
                  {MEDIA_CAT_INFO[c].title}
                </option>
              ))}
            </select>
          </label>
          {LANGS.map((l) => (
            <label className="ad-field" key={l}>
              Muqobil matn ({LANG_TITLE[l].toLowerCase()})
              <input
                value={form.alt[l] || ''}
                maxLength={200}
                disabled={!image}
                placeholder="Rasmda nima borligi — ko‘zi ojizlar uchun"
                onChange={(e) => setForm({ ...form, alt: { ...form.alt, [l]: e.target.value } })}
              />
            </label>
          ))}
        </div>
      </div>
      {image && m.status === 'active' && (
        <div className="ad-actions">
          <Button
            disabled={!form.name.trim() || !!desk.busy}
            onClick={() => void run({ op: 'media.edit', ...form }, 'Saqlandi')}
          >
            <Save size={16} />
            Saqlash
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => setCrop(true)}>
            <CropIcon size={16} />
            Kesish, burish, o‘lcham
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => file.current?.click()}>
            <RefreshCw size={16} />
            Yangi fayl bilan almashtirish
          </Button>
          <input
            ref={file}
            type="file"
            hidden
            accept="image/png,image/jpeg,image/webp,image/avif"
            aria-label="Yangi versiya fayli"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void replace(f, 'Yangi versiya qo‘shildi');
            }}
          />
        </div>
      )}
      <section>
        <h4>Qayerda ishlatilmoqda</h4>
        {m.uses.length ? (
          <ul className="st-uses">
            {m.uses.map((u, i) => (
              <li key={i}>
                {u.where} {u.state === 'draft' && <Badge tone="draft">Qoralama</Badge>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="bo-hint">Hozircha hech qayerda.</p>
        )}
        {old.length > 0 && image && (
          <div className="st-note">
            <p>
              {old.length} ta joyda oldingi versiya turibdi. Kutubxonadagi o‘zgarish joylarga o‘zi
              o‘tmaydi — har joy mustaqil.
            </p>
            <Button
              size="sm"
              disabled={!!desk.busy}
              onClick={() =>
                void desk.saveDrafts(
                  'media',
                  old.map((x) => {
                    const v = x.value as ImageValue;
                    return {
                      ...(x as ItemRef),
                      value: {
                        media: m.id,
                        ...(v.focus ? { focus: v.focus } : {}),
                        ...(v.alt ? { alt: v.alt } : {}),
                      },
                    };
                  }),
                  'Qoralama saqlandi: joylarda yangi versiya',
                )
              }
            >
              Shu joylarga ham yangisini qo‘yish
            </Button>
            <p className="bo-hint">{old.map((x) => refTitle(x).name).join(', ')}</p>
          </div>
        )}
      </section>
      <section>
        <h4>Versiyalar</h4>
        <ul className="st-versions">
          {m.versions.map((v) => (
            <li key={v.n}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumb} alt="" loading="lazy" />
              <span>
                <b>{v.n}-versiya</b>
                <small>
                  {v.w} × {v.h} · {timeText(v.at)}, {v.by}
                </small>
              </span>
              {v.n === m.cur ? (
                <Badge tone="live">Hozirgi</Badge>
              ) : (
                image && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!!desk.busy}
                    onClick={() =>
                      void run({ op: 'media.version', n: v.n }, 'Oldingi versiya qaytarildi')
                    }
                  >
                    <RotateCcw size={14} />
                    Shu versiyaga qaytish
                  </Button>
                )
              )}
            </li>
          ))}
        </ul>
      </section>
      {desk.can('archive') && (
        <div className="ad-actions st-more">
          {m.status === 'active' ? (
            <Button size="sm" variant="outline" onClick={() => setAsk('archive')}>
              <Archive size={15} />
              Arxivlash
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void run({ op: 'media.archive', on: false }, 'Arxivdan chiqarildi')}
              >
                <RotateCcw size={15} />
                Arxivdan chiqarish
              </Button>
              <Button size="sm" variant="danger" onClick={() => setAsk('delete')}>
                <Trash2 size={15} />
                Butunlay o‘chirish
              </Button>
            </>
          )}
        </div>
      )}
      {crop && (
        <CropSheet
          item={m}
          onClose={() => setCrop(false)}
          onSave={async (f) => {
            if (await replace(f, 'Yangi versiya qo‘shildi, asl rasm versiyalarda saqlandi'))
              setCrop(false);
          }}
          busy={busy}
        />
      )}
      {ask === 'archive' && (
        <Confirm
          title="Rasmni arxivlash"
          text={
            m.uses.length
              ? 'Bu rasm saytda ishlatilmoqda. Avval o‘sha joylarga boshqa rasm qo‘ying — shundan keyin arxivlash mumkin.'
              : 'Rasm kutubxona ro‘yxatidan olinadi. Arxivdan istalgan vaqtda qaytarish mumkin.'
          }
          yes="Arxivlash"
          busy={!!desk.busy || !!m.uses.length}
          onClose={() => setAsk('')}
          onYes={() =>
            void run({ op: 'media.archive', on: true }, 'Arxivlandi').then((r) => r && onClose())
          }
        />
      )}
      {ask === 'delete' && (
        <Confirm
          title="Butunlay o‘chirish"
          text="Rasm va uning hamma versiyalari o‘chadi, qaytarib bo‘lmaydi. Saytda yoki tarixda ishlatilgan rasmni server o‘chirtirmaydi."
          yes="O‘chirish"
          danger
          busy={!!desk.busy}
          onClose={() => setAsk('')}
          onYes={() => void run({ op: 'media.delete' }, 'O‘chirildi').then((r) => r && onClose())}
        />
      )}
    </Sheet>
  );
}

const WIDTHS = [2000, 1400, 1000, 600, 300];
function CropSheet({
  item: m,
  onClose,
  onSave,
  busy,
}: {
  item: MediaView;
  onClose: () => void;
  onSave: (f: File) => Promise<void>;
  busy: boolean;
}) {
  const { toast } = useApp();
  const [fit, setFit] = useState<Fit>(WHOLE);
  const [width, setWidth] = useState(2000);
  return (
    <Sheet title="Kesish, burish, o‘lcham" onClose={onClose} wide>
      <Cropper src={m.src} w={m.w} h={m.h} fit={fit} onFit={setFit} />
      <label className="ad-field">
        Eni (rasm kattalashtirilmaydi)
        <select value={width} onChange={(e) => setWidth(+e.target.value)}>
          {WIDTHS.map((x) => (
            <option key={x} value={x}>
              {x} px gacha
            </option>
          ))}
        </select>
      </label>
      <p className="bo-hint">
        Natija shu rasmning yangi versiyasi bo‘ladi, hozirgisi versiyalar ro‘yxatida qoladi.
      </p>
      <div className="ad-actions">
        <Button
          disabled={busy}
          onClick={() =>
            void renderFit(m.src, m.w, m.h, fit, width)
              .then(onSave)
              .catch((e: Error) => toast(e.message))
          }
        >
          <Save size={16} />
          Yangi versiya qilib saqlash
        </Button>
      </div>
    </Sheet>
  );
}

/** Saytning o'z tayyor rasmlari — kutubxonaga yuklamasdan ham tanlash mumkin. */
const BUILTIN: { src: string; name: string }[] = [
  ...BRAND_SLOTS.filter((s) => s.src).map((s) => ({ src: s.src!, name: s.name })),
  ...allBuiltins().map((x) => ({ src: x.src, name: x.name })),
].filter((x, i, a) => a.findIndex((y) => y.src === x.src) === i);

/** Kutubxonadan tanlash oynasi. */
export function MediaPicker({
  cat: cat0,
  onPick,
  onClose,
}: {
  cat: MediaCat;
  onPick: (m: Picked) => void;
  onClose: () => void;
}) {
  const desk = useDesk();
  const [cat, setCat] = useState<MediaCat | ''>(cat0);
  const [tab, setTab] = useState<'lib' | 'site'>('lib');
  const list = useMediaList(cat, 'active');
  return (
    <Sheet title="Kutubxonadan tanlash" onClose={onClose} wide>
      <Seg
        label="Manba"
        value={tab}
        options={[
          { id: 'lib', name: 'Yuklangan rasmlar' },
          { id: 'site', name: 'Saytning tayyor rasmlari' },
        ]}
        onChange={setTab}
      />
      {tab === 'lib' ? (
        <>
          <div className="st-filters">
            <CatSelect value={cat} onChange={setCat} counts={list.data?.counts} />
          </div>
          <Finder list={list} />
          {desk.can('image') && (
            <Uploader
              cat={cat || cat0}
              onDone={(m) => {
                void list.load();
                if (m) onPick(m);
              }}
            />
          )}
          <Grid list={list} onPick={onPick} />
        </>
      ) : (
        <ul className="st-grid">
          {BUILTIN.map((x) => (
            <li key={x.src}>
              <button
                type="button"
                onClick={() =>
                  onPick({
                    id: x.src,
                    name: x.name,
                    src: x.src,
                    small: x.src,
                    w: 0,
                    h: 0,
                    alt: {},
                    builtin: true,
                  })
                }
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.src} alt="" loading="lazy" decoding="async" />
                <b>{x.name}</b>
                <small>
                  <Images size={12} aria-hidden="true" /> sayt rasmi
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
