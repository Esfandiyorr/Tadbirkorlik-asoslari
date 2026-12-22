'use client';
import { useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Copy,
  Download,
  Eye,
  FileUp,
  Pause,
  Pencil,
  Play,
  Plus,
} from 'lucide-react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { Confirm, Sheet, timeText, useSend } from '../../admin/kit';
import { SkinAdmin } from '../../backoffice/skin-admin';
import { DesignSwatch } from '../swatch';
import { LAYOUT_KEY, itemId, liveImage, type LayoutValue } from '@/lib/cms/types';
import type { ThemeView } from '@/lib/server/cms/themes';
import { useDesk } from '../desk';
import { Badge, NoPublish } from './bits';
import { ACCESS_TITLE, StatusBadge, ThemeEditor } from './theme-editor';
import { LayoutEditor } from './layout-editor';
import { PreviewPanel } from './preview';

/* 🖼 «Dizaynlar kutubxonasi»: tayyor dizaynlar (Standart, Daftar) va yaratilganlari bitta ro'yxatda. */
export function Themes({
  open,
  onOpen,
  onNew,
}: {
  open: string;
  onOpen: (id: string) => void;
  onNew: (from?: string) => void;
}) {
  const desk = useDesk();
  const send = useSend();
  const { toast } = useApp();
  const [look, setLook] = useState('');
  const [order, setOrder] = useState('');
  const [ask, setAsk] = useState<{ t: ThemeView; status: 'off' | 'published' | 'archived' } | null>(
    null,
  );
  const [archived, setArchived] = useState(false);
  if (!desk.themes) return <div className="skeleton h-64" />;
  if (open) return <ThemeEditor id={open} onClose={() => onOpen('')} />;
  const save = async (id: string, name: string) => {
    try {
      const pack = await send<object>('/api/cms?' + new URLSearchParams({ view: 'export', id }));
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(pack)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `unistay-dizayn-${
        name
          .toLowerCase()
          .replace(/[^a-z0-9а-яё]+/gi, '-')
          .slice(0, 40) || id
      }.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      if ('skipped' in pack) toast('Paket hajmi cheklangani uchun ba’zi rasmlar kirmadi');
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const list = desk.themes.themes.filter((t) => archived === (t.status === 'archived'));
  const nArchived = desk.themes.themes.filter((t) => t.status === 'archived').length;
  return (
    <>
      <div className="ad-actions">
        <Button disabled={!desk.can('design')} onClick={() => onNew()}>
          <Plus size={16} />
          Yangi dizayn yaratish
        </Button>
        {(nArchived > 0 || archived) && (
          <Button variant="outline" onClick={() => setArchived(!archived)}>
            <Archive size={16} />
            {archived ? 'Faol dizaynlar' : `Arxiv (${nArchived})`}
          </Button>
        )}
      </div>
      <ul className="st-designs">
        {!archived &&
          desk.themes.builtins.map((b) => (
            <li key={b.id}>
              <DesignSwatch
                design={{ cover: b.cover ? { src: b.cover } : null, colors: b.spec.colors }}
              />
              <div>
                <h3>{b.name}</h3>
                <p className="st-tags">
                  <Badge tone="live">Tayyor dizayn</Badge>
                  <span>{ACCESS_TITLE[b.access]}</span>
                </p>
                <p className="ad-text">{b.desc}</p>
                <small className="bo-hint">
                  UniStay ·{' '}
                  {b.id === 'asl' ? 'standart, har doim ochiq' : `${b.users} kishi tanlagan`}
                </small>
                <span className="ad-actions">
                  <Button size="sm" variant="secondary" onClick={() => setLook(b.id)}>
                    <Eye size={15} />
                    Ko‘rish
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!desk.can('edit')}
                    onClick={() => setOrder(b.id)}
                  >
                    <Pencil size={15} />
                    Bo‘limlar tartibi
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!desk.can('design')}
                    onClick={() => onNew(b.id)}
                  >
                    <Copy size={15} />
                    Nusxa olish
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => void save(b.id, b.name)}>
                    <Download size={15} />
                    Eksport
                  </Button>
                </span>
              </div>
            </li>
          ))}
        {list.map((t) => (
          <li key={t.id}>
            <DesignSwatch design={{ cover: liveImage(t.cover), colors: t.spec.colors }} />
            <div>
              <h3>{t.name}</h3>
              <p className="st-tags">
                <StatusBadge t={t} />
                <span>{ACCESS_TITLE[t.access.mode]}</span>
              </p>
              {t.desc && <p className="ad-text">{t.desc}</p>}
              <small className="bo-hint">
                {t.n} · yaratilgan {timeText(t.createdAt)} · o‘zgargan {timeText(t.at)} ·{' '}
                {t.versions[0] ? `${t.versions[0].n}-versiya` : 'nashr qilinmagan'} · {t.users}{' '}
                kishi tanlagan
              </small>
              <span className="ad-actions">
                {t.status !== 'archived' && (
                  <Button size="sm" disabled={!desk.can('edit')} onClick={() => onOpen(t.id)}>
                    <Pencil size={15} />
                    Tahrirlash
                  </Button>
                )}
                <Button size="sm" variant="secondary" onClick={() => setLook(t.id)}>
                  <Eye size={15} />
                  Ko‘rish
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!desk.can('design')}
                  onClick={() => onNew(t.id)}
                >
                  <Copy size={15} />
                  Nusxa olish
                </Button>
                {t.status === 'published' && desk.can('publish') && (
                  <Button size="sm" variant="outline" onClick={() => setAsk({ t, status: 'off' })}>
                    <Pause size={15} />
                    Vaqtincha o‘chirish
                  </Button>
                )}
                {t.status === 'off' && desk.can('publish') && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAsk({ t, status: 'published' })}
                  >
                    <Play size={15} />
                    Yoqish
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => void save(t.id, t.name)}>
                  <Download size={15} />
                  Eksport
                </Button>
                {desk.can('archive') && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      setAsk({ t, status: t.status === 'archived' ? 'published' : 'archived' })
                    }
                  >
                    {t.status === 'archived' ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                    {t.status === 'archived' ? 'Arxivdan chiqarish' : 'Arxivlash'}
                  </Button>
                )}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {!archived && (
        <div className="bo-section">
          <SkinAdmin />
        </div>
      )}
      {look && (
        <Sheet title={'Ko‘rish: ' + desk.designName(look)} wide onClose={() => setLook('')}>
          <PreviewPanel design={look} fixedDesign />
        </Sheet>
      )}
      {order && <BuiltinOrder design={order} onClose={() => setOrder('')} />}
      {ask && (
        <Confirm
          title={
            ask.status === 'archived'
              ? 'Dizaynni arxivlash'
              : ask.status === 'off'
                ? 'Dizaynni vaqtincha o‘chirish'
                : ask.t.status === 'archived'
                  ? 'Arxivdan chiqarish'
                  : 'Dizaynni yoqish'
          }
          text={
            ask.status === 'published'
              ? 'Dizayn yana ruxsati bor foydalanuvchilarga ochiladi. Avval tanlaganlar uni o‘zi qayta yoqadi.'
              : 'Dizayn saytdan olinadi, uni tanlaganlar standart dizaynga o‘tadi. Tanlovi saqlanib qoladi, sozlamalari o‘chmaydi.'
          }
          yes="Tasdiqlash"
          danger={ask.status !== 'published'}
          count={ask.status === 'published' ? undefined : ask.t.users}
          busy={!!desk.busy}
          onClose={() => setAsk(null)}
          onYes={() =>
            void desk
              .act(
                'status',
                { op: 'theme.status', id: ask.t.id, v: ask.t.v, status: ask.status },
                'Dizayn holati o‘zgardi',
              )
              .then(() => setAsk(null))
          }
        />
      )}
    </>
  );
}
/** Tayyor dizaynda faqat bosh sahifa bo'limlari tartibi o'zgaradi (qoralama → nashr). */
function BuiltinOrder({ design, onClose }: { design: string; onClose: () => void }) {
  const desk = useDesk();
  const ref = { kind: 'layout' as const, key: LAYOUT_KEY, lang: '*' as const, design };
  const draft = desk.drafts.get(itemId(ref)),
    live = desk.items.get(itemId(ref));
  const [value, setValue] = useState(
    ((draft ? draft.value : live?.value) as LayoutValue | null | undefined) || null,
  );
  const changed =
    JSON.stringify(value) !== JSON.stringify((draft ? draft.value : live?.value) ?? null);
  const save = () =>
    desk.saveDrafts('order', [{ ...ref, value, expect: draft?.v || 0 }], 'Qoralama saqlandi');
  return (
    <Sheet title={'Bosh sahifa bo‘limlari: ' + desk.designName(design)} onClose={onClose}>
      <LayoutEditor value={value} onChange={setValue} />
      <div className="ad-actions">
        <Button
          variant="outline"
          disabled={!changed || !!desk.busy}
          onClick={() => void save().then((r) => r && !r.conflicts.length && onClose())}
        >
          Qoralamani saqlash
        </Button>
        <Button
          disabled={(!changed && !draft) || !!desk.busy || !desk.can('publish')}
          onClick={() =>
            void (async () => {
              if (changed) {
                const r = await save();
                if (!r || r.conflicts.length) return;
              }
              if (await desk.publish('publish', [itemId(ref)])) onClose();
            })()
          }
        >
          Nashr qilish
        </Button>
      </div>
      <NoPublish />
    </Sheet>
  );
}

/* ---------- ➕ yangi dizayn ---------- */
export function NewTheme({
  from: from0 = 'asl',
  onDone,
}: {
  from?: string;
  onDone: (id: string) => void;
}) {
  const desk = useDesk();
  const { toast } = useApp();
  const file = useRef<HTMLInputElement>(null);
  const [from, setFrom] = useState(from0);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  if (!desk.themes) return <div className="skeleton h-64" />;
  const all = [
    ...desk.themes.builtins.map((b) => ({
      id: b.id,
      name: b.name,
      card: { cover: b.cover ? { src: b.cover } : null, colors: b.spec.colors },
    })),
    ...desk.themes.themes
      .filter((t) => t.status !== 'archived')
      .map((t) => ({
        id: t.id,
        name: t.name,
        card: { cover: liveImage(t.cover), colors: t.spec.colors },
      })),
  ];
  const read = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 4_000_000) return toast('Fayl juda katta (4 MB gacha).');
    let pack: unknown;
    try {
      pack = JSON.parse(await f.text());
    } catch {
      return toast('Fayl o‘qilmadi — UniStay dizayn paketini (.json) tanlang.');
    }
    const r = await desk.act<{ theme: ThemeView }>(
      'import',
      { op: 'theme.import', pack },
      'Dizayn qoralama bo‘lib qo‘shildi',
    );
    if (r) onDone(r.theme.id);
  };
  return (
    <>
      <form
        className="bo-card"
        onSubmit={(e) => {
          e.preventDefault();
          void desk
            .act<{ theme: ThemeView }>(
              'create',
              { op: 'theme.create', from, name, desc },
              'Dizayn yaratildi',
            )
            .then((r) => r && onDone(r.theme.id));
        }}
      >
        <h3>Qaysi dizayndan boshlaymiz?</h3>
        <p className="bo-hint">
          Tanlangan dizaynning nusxasi yaratiladi. Asl dizayn o‘zgarmaydi. Yangi dizayn qoralama
          bo‘lib turadi — uni avval faqat administrator ko‘radi.
        </p>
        <ul className="st-from" role="radiogroup" aria-label="Asos dizayn">
          {all.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                role="radio"
                aria-checked={from === x.id}
                onClick={() => setFrom(x.id)}
              >
                <DesignSwatch design={x.card} />
                <b>{x.name}</b>
              </button>
            </li>
          ))}
        </ul>
        <label className="ad-field">
          Yangi dizayn nomi
          <input
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Masalan: Bahor"
          />
        </label>
        <label className="ad-field">
          Qisqa tavsif (ixtiyoriy)
          <input maxLength={240} value={desc} onChange={(e) => setDesc(e.target.value)} />
        </label>
        <div className="ad-actions">
          <Button
            type="submit"
            disabled={name.trim().length < 2 || !!desk.busy || !desk.can('design')}
          >
            <Plus size={16} />
            Yaratish va tahrirlash
          </Button>
        </div>
      </form>
      <section className="bo-card">
        <h3>Fayldan import qilish</h3>
        <p className="bo-hint">
          Avval eksport qilingan UniStay dizayn paketi (.json). Import qilingan dizayn o‘zi
          yoqilmaydi — qoralama bo‘lib ochiladi.
        </p>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            void read(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <Button
          variant="outline"
          disabled={!!desk.busy || !desk.can('design')}
          onClick={() => file.current?.click()}
        >
          <FileUp size={16} />
          Faylni tanlash
        </Button>
      </section>
    </>
  );
}
