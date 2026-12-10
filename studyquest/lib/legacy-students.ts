/* 🔐 Talabalar ro'yxatini tashqariga berish qoidalari (sof funksiyalar; server — lib/server/legacy-students.ts).
   Email, PIN izi (pk) va qurilma obunalari (push) hech qachon chiqmaydi, yozuvga qo'shilgan begona maydonlar ham
   ko'rinmaydi — baza begona ma'lumot saqlash va tarqatish joyi bo'lib qolmaydi. */

/** Talaba yozuvidagi ma'lum maydonlar (eski sahifalar va server yozadiganlari). */
export const STUDENT_FIELDS = new Set([
  'id',
  'name',
  'surname',
  'group',
  'status',
  'learnerType',
  'at',
  'updated',
  'total',
  'topics',
  'prog',
  'reading',
  'task',
  'dd',
  'd0',
  'kh',
  'authVersion',
  'pwSalt',
  'mustChangePassword',
  'ownPassword',
  'allowInitialCode',
  'credentialSetupVersion',
  'media',
  'manual',
  'ns',
  'nkReq',
  'av',
  'xw',
  'ms',
]);
/** Hech qachon tashqariga berilmaydigan maxfiy maydonlar (tozalash vositasi ularni yozuvdan olib tashlaydi). */
export const PRIVATE_FIELDS = ['email', 'pk', 'push'] as const;

export const SEGMENT = /^[^.#$[\]/\u0000-\u001f\u007f]{1,100}$/;
const MAX_TEXT = 4000;

/** "students/abc/prog" → ['abc','prog']; noto'g'ri yo'l — null. */
export function studentPath(p: string): string[] | null {
  const parts = String(p || '')
    .replace(/^\/+|\/+$/g, '')
    .split('/');
  if (parts[0] !== 'students' || parts.length > 8) return null;
  const rest = parts.slice(1);
  return rest.every((s) => SEGMENT.test(s)) ? rest : null;
}

/** Qiymatdagi juda uzun matnlar va juda chuqur ichma-ich yozuvlar tashlab yuboriladi. */
function tidy(v: unknown, depth: number): unknown {
  if (v === null || typeof v === 'number' || typeof v === 'boolean') return v;
  if (typeof v === 'string') return v.length <= MAX_TEXT ? v : undefined;
  if (typeof v !== 'object' || depth > 6) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    const y = tidy(x, depth + 1);
    if (y !== undefined) out[k] = y;
  }
  return out;
}

/** Bitta talaba yozuvi: faqat ma'lum maydonlar. Yozuvga o'xshamasa (ismi yo'q) — null. */
export function cleanStudent(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== 'object') return null;
  const src = v as Record<string, unknown>;
  if (typeof src.name !== 'string') return null;
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(src))
    if (STUDENT_FIELDS.has(k)) {
      const y = tidy(src[k], 1);
      if (y !== undefined) out[k] = y;
    }
  return out;
}

/** Yo'l bo'yicha javob (Firebase REST bilan bir xil ko'rinishda). */
export function studentsAnswer(rest: string[], value: unknown, shallow = false): unknown {
  if (!rest.length) {
    const all = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [id, x] of Object.entries(all)) {
      if (!SEGMENT.test(id)) continue;
      const c = cleanStudent(x);
      if (c) out[id] = shallow ? true : c;
    }
    return Object.keys(out).length ? out : null;
  }
  if (rest.length === 1) {
    const c = cleanStudent(value);
    if (!c) return null;
    return shallow ? Object.fromEntries(Object.keys(c).map((k) => [k, true])) : c;
  }
  if (!STUDENT_FIELDS.has(rest[1])) return null;
  const y = tidy(value, rest.length);
  if (y === undefined) return null;
  return shallow && y && typeof y === 'object'
    ? Object.fromEntries(Object.keys(y).map((k) => [k, true]))
    : y;
}
