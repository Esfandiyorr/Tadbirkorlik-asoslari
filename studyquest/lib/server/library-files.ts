import 'server-only';
import { siteGet, siteUpdate } from './site-content';
import { standalone } from './unistay/mode';
import { fileStore } from './unistay/files';
import { filesConfig } from '../../scripts/unistay-files.mjs';

/* 📦 Kutubxona fayllarining bo'laklari qayerda turadi. Asosiy rejim — sayt bazasi (site/libfile/<papka>/<n>, base64).
   Mustaqil rejim (UZCLOUD) — yopiq fayl ombori, papka yoki S3-mos (lib/server/unistay/files.ts): bazada faqat fayl
   id si, baza og'irlashmaydi. */
type Where = { chunks: number; disk?: true };
export const chunkHome = (): 'disk' | 'db' =>
  standalone() && filesConfig().kind !== 'none' ? 'disk' : 'db';
const at = (dir: string, n?: number) => 'libfile/' + dir + (n === undefined ? '' : '/' + n);

export async function saveChunk(dir: string, n: number, bytes: Buffer, f: Where) {
  if (!f.disk) return siteUpdate({ [at(dir, n)]: bytes.toString('base64') });
  const old = await siteGet<string>(at(dir, n));
  const { id } = await fileStore().put({
    body: bytes,
    contentType: 'application/octet-stream',
    purpose: 'library',
  });
  await siteUpdate({ [at(dir, n)]: id });
  if (typeof old === 'string') await fileStore().remove(old);
}
export async function readChunk(dir: string, n: number, f: Where): Promise<Buffer | null> {
  const v = await siteGet<string>(at(dir, n));
  if (typeof v !== 'string') return null;
  if (!f.disk) return Buffer.from(v, 'base64');
  return (await fileStore().get(v))?.body || null;
}
export async function dropChunks(dir: string, f: Where) {
  if (f.disk)
    for (let n = 0; n < f.chunks; n++) {
      const id = await siteGet<string>(at(dir, n));
      if (typeof id === 'string') await fileStore().remove(id);
    }
  await siteUpdate({ [at(dir)]: null });
}
