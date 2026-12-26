/* 🏅 Arena darajasi va nishonlari — faqat o'ynalgan o'yinlardagi haqiqiy sonlardan hisoblanadi va faqat o'ziga
   ko'rinadi. Daraja — to'g'ri javoblar soni bo'yicha; Arena bali (o'qituvchi xonalari), XP va bahoga aloqasi yo'q. */
export type ArenaStats = {
  /** oxirigacha o'ynalgan o'yinlar */
  games: number;
  answered: number;
  correct: number;
  /** hamma savolga to'g'ri javob berilgan o'yinlar */
  perfect: number;
  /** boshqalar bilan o'tkazilgan o'z o'yinlari */
  hosted: number;
  /** kutubxonadagi o'z blankalari */
  shared: number;
};

/** n-darajaga yetish uchun kerakli to'g'ri javoblar: 0, 10, 30, 60, 100, 150 … */
export const levelAt = (n: number) => 5 * n * (n - 1);
export function levelOf(correct: number) {
  let level = 1;
  while (levelAt(level + 1) <= correct) level++;
  const from = levelAt(level),
    to = levelAt(level + 1);
  return {
    level,
    from,
    to,
    left: to - correct,
    pct: Math.floor(((correct - from) * 100) / (to - from)),
  };
}

export const BADGES = ['first', 'ten', 'sharp', 'perfect', 'host', 'author'] as const;
export type Badge = (typeof BADGES)[number];
export function badgesOf(s: ArenaStats): Record<Badge, boolean> {
  return {
    first: s.games >= 1,
    ten: s.games >= 10,
    sharp: s.correct >= 100,
    perfect: s.perfect >= 1,
    host: s.hosted >= 1,
    author: s.shared >= 1,
  };
}
