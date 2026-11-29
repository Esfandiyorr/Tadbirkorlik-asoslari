import 'server-only';
import { randomUUID } from 'node:crypto';
import { visualPath } from '../site-visuals';
import { z } from 'zod';
import type { Actor } from '../types';
import { LIBRARY_CATALOG } from '../library-catalog';
import { LIBRARY_KINDS, LIBRARY_LANGUAGES, type LibraryItem } from '../library';
import { administrator, check } from './auth';
import { imageUrl, siteImageRemoval, siteGet, siteUpdate, storeBlob } from './site-content';

/* Administrator qo‘shgan manbalar site/library/<id> da, muqovalar site/blob/lb-<id> da saqlanadi.
   Tayyor katalog manbasi o‘chirilsa, shu ID ga { hidden: true } yoziladi. */

type Stored = Omit<LibraryItem, 'id' | 'img' | 'locked' | 'pdf' | 'textEdition' | 'popular'> & {
  img?: string;
};
type CatalogEntry = Stored | { hidden: true };
const ID = /^[a-z0-9-]{2,40}$/;
const MAX = 300;

export async function readLibrary(premium: boolean): Promise<LibraryItem[]> {
  const raw = (await siteGet<Record<string, CatalogEntry>>('library')) || {};
  const custom = Object.entries(raw)
    .filter((entry): entry is [string, Stored] => {
      const [id, v] = entry;
      return !!(
        ID.test(id) &&
        v &&
        typeof v === 'object' &&
        'h' in v &&
        typeof v.h === 'string' &&
        v.h &&
        LIBRARY_KINDS.includes(v.kind)
      );
    })
    .sort(([, a], [, b]) => (b.at || 0) - (a.at || 0))
    .slice(0, MAX)
    .map(([id, v]) => {
      const locked = !!v.pro && !premium;
      return {
        id,
        kind: v.kind,
        h: v.h,
        at: v.at,
        ...(v.a ? { a: v.a } : {}),
        ...(v.t ? { t: v.t } : {}),
        ...(v.language && LIBRARY_LANGUAGES.includes(v.language) ? { language: v.language } : {}),
        ...(v.link && !locked ? { link: v.link } : {}),
        ...(v.img ? { img: imageUrl('lb-' + id, v.img) } : {}),
        ...(v.pro ? { pro: true } : {}),
        ...(locked ? { locked: true } : {}),
      };
    });
  const catalog = LIBRARY_CATALOG.filter((book) => !Object.hasOwn(raw, book.id));
  return [...custom, ...catalog];
}

const link = z
  .string()
  .trim()
  .max(500)
  .regex(/^https:\/\/[^\s]+$/, 'Havola https:// bilan boshlansin.');
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('add'),
      kind: z.enum(LIBRARY_KINDS),
      h: z.string().trim().min(2).max(120),
      a: z.string().trim().max(100).optional(),
      t: z.string().trim().max(600).optional(),
      link,
      language: z.enum(LIBRARY_LANGUAGES).optional(),
      pro: z.boolean().optional(),
    })
    .strict(),
  z.object({ op: z.literal('remove'), id: z.string().regex(ID) }).strict(),
]);

/** Administrator: manba qo'shish (ixtiyoriy muqova bilan) yoki o'chirish. Yangilangan ro'yxatni qaytaradi. */
export async function manageLibraryItems(a: Actor, raw: unknown, cover?: Buffer, now = Date.now()) {
  administrator(a);
  const v = input.parse(raw);
  if (v.op === 'remove') {
    await siteUpdate({
      ['library/' + v.id]: LIBRARY_CATALOG.some((book) => book.id === v.id)
        ? { hidden: true }
        : null,
      ['blob/lb-' + v.id]: null,
      ...siteImageRemoval(visualPath('library-items', v.id)),
    });
    return { items: await readLibrary(true) };
  }
  const stored = (await siteGet<Record<string, CatalogEntry>>('library')) || {};
  const customCount = Object.values(stored).filter(
    (entry) => entry && typeof entry === 'object' && 'h' in entry,
  ).length;
  check(customCount < MAX, 409, 'Kutubxona to‘ldi: avval eskilarini o‘chiring.');
  const id = now.toString(36) + '-' + randomUUID().slice(0, 8);
  // muqova avval saqlanadi — yaroqsiz rasm bo'lsa manba ham yozilmaydi
  const saved = cover ? await storeBlob('lb-' + id, cover, now) : null;
  const item: Stored = {
    kind: v.kind,
    h: v.h,
    link: v.link,
    at: now,
    ...(v.a ? { a: v.a } : {}),
    ...(v.t ? { t: v.t } : {}),
    ...(v.language ? { language: v.language } : {}),
    ...(v.pro ? { pro: true } : {}),
    ...(saved ? { img: saved.v } : {}),
  };
  await siteUpdate({ ['library/' + id]: item });
  return { id, items: await readLibrary(true) };
}
