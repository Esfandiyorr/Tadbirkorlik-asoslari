/* 🔎 13: moslik hisobi (sof funksiyalar, bazasiz). Bu yerga faqat shu odamga ko'rsatish mumkin bo'lgan hujjatlar keladi —
   ruxsat undan oldin, lib/server/search.ts da tekshiriladi.

   Bir so'z uch xil yozilsa ham bitta ko'rinishga keladi: «O‘qituvchi», «o'qituvchi», «oqituvchi» va «ўқитувчи» →
   «oqituvchi». Kirill harflari lotinga o'giriladi, tutuq va apostroflar tushiriladi, x/h va ye/e farqi hisobga olinmaydi.
   Imlo xatosi: 4–7 harfli so'zda bitta, 8 va undan uzunida ikkita harfgacha (raqamlarda — yo'q). */
import type { Mark, SearchHit, SearchKind, SearchState } from './search';
import type { Lang } from './types';

/* ---------- yozuvni bir ko'rinishga keltirish ---------- */
const CYRILLIC: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 's',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: '',
  ы: 'i',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ў: 'o',
  қ: 'q',
  ғ: 'g',
  ҳ: 'h',
};
const APOSTROPHES = "'’‘ʻʼ`´′ʹ＇";
const WORD = new RegExp(`[\\p{L}\\p{N}][\\p{L}\\p{N}\\p{M}${APOSTROPHES}]*`, 'gu');
const DROP = new RegExp(`[\\p{M}${APOSTROPHES}]`, 'gu');

/** Bitta so'z → solishtiriladigan ko'rinish. */
export function foldWord(word: string) {
  return word
    .normalize('NFC')
    .toLowerCase()
    .replace(/[Ѐ-ӿ]/g, (c) => CYRILLIC[c] ?? c)
    .normalize('NFKD')
    .replace(DROP, '')
    .replace(/x/g, 'h')
    .replace(/ye/g, 'e')
    .replace(/ts/g, 's');
}
export type Token = { f: string; s: number; e: number };
export function tokens(text: string): Token[] {
  const out: Token[] = [];
  for (const m of text.matchAll(WORD)) {
    const f = foldWord(m[0]);
    if (f) out.push({ f, s: m.index, e: m.index + m[0].length });
  }
  return out;
}
export const fold = (text: string) =>
  tokens(text)
    .map((t) => t.f)
    .join(' ');

/** Butun matn: « so'z so'z » — uzun matndan so'z boshi shu ko'rinishda tez topiladi. */
export const foldText = (text: string) => ' ' + fold(text) + ' ';

/** Matn → so'zlari (bir xil nomlar har so'rovda qayta hisoblanmaydi; xotira chegaralangan). */
const seen = new Map<string, Token[]>();
let seenSize = 0;
const SEEN_MAX = 3_000_000; // belgilar
function words(text: string) {
  const known = seen.get(text);
  if (known) return known;
  const made = tokens(text);
  if (seenSize > SEEN_MAX) {
    seen.clear();
    seenSize = 0;
  }
  seen.set(text, made);
  seenSize += text.length;
  return made;
}

/* ---------- so'rov ---------- */
// yolg'iz o'zi ma'no bermaydigan so'zlar: boshqa so'z bo'lsa hisobga olinmaydi
const STOP = new Set(
  tokens(
    'va ham bilan uchun qanday qanaqa nima nega qachon qayer qayerda kim bu shu haqida ' +
      'and the a an of for to in on how what why where is are ' +
      'и в на по для с как что это где когда о',
  ).map((t) => t.f),
);
const TOPIC = new Set(tokens('mavzu mavzusi dars topic lesson тема урок').map((t) => t.f));
const TEST = new Set(
  tokens('test testi testlar savol imtihon quiz exam тест тесты экзамен').map((t) => t.f),
);
export type Query = {
  words: string[];
  joined: string;
  /** «6», «6-mavzu», «mavzu 6», «6-mavzu testi» — mavzu raqami */
  number: number | null;
  /** test so'ralgan: testlar oldin; aytilmasa — mavzuning testi mavzudan keyin turadi */
  test: boolean;
};
export function parseQuery(raw: string): Query {
  const all = tokens(raw).map((t) => t.f);
  const kept = all.filter((w) => !STOP.has(w));
  const list = [...new Set(kept.length ? kept : all)].slice(0, 8);
  const rest = list.filter((w) => !TOPIC.has(w) && !TEST.has(w));
  const number = rest.length === 1 && /^\d{1,3}$/.test(rest[0]) ? Number(rest[0]) : null;
  return { words: list, joined: all.join(' '), number, test: list.some((w) => TEST.has(w)) };
}
/** Qidirsa bo'ladigan so'rovmi: raqam yoki kamida ikki belgi. */
export const enough = (q: Query) =>
  q.number !== null || q.words.some((w) => w.length > 1) || /^\d/.test(q.joined);

/* ---------- ikki so'z yaqinligi ---------- */
// qo'shimchalar: «rejani», «kitoblardan» → «reja», «kitob»
const SUFFIX =
  /(?:lar)?(?:i|si|im|ing|imiz|ingiz|lari|larim)?(?:ni|ning|ga|ka|qa|da|dan|dagi|cha)?$/;
function stemOf(word: string) {
  const m = SUFFIX.exec(word);
  const stem = m && m[0] ? word.slice(0, m.index) : word;
  return stem.length >= 4 && stem !== word ? stem : null;
}
/** Damerau–Levenshtein masofasi; `max` dan oshsa — max + 1. */
export function distance(a: string, b: string, max: number) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let older: number[] = [],
    old = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let v = Math.min(old[j] + 1, row[j - 1] + 1, old[j - 1] + (same ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, older[j - 2] + 1);
      row.push(v);
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    older = old;
    old = row;
  }
  return old[b.length];
}
const DIGIT = /\d/;
const EXACT = 1,
  PREFIX = 0.9,
  NEAR = 0.8,
  INNER = 0.6,
  TYPO = 0.5;
type Asked = { w: string; stem: string | null; typos: number; memo: Map<string, number> };
const ask = (w: string): Asked => ({
  w,
  stem: DIGIT.test(w) ? null : stemOf(w),
  typos: DIGIT.test(w) || w.length < 4 ? 0 : w.length < 8 ? 1 : 2,
  memo: new Map(),
});
/** So'rovdagi so'z matndagi so'zga qanchalik mos: 1 — aynan, 0 — mos emas. */
function closeness(a: Asked, word: string) {
  const known = a.memo.get(word);
  if (known !== undefined) return known;
  const v = measure(a, word);
  a.memo.set(word, v);
  return v;
}
function measure({ w, stem, typos }: Asked, word: string) {
  if (word === w) return EXACT;
  if (/^\d+$/.test(w)) return 0;
  if (w.length > 1 && word.startsWith(w)) return PREFIX;
  if (stem && word.startsWith(stem)) return NEAR;
  if (w.length >= 4 && word.includes(w)) return INNER;
  if (!typos || DIGIT.test(word)) return 0;
  // qisqa so'zda birinchi harf to'g'ri bo'lsin: «bank» yozgan odamga «tank» chiqmasin
  if (w.length < 6 && word[0] !== w[0]) return 0;
  let best = distance(w, word, typos);
  // so'zning boshi xato bilan yozilgan yoki qo'shimcha farq qiladi: «biznes reia» → «rejasi»
  for (let n = w.length - 1; n <= w.length + 1; n++)
    if (best > 1 && n >= 4 && n < word.length)
      best = Math.min(best, distance(w, word.slice(0, n), typos));
  return best <= typos ? TYPO - best * 0.1 : 0;
}

/* ---------- hujjat ---------- */
export type SearchPart = {
  href?: string;
  slide?: number;
} & (
  | {
      text: string;
      /** foldText(text) — tayyor bo'lsa (o'zgarmas matnlar bir marta hisoblanadi) */
      folded?: string;
    }
  // og'ir matn: qidirish uchun tayyor ko'rinishi yetadi, asli faqat ko'rsatiladigan natija uchun o'qiladi
  | { text?: undefined; folded: string; read: () => Promise<string> }
);
export type SearchDoc = Omit<SearchHit, 'marks' | 'text' | 'textMarks' | 'slide'> & {
  /** boshqa tillardagi yoki boshqa ko'rinishdagi nomi (natijada ko'rsatilmaydi) */
  names?: string[];
  /** qo'shimcha so'zlar: tur nomi, muallif, yo'nalish */
  words?: string;
  /** qidiriladigan va parchasi ko'rsatiladigan matn — FAQAT shu odamga ochiq bo'lsa */
  parts?: SearchPart[];
  /** material tili (yo'q — uchala tilda bor) */
  langs?: Lang[];
  /** bir xil darajadagi natijalar tartibi */
  order?: number;
};
/** 🔒 Yopiq materialdan faqat nomi qoladi: matni va qo'shimcha so'zlari qidiruvga ham, natijaga ham tushmaydi. */
export function sealed(doc: SearchDoc): SearchDoc {
  if (doc.state !== 'locked') return doc;
  const { parts, words: extra, ...open } = doc;
  void parts;
  void extra;
  return open;
}

export type Match = { doc: SearchDoc; tier: number; score: number; hit: SearchHit };
const marksOf = (list: Token[], asked: Asked[], from = 0.4): Mark[] =>
  list
    .filter((t) => asked.some((a) => closeness(a, t.f) >= from))
    .map((t) => [t.s, t.e] as Mark)
    .slice(0, 12);
/** So'zning uzun matndagi o'rni: aynan, so'z boshi yoki o'zagi (imlo xatosi matnda qidirilmaydi). */
function within(a: Asked, folded: string) {
  if (folded.includes(' ' + a.w + ' ')) return EXACT;
  if (a.w.length < 3 || /^\d+$/.test(a.w)) return 0;
  if (folded.includes(' ' + a.w)) return PREFIX;
  return a.stem && folded.includes(' ' + a.stem) ? NEAR : 0;
}
const best = (a: Asked, list: Token[]) => {
  let v = 0;
  for (const t of list) {
    const c = closeness(a, t.f);
    if (c > v) v = c;
    if (v === EXACT) break;
  }
  return v;
};
const SNIPPET = 150;
/** Parcha: topilgan so'zlar atrofidan, so'z o'rtasidan kesilmaydi. */
function snippet(text: string, list: Token[], asked: Asked[]) {
  const at = list.findIndex((t) => asked.some((a) => closeness(a, t.f) >= NEAR));
  if (at < 0) return null;
  // so'zlar ko'proq uchraydigan joydan boshlanadi
  let first = at,
    top = 0;
  for (let i = at; i < list.length; i++) {
    if (!asked.some((a) => closeness(a, list[i].f) >= NEAR)) continue;
    const found = new Set<string>();
    for (let j = i; j < list.length && list[j].e - list[i].s < SNIPPET - 40; j++)
      for (const a of asked) if (closeness(a, list[j].f) >= NEAR) found.add(a.w);
    if (found.size > top) {
      top = found.size;
      first = i;
    }
  }
  let from = first;
  while (from > 0 && list[first].s - list[from - 1].s < 40) from--;
  const start = from ? list[from].s : 0;
  let last = first;
  while (last + 1 < list.length && list[last + 1].e - start < SNIPPET) last++;
  const end = last === list.length - 1 ? text.length : list[last].e;
  const head = start ? '… ' : '';
  return {
    text: head + text.slice(start, end).trim() + (end < text.length ? ' …' : ''),
    marks: marksOf(list.slice(from, last + 1), asked, NEAR).map(
      ([s, e]) => [s - start + head.length, e - start + head.length] as Mark,
    ),
  };
}

const KIND_ORDER: Record<SearchKind, number> = {
  page: 0,
  course: 1,
  lesson: 2,
  service: 3,
  grant: 4,
  book: 5,
  guide: 6,
  test: 7,
  news: 8,
  help: 9,
};
/* Darajalar: 0 — nomi aynan shu; 1 — nomi shundan boshlanadi; 2 — hamma so'zi nomida; 3 — nomida, so'z ichida yoki
   imlo xatosi bilan; 4 — nomi, muallifi va turi birgalikda; 5 — matnida; 6 — uzun so'rovning ko'p qismi mos. */
function rank(doc: SearchDoc, q: Query, asked: Asked[]) {
  if (q.number !== null && (doc.kind === 'lesson' || doc.kind === 'test')) {
    if (doc.topic === q.number) return { tier: (doc.kind === 'test') === q.test ? 0 : 2, score: 1 };
    // «6-mavzu testi» — boshqa mavzularning testi kerak emas
    if (doc.topic && q.words.length > 1) return null;
  }
  const names = [doc.title, ...(doc.names || [])];
  let tier = 9,
    score = 0;
  const better = (t: number, s: number) => {
    if (t < tier || (t === tier && s > score)) {
      tier = t;
      score = s;
    }
  };
  const got = asked.map(() => 0);
  for (const name of names) {
    const list = words(name);
    if (!list.length) continue;
    const flat = list.map((t) => t.f).join(' ');
    if (flat === q.joined) better(0, 1);
    else if (q.joined.length > 1 && flat.startsWith(q.joined))
      better(1, q.joined.length / flat.length);
    const each = asked.map((a) => best(a, list));
    each.forEach((v, i) => (got[i] = Math.max(got[i], v)));
    const low = Math.min(...each);
    const sum = each.reduce((n, v) => n + v, 0) / each.length;
    if (low >= NEAR) better(2, sum + asked.length / (list.length * 10));
    else if (low > 0) better(3, sum + asked.length / (list.length * 10));
    // qo'shib yozilgan: «biznesreja»
    else if (
      asked.length === 1 &&
      q.joined.length >= 6 &&
      flat.replace(/ /g, '').includes(q.joined)
    )
      better(3, INNER);
  }
  if (tier <= 3) return { tier, score };
  const about = words([doc.from, doc.words].filter(Boolean).join(' · '));
  const wide = asked.map((a, i) => Math.max(got[i], best(a, about)));
  const mean = wide.reduce((n, v) => n + v, 0) / wide.length;
  if (Math.min(...wide) > 0) return { tier: 4, score: mean };
  // matnidan: nomida topilmagan so'zlarning hammasi bitta parchada bo'lsin (imlo xatosi matnda qidirilmaydi)
  if (q.number === null && doc.parts?.length) {
    let place: SearchPart | null = null,
      most = 0;
    for (const p of doc.parts) {
      const folded = p.text === undefined ? p.folded : (p.folded ?? foldText(p.text));
      let sum = 0,
        ok = true;
      for (let i = 0; i < asked.length && ok; i++) {
        const v = within(asked[i], folded);
        if (v) sum += v;
        else if (wide[i] >= NEAR) sum += 0.1;
        else ok = false;
      }
      // so'zlar yonma-yon tursa — aynan shu ibora
      if (ok && asked.length > 1 && folded.includes(' ' + q.joined)) sum += 1;
      if (ok && sum > most) {
        most = sum;
        place = p;
      }
    }
    if (place) return { tier: 5, score: most / asked.length, place };
  }
  const missing = wide.filter((v) => v < INNER).length;
  if (asked.length >= 3 && missing <= Math.floor(asked.length / 3)) return { tier: 6, score: mean };
  return null;
}

function toHit(doc: SearchDoc, asked: Asked[], place?: SearchPart, text = ''): SearchHit {
  const { names, words: extra, parts, langs, order, ...open } = doc;
  void names;
  void extra;
  void langs;
  void order;
  const marks = marksOf(words(doc.title), asked);
  const hit: SearchHit = { ...open, ...(marks.length ? { marks } : {}) };
  const piece = place && snippet(text, tokens(text), asked);
  if (piece && place) {
    hit.text = piece.text;
    if (piece.marks.length) hit.textMarks = piece.marks;
    if (place.slide) hit.slide = place.slide;
    if (place.href) hit.href = place.href;
  } else if (parts?.[0]?.text && !parts[0].slide) {
    // nomi mos keldi: ostida qisqa tavsifi
    const lead = parts[0].text;
    hit.text = lead.length > SNIPPET ? lead.slice(0, SNIPPET).replace(/\s+\S*$/, '') + ' …' : lead;
  }
  return hit;
}

/** Ruxsat etilgan hujjatlar orasidan mos keladiganlari, eng mosi oldin. */
export function match(
  docs: SearchDoc[],
  q: Query,
): { doc: SearchDoc; hit: () => Promise<SearchHit> }[] {
  const asked = q.words.map(ask);
  if (!asked.length) return [];
  const rows: { doc: SearchDoc; tier: number; score: number; place?: SearchPart }[] = [];
  for (const raw of docs) {
    const doc = sealed(raw);
    const r = rank(doc, q, asked);
    if (r) rows.push({ doc, ...r });
  }
  const shut = (s: SearchState) => (s === 'locked' ? 1 : 0);
  const later = (d: SearchDoc) => (d.kind === 'test' && !q.test ? 1 : 0);
  rows.sort(
    (a, b) =>
      a.tier - b.tier ||
      later(a.doc) - later(b.doc) ||
      b.score - a.score ||
      shut(a.doc.state) - shut(b.doc.state) ||
      KIND_ORDER[a.doc.kind] - KIND_ORDER[b.doc.kind] ||
      (a.doc.order ?? 0) - (b.doc.order ?? 0) ||
      a.doc.title.localeCompare(b.doc.title, 'uz') ||
      (a.doc.id < b.doc.id ? -1 : 1),
  );
  return rows.map(({ doc, place }) => ({
    doc,
    hit: async () => toHit(doc, asked, place, place && (place.text ?? (await place.read()))),
  }));
}
