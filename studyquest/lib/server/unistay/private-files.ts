import 'server-only';
import type { Actor } from '../../types';
import { ApiError, check } from '../auth';
import { notFound, permit, requireUser } from './access';
import { audit } from './audit';
import { query } from './db';
import { antivirusScan, FileRejected, inspectFile } from './file-check';
import { fileStore } from './files';
import { sign, verifySignature } from './secret-box';

/* 📁 Shaxsiy fayllar (yopiq ombor). Yuklash: tur baytlardan aniqlanadi, hajm ≤ 10 MB, xavfli belgilar va (sozlangan
   bo'lsa) antivirus. Ochish: faqat 5 daqiqalik imzolangan havola orqali va faqat havolani olgan foydalanuvchi uchun
   (havola boshqa hisobda ishlamaydi). Kim ocha oladi: egasi; o'qituvchi — o'z guruhi talabasining fayli; admin. */

export const LINK_SECONDS = 300;
export const PURPOSES = ['document', 'homework'] as const;

export async function uploadFile(a: Actor, body: Buffer, purpose: (typeof PURPOSES)[number]) {
  permit(a, 'files', 'create');
  let sniffed;
  try {
    sniffed = inspectFile(body);
    if ((await antivirusScan(body)) === 'infected')
      throw new FileRejected('Faylda zararli kod topildi.');
  } catch (e) {
    if (e instanceof FileRejected) {
      await audit('files.rejected', a.id);
      throw new ApiError(415, e.message, 'FILE_REJECTED');
    }
    throw e;
  }
  const count = await query<{ n: string }>(
    'select count(*) as n from files where owner_id = $1 and purpose = any($2) and deleted_at is null',
    [a.id, PURPOSES],
  );
  check(Number(count[0]?.n || 0) < 200, 409, 'Fayllar soni chegarasiga yetdi (200).');
  const f = await fileStore().put({
    body,
    contentType: sniffed.type,
    purpose,
    ownerId: a.id,
  });
  await audit('files.uploaded', a.id, f.id);
  return { id: f.id, type: f.contentType, size: f.size, purpose: f.purpose, ext: sniffed.ext };
}

export async function myFiles(a: Actor) {
  permit(a, 'files', 'read');
  const rows = await query<{
    id: string;
    purpose: string;
    content_type: string;
    size: string;
    created_at: Date;
  }>(
    `select id, purpose, content_type, size, created_at from files
      where owner_id = $1 and purpose = any($2) and deleted_at is null
      order by created_at desc limit 200`,
    [a.id, PURPOSES],
  );
  return rows.map((r) => ({
    id: r.id,
    purpose: r.purpose,
    type: r.content_type,
    size: Number(r.size),
    createdAt: new Date(r.created_at).getTime(),
  }));
}

/** Faylga yetib bo'ladimi: egasi orqali qamrov tekshiriladi. Yo'q yoki ruxsat yo'q — bir xil 404. */
async function reachFile(a: Actor, fileId: string) {
  // faqat shu bo'limda yuklangan fayllar: profil rasmi, to'lov cheki va ariza hujjati bu yerdan ochilmaydi —
  // har birining o'z yo'li va o'z ruxsati bor (portrait.ts, commerce/)
  const [f] = await query<{ owner_id: string | null }>(
    `select owner_id from files where id = $1 and purpose = any($2) and deleted_at is null`,
    [fileId, PURPOSES],
  );
  if (!f?.owner_id) throw notFound();
  if (f.owner_id !== a.id) await requireUser(a, f.owner_id, 'files', 'read');
  else permit(a, 'files', 'read');
  return f.owner_id;
}

export async function fileLink(a: Actor, fileId: string) {
  const owner = await reachFile(a, fileId);
  const exp = Math.floor(Date.now() / 1000) + LINK_SECONDS;
  const sig = sign('file', fileId + '.' + exp + '.' + a.id);
  if (owner !== a.id) await audit('files.link', a.id, fileId);
  return {
    url: '/api/files/' + encodeURIComponent(fileId) + '?exp=' + exp + '&sig=' + sig,
    expiresAt: exp * 1000,
  };
}

/** Imzolangan havola bo'yicha fayl: muddati o'tgan, imzo noto'g'ri yoki boshqa foydalanuvchi — 404. */
export async function openSigned(a: Actor, fileId: string, exp: string, sig: string) {
  const e = Number(exp);
  if (!Number.isInteger(e) || e < Date.now() / 1000 || !sig) throw notFound();
  if (!verifySignature('file', fileId + '.' + e + '.' + a.id, sig)) throw notFound();
  await reachFile(a, fileId); // ruxsat havola berilgandan keyin olib qo'yilgan bo'lishi mumkin
  const f = await fileStore().get(fileId);
  if (!f) throw notFound();
  return f;
}

export async function deleteFile(a: Actor, fileId: string) {
  const [f] = await query<{ owner_id: string | null }>(
    `select owner_id from files where id = $1 and purpose = any($2) and deleted_at is null`,
    [fileId, PURPOSES],
  );
  const scope = permit(a, 'files', 'delete');
  if (!f || (scope !== 'all' && f.owner_id !== a.id)) throw notFound();
  await fileStore().remove(fileId);
  await audit('files.deleted', a.id, fileId);
}
