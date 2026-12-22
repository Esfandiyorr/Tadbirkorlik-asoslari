import 'server-only';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { z } from 'zod';
import { ApiError, check } from './auth';
import { siteGet, siteUpdate } from './site-content';
import { standalone } from './unistay/mode';
import { fileStore } from './unistay/files';
import { MEDIA_KEY } from '../illustrations';

/* 📁 Rasm fayllari: tekshirish, tayyorlash va saqlash — dizayn rasmlari (07) va kontent kutubxonasi (10.1) uchun
   umumiy. Fayl turi baytlaridan aniqlanadi, sharp bilan ochib ko'riladi va WebP'ga qayta yoziladi: EXIF, GPS va
   boshqa metama'lumot qolmaydi, shaffof fon saqlanadi. SVG va HTML qabul qilinmaydi. Boshqa omborga (S3-mos)
   o'tish — fileStore() sozlamasida (lib/server/unistay/files.ts). */
export const MAX_UPLOAD = 4 * 1024 * 1024;

export async function putMedia(bytes: Buffer): Promise<string> {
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
export async function dropMedia(keys: string[]) {
  for (const key of keys.filter((k) => MEDIA_KEY.test(k))) {
    if (standalone()) await fileStore().remove(key.slice(3));
    else await siteUpdate({ ['blob/' + key]: null });
  }
}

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

export type OpenImage = { bytes: Buffer; w: number; h: number };
/** Tekshirilgan, to'g'ri burilgan va qirqilgan rasm. turn — qo'shimcha burish (90, 180, 270), qirqishdan oldin. */
export async function openImage(
  bytes: Buffer,
  { crop, min = 16, turn = 0 }: { crop?: Crop | null; min?: number; turn?: number } = {},
): Promise<OpenImage> {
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
  const turned = (meta.orientation || 1) >= 5 !== (turn % 180 !== 0);
  const W = (turned ? meta.height : meta.width) || 0,
    H = (turned ? meta.width : meta.height) || 0;
  check(W <= 8000 && H <= 8000, 400, 'Rasm 8000 px dan katta bo‘lmasin.');
  let pipe = open().rotate();
  let w = W,
    h = H;
  try {
    if (turn) pipe = sharp(await pipe.toBuffer()).rotate(turn);
    if (crop) {
      check(
        crop.x + crop.w <= W && crop.y + crop.h <= H,
        400,
        'Qirqish chegarasi rasmdan tashqarida.',
      );
      // burishdan keyin qirqish uchun oraliq nusxa kerak (sharp amallarni o'z tartibida bajaradi)
      pipe = (turn ? sharp(await pipe.toBuffer()) : pipe).extract({
        left: crop.x,
        top: crop.y,
        width: crop.w,
        height: crop.h,
      });
      w = crop.w;
      h = crop.h;
    }
    check(
      w >= min && h >= Math.round(min / 3),
      400,
      `Rasm juda kichik: eni kamida ${min} px bo‘lsin.`,
    );
    return { bytes: await pipe.toBuffer(), w, h };
  } catch (e) {
    if (e instanceof ApiError) throw e;
    return check(false, 400, 'Rasmni qayta ishlab bo‘lmadi — boshqa fayl tanlang.') as never;
  }
}
/** WebP nusxalar: asosiy, kichik ekran va 160 px. Kichik rasm kattalashtirilmaydi. */
export async function makeImage(
  img: OpenImage,
  { main, small, quality = 82 }: { main: number; small: number; quality?: number },
) {
  try {
    const make = (width: number) =>
      sharp(img.bytes)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality, alphaQuality: 90, effort: 5 })
        .toBuffer({ resolveWithObject: true });
    const [a, b, c] = await Promise.all([make(main), make(small), make(160)]);
    return {
      main: a.data,
      small: b.data,
      thumb: c.data,
      w: a.info.width,
      h: a.info.height,
      smallW: b.info.width,
    };
  } catch {
    return check(false, 400, 'Rasmni qayta ishlab bo‘lmadi — boshqa fayl tanlang.') as never;
  }
}
