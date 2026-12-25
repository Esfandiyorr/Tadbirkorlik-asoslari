import { z } from 'zod';

/* ⚙️ Moliya bo'limi sozlamalari (finance_settings.data). null — egasi hali tasdiqlamagan: tegishli bo'lim shu qiymat
   belgilanmaguncha ishlamaydi. Oddiy matn muharriridan emas, faqat «Moliya → Sozlamalar»dan (parol va 2FA kodi bilan)
   o'zgaradi. */
const days = (max: number) => z.number().int().min(1).max(max).nullable();
export const settingsData = z
  .object({
    /** narx (va chegirma joyi) necha soat saqlanadi */
    priceHours: z.number().int().min(1).max(720).default(48),
    /** xaridor necha kun ichida qaytarish so'ray oladi */
    refundDays: days(365).default(null),
    /** sotuvdan necha kun keyin ulushni yechish mumkin */
    holdDays: days(365).default(null),
    /** eng kam yechish summasi (so'm) */
    payoutMin: z.number().int().min(1000).max(100_000_000).nullable().default(null),
    /** o'qituvchilik arizasi hujjatlari necha kun saqlanadi */
    docDays: days(3650).default(null),
    /** 🎁 taklif mukofoti */
    referral: z
      .object({
        percent: z.number().min(1).max(100),
        /** chegirma necha kun amal qiladi */
        days: z.number().int().min(1).max(365),
        /** do'st xaridi tasdiqlangach necha kun kutiladi (qaytarish davri) */
        wait: z.number().int().min(0).max(90),
        /** do'stning qaysi xaridi mos va chegirma nimaga ishlaydi */
        kinds: z
          .array(z.enum(['course', 'service']))
          .min(1)
          .max(2),
        /** do'st xaridining eng kam summasi (so'm), qaytarilganidan keyin ham */
        min: z.number().int().min(0).max(100_000_000).default(0),
        by: z.enum(['shared', 'platform', 'payee']),
      })
      .strict()
      .nullable()
      .default(null),
  })
  .strict();
export type SettingsData = z.infer<typeof settingsData>;
export const DEFAULT_SETTINGS: SettingsData = settingsData.parse({});
/** Saqlangan yozuvdan: noma'lum yoki buzuq maydon — standart qiymat. */
export function readSettings(raw: unknown): SettingsData {
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  for (const [k, field] of Object.entries(settingsData.shape)) {
    const r = field.safeParse(o[k]);
    if (r.success) out[k] = r.data;
  }
  return out as SettingsData;
}
export type FinanceSettings = SettingsData & {
  bank: boolean;
  click: boolean;
  payme: boolean;
  v: number;
};
/** Ishga tushirishdan oldin egasi tasdiqlaydigan qiymatlar: hali bo'shlari. */
export function missingSettings(s: SettingsData) {
  return (['refundDays', 'holdDays', 'payoutMin', 'docDays', 'referral'] as const).filter(
    (k) => s[k] === null,
  );
}
