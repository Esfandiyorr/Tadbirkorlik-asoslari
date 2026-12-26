import 'server-only';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type PDFKit from 'pdfkit';
import { qrMatrix } from '../qr';

/* 📄 19: CV'ni PDF qilish. Hammasi serverning o'zida: tashqi xizmat yo'q, vaqtinchalik fayl ham yozilmaydi.
   Shrift — Noto Sans (assets/fonts, SIL OFL 1.1): o'zbek lotini (o‘ g‘ ʼ), o'zbek kirilli (ў қ ғ ҳ), rus va Yevropa
   harflari bor. PDF ichiga faqat ishlatilgan harflar qo'shiladi, matn nusxa olinadi va qidiriladi.

   Sahifalash: har qator o'lchab chiqiladi va o'zi qo'yiladi. Sig'magan qator keyingi betga o'tadi, uzun so'z va havola
   qator ichida bo'linadi — matn kesilmaydi. Bo'sh maydon uchun joy qoldirilmaydi: berilmagan narsa chizilmaydi.
   Shriftda yo'q belgi (masalan, emoji) o'rniga katakcha chiqarilmaydi: u tushiriladi va missing ro'yxatida aytiladi. */
export type CvMark = { kind: 'ok' | 'wait'; text: string };
export type CvEntry = {
  title: string;
  sub?: string;
  when?: string;
  text?: string;
  /** ko'rinadigan yozuv va u ochadigan manzil */
  link?: { text: string; url: string };
  mark?: CvMark;
  /** sertifikat tekshiruvi manzili — yonida QR-kod chiziladi */
  qr?: string;
};
export type CvSection = {
  title: string;
  text?: string;
  /** qisqa yozuvlar bitta satrda: ko'nikma va tillar */
  tags?: string[];
  entries?: CvEntry[];
};
export type CvDoc = {
  /** fayl xossasidagi nom */
  title: string;
  lang: string;
  name: string;
  headline?: string;
  contacts: { text: string; url?: string }[];
  sections: CvSection[];
  /** oxiridagi izoh: belgilar nimani bildiradi */
  foot?: string;
};
export type CvPdf = { bytes: Buffer; pages: number; missing: string[] };

const A4 = { w: 595.28, h: 841.89 };
const M = 48;
const W = A4.w - M * 2;
const BOTTOM = A4.h - 52;
const INK = '#1c2330',
  SOFT = '#5b6472',
  ACCENT = '#1f4b8f',
  LINE = '#cfd6e2',
  GOOD = '#1c7a47';
/** Juda uzun CV serverni band qilmasin (bir odamning yozuvlari cheklangan, bu — oxirgi to'siq). */
const MAX_PAGES = 40;

const fontFile = (name: string) => path.join(process.cwd(), 'assets', 'fonts', name);
let fonts: Promise<[Buffer, Buffer]> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all([
    readFile(fontFile('NotoSans-Regular.ttf')),
    readFile(fontFile('NotoSans-Bold.ttf')),
  ]).catch((e) => {
    fonts = null;
    throw e;
  }));

type Glyphs = { hasGlyphForCodePoint(cp: number): boolean };
type Weight = 'r' | 'b';
type Style = { w?: Weight; size: number; color?: string; gap?: number };

export async function renderCv(cv: CvDoc): Promise<CvPdf> {
  const [regular, bold] = await loadFonts();
  const { default: PDFDocument } = await import('pdfkit');
  const doc = new PDFDocument({
    size: [A4.w, A4.h],
    margin: 0,
    bufferPages: true,
    autoFirstPage: false,
    font: regular as unknown as string,
    lang: cv.lang,
    displayTitle: true,
    info: { Title: cv.title, Creator: 'UniStay', Producer: 'UniStay' },
  });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((yes, no) => {
    doc.on('data', (b: Buffer) => chunks.push(b));
    doc.on('end', () => yes(Buffer.concat(chunks)));
    doc.on('error', no);
  });
  doc.registerFont('r', regular as unknown as string);
  doc.registerFont('b', bold as unknown as string);
  doc.font('r');
  const glyphs = (doc as unknown as { _font: { font: Glyphs } })._font.font;
  const missing = new Set<string>();

  /** Ko'rinmas va boshqaruv belgilarisiz, shriftda bor harflar bilan. */
  const clean = (s: string) => {
    let out = '';
    for (const ch of s.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ')) {
      const cp = ch.codePointAt(0)!;
      if (ch === '\n') out += ch;
      else if (/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\uFE00-\uFE0F]/u.test(ch)) continue;
      else if (/\s/u.test(ch)) out += ' ';
      else if (glyphs.hasGlyphForCodePoint(cp)) out += ch;
      else missing.add(ch);
    }
    return out;
  };
  const measure = (s: string, st: Style) =>
    doc
      .font(st.w || 'r')
      .fontSize(st.size)
      .widthOfString(s);
  const high = (st: Style) => st.size * 1.36 + (st.gap || 0);

  /** Matnni qatorlarga bo'lish; sig'magan so'z (havola, uzun familiya) belgi bo'yicha bo'linadi. */
  function wrap(text: string, st: Style, width: number): string[] {
    const lines: string[] = [];
    for (const para of clean(text).split('\n')) {
      let line = '';
      for (const word of para.split(/ +/).filter(Boolean)) {
        const next = line ? line + ' ' + word : word;
        if (measure(next, st) <= width) {
          line = next;
          continue;
        }
        if (line) lines.push(line);
        line = '';
        let rest = word;
        while (measure(rest, st) > width) {
          let cut = cutAt(rest, st, width);
          // havola va qo'shma so'z imkon bo'lsa ajratuvchisidan keyin bo'linadi
          const soft = Math.max(
            ...['/', '-', '.', '_', '&', '?', '='].map((c) => rest.lastIndexOf(c, cut - 1)),
          );
          if (soft > cut * 0.5) cut = soft + 1;
          lines.push(rest.slice(0, cut));
          rest = rest.slice(cut);
        }
        line = rest;
      }
      if (line) lines.push(line);
    }
    return lines;
  }
  function cutAt(word: string, st: Style, width: number) {
    let fit = 0;
    for (const { index, segment } of new Intl.Segmenter('uz', { granularity: 'grapheme' }).segment(
      word,
    )) {
      const end = index + segment.length;
      if (measure(word.slice(0, end), st) > width) return fit || end;
      fit = end;
    }
    return fit;
  }

  let y = M;
  const page = () => {
    if (doc.bufferedPageRange().count >= MAX_PAGES) throw new Error('cv-too-long');
    doc.addPage();
    y = M;
  };
  page();
  const need = (h: number) => {
    if (y + h > BOTTOM && y > M) page();
  };
  const put = (s: string, x: number, st: Style, url?: string) => {
    doc
      .font(st.w || 'r')
      .fontSize(st.size)
      .fillColor(st.color || INK)
      .text(s, x, y, { lineBreak: false, ...(url ? { link: url } : {}) });
  };
  /** Qatorma-qator: betda joy tugasa davomi keyingisida. */
  const lines = (list: string[], x: number, st: Style, url?: string) => {
    for (const s of list) {
      need(high(st));
      put(s, x, st, url);
      y += high(st);
    }
  };

  /* ---------- bosh qism ---------- */
  const NAME: Style = { w: 'b', size: 23, color: INK };
  // uzun ism: avval kichrayadi, baribir sig'masa bir necha qatorga bo'linadi
  while (NAME.size > 16 && wrap(cv.name, NAME, W).length > 1) NAME.size--;
  if (wrap(cv.name, NAME, W).length > 1) NAME.size = 19;
  lines(wrap(cv.name, NAME, W), M, NAME);
  if (cv.headline) {
    y += 1;
    lines(wrap(cv.headline, { size: 11.5, color: ACCENT }, W), M, { size: 11.5, color: ACCENT });
  }
  if (cv.contacts.length) {
    y += 4;
    const st: Style = { size: 9.5, color: SOFT };
    const sep = '   ·   ';
    let x = M;
    const step = () => {
      x = M;
      y += high(st);
      need(high(st));
    };
    for (const c of cv.contacts) {
      const parts = wrap(c.text, st, W);
      if (x > M && (parts.length > 1 || x + measure(sep + parts[0], st) > M + W)) step();
      else if (x > M && parts.length) {
        put(sep, x, { ...st, color: LINE });
        x += measure(sep, st);
      }
      parts.forEach((s, i) => {
        if (i) step();
        put(s, x, st, c.url);
        x += measure(s, st);
      });
    }
    y += high(st);
  }
  y += 8;
  doc.rect(M, y, W, 1.6).fill(ACCENT);
  y += 6;

  /* ---------- bo'limlar ---------- */
  const HEAD: Style = { w: 'b', size: 11.5, color: ACCENT };
  const BODY: Style = { size: 10, gap: 0.6 };
  /** «- …» va «• …» qatorlari ro'yxat bo'lib chiqadi. */
  function prose(text: string, x: number, width: number) {
    for (const raw of text.split('\n')) {
      const m = raw.match(/^\s*[-–—•*]\s+(.*)$/);
      const list = wrap(m ? m[1] : raw, BODY, m ? width - 11 : width);
      if (!list.length) continue;
      if (m) {
        need(high(BODY));
        doc.circle(x + 3, y + 7.2, 1.3).fill(SOFT);
      }
      lines(list, m ? x + 11 : x, BODY);
    }
  }
  const MARK: Style = { size: 8.2 };
  function mark(m: CvMark, x: number) {
    need(high(MARK));
    const color = m.kind === 'ok' ? GOOD : SOFT;
    doc.lineWidth(1.1).strokeColor(color).lineJoin('round').lineCap('round');
    if (m.kind === 'ok')
      doc
        .moveTo(x + 0.6, y + 6.2)
        .lineTo(x + 2.8, y + 8.4)
        .lineTo(x + 7, y + 3.4)
        .stroke();
    else {
      doc.circle(x + 3.6, y + 5.9, 3.1).stroke();
      doc
        .moveTo(x + 3.6, y + 4.2)
        .lineTo(x + 3.6, y + 6)
        .lineTo(x + 4.9, y + 6.7)
        .stroke();
    }
    const list = wrap(m.text, MARK, W - 11);
    lines(list, x + 11, { ...MARK, color });
  }
  const QR = 50;
  function qr(url: string, x: number, top: number) {
    const cells = qrMatrix(url),
      n = cells.length,
      s = QR / n;
    doc.save();
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++)
        if (cells[r][c]) doc.rect(x + c * s, top + r * s, s + 0.05, s + 0.05);
    doc.fill('#000000').restore();
    doc.link(x, top, QR, QR, url);
  }
  function entry(e: CvEntry) {
    const T: Style = { w: 'b', size: 10.5 };
    const D: Style = { size: 9.2, color: SOFT };
    const when = e.when ? wrap(e.when, D, 130) : [];
    const side = Math.max(0, ...when.map((s) => measure(s, D)));
    const right = e.qr ? QR + 14 : 0;
    const width = W - right;
    const title = wrap(e.title, T, width - (side ? side + 12 : 0));
    // sarlavha keyingi betda yolg'iz qolmasin; QR yozuvi bilan bitta betda
    need(
      Math.max(
        high(T) * Math.min(title.length, 3) + (e.text || e.sub ? high(BODY) : 0),
        e.qr ? QR + 4 : 0,
      ),
    );
    const top = y;
    const at = doc.bufferedPageRange().count;
    when.forEach((s, i) => {
      y = top + i * high(D);
      put(s, M + width - measure(s, D), D);
    });
    y = top;
    lines(title, M, T);
    if (doc.bufferedPageRange().count === at) y = Math.max(y, top + when.length * high(D));
    if (e.sub) lines(wrap(e.sub, { size: 10, color: SOFT }, width), M, { size: 10, color: SOFT });
    if (e.text) prose(e.text, M, width);
    if (e.link) {
      const L: Style = { size: 9.2, color: ACCENT };
      lines(wrap(e.link.text, L, width), M, L, e.link.url);
    }
    if (e.mark) mark(e.mark, M);
    if (e.qr) {
      const end = y;
      y = top;
      if (doc.bufferedPageRange().count === at) {
        qr(e.qr, M + W - QR, top + 1);
        y = Math.max(end, top + QR + 4);
      } else y = end;
    }
    y += 6;
  }
  for (const s of cv.sections) {
    const tags = s.tags?.map(clean).filter((x) => x.trim()) || [];
    if (!s.text?.trim() && !tags.length && !s.entries?.length) continue; // bo'sh bo'lim chizilmaydi
    y += 8;
    need(high(HEAD) + 5 + (s.entries?.[0]?.qr ? QR + 8 : 34));
    lines(wrap(s.title, HEAD, W), M, HEAD);
    doc.rect(M, y + 1, W, 0.7).fill(LINE);
    y += 6;
    if (s.text) prose(s.text, M, W);
    if (tags.length)
      lines(wrap(tags.join('  ·  '), { ...BODY, gap: 2 }, W), M, { ...BODY, gap: 2 });
    for (const e of s.entries || []) entry(e);
    if (!s.entries?.length) y += 4;
  }
  if (cv.foot) {
    const F: Style = { size: 8, color: SOFT };
    y += 6;
    const list = wrap(cv.foot, F, W);
    need(high(F) * list.length);
    lines(list, M, F);
  }

  /* ---------- bet raqamlari ---------- */
  const { count } = doc.bufferedPageRange();
  if (count > 1)
    for (let i = 0; i < count; i++) {
      doc.switchToPage(i);
      const s = `${i + 1} / ${count}`,
        st: Style = { size: 8.5, color: SOFT };
      y = A4.h - 34;
      put(s, M + W - measure(s, st), st);
    }
  doc.end();
  return { bytes: await done, pages: count, missing: [...missing].slice(0, 30) };
}
