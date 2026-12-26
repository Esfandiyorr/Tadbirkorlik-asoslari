/* 🎮 Arena bo'limlari va o'yinlari ro'yxati. Yangi o'yin qo'shish: rasmni public/arena/ ga qo'yish, shu ro'yxatdagi
   kerakli bo'limga bitta yozuv va components/arena/page.tsx ga uning sahifasini qo'shish. Bo'sh bo'lim ko'rinmaydi;
   kartalar to'ri, ranglar va profil paneli o'zi moslashadi. */
export type Tri4 = [uz: string, en: string, ru: string, key: string];
export type ArenaGame = {
  id: string;
  /** bosilganda ochiladigan sahifa (#…) */
  to: string;
  /** standart muqova; administrator «Dizayn va kontent» bo'limida almashtiradi (rasm joyi: arena.cover.<id>) */
  cover: string;
  name: Tri4;
  text: Tri4;
  /** nishon: bir kishilik ham o'ynash mumkin */
  solo?: boolean;
};
export type ArenaSection = { id: string; name: Tri4; games: ArenaGame[] };

export const ARENA_SECTIONS: ArenaSection[] = [
  {
    id: 'quiz',
    name: ['Bilim o‘yinlari', 'Quiz games', 'Игры на знания', 'arena.section-quiz.title'],
    games: [
      {
        id: 'live',
        to: 'arena/blanka',
        cover: '/arena/jonli-test.webp',
        name: ['Jonli test', 'Live quiz', 'Живой тест', 'arena.game-live.title'],
        text: [
          'Blanka tanlang: o‘zingiz ishlang yoki do‘stlarni chaqiring',
          'Pick a question set: play alone or invite friends',
          'Выберите бланк: играйте сами или позовите друзей',
          'arena.game-live.text',
        ],
        solo: true,
      },
      {
        id: 'race',
        to: 'arena/blanka/poyga',
        cover: '/arena/jamoaviy-poyga.webp',
        name: ['Jamoaviy poyga', 'Team race', 'Командная гонка', 'arena.game-race.title'],
        text: [
          'Teng jamoalar bellashadi, tezlik emas — bilim hal qiladi',
          'Even teams compete: knowledge decides, not speed',
          'Равные команды: решают знания, а не скорость',
          'arena.game-race.text',
        ],
      },
      {
        id: 'logo',
        to: 'arena/yangi/brand',
        cover: '/arena/brendni-top.webp',
        name: ['Logoni top', 'Guess the logo', 'Угадай логотип', 'arena.game-logo.title'],
        text: [
          'Belgisiga qarab brendni toping',
          'Name the brand from its logo',
          'Узнайте бренд по логотипу',
          'arena.game-logo.text',
        ],
        solo: true,
      },
    ],
  },
];
export const gameOf = (id: string) =>
  ARENA_SECTIONS.flatMap((s) => s.games).find((x) => x.id === id);
/** O'yin turi (xona) → kartasi: muqovasi va nomi. */
export const MODE_GAME = { classic: 'live', race: 'race', brand: 'logo' } as const;
