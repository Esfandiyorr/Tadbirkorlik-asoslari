/* 🌩 Uzilish paytida brauzer qarori (04-topshiriq). So'rov serverga yetdimi-yo'qmi har doim ham ma'lum emas:
   • tarmoq xatosi (fetch tashladi) yoki 502/503/504 — server yoki baza javob bermadi;
   • RESULT_UNKNOWN — yozish yuborilgan, lekin natija noma'lum.
   Javoblar (test) qayta yuborilsa xavfsiz: server bir urinishni ikki marta qabul qilmaydi (ALREADY_SUBMITTED).
   To'lov esa AVTOMATIK qayta yuborilmaydi — foydalanuvchi avval holatni tekshiradi. */

export type RequestError = Error & { status?: number; code?: string };

/** Javobdan xato: matn, HTTP holati va server kodi saqlanadi (JSON bo'lmasa ham). */
export async function responseError(r: Response, fallback = 'Server javob bermadi') {
  const v = (await r
    .clone()
    .json()
    .catch(() => ({}))) as { error?: string; code?: string };
  return Object.assign(new Error(v.error || fallback), {
    status: r.status,
    code: v.code,
  }) as RequestError;
}

/** Server yoki baza ishlamadi (javob umuman kelmadi yoki 502/503/504). */
export function outage(e: unknown): boolean {
  if (e instanceof TypeError) return true; // fetch: tarmoq uzildi
  const x = e as RequestError | null;
  return (
    [502, 503, 504].includes(Number(x?.status)) ||
    ['DB_UNAVAILABLE', 'RESULT_UNKNOWN', 'QUOTA_EXCEEDED'].includes(x?.code || '')
  );
}

/** To'lov kabi amal: natija noma'lum — qayta yuborish mumkin emas, avval holat tekshiriladi.
    (DB_UNAVAILABLE — baza aniq yopiq, so'rov yozilmagan: bu holda xato oddiy, qayta urinish mumkin.) */
export function unknownOutcome(e: unknown): boolean {
  if (e instanceof TypeError) return true;
  const x = e as RequestError | null;
  return x?.code === 'RESULT_UNKNOWN' || [502, 504].includes(Number(x?.status));
}

export const unknownPaymentText = {
  uz: 'Natija noma’lum: aloqa uzildi va to‘lov yuborilgan bo‘lishi mumkin. Qayta YUBORMANG — 1–2 daqiqadan keyin «Holatni tekshirish» ni bosing.',
  en: 'Unknown result: the connection dropped and the payment may have been sent. Do NOT send it again — press “Check status” in 1–2 minutes.',
  ru: 'Результат неизвестен: связь прервалась, оплата могла уйти. НЕ отправляйте повторно — через 1–2 минуты нажмите «Проверить статус».',
};
