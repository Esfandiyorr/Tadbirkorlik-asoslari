'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { ImagePick } from '../image-pick';
import { SitePicture, openSiteImageEditor } from '../site-content';
import { visualPath } from '@/lib/site-visuals';
import { tr } from '@/lib/points';
import { useL } from './common';
import {
  BOOK_MAX,
  BOOK_MAX_R2,
  LIBRARY_KIND,
  LIBRARY_KINDS,
  LIBRARY_LANGUAGES,
  LIBRARY_LANGUAGE_NAME,
  type LibraryItem,
  type LibraryKind,
  type LibraryLanguage,
} from '@/lib/library';
import { countPages } from '@/lib/pdf-loader';
import type { LibraryStatsView } from '@/lib/server/library';
import { readTime } from '../library';

/* 📚 Sayt boshqaruvi → Kutubxona: kitob qo'shish — 📖 PDF fayl (sayt ichida o'qiladi) yoki havola; nom, muallif,
   izoh, muqova, 💎 — va o'chirish. Pastda — 📊 o'qish statistikasi (kim qancha o'qigan, qaysi kitob ko'p o'qilgan). */
const EMPTY = {
  kind: 'book' as LibraryKind,
  h: '',
  a: '',
  t: '',
  link: '',
  pro: false,
  language: '' as LibraryLanguage | '',
};

export function LibraryAdmin() {
  const L = useL();
  const { lang, request, toast } = useApp();
  const [items, setItems] = useState<LibraryItem[] | null>(null),
    // ☁️ kitob fayllari qayerda: Cloudflare R2 yoki sayt bazasi
    [storage, setStorage] = useState<'r2' | 'db'>('db'),
    [error, setError] = useState(''),
    [f, setF] = useState(EMPTY),
    [cover, setCover] = useState<Blob | null>(null),
    [pdf, setPdf] = useState<{ file: File; pages?: number } | null>(null),
    [upload, setUpload] = useState(''),
    [busy, setBusy] = useState(''),
    [stats, setStats] = useState<LibraryStatsView | null>(null),
    [pdfKey, setPdfKey] = useState(0);
  useEffect(() => {
    let live = true;
    request('/api/platform?view=libraryStats')
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => live && setStats(v))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [request, items?.length]);
  useEffect(() => {
    let live = true;
    request('/api/platform?view=library')
      .then(async (r) => {
        const v = await r.json();
        if (!r.ok) throw new Error(v.error);
        if (live) {
          setItems(v.items || []);
          setStorage(v.storage === 'r2' ? 'r2' : 'db');
        }
      })
      .catch((e) => live && setError((e as Error).message));
    return () => {
      live = false;
    };
  }, [request]);
  const linkOk = /^https:\/\/\S+$/.test(f.link.trim());
  // PDF bo'lsa — havola shart emas
  const sourceOk = pdf ? !f.link.trim() || linkOk : linkOk;
  async function pickPdf(file: File | undefined) {
    if (!file) return setPdf(null);
    if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf')
      return toast(L('Faqat PDF fayl tanlang.', 'Choose a PDF file.', 'Выберите PDF-файл.'));
    const max = storage === 'r2' ? BOOK_MAX_R2 : BOOK_MAX;
    if (file.size > max)
      return toast(
        L(
          `Fayl ${max / 1048576} MB dan oshmasin.`,
          `The file must be under ${max / 1048576} MB.`,
          `Файл не больше ${max / 1048576} МБ.`,
        ),
      );
    setPdf({ file });
    if (!f.h.trim()) setF((x) => ({ ...x, h: file.name.replace(/\.pdf$/i, '').slice(0, 120) }));
    // sahifalar soni — kitob kartasida ko'rsatiladi
    countPages(file)
      .then((pages) => setPdf((cur) => (cur?.file === file ? { file, pages } : cur)))
      .catch(() =>
        toast(
          L(
            'PDF ochilmadi — fayl buzilgan bo‘lishi mumkin.',
            'The PDF could not be opened — it may be damaged.',
            'PDF не открылся — возможно, файл повреждён.',
          ),
        ),
      );
  }
  async function add(e: FormEvent) {
    e.preventDefault();
    setBusy('add');
    try {
      const body = new FormData();
      body.set(
        'input',
        JSON.stringify({
          op: 'add',
          kind: f.kind,
          h: f.h.trim(),
          ...(f.link.trim() ? { link: f.link.trim() } : {}),
          ...(pdf
            ? { upload: { size: pdf.file.size, ...(pdf.pages ? { pages: pdf.pages } : {}) } }
            : {}),
          ...(f.a.trim() ? { a: f.a.trim() } : {}),
          ...(f.t.trim() ? { t: f.t.trim() } : {}),
          ...(f.language ? { language: f.language } : {}),
          ...(f.pro ? { pro: true } : {}),
        }),
      );
      if (cover) body.set('file', cover, 'muqova.' + (cover.type.split('/')[1] || 'png'));
      const r = await request('/api/site/library', { method: 'POST', body }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Xatolik');
      setItems(v.items || []);
      if (pdf && v.put) {
        // ☁️ R2: fayl brauzerdan to'g'ridan-to'g'ri R2 ga yuklanadi (Vercel orqali o'tmaydi)
        await new Promise<void>((resolve, reject) => {
          const x = new XMLHttpRequest();
          x.open('PUT', v.put);
          x.setRequestHeader('Content-Type', 'application/pdf');
          x.upload.onprogress = (e) =>
            e.lengthComputable &&
            setUpload(
              L(
                `Kitob yuklanmoqda: ${Math.round((e.loaded / e.total) * 100)}%`,
                `Uploading the book: ${Math.round((e.loaded / e.total) * 100)}%`,
                `Загрузка книги: ${Math.round((e.loaded / e.total) * 100)}%`,
              ),
            );
          x.onload = () =>
            x.status >= 200 && x.status < 300
              ? resolve()
              : reject(new Error('R2: ' + x.status + ' — bucket CORS sozlamasini tekshiring.'));
          x.onerror = () =>
            reject(
              new Error(
                L(
                  'Fayl R2 ga yuklanmadi — internetni va bucket CORS sozlamasini tekshiring.',
                  'Upload to R2 failed — check the connection and the bucket CORS settings.',
                  'Не удалось загрузить в R2 — проверьте интернет и настройки CORS бакета.',
                ),
              ),
            );
          x.send(pdf.file);
        });
        const done = await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'library', input: { op: 'finish', id: v.id } }),
        });
        const fin = await done.json();
        if (!done.ok) throw new Error(fin.error || 'Xatolik');
        setItems(fin.items || []);
      } else if (pdf && v.chunks) {
        // 📖 PDF bo'laklab yuklanadi (har biri 2,5 MB gacha)
        for (let n = 0; n < v.chunks; n++) {
          setUpload(
            L(
              `Kitob yuklanmoqda: ${Math.round((n / v.chunks) * 100)}%`,
              `Uploading the book: ${Math.round((n / v.chunks) * 100)}%`,
              `Загрузка книги: ${Math.round((n / v.chunks) * 100)}%`,
            ),
          );
          const part = new FormData();
          part.set('book', v.id);
          part.set('n', String(n));
          part.set('chunk', pdf.file.slice(n * v.chunk, (n + 1) * v.chunk), 'part.bin');
          const c = await request('/api/site/library', { method: 'POST', body: part });
          if (!c.ok) throw new Error((await c.json().catch(() => ({}))).error || 'Xatolik');
        }
        const done = await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'library', input: { op: 'finish', id: v.id } }),
        });
        const fin = await done.json();
        if (!done.ok) throw new Error(fin.error || 'Xatolik');
        setItems(fin.items || []);
      }
      setF({ ...EMPTY, kind: f.kind, language: f.language });
      setCover(null);
      setPdf(null);
      setPdfKey((k) => k + 1);
      toast('📚 ' + L('Manba qo‘shildi', 'Resource added', 'Материал добавлен'));
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy('');
      setUpload('');
    }
  }
  async function remove(x: LibraryItem) {
    if (!window.confirm(L(`«${x.h}» o‘chirilsinmi?`, `Delete “${x.h}”?`, `Удалить «${x.h}»?`)))
      return;
    setBusy('rm' + x.id);
    try {
      const r = await request('/api/platform', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'library', input: { op: 'remove', id: x.id } }),
        }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || 'Xatolik');
      setItems(v.items || []);
      toast(L('O‘chirildi', 'Deleted', 'Удалено'));
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy('');
    }
  }
  if (error) return <p className="error-state">{error}</p>;
  if (!items) return <div className="skeleton h-64" />;
  return (
    <div className="bo-live">
      <form className="bo-form" onSubmit={(e) => void add(e)}>
        <h3>➕ {L('Yangi manba', 'New resource', 'Новый материал')}</h3>
        <div className="bo-row">
          <label>
            {L('Turi', 'Kind', 'Тип')}
            <select
              className="input"
              value={f.kind}
              onChange={(e) => setF({ ...f, kind: e.target.value as LibraryKind })}
            >
              {LIBRARY_KINDS.map((k) => (
                <option key={k} value={k}>
                  {LIBRARY_KIND[k].icon} {tr(lang, ...LIBRARY_KIND[k].name)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {L('Tili', 'Language', 'Язык')}
            <select
              className="input"
              value={f.language}
              onChange={(e) => setF({ ...f, language: e.target.value as LibraryLanguage | '' })}
            >
              <option value="">{L('Ko‘rsatilmagan', 'Unspecified', 'Не указан')}</option>
              {LIBRARY_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LIBRARY_LANGUAGE_NAME[l]}
                </option>
              ))}
            </select>
          </label>
          <label>
            {L('Muallif yoki manba', 'Author or source', 'Автор или источник')}
            <input
              className="input"
              maxLength={100}
              value={f.a}
              onChange={(e) => setF({ ...f, a: e.target.value })}
              placeholder={L(
                'Masalan: Robert Kiyosaki',
                'E.g. Robert Kiyosaki',
                'Например: Роберт Кийосаки',
              )}
            />
          </label>
        </div>
        <label>
          {L('Nomi', 'Title', 'Название')}
          <input
            className="input"
            required
            minLength={2}
            maxLength={120}
            value={f.h}
            onChange={(e) => setF({ ...f, h: e.target.value })}
            placeholder={L(
              'Masalan: «Boy ota, kambag‘al ota»',
              'E.g. “Rich Dad Poor Dad”',
              'Например: «Богатый папа, бедный папа»',
            )}
          />
        </label>
        <label>
          {L(
            'Qisqa izoh (ixtiyoriy)',
            'Short description (optional)',
            'Краткое описание (необязательно)',
          )}
          <textarea
            className="input"
            rows={2}
            maxLength={600}
            value={f.t}
            onChange={(e) => setF({ ...f, t: e.target.value })}
            placeholder={L(
              'Nima haqida va kimga foydali',
              'What it is about and who it helps',
              'О чём и кому полезно',
            )}
          />
        </label>
        <label className="bo-file">
          📖 {L('Kitob fayli (PDF)', 'Book file (PDF)', 'Файл книги (PDF)')}
          <input
            key={pdfKey}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => void pickPdf(e.target.files?.[0])}
          />
          <small className="bo-hint">
            {pdf
              ? `${pdf.file.name} · ${(pdf.file.size / 1048576).toFixed(1)} MB` +
                (pdf.pages
                  ? ' · ' + L(`${pdf.pages} bet`, `${pdf.pages} pages`, `${pdf.pages} стр.`)
                  : '')
              : L(
                  storage === 'r2'
                    ? `Talabalar kitobni sayt ichida o‘qiydi (telefonda ham). ☁️ Cloudflare R2 da saqlanadi, ${BOOK_MAX_R2 / 1048576} MB gacha.`
                    : `Talabalar kitobni sayt ichida o‘qiydi (telefonda ham). ${BOOK_MAX / 1048576} MB gacha; R2 ulanmagani uchun sayt bazasida — hammasi 300 MB gacha.`,
                  storage === 'r2'
                    ? `Students read it right on the site (phones too). ☁️ Stored in Cloudflare R2, up to ${BOOK_MAX_R2 / 1048576} MB.`
                    : `Students read it right on the site (phones too). Up to ${BOOK_MAX / 1048576} MB; without R2 books are kept in the site database — 300 MB in total.`,
                  storage === 'r2'
                    ? `Студенты читают прямо на сайте (и с телефона). ☁️ Хранится в Cloudflare R2, до ${BOOK_MAX_R2 / 1048576} МБ.`
                    : `Студенты читают прямо на сайте (и с телефона). До ${BOOK_MAX / 1048576} МБ; без R2 книги хранятся в базе сайта — всего до 300 МБ.`,
                )}
          </small>
        </label>
        <label>
          {pdf
            ? L('Havola (ixtiyoriy)', 'Link (optional)', 'Ссылка (необязательно)')
            : L('Havola (PDF bo‘lmasa)', 'Link (if no PDF)', 'Ссылка (если нет PDF)')}
          <input
            className="input"
            required={!pdf}
            maxLength={500}
            value={f.link}
            onChange={(e) => setF({ ...f, link: e.target.value })}
            placeholder="https://…"
            inputMode="url"
          />
        </label>
        {f.link.trim() && !linkOk && (
          <p className="bo-hint bo-bad">
            {L(
              'Havola https:// bilan boshlansin.',
              'The link must start with https://',
              'Ссылка должна начинаться с https://',
            )}
          </p>
        )}
        <ImagePick
          value={cover}
          onChange={setCover}
          max={600}
          hint={L(
            'Muqova rasmi (ixtiyoriy). Bo‘lmasa — rangli belgi chiqadi.',
            'Cover picture (optional). Without it a coloured icon is shown.',
            'Обложка (необязательно). Без неё показывается цветной значок.',
          )}
        />
        <label className="bo-check">
          <input
            type="checkbox"
            checked={f.pro}
            onChange={(e) => setF({ ...f, pro: e.target.checked })}
          />
          <span>
            💎{' '}
            {L(
              'Faqat obunachilar uchun (boshqalar nomini ko‘radi, lekin ocholmaydi)',
              'Premium only (others see the title but cannot open it)',
              'Только для подписчиков (остальные видят название, но не могут открыть)',
            )}
          </span>
        </label>
        <div className="bo-actions">
          <Button type="submit" disabled={busy === 'add' || f.h.trim().length < 2 || !sourceOk}>
            <Plus size={15} />{' '}
            {L('Kutubxonaga qo‘shish', 'Add to the library', 'Добавить в библиотеку')}
          </Button>
          {upload && (
            <span className="bo-hint" role="status">
              {upload}
            </span>
          )}
        </div>
        <p className="bo-hint">
          {L(
            'PDF kitob saytga yuklanadi va talabalar uni sayt ichida o‘qiydi: qayerda to‘xtagani, o‘qish vaqti va statistikasi saqlanadi. Yoki fayl o‘rniga havola bering (Google Drive, Telegram, lex.uz, YouTube). Faqat tarqatishga ruxsati bor (ochiq yoki o‘zingizniki) materiallarni joylang.',
            'A PDF book is uploaded and students read it right on the site: their place, reading time and statistics are kept. Or give a link instead (Google Drive, Telegram, lex.uz, YouTube). Post only materials you are allowed to share.',
            'PDF-книга загружается на сайт, и студенты читают её прямо здесь: сохраняются место, время чтения и статистика. Или укажите ссылку (Google Drive, Telegram, lex.uz, YouTube). Размещайте только материалы, которыми можно делиться.',
          )}
        </p>
      </form>
      <ul className="bo-list bo-lib-list">
        {items.map((x) => (
          <li key={x.id}>
            <SitePicture
              className="news-admin-img"
              imageKey={visualPath('library-items', x.id)}
              original={x.img}
              fallback={
                <span className="bo-lib-icon" aria-hidden="true">
                  {(LIBRARY_KIND[x.kind] || LIBRARY_KIND.other).icon}
                </span>
              }
            />
            <div>
              <b>
                {x.pro ? '💎 ' : ''}
                {x.h}
              </b>
              <small>
                {tr(lang, ...(LIBRARY_KIND[x.kind] || LIBRARY_KIND.other).name)}
                {x.a ? ' · ' + x.a : ''}
                {x.file
                  ? ' · 📖 PDF' +
                    (x.file.pages
                      ? ' · ' +
                        L(`${x.file.pages} bet`, `${x.file.pages} pages`, `${x.file.pages} стр.`)
                      : '')
                  : ''}
                {x.pdf ? ' · 📖 PDF' : ''}
                {x.language ? ' · ' + LIBRARY_LANGUAGE_NAME[x.language] : ''}
                {x.popular
                  ? ' · 🔥 ' + L('tayyor katalog', 'starter catalog', 'готовый каталог')
                  : ''}
                {x.readers ? ' · 👥 ' + x.readers : ''}
              </small>
              {x.link && <code>{x.link}</code>}
            </div>
            <span className="bo-row-btns">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  openSiteImageEditor(visualPath('library-items', x.id), {
                    shown: x.img,
                    label: x.h,
                  })
                }
              >
                {L('Muqova', 'Cover', 'Обложка')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy}
                aria-label={L('O‘chirish', 'Delete', 'Удалить') + ': ' + x.h}
                onClick={() => void remove(x)}
              >
                <Trash2 size={14} />
              </Button>
            </span>
          </li>
        ))}
        {!items.length && (
          <li className="muted">
            {L('Kutubxona hozircha bo‘sh.', 'The library is empty.', 'Библиотека пока пуста.')}
          </li>
        )}
      </ul>
      {stats && <LibraryStats stats={stats} />}
    </div>
  );
}

/** 📊 O'qish statistikasi: umumiy son, kitoblar bo'yicha va eng ko'p o'qiganlar. */
function LibraryStats({ stats }: { stats: LibraryStatsView }) {
  const L = useL();
  const { lang } = useApp();
  return (
    <section className="bo-card lib-admin-stats" aria-labelledby="lib-stats-admin">
      <h3 id="lib-stats-admin">
        📊 {L('O‘qish statistikasi', 'Reading statistics', 'Статистика чтения')}
      </h3>
      <div className="lib-tiles">
        <div className="lib-tile">
          <span>{L('O‘quvchilar', 'Readers', 'Читатели')}</span>
          <b>{stats.readers}</b>
        </div>
        <div className="lib-tile">
          <span>{L('Jami o‘qish vaqti', 'Total reading time', 'Всего времени')}</span>
          <b>{readTime(stats.seconds, lang)}</b>
        </div>
        <div className="lib-tile">
          <span>{L('So‘nggi 7 kun', 'Last 7 days', 'Последние 7 дней')}</span>
          <b>{readTime(stats.weekSeconds, lang)}</b>
        </div>
      </div>
      {stats.books.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{L('Kitob', 'Book', 'Книга')}</th>
                <th>{L('O‘qiganlar', 'Readers', 'Читали')}</th>
                <th>{L('Tugatganlar', 'Finished', 'Дочитали')}</th>
                <th>{L('Vaqt', 'Time', 'Время')}</th>
              </tr>
            </thead>
            <tbody>
              {stats.books.map((b) => (
                <tr key={b.id}>
                  <td>{b.title}</td>
                  <td>{b.readers}</td>
                  <td>{b.finished}</td>
                  <td>{readTime(b.seconds, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">
          {L(
            'Hali hech kim kitobni sayt ichida o‘qimagan.',
            'Nobody has read a book on the site yet.',
            'Пока никто не читал книги на сайте.',
          )}
        </p>
      )}
      {!!stats.people.length && (
        <>
          <h4>🏅 {L('Eng ko‘p o‘qiganlar', 'Top readers', 'Больше всех читали')}</h4>
          <ol className="lib-top">
            {stats.people.slice(0, 10).map((p, i) => (
              <li key={i}>
                <b>{p.name}</b>
                <span>
                  {readTime(p.seconds, lang)} ·{' '}
                  {L(`${p.books} kitob`, `${p.books} books`, `книг: ${p.books}`)}
                  {p.finished ? ' · ✅ ' + p.finished : ''}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
