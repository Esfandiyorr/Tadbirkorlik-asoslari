import 'server-only';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, check } from './auth';
import { siteGet, siteTransaction, siteUpdate, imageUrl, type ImageEntry } from './site-content';
import { standalone } from './unistay/mode';
import { fileStore } from './unistay/files';
import { DEFAULT_SKIN, SKINS, isSkin } from '../skins';
import {
  MEDIA_KEY,
  SECTION_SLOTS,
  allBuiltins,
  builtinByPath,
  heroChoices,
  heroKey,
  mergeIllustrations,
  normalizeHero,
  type IllusKind,
  type IllusStatus,
  type IllusVersion,
  type Illustration,
  type StoredIllustration,
} from '../illustrations';

/* 🖼 Dizayn rasmlari kutubxonasi (server). Saqlanadi:
     site/illus/items/<id>   — rasm yozuvi (lib/illustrations.ts: StoredIllustration);
     site/illus/config/<dizayn> = {hero}  — standart bosh sahifa rasmi ('random' — 06 dagi kabi tasodifiy);
     site/illus/log/<kalit>  — administrator o'zgarishlari tarixi (oxirgi 300 ta).
   Fayl baytlari bazaga yozilmaydi: mustaqil (UZCLOUD) rejimda — serverdagi fayl ombori (files jadvali va disk,
   kundalik zaxiraga kiradi); demo va Firebase rejimida — sayt omborining blob qismi (avvalgi sayt rasmlari kabi).
   Boshqa omborga (S3-mos) o'tish uchun faqat putMedia/readMedia/dropMedia o'zgaradi.
   Yuklangan fayl: turi baytlaridan aniqlanadi (kengaytma va brauzer aytgan turga ishonilmaydi), sharp bilan
   ochib ko'riladi (buzilgan fayl, haddan katta o'lcham, harakatlanuvchi rasm rad etiladi), EXIF burilishi
   qo'llanadi va WebP'ga qayta yoziladi — EXIF, GPS va boshqa metama'lumot qolmaydi. SVG va HTML qabul qilinmaydi.
   Hamma o'zgartirish — faqat administrator (seans va rol serverda tekshiriladi). */

const LOG_MAX = 300;
const KEEP_VERSIONS = 5;
export const MAX_UPLOAD = 4 * 1024 * 1024;
const LIMITS: Record<IllusKind, { maxW: number; smallW: number; min: number }> = {
  hero: { maxW: 1400, smallW: 560, min: 320 },
  cover: { maxW: 900, smallW: 360, min: 240 },
  section: { maxW: 480, smallW: 160, min: 96 },
};

/* ---------- fayl ombori ---------- */

async function putMedia(bytes: Buffer): Promise<string> {
  if (standalone()) {
    const f = await fileStore().put({
      body: bytes,
      contentType: 'image/webp',
      purpose: 'illustration',
    });
    return 'il-' + f.id;
  }
  const key = 'il-' + crypto.randomBytes(12).toString('base64url');
  await siteUpdate({ ['blob/' + key]: { t: 'image/webp', d: bytes.toString('base64'), v: '1' } });
  return key;
}
export async function readMedia(key: string) {
  if (!MEDIA_KEY.test(key)) return null;
  if (standalone()) {
    const f = await fileStore().get(key.slice(3));
    return f && f.meta.purpose === 'illustration'
      ? { type: f.meta.contentType, bytes: f.body }
      : null;
  }
  const b = await siteGet<{ t: string; d: string }>('blob/' + key);
  return b?.d && b.t ? { type: b.t, bytes: Buffer.from(b.d, 'base64') } : null;
}
async function dropMedia(keys: string[]) {
  for (const key of keys.filter((k) => MEDIA_KEY.test(k))) {
    if (standalone()) await fileStore().remove(key.slice(3));
    else await siteUpdate({ ['blob/' + key]: null });
  }
}
const versionKeys = (v: IllusVersion) => [v.key, v.small, v.thumb];

/* ---------- rasmni tekshirish va tayyorlash ---------- */

const MAGIC: Record<string, (b: Buffer) => boolean> = {
  png: (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
  jpeg: (b) => b[0] === 255 && b[1] === 216 && b[2] === 255,
  webp: (b) =>
    b.subarray(0, 4).toString('latin1') === 'RIFF' &&
    b.subarray(8, 12).toString('latin1') === 'WEBP',
  heif: (b) =>
    b.subarray(4, 8).toString('latin1') === 'ftyp' &&
    /^(avif|avis)$/.test(b.subarray(8, 12).toString('latin1')),
};
export const cropInput = z
  .object({
    x: z.number().int().min(0),
    y: z.number().int().min(0),
    w: z.number().int().min(16),
    h: z.number().int().min(16),
  })
  .strict();
export type Crop = z.infer<typeof cropInput>;

/** Yuklangan rasm: tekshirish, burish, qirqish, o'lchamlash va WebP (asosiy, kichik, 160px). */
export async function prepareImage(bytes: Buffer, kind: IllusKind, crop?: Crop | null) {
  check(bytes.length > 0, 400, 'Rasm tanlang.');
  check(bytes.length <= MAX_UPLOAD, 413, 'Rasm 4 MB dan oshmasin.');
  const head = bytes.subarray(0, 1024).toString('latin1');
  check(
    !/<(svg|\?xml|!doctype|html|script)/i.test(head),
    400,
    'SVG va HTML fayllar qabul qilinmaydi — PNG, JPEG, WebP yoki AVIF yuklang.',
  );
  const sniffed = Object.keys(MAGIC).find((t) => MAGIC[t](bytes));
  check(sniffed, 400, 'Faqat PNG, JPEG, WebP yoki AVIF rasm qabul qilinadi.');
  const open = () =>
    sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'error', animated: false });
  let meta: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;
  try {
    meta = await open().metadata();
  } catch {
    return check(false, 400, 'Rasm ochilmadi — fayl buzilgan yoki juda katta.') as never;
  }
  check(meta.format === sniffed, 400, 'Fayl turi va ichidagi rasm mos emas.');
  check(!meta.pages || meta.pages === 1, 400, 'Harakatlanuvchi rasm qabul qilinmaydi.');
  // EXIF burilishi: 5–8 — eni va bo'yi almashadi
  const turned = (meta.orientation || 1) >= 5;
  const W = (turned ? meta.height : meta.width) || 0,
    H = (turned ? meta.width : meta.height) || 0;
  check(W <= 8000 && H <= 8000, 400, 'Rasm 8000 px dan katta bo‘lmasin.');
  const lim = LIMITS[kind];
  let pipe = open().rotate();
  let w = W,
    h = H;
  if (crop) {
    check(
      crop.x + crop.w <= W && crop.y + crop.h <= H,
      400,
      'Qirqish chegarasi rasmdan tashqarida.',
    );
    pipe = pipe.extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h });
    w = crop.w;
    h = crop.h;
  }
  check(
    w >= lim.min && h >= Math.round(lim.min / 3),
    400,
    `Rasm juda kichik: eni kamida ${lim.min} px bo‘lsin.`,
  );
  try {
    const flat = await pipe.toBuffer();
    const make = (width: number) =>
      sharp(flat)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 82, alphaQuality: 90, effort: 5 })
        .toBuffer({ resolveWithObject: true });
    const [main, small, thumb] = await Promise.all([make(lim.maxW), make(lim.smallW), make(160)]);
    return {
      main: main.data,
      small: small.data,
      thumb: thumb.data,
      w: main.info.width,
      h: main.info.height,
      smallW: small.info.width,
    };
  } catch {
    return check(false, 400, 'Rasmni qayta ishlab bo‘lmadi — boshqa fayl tanlang.') as never;
  }
}

/* ---------- o'qish ---------- */

type Items = Record<string, StoredIllustration | null>;
async function legacyImages() {
  // 06-topshiriqda tahrirlash rejimida tayyor rasm o'rniga yuklangan sayt rasmi (versiya bo'lmasa — o'sha ko'rinadi)
  const images = await siteGet<Record<string, ImageEntry>>('images');
  const out: Record<string, string> = {};
  const builtins = new Set(allBuiltins().map((b) => b.src));
  for (const [key, x] of Object.entries(images || {}))
    if (x?.o && x.v && builtins.has(x.o)) out[x.o] = imageUrl(key, x.v);
  return out;
}
export async function illustrations() {
  const [items, legacy] = await Promise.all([siteGet<Items>('illus/items'), legacyImages()]);
  return mergeIllustrations(items, legacy);
}
export type HeroConfig = { hero: string };
export async function heroDefaults(): Promise<Record<string, string>> {
  const raw = (await siteGet<Record<string, HeroConfig>>('illus/config')) || {};
  return Object.fromEntries(
    SKINS.filter((s) => s.key !== DEFAULT_SKIN).map((s) => [s.key, raw[s.key]?.hero || 'random']),
  );
}
/** Foydalanuvchiga: faqat faol rasmlar va faqat ko'rishi mumkin bo'lgan dizaynlarniki. */
export async function artFor(skins: string[]) {
  if (!skins.length) return null;
  const [all, defaults] = await Promise.all([illustrations(), heroDefaults()]);
  return {
    items: all.filter((x) => skins.includes(x.skin) && x.status === 'active'),
    hero: Object.fromEntries(skins.map((s) => [s, defaults[s] || 'random'])),
  };
}

/** Qaysi foydalanuvchilar qaysi bosh sahifa rasmini tanlagan (o'chirishdan oldin ko'rsatiladi). */
async function heroUsage() {
  const choices = (await siteGet<Record<string, { hero?: unknown } | null>>('skinChoice')) || {};
  const count: Record<string, number> = {};
  for (const c of Object.values(choices)) {
    const k = normalizeHero(c?.hero);
    if (k) count[k] = (count[k] || 0) + 1;
  }
  return count;
}
function usageOf(
  x: Illustration,
  heroes: Record<string, number>,
  defaults: Record<string, string>,
) {
  const where: string[] = [];
  if (x.kind === 'hero') {
    const n = heroes[heroKey(x)] || 0;
    if (n) where.push(`${n} ta foydalanuvchi bosh sahifasida tanlagan`);
    if (defaults[x.skin] === heroKey(x)) where.push('Dizaynning standart bosh sahifa rasmi');
    if (x.rotate && x.status === 'active') where.push('Surishda navbat bilan chiqadi');
  } else if (x.status === 'active')
    where.push(x.kind === 'cover' ? `Mavzu muqovasi: ${x.slot}` : `Bo‘lim rasmi: ${x.slot}`);
  return where;
}

/** Administrator: hamma rasmlar (yashirilgan va arxivdagilar ham), versiyalar, qayerda ishlatilgani, tarix. */
export async function illustrationsAdmin(a: Actor) {
  administrator(a);
  const [items, stored, defaults, heroes, log] = await Promise.all([
    illustrations(),
    siteGet<Items>('illus/items'),
    heroDefaults(),
    heroUsage(),
    siteGet<Record<string, LogEntry | null>>('illus/log'),
  ]);
  return {
    skins: SKINS.filter((s) => s.key !== DEFAULT_SKIN && s.status === 'active').map((s) => s.key),
    defaults,
    items: items.map((x) => ({
      ...x,
      usage: usageOf(x, heroes, defaults),
      versions: (stored?.[x.id]?.versions || []).map((v) => ({
        n: v.n,
        at: v.at,
        by: v.by,
        thumb: '/api/site/img/' + v.thumb,
      })),
    })),
    log: Object.values(log || {})
      .filter((x): x is LogEntry => !!x?.at)
      .sort((p, q) => q.at - p.at)
      .slice(0, 80),
  };
}

/* ---------- administrator amallari ---------- */

export type LogEntry = {
  at: number;
  by: string;
  action: string;
  item: string;
  name: string;
  note?: string;
};
async function log(
  a: Actor,
  action: string,
  x: { id: string; name: string },
  note = '',
  now = Date.now(),
) {
  const key = now.toString(36) + crypto.randomBytes(3).toString('hex');
  const entry: LogEntry = {
    at: now,
    by: (a.name || a.id).slice(0, 60),
    action,
    item: x.id,
    name: x.name.slice(0, 80),
    ...(note ? { note: note.slice(0, 160) } : {}),
  };
  await siteUpdate({ ['illus/log/' + key]: entry });
  const all = await siteGet<Record<string, LogEntry | null>>('illus/log');
  const old = Object.entries(all || {})
    .sort((p, q) => (q[1]?.at || 0) - (p[1]?.at || 0))
    .slice(LOG_MAX)
    .map(([k]) => k);
  if (old.length) await siteUpdate(Object.fromEntries(old.map((k) => ['illus/log/' + k, null])));
}

async function findItem(id: string) {
  check(/^[a-z0-9_-]{2,120}$/i.test(id), 400, 'Rasm topilmadi.');
  const x = (await illustrations()).find((i) => i.id === id);
  check(x, 404, 'Rasm topilmadi.');
  return x!;
}
const seed = (x: Illustration): StoredIllustration => ({
  id: x.id,
  skin: x.skin,
  kind: x.kind,
  slot: x.slot,
  ...(x.builtin ? { builtin: true } : {}),
  createdAt: x.createdAt,
});
/** Bitta yozuvni tranzaksiyada o'zgartirish (ikki administrator bir vaqtda yozsa ham versiya yo'qolmaydi). */
async function change(
  x: Illustration,
  f: (s: StoredIllustration) => StoredIllustration,
  now = Date.now(),
) {
  return siteTransaction<StoredIllustration>('illus/items/' + x.id, (cur) => ({
    ...f({ ...seed(x), ...(cur || {}) }),
    updatedAt: now,
  }));
}

const metaInput = z
  .object({
    skin: z.string().max(40),
    kind: z.enum(['hero', 'section', 'cover']),
    slot: z.string().max(80).default(''),
    name: z.string().trim().min(1, 'Rasmga nom bering.').max(80),
  })
  .strict();
const slotOk = (kind: IllusKind, slot: string) =>
  kind === 'hero'
    ? slot === ''
    : kind === 'section'
      ? (SECTION_SLOTS as readonly string[]).includes(slot)
      : /^[a-z0-9-]{1,40}\/[a-z0-9-]{1,20}$/.test(slot);

/** Yangi rasm qo'shish (faol holatda, ro'yxat oxiriga). */
export async function addIllustration(
  a: Actor,
  raw: unknown,
  bytes: Buffer,
  crop?: Crop | null,
  now = Date.now(),
) {
  administrator(a);
  const p = metaInput.parse(raw);
  check(isSkin(p.skin) && p.skin !== DEFAULT_SKIN, 400, 'Dizaynni tanlang.');
  check(slotOk(p.kind, p.slot), 400, 'Rasm joyini tanlang.');
  const img = await prepareImage(bytes, p.kind, crop);
  const all = await illustrations();
  const order = Math.max(
    0,
    ...all.filter((x) => x.skin === p.skin && x.kind === p.kind).map((x) => x.order + 1),
  );
  const v = await saveVersion(a, img, 1, now);
  const id = 'u' + now.toString(36) + crypto.randomBytes(3).toString('hex');
  const item: StoredIllustration = {
    id,
    skin: p.skin,
    kind: p.kind,
    slot: p.slot,
    name: p.name,
    status: 'active',
    order,
    rotate: false,
    versions: [v],
    current: 1,
    createdAt: now,
    updatedAt: now,
  };
  await siteUpdate({ ['illus/items/' + id]: item });
  await log(a, 'add', { id, name: p.name }, kindName(p.kind) + (p.slot ? ' · ' + p.slot : ''), now);
  return illustrationsAdmin(a);
}
async function saveVersion(
  a: Actor,
  img: Awaited<ReturnType<typeof prepareImage>>,
  n: number,
  now: number,
): Promise<IllusVersion> {
  const [key, small, thumb] = [
    await putMedia(img.main),
    await putMedia(img.small),
    await putMedia(img.thumb),
  ];
  return {
    n,
    key,
    small,
    thumb,
    w: img.w,
    h: img.h,
    smallW: img.smallW,
    size: img.main.length,
    at: now,
    by: (a.name || a.id).slice(0, 60),
  };
}
const kindName = (k: IllusKind) =>
  k === 'hero' ? 'Bosh sahifa rasmi' : k === 'cover' ? 'Mavzu muqovasi' : 'Bo‘lim rasmi';

/** Rasmni almashtirish: yangi versiya (oldingilari qaytarish uchun saqlanadi, eng ko'pi 5 ta). */
export async function replaceIllustration(
  a: Actor,
  id: string,
  bytes: Buffer,
  crop?: Crop | null,
  now = Date.now(),
) {
  administrator(a);
  const x = await findItem(id);
  const img = await prepareImage(bytes, x.kind, crop);
  const fresh = await saveVersion(a, img, 0, now);
  let dropped: IllusVersion[] = [];
  try {
    await change(
      x,
      (s) => {
        const versions = s.versions || [];
        const n = Math.max(0, ...versions.map((v) => v.n)) + 1;
        const next = [...versions, { ...fresh, n }];
        dropped = next.slice(0, Math.max(0, next.length - KEEP_VERSIONS));
        return { ...s, versions: next.slice(-KEEP_VERSIONS), current: n };
      },
      now,
    );
  } catch (e) {
    await dropMedia(versionKeys(fresh));
    throw e;
  }
  await dropMedia(dropped.flatMap(versionKeys));
  await log(a, 'replace', x, 'Yangi versiya yuklandi', now);
  return illustrationsAdmin(a);
}

const opInput = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('update'),
      id: z.string().max(120),
      name: z.string().trim().min(1, 'Rasmga nom bering.').max(80).optional(),
      status: z.enum(['active', 'hidden', 'archived']).optional(),
      rotate: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('move'),
      id: z.string().max(120),
      dir: z.union([z.literal(-1), z.literal(1)]),
    })
    .strict(),
  z
    .object({
      op: z.literal('revert'),
      id: z.string().max(120),
      to: z.number().int().min(0).optional(),
    })
    .strict(),
  z
    .object({ op: z.literal('default'), skin: z.string().max(40), hero: z.string().max(120) })
    .strict(),
  z.object({ op: z.literal('delete'), id: z.string().max(120), confirm: z.literal(true) }).strict(),
]);
const STATUS_NAME: Record<IllusStatus, string> = {
  active: 'Faollashtirildi',
  hidden: 'Yashirildi',
  archived: 'Arxivlandi',
};

/** Administrator: nom, holat (faol / yashirin / arxiv), surish navbati, tartib, oldingi versiyaga qaytish,
    standart bosh sahifa rasmi, o'chirish (faqat qo'shilgan rasm; tayyor rasm faqat arxivlanadi). */
export async function manageIllustration(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const p = opInput.parse(raw);
  if (p.op === 'default') {
    check(isSkin(p.skin) && p.skin !== DEFAULT_SKIN, 400, 'Dizaynni tanlang.');
    const all = await illustrations();
    if (p.hero !== 'random')
      check(
        heroChoices(all, p.skin).some((x) => heroKey(x) === p.hero),
        400,
        'Standart rasm faol bosh sahifa rasmlaridan bo‘lsin.',
      );
    await siteUpdate({ ['illus/config/' + p.skin]: { hero: p.hero } });
    const x = all.find((i) => i.skin === p.skin && heroKey(i) === p.hero);
    await log(
      a,
      'default',
      { id: x?.id || p.skin, name: x?.name || 'Tasodifiy' },
      'Standart bosh sahifa rasmi',
      now,
    );
    return illustrationsAdmin(a);
  }
  const x = await findItem(p.id);
  if (p.op === 'update') {
    if (p.rotate !== undefined)
      check(x.kind === 'hero', 400, 'Surish navbati faqat bosh sahifa rasmlarida.');
    await change(
      x,
      (s) => ({
        ...s,
        ...(p.name !== undefined ? { name: p.name } : {}),
        ...(p.status ? { status: p.status } : {}),
        ...(p.rotate !== undefined ? { rotate: p.rotate } : {}),
      }),
      now,
    );
    const note = [
      p.name !== undefined && p.name !== x.name ? 'Nomi: ' + p.name : '',
      p.status && p.status !== x.status ? STATUS_NAME[p.status] : '',
      p.rotate !== undefined && p.rotate !== x.rotate
        ? p.rotate
          ? 'Surish navbatiga qo‘shildi'
          : 'Surish navbatidan olindi'
        : '',
    ]
      .filter(Boolean)
      .join(', ');
    await log(a, 'update', { id: x.id, name: p.name || x.name }, note, now);
  } else if (p.op === 'move') {
    const group = (await illustrations())
      .filter((i) => i.skin === x.skin && i.kind === x.kind && i.status !== 'archived')
      .sort((l, r) => l.order - r.order || l.createdAt - r.createdAt);
    const at = group.findIndex((i) => i.id === x.id);
    const to = at + p.dir;
    check(at >= 0 && to >= 0 && to < group.length, 400, 'Rasm allaqachon chetda.');
    [group[at], group[to]] = [group[to], group[at]];
    // butun guruhga ketma-ket tartib raqami (tayyor va qo'shilgan rasmlar aralash turishi mumkin)
    for (const [i, item] of group.entries())
      if (item.order !== i) await change(item, (s) => ({ ...s, order: i }), now);
    await log(a, 'move', x, p.dir < 0 ? 'Yuqoriga' : 'Pastga', now);
  } else if (p.op === 'revert') {
    const stored = await siteGet<StoredIllustration>('illus/items/' + x.id);
    const versions = (stored?.versions || []).map((v) => v.n).sort((l, r) => l - r);
    const cur = stored?.current || 0;
    const target = p.to ?? [...(x.builtin ? [0] : []), ...versions].filter((n) => n < cur).pop();
    check(
      target !== undefined &&
        (target === 0 ? x.builtin : versions.includes(target)) &&
        target !== cur,
      400,
      'Qaytariladigan oldingi versiya yo‘q.',
    );
    await change(x, (s) => ({ ...s, current: target }), now);
    await log(
      a,
      'revert',
      x,
      target === 0 ? 'Asl (tayyor) rasm qaytarildi' : `${target}-versiya qaytarildi`,
      now,
    );
  } else {
    check(!x.builtin, 400, 'Tayyor rasmni o‘chirib bo‘lmaydi — uni arxivlang yoki yashiring.');
    const stored = await siteGet<StoredIllustration>('illus/items/' + x.id);
    await siteUpdate({ ['illus/items/' + x.id]: null });
    const defaults = await heroDefaults();
    if (x.kind === 'hero' && defaults[x.skin] === heroKey(x))
      await siteUpdate({ ['illus/config/' + x.skin]: { hero: 'random' } });
    await dropMedia((stored?.versions || []).flatMap(versionKeys));
    await log(a, 'delete', x, 'O‘chirildi (tanlaganlar standart rasmni ko‘radi)', now);
  }
  return illustrationsAdmin(a);
}

/** Tahrirlash rejimi: tayyor dizayn rasmi (asl yo'li bo'yicha) almashtirilsa — kutubxonada yangi versiya. */
export async function replaceBuiltinByPath(
  a: Actor,
  path: string,
  bytes: Buffer,
  now = Date.now(),
) {
  const b = builtinByPath(path);
  if (!b) return false;
  await replaceIllustration(a, b.id, bytes, null, now);
  return true;
}
/** Tahrirlash rejimi: «asl holiga qaytarish» — tayyor faylga qaytadi (versiyalar saqlanadi). */
export async function restoreBuiltinByPath(a: Actor, path: string, now = Date.now()) {
  administrator(a);
  const b = builtinByPath(path);
  if (!b) return false;
  const x = await findItem(b.id);
  await change(x, (s) => ({ ...s, current: 0 }), now);
  await log(a, 'revert', x, 'Asl (tayyor) rasm qaytarildi', now);
  return true;
}
