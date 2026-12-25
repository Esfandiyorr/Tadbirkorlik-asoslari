/* 🕰 Toshkent vaqti (UTC+5, yozgi vaqt yo'q). To'lov sanasi va hisobot kunlari shu bo'yicha. */
const TZ = 5 * 3600_000;
const p2 = (n: number) => String(n).padStart(2, '0');
export const tashDay = (ms: number) => new Date(ms + TZ).toISOString().slice(0, 10);
export const tashTime = (ms: number) => new Date(ms + TZ).toISOString().slice(11, 16);
/** «2026-12-24» + «14:05» → millisekund; noto'g'ri sana (31-fevral) — null. */
export function tashMs(day: string, time = '00:00'): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const t = Date.parse(`${day}T${time}:00Z`);
  if (!Number.isFinite(t) || new Date(t).toISOString().slice(0, 10) !== day) return null;
  return t - TZ;
}
/** «24.12.2026 14:05» */
export function stamp(ms: number) {
  const d = new Date(ms + TZ);
  return `${p2(d.getUTCDate())}.${p2(d.getUTCMonth() + 1)}.${d.getUTCFullYear()} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`;
}
