import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../../types';
import { check } from '../auth';
import { journal } from '../admin/journal';
import { dropMedia, makeImage, openImage, putMedia, readMedia } from '../media-files';
import {
  MEDIA_CATS,
  MEDIA_ID,
  type CmsMedia,
  type ImageValue,
  type MediaRender,
  type MediaVersion,
} from '../../cms/types';
import { cleanText } from '../../cms/registry';
import { slotOf } from '../../cms/slots';
import { mediaUrl } from '../../illustrations';
import { cmsStore, shortId, type CmsTables } from './store';
import { permMessage, requirePerm } from './access';
import { actorName, nextSeq, stale, work } from './service';

/* 🖼 10.1: rasmlar kutubxonasi. Yozuv: nomi, toifasi, tavsifi (3 tilda), versiyalari. Rasm joyga qo'yilganda o'sha
   versiyaning fayli joyga yoziladi — kutubxonada yoki boshqa joyda almashtirish uni o'zgartirmaydi.
   Joy uchun qirqish/burish alohida nusxa yaratadi, asl rasm saqlanadi. Ishlatilayotgan, qoralamada yoki tarixda
   turgan (tiklanishi mumkin) rasm butunlay o'chirilmaydi — faqat arxivga. */
const BUILTIN = /^\/(?!api\/|avatars\/)[A-Za-z0-9._~/-]{1,200}\.(?:webp|png|jpe?g|svg|avif)$/;
const MASTER = { main: 2000, small: 640, quality: 84 };
const url = (key: string) => mediaUrl(key);

export const versionNow = (m: CmsMedia) =>
  m.versions.find((x) => x.n === m.cur) || m.versions.at(-1)!;

/** Joyga qo'yiladigan rasm: manzilini server aniqlaydi (brauzer bergan manzilga ishonilmaydi). */
export async function placeImage(a: Actor, v: ImageValue): Promise<ImageValue> {
  const alt = Object.fromEntries(Object.entries(v.alt || {}).filter(([, s]) => s));
  const extra = {
    ...(v.focus ? { focus: { x: Math.round(v.focus.x), y: Math.round(v.focus.y) } } : {}),
    ...(Object.keys(alt).length ? { alt } : {}),
  };
  if (!MEDIA_ID.test(v.media)) {
    // saytning o'z (tayyor) rasmi — qirqish uchun avval kutubxonaga olinadi
    check(BUILTIN.test(v.media) && !v.media.includes('..'), 400, 'Rasm topilmadi.');
    check(!v.crop && !v.turn, 400, 'Tayyor rasmni qirqish uchun avval kutubxonaga oling.');
    return { media: v.media, src: v.media, ...extra };
  }
  const m = (await cmsStore().read()).media[v.media];
  check(m && m.status === 'active', 404, 'Rasm kutubxonada topilmadi.');
  const ver = versionNow(m);
  const whole =
    !v.crop || (v.crop.x < 0.002 && v.crop.y < 0.002 && v.crop.w > 0.996 && v.crop.h > 0.996);
  const turn = v.turn || 0;
  if (whole && !turn)
    return {
      media: m.id,
      src: url(ver.key),
      small: url(ver.small),
      w: ver.w,
      h: ver.h,
      smallW: ver.smallW,
      ...extra,
    };
  const spec = {
    turn,
    crop: whole ? null : { x: r4(v.crop!.x), y: r4(v.crop!.y), w: r4(v.crop!.w), h: r4(v.crop!.h) },
  };
  const hash = createHash('sha256')
    .update(JSON.stringify([ver.key, spec]))
    .digest('hex')
    .slice(0, 20);
  let done: MediaRender | undefined = m.renders?.[hash];
  if (!done) {
    const file = await readMedia(ver.key);
    check(file, 404, 'Rasm fayli topilmadi.');
    const [W, H] = turn % 180 ? [ver.h, ver.w] : [ver.w, ver.h];
    let crop = null;
    if (spec.crop) {
      const x = Math.min(W - 16, Math.round(spec.crop.x * W)),
        y = Math.min(H - 16, Math.round(spec.crop.y * H));
      crop = {
        x,
        y,
        w: Math.max(16, Math.min(W - x, Math.round(spec.crop.w * W))),
        h: Math.max(16, Math.min(H - y, Math.round(spec.crop.h * H))),
      };
    }
    const out = await makeImage(await openImage(file!.bytes, { crop, turn }), MASTER);
    done = {
      key: await putMedia(out.main),
      small: await putMedia(out.small),
      w: out.w,
      h: out.h,
      smallW: out.smallW,
    };
    const made = done;
    await work(a, (w) => {
      const cur = w.t.media[m.id];
      check(cur, 404, 'Rasm kutubxonada topilmadi.');
      cur.renders = { ...(cur.renders || {}), [hash]: made };
    });
  }
  return {
    media: m.id,
    src: url(done.key),
    small: url(done.small),
    w: done.w,
    h: done.h,
    smallW: done.smallW,
    ...(spec.crop ? { crop: spec.crop } : {}),
    ...(turn ? { turn } : {}),
    ...extra,
  };
}
const r4 = (n: number) => Math.round(n * 10000) / 10000;

/* ---------- qayerda ishlatilgan ---------- */
export type MediaUse = { where: string; state: 'live' | 'draft' };
function usesOf(t: CmsTables, id: string): MediaUse[] {
  const out: MediaUse[] = [];
  const hit = (v: unknown) => !!v && typeof v === 'object' && (v as ImageValue).media === id;
  for (const x of Object.values(t.items))
    if (hit(x.value)) out.push({ where: slotName(x.key, x.design), state: 'live' });
  for (const x of Object.values(t.drafts))
    if (hit(x.value)) out.push({ where: slotName(x.key, x.design), state: 'draft' });
  for (const x of Object.values(t.themes))
    if (hit(x.cover)) out.push({ where: `«${x.name}» dizayni muqovasi`, state: 'live' });
  for (const x of Object.values(t.plans))
    if (hit(x.art)) out.push({ where: `«${x.title}» mavsumiy ko‘rinishi`, state: 'live' });
  return out;
}
const slotName = (key: string, design: string) => {
  const s = slotOf(key);
  return (s ? `${s.s}: ${s.name}` : key) + (design === '*' ? '' : ' (faqat bitta dizaynda)');
};
/** Tarixda (tiklash mumkin bo'lgan qatorlarda) ishlatilganmi. */
async function inHistory(id: string) {
  for (let before = ''; ;) {
    const page = await cmsStore().history({ kind: 'image', before, limit: 200 });
    if (page.rows.some((x) => [x.old, x.new].some((v) => (v as ImageValue | null)?.media === id)))
      return true;
    if (!page.next) return false;
    before = page.next;
  }
}

/* ---------- ro'yxat ---------- */
const listInput = z.object({
  /** bitta rasm (joydagi rasmni qayta moslash uchun) */
  id: z.string().max(40).default(''),
  q: z.string().trim().max(80).default(''),
  cat: z.union([z.enum(MEDIA_CATS), z.literal('')]).default(''),
  sort: z.enum(['new', 'old', 'name', 'size', 'used']).default('new'),
  status: z.enum(['active', 'archived']).default('active'),
  page: z.coerce.number().int().min(0).max(1000).default(0),
});
const PER_PAGE = 48;
export async function mediaList(a: Actor, raw: unknown) {
  await requirePerm(a, 'view');
  const p = listInput.parse(raw),
    t = await cmsStore().read(),
    q = p.q.toLowerCase();
  const all = Object.values(t.media)
    .filter(
      (m) =>
        (p.id ? m.id === p.id : m.status === p.status) &&
        (!p.cat || m.cat === p.cat) &&
        (!q || [m.name, ...Object.values(m.alt)].join(' ').toLowerCase().includes(q)),
    )
    .map((m) => mediaView(m, usesOf(t, m.id)));
  const by: Record<typeof p.sort, (x: MediaView, y: MediaView) => number> = {
    new: (x, y) => y.at - x.at,
    old: (x, y) => x.at - y.at,
    name: (x, y) => x.name.localeCompare(y.name),
    size: (x, y) => y.size - x.size,
    used: (x, y) => y.uses.length - x.uses.length,
  };
  all.sort(by[p.sort]);
  const counts: Record<string, number> = {};
  for (const m of Object.values(t.media))
    if (m.status === 'active') counts[m.cat] = (counts[m.cat] || 0) + 1;
  return {
    items: all.slice(p.page * PER_PAGE, (p.page + 1) * PER_PAGE),
    total: all.length,
    pages: Math.ceil(all.length / PER_PAGE),
    counts,
  };
}
export function mediaView(m: CmsMedia, uses: MediaUse[]) {
  const v = versionNow(m);
  return {
    id: m.id,
    name: m.name,
    cat: m.cat,
    alt: m.alt,
    status: m.status,
    v: m.v,
    at: m.at,
    n: m.n,
    src: url(v.key),
    small: url(v.small),
    thumb: url(v.thumb),
    w: v.w,
    h: v.h,
    size: v.size,
    cur: m.cur,
    versions: m.versions
      .map((x) => ({ n: x.n, at: x.at, by: x.n2, thumb: url(x.thumb), w: x.w, h: x.h }))
      .reverse(),
    uses,
  };
}
export type MediaView = ReturnType<typeof mediaView>;
export type MediaPage = Awaited<ReturnType<typeof mediaList>>;

/* ---------- yuklash ---------- */
const uploadInput = z.object({
  /** bor bo'lsa — shu rasmning yangi versiyasi */
  id: z.string().max(40).default(''),
  name: z.string().trim().max(80).transform(cleanText).default(''),
  cat: z.enum(MEDIA_CATS).default('home'),
  /** takroriy faylni baribir yangi rasm sifatida qo'shish */
  again: z.boolean().default(false),
});
export async function uploadMedia(a: Actor, raw: unknown, bytes: Buffer, now = Date.now()) {
  await requirePerm(a, 'view', 'image');
  const p = uploadInput.parse(raw);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const before = await cmsStore().read();
  if (!p.id && !p.again) {
    const twin = Object.values(before.media).find(
      (m) => m.status === 'active' && m.versions.some((v) => v.hash === hash),
    );
    if (twin) return { item: mediaView(twin, usesOf(before, twin.id)), duplicate: true };
  }
  if (p.id) check(before.media[p.id]?.status === 'active', 404, 'Rasm kutubxonada topilmadi.');
  const img = await makeImage(await openImage(bytes), MASTER);
  const keys = [await putMedia(img.main), await putMedia(img.small), await putMedia(img.thumb)];
  const id = p.id || shortId('m');
  const gone: string[] = [];
  try {
    const item = await work(
      a,
      (w) => {
        gone.length = 0;
        const cur = w.t.media[id];
        check(cur || !p.id, 404, 'Rasm kutubxonada topilmadi.');
        const n = Math.max(0, ...(cur?.versions || []).map((v) => v.n)) + 1;
        const ver: MediaVersion = {
          n,
          key: keys[0],
          small: keys[1],
          thumb: keys[2],
          w: img.w,
          h: img.h,
          smallW: img.smallW,
          size: img.main.length,
          hash,
          at: now,
          n2: actorName(a),
        };
        const next: CmsMedia = {
          ...(cur || {
            id,
            name: p.name || 'Rasm',
            cat: p.cat,
            alt: {},
            status: 'active' as const,
          }),
          cur: n,
          versions: [...(cur?.versions || []), ver],
          v: nextSeq(w),
          at: now,
          by: a.id,
          n: actorName(a),
        };
        w.t.media[id] = next;
        w.log({
          action: 'media',
          kind: 'media',
          key: id,
          old: cur ? { name: cur.name, n: cur.cur } : { none: true },
          new: { name: next.name, n },
        });
        return mediaView(next, usesOf(w.t, id));
      },
      now,
    );
    await journal(a, 'cms', p.id ? 'media-replace' : 'media-add', id);
    return { item, duplicate: false };
  } catch (e) {
    // yozuv saqlanmasa — yuklangan baytlar ham qolmaydi; eski rasm joyida
    await dropMedia(keys).catch(() => {});
    throw e;
  }
}

const editInput = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('media.edit'),
    id: z.string().max(40),
    v: z.number().int(),
    name: z.string().trim().min(1, 'Rasmga nom bering.').max(80).transform(cleanText),
    cat: z.enum(MEDIA_CATS),
    alt: z.partialRecord(
      z.enum(['uz', 'en', 'ru']),
      z.string().trim().max(200).transform(cleanText),
    ),
  }),
  z.object({
    op: z.literal('media.version'),
    id: z.string().max(40),
    v: z.number().int(),
    n: z.number().int(),
  }),
  z.object({
    op: z.literal('media.archive'),
    id: z.string().max(40),
    v: z.number().int(),
    on: z.boolean(),
  }),
  z.object({ op: z.literal('media.delete'), id: z.string().max(40), v: z.number().int() }),
]);
export async function manageMedia(a: Actor, raw: unknown, now = Date.now()) {
  const p = editInput.parse(raw);
  const access = await requirePerm(a, 'view');
  const perm = p.op === 'media.edit' || p.op === 'media.version' ? 'image' : 'archive';
  check(access.perms.includes(perm), 403, permMessage(perm));
  if (p.op === 'media.delete')
    check(
      !(await inHistory(p.id)),
      409,
      'Bu rasm o‘zgarishlar tarixida bor — uni tiklash mumkin bo‘lishi uchun o‘chirilmaydi. Arxivda qoldiring.',
    );
  const drop: string[] = [];
  const out = await work(
    a,
    (w) => {
      drop.length = 0;
      const m = w.t.media[p.id];
      check(m, 404, 'Rasm kutubxonada topilmadi.');
      if (m.v !== p.v) throw stale();
      const old = { name: m.name, cat: m.cat, status: m.status, n: m.cur };
      const uses = usesOf(w.t, m.id);
      if (p.op === 'media.edit') {
        m.name = p.name;
        m.cat = p.cat;
        m.alt = Object.fromEntries(Object.entries(p.alt).filter(([, s]) => s));
      } else if (p.op === 'media.version') {
        check(
          m.versions.some((x) => x.n === p.n),
          404,
          'Bunday versiya yo‘q.',
        );
        m.cur = p.n;
      } else if (p.op === 'media.archive') {
        check(
          p.on === false || !uses.length,
          409,
          `Rasm ishlatilmoqda: ${uses
            .slice(0, 3)
            .map((x) => x.where)
            .join('; ')}. Avval o‘sha joylarda boshqa rasm qo‘ying.`,
        );
        m.status = p.on ? 'archived' : 'active';
      } else {
        check(m.status === 'archived' && !uses.length, 409, 'Avval rasmni arxivga oling.');
        drop.push(
          ...m.versions.flatMap((x) => [x.key, x.small, x.thumb]),
          ...Object.values(m.renders || {}).flatMap((x) => [x.key, x.small]),
        );
        delete w.t.media[m.id];
        w.log({ action: 'media', kind: 'media', key: m.id, old, new: { none: true } });
        return { item: null };
      }
      m.v = nextSeq(w);
      m.at = now;
      m.by = a.id;
      m.n = actorName(a);
      w.log({
        action: 'media',
        kind: 'media',
        key: m.id,
        old,
        new: { name: m.name, cat: m.cat, status: m.status, n: m.cur },
      });
      return { item: mediaView(m, uses) };
    },
    now,
  );
  await dropMedia(drop).catch(() => {});
  await journal(a, 'cms', p.op, p.id);
  return out;
}
