/** PDF ichidagi matn, betma-bet (sinovlar uchun). Harflar orasidagi bo'shliqlar bitta qilinadi. */
export async function pdfPages(bytes: Buffer): Promise<string[]> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await getDocument({
    data: new Uint8Array(bytes),
    useSystemFonts: false,
    verbosity: 0,
  }).promise;
  const out: string[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const c = await (await doc.getPage(n)).getTextContent();
    out.push(
      c.items
        .map((i) => ('str' in i ? i.str + (i.hasEOL ? ' ' : '') : ''))
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    );
  }
  await doc.destroy();
  return out;
}
/** Qator va bet bo'linishidan qat'i nazar taqqoslash uchun: bo'shliqsiz matn. */
export const dense = (s: string) => s.replace(/\s+/g, '');
