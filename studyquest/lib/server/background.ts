import 'server-only';
import { after } from 'next/server';

/** Javob yuborilgandan keyin bajariladigan ish. Xatosi foydalanuvchiga ta'sir qilmaydi; so'rovdan tashqarida
    (birlik sinovlari) — hech narsa qilinmaydi. */
export function later(job: () => Promise<unknown>) {
  try {
    after(() => job().catch(() => {}));
  } catch {}
}
