import 'server-only';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { query } from './db';

/* 📁 Fayllar ombori interfeysi. Mustaqil rejimda — serverdagi yopiq papka (UNISTAY_FILES_DIR, Docker'da alohida
   hajm): fayllar to'g'ridan-to'g'ri havola bilan ochilmaydi, faqat ruxsatni tekshiradigan API orqali beriladi.
   Har fayl uchun files jadvalida egasi, maqsadi, turi, hajmi va SHA-256 yoziladi. Fayl nomi foydalanuvchidan
   olinmaydi (tasodifiy id) — yo'l bilan chiqib ketish (../) imkonsiz. Keyinchalik S3-mos omborga o'tish uchun
   faqat shu interfeysning yangi amaliyoti yoziladi. */

export type StoredFile = {
  id: string;
  ownerId: string | null;
  purpose: string;
  contentType: string;
  size: number;
  sha256: string;
};
export interface FileStore {
  put(input: {
    body: Buffer;
    contentType: string;
    purpose: string;
    ownerId?: string | null;
  }): Promise<StoredFile>;
  get(id: string): Promise<{ meta: StoredFile; body: Buffer } | null>;
  remove(id: string): Promise<void>;
}

const ID = /^[A-Za-z0-9_-]{8,80}$/;
const PURPOSE = /^[a-z][a-z0-9_-]{1,31}$/;
const TYPE = /^[a-z]+\/[a-z0-9.+-]{1,80}$/;
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

type Row = {
  id: string;
  owner_id: string | null;
  purpose: string;
  content_type: string;
  size: string | number;
  sha256: string;
};
const meta = (r: Row): StoredFile => ({
  id: r.id,
  ownerId: r.owner_id,
  purpose: r.purpose,
  contentType: r.content_type,
  size: Number(r.size),
  sha256: r.sha256,
});

export class LocalFileStore implements FileStore {
  constructor(readonly root = process.env.UNISTAY_FILES_DIR || '') {}
  private where(id: string) {
    if (!this.root) throw new Error('UNISTAY_FILES_DIR sozlanmagan');
    if (!ID.test(id)) throw new Error('Fayl id noto‘g‘ri');
    const base = path.resolve(this.root);
    const full = path.resolve(base, id.slice(0, 2), id);
    if (!full.startsWith(base + path.sep)) throw new Error('Fayl yo‘li noto‘g‘ri');
    return full;
  }
  async put(input: {
    body: Buffer;
    contentType: string;
    purpose: string;
    ownerId?: string | null;
  }): Promise<StoredFile> {
    if (!PURPOSE.test(input.purpose)) throw new Error('Fayl maqsadi noto‘g‘ri');
    if (!TYPE.test(input.contentType)) throw new Error('Fayl turi noto‘g‘ri');
    if (input.body.length > MAX_FILE_BYTES) throw new Error('Fayl juda katta');
    const id = crypto.randomBytes(18).toString('base64url');
    const sha256 = crypto.createHash('sha256').update(input.body).digest('hex');
    const full = this.where(id);
    await fs.mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
    const temp = full + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
    await fs.writeFile(temp, input.body, { mode: 0o600, flag: 'wx' });
    await fs.rename(temp, full);
    try {
      await query(
        `insert into files (id, owner_id, purpose, content_type, size, sha256)
         values ($1, $2, $3, $4, $5, $6)`,
        [id, input.ownerId ?? null, input.purpose, input.contentType, input.body.length, sha256],
      );
    } catch (e) {
      await fs.rm(full, { force: true });
      throw e;
    }
    return {
      id,
      ownerId: input.ownerId ?? null,
      purpose: input.purpose,
      contentType: input.contentType,
      size: input.body.length,
      sha256,
    };
  }
  /** Faqat diskka yozish (bazaga qatorni chaqiruvchi o'z tranzaksiyasida qo'shadi — masalan, import). */
  async place(body: Buffer) {
    if (body.length > MAX_FILE_BYTES) throw new Error('Fayl juda katta');
    const id = crypto.randomBytes(18).toString('base64url');
    const full = this.where(id);
    await fs.mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
    const temp = full + '.' + crypto.randomBytes(6).toString('hex') + '.tmp';
    await fs.writeFile(temp, body, { mode: 0o600, flag: 'wx' });
    await fs.rename(temp, full);
    return {
      id,
      size: body.length,
      sha256: crypto.createHash('sha256').update(body).digest('hex'),
    };
  }
  /** Diskdagi faylni o'chirish (bazadagi qator alohida). */
  async discard(id: string) {
    if (!ID.test(id)) return;
    await fs.rm(this.where(id), { force: true });
  }
  async get(id: string) {
    if (!ID.test(id)) return null;
    const [row] = await query<Row>(
      'select id, owner_id, purpose, content_type, size, sha256 from files where id = $1 and deleted_at is null',
      [id],
    );
    if (!row) return null;
    const body = await fs.readFile(this.where(id)).catch(() => null);
    if (!body) return null;
    const m = meta(row);
    // diskdagi fayl o'zgartirilgan bo'lsa — berilmaydi
    if (crypto.createHash('sha256').update(body).digest('hex') !== m.sha256) return null;
    return { meta: m, body };
  }
  async remove(id: string) {
    if (!ID.test(id)) return;
    await query('update files set deleted_at = now() where id = $1 and deleted_at is null', [id]);
    await fs.rm(this.where(id), { force: true });
  }
}

export const fileStore = (): FileStore => new LocalFileStore();
