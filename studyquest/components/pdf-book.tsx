'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { useApp } from './provider';
import { useReaderGestures } from './reader-controls';
import { readBookPosition, writeBookPosition } from '@/lib/book-position';
import { tr } from '@/lib/points';

export function PdfBook({ id, url }: { id: string; url: string }) {
  const { lang } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const [book, setBook] = useState<PDFDocumentProxy>();
  const [part, setPart] = useState(() => readBookPosition(id).part);
  const [zoom, setZoom] = useState(1);
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState(false);
  const [rendering, setRendering] = useState(true);
  const [pageText, setPageText] = useState('');
  const area = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const count = book?.numPages ?? 0;
  const index = count ? Math.min(part, count - 1) : 0;
  const go = useCallback(
    (next: number) => {
      if (count) setPart(Math.min(count - 1, Math.max(0, next)));
    },
    [count],
  );
  useReaderGestures(index, count, !!count && !failed, go);

  useEffect(() => {
    let active = true;
    let task: PDFDocumentLoadingTask | undefined;
    import('pdfjs-dist')
      .then(async ({ getDocument, GlobalWorkerOptions }) => {
        if (!active) return;
        GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url,
        ).toString();
        task = getDocument({ url, withCredentials: false, useWasm: false });
        const next = await task.promise;
        if (active) setBook(next);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      void task?.destroy().catch(() => {});
    };
  }, [url]);

  useEffect(() => {
    if (!area.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(area.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!book || !width || failed) return;
    let active = true;
    let task: RenderTask | undefined;
    const node = sheet.current;
    setRendering(true);
    setPageText('');
    node?.replaceChildren();
    book
      .getPage(index + 1)
      .then(async (page) => {
        if (!active || !node) return;
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(width / size.width, 1.65) * zoom });
        const density = Math.min(
          window.devicePixelRatio || 1,
          2,
          Math.sqrt(12_000_000 / (viewport.width * viewport.height)),
        );
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width * density);
        canvas.height = Math.ceil(viewport.height * density);
        canvas.style.width = `${Math.ceil(viewport.width)}px`;
        canvas.style.height = `${Math.ceil(viewport.height)}px`;
        canvas.setAttribute('aria-hidden', 'true');
        task = page.render({ canvas, viewport, transform: [density, 0, 0, density, 0, 0] });
        await task.promise;
        if (!active) return;
        node.replaceChildren(canvas);
        area.current?.scrollTo(0, 0);
        setRendering(false);
        writeBookPosition(id, { part: index, offset: 0 });
        const text = await page.getTextContent().catch(() => null);
        if (active && text)
          setPageText(text.items.flatMap((item) => ('str' in item ? [item.str] : [])).join(' '));
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      task?.cancel();
    };
  }, [book, failed, id, index, width, zoom]);

  function jump(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const n = Number(new FormData(e.currentTarget).get('page'));
    if (Number.isSafeInteger(n)) go(n - 1);
  }

  return (
    <div className="book-pdf-view">
      {count > 0 && !failed && (
        <div className="book-tools">
          <form className="book-tools-row" onSubmit={jump}>
            <label className="book-pdf-number">
              {L('Sahifa', 'Page', 'Страница')}
              <input
                key={index}
                name="page"
                type="number"
                min={1}
                max={count}
                defaultValue={index + 1}
                required
              />
              <span>/ {count}</span>
            </label>
            <button className="book-control" type="submit">
              {L('O‘tish', 'Go', 'Перейти')}
            </button>
          </form>
          <select
            value={zoom}
            aria-label={L('Masshtab', 'Zoom', 'Масштаб')}
            onChange={(e) => setZoom(Number(e.target.value))}
          >
            <option value={1}>{L('Eniga mos', 'Fit width', 'По ширине')}</option>
            <option value={1.25}>125%</option>
            <option value={1.5}>150%</option>
            <option value={2}>200%</option>
          </select>
        </div>
      )}
      <div className="book-pdf-stage" ref={area}>
        {failed ? (
          <div className="book-message" role="alert">
            <p>
              {L(
                'PDF bu oynada ochilmadi.',
                'The PDF could not open here.',
                'PDF не открылся в этом окне.',
              )}
            </p>
            <a href={url} target="_blank" rel="noopener noreferrer" className="book-control">
              {L('Asl PDFni ochish', 'Open original PDF', 'Открыть исходный PDF')}{' '}
              <ArrowUpRight size={17} aria-hidden="true" />
            </a>
          </div>
        ) : (
          <>
            {rendering && (
              <p className="book-message" role="status">
                {L('Sahifa yuklanmoqda…', 'Loading page…', 'Загрузка страницы…')}
              </p>
            )}
            <div className="book-pdf-sheet" ref={sheet} />
            {pageText && <p className="sr-only">{pageText}</p>}
          </>
        )}
      </div>
      {count > 0 && !failed && (
        <nav className="book-pages" aria-label={L('PDF sahifalari', 'PDF pages', 'Страницы PDF')}>
          <button
            className="book-control"
            type="button"
            onClick={() => go(index - 1)}
            disabled={index === 0}
          >
            <ArrowLeft size={17} aria-hidden="true" /> {L('Oldingi', 'Previous', 'Назад')}
          </button>
          <span aria-live="polite">
            {index + 1} / {count}
          </span>
          <button
            className="book-control"
            type="button"
            onClick={() => go(index + 1)}
            disabled={index + 1 === count}
          >
            {L('Keyingi', 'Next', 'Далее')} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
