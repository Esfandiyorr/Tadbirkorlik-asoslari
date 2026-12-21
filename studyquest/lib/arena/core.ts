/* 🏟 09: Arena — «Jonli test» va uning turlari (klassik, Jamoaviy poyga, Brendni top). Brauzer va server uchun
   umumiy qoidalar: bal, jamoalar, o'rinlar, taxallus. Hammasi sof funksiyalar (sinovlarda to'g'ridan-to'g'ri
   tekshiriladi). Ball faqat serverda hisoblanadi — mijoz yuborgan ball umuman qabul qilinmaydi.

   Egasining qarorlari (2026-12-21):
   • tezlik: to'g'ri javob uchun asosiy ball (100) + tezlik bonusi ko'pi bilan 20 % (vaqtni server o'lchaydi);
   • poyga: jamoa raund natijasi = to'g'ri javob berganlar / raund boshidagi a'zolar × 100; yakuniy natija —
     raundlar o'rtachasi; tezlik ustunlik bermaydi; teng natijada o'rin bo'linadi;
   • talaba ochgan xona: natija faqat xonada, Arena bali va reytingga qo'shilmaydi;
   • Arena bali, XP va rasmiy baho alohida: Arena natijasi rasmiy bahoga qo'shilmaydi. */

export type ArenaMode = 'classic' | 'race' | 'brand';
/** each — har savoldan keyin to'g'ri javob, izoh, guruh natijasi; end — faqat oxirida; self — har kim faqat o'zini */
export type ArenaShow = 'each' | 'end' | 'self';
export type ArenaStatus = 'lobby' | 'question' | 'done' | 'closed';

export const ARENA = {
  /** vaqtinchalik xona kodi: 6 raqam */
  codeLen: 6,
  maxPlayers: 200,
  /** to'g'ri javob uchun asosiy ball */
  base: 100,
  /** tezlik bonusi chegarasi — asosiy ballning 20 % i */
  speedMax: 20,
  perQ: [10, 15, 20, 30, 45, 60] as const,
  minQ: 3,
  maxQ: 30,
  teamsMin: 2,
  teamsMax: 8,
  /** kutish xonasi shuncha vaqtdan keyin yopiladi (boshlanmagan bo'lsa) */
  lobbyMs: 3 * 3_600_000,
  /** boshlangan xona shuncha vaqtdan keyin baribir yopiladi (kod bo'shaydi) */
  roomMs: 6 * 3_600_000,
  /** kod terish urinishlari: shuncha noto'g'ri urinishdan keyin biroz kutish */
  codeTries: 8,
  codeWindowMs: 5 * 60_000,
  /** «raund boshida jamoada» hisoblanishi uchun oxirgi faollik */
  presentMs: 45_000,
  nickMax: 20,
} as const;

/** To'g'ri javob ballari: 100 + tezlik bonusi (0–20). ms — savol ochilgandan javob serverga yetguncha. */
export function answerPoints(ok: boolean, ms: number, perQms: number, mode: ArenaMode) {
  if (!ok) return 0;
  // poygada tezlik ustunlik bermaydi (internet tezligi ham)
  if (mode === 'race') return ARENA.base;
  const left = Math.min(1, Math.max(0, 1 - ms / Math.max(1, perQms)));
  return ARENA.base + Math.round(ARENA.speedMax * left);
}

/** Teng natijada o'rin bo'linadi: [90, 90, 70] → [1, 1, 3]. Kasr farqlari (0,005 dan kichik) teng hisoblanadi. */
export function places(values: number[]) {
  const r = (v: number) => Math.round(v * 100);
  return values.map((v) => 1 + values.filter((x) => r(x) > r(v)).length);
}

/** Avtomatik jamoalar soni: har jamoada 3–5 kishi atrofida, kamida 2 ta jamoa (kishi yetsa). */
export function autoTeams(players: number) {
  if (players < 2) return 1;
  return Math.min(ARENA.teamsMax, Math.max(2, Math.round(players / 4)));
}

/** Jamoa kaliti: a, b, c … */
export const teamKey = (i: number) => String.fromCharCode(97 + i);

/** O'yinchilarni tasodifiy tartibda teng bo'ladi: jamoalar hajmi bir-biridan ko'pi bilan 1 kishiga farq qiladi. */
export function splitEven(ids: string[], n: number, rnd: () => number = Math.random) {
  const k = Math.max(1, Math.min(n, ids.length));
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const assign: Record<string, string> = {};
  order.forEach((id, j) => (assign[id] = teamKey(j % k)));
  return { assign, teams: Array.from({ length: k }, (_, i) => teamKey(i)) };
}

/** Kech qo'shilgan o'yinchi — eng kichik jamoaga (teng bo'lsa — alifbo bo'yicha birinchisiga). */
export function smallestTeam(teams: string[], assign: Record<string, string>) {
  const size = Object.fromEntries(teams.map((t) => [t, 0]));
  for (const t of Object.values(assign)) if (t in size) size[t]++;
  return teams.reduce((best, t) => (size[t] < size[best] ? t : best), teams[0]);
}

/** Raund: jamoa a'zolari raund boshida (roster) va shu savolga to'g'ri javob berganlar. */
export type RaceRound = { roster: Record<string, string[]>; correct: string[] };

/** Bitta raund natijasi (%): to'g'ri javob berganlar / raund boshidagi a'zolar × 100. Raund boshida jamoada
    bo'lmagan (kech kelgan) o'yinchining javobi jamoa natijasiga kirmaydi; chiqib ketgani maxrajdan tushmaydi. */
export function roundPct(roster: string[], correct: Set<string>) {
  if (!roster.length) return null;
  const ok = roster.filter((u) => correct.has(u)).length;
  return (ok * 100) / roster.length;
}

export type TeamStanding = {
  key: string;
  /** har raund natijasi (%), jamoada hech kim bo'lmagan raund — null */
  rounds: (number | null)[];
  /** yakuniy natija: raundlar o'rtachasi (0–100), bir xonagacha yaxlitlangan */
  avg: number;
  place: number;
};

/** Poyga jadvali. Kichik va katta jamoa teng sharoitda: har raund foizda o'lchanadi. */
export function raceStandings(teams: string[], rounds: RaceRound[]): TeamStanding[] {
  const rows = teams.map((key) => {
    const rs = rounds.map((r) => roundPct(r.roster[key] || [], new Set(r.correct)));
    const vals = rs.filter((x): x is number => x !== null);
    const avg = vals.length ? vals.reduce((s, x) => s + x, 0) / vals.length : 0;
    return { key, rounds: rs, avg: Math.round(avg * 10) / 10 };
  });
  const p = places(rows.map((r) => r.avg));
  return rows.map((r, i) => ({ ...r, place: p[i] }));
}

/** Katta ekrandagi ism: «Madina Ergasheva» → «Madina E.». Telefon, e-pochta, ichki id hech qachon chiqmaydi. */
export function shortName(name: string) {
  const parts = String(name || '')
    .replace(/[^\p{L}\p{M}\s'ʻʼ‘’-]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return 'Ishtirokchi';
  const first = parts[0].slice(0, ARENA.nickMax);
  return parts[1] ? first + ' ' + parts[1][0].toUpperCase() + '.' : first;
}

/** Foydalanuvchi o'zi yozgan taxallus: harf, raqam, bo'sh joy va oddiy belgilar; havola yoki e-pochta emas. */
export function cleanNick(raw: unknown) {
  const s = String(raw ?? '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{M}\p{N}\s'ʻʼ‘’._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, ARENA.nickMax);
  // raqamlarning o'zi (telefon raqami bo'lishi mumkin) yoki juda qisqa taxallus — yo'q
  if (s.replace(/[^\p{L}]/gu, '').length < 2) return '';
  return s;
}

/** Kod: 6 raqam (birinchisi 0 emas — o'qishda adashmasin). */
export function newCode(rnd: () => number = Math.random) {
  let s = String(1 + Math.floor(rnd() * 9));
  while (s.length < ARENA.codeLen) s += String(Math.floor(rnd() * 10));
  return s;
}
export const CODE_RE = /^[1-9]\d{5}$/;

/** Jamoalar: nom, rang va belgi (lucide ikonkasi nomi). Rang yolg'iz emas — nom va belgi ham bor. */
export const TEAMS: Record<
  string,
  { uz: string; en: string; ru: string; color: string; icon: string }
> = {
  a: { uz: 'Raketa', en: 'Rocket', ru: 'Ракета', color: '#2563eb', icon: 'rocket' },
  b: { uz: 'Kompas', en: 'Compass', ru: 'Компас', color: '#ea580c', icon: 'compass' },
  c: { uz: 'Cho‘qqi', en: 'Summit', ru: 'Вершина', color: '#16a34a', icon: 'mountain' },
  d: { uz: 'Yulduz', en: 'Star', ru: 'Звезда', color: '#7c3aed', icon: 'star' },
  e: { uz: 'Chaqmoq', en: 'Lightning', ru: 'Молния', color: '#db2777', icon: 'zap' },
  f: { uz: 'Olmos', en: 'Diamond', ru: 'Алмаз', color: '#0891b2', icon: 'gem' },
  g: { uz: 'Mash’al', en: 'Torch', ru: 'Факел', color: '#ca8a04', icon: 'flame' },
  h: { uz: 'Qalqon', en: 'Shield', ru: 'Щит', color: '#475569', icon: 'shield' },
};
