import 'server-only';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, ApiError, check } from './auth';
import { legacyDb } from './repository';
import { siteGet, siteTransaction, siteUpdate } from './site-content';
import { sameStudentName } from './shared-login';
import { studentPasswordMatches } from './student-password';

/* 🔗 Google hisobini eski talaba profiliga ulash. Talaba Google orqali kirib «Talabamisiz? → Ha» deydi, ism-familiyasi
   va hozirgi paroli (hali qo'ymagan bo'lsa — 1111) bilan profil o'ziniki ekanini tasdiqlaydi. Shundan keyin har safar
   Google bilan kirganda server shu brauzerni o'sha profilning egasi qilib qo'yadi (owners/<id>/<anonim> = "google:…") —
   ballar, guruh va darslar eski profilda davom etadi. Ism-familiya va parol bilan kirish ham ishlayveradi.
   · site/googleLinks/<google uid> = {id, at};  site/googleLinkOf/<talaba id> = {uid, at}  (faqat server o'qiydi)
   · Parol taxmin qilinmasin: bitta Google hisobi 15 daqiqada 5 marta xato qilsa — kutadi. */

type Read = (path: string) => Promise<any>;
type Write = (patch: Record<string, unknown>) => Promise<unknown>;
const readDefault: Read = async (path) => (await legacyDb().ref(path).get()).val();
const writeDefault: Write = async (patch) => legacyDb().ref().update(patch);
const ID = /^[A-Za-z0-9_-]{1,100}$/;
const key = (uid: string) => uid.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 128);
const TRIES = 5;
const WINDOW = 15 * 60000;

export type GoogleIdentity = { uid: string; email?: string };
export type LinkedStudent = { id: string; name: string; surname: string; group: string };
type Link = { id: string; at: number };

function summary(id: string, s: any): LinkedStudent {
  return { id, name: String(s.name), surname: String(s.surname), group: String(s.group || '') };
}
const usable = (s: any) =>
  s &&
  typeof s.name === 'string' &&
  typeof s.surname === 'string' &&
  s.status &&
  s.status !== 'blocked';

/** Shu Google hisobi qaysi talaba profiliga ulangan (o'chirilgan yoki bloklangan bo'lsa — yo'q). */
export async function googleLinkStatus(g: GoogleIdentity, read: Read = readDefault) {
  const link = await siteGet<Link>('googleLinks/' + key(g.uid));
  if (!link?.id || !ID.test(link.id)) return { linked: null };
  const s = await read('students/' + link.id);
  return { linked: usable(s) ? summary(link.id, s) : null };
}

const linkInput = z
  .object({
    name: z.string().trim().min(3).max(200),
    password: z.string().min(4).max(128),
    /** bir xil ism-familiyali talabalardan tanlangani */
    id: z.string().regex(ID).optional(),
  })
  .strict();

/** Profilni ulash: ism-familiya + parol tekshiriladi; bir xil ismlilar bo'lsa — guruh tanlash ro'yxati qaytadi. */
export async function linkGoogle(
  g: GoogleIdentity,
  raw: unknown,
  allowInitialCode: boolean,
  now = Date.now(),
  read: Read = readDefault,
) {
  const v = linkInput.parse(raw);
  const tries = 'googleLinkTries/' + key(g.uid);
  const t = await siteGet<{ n: number; at: number }>(tries);
  check(
    !(t && t.n >= TRIES && now - t.at < WINDOW),
    429,
    'Juda ko‘p urinish. 15 daqiqadan so‘ng qayta urinib ko‘ring yoki o‘qituvchidan parolni 1111 ga tiklashni so‘rang.',
  );
  const fail = async (message: string): Promise<never> => {
    await siteTransaction<{ n: number; at: number }>(tries, (c) => ({
      n: c && now - c.at < WINDOW ? c.n + 1 : 1,
      at: c && now - c.at < WINDOW ? c.at : now,
    }));
    throw new ApiError(403, message);
  };
  const all = ((await read('students')) || {}) as Record<string, any>;
  const matches = Object.entries(all).filter(
    ([id, s]) =>
      ID.test(id) &&
      usable(s) &&
      (sameStudentName(v.name, s.name + ' ' + s.surname) ||
        sameStudentName(v.name, s.surname + ' ' + s.name)),
  );
  const WRONG = 'Ism-familiya yoki parol noto‘g‘ri.';
  if (!matches.length) return fail(WRONG);
  let picked = matches;
  if (v.id) picked = matches.filter(([id]) => id === v.id);
  else if (matches.length > 1)
    return {
      choose: matches.map(([id, s]) => ({
        id,
        label: (s.group || 'Guruhsiz') + ' · ' + id.slice(-4),
      })),
    };
  if (picked.length !== 1) return fail(WRONG);
  const [id, s] = picked[0];
  if (v.password === '1111') {
    if (Number(s.ownPassword) > 0)
      return fail(
        'Siz o‘zingizga yangi parol qo‘ygansiz — 1111 endi ishlamaydi. O‘z parolingizni yozing.',
      );
    if (!allowInitialCode) return fail(WRONG);
  } else if (!(await studentPasswordMatches(id, s, v.password, read))) return fail(WRONG);
  // eski bog'lanishlar: bu Google boshqa profilga yoki bu profil boshqa Googlega ulangan bo'lsa — almashtiriladi
  const [mine, theirs] = await Promise.all([
    siteGet<Link>('googleLinks/' + key(g.uid)),
    siteGet<{ uid: string }>('googleLinkOf/' + id),
  ]);
  await siteUpdate({
    ...(mine?.id && mine.id !== id ? { ['googleLinkOf/' + mine.id]: null } : {}),
    ...(theirs?.uid && theirs.uid !== g.uid ? { ['googleLinks/' + key(theirs.uid)]: null } : {}),
    ['googleLinks/' + key(g.uid)]: { id, at: now },
    ['googleLinkOf/' + id]: { uid: g.uid, at: now },
    [tries]: null,
  });
  return { linked: summary(id, s) };
}

/** Google bilan kirish: bog'langan profil uchun shu brauzerning anonim seansi profil egasi qilinadi. */
export async function googleSession(
  anonUid: string,
  g: GoogleIdentity,
  id: string,
  read: Read = readDefault,
  write: Write = writeDefault,
) {
  check(ID.test(id), 400, 'Hisob noto‘g‘ri');
  const link = await siteGet<Link>('googleLinks/' + key(g.uid));
  check(link?.id === id, 403, 'Bu Google hisobi shu profilga ulanmagan.');
  const s = await read('students/' + id);
  check(usable(s), 403, 'Hisob topilmadi yoki bloklangan.');
  await write({ ['owners/' + id + '/' + anonUid]: 'google:' + randomBytes(24).toString('hex') });
  return { ok: true };
}

/** Administrator: talabaning Google bog'lanishini uzish. */
export async function unlinkGoogle(a: Actor, raw: unknown) {
  administrator(a);
  const { id } = z
    .object({ id: z.string().regex(ID) })
    .strict()
    .parse(raw);
  const of = await siteGet<{ uid: string }>('googleLinkOf/' + id);
  await siteUpdate({
    ['googleLinkOf/' + id]: null,
    ...(of?.uid ? { ['googleLinks/' + key(of.uid)]: null } : {}),
  });
  return { ok: true };
}

/** Hisob o'chirilganda bog'lanish ham o'chadi. */
export async function forgetGoogleLink(id: string) {
  const of = await siteGet<{ uid: string }>('googleLinkOf/' + id);
  return {
    ['googleLinkOf/' + id]: null,
    ...(of?.uid ? { ['googleLinks/' + key(of.uid)]: null } : {}),
  } as Record<string, null>;
}

/** Administrator ko'rinishi uchun: qaysi talabalar Googlega ulangan. */
export async function googleLinkedIds() {
  return Object.keys((await siteGet<Record<string, unknown>>('googleLinkOf')) || {});
}
