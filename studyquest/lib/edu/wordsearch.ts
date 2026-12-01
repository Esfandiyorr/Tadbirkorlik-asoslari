/* 🔎 So'zlarni qidirish jadvali: so'zlar to'r ichiga 8 yo'nalishda joylanadi, bo'sh kataklar tasodifiy harflar.
   O‘ va G‘ — bitta katak (o'zbek imlosi), qolgan belgi va bo'shliqlar tashlab yuboriladi. */

export type Cell = [number, number];
export type WordSearch = {
  size: number;
  grid: string[][];
  placed: { w: string; cells: Cell[] }[];
  skipped: string[];
};
export const DIRS_EASY: Cell[] = [
  [0, 1],
  [1, 0],
];
export const DIRS_MEDIUM: Cell[] = [...DIRS_EASY, [1, 1], [-1, 1]];
export const DIRS_HARD: Cell[] = [...DIRS_MEDIUM, [0, -1], [-1, 0], [-1, -1], [1, -1]];
const FILL = 'ABDEFGHIJKLMNOPQRSTUVXYZ';

/** So'zni kataklarga bo'lish: «O‘ZBEK» → [Oʻ, Z, B, E, K]. */
export function wordCells(word: string) {
  const s = word
    .toUpperCase()
    .replace(/([OG])[‘’ʻʼ'`]/g, '$1ʻ')
    .replace(/[^A-ZʻА-ЯЁЎҚҒҲ]/g, '');
  const out: string[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i + 1] === 'ʻ') {
      out.push(s[i] + 'ʻ');
      i++;
    } else if (s[i] !== 'ʻ') out.push(s[i]);
  }
  return out;
}

/** Seed bilan tasodif (bir xil jadvalni qayta yasash va chop etish uchun). */
export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeWordSearch(
  words: string[],
  size: number,
  dirs: Cell[],
  rnd: () => number,
): WordSearch {
  const grid: string[][] = Array.from({ length: size }, () => Array(size).fill(''));
  const placed: WordSearch['placed'] = [];
  const skipped: string[] = [];
  const list = words
    .map((w) => ({ w, cells: wordCells(w) }))
    .filter((x) => x.cells.length >= 2)
    .sort((a, b) => b.cells.length - a.cells.length);
  for (const { w, cells } of list) {
    if (cells.length > size) {
      skipped.push(w);
      continue;
    }
    let ok = false;
    for (let t = 0; t < 300 && !ok; t++) {
      const [dr, dc] = dirs[Math.floor(rnd() * dirs.length)];
      const r0 = Math.floor(rnd() * size),
        c0 = Math.floor(rnd() * size);
      const r1 = r0 + dr * (cells.length - 1),
        c1 = c0 + dc * (cells.length - 1);
      if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;
      let fits = true;
      for (let k = 0; k < cells.length && fits; k++) {
        const v = grid[r0 + dr * k][c0 + dc * k];
        if (v && v !== cells[k]) fits = false;
      }
      if (!fits) continue;
      const pos: Cell[] = [];
      for (let k = 0; k < cells.length; k++) {
        grid[r0 + dr * k][c0 + dc * k] = cells[k];
        pos.push([r0 + dr * k, c0 + dc * k]);
      }
      placed.push({ w, cells: pos });
      ok = true;
    }
    if (!ok) skipped.push(w);
  }
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++)
      if (!grid[r][c]) grid[r][c] = FILL[Math.floor(rnd() * FILL.length)];
  return { size, grid, placed, skipped };
}

/** Ikki katak orasidagi to'g'ri chiziq (gorizontal, vertikal yoki diagonal) — aks holda null. */
export function lineCells(a: Cell, b: Cell): Cell[] | null {
  const dr = Math.sign(b[0] - a[0]),
    dc = Math.sign(b[1] - a[1]);
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  if (!(a[0] === b[0] || a[1] === b[1] || Math.abs(b[0] - a[0]) === Math.abs(b[1] - a[1])))
    return null;
  return Array.from({ length: n + 1 }, (_, k) => [a[0] + dr * k, a[1] + dc * k] as Cell);
}
export const sameCells = (x: Cell[], y: Cell[]) =>
  x.length === y.length &&
  (x.every((c, i) => c[0] === y[i][0] && c[1] === y[i][1]) ||
    x.every((c, i) => c[0] === y[y.length - 1 - i][0] && c[1] === y[y.length - 1 - i][1]));
