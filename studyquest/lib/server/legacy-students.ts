import { legacyDb } from './repository';
import { STUDENT_FIELDS, studentPath, studentsAnswer } from '../legacy-students';

export {
  STUDENT_FIELDS,
  PRIVATE_FIELDS,
  cleanStudent,
  studentPath,
  studentsAnswer,
} from '../legacy-students';

/* 🔐 Talabalar ro'yxati (asl bazadagi `students`) endi hammaga ochiq o'qilmaydi (database.rules.json). Eski sahifalar
   (kirish, reyting, o'qituvchi paneli) ro'yxatni shu yerdan oladi: scripts/legacy-rt-auth.js bazaga ketadigan
   `GET …/students….json` so'rovini /api/legacy-db ga yo'naltiradi. Server faqat ma'lum maydonlarni beradi:
   email, PIN izi (pk) va qurilma obunalari (push) hech qachon chiqmaydi, yozuvga qo'shilgan begona maydonlar ham
   ko'rinmaydi — baza begona ma'lumot saqlash va tarqatish joyi bo'lib qolmaydi. */

type Read = (path: string) => Promise<unknown>;
const readDefault: Read = async (path) => (await legacyDb().ref(path).get()).val();
let listCache: { at: number; value: unknown } | null = null;
const LIST_TTL = 15000;

/** GET /api/legacy-db: butun ro'yxat 15 soniya keshlanadi (har sahifa ochilishida bazadan qayta o'qilmaydi). */
export async function legacyStudents(
  p: string,
  shallow: boolean,
  read: Read = readDefault,
  now = Date.now(),
) {
  const rest = studentPath(p);
  if (!rest) return { status: 400 as const, body: { error: 'Invalid path' } };
  if (!rest.length) {
    if (!listCache || now - listCache.at > LIST_TTL)
      listCache = { at: now, value: await read('students') };
    return { status: 200 as const, body: studentsAnswer(rest, listCache.value, shallow) };
  }
  if (rest.length >= 2 && !STUDENT_FIELDS.has(rest[1])) return { status: 200 as const, body: null };
  const value = await read('students/' + rest.join('/'));
  return { status: 200 as const, body: studentsAnswer(rest, value, shallow) };
}
/** Testlar uchun: keshni tozalash. */
export function resetLegacyStudentsCache() {
  listCache = null;
}
