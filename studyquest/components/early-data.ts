/* ⚡ 11: app/layout.tsx dagi kichik skript sahifa ochilishi bilan yuborgan so'rovlar. Har biri faqat bir marta va
   faqat yaqinda yuborilgan bo'lsa ishlatiladi; kelmagan yoki eskirgan bo'lsa — null (odatdagi so'rov ketadi). */
type Early = {
  at: number;
  platform?: Promise<Response | null>;
  skin?: Promise<Response | null>;
};
declare global {
  interface Window {
    __sqEarly?: Early;
  }
}
const FRESH_MS = 30_000;
export function takeEarly(kind: 'platform' | 'skin'): Promise<Response | null> | null {
  const e = typeof window === 'undefined' ? undefined : window.__sqEarly;
  const r = e?.[kind];
  if (!e || !r) return null;
  delete e[kind];
  return Date.now() - e.at < FRESH_MS ? r : null;
}
