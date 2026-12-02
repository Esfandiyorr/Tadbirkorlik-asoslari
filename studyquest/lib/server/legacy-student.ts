import 'server-only';

/* 👥 «Talabalar va baholar»: asl bazadagi talaba yozuvini (students/<id>) o'zgartirish — holat, guruh, amaliy dars
   bahosi va 🔁 testga ikkinchi urinish. RTDB tranzaksiyasi ichida chaqiriladi; undefined — yozuv yo'q (o'zgarmaydi).
   Ikkinchi urinish asl dvigateldagi kabi: prog/<mavzu>/qx — shu paytgacha ishlangan urinishlar soni (undan keyingi
   2 ta urinish yana ball beradi), fx — ochilgan vaqt + 3 kun (o'qituvchi panelidagi «ballari bazaga yetmagan» belgisi
   uchun). */
export type LegacyStudentUpdate = {
  status?: 'ok' | 'pending' | 'blocked';
  group?: string;
  topic?: string;
  mark?: number;
  reopen?: string;
  /** 🎓 adashib «mustaqil o'quvchi» bo'lib kirgan talabani guruhga o'tkazish (group bilan birga keladi) */
  toUniversity?: boolean;
};
export const REOPEN_WINDOW = 3 * 86400000;

/** ⚡ Jonli test sovrini umumiy ballga (students/<id>/total) — server o'yinni yakunlaganda bir marta qo'shadi.
    Avval sovrin faqat talaba keyinroq mavzu sahifasini ochib, dvigatel ballni qayta saqlaganda qo'shilardi: faqat
    arenada o'ynab, mavzu ochmagan g'olibning bali reytingga yetmay qolardi. Dvigatel keyin ballni kahoot/res dagi
    sovrinlar bilan o'zi ham hisoblaydi — natija bir xil, ikki marta qo'shilmaydi. Kunlik reyting uchun: bugun hali
    ball yozilmagan bo'lsa kun boshidagi ball (d0) — sovringacha bo'lgan ball. undefined — yozuv o'zgarmaydi. */
export function applyLivePrize(value: any, points: number, now: number) {
  if (!value?.name || value.status !== 'ok' || value.learnerType === 'independent' || !(points > 0))
    return undefined;
  const total = Math.max(0, Number(value.total) || 0);
  const today = new Date(now + 18000000).toISOString().slice(0, 10);
  if (value.dd !== today) {
    value.dd = today;
    value.d0 = Math.round(total * 10) / 10;
  }
  value.total = Math.round((total + points) * 10) / 10;
  return value;
}

export function applyLegacyUpdate(
  value: any,
  u: LegacyStudentUpdate,
  now: number,
  manualPts: number,
) {
  if (!value?.name || !value?.status) return undefined;
  let touched = false;
  // mustaqil hisob → universitet talabasi: guruh beriladi; tasdiq kutayotgan bo'lsa — tasdiqlanadi (bloklangani qoladi)
  if (u.toUniversity && value.learnerType === 'independent') {
    if (!u.group) return undefined;
    value.learnerType = 'university';
    if (value.status === 'pending') value.status = 'ok';
    touched = true;
  }
  if (u.status) {
    value.status = u.status;
    touched = true;
  }
  if (u.group !== undefined && value.learnerType !== 'independent') {
    value.group = u.group;
    touched = true;
  }
  if (u.topic && u.mark !== undefined) {
    const previous = Number(value.manual?.[u.topic] || 0);
    value.manual = { ...value.manual, [u.topic]: u.mark || null };
    value.total = Math.max(
      0,
      Math.round((Number(value.total || 0) + (u.mark - previous) * manualPts) * 10) / 10,
    );
    touched = true;
  }
  if (u.reopen && value.learnerType !== 'independent') {
    const prog = value.prog?.[u.reopen] || {};
    value.prog = {
      ...value.prog,
      [u.reopen]: { ...prog, qx: Number(prog.qa) || 0, fx: now + REOPEN_WINDOW },
    };
  }
  // «updated» faqat boshqa o'zgarishlarda: ikkinchi urinishdan keyin talabaning o'z yozuvi kelganini shu bilan bilamiz
  if (touched) value.updated = now;
  return value;
}
