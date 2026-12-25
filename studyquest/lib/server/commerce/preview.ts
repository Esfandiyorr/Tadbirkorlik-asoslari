import 'server-only';
import { ApiError } from '../auth';
import { MARK_TILE } from './preview-mark';

/* 🖼 16.1-1: tayyor ishning himoyalangan namunasi. Tanlangan sahifalar serverning o'zida kichraytirilgan rasmga
   aylantiriladi va «UniStay · Namuna» belgisi rasmning o'ziga bosiladi. Asl fayl, uning manzili va qolgan
   sahifalar bu yerdan chiqmaydi: xato bo'lsa namuna umuman yaratilmaydi (asl fayl o'rniga yuborilmaydi).
   PDF alohida oqimda (worker) va vaqt/xotira chegarasi bilan ochiladi — buzuq fayl saytni to'xtata olmaydi. */
export const PREVIEW_W = 640;
export const PREVIEW_H = 960;
export const PREVIEW_MAX = 5;
const TIMEOUT = 25_000;
export type PreviewPage = { bytes: Buffer; w: number; h: number; from: string };
export const NO_PREVIEW =
  'Bu fayldan namuna yasab bo‘lmadi. Namunani alohida yuklang: PDF yoki rasm (JPG, PNG, WEBP).';
export const noPreview = (message = NO_PREVIEW) => new ApiError(409, message, 'SAMPLE');

/* Worker matni: Next yig'ishida alohida fayl kerak bo'lmasligi uchun shu yerda. Kutubxona ish papkasidagi
   node_modules dan olinadi (next.config.ts → outputFileTracingIncludes). */
const RENDER = `
const { parentPort, workerData } = require('node:worker_threads');
(async () => {
  const { PDFiumLibrary } = require('@hyzyla/pdfium');
  const lib = await PDFiumLibrary.init();
  const doc = await lib.loadDocument(workerData.bytes);
  const total = doc.getPageCount();
  const pick = (workerData.pages.length ? workerData.pages : workerData.first(total)).filter((n) => n >= 1 && n <= total);
  const out = [];
  for (const n of pick.slice(0, workerData.max)) {
    const page = doc.getPage(n - 1);
    const { originalWidth: w, originalHeight: h } = page.getOriginalSize();
    if (!(w > 0 && h > 0) || w / h > 12 || h / w > 12) throw new Error('size');
    const scale = Math.min(workerData.w / w, workerData.h / h);
    const r = await page.render({ scale, colorSpace: 'RGBA' });
    out.push({ n, w: r.width, h: r.height, data: r.data });
    page.close();
  }
  parentPort.postMessage({ total, out });
})().catch((e) => { parentPort.postMessage({ error: String(e && e.message || e).slice(0, 80) }); });
`.replace(
  'workerData.first(total)',
  // tanlanmagan bo'lsa: boshidan uchdan biri, ko'pi bilan 3 sahifa
  'Array.from({ length: Math.min(3, Math.max(1, Math.ceil(total / 3))) }, (_, i) => i + 1)',
);
type Raw = { n: number; w: number; h: number; data: Uint8Array };
async function pdfPages(bytes: Buffer, pages: number[], max: number) {
  // «new Worker(fayl)» emas: yig'uvchi (Turbopack) uni alohida qism deb izlamasin
  const { Worker } = process.getBuiltinModule('node:worker_threads');
  const worker = new Worker(RENDER, {
    eval: true,
    workerData: { bytes: new Uint8Array(bytes), pages, max, w: PREVIEW_W, h: PREVIEW_H },
    resourceLimits: { maxOldGenerationSizeMb: 384 },
    env: {},
    execArgv: [],
  });
  try {
    return await new Promise<{ total: number; out: Raw[] }>((yes, no) => {
      const timer = setTimeout(() => no(new Error('timeout')), TIMEOUT);
      worker.once('message', (m: { total?: number; out?: Raw[]; error?: string }) => {
        clearTimeout(timer);
        if (m.error || !m.out) no(new Error(m.error || 'empty'));
        else yes({ total: m.total!, out: m.out });
      });
      worker.once('error', (e) => {
        clearTimeout(timer);
        no(e);
      });
    });
  } finally {
    await worker.terminate().catch(() => {});
  }
}

let mark: Buffer | undefined;
/** Kichraytirish, belgini bosish va qayta siqish: natijada faqat piksellar qoladi (yashirin ma'lumotsiz). */
async function stamp(input: Buffer, raw?: { width: number; height: number; channels: 4 }) {
  const { default: sharp } = await import('sharp');
  const { data, info } = await sharp(input, {
    ...(raw ? { raw } : {}),
    limitInputPixels: 80_000_000,
    failOn: 'error',
  })
    .rotate()
    .flatten({ background: '#ffffff' })
    .resize({ width: PREVIEW_W, height: PREVIEW_H, fit: 'inside', withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  // belgi plitkasi rasmdan katta bo'lsa kesiladi: juda kichik rasmga ham albatta tushadi
  mark ??= Buffer.from(MARK_TILE, 'base64');
  const tile = await sharp({
    create: {
      width: info.width,
      height: info.height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: await fitTile(sharp, mark, info.width, info.height), tile: true }])
    .png()
    .toBuffer();
  const bytes = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 3 },
  })
    .composite([{ input: tile }])
    .webp({ quality: 62 })
    .toBuffer();
  return { bytes, w: info.width, h: info.height };
}
async function fitTile(sharp: typeof import('sharp').default, tile: Buffer, w: number, h: number) {
  const m = await sharp(tile).metadata();
  if (m.width! <= w && m.height! <= h) return tile;
  return sharp(tile).resize({ width: w, height: h, fit: 'inside' }).png().toBuffer();
}

const IMAGES = ['png', 'jpg', 'jpeg', 'webp'];
export const canPreview = (ext: string) => ext === 'pdf' || IMAGES.includes(ext);
/** Fayllardan namuna sahifalari. pages — PDF'da tanlangan sahifalar (1 dan). Hech biri yaramasa — SAMPLE xatosi. */
export async function buildPreview(
  files: { name: string; ext: string; bytes: () => Promise<Buffer> }[],
  pages: number[] = [],
): Promise<{ pages: PreviewPage[]; total: number }> {
  const out: PreviewPage[] = [];
  let total = 0;
  for (const f of files.filter((x) => canPreview(x.ext))) {
    if (out.length >= PREVIEW_MAX) break;
    try {
      const bytes = await f.bytes();
      if (f.ext === 'pdf') {
        const r = await pdfPages(bytes, pages, PREVIEW_MAX - out.length);
        total += r.total;
        for (const p of r.out)
          out.push({
            ...(await stamp(Buffer.from(p.data), { width: p.w, height: p.h, channels: 4 })),
            from: `${f.name} · ${p.n}`,
          });
      } else {
        total++;
        out.push({ ...(await stamp(bytes)), from: f.name });
      }
    } catch {
      // bitta fayl ochilmasa — qolganlaridan yasaladi; hech biri bo'lmasa pastda aniq xato
    }
  }
  if (!out.length) throw noPreview();
  return { pages: out, total: Math.max(total, out.length) };
}
