'use client';
import type { Data } from '@/lib/types';

/* 🧭 Bo'limlar orasida yurish — hamma joyda ishlatiladigan yengil qism. Bosh sahifa yoki kurslar kodidan alohida:
   kichik tugma uchun butun bo'lim yuklanib ketmasin (11: sekin internet). */
export const navigate = (view: string) => {
  location.hash = view;
};
/** ✉️ «Adminga xabar» — asosiy fan ichidagi bo'lim (#course/<id>/xabar). Eski #chat havolalari ham shu yerga keladi. */
export const ADMIN_TAB = 'xabar';
export function adminChatPath(d: Pick<Data, 'courses'> | null | undefined) {
  const c = d?.courses.find((x) => !x.extra) || d?.courses[0];
  return c ? 'course/' + c.id + '/' + ADMIN_TAB : 'courses';
}
/** ⚙️ Ism, parol, ikki bosqichli kirish va boshqa sozlamalar: kabinet yoqilgan bo'lsa — uning ichida (12). */
export const settingsPath = (d: Pick<Data, 'cabinet'> | null | undefined) =>
  d?.cabinet ? 'profile/sozlamalar' : 'profile';
export function ProgressBar({ value }: { value: number }) {
  return (
    <div
      className="progress-track"
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div style={{ width: Math.min(100, value) + '%' }} />
    </div>
  );
}
