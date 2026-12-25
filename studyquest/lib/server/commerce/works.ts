import 'server-only';
import type { Actor } from '../../types';
import { FILES_PER_ORDER, type OrderFile, type WorkSeen, type WorkVersion } from '../../services';
import { ApiError, check } from '../auth';
import { hasDuty } from '../admin/duties';
import { siteGet } from '../site-content';
import { fileStore } from '../unistay/files';
import type { Stored } from '../services';
import { commerceOn } from './on';
import { orderPathOf } from './orders';
import { buildPreview, canPreview, noPreview, type PreviewPage } from './preview';

/* 📦 16.1-1 (modul «order-care»): tayyor ishning versiyalari. Ijrochi «Ko'rib chiqishga yuborish»ni bosganda server
   fayllardan himoyalangan namuna yasaydi (preview.ts) va yangi versiya yozadi; mijozga administrator topshirgach
   ko'rinadi. To'lovgacha mijozga faqat namuna rasmlari boradi: asl fayl, uning id si va natija havolasi serverdan
   chiqmaydi. Yangi versiya topshirilganda eski namuna rasmlari o'chiriladi — havolasi ham yopiladi.
     Stored.works — versiyalar, Stored.pre — ijrochi oldindan tayyorlagan (hali yuborilmagan) namuna. */
export const careOn = () => commerceOn('order-care');
export const PREVIEW = 'order-preview';

type StoredFile = NonNullable<Stored['files']>[string];
export type WorkRow = {
  n: number;
  at: number;
  by: string;
  note?: string;
  files: string[];
  link?: string;
  pages: { id: string; w: number; h: number; from: string }[];
  /** fayllardagi jami sahifa (nechta sahifa ko'rsatilmagani shundan bilinadi) */
  total: number;
  from: 'auto' | 'own' | 'none';
  /** mijozga topshirilgan vaqt */
  shown?: number;
};
export type SampleRow = Pick<WorkRow, 'pages' | 'total' | 'from' | 'at'>;

/** 📥 Asl faylni buyurtmachi yuklab ola oladimi: to'lov to'liq tasdiqlangan yoki administrator «kelishuv bo'yicha
    bepul» deb ochgan. Narxi kelishilmagan buyurtma — bepul emas. */
export const canDownload = (s: Stored) => s.dlOpen ?? !!s.payOk;
/** Shu fayl ochiqmi: qo'shimcha haq hali to'lanmagan bo'lsa ham avval to'langan fayllar ochiq qoladi. */
export const fileOpen = (s: Stored, f: { at: number }) =>
  canDownload(s) || (!!s.openTill && f.at <= s.openTill);

const outs = (s: Stored) =>
  Object.entries(s.files || {})
    .filter(([, f]) => f?.side === 'out' && f.ready && !f.discarded && !f.old)
    .sort(([, a], [, b]) => a.at - b.at);
/** Yangi versiyaga kiradigan fayllar soni (chegara shu bo'yicha: eski versiya fayllari hisoblanmaydi). */
export const freshCount = (s: Stored) => outs(s).length;
const lastOf = (s: Stored) => s.works?.at(-1);
/** Mijozga topshirilgan oxirgi versiya. */
export const shownWork = (s: Stored) => [...(s.works || [])].reverse().find((w) => w.shown);
const same = (w: WorkRow | undefined, ids: string[], link: string | undefined) =>
  !!w && (w.link || '') === (link || '') && w.files.join() === ids.join();

/** Shu fayl mijozga topshirilgan versiyadami. Versiyasiz eski buyurtmada — topshirilgan vaqtigacha yuklangani. */
export const delivered = (s: Stored, fid: string, f: StoredFile) =>
  s.works?.length
    ? s.works.some((w) => w.shown && w.files.includes(fid))
    : !!s.deliveredAt && f.at <= s.deliveredAt;

/* ---------- 👁 ko'rinishlar ---------- */
const nameOf = (s: Stored, fid: string) => {
  const f = s.files?.[fid];
  return f ? { name: f.name, ext: f.ext, size: f.size } : null;
};
/** Xodimga (administrator, biriktirilgan ijrochi): hamma versiya va fayllari bilan. */
export function worksFor(s: Stored): WorkVersion[] {
  return (s.works || []).map((w) => ({
    n: w.n,
    at: w.at,
    by: w.by,
    ...(w.note ? { note: w.note } : {}),
    ...(w.link ? { link: w.link } : {}),
    ...(w.shown ? { shown: w.shown } : {}),
    from: w.from,
    total: w.total,
    pages: w.pages.map(({ w: width, h, from }) => ({ w: width, h, from })),
    files: w.files.flatMap((fid) => {
      const f = s.files?.[fid];
      return f?.ready
        ? [{ id: fid, name: f.name, ext: f.ext, size: f.size, chunks: f.chunks }]
        : [];
    }),
  }));
}
export const sampleFor = (s: Stored) =>
  s.pre && {
    at: s.pre.at,
    from: s.pre.from,
    total: s.pre.total,
    pages: s.pre.pages.map(({ w, h, from }) => ({ w, h, from })),
  };
/** Buyurtmachiga: oxirgi topshirilgan versiya. Fayl id si va havola bu yerda yo'q — faqat nomi va hajmi. */
export function seenWork(s: Stored): WorkSeen | undefined {
  const w = shownWork(s);
  if (!w) {
    if (!s.deliveredAt || s.works?.length) return undefined;
    const old = outs(s).filter(([fid, f]) => delivered(s, fid, f));
    // modul yoqilishidan oldin topshirilgan ish: namunasi hali yasalmagan
    return {
      n: 0,
      at: s.deliveredAt,
      pages: [],
      total: 0,
      files: old.map(([fid]) => nameOf(s, fid)!),
      ...(s.link ? { link: true } : {}),
    };
  }
  return {
    n: w.n,
    at: w.shown!,
    ...(w.note ? { note: w.note } : {}),
    pages: w.pages.map(({ w: width, h }) => ({ w: width, h })),
    total: w.total,
    files: w.files.map((fid) => nameOf(s, fid)).filter((x) => x !== null),
    ...(w.link ? { link: true } : {}),
  };
}
/** Buyurtmachi uchun fayllar: o'zi yuborganlari va topshirilgan versiyalarning ochiq (to'langan) fayllari. Ijrochi
    keyingi versiyani tayyorlayotganda ham oldingi versiya fayllari joyida turadi. */
export function openFiles(s: Stored, list: OrderFile[]): OrderFile[] {
  const own = list.filter((o) => o.side !== 'out');
  const shown = (s.works || []).filter((w) => w.shown);
  const ids = s.works?.length
    ? [...new Set([...shown].reverse().flatMap((w) => w.files))]
    : outs(s)
        .filter(([fid, f]) => delivered(s, fid, f))
        .map(([fid]) => fid);
  return [
    ...own,
    ...ids.flatMap((id): OrderFile[] => {
      const f = s.files?.[id];
      if (!f?.ready || f.discarded || !fileOpen(s, f)) return [];
      const ver = shown.findLast((w) => w.files.includes(id))?.n;
      const { name, ext, size, chunks, at } = f;
      return [{ id, side: 'out', name, ext, size, chunks, at, ...(ver ? { ver } : {}) }];
    }),
  ];
}

/* ---------- 🖼 namuna yasash ---------- */
const bytesOf = async (uk: string, fid: string, f: StoredFile) => {
  const parts = await Promise.all(
    Array.from({ length: f.chunks }, (_, n) => siteGet<string>(`serviceFiles/${uk}/${fid}/${n}`)),
  );
  if (parts.some((p) => typeof p !== 'string')) throw new Error('chunk');
  return Buffer.concat(parts.map((p) => Buffer.from(p!, 'base64')));
};
const ukOf = (product: string) => product.split('/')[0];
async function store(pages: PreviewPage[]): Promise<WorkRow['pages']> {
  const out: WorkRow['pages'] = [];
  try {
    for (const p of pages) {
      const f = await fileStore().put({
        body: p.bytes,
        contentType: 'image/webp',
        purpose: PREVIEW,
      });
      out.push({ id: f.id, w: p.w, h: p.h, from: p.from });
    }
    return out;
  } catch (e) {
    await dropPages(out);
    throw e;
  }
}
export const dropPages = (pages: { id: string }[]) =>
  Promise.all(
    pages.map((p) =>
      fileStore()
        .remove(p.id)
        .catch(() => {}),
    ),
  );
async function autoPages(product: string, s: Stored, pick: number[] = []) {
  const files = outs(s).map(([fid, f]) => ({
    name: f.name,
    ext: f.ext as string,
    bytes: () => bytesOf(ukOf(product), fid, f),
  }));
  if (!files.some((f) => canPreview(f.ext))) throw noPreview();
  return buildPreview(files, pick);
}
/** Namunani oldindan tayyorlash: yuklangan fayldan (tanlangan sahifalar) yoki ijrochi bergan alohida namunadan. */
export async function makeSample(
  product: string,
  s: Stored,
  from: { pages: number[] } | { own: { name: string; ext: string; bytes: Buffer }[] },
  now: number,
): Promise<SampleRow> {
  const own = 'own' in from;
  const made = own
    ? await buildPreview(from.own.map((f) => ({ ...f, bytes: async () => f.bytes })))
    : await autoPages(product, s, from.pages);
  return { at: now, from: own ? 'own' : 'auto', total: made.total, pages: await store(made.pages) };
}

/* ---------- 📤 yangi versiya ---------- */
type Prepared = {
  /** buyurtma yozuviga qo'shish (tranzaksiya ichida; fayllar orada o'zgargan bo'lsa — 409) */
  apply: (s: Stored) => Stored;
  /** saqlanmagan bo'lsa — tayyorlangan rasmlar o'chiriladi */
  undo: () => Promise<unknown>;
};
/** Fayllar oxirgi versiyadagidek bo'lsa — null (yangi versiya kerak emas). Namuna yasalmasa va asl fayl hali
    mijozga ochiq bo'lmasa — SAMPLE xatosi: asl fayl namuna o'rnida hech qachon yuborilmaydi. */
export async function prepareWork(
  a: Actor,
  product: string,
  s: Stored,
  note: string,
  now: number,
): Promise<Prepared | null> {
  const ids = outs(s).map(([fid]) => fid);
  if (same(lastOf(s), ids, s.link)) return null;
  const fresh = Math.max(0, ...outs(s).map(([, f]) => f.at));
  let ready: Omit<SampleRow, 'at'> | undefined;
  let made: { id: string }[] = [];
  if (s.pre?.pages.length && (s.pre.from === 'own' || s.pre.at >= fresh)) ready = s.pre;
  else
    try {
      const auto = await autoPages(product, s);
      ready = { from: 'auto', total: auto.total, pages: await store(auto.pages) };
      made = ready.pages;
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== 'SAMPLE' || !canDownload(s)) throw e;
    }
  return {
    apply: (cur) => {
      if (
        outs(cur)
          .map(([fid]) => fid)
          .join() !== ids.join() ||
        (cur.link || '') !== (s.link || '')
      )
        throw new ApiError(409, 'Fayllar hozirgina o‘zgardi. Qayta yuboring.', 'STALE');
      const { pre: _, ...rest } = cur;
      const row: WorkRow = {
        n: (lastOf(cur)?.n || 0) + 1,
        at: now,
        by: (a.name || 'Xodim').slice(0, 80),
        ...(note ? { note } : {}),
        files: ids,
        ...(cur.link ? { link: cur.link } : {}),
        pages: ready?.pages || [],
        total: ready?.total || 0,
        from: ready?.from || 'none',
      };
      return { ...rest, works: [...(cur.works || []), row].slice(-20) };
    },
    undo: () => dropPages(made),
  };
}
/** Oxirgi versiyani mijozga topshirish: oldingilarining namunasi yopiladi (rasmlari ro'yxati qaytadi). */
export function showWork(s: Stored, now: number): { next: Stored; dropped: { id: string }[] } {
  const last = lastOf(s);
  if (!last) return { next: s, dropped: [] };
  const dropped = s.works!.slice(0, -1).flatMap((w) => w.pages);
  return {
    next: {
      ...s,
      works: s.works!.map((w) =>
        w === last ? { ...w, shown: w.shown || now } : { ...w, pages: [] },
      ),
    },
    dropped,
  };
}
/** Versiyadagi faylni olib tashlash: dalil sifatida qoladi, faqat keyingi versiyaga kirmaydi. */
export const inWork = (s: Stored, fid: string) => !!s.works?.some((w) => w.files.includes(fid));
export const outFull = (s: Stored) => freshCount(s) >= FILES_PER_ORDER.out;

/* ---------- 🔐 namuna sahifasi ---------- */
/** Bitta namuna sahifasi. Buyurtmachi — faqat o'zining oxirgi topshirilgan versiyasi; administrator va biriktirilgan
    ijrochi — istalgan versiya yoki hali yuborilmagani (n = 0). Qolganlarga «topilmadi». */
export async function openPage(a: Actor, product: string, n: number, p: number) {
  const gone = new ApiError(404, 'Namuna topilmadi yoki yopilgan.');
  const s = await siteGet<Stored>(orderPathOf(product)).catch(() => null);
  if (!s?.kind) throw gone;
  const buyer = s.uid === a.id;
  const staff =
    !buyer &&
    (a.role === 'admin' ? await hasDuty(a) : s.exec?.id === a.id && (await hasDuty(a, 'executor')));
  if (!buyer && !staff) throw gone;
  const w = buyer
    ? [shownWork(s)].find((x) => x?.n === n)
    : n === 0
      ? s.pre
      : s.works?.find((x) => x.n === n);
  const page = w?.pages[p];
  if (!page || s.status === 'cancel') throw gone;
  const f = await fileStore().get(page.id);
  if (!f || f.meta.purpose !== PREVIEW) throw gone;
  return f.body;
}
