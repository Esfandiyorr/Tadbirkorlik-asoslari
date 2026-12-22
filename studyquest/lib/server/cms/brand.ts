import 'server-only';
import sharp from 'sharp';
import { ANY, type LiveImage } from '../../cms/types';
import { defaultText, textDef } from '../../cms/registry';
import { MEDIA_KEY } from '../../illustrations';
import { readMedia } from '../media-files';
import { currentLive } from './live';

/* 🏷 10.1: brend elementlari — brauzer belgisi, telefon ilovasi belgilari va ilova manifesti. Belgi rasmi
   kutubxonadagi nashr qilingan faylning kaliti bilan so'raladi: yangi belgi — yangi manzil, shuning uchun brauzer va
   telefon keshi o'zi yangilanadi. Faqat nashr qilingan kalitlar xizmat qiladi (ixtiyoriy fayl aylantirilmaydi). */
export const ICON_SIZES = [32, 180, 192, 512] as const;
const keyOf = (img: LiveImage | undefined) => {
  const k = img?.src.replace('/api/site/img/', '') || '';
  return MEDIA_KEY.test(k) ? k : '';
};
export async function brandNow() {
  const live = await currentLive();
  if (live.mode !== 'all') return null;
  const l = live.layers[ANY];
  const text = (key: string) => l?.texts.uz?.[key] ?? defaultText(textDef(key)!, 'uz')!;
  return {
    name: text('brand.name'),
    description: text('brand.description'),
    app: keyOf(l?.images['brand.pwa']),
    icon: keyOf(l?.images['brand.favicon']),
  };
}
const memo = new Map<string, Buffer>();
/** PNG belgi: maskable — chetlarida bo'sh joy bilan (Android doira yoki kvadrat qilib qirqadi). */
export async function brandIcon(key: string, size: number, maskable: boolean) {
  const b = await brandNow();
  if (!key || !b || (key !== b.app && key !== b.icon)) return null;
  const id = [key, size, maskable].join('|');
  const ready = memo.get(id);
  if (ready) return ready;
  const file = await readMedia(key);
  if (!file) return null;
  const inner = maskable ? Math.round(size * 0.8) : size;
  const art = await sharp(file.bytes)
    .resize(inner, inner, { fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .png()
    .toBuffer();
  const pad = Math.floor((size - inner) / 2);
  const out = maskable
    ? await sharp({
        create: { width: size, height: size, channels: 4, background: '#ffffff' },
      })
        .composite([{ input: art, left: pad, top: pad }])
        .png()
        .toBuffer()
    : art;
  if (memo.size > 24) memo.clear();
  memo.set(id, out);
  return out;
}
