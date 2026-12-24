import 'server-only';
import sharp from 'sharp';
import type { Actor } from '../types';
import { ApiError } from './auth';
import { portraitsOf as mine, PORTRAIT } from './cabinet-me';
import { openImage } from './media-files';
import { audit } from './unistay/audit';
import { antivirusScan } from './unistay/file-check';
import { fileStore } from './unistay/files';
import { hit, requireNotLimited } from './unistay/sessions';

/* 🖼 Kabinetdagi profil rasmi (faqat mustaqil rejim). Yopiq fayl omborida turadi (files, maqsadi «portrait») va
   faqat egasining seansiga beriladi: reyting, guruh, o'qituvchi yoki administrator uni ko'rmaydi, ochiq havolasi
   yo'q. Fayl turi baytlaridan aniqlanadi va 512×512 WebP'ga qayta yoziladi — EXIF, GPS qolmaydi, asl fayl
   saqlanmaydi. Yangisi qo'yilsa eskisi o'chadi; hisob o'chirilganda ham o'chadi (accounts.ts anonymize). */
const SIDE = 512;

export async function readPortrait(a: Actor) {
  const [row] = await mine(a);
  const f = row && (await fileStore().get(row.id));
  if (!f || f.meta.ownerId !== a.id) throw new ApiError(404, 'Topilmadi.');
  return { id: f.meta.id, type: f.meta.contentType, bytes: f.body };
}

export async function savePortrait(a: Actor, bytes: Buffer): Promise<string> {
  requireNotLimited(['portrait', a.id]);
  hit('portrait', a.id);
  const img = await openImage(bytes, { min: 96 });
  if ((await antivirusScan(bytes)) === 'infected')
    throw new ApiError(415, 'Faylda zararli kod topildi.', 'FILE_REJECTED');
  const body = await sharp(img.bytes)
    .resize({ width: SIDE, height: SIDE, fit: 'cover', withoutEnlargement: false })
    .flatten({ background: '#ffffff' })
    .webp({ quality: 84, effort: 5 })
    .toBuffer();
  const old = await mine(a);
  const f = await fileStore().put({
    body,
    contentType: 'image/webp',
    purpose: PORTRAIT,
    ownerId: a.id,
  });
  for (const x of old) await fileStore().remove(x.id);
  await audit('account.photo_set', a.id);
  return f.id;
}

export async function dropPortrait(a: Actor) {
  const old = await mine(a);
  for (const x of old) await fileStore().remove(x.id);
  if (old.length) await audit('account.photo_removed', a.id);
}
