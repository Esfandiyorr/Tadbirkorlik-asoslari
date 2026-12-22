import 'server-only';
import { AwsClient } from 'aws4fetch';

/* ☁️ Cloudflare R2 — kutubxona kitoblari (PDF) uchun fayl ombori. S3 bilan bir xil API.
   Sozlash (Vercel → Settings → Environment Variables):
     R2_ACCOUNT_ID         — Cloudflare hisob raqami (R2 sahifasining o'ng tomonida)
     R2_ACCESS_KEY_ID      — R2 API token: Access Key ID
     R2_SECRET_ACCESS_KEY  — R2 API token: Secret Access Key
     R2_BUCKET             — bucket nomi (masalan, unistay-books)
     R2_ENDPOINT           — ixtiyoriy (sinov uchun boshqa S3 manzili)
   Bucket ochiq emas: kitob qisqa muddatli imzolangan havola orqali yuklanadi va o'qiladi (💎 kitob himoyasi shu).
   Bucket CORS qoidasi sayt manzilidan GET, PUT va HEAD ga ruxsat berishi kerak. */

export type R2 = {
  /** imzolangan havola: brauzer faylni to'g'ridan-to'g'ri yuklaydi (PUT) yoki o'qiydi (GET) */
  presign: (
    method: 'GET' | 'PUT',
    key: string,
    now?: number,
    /** shu nom bilan fayl sifatida yuklab olinadi */
    download?: string,
  ) => Promise<string>;
  head: (key: string) => Promise<{ size: number } | null>;
  /** faylning boshidagi baytlar (turi PDF ekanini tekshirish uchun) */
  firstBytes: (key: string, n: number) => Promise<Buffer | null>;
  /** faylning bir qismi [from, to) — tarkibini bo'laklab tekshirish uchun */
  range: (key: string, from: number, to: number) => Promise<Buffer>;
  remove: (key: string) => Promise<void>;
};

export function r2Configured() {
  const e = process.env;
  return !!(
    e.R2_ACCESS_KEY_ID &&
    e.R2_SECRET_ACCESS_KEY &&
    e.R2_BUCKET &&
    (e.R2_ACCOUNT_ID || e.R2_ENDPOINT)
  );
}

/** Havola soat boshiga bog'lanadi — bir soat ichida bir xil, brauzer kitobni qayta yuklamaydi. */
const HOUR = 3600000;
const amzDate = (t: number) => new Date(t).toISOString().replace(/[:-]|\.\d{3}/g, '');

export function r2(): R2 | null {
  if (!r2Configured()) return null;
  const e = process.env;
  const endpoint = (e.R2_ENDPOINT || `https://${e.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`).replace(
    /\/+$/,
    '',
  );
  const client = new AwsClient({
    accessKeyId: e.R2_ACCESS_KEY_ID!,
    secretAccessKey: e.R2_SECRET_ACCESS_KEY!,
    service: 's3',
    region: 'auto',
  });
  const url = (key: string) =>
    `${endpoint}/${encodeURIComponent(e.R2_BUCKET!)}/${key.split('/').map(encodeURIComponent).join('/')}`;
  return {
    async presign(method, key, now = Date.now(), download) {
      const u = new URL(url(key));
      // o'qish havolasi 2 soat, yuklash havolasi 1 soat amal qiladi
      u.searchParams.set('X-Amz-Expires', method === 'GET' ? '7200' : '3600');
      if (download)
        u.searchParams.set(
          'response-content-disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(download)}`,
        );
      const signed = await client.sign(new Request(u.toString(), { method }), {
        aws: {
          signQuery: true,
          ...(method === 'GET' ? { datetime: amzDate(Math.floor(now / HOUR) * HOUR) } : {}),
        },
      });
      return signed.url;
    },
    async head(key) {
      const r = await client.fetch(url(key), { method: 'HEAD' });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('R2: ' + r.status);
      return { size: Number(r.headers.get('content-length')) || 0 };
    },
    async firstBytes(key, n) {
      const r = await client.fetch(url(key), { headers: { Range: `bytes=0-${n - 1}` } });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('R2: ' + r.status);
      return Buffer.from(await r.arrayBuffer()).subarray(0, n);
    },
    async range(key, from, to) {
      const r = await client.fetch(url(key), { headers: { Range: `bytes=${from}-${to - 1}` } });
      if (!r.ok) throw new Error('R2: ' + r.status);
      return Buffer.from(await r.arrayBuffer());
    },
    async remove(key) {
      const r = await client.fetch(url(key), { method: 'DELETE' });
      if (!r.ok && r.status !== 404) throw new Error('R2: ' + r.status);
    },
  };
}
