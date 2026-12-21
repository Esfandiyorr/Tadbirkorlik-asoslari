/* 🔒 09: eski o'yinlar yopildi. Arena'da faqat «Jonli test» (klassik, Jamoaviy poyga, Brendni top — lib/arena/core.ts)
   va o'yin bo'lmagan «Vositalar» (metodlar, jonli auditoriya vositalari, talaba xizmatlari, foydali saytlar) qoladi.
   Yopilganlar menyu, qidiruv, bosh sahifa va eski havolalardan ko'rinmaydi; server yangi o'yin boshlamaydi va yangi
   ball yozmaydi (proxy.ts, lib/server/news.ts, lib/server/live-admin.ts). Eski natijalar va ballar o'chirilmaydi,
   umumiy kod (race.ts, live-admin.ts, edu/*) ham o'chirilmaydi.
   Ortga qaytarish: NEXT_PUBLIC_ARENA_OLD_GAMES=open (qayta yig'ish va joylash kerak) yoki commit'ni bekor qilish. */

export const oldGamesOpen = () => process.env.NEXT_PUBLIC_ARENA_OLD_GAMES === 'open';

/** Yopilgan katalog bo'limlari (EduMetod). */
export const CLOSED_CATS = ['games', 'interactive', 'more-games'];
/** Yopilgan katalog bandlari: o'yinlar va o'yin ko'rinishidagi vositalar (boshqa bo'limlarda ham). */
export const CLOSED_ITEMS = [
  // eski «O'yinlar»
  'poyga',
  'biznes',
  'brand',
  'puzzle',
  'jonli-test',
  'yozuv',
  'krossvord',
  // «Interaktiv o'yinlar»
  'matching',
  'wordsearch',
  'flashcards',
  'wheel',
  'truefalse',
  'anagram',
  'jeopardy',
  'ordering',
  'memory',
  'blanks',
  // boshqa bo'limlardagi o'yinlar
  'battle',
  'leaderboard',
  'millionaire',
  'bingo',
  'boxes',
  'escape',
];

/** Katalog bandi yopiqmi: ro'yxatda bor yoki faqat yopiq bo'limlarda turadi (administrator qo'shgan o'yin ham). */
export function closedItem(x: { id: string; cats: string[] }) {
  return (
    CLOSED_ITEMS.includes(x.id) ||
    (x.cats.length > 0 && x.cats.every((c) => CLOSED_CATS.includes(c)))
  );
}

/** Arena ichidagi eski havola (#arena/<sub>) yopilgan o'yinga olib boradimi.
    Ochiq qoladi: jonli auditoriya vositalari (#arena/j/<PIN>, #arena/h/<poll|cloud|qa…>) va o'z testini yolg'iz
    mashq qilish (#arena/jonli/mashq/<id>) — ular o'yin emas, ball bermaydi. */
export function closedArenaRoute(sub: string) {
  const [head, ...rest] = sub.split('/');
  if (head === 't') return CLOSED_ITEMS.includes((rest.join('/').split('~')[0] || '').trim());
  if (head === 'c') return CLOSED_CATS.includes(rest[0] || '');
  if (head === 'h') return rest[0] === 'quiz';
  if (head.startsWith('jonli')) return !(head === 'jonli' && rest[0] === 'mashq' && rest[1]);
  return (
    head === 'live' ||
    head === 'play' ||
    head === 'room' ||
    head === 'puzzle' ||
    head === 'biznes' ||
    head === 'brand'
  );
}

/** Eski sahifa (to'liq yo'l) — Arena'dagi «yopildi» xabariga yo'naltiriladi. */
export function closedGamePage(path: string) {
  if (path === '/poyga' || path === '/poyga/') return 'poyga';
  if (path === '/arena.html' || path === '/legacy/arena.html') return 'eski';
  return '';
}
/** Eski o'yinlar API'sida yozish (qo'shilish, javob, boshlash) — rad etiladi; o'qish (natijalar) ochiq. */
export const closedGameApi = (path: string, method: string) =>
  (path === '/api/race' || path === '/api/live') && method !== 'GET' && method !== 'HEAD';

export const GAME_CLOSED =
  'Bu o‘yin yopilgan. Arena’da endi «Jonli test» (klassik, Jamoaviy poyga, Brendni top) ishlaydi. Eski natijalar saqlangan.';
