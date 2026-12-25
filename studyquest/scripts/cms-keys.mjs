#!/usr/bin/env node
/* 🔑 10.1: sayt matnlarining barqaror kalitlari.

   Matn kodda uch tilda turadi: tr(lang, 'Davom etish', 'Continue', 'Продолжить', 'home.continue.button').
   Oxirgi argument — kalit. U matndan mustaqil: matn o'zgarsa ham kalit o'zgarmaydi, bir xil matnli ikki tugma
   ikki xil kalitga ega. O'zgaruvchi qismlar {name}, {count} ko'rinishida yoziladi va qiymatlari oltinchi argumentda
   beriladi — kalitlar ro'yxatida va bazada hech qachon shaxsiy qiymat bo'lmaydi.

     node scripts/cms-keys.mjs --write      — kalitsiz matnlarga kalit qo'yadi (kod o'zgaradi) va ro'yxatni yangilaydi
     node scripts/cms-keys.mjs --registry   — faqat ro'yxatni yangilaydi (lib/cms/texts.generated.json)
     node scripts/cms-keys.mjs --check      — ro'yxat kod bilan mosligini va kalitsiz matn yo'qligini tekshiradi

   Boshqariladigan fayllar va ularning sahifa/bo'lim nomlari — scripts/cms-pages.mjs. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { FILES, KEY_SECTIONS, PAGES, SECTIONS, SKIP } from './cms-pages.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'lib/cms/texts.generated.json');
const KEY = /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/;

const parse = (file, src) =>
  ts.createSourceFile(
    file,
    src,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
const isText = (n) => ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);
const isPlus = (n) => ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.PlusToken;
const bare = (n) => (ts.isParenthesizedExpression(n) ? bare(n.expression) : n);

/** Matn argumenti → [{text}|{expr}] bo'laklari; matn bo'lmasa — null. */
function pieces(node) {
  const n = bare(node);
  if (isText(n)) return [{ text: n.text }];
  if (ts.isTemplateExpression(n)) {
    const out = [{ text: n.head.text }];
    for (const s of n.templateSpans) out.push({ expr: s.expression }, { text: s.literal.text });
    return out;
  }
  if (isPlus(n)) {
    // l.order + 1 + '-mavzu': matnsiz yig'indi — arifmetika, bo'linmaydi
    const wordy = (x) => {
      const y = bare(x);
      return isPlus(y) ? wordy(y.left) || wordy(y.right) : isText(y) || ts.isTemplateExpression(y);
    };
    if (!wordy(n)) return null;
    const flat = (x) =>
      isPlus(bare(x)) && wordy(x) ? [...flat(bare(x).left), ...flat(bare(x).right)] : [x];
    const parts = flat(n);
    return parts.flatMap((x) => {
      const y = bare(x);
      return isText(y) || ts.isTemplateExpression(y) ? pieces(y) : [{ expr: x }];
    });
  }
  return null;
}
/** String(x) kabi yagona ifoda: boshqa tilda matn bo'lsa, u ham bo'lak hisoblanadi. */
const loose = (node) => pieces(node) || [{ expr: bare(node) }];

const SIMPLE = new Set(['String', 'Number', 'num', 'fmt', 'money', 'price', 'clock']);
function varName(expr) {
  const e = bare(expr);
  if (ts.isIdentifier(e)) return e.text;
  if (ts.isPropertyAccessExpression(e))
    return e.name.text === 'length' || e.name.text === 'size' ? 'count' : e.name.text;
  if (ts.isElementAccessExpression(e)) return varName(e.expression);
  if (ts.isNonNullExpression(e) || ts.isAsExpression(e)) return varName(e.expression);
  if (ts.isCallExpression(e)) {
    const f = ts.isIdentifier(e.expression) ? e.expression.text : '';
    if (e.arguments.length && (SIMPLE.has(f) || f.length < 3)) return varName(e.arguments[0]);
    if (f) return f;
    return e.arguments.length ? varName(e.arguments[0]) : varName(e.expression);
  }
  if (ts.isBinaryExpression(e)) return varName(e.left);
  if (ts.isConditionalExpression(e)) return 'qism';
  return 'qiymat';
}
const NICE = {
  n: 'count',
  len: 'count',
  rows: 'count',
  items: 'count',
  title: 'title',
  AVATAR_TOP: 'top',
  untilDate: 'date',
  dueText: 'date',
  formatSum: 'sum',
  classId: 'group',
  MASTERY_PCT: 'percent',
  KEEP_DAYS: 'days',
  d: 'days',
  h: 'hours',
  m: 'minutes',
  p: 'page',
  sec: 'seconds',
};
const camel = (s) =>
  /^[A-Z][A-Z0-9_]*$/.test(s) ? s.toLowerCase().replace(/_(\w)/g, (_, c) => c.toUpperCase()) : s;
const cleanVar = (s) => {
  const v = NICE[s] || camel(s).replace(/[^A-Za-z0-9]/g, '');
  return /^[A-Za-z]/.test(v) ? v[0].toLowerCase() + v.slice(1, 24) : 'v' + v;
};

/** lang === 'uz' ? A : lang === 'ru' ? C : B — uch tilli shartli matn. */
function ternary(n) {
  if (!ts.isConditionalExpression(n)) return null;
  const test = (c) =>
    ts.isBinaryExpression(c) &&
    c.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken &&
    c.left.getText() === 'lang' &&
    ts.isStringLiteral(c.right)
      ? c.right.text
      : '';
  const a = test(n.condition);
  const next = bare(n.whenFalse);
  if (!a || !ts.isConditionalExpression(next)) return null;
  const b = test(next.condition);
  if (!b || a === b) return null;
  const rest = ['uz', 'en', 'ru'].find((x) => x !== a && x !== b);
  const m = { [a]: n.whenTrue, [b]: next.whenTrue, [rest]: next.whenFalse };
  if (![m.uz, m.en, m.ru].every((x) => x && pieces(x))) return null;
  return [m.uz, m.en, m.ru];
}

/** Boshqariladigan matn chaqiruvi: {args: [uz, en, ru], key, vars, kind}. */
function call(n, words) {
  if (ts.isConditionalExpression(n)) {
    const args = ternary(n);
    return args && { form: 'ternary', args };
  }
  if (!ts.isCallExpression(n) || !ts.isIdentifier(n.expression)) return null;
  const f = n.expression.text;
  if (f === 't' && n.arguments.length >= 2 && ts.isStringLiteral(n.arguments[1])) {
    const w = words[n.arguments[1].text];
    return w ? { form: 't', word: n.arguments[1].text, texts: w, key: n.arguments[2] } : null;
  }
  const at = f === 'tr' ? 1 : f === 'L' ? 0 : -1;
  if (at < 0 || n.arguments.length < at + 3) return null;
  const args = n.arguments.slice(at, at + 3);
  if (!args.some((x) => pieces(x))) return null;
  if (args.some((x) => ts.isPropertyAccessExpression(bare(x)))) return null;
  const key = n.arguments[at + 3];
  // L(uz, en, ru, undefined, {n}) — kaliti hali berilmagan, qiymatlari tayyor: --write kalitni shu o'ringa yozadi
  if (key && ts.isIdentifier(key) && key.text === 'undefined')
    return { form: f, args, hole: key, vars: n.arguments[at + 4] };
  return { form: f, args, key, vars: n.arguments[at + 4] };
}

const attrName = (a) => (ts.isJsxAttribute(a) ? a.name.getText() : '');
const tagName = (el) =>
  ts.isJsxElement(el) ? el.openingElement.tagName.getText() : el.tagName?.getText?.() || '';
/** Element turi: tugma, sarlavha, matn, maydon namunasi … */
function kindOf(n) {
  let empty = false;
  for (let p = n.parent, c = n; p; c = p, p = p.parent) {
    if (ts.isJsxAttribute(p)) {
      const a = attrName(p);
      if (a === 'placeholder') return 'placeholder';
      if (a === 'alt') return 'alt';
      if (a === 'title' || a.startsWith('aria')) return 'aria';
      if (/label|name|heading/i.test(a)) return 'label';
      return 'text';
    }
    if (ts.isCallExpression(p) && c !== p.expression) {
      const f = p.expression.getText();
      if (/^(toast|setError|fail|alert)$/.test(f)) return f === 'toast' ? 'message' : 'error';
      if (/confirm$/.test(f)) return 'message';
    }
    if (ts.isNewExpression(p) && /Error$/.test(p.expression.getText())) return 'error';
    if (ts.isPropertyAssignment(p)) {
      const k = p.name.getText();
      if (/^(label|name|title|h)$/.test(k)) return 'label';
      return 'text';
    }
    if (ts.isJsxElement(p)) {
      const tag = tagName(p);
      const cls = p.openingElement.attributes.getText();
      if (/empty|soft-empty/.test(cls)) empty = true;
      if (/^(button|Button|summary)$/.test(tag)) return 'button';
      if (tag === 'a' || tag === 'Link') return 'label';
      if (/^h[1-6]$/.test(tag)) return 'title';
      if (/^(label|legend|option|th|dt)$/.test(tag)) return 'label';
      if (/^(p|li|dd|td|small|figcaption|blockquote)$/.test(tag))
        return empty || /empty/.test(p.parent?.openingElement?.attributes?.getText?.() || '')
          ? 'empty'
          : 'text';
    }
    if (ts.isFunctionDeclaration(p) && p.parent === n.getSourceFile()) break;
  }
  return empty ? 'empty' : 'text';
}
/** Eng tashqi funksiya (komponent) nomi — bo'lim shu bo'yicha. */
function owner(n) {
  const sf = n.getSourceFile();
  let name = '';
  for (let p = n.parent; p; p = p.parent) {
    if (ts.isFunctionDeclaration(p) && p.name && p.parent === sf) name = p.name.text;
    else if (
      ts.isVariableDeclaration(p) &&
      p.parent?.parent?.parent === sf &&
      ts.isIdentifier(p.name)
    )
      name = p.name.text;
  }
  return name || 'top';
}
/** Kirish oynasi: matn qaysi qadamda (ro'yxatdan o'tish yoki kirish) turgani. */
function registerStep(n) {
  for (let p = n.parent, c = n; p; c = p, p = p.parent)
    if (ts.isIfStatement(p) && c === p.thenStatement) {
      const cond = p.expression.getText();
      if (/step === '/.test(cond)) return /'(register|student|group|pending)'/.test(cond);
    }
  return false;
}

const SLUG_SKIP = new Set(['the', 'a', 'an', 'to', 'of', 'is', 'are', 'your', 'you', 'and', 'or']);
function slug(texts) {
  const strip = (x) => (x || '').replace(/\{\w+\}/g, ' ').trim();
  const s = [texts[1], texts[0]].map(strip).find((x) => /[a-z]/i.test(x)) || '';
  const words = s
    .normalize('NFD')
    .toLowerCase()
    .replace(/[’'‘ʻʼ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const good = words.filter((w) => !SLUG_SKIP.has(w));
  const pick = (good.length ? good : words).slice(0, 4);
  while (pick.join('-').length > 34 && pick.length > 1) pick.pop();
  return pick.join('-').slice(0, 34) || 'text';
}

const q = (s) => {
  const hasSingle = s.includes("'");
  const body = s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
  return hasSingle && !s.includes('"') ? '"' + body + '"' : "'" + body.replace(/'/g, "\\'") + "'";
};

function words() {
  const src = fs.readFileSync(path.join(ROOT, 'lib/i18n.ts'), 'utf8');
  const out = {};
  const go = (n) => {
    if (ts.isVariableDeclaration(n) && n.name.getText() === 'words') {
      const obj = ts.isAsExpression(n.initializer) ? n.initializer.expression : n.initializer;
      for (const p of obj.properties)
        out[p.name.getText()] = p.initializer.elements.map((e) => e.text);
    }
    ts.forEachChild(n, go);
  };
  go(parse('i18n.ts', src));
  return out;
}

const place = (file, fn, reg) => {
  const s = SECTIONS[file + '#' + fn] || SECTIONS[file] || [FILES[file], ''];
  return reg ? ['register', s[1] || 'Ro‘yxatdan o‘tish oynasi'] : [s[0] || FILES[file], s[1]];
};

function run({ write }) {
  const W = words();
  const entries = new Map();
  const problems = [];
  const missing = [];
  const pending = [];
  const add = (e, where) => {
    const old = entries.get(e.key);
    if (old && JSON.stringify(old.d) !== JSON.stringify(e.d))
      problems.push(`Kalit takrorlangan, matni boshqa: ${e.key} (${where})`);
    if (!KEY.test(e.key)) problems.push(`Kalit shakli noto‘g‘ri: ${e.key} (${where})`);
    if (!old) entries.set(e.key, KEY_SECTIONS[e.key] ? { ...e, s: KEY_SECTIONS[e.key] } : e);
  };
  for (const rel of Object.keys(FILES)) {
    const file = path.join(ROOT, rel);
    const src = fs.readFileSync(file, 'utf8');
    const sf = parse(rel, src);
    const line = (n) => rel + ':' + (sf.getLineAndCharacterOfPosition(n.getStart()).line + 1);
    const made = new Map();
    /** Tugun matni: ichidagi boshqariladigan chaqiruvlar almashtirilgan holda. */
    const text = (node) => {
      const start = node.getStart(),
        end = node.getEnd();
      const inner = [];
      const find = (x) => {
        if (x !== node && made.has(x)) return void inner.push(x);
        ts.forEachChild(x, find);
      };
      if (made.has(node)) return made.get(node)();
      find(node);
      let out = '',
        at = start;
      for (const x of inner.sort((a, b) => a.getStart() - b.getStart())) {
        out += src.slice(at, x.getStart()) + made.get(x)();
        at = x.getEnd();
      }
      return out + src.slice(at, end);
    };
    const go = (n) => {
      const c = call(n, W);
      if (c) {
        const fn = owner(n);
        if (SKIP.has(fn)) return void ts.forEachChild(n, go);
        const reg = /legacy-auth/.test(rel) && registerStep(n);
        const [page, section] = place(rel, fn, reg);
        const kind = kindOf(n);
        let texts,
          vars = [];
        if (c.form === 't') texts = [...c.texts];
        else {
          const seen = new Map();
          const used = new Set();
          texts = c.args.map((a) =>
            loose(a)
              .map((p) => {
                if (p.text !== undefined) return p.text;
                const id = p.expr.getText().replace(/\s+/g, ' ');
                if (!seen.has(id)) {
                  let v = cleanVar(varName(p.expr)),
                    i = 2;
                  const base = v;
                  while (used.has(v)) v = base + i++;
                  used.add(v);
                  seen.set(id, v);
                  vars.push([v, p.expr]);
                }
                return '{' + seen.get(id) + '}';
              })
              .join(''),
          );
        }
        // 'uz-UZ' kabi til kodi — ko'rinadigan matn emas
        const hasLetters =
          texts.some((x) => /\p{L}/u.test(x.replace(/\{\w+\}/g, ''))) &&
          !texts.every((x) => /^[a-z]{2}-[A-Z]{2}$/.test(x));
        if (hasLetters) {
          const keyed = c.key && ts.isStringLiteral(c.key) ? c.key.text : '';
          if (c.key && !keyed) {
            // hisoblanadigan kalit — qo'lda ro'yxatga olingan (lib/cms/extra-texts.ts)
          } else if (keyed) {
            const v = [...new Set([...texts.join(' ').matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
            add(
              { key: keyed, p: page, s: section, k: kind, d: texts, ...(v.length ? { v } : {}) },
              line(n),
            );
          } else {
            missing.push(line(n) + ' ' + texts[0].slice(0, 60));
            pending.push({ page, section, kind, texts, vars, n, c, rel, made, text });
          }
        }
      }
      ts.forEachChild(n, go);
    };
    go(sf);
    if (write) {
      const mine = pending.filter((x) => x.rel === rel && !x.key);
      for (const x of mine) {
        const base = `${x.page}.${slug(x.texts)}`;
        let key = `${base}.${x.kind}`,
          i = 2;
        while (entries.has(key)) key = `${base}-${i++}.${x.kind}`;
        x.key = key;
        add(
          {
            key,
            p: x.page,
            s: x.section,
            k: x.kind,
            d: x.texts,
            ...(x.c.hole
              ? { v: [...new Set([...x.texts.join(' ').matchAll(/\{(\w+)\}/g)].map((m) => m[1]))] }
              : x.vars.length
                ? { v: x.vars.map((v) => v[0]) }
                : {}),
          },
          line(x.n),
        );
        made.set(x.n, () => {
          if (x.c.hole)
            return (
              src.slice(x.n.getStart(), x.c.hole.getStart()) +
              q(key) +
              src.slice(x.c.hole.getEnd(), x.n.getEnd())
            );
          if (x.c.form === 't') return `t(lang, ${q(x.c.word)}, ${q(key)})`;
          // o'zgaruvchisiz matnga faqat kalit qo'shiladi — matn qatorlariga tegilmaydi
          if (x.c.form !== 'ternary' && !x.vars.length) {
            const end = x.c.args[2].getEnd();
            return src.slice(x.n.getStart(), end) + `, ${q(key)}` + src.slice(end, x.n.getEnd());
          }
          const f = x.c.form === 'L' ? 'L(' : 'tr(lang, ';
          const v = x.vars.length
            ? ', { ' +
              x.vars
                .map(([name, e]) => {
                  const s = text(e);
                  return s === name ? name : `${name}: ${s}`;
                })
                .join(', ') +
              ' }'
            : '';
          return `${f}${x.texts.map(q).join(', ')}, ${q(key)}${v})`;
        });
      }
      if (mine.length) {
        const out = text(sf);
        fs.writeFileSync(file, src.slice(0, sf.getStart()) + out + src.slice(sf.getEnd()));
      }
    }
  }
  const list = [...entries.values()].sort((a, b) => a.key.localeCompare(b.key, 'en'));
  return { list, problems, missing };
}

const mode = process.argv[2] || '--check';
export function collect() {
  return run({ write: false });
}
export const registryText = (list) =>
  JSON.stringify({ pages: PAGES, texts: list }, null, 0)
    .replace(/\},\{"key"/g, '},\n{"key"')
    .replace('"texts":[', '"texts":[\n') + '\n';
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { list, problems, missing } = run({ write: mode === '--write' });
  for (const p of problems) console.error('✘ ' + p);
  if (mode === '--check') {
    for (const m of missing) console.error('✘ Kalitsiz matn: ' + m);
    const same = fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === registryText(list);
    if (!same) console.error('✘ Ro‘yxat eskirgan: npm run cms:keys');
    process.exit(problems.length || missing.length || !same ? 1 : 0);
  }
  fs.writeFileSync(OUT, registryText(list));
  console.log(`Kalitlar: ${list.length}${mode === '--write' ? `, yangi: ${missing.length}` : ''}`);
  process.exit(problems.length ? 1 : 0);
}
