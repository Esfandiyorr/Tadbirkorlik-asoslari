'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Minus,
  Moon,
  Plus,
  Scroll,
  Sun,
} from 'lucide-react';
import { useApp } from './provider';
import { broke, reached } from './usage';
import { tr } from '@/lib/points';
import { loadPdfJs, type PdfDocument } from '@/lib/pdf-loader';
import { pdfLink, type LibraryItem, type MyReading, type ReadProgress } from '@/lib/library';
import type { Vars } from '@/lib/cms/runtime';

/* 📖 Kitob o'qish muhiti (sayt ichida, telefon ham): PDF bo'laklar bilan yuklanadi va pdf.js bilan chiziladi.
   · Sahifalar ketma-ket (pastga aylantirib) — faqat ko'rinadiganlari chiziladi, katta kitob ham tez ochiladi.
   · Kattalashtirish, 3 xil fon (oq, 📜 sariq qog'oz, 🌙 tungi), to'liq ekran, sahifaga o'tish, ← → tugmalari.
   · Havoladagi PDF (masalan, katalogdagi «O‘tkan kunlar») ham shu yerda ochiladi — manba sayti brauzerga
     ruxsat bermasa, kitobni o'sha saytda ochish havolasi ko'rsatiladi.
   · Qayerda to'xtagani va o'qish vaqti saqlanadi (faqat sahifa ochiq va faol bo'lganda sanaladi) —
     keyingi safar o'sha sahifadan davom etadi; kutubxonada statistika bo'lib ko'rinadi. */

type Theme = 'light' | 'sepia' | 'dark';
const THEME_KEY = 'sq-reader-theme';
const ZOOMS = [0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5, 1.75, 2, 2.5];
const SAVE_EVERY = 20;
const IDLE = 90;

export function BookReader({
  item,
  progress,
  onClose,
  onSaved,
  onStale,
  preview,
}: {
  /** saytga yuklangan (file) yoki havoladagi PDF kitob */
  item: LibraryItem;
  progress?: ReadProgress;
  onClose: () => void;
  onSaved: (r: MyReading) => void;
  /** o'qish paytida fayl yangi versiyaga almashgan — ro'yxat qayta olinadi va yangi nusxa ochiladi */
  onStale?: () => void;
  /** xodim ko'rib chiqyapti — o'qish vaqti va joyi saqlanmaydi */
  preview?: boolean;
}) {
  const { lang, request } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [loaded, setLoaded] = useState(0),
    [error, setError] = useState(''),
    [blocked, setBlocked] = useState(false),
    [doc, setDoc] = useState<PdfDocument | null>(null),
    [ratio, setRatio] = useState(1.414),
    [page, setPage] = useState(1),
    [zoom, setZoom] = useState(3),
    [width, setWidth] = useState(0),
    [theme, setTheme] = useState<Theme>('light'),
    [full, setFull] = useState(false),
    [resume, setResume] = useState(0),
    [chrome, setChrome] = useState(true);
  const root = useRef<HTMLDivElement>(null),
    scroller = useRef<HTMLDivElement>(null),
    slots = useRef<(HTMLDivElement | null)[]>([]),
    rendered = useRef(new Map<number, number>()),
    tasks = useRef(new Map<number, { cancel: () => void }>()),
    active = useRef(0),
    lastMove = useRef(Date.now()),
    pageRef = useRef(1),
    jumped = useRef(false),
    savedRef = useRef(onSaved),
    staleRef = useRef(onStale);
  savedRef.current = onSaved;
  staleRef.current = onStale;
  const file = item.file;
  const link = file ? null : pdfLink(item);
  const pages = doc?.numPages || file?.pages || 0;
  pageRef.current = page;

  // mavzu (fon) — shu brauzerda eslab qolinadi
  useEffect(() => {
    try {
      const t = localStorage.getItem(THEME_KEY) as Theme | null;
      if (t === 'sepia' || t === 'dark' || t === 'light') setTheme(t);
    } catch {}
  }, []);
  const pickTheme = (t: Theme) => {
    setTheme(t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {}
  };

  // 📥 kitobni bo'laklab yuklash (brauzer bo'laklarni saqlaydi — qayta ochilganda tez)
  useEffect(() => {
    let alive = true;
    let opened: PdfDocument | null = null;
    reached('book', 'read');
    setError('');
    setLoaded(0);
    (async () => {
      try {
        const pdf = await loadPdfJs();
        if (!file) {
          // 🔗 havoladagi PDF: brauzer to'g'ridan-to'g'ri yuklaydi (manba sayti ruxsat bersa)
          if (!link)
            throw new Error(
              L(
                'Kitob topilmadi.',
                'Book not found.',
                'Книга не найдена.',
                'library.book-not-found.error',
              ),
            );
          const task = pdf.getDocument({ url: link, rangeChunkSize: 512 * 1024 });
          task.onProgress = (p: { loaded: number; total: number }) => {
            if (alive && p.total) setLoaded(Math.min(1, p.loaded / p.total));
          };
          opened = await task.promise.catch((e: unknown) => {
            if (alive) setBlocked(true);
            throw e;
          });
        } else if (file.store === 'r2') {
          // ☁️ R2: imzolangan havola olinadi va pdf.js kitobni qismlab (Range) yuklaydi — katta kitob ham tez ochiladi
          const r = await request(`/api/site/library?book=${encodeURIComponent(item.id)}&url=1`);
          const v = await r.json().catch(() => ({}));
          if (!r.ok) throw Object.assign(new Error(v.error || 'Xatolik'), { status: r.status });
          const task = pdf.getDocument({ url: v.url, rangeChunkSize: 512 * 1024 });
          task.onProgress = (p: { loaded: number; total: number }) => {
            if (alive && p.total) setLoaded(Math.min(1, p.loaded / p.total));
          };
          opened = await task.promise;
        } else {
          const parts: Uint8Array[] = new Array(file.chunks);
          let done = 0;
          const get = async (n: number) => {
            const r = await request(
              `/api/site/library?book=${encodeURIComponent(item.id)}&n=${n}&v=${encodeURIComponent(file.v)}`,
            );
            if (!r.ok) {
              const e = await r.json().catch(() => ({}));
              if (e.code === 'NEW_VERSION' && alive) staleRef.current?.();
              throw Object.assign(new Error(e.error || 'Xatolik'), { status: r.status });
            }
            parts[n] = new Uint8Array(await r.arrayBuffer());
            done++;
            if (alive) setLoaded(done / file.chunks);
          };
          // ikkitadan parallel
          for (let n = 0; n < file.chunks; n += 2)
            await Promise.all([get(n), ...(n + 1 < file.chunks ? [get(n + 1)] : [])]);
          const data = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
          let at = 0;
          for (const p of parts) {
            data.set(p, at);
            at += p.length;
          }
          opened = await pdf.getDocument({ data }).promise;
        }
        const first = await opened.getPage(1);
        const vp = first.getViewport({ scale: 1 });
        if (!alive) return void opened.destroy();
        setRatio(vp.height / vp.width);
        setDoc(opened);
        reached('book', 'done');
        const from = Math.min(progress?.p || 1, opened.numPages);
        if (from > 1 && !progress?.done) setResume(from);
      } catch (e) {
        if (!alive) return;
        setError((e as Error).message);
        // ruxsat yo'qligi yoki kitob yangilangani — texnik xato emas
        if (![401, 403, 409].includes(Number((e as { status?: number }).status)))
          broke('book', 'read');
      }
    })();
    return () => {
      alive = false;
      tasks.current.forEach((t) => t.cancel());
      void opened?.destroy();
    };
    // kitob almashganda qayta yuklanadi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, file?.v, link]);

  // sahifa kengligi: ekran kengligiga moslanadi, kattalashtirish bilan
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const fit = () => setWidth(Math.min(el.clientWidth - 24, 860));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc]);
  const pageWidth = Math.max(200, Math.round(width * ZOOMS[zoom]));

  // 🖌 sahifani chizish (ko'rinadiganlarini)
  const draw = useCallback(
    async (n: number) => {
      const slot = slots.current[n - 1];
      if (!doc || !slot || rendered.current.get(n) === pageWidth) return;
      tasks.current.get(n)?.cancel();
      const p = await doc.getPage(n);
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const base = p.getViewport({ scale: 1 });
      const vp = p.getViewport({ scale: (pageWidth / base.width) * dpr });
      let canvas = slot.querySelector('canvas');
      if (!canvas) {
        canvas = document.createElement('canvas');
        slot.appendChild(canvas);
      }
      canvas.width = Math.floor(vp.width);
      canvas.height = Math.floor(vp.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const task = p.render({ canvasContext: ctx, viewport: vp });
      tasks.current.set(n, task);
      try {
        await task.promise;
        rendered.current.set(n, pageWidth);
        slot.classList.add('is-drawn');
      } catch {
        /* bekor qilindi */
      } finally {
        tasks.current.delete(n);
      }
    },
    [doc, pageWidth],
  );
  // kattalashtirilganda — qayta chiziladi
  useEffect(() => {
    rendered.current.clear();
  }, [pageWidth]);
  useEffect(() => {
    const el = scroller.current;
    if (!doc || !el || !width) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const n = Number((e.target as HTMLElement).dataset.n);
          if (e.isIntersecting) void draw(n);
          else if (rendered.current.size > 14) {
            // uzoqdagi sahifalar xotiradan bo'shatiladi (katta kitob telefonda ham ochilsin)
            const c = (e.target as HTMLElement).querySelector('canvas');
            if (c && Math.abs(n - pageRef.current) > 6) {
              c.width = 0;
              c.height = 0;
              rendered.current.delete(n);
              (e.target as HTMLElement).classList.remove('is-drawn');
            }
          }
        }
      },
      { root: el, rootMargin: '120% 0px' },
    );
    slots.current.forEach((s) => s && io.observe(s));
    return () => io.disconnect();
  }, [doc, width, draw]);

  // hozirgi sahifa — ekran yuqorisidan uchdan bir qismida turgan sahifa
  useEffect(() => {
    const el = scroller.current;
    if (!el || !doc) return;
    let raf = 0;
    const onScroll = () => {
      lastMove.current = Date.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const mark = el.getBoundingClientRect().top + el.clientHeight * 0.33;
        let best = pageRef.current;
        for (let i = 0; i < slots.current.length; i++) {
          const r = slots.current[i]?.getBoundingClientRect();
          if (r && r.top <= mark && r.bottom > mark) {
            best = i + 1;
            break;
          }
        }
        if (best !== pageRef.current) setPage(best);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [doc]);

  const go = useCallback((n: number, smooth = true) => {
    const target = slots.current[Math.max(0, Math.min(n, slots.current.length) - 1)];
    target?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' });
  }, []);
  // kattalashtirishda — o'sha sahifada qoladi
  const zoomTo = (z: number) => {
    const keep = pageRef.current;
    setZoom(Math.max(0, Math.min(ZOOMS.length - 1, z)));
    requestAnimationFrame(() => requestAnimationFrame(() => go(keep, false)));
  };

  // ⏱ o'qish vaqti va joyini saqlash
  const save = useCallback(
    async (final = false) => {
      if (!pages || preview) return;
      const dt = Math.min(120, active.current);
      if (!dt && !final) return;
      active.current = 0;
      try {
        const r = await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: final,
          body: JSON.stringify({
            action: 'libraryProgress',
            input: { id: item.id, p: pageRef.current, n: pages, dt },
          }),
        });
        if (r.ok) savedRef.current(await r.json());
      } catch {}
    },
    [item.id, pages, preview, request],
  );
  useEffect(() => {
    if (!doc) return;
    let since = 0;
    const tick = setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - lastMove.current < IDLE * 1000)
        active.current++;
      if (++since >= SAVE_EVERY) {
        since = 0;
        void save();
      }
    }, 1000);
    const touch = () => (lastMove.current = Date.now());
    window.addEventListener('pointermove', touch, { passive: true });
    window.addEventListener('keydown', touch);
    return () => {
      clearInterval(tick);
      window.removeEventListener('pointermove', touch);
      window.removeEventListener('keydown', touch);
      void save(true);
    };
  }, [doc, save]);
  // sahifa o'zgarganda (3 soniyadan keyin) joy saqlanadi
  useEffect(() => {
    if (!doc) return;
    const t = setTimeout(() => void save(true), 3000);
    return () => clearTimeout(t);
  }, [page, doc, save]);

  // ⌨️ tugmalar
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        go(pageRef.current + 1);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        go(pageRef.current - 1);
      } else if (e.key === 'Escape' && !document.fullscreenElement) onClose();
      else if (e.key === '+' || e.key === '=') zoomTo(zoom + 1);
      else if (e.key === '-') zoomTo(zoom - 1);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  // orqadagi sahifa aylanmasin
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen?.().catch(() => {});
  };
  // davom ettirish: saqlangan sahifaga o'tish
  useEffect(() => {
    if (!resume || !width || jumped.current) return;
    jumped.current = true;
    requestAnimationFrame(() => go(resume, false));
  }, [resume, width, go]);

  const pct = pages ? Math.round((page / pages) * 100) : 0;
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={root}
      className={'reader is-' + theme + (chrome ? '' : ' is-quiet')}
      role="dialog"
      aria-modal="true"
      aria-label={item.h}
    >
      <header className="reader-bar">
        <button
          type="button"
          className="reader-icon"
          onClick={onClose}
          aria-label={L(
            'Kutubxonaga qaytish',
            'Back to the library',
            'Назад в библиотеку',
            'library.back-library.aria',
          )}
        >
          <ArrowLeft size={20} />
        </button>
        <div className="reader-title">
          <b>{item.h}</b>
          {item.a && <small>{item.a}</small>}
        </div>
        <div className="reader-tools">
          <div
            className="reader-group"
            role="group"
            aria-label={L('Fon', 'Background', 'Фон', 'library.background.aria')}
          >
            {(
              [
                ['light', Sun, L('Oq fon', 'Light', 'Светлый', 'library.light.text')],
                ['sepia', Scroll, L('Qog‘oz fon', 'Paper', 'Бумага', 'library.paper.text')],
                ['dark', Moon, L('Tungi fon', 'Night', 'Ночной', 'library.night.text')],
              ] as const
            ).map(([t, Icon, label]) => (
              <button
                key={t}
                type="button"
                className={'reader-icon' + (theme === t ? ' is-on' : '')}
                aria-pressed={theme === t}
                aria-label={label}
                title={label}
                onClick={() => pickTheme(t)}
              >
                <Icon size={18} />
              </button>
            ))}
          </div>
          <div
            className="reader-group"
            role="group"
            aria-label={L('O‘lcham', 'Size', 'Размер', 'library.size.aria')}
          >
            <button
              type="button"
              className="reader-icon"
              aria-label={L('Kichraytirish', 'Zoom out', 'Уменьшить', 'library.zoom-out.aria')}
              disabled={zoom === 0}
              onClick={() => zoomTo(zoom - 1)}
            >
              <Minus size={18} />
            </button>
            <span className="reader-zoom">{Math.round(ZOOMS[zoom] * 100)}%</span>
            <button
              type="button"
              className="reader-icon"
              aria-label={L('Kattalashtirish', 'Zoom in', 'Увеличить', 'library.zoom-in.aria')}
              disabled={zoom === ZOOMS.length - 1}
              onClick={() => zoomTo(zoom + 1)}
            >
              <Plus size={18} />
            </button>
          </div>
          <button
            type="button"
            className="reader-icon reader-full"
            aria-label={
              full
                ? L(
                    'To‘liq ekrandan chiqish',
                    'Exit full screen',
                    'Выйти из полноэкранного режима',
                    'library.exit-full-screen.aria',
                  )
                : L('To‘liq ekran', 'Full screen', 'Полный экран', 'library.full-screen.aria')
            }
            onClick={toggleFull}
          >
            {full ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>
        </div>
        <span className="reader-progress" aria-hidden="true">
          <i style={{ width: pct + '%' }} />
        </span>
      </header>
      {error ? (
        <div className="reader-state" role="alert">
          <p>
            {blocked && link
              ? L(
                  'Bu kitob boshqa saytda saqlangan va u sayt kitobni bu yerda ochishga ruxsat bermadi. Uni o‘sha saytda o‘qishingiz mumkin.',
                  'This book is stored on another site, which does not let it open here. You can read it on that site.',
                  'Книга хранится на другом сайте, и он не разрешает открыть её здесь. Её можно читать на том сайте.',
                  'library.this-book-stored-on.text',
                )
              : error}
          </p>
          {blocked && link && (
            <a className="reader-btn" href={link} target="_blank" rel="noopener noreferrer">
              {L(
                'Manba saytida ochish',
                'Open on the source site',
                'Открыть на сайте',
                'library.open-on-source-site-2.label',
              )}{' '}
              ↗
            </a>
          )}
          <button type="button" className="reader-btn" onClick={onClose}>
            {L(
              'Kutubxonaga qaytish',
              'Back to the library',
              'Назад в библиотеку',
              'library.back-library-2.button',
            )}
          </button>
        </div>
      ) : !doc ? (
        <div className="reader-state" role="status">
          <span className="reader-book-anim" aria-hidden="true">
            📖
          </span>
          <p>
            {L(
              'Kitob ochilmoqda…',
              'Opening the book…',
              'Открываем книгу…',
              'library.opening-book.text',
            )}{' '}
            {Math.round(loaded * 100)}%
          </p>
          <span className="reader-load">
            <i style={{ width: Math.max(4, loaded * 100) + '%' }} />
          </span>
        </div>
      ) : (
        <div
          ref={scroller}
          className="reader-pages"
          tabIndex={0}
          onClick={(e) => {
            // sahifaga bir marta bosish — tugmalarni yashirish/ko'rsatish (o'qishga xalaqit bermasin)
            if ((e.target as HTMLElement).closest('.reader-page')) setChrome((c) => !c);
          }}
        >
          {Array.from({ length: doc.numPages }, (_, i) => (
            <div
              key={i}
              ref={(el) => {
                slots.current[i] = el;
              }}
              data-n={i + 1}
              className="reader-page"
              style={{ width: pageWidth, aspectRatio: String(1 / ratio) }}
              aria-label={L('{i}-bet', 'Page {i}', 'Страница {i}', 'library.page.aria', {
                i: i + 1,
              })}
            >
              <span className="reader-page-no">{i + 1}</span>
            </div>
          ))}
          <div className="reader-end">
            {L(
              '🎉 Kitob oxiri. Barakalla!',
              '🎉 The end of the book. Well done!',
              '🎉 Конец книги. Молодец!',
              'library.end-book-well-done.text',
            )}
          </div>
        </div>
      )}
      {doc && (
        <footer className="reader-foot">
          <button
            type="button"
            className="reader-icon"
            aria-label={L(
              'Oldingi bet',
              'Previous page',
              'Предыдущая страница',
              'library.previous-page.aria',
            )}
            disabled={page <= 1}
            onClick={() => go(page - 1)}
          >
            <ChevronLeft size={20} />
          </button>
          <input
            type="range"
            min={1}
            max={doc.numPages}
            value={page}
            aria-label={L(
              'Betga o‘tish',
              'Go to page',
              'Перейти к странице',
              'library.go-page.aria',
            )}
            onChange={(e) => {
              const n = Number(e.target.value);
              setPage(n);
              go(n, false);
            }}
          />
          <span className="reader-count">
            {page} / {doc.numPages}
          </span>
          <button
            type="button"
            className="reader-icon"
            aria-label={L(
              'Keyingi bet',
              'Next page',
              'Следующая страница',
              'library.next-page.aria',
            )}
            disabled={page >= doc.numPages}
            onClick={() => go(page + 1)}
          >
            <ChevronRight size={20} />
          </button>
        </footer>
      )}
      {doc && resume > 1 && (
        <div className="reader-resume" role="status">
          {L(
            '{resume}-betdan davom etyapsiz',
            'Continuing from page {resume}',
            'Продолжаете со страницы {resume}',
            'library.continuing-from-page.text',
            { resume },
          )}
          <button
            type="button"
            onClick={() => {
              setResume(0);
              go(1, false);
            }}
          >
            {L('Boshidan', 'From the start', 'С начала', 'library.from-start.button')}
          </button>
          <button
            type="button"
            aria-label={L('Yopish', 'Close', 'Закрыть', 'library.close-2.aria')}
            onClick={() => setResume(0)}
          >
            ✕
          </button>
        </div>
      )}
    </div>,
    document.body,
  );
}
