import 'server-only';
import { ApiError } from '../auth';
import { siteTransaction } from '../site-content';

/* 🤝 10: ikki administrator bir yozuvni bir vaqtda o'zgartirsa, birining ishi yo'qolmasin.
   Har bir tahrirlanadigan yozuvda versiya (v) bor. Brauzer qaysi versiyani ochganini yuboradi: saqlashgacha boshqa
   xodim o'zgartirgan bo'lsa — 409 STALE, hech narsa ustiga yozilmaydi. Butun amal bitta tranzaksiyada.
   Kutilgan xato tranzaksiyani uzmaydi: asl baza birinchi urinishda kesh bo'sh bo'lsa null beradi, shuning uchun
   xato eslab qolinadi va eng oxirgi (haqiqiy) urinish natijasiga qaraladi. */
export const staleMessage =
  'Bu yozuvni hozirgina boshqa xodim o‘zgartirdi. Yangi holat yuklandi — o‘zgarishlaringizni tekshirib, qayta saqlang.';

export const versionOf = (r: { v?: number } | null | undefined) => Number(r?.v) || 0;
/** undefined maydonlarsiz nusxa (asl baza ularni qabul qilmaydi). */
export const plain = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

export async function editRecord<T extends { v?: number }>(
  path: string,
  expected: number | undefined,
  change: (current: T | null) => T | null,
): Promise<T | null> {
  const got = { error: null as unknown, value: null as T | null };
  await siteTransaction<T>(path, (cur) => {
    got.error = null;
    got.value = cur;
    try {
      if (expected !== undefined && versionOf(cur) !== expected)
        throw new ApiError(409, staleMessage, 'STALE');
      const next = change(cur);
      got.value = next ? plain({ ...next, v: versionOf(cur) + 1 }) : null;
      return got.value;
    } catch (e) {
      got.error = e;
      return cur;
    }
  });
  if (got.error) throw got.error;
  return got.value;
}
