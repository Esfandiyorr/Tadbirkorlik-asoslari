/* 🔁 O'zbek tili: lotin ↔ kirill (1995-yilgi lotin alifbosi qoidalari). Katta-kichik harflar saqlanadi. */

const APOS = "[‘’ʻʼ'`]";
const L2C: [RegExp, string][] = [
  [new RegExp('O' + APOS, 'g'), 'Ў'],
  [new RegExp('o' + APOS, 'g'), 'ў'],
  [new RegExp('G' + APOS, 'g'), 'Ғ'],
  [new RegExp('g' + APOS, 'g'), 'ғ'],
  [/SH/g, 'Ш'],
  [/Sh/g, 'Ш'],
  [/sh/g, 'ш'],
  [/CH/g, 'Ч'],
  [/Ch/g, 'Ч'],
  [/ch/g, 'ч'],
  [/YO/g, 'Ё'],
  [/Yo/g, 'Ё'],
  [/yo/g, 'ё'],
  [/YU/g, 'Ю'],
  [/Yu/g, 'Ю'],
  [/yu/g, 'ю'],
  [/YA/g, 'Я'],
  [/Ya/g, 'Я'],
  [/ya/g, 'я'],
  [/YE/g, 'Е'],
  [/Ye/g, 'Е'],
  [/ye/g, 'е'],
];
const SINGLE: Record<string, string> = {
  a: 'а',
  b: 'б',
  d: 'д',
  f: 'ф',
  g: 'г',
  h: 'ҳ',
  i: 'и',
  j: 'ж',
  k: 'к',
  l: 'л',
  m: 'м',
  n: 'н',
  o: 'о',
  p: 'п',
  q: 'қ',
  r: 'р',
  s: 'с',
  t: 'т',
  u: 'у',
  v: 'в',
  x: 'х',
  y: 'й',
  z: 'з',
  c: 'ц',
  w: 'в',
};
const VOWELS_C = 'аеёиоуўэюяАЕЁИОУЎЭЮЯ';
export function toCyrillic(s: string) {
  let out = s;
  for (const [re, v] of L2C) out = out.replace(re, v);
  // tutuq belgisi (ʼ) — ъ (o‘/g‘ allaqachon almashtirilgan)
  out = out.replace(new RegExp(APOS, 'g'), 'ъ');
  let res = '';
  for (let i = 0; i < out.length; i++) {
    const ch = out[i],
      lo = ch.toLowerCase(),
      up = ch !== lo;
    if (lo === 'e') {
      // so'z boshida yoki unlidan keyin — э, aks holda — е
      const prev = out[i - 1] || ' ';
      const start =
        !/[\p{L}ъ]/u.test(prev) || VOWELS_C.includes(prev) || 'aeiou'.includes(prev.toLowerCase());
      res += start ? (up ? 'Э' : 'э') : up ? 'Е' : 'е';
    } else if (SINGLE[lo]) res += up ? SINGLE[lo].toUpperCase() : SINGLE[lo];
    else res += ch;
  }
  return res;
}

const C2L: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  ғ: 'g‘',
  д: 'd',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  қ: 'q',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ў: 'o‘',
  ф: 'f',
  х: 'x',
  ҳ: 'h',
  ц: 's',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: 'ʼ',
  ы: 'i',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};
export function toLatin(s: string) {
  let res = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i],
      lo = ch.toLowerCase(),
      up = ch !== lo;
    let v: string | undefined;
    if (lo === 'е') {
      const prev = s[i - 1] || ' ';
      v =
        !/\p{L}/u.test(prev) || VOWELS_C.includes(prev) || prev === 'ъ' || prev === 'ь'
          ? 'ye'
          : 'e';
    } else if (lo === 'ц') {
      const prev = s[i - 1] || ' ';
      v = /\p{L}/u.test(prev) && VOWELS_C.includes(prev) ? 'ts' : 's';
    } else v = C2L[lo];
    if (v === undefined) {
      res += ch;
      continue;
    }
    if (!up || !v) res += v;
    else {
      // keyingi harf ham katta bo'lsa (SHAHAR) — SH, aks holda (Shahar) — Sh
      const next = s[i + 1] || '';
      const allCaps = next && next !== next.toLowerCase();
      res += allCaps ? v.toUpperCase() : v.charAt(0).toUpperCase() + v.slice(1);
    }
  }
  return res;
}
