/* 🧭 Ish rejimi. UNISTAY_BACKEND=postgres — mustaqil (UZCLOUD) rejim: ma'lumot PostgreSQL'da, kirish o'z seansimiz
   bilan, Firebase/Google SDK va Vercel xizmatlari ishga tushmaydi. Bu o'zgaruvchi bo'lmasa — avvalgi rejimlar
   (Firebase yoki demo) o'zgarishsiz ishlaydi. */

export const standalone = () => process.env.UNISTAY_BACKEND === 'postgres';

export const moduleDisabledMessage = 'Bu bo‘lim hozircha yoqilmagan.';

/** Mustaqil rejimda o'chirilgan modulga murojaat (API 404 MODULE_DISABLED qaytaradi). */
export class ModuleDisabled extends Error {
  readonly code = 'MODULE_DISABLED';
  constructor(readonly module = '') {
    super('MODULE_DISABLED');
  }
}
export const moduleDisabled = (e: unknown): e is ModuleDisabled =>
  e instanceof ModuleDisabled || (e as { code?: string } | null)?.code === 'MODULE_DISABLED';

/** Takroriy yozuv (noyoblik qoidasi buzildi). */
export class Conflict extends Error {
  readonly code = 'CONFLICT';
  constructor(message = 'Bu yozuv allaqachon mavjud.') {
    super(message);
  }
}
export const conflict = (e: unknown): e is Conflict =>
  e instanceof Conflict || (e as { code?: string } | null)?.code === 'CONFLICT';
