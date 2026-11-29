import 'server-only';
import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { check } from './auth';
import { legacyDb } from './repository';
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z\u0400-\u04ff']/g, '');
/** Ismni solishtirish: tutuq belgisi qanday yozilgani (' ‘ ’ ʻ ʼ) yoki yozilmagani farq qilmaydi —
    telefon klaviaturalari uni har xil qo'yadi (G'ulomov = G‘ulomov = Gʻulomov = Gulomov). */
const same = (a: string, b: string) =>
  normalize(a).replace(/'/g, '') === normalize(b).replace(/'/g, '');
/** To'liq ism (bo'shliqlar ham, tutuq belgisi ham farq qilmaydi) — Google profilini ulashda ishlatiladi. */
export const sameStudentName = same;
export const sharedSessionKey = 'shared1111';
export async function sharedLogin(
  uid: string,
  input: unknown,
  enabled: boolean,
  read = async (path: string): Promise<any> => (await legacyDb().ref(path).get()).val(),
  write = async (path: string, value: string) => legacyDb().ref(path).set(value),
) {
  const p = z
    .object({
      id: z.string().regex(/^[A-Za-z0-9_-]{1,100}$/),
      session: z.boolean().optional(),
      name: z.string().min(2).max(200).optional(),
      surname: z.string().min(2).max(200).optional(),
      password: z.literal('1111').optional(),
    })
    .strict()
    .parse(input);
  const student = await read('students/' + p.id);
  check(
    typeof student?.name === 'string' &&
      typeof student.surname === 'string' &&
      student.status &&
      student.status !== 'blocked',
    403,
    'Hisob topilmadi yoki bloklangan.',
  );
  if (p.session) {
    const owner = await read('owners/' + p.id + '/' + uid);
    // server ochgan seans: 1111 bilan yoki 🔗 ulangan Google hisobi bilan (lib/server/google-link.ts)
    check(
      typeof owner === 'string' && (owner.startsWith('shared1111:') || owner.startsWith('google:')),
      403,
      'Seans tugagan. Qayta kiring.',
    );
  } else {
    check(
      enabled &&
        p.password === '1111' &&
        p.name &&
        p.surname &&
        // «Ism Familiya» yoki «Familiya Ism» — tartib farq qilmaydi.
        ((same(p.name, student.name) && same(p.surname, student.surname)) ||
          (same(p.name, student.surname) && same(p.surname, student.name))),
      403,
      'Ism, familiya yoki kod noto‘g‘ri.',
    );
    // 🔑 o'zi yangi parol qo'ygan talaba endi 1111 bilan kira olmaydi (administrator «1111 ga tiklash»
    // qilsa — yana kiradi va darhol yangi parol qo'yadi: lib/server/student-password.ts)
    check(
      !(Number(student.ownPassword) > 0),
      403,
      'Siz o‘zingizga yangi parol qo‘ygansiz — 1111 endi ishlamaydi. O‘z parolingiz bilan kiring.',
    );
    await write('owners/' + p.id + '/' + uid, 'shared1111:' + randomBytes(24).toString('hex'));
  }
  return { ok: true };
}
