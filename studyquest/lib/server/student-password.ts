import 'server-only';
import { pbkdf2, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';
import type { Actor } from '../types';
import { administrator, check } from './auth';
import { legacyDb } from './repository';
const derive = promisify(pbkdf2);
export const credentialSetupVersion = 'default1111-v1';
export const credentialSetupPath = 'meta/studentCredentialSetup/' + credentialSetupVersion;
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z\u0400-\u04ff']/g, '');
const studentId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const personalPassword = z
  .string()
  .min(8)
  .max(128)
  .refine((v) => v.trim().length >= 8);
const readDefault = async (path: string): Promise<any> => (await legacyDb().ref(path).get()).val();
const updateDefault = async (patch: Record<string, unknown>) => legacyDb().ref().update(patch);
function hash32(value: string, seed: number) {
  let h = seed >>> 0;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}
export function originalPinKey(name: string, surname: string, pin: string) {
  const value = 'terdu:' + normalize(name) + '|' + normalize(surname) + '|' + pin;
  return hash32(value, 2166136261) + hash32(value + '#2', 3323198485);
}
async function passwordKey(student: any, password: string, salt: string) {
  return (
    'p2:' +
    (
      await derive(
        password,
        'terdu-password-v2|' +
          normalize(student.name) +
          '|' +
          normalize(student.surname) +
          '|' +
          salt,
        600000,
        32,
        'sha256',
      )
    ).toString('hex')
  );
}
function validStudent(student: any) {
  check(
    student &&
      typeof student.name === 'string' &&
      typeof student.surname === 'string' &&
      student.status,
    404,
    'Foydalanuvchi topilmadi.',
  );
}
/** Yangi parol yozuvi. keepUid — o'zi parolini almashtirgan talabaning shu brauzeri tizimda qoladi (qayta kirish
    shart emas); boshqa barcha qurilmalar chiqariladi. */
async function credentialPatch(id: string, student: any, password: string, keepUid?: string) {
  const initial = password === '1111',
    salt = initial ? null : randomBytes(16).toString('hex');
  const key = initial
    ? originalPinKey(student.name, student.surname, password)
    : await passwordKey(student, password, salt!);
  return {
    ['keys/' + id]: key,
    ['owners/' + id]: keepUid ? { [keepUid]: key } : null,
    ['students/' + id + '/pk']: null,
    ['students/' + id + '/authVersion']: initial ? 1 : 2,
    ['students/' + id + '/pwSalt']: salt,
    ['students/' + id + '/mustChangePassword']: initial,
    // 🔑 o'z paroli qo'yildi — shundan keyin 1111 bilan kirib bo'lmaydi (lib/server/shared-login.ts)
    ['students/' + id + '/ownPassword']: initial ? null : Date.now(),
    ['students/' + id + '/allowInitialCode']: initial ? true : null,
    ['students/' + id + '/credentialSetupVersion']: credentialSetupVersion,
    ['students/' + id + '/updated']: Date.now(),
  };
}
/** Talabaning hozirgi paroli to'g'rimi (ro'yxatdagi kalit bilan solishtiriladi; 1111 bu yerda tekshirilmaydi). */
export async function studentPasswordMatches(
  id: string,
  student: any,
  password: string,
  read = readDefault,
) {
  const expected = (await read('keys/' + id)) || student.pk || '';
  const supplied =
    Number(student.authVersion) === 2
      ? await passwordKey(student, password, String(student.pwSalt || ''))
      : originalPinKey(student.name, student.surname, password);
  return (
    typeof expected === 'string' &&
    expected.length === supplied.length &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))
  );
}
export async function resetStudentPassword(
  actor: Actor,
  input: unknown,
  read = readDefault,
  update = updateDefault,
) {
  administrator(actor);
  const { id, password } = z
    .object({ id: studentId, password: z.union([z.literal('1111'), personalPassword]) })
    .strict()
    .parse(input);
  check(
    !((await read(credentialSetupPath))?.leaseUntil > Date.now()),
    409,
    'Boshlang‘ich parollar sozlanmoqda. Birozdan so‘ng qayta urining.',
  );
  const student = await read('students/' + id);
  validStudent(student);
  if (password === '1111') {
    await update({
      ['owners/' + id]: null,
      ['students/' + id + '/mustChangePassword']: true,
      ['students/' + id + '/allowInitialCode']: true,
      // 1111 yana ishlaydi; talaba kirgach, darhol yangi parol qo'yadi
      ['students/' + id + '/ownPassword']: null,
      ['adminAudit/' + randomUUID()]: {
        action: 'enableSharedCode',
        studentId: id,
        by: actor.uid,
        at: Date.now(),
      },
    });
    return { ok: true, id };
  }
  await update({
    ...(await credentialPatch(id, student, password)),
    ['adminAudit/' + randomUUID()]: {
      action: 'resetStudentPassword',
      studentId: id,
      by: actor.uid,
      at: Date.now(),
    },
  });
  return { ok: true, id };
}
export async function changeStudentPassword(
  actor: Actor,
  input: unknown,
  read = readDefault,
  update = updateDefault,
) {
  check(
    actor.role === 'student' && /^legacy_[a-zA-Z0-9_-]{1,100}$/.test(actor.id),
    403,
    'O‘z hisobingiz bilan kiring.',
  );
  const { currentPassword, newPassword } = z
    .object({ currentPassword: z.string().min(4).max(128), newPassword: personalPassword })
    .strict()
    .parse(input);
  check(currentPassword !== newPassword, 400, 'Yangi parol joriy paroldan farq qilsin.');
  check(
    !((await read(credentialSetupPath))?.leaseUntil > Date.now()),
    409,
    'Boshlang‘ich parollar sozlanmoqda. Birozdan so‘ng qayta urining.',
  );
  const id = actor.id.slice(7),
    student = await read('students/' + id);
  validStudent(student);
  const sharedOwner = await read('owners/' + id + '/' + actor.uid);
  const sharedCurrent =
    currentPassword === '1111' &&
    typeof sharedOwner === 'string' &&
    sharedOwner.startsWith('shared1111:');
  const expected = (await read('keys/' + id)) || student.pk || '';
  const supplied =
    Number(student.authVersion) === 2
      ? await passwordKey(student, currentPassword, String(student.pwSalt || ''))
      : originalPinKey(student.name, student.surname, currentPassword);
  check(
    sharedCurrent ||
      (typeof expected === 'string' &&
        expected.length === supplied.length &&
        timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))),
    403,
    'Joriy parol noto‘g‘ri.',
  );
  const patch = await credentialPatch(id, student, newPassword, actor.uid);
  await update({
    ...patch,
    ['adminAudit/' + randomUUID()]: {
      action: 'changeOwnPassword',
      studentId: id,
      by: actor.uid,
      at: Date.now(),
    },
  });
  // talaba tizimda qoladi: brauzerdagi hisob yozuvi yangi kalit bilan yangilanadi (keyingi sahifalar uchun)
  return {
    ok: true,
    session: {
      pk: patch['keys/' + id] as string,
      authVersion: 2,
      pwSalt: patch['students/' + id + '/pwSalt'] as string,
    },
  };
}
/** 🔑 Talaba shu seansda 1111 bilan kirganmi (yoki paroli hali 1111mi) — unda «Parolni almashtiring» oynasi
    majburiy chiqadi. 1111 bilan kirish seansi: owners/<id>/<uid> = 'shared1111:…'; ro'yxatdan o'tgandagi
    boshlang'ich parol: kalit = 1111 ning asl kaliti. */
export async function usesInitialCode(
  id: string,
  uid: string,
  student: any,
  read = readDefault,
): Promise<boolean> {
  if (!student || typeof student.name !== 'string' || typeof student.surname !== 'string')
    return false;
  const [owner, key] = await Promise.all([
    read('owners/' + id + '/' + uid),
    Number(student.authVersion) === 2 ? null : read('keys/' + id),
  ]);
  if (typeof owner === 'string' && owner.startsWith('shared1111:')) return true;
  const stored = key || student.pk || '';
  return (
    Number(student.authVersion) !== 2 &&
    typeof stored === 'string' &&
    stored === originalPinKey(student.name, student.surname, '1111')
  );
}
// Compatibility endpoint for previously deployed clients: never overwrite personal credentials.
export async function initializeStudentPasswords(actor: Actor, io = { read: readDefault }) {
  administrator(actor);
  const students = (await io.read('students')) || {};
  return {
    completed: true,
    students: Object.values(students).filter((s: any) => s?.name && s?.surname && s?.status).length,
    sharedCode: true,
  };
}
export async function deleteStudent(
  actor: Actor,
  input: unknown,
  read = readDefault,
  update = updateDefault,
) {
  administrator(actor);
  const { id, confirmation } = z
    .object({ id: studentId, confirmation: z.string().min(1).max(250) })
    .strict()
    .parse(input);
  check(
    !((await read(credentialSetupPath))?.leaseUntil > Date.now()),
    409,
    'Boshlang‘ich parollar sozlanmoqda. Birozdan so‘ng qayta urining.',
  );
  const student = await read('students/' + id);
  validStudent(student);
  check(
    confirmation.trim() === [student.name, student.surname].join(' ').trim(),
    400,
    'Tasdiqlash uchun foydalanuvchining ism-familiyasini aynan kiriting.',
  );
  const archive = { ...student };
  delete archive.pk;
  delete archive.pwSalt;
  delete archive.authVersion;
  await update({
    ['deletedStudents/' + id + '/' + randomUUID()]: {
      record: archive,
      deletedAt: Date.now(),
      by: actor.uid,
    },
    ['meta/deletedStudentIds/' + id]: true,
    ['students/' + id]: null,
    ['keys/' + id]: null,
    ['owners/' + id]: null,
    ['priv/' + id]: null,
    ['adminAudit/' + randomUUID()]: {
      action: 'deleteStudent',
      studentId: id,
      by: actor.uid,
      at: Date.now(),
    },
  });
  return { ok: true, id };
}
