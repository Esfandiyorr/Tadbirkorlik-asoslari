'use client';
import { useEffect, useRef, useState } from 'react';
import { useWords } from './common';
import { loadPdfJs, type PdfDocument } from '@/lib/pdf-loader';

/* 📄 19: PDF'ni sayt ichida ko'rsatish — aynan yuklab olinadigan faylning o'zi chiziladi, shuning uchun ko'ringani va
   saqlangani bir xil bo'ladi. */
export function PdfPages({ file }: { file: Blob }) {
  const { L } = useWords();
  const [doc, setDoc] = useState<PdfDocument | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let live = true,
      open: PdfDocument | null = null;
    setBad(false);
    void (async () => {
      try {
        const pdf = await loadPdfJs();
        open = await pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
        if (live) setDoc(open);
        else void open.destroy();
      } catch {
        if (live) setBad(true);
      }
    })();
    return () => {
      live = false;
      setDoc(null);
      void open?.destroy();
    };
  }, [file]);
  if (bad)
    return (
      <p className="pp-note" role="status">
        {L(
          'Ko‘rinishni bu yerda chizib bo‘lmadi. PDFni yuklab olib oching.',
          'The preview could not be drawn here. Download the PDF to open it.',
          'Не удалось показать предпросмотр. Скачайте PDF и откройте его.',
          'passport.preview-failed.text',
        )}
      </p>
    );
  if (!doc) return <div className="pp-sheet is-wait" aria-busy="true" />;
  return (
    <div className="pp-sheets">
      {Array.from({ length: doc.numPages }, (_, i) => (
        <Sheet key={i} doc={doc} n={i + 1} />
      ))}
    </div>
  );
}
function Sheet({ doc, n }: { doc: PdfDocument; n: number }) {
  const { L } = useWords();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let task: { cancel: () => void } | null = null,
      live = true;
    void (async () => {
      const page = await doc.getPage(n);
      const canvas = ref.current;
      if (!live || !canvas) return;
      const size = page.getViewport({ scale: 1 });
      // ekran zichligida, lekin telefon xotirasini to'ldirmaydigan o'lchamda
      const width = Math.min(1400, canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
      const viewport = page.getViewport({ scale: width / size.width });
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const context = canvas.getContext('2d');
      if (!context) return;
      const work = page.render({ canvasContext: context, viewport });
      task = work;
      await work.promise;
      canvas.dataset.drawn = 'true';
    })().catch(() => {});
    return () => {
      live = false;
      task?.cancel();
    };
  }, [doc, n]);
  return (
    <canvas
      ref={ref}
      className="pp-sheet"
      role="img"
      aria-label={L('CV, {n}-bet', 'CV, page {n}', 'CV, страница {n}', 'passport.cv-page.aria', {
        n,
      })}
    />
  );
}
