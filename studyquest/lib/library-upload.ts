'use client';
import { countPages } from './pdf-loader';
import { FILE_TYPES, type BookFile, type FileType, type LibraryAdminView } from './library';

/* ⬆️⬇️ 10: kutubxona fayllarini yuklash (bo'laklab yoki to'g'ridan-to'g'ri R2 ga) va yuklab olish. */
type Request = (url: string, init?: RequestInit) => Promise<Response>;
export type Picked = { file: File; type: FileType; pages?: number };
export type Started = LibraryAdminView & {
  id?: string;
  up?: string;
  chunk?: number;
  chunks?: number;
  put?: string;
};
export const ACCEPT = '.pdf,.pptx,.docx,.xlsx';

/** Tanlangan fayl turi (nomidan) va PDF bo'lsa sahifalar soni. Haqiqiy tarkibini baribir server tekshiradi. */
export async function pickFile(file: File, max: number): Promise<Picked> {
  const ext = file.name.toLowerCase().split('.').pop() as FileType;
  if (!FILE_TYPES.includes(ext))
    throw new Error('PDF, PowerPoint, Word yoki Excel fayl tanlang (.pdf, .pptx, .docx, .xlsx).');
  if (file.size > max) throw new Error(`Fayl ${Math.round(max / 1048576)} MB dan oshmasin.`);
  if (file.size < 100) throw new Error('Fayl bo‘sh.');
  if (ext !== 'pdf') return { file, type: ext };
  const pages = await countPages(file).catch(() => {
    throw new Error('PDF ochilmadi — fayl buzilgan bo‘lishi mumkin.');
  });
  return { file, type: ext, pages };
}
export const uploadInfo = (p: Picked) => ({
  size: p.file.size,
  type: p.type,
  ...(p.pages ? { pages: p.pages } : {}),
});

async function json<T>(r: Response): Promise<T> {
  const v = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(new Error(v.error || v.issues?.[0]?.message || 'Amal bajarilmadi.'), {
      status: r.status,
      code: v.code,
    });
  return v as T;
}
/** Material amali (muqova bilan yoki muqovasiz). */
export async function libraryAct(request: Request, input: unknown, cover?: Blob | null) {
  const body = new FormData();
  body.set('input', JSON.stringify(input));
  if (cover) body.set('file', cover, 'muqova.' + (cover.type.split('/')[1] || 'png'));
  return json<Started>(await request('/api/site/library', { method: 'POST', body }));
}
/** Faylni yuborish va yakunlash. Uzilsa — amaldagi fayl joyida qoladi, qayta yuklash mumkin. */
export async function sendFile(
  request: Request,
  p: Picked,
  begun: Started,
  progress: (percent: number) => void,
): Promise<Started> {
  progress(0);
  if (begun.put)
    await new Promise<void>((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open('PUT', begun.put!);
      x.setRequestHeader('Content-Type', 'application/octet-stream');
      x.upload.onprogress = (e) =>
        e.lengthComputable && progress(Math.round((e.loaded / e.total) * 100));
      x.onload = () =>
        x.status >= 200 && x.status < 300
          ? resolve()
          : reject(
              new Error('Fayl omborga yuklanmadi (' + x.status + '). CORS sozlamasini tekshiring.'),
            );
      x.onerror = () => reject(new Error('Fayl omborga yuklanmadi. Internetni tekshiring.'));
      x.send(p.file);
    });
  else
    for (let n = 0; n < (begun.chunks || 0); n++) {
      const part = new FormData();
      part.set('book', begun.id!);
      part.set('n', String(n));
      part.set('up', begun.up || '');
      part.set('chunk', p.file.slice(n * begun.chunk!, (n + 1) * begun.chunk!), 'part.bin');
      await json(await request('/api/site/library', { method: 'POST', body: part }));
      progress(Math.round(((n + 1) / begun.chunks!) * 100));
    }
  return libraryAct(request, { op: 'finish', id: begun.id });
}

/** Faylni qurilmaga saqlash. Ruxsatni server har bo'lakda tekshiradi. */
export async function downloadFile(
  request: Request,
  item: { id: string; h: string; file?: BookFile },
  progress: (percent: number) => void,
) {
  const f = item.file!;
  const base = '/api/site/library?dl=1&book=' + encodeURIComponent(item.id);
  const save = (href: string) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = item.h.replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.' + (f.type || 'pdf');
    a.rel = 'noopener';
    document.body.append(a);
    a.click();
    a.remove();
  };
  progress(0);
  if (f.store === 'r2')
    return save((await json<{ url: string }>(await request(base + '&url=1'))).url);
  const parts: ArrayBuffer[] = [];
  for (let n = 0; n < f.chunks; n++) {
    const r = await request(`${base}&n=${n}&v=${encodeURIComponent(f.v)}`);
    if (!r.ok) await json(r);
    parts.push(await r.arrayBuffer());
    progress(Math.round(((n + 1) / f.chunks) * 100));
  }
  const url = URL.createObjectURL(new Blob(parts, { type: 'application/octet-stream' }));
  save(url);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
