'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useApp } from '../provider';
import { isStale, useSend } from '../admin/kit';
import { responseError, type RequestError } from '@/lib/outcome';
import { defaultText, textDef } from '@/lib/cms/registry';
import { normCms } from '@/lib/cms/runtime';
import {
  ANY,
  itemId,
  type CmsDraft,
  type CmsItem,
  type CmsPerm,
  type ImageValue,
  type ItemRef,
  type ItemValue,
} from '@/lib/cms/types';
import type { CmsState } from '@/lib/server/cms/service';
import type { ThemesState } from '@/lib/server/cms/themes';
import type { MediaView } from '@/lib/server/cms/media';
import type { Lang } from '@/lib/types';

/* 🧰 10.1–10.3: «Dizayn va kontent» bo'limi va vizual muharrir uchun bitta manba: holat, vakolat, amallar.
   Ikkalasi ham shu API bilan ishlaydi (/api/cms) — alohida tizim yo'q. Vakolatni bu yerda tekshirish faqat
   ko'rinish uchun, har amalni server qayta tekshiradi. */
export type DraftRow = CmsDraft & { id: string };
export type Change = ItemRef & { value: ItemValue };
export type Conflict = { id: string; draft: CmsDraft | null };
export type Desk = {
  state: CmsState | null;
  themes: ThemesState | null;
  error: RequestError | null;
  busy: string;
  items: Map<string, CmsItem>;
  drafts: Map<string, DraftRow>;
  can: (p: CmsPerm) => boolean;
  reload: () => Promise<CmsState | null>;
  reloadThemes: () => Promise<ThemesState | null>;
  /** Amal: xato bo'lsa xabar chiqadi va null qaytadi; muvaffaqiyatda holat yangilanadi. */
  act: <T = Record<string, unknown>>(
    key: string,
    body: Record<string, unknown>,
    done?: string,
  ) => Promise<T | null>;
  /** Qoralama saqlash. To'qnashuv bo'lsa — o'zgarmagan holda ro'yxati qaytadi. */
  saveDrafts: (
    key: string,
    list: (Change & { expect?: number })[],
    done?: string,
  ) => Promise<{ saved: string[]; conflicts: Conflict[] } | null>;
  publish: (key: string, ids: string[], note?: string) => Promise<boolean>;
  upload: (
    file: File,
    p: { id?: string; name?: string; cat?: string; again?: boolean },
  ) => Promise<{ item: MediaView; duplicate: boolean }>;
  designName: (id: string) => string;
};
const Ctx = createContext<Desk | null>(null);
export const useDesk = () => {
  const d = useContext(Ctx);
  if (!d) throw new Error('DeskProvider yo‘q');
  return d;
};

/** Nashr saytda ko'rinishi uchun: matn/rasm va dizayn qatlamlari qayta o'qiladi. */
export function refreshSite() {
  window.dispatchEvent(new Event('sq-cms'));
  window.dispatchEvent(new Event('sq-skin-reload'));
}
const LIVE_OPS =
  /^(publish|restore|rollback|reset|mode|theme\.(publish|status|restore|save)|plan\.)/;

export function DeskProvider({ children }: { children: ReactNode }) {
  const { toast, request } = useApp();
  const send = useSend();
  const [state, setState] = useState<CmsState | null>(null);
  const [themes, setThemes] = useState<ThemesState | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState('');
  const stateRef = useRef<CmsState | null>(null);
  const alive = useRef(true);
  const reload = useCallback(async () => {
    try {
      const v = await send<CmsState>('/api/cms?view=state');
      stateRef.current = v;
      if (alive.current) {
        setState(v);
        setError(null);
      }
      return v;
    } catch (e) {
      if (alive.current) setError(e as RequestError);
      return null;
    }
  }, [send]);
  const reloadThemes = useCallback(async () => {
    try {
      const v = await send<ThemesState>('/api/cms?view=themes');
      if (alive.current) setThemes(v);
      return v;
    } catch (e) {
      if (alive.current) setError(e as RequestError);
      return null;
    }
  }, [send]);
  useEffect(() => {
    alive.current = true;
    void reload();
    void reloadThemes();
    return () => {
      alive.current = false;
    };
  }, [reload, reloadThemes]);

  const act = useCallback(
    async <T,>(key: string, body: Record<string, unknown>, done?: string) => {
      setBusy(key);
      try {
        const out = await send<T>('/api/cms', body);
        const op = String(body.op);
        await Promise.all([
          reload(),
          op.startsWith('theme.') || op.startsWith('plan.') ? reloadThemes() : null,
        ]);
        if (LIVE_OPS.test(op)) refreshSite();
        if (done) toast(done);
        return out;
      } catch (e) {
        toast((e as Error).message);
        // boshqa administrator o'zgartirgan: yangi holat olinadi, hech narsa ustiga yozilmaydi
        if (isStale(e)) await Promise.all([reload(), reloadThemes()]);
        return null;
      } finally {
        if (alive.current) setBusy('');
      }
    },
    [send, reload, reloadThemes, toast],
  );
  const saveDrafts = useCallback<Desk['saveDrafts']>(
    async (key, list, done) => {
      const now = stateRef.current;
      return act<{ saved: string[]; conflicts: Conflict[] }>(
        key,
        {
          op: 'draft',
          items: list.map(({ kind, key, lang, design, value, expect }) => ({
            kind,
            key,
            lang,
            design,
            value,
            expect:
              expect ??
              now?.drafts.find((d) => d.id === itemId({ kind, key, lang, design }))?.v ??
              0,
          })),
        },
        done,
      );
    },
    [act],
  );
  const publish = useCallback<Desk['publish']>(
    async (key, ids, note = '') => {
      const now = stateRef.current;
      if (!now) return false;
      const themesNow = themes;
      const list = ids.flatMap((id) => {
        const d = now.drafts.find((x) => x.id === id);
        if (!d) return [];
        const base = baseOf(now, themesNow, d);
        return [{ id, v: d.v, base }];
      });
      if (!list.length) return false;
      const r = await act<{ rev: number; count: number }>(key, { op: 'publish', ids: list, note });
      if (r) {
        toast(`Nashr qilindi: ${r.count} ta o‘zgarish`);
        await reloadThemes();
      }
      return !!r;
    },
    [act, themes, toast, reloadThemes],
  );
  const upload = useCallback<Desk['upload']>(
    async (file, p) => {
      const form = new FormData();
      form.append('file', await prepareUpload(file), file.name || 'rasm');
      if (p.id) form.append('id', p.id);
      form.append('name', p.name || cleanName(file.name));
      if (p.cat) form.append('cat', p.cat);
      if (p.again) form.append('again', '1');
      const r = await request('/api/cms', { method: 'PUT', body: form });
      if (!r.ok) throw await responseError(r, 'Rasm yuklanmadi. Qayta urining.');
      return (await r.json()) as { item: MediaView; duplicate: boolean };
    },
    [request],
  );
  const items = useMemo(() => new Map((state?.items || []).map((x) => [itemId(x), x])), [state]);
  const drafts = useMemo(
    () => new Map((state?.drafts || []).map((x) => [x.id, x as DraftRow])),
    [state],
  );
  const value = useMemo<Desk>(
    () => ({
      state,
      themes,
      error,
      busy,
      items,
      drafts,
      can: (p) => !!state?.perms.includes(p),
      reload,
      reloadThemes,
      act,
      saveDrafts,
      publish,
      upload,
      designName: (id) =>
        id === ANY
          ? 'Hamma dizaynlar'
          : themes?.builtins.find((x) => x.id === id)?.name ||
            themes?.themes.find((x) => x.id === id)?.name ||
            'O‘chirilgan dizayn',
    }),
    [
      state,
      themes,
      error,
      busy,
      items,
      drafts,
      reload,
      reloadThemes,
      act,
      saveDrafts,
      publish,
      upload,
    ],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
/** Nashrning asosi: element hozirgi versiyasi (yaratilgan dizayn tartibi — dizaynning o'z versiyasi). */
export function baseOf(s: CmsState, t: ThemesState | null, r: ItemRef) {
  if (r.kind === 'layout' && r.design.startsWith('d-'))
    return t?.themes.find((x) => x.id === r.design)?.v || 0;
  const id = itemId(r);
  return s.items.find((x) => itemId(x) === id)?.v || 0;
}

/* ---------- ✏️ matnning hozirgi holati ---------- */
export type Shown = {
  /** koddagi standart matn */
  base: string;
  /** saytda hozir ko'rinadigani */
  live: string;
  from: 'default' | 'legacy' | 'all' | 'design';
  item?: CmsItem;
  draft?: DraftRow;
};
export function shownText(desk: Desk, key: string, lang: Lang, design: string): Shown {
  const d = textDef(key);
  const base = (d && defaultText(d, lang)) || '';
  const at = (x: string) => itemId({ kind: 'text', key, lang, design: x });
  const own = design === ANY ? undefined : desk.items.get(at(design));
  const all = desk.items.get(at(ANY));
  const item = design === ANY ? all : own;
  const draft = desk.drafts.get(at(design));
  if (own) return { base, live: (own.value as string | null) ?? base, from: 'design', item, draft };
  if (all) return { base, live: (all.value as string | null) ?? base, from: 'all', item, draft };
  const old = desk.state?.legacy.find((x) => x.o === normCms(base));
  return { base, live: old?.n || base, from: old ? 'legacy' : 'default', item, draft };
}
export function shownImage(desk: Desk, key: string, design: string) {
  const at = (x: string) => itemId({ kind: 'image', key, lang: '*', design: x });
  const own = design === ANY ? undefined : desk.items.get(at(design));
  const all = desk.items.get(at(ANY));
  const live = ((own || all)?.value as ImageValue | null | undefined) || null;
  return { live, item: design === ANY ? all : own, draft: desk.drafts.get(at(design)) };
}

/* ---------- 🖼 yuklash ---------- */
export const cleanName = (s: string) =>
  s
    .replace(/\.[A-Za-z0-9]{2,5}$/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
    .slice(0, 80) || 'Rasm';
const LIMIT = 4 * 1024 * 1024;
/** Server 4 MB gacha qabul qiladi. Telefon surati kattaroq bo'lsa — yuborishdan oldin shu yerda kichraytiriladi. */
export async function prepareUpload(file: File): Promise<Blob> {
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type))
    throw new Error('PNG, JPEG, WebP yoki AVIF rasm tanlang.');
  if (file.size <= LIMIT) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('Rasm ochilmadi — boshqa fayl tanlang.');
  for (const max of [2600, 2000, 1400]) {
    const k = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bitmap.width * k);
    c.height = Math.round(bitmap.height * k);
    c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height);
    const out = await new Promise<Blob | null>((ok) =>
      c.toBlob(ok, file.type === 'image/png' ? 'image/webp' : 'image/jpeg', 0.92),
    );
    if (out && out.size <= LIMIT) return out;
  }
  throw new Error('Rasm juda katta. Kichikroq rasm tanlang.');
}
