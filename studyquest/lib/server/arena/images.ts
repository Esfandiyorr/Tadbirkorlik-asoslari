import 'server-only';
import crypto from 'node:crypto';
import sharp from 'sharp';
import type { Actor } from '../../types';
import { ARENA_IMG, BANK } from '../../arena/bank';
import { ApiError, check } from '../auth';
import { openImage } from '../media-files';
import { siteGet, siteUpdate } from '../site-content';
import { query } from '../unistay/db';
import { antivirusScan } from '../unistay/file-check';
import { fileStore } from '../unistay/files';
import { standalone } from '../unistay/mode';
import { hit, requireNotLimited } from '../unistay/sessions';
import { arenaStore, keyOf, type QSetRec } from './store';

/* 🖼 Blanka muqovasi va savol rasmlari. Fayl turi baytlaridan aniqlanadi, rasm qayta yoziladi (WebP): EXIF va GPS
   qolmaydi, asl fayl saqlanmaydi, SVG va HTML qabul qilinmaydi. Mustaqil rejimda — yopiq fayllar ombori (files,
   purpose = 'arena'), demo va sinovda — xotira. Rasm faqat kirgan odamga beriladi (app/api/arena/rasm/[key]).
   Hisob o'chirilganda egasining rasmlari ham o'chadi (accounts.ts: anonymize). */
const PURPOSE = 'arena';
const SIDE = 1280;
/** Yuklangan, lekin blankaga qo'yilmagan rasm shuncha vaqtdan keyin o'chiriladi. */
const ORPHAN_MS = 24 * 3_600_000;
type Img = { id: string; at: number };
const dir = (uid: string) => 'arenaLive/img/' + keyOf(uid);

async function ownImages(uid: string): Promise<Img[]> {
  if (standalone()) {
    const rows = await query<{ id: string; created_at: Date }>(
      'select id, created_at from files where owner_id = $1 and purpose = $2 and deleted_at is null',
      [uid, PURPOSE],
    );
    return rows.map((r) => ({ id: r.id, at: r.created_at.getTime() }));
  }
  const all = (await siteGet<Record<string, number>>(dir(uid))) || {};
  return Object.entries(all).map(([id, at]) => ({ id, at }));
}
async function remove(uid: string, ids: string[]) {
  for (const id of ids)
    if (standalone()) await fileStore().remove(id);
    else await siteUpdate({ [dir(uid) + '/' + id]: null, ['arenaLive/pic/' + id]: null });
}
export const picsOf = (s: Pick<QSetRec, 'cover' | 'qs'>) =>
  [s.cover, ...s.qs.map((q) => q.img)].filter((x): x is string => !!x);

/** Blankadagi rasmlar shu odamniki bo'lsin: boshqa faylning id sini yozib, uni ochib bo'lmaydi. */
export async function requireOwnPics(a: Actor, keys: string[]) {
  if (!keys.length) return;
  const own = new Set((await ownImages(a.id)).map((x) => x.id));
  check(
    keys.every((k) => own.has(k)),
    400,
    'Rasm topilmadi — uni qayta yuklang.',
  );
}

/** Endi hech qayerda turmagan rasmlarni o'chirish: boshqa blankasida ham, birorta xonada ham yo'q bo'lsa. */
export async function dropUnused(a: Actor, keys: string[]) {
  if (!keys.length) return;
  const store = await arenaStore();
  const own = new Set((await ownImages(a.id)).map((x) => x.id));
  const busy = new Set([
    ...(await store.sets(a.id)).flatMap(picsOf),
    ...(await store.picsInRooms(keys)),
  ]);
  await remove(
    a.id,
    keys.filter((k) => own.has(k) && !busy.has(k)),
  );
}

export async function putArenaImage(a: Actor, bytes: Buffer, now = Date.now()): Promise<string> {
  requireNotLimited(['arenaImage', a.id]);
  hit('arenaImage', a.id);
  const img = await openImage(bytes, { min: 40 });
  if (standalone() && (await antivirusScan(bytes)) === 'infected')
    throw new ApiError(415, 'Faylda zararli kod topildi.', 'FILE_REJECTED');
  let mine = await ownImages(a.id);
  const old = mine.filter((x) => now - x.at > ORPHAN_MS).map((x) => x.id);
  if (old.length) {
    await dropUnused(a, old);
    mine = await ownImages(a.id);
  }
  check(
    mine.length < BANK.maxImages,
    409,
    `Rasmlar soni chegarasi — ${BANK.maxImages} ta. Keraksiz blankani o‘chiring.`,
  );
  const body = await sharp(img.bytes)
    .resize({ width: SIDE, height: SIDE, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82, effort: 4 })
    .toBuffer();
  if (standalone())
    return (
      await fileStore().put({ body, contentType: 'image/webp', purpose: PURPOSE, ownerId: a.id })
    ).id;
  const id = crypto.randomBytes(18).toString('base64url');
  await siteUpdate({
    [dir(a.id) + '/' + id]: now,
    ['arenaLive/pic/' + id]: body.toString('base64'),
  });
  return id;
}

export async function readArenaImage(key: string): Promise<Buffer | null> {
  if (!ARENA_IMG.test(key)) return null;
  if (standalone()) {
    const f = await fileStore().get(key);
    return f && f.meta.purpose === PURPOSE ? f.body : null;
  }
  const b = await siteGet<string>('arenaLive/pic/' + key);
  return b ? Buffer.from(b, 'base64') : null;
}
