/* 🔔 Bosh sahifadagi «Eslatmalar» kartasi turi va eslatma havolasini ochish. */

export type ReminderCard = {
  key: string;
  at: number;
  kind: 'topic' | 'quiz' | 'yz' | 'race' | 'note';
  title: string;
  /** «23:59 gacha» yoki «15:00 da» (administrator eslatmasida bo'lmaydi) */
  when?: string;
  go?: () => void;
};

/** Administrator eslatmasidagi havola: «#bo'lim», «/sahifa» yoki https:// (yangi oynada). */
export function followLink(link: string) {
  if (link.startsWith('#')) location.hash = link.slice(1);
  else if (link.startsWith('/')) location.href = link;
  else window.open(link, '_blank', 'noopener,noreferrer');
}
