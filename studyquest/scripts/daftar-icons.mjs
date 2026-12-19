// 🖋 Daftar ikonkalari: lib/daftar-icons.ts dagi Lucide ikonkalarini public/skins/daftar/icons/*.svg ga yozadi
// va app/daftar-icons.css (faqat Daftar dizaynida ishlaydigan CSS niqoblari) ni yangilaydi.
// Ishga tushirish: node scripts/daftar-icons.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'package.json'));
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const lucide = require('lucide-react');

const src = readFileSync(join(root, 'lib/daftar-icons.ts'), 'utf8');
const names = [
  ...new Set([...src.matchAll(/^\s*'[^']+': '([a-z0-9-]+)',$/gm)].map((m) => m[1])),
].sort();
const pascal = (n) => n.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
const dir = join(root, 'public/skins/daftar/icons');
mkdirSync(dir, { recursive: true });
let css =
  "/* 🖋 AVTOMATIK: node scripts/daftar-icons.mjs (lib/daftar-icons.ts). Faqat Daftar dizaynida: emoji o'rniga\n" +
  "   bir xil chiziqli ikonka (CSS niqobi, rang — matn rangi). Asl dizaynga ta'sir qilmaydi, fayllar faqat\n" +
  "   Daftar ko'rsatilganda yuklanadi. */\n" +
  ":root[data-skin='daftar'] .emo[data-icon] {\n" +
  '  display: inline-block;\n  width: 1em;\n  height: 1em;\n  overflow: hidden;\n  vertical-align: -0.14em;\n' +
  '  line-height: 1;\n  text-indent: 200%;\n  white-space: nowrap;\n  background: currentColor;\n' +
  '  -webkit-mask: var(--emo) center / contain no-repeat;\n  mask: var(--emo) center / contain no-repeat;\n}\n';
for (const n of names) {
  const Icon = lucide[pascal(n)];
  if (!Icon) throw new Error('Lucide ikonkasi topilmadi: ' + n);
  const svg = renderToStaticMarkup(React.createElement(Icon, { size: 24, strokeWidth: 1.75 }))
    .replace(/ class="[^"]*"/, '')
    .replace('stroke="currentColor"', 'stroke="#000"');
  writeFileSync(join(dir, n + '.svg'), svg + '\n');
  css += `:root[data-skin='daftar'] .emo[data-icon='${n}'] {\n  --emo: url('/skins/daftar/icons/${n}.svg');\n}\n`;
}
writeFileSync(join(root, 'app/daftar-icons.css'), css);
console.log(names.length + ' ta ikonka yozildi');
