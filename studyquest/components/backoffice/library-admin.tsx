'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCheck,
  Eye,
  PencilLine,
  Plus,
  Send,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { SitePicture, SiteVisual } from '../site-content';
import { Confirm, LoadFail, Pager, isStale, useAdminData } from '../admin/kit';
import { MaterialForm } from './library-form';
import { BookReader } from '../book-reader';
import { visualPath } from '@/lib/site-visuals';
import { downloadFile, libraryAct } from '@/lib/library-upload';
import {
  ACCESS_INFO,
  FILE_NAME,
  LIBRARY_FLAGS,
  LIBRARY_KIND,
  LIBRARY_LANGUAGE_NAME,
  STATE_INFO,
  fileType,
  readingDay,
  sizeText,
  type LibraryAdminItem,
  type LibraryAdminView,
  type LibraryState,
} from '@/lib/library';
import type { LibraryStatsView } from '@/lib/server/library';
import { readTime } from '../library';

/* 📚 10: kutubxona boshqaruvi — qoralama, tekshiruv, nashr, arxiv, fayl versiyasi, eskirganlik. Kutubxona mas'uli va
   administrator hammasini, moderator faqat tekshiruvdagi materialni ko'radi (chegarani server qo'yadi).
   Pastda — o'qish statistikasi. */
type Show = 'all' | LibraryState | 'flags';
const PAGE = 20;
const plainText = (s: string) => s.toLowerCase().replace(/[‘’ʻʼ'`]/g, '');

export function LibraryAdmin({ initial = '' }: { initial?: string }) {
  const { data: app, request, toast } = useApp();
  const {
    data,
    setData,
    error,
    busy: loading,
    load,
  } = useAdminData<LibraryAdminView>('/api/platform?view=libraryAdmin');
  const [show, setShow] = useState<Show>('all');
  const [q, setQ] = useState('');
  const [course, setCourse] = useState('');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<LibraryAdminItem | 'new' | null>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [ask, setAsk] = useState<{
    to: LibraryState | 'checked' | 'remove';
    items: LibraryAdminItem[];
  } | null>(null);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<LibraryAdminItem | null>(null);
  const items = useMemo(() => data?.items || [], [data]);
  // vazifadan ochilganda — faqat o'sha material
  const [only, setOnly] = useState(initial);
  useEffect(() => setOnly(initial), [initial]);
  const has = (x: LibraryAdminItem, s: Show) =>
    s === 'all' || (s === 'flags' ? x.flags.length > 0 : x.state === s);
  const words = plainText(q).split(/\s+/).filter(Boolean);
  const list = only
    ? items.filter((x) => x.id === only)
    : items.filter(
        (x) =>
          has(x, show) &&
          (!course || x.course === course) &&
          words.every((w) => plainText([x.h, x.a, x.t].join(' ')).includes(w)),
      );
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const at = Math.min(page, pages);
  const rows = list.slice((at - 1) * PAGE, at * PAGE);
  const picked = items.filter((x) => chosen.includes(x.id));
  const courses = (app?.courses || []).filter((c) => items.some((x) => x.course === c.id));
  const place = (x: LibraryAdminItem) =>
    [
      app?.courses.find((c) => c.id === x.course)?.title,
      app?.lessons.find((l) => l.id === x.lesson)?.title,
    ]
      .filter(Boolean)
      .join(' → ');

  async function send(input: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      setData(await libraryAct(request, input));
      setChosen([]);
      setAsk(null);
      setWhy('');
      toast(done);
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) {
        setAsk(null);
        await load();
      }
    } finally {
      setBusy(false);
    }
  }
  const refs = (l: LibraryAdminItem[]) => l.map(({ id, v }) => ({ id, v }));
  function run() {
    if (!ask) return;
    const { to, items: l } = ask;
    if (to === 'remove') return void send({ op: 'remove', id: l[0].id }, 'O‘chirildi.');
    if (to === 'checked')
      return void send(
        {
          op: 'checked',
          items: refs(l),
          reviewBy: readingDay(Date.now() + 365 * 86400_000),
        },
        'Dolzarb deb belgilandi.',
      );
    void send(
      {
        op: 'state',
        items: refs(l),
        to,
        ...(to === 'draft' && why.trim() ? { why: why.trim() } : {}),
      },
      STATE_INFO[to] + '.',
    );
  }
  if (!data && error)
    return <LoadFail detail={error.message} retry={() => void load()} busy={!!loading} />;
  if (!data) return <div className="skeleton h-64" />;
  const { can, storage } = data;
  const filters: Show[] = can.edit
    ? ['all', 'published', 'draft', 'review', 'archived', 'flags']
    : ['all'];
  return (
    <div className="lb">
      <div className="sc-tools">
        <div className="sc-filters" role="group" aria-label="Holat">
          {filters.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={!only && show === s}
              className={!only && show === s ? 'is-on' : ''}
              onClick={() => {
                setOnly('');
                setShow(s);
                setPage(1);
              }}
            >
              {s === 'all'
                ? can.edit
                  ? 'Hammasi'
                  : 'Tekshiruvda'
                : s === 'flags'
                  ? 'E’tibor kerak'
                  : STATE_INFO[s]}{' '}
              <em>{items.filter((x) => has(x, s)).length}</em>
            </button>
          ))}
        </div>
        {can.edit && (
          <Button size="sm" onClick={() => setEdit('new')}>
            <Plus size={15} aria-hidden="true" /> Material qo‘shish
          </Button>
        )}
      </div>
      <div className="lb-find">
        <label className="ad-search">
          <input
            value={q}
            aria-label="Material qidirish"
            placeholder="Nomi yoki muallifi"
            onChange={(e) => {
              setQ(e.target.value);
              setOnly('');
              setPage(1);
            }}
          />
        </label>
        {courses.length > 0 && (
          <select
            className="input"
            aria-label="Kurs"
            value={course}
            onChange={(e) => {
              setCourse(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Barcha kurslar</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}
      </div>
      {picked.length > 0 && (
        <div className="lb-bulk" role="region" aria-label="Tanlanganlar">
          <b>Tanlandi: {picked.length} ta</b>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAsk({ to: 'published', items: picked })}
          >
            Nashr qilish
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAsk({ to: 'checked', items: picked })}
          >
            Dolzarb
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setAsk({ to: 'archived', items: picked })}
          >
            Arxivlash
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setChosen([])}>
            Bekor
          </Button>
        </div>
      )}
      <ul className="lb-list">
        {rows.map((x) => (
          <li key={x.id} className={'is-' + x.state}>
            {can.edit && (
              <input
                type="checkbox"
                aria-label={'Tanlash: ' + x.h}
                checked={chosen.includes(x.id)}
                onChange={(e) =>
                  setChosen(e.target.checked ? [...chosen, x.id] : chosen.filter((y) => y !== x.id))
                }
              />
            )}
            <SitePicture
              className="lb-cover"
              imageKey={visualPath('library-items', x.id)}
              original={x.img}
              fallback={
                <span className="lb-cover is-icon">
                  <SiteVisual
                    imageKey={visualPath('library', x.kind)}
                    icon={LIBRARY_KIND[x.kind].icon}
                  />
                </span>
              }
            />
            <div className="lb-main">
              <b>{x.h}</b>
              <span className="lb-tags">
                <span className={'sc-state lb-state is-' + x.state}>{STATE_INFO[x.state]}</span>
                {x.access !== 'all' && <span className="lb-tag">{ACCESS_INFO[x.access]}</span>}
                {x.popular && <span className="lb-tag">Tayyor katalog</span>}
              </span>
              <small>
                {[
                  LIBRARY_KIND[x.kind].name[0],
                  x.a,
                  x.language && LIBRARY_LANGUAGE_NAME[x.language],
                  x.file
                    ? `${FILE_NAME[fileType(x.file)]} ${sizeText(x.file.size)}` +
                      (x.file.pages ? `, ${x.file.pages} bet` : '')
                    : x.link && 'havola',
                  x.readers && `${x.readers} kishi o‘qigan`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
              {place(x) && <small>{place(x)}</small>}
              {x.back && <small className="lb-warn">Qaytarilgan: {x.back}</small>}
              {x.next && !x.flags.includes('upload') && (
                <small className="lb-warn">Yangi fayl yuklanmoqda</small>
              )}
              {x.flags.map((fl) => (
                <small key={fl} className="lb-warn">
                  <TriangleAlert size={13} aria-hidden="true" /> {LIBRARY_FLAGS[fl]}
                </small>
              ))}
            </div>
            <div className="sc-acts">
              {x.state === 'review' && (
                <>
                  <Button
                    size="sm"
                    disabled={busy}
                    aria-label={'Nashr qilish: ' + x.h}
                    onClick={() =>
                      void send(
                        { op: 'state', items: refs([x]), to: 'published' },
                        'Material nashr qilindi.',
                      )
                    }
                  >
                    <Upload size={14} aria-hidden="true" /> Nashr qilish
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={'Qaytarish: ' + x.h}
                    onClick={() => setAsk({ to: 'draft', items: [x] })}
                  >
                    <Undo2 size={14} aria-hidden="true" /> Qaytarish
                  </Button>
                </>
              )}
              {x.file ? (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={'Ko‘rish: ' + x.h}
                  onClick={() => {
                    if (fileType(x.file!) === 'pdf') return setPreview(x);
                    downloadFile(request, x, () => {}).catch((e) => toast((e as Error).message));
                  }}
                >
                  <Eye size={14} aria-hidden="true" /> Ko‘rish
                </Button>
              ) : (
                x.link && (
                  <Button size="sm" variant="ghost" asChild>
                    <a
                      href={x.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={'Ko‘rish: ' + x.h}
                    >
                      <Eye size={14} aria-hidden="true" /> Ko‘rish
                    </a>
                  </Button>
                )
              )}
              {can.edit && (
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={'Tahrirlash: ' + x.h}
                  onClick={() => setEdit(x)}
                >
                  <PencilLine size={14} aria-hidden="true" /> Tahrirlash
                </Button>
              )}
              {can.edit && x.state === 'draft' && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    aria-label={'Tekshiruvga: ' + x.h}
                    onClick={() =>
                      void send(
                        { op: 'state', items: refs([x]), to: 'review' },
                        'Tekshiruvga yuborildi.',
                      )
                    }
                  >
                    <Send size={14} aria-hidden="true" /> Tekshiruvga
                  </Button>
                  <Button
                    size="sm"
                    disabled={busy}
                    aria-label={'Nashr qilish: ' + x.h}
                    onClick={() =>
                      void send(
                        { op: 'state', items: refs([x]), to: 'published' },
                        'Material nashr qilindi.',
                      )
                    }
                  >
                    <Upload size={14} aria-hidden="true" /> Nashr qilish
                  </Button>
                </>
              )}
              {can.edit && x.flags.some((fl) => fl === 'due' || fl === 'old') && (
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={'Dolzarb: ' + x.h}
                  onClick={() => setAsk({ to: 'checked', items: [x] })}
                >
                  <CheckCheck size={14} aria-hidden="true" /> Dolzarb
                </Button>
              )}
              {can.edit && x.state === 'published' && (
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={'Arxivlash: ' + x.h}
                  onClick={() => setAsk({ to: 'archived', items: [x] })}
                >
                  <Archive size={14} aria-hidden="true" /> Arxiv
                </Button>
              )}
              {can.edit && x.state === 'archived' && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  aria-label={'Qayta nashr qilish: ' + x.h}
                  onClick={() =>
                    void send(
                      { op: 'state', items: refs([x]), to: 'published' },
                      'Material qayta nashr qilindi.',
                    )
                  }
                >
                  <Undo2 size={14} aria-hidden="true" /> Qayta nashr
                </Button>
              )}
              {can.remove && (
                <>
                  {x.state !== 'published' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={'O‘chirish: ' + x.h}
                      onClick={() => setAsk({ to: 'remove', items: [x] })}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  )}
                </>
              )}
            </div>
          </li>
        ))}
        {!rows.length && (
          <li className="is-empty">
            {items.length ? 'Bu shartda material yo‘q.' : 'Material yo‘q.'}
          </li>
        )}
      </ul>
      <Pager page={at} pages={pages} total={list.length} onPage={setPage} />
      {can.edit && (
        <p className="lb-space">
          Fayllar hajmi: {sizeText(storage.used)}
          {storage.limit ? ` / ${sizeText(storage.limit)}` : ''} ·{' '}
          {storage.where === 'r2'
            ? 'Cloudflare R2'
            : storage.where === 'disk'
              ? 'server fayl ombori'
              : 'sayt bazasi'}
        </p>
      )}
      {can.edit && <LibraryStats rev={items.length} />}
      {preview && (
        <BookReader
          key={preview.id}
          item={preview}
          preview
          onSaved={() => {}}
          onStale={() => void load()}
          onClose={() => setPreview(null)}
        />
      )}
      {edit && (
        <MaterialForm
          item={edit === 'new' ? null : edit}
          view={data}
          onView={setData}
          onClose={() => {
            setEdit(null);
            // yuklash uzilgan yoki boshqa xodim o'zgartirgan bo'lishi mumkin — haqiqiy holat qayta olinadi
            void load();
          }}
        />
      )}
      {ask && (
        <Confirm
          title={
            {
              published: 'Nashr qilinsinmi?',
              archived: 'Arxivlansinmi?',
              draft: 'Qoralamaga qaytarilsinmi?',
              review: 'Tekshiruvga yuborilsinmi?',
              checked: 'Dolzarb deb belgilansinmi?',
              remove: 'Butunlay o‘chirilsinmi?',
            }[ask.to]
          }
          text={
            {
              published: 'Material foydalanuvchilarga ochiladi.',
              archived:
                'Foydalanuvchilar ro‘yxatidan olinadi, havola ochilmaydi. Keyin qayta nashr qilish mumkin.',
              draft: 'Material tuzatish uchun qaytadi.',
              review: 'Tasdiqlangach nashr qilinadi.',
              checked: 'Keyingi eslatma bir yildan keyin chiqadi.',
              remove: 'Fayl, muqova va o‘qish soni o‘chadi. Bu amalni qaytarib bo‘lmaydi.',
            }[ask.to]
          }
          count={ask.items.length}
          yes={
            {
              published: 'Nashr qilish',
              archived: 'Arxivlash',
              draft: 'Qaytarish',
              review: 'Yuborish',
              checked: 'Belgilash',
              remove: 'O‘chirish',
            }[ask.to]
          }
          danger={ask.to === 'remove'}
          busy={busy}
          onYes={run}
          onClose={() => setAsk(null)}
        >
          {ask.to === 'draft' && (
            <label className="ad-field">
              Nimani tuzatish kerak
              <textarea
                className="input"
                rows={2}
                maxLength={300}
                value={why}
                onChange={(e) => setWhy(e.target.value)}
              />
            </label>
          )}
          {ask.items.length === 1 && <p className="ad-text">«{ask.items[0].h}»</p>}
        </Confirm>
      )}
    </div>
  );
}

/** 📊 O'qish statistikasi: umumiy son, kitoblar bo'yicha; eng ko'p o'qiganlar — faqat administratorga. */
function LibraryStats({ rev }: { rev: number }) {
  const { lang } = useApp();
  const {
    data: stats,
    error,
    busy,
    load,
  } = useAdminData<LibraryStatsView>('/api/platform?view=libraryStats&r=' + rev);
  if (error) return <LoadFail text="Statistika olinmadi" retry={() => void load()} busy={!!busy} />;
  if (!stats) return null;
  return (
    <section className="bo-card lib-admin-stats" aria-labelledby="lib-stats-admin">
      <h3 id="lib-stats-admin">O‘qish statistikasi</h3>
      <div className="lib-tiles">
        <div className="lib-tile">
          <span>O‘quvchilar</span>
          <b>{stats.readers}</b>
        </div>
        <div className="lib-tile">
          <span>Jami o‘qish vaqti</span>
          <b>{readTime(stats.seconds, lang)}</b>
        </div>
        <div className="lib-tile">
          <span>So‘nggi 7 kun</span>
          <b>{readTime(stats.weekSeconds, lang)}</b>
        </div>
      </div>
      {stats.books.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Material</th>
                <th>O‘qiganlar</th>
                <th>Tugatganlar</th>
                <th>Vaqt</th>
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
        <p className="muted">Hali hech kim kitobni sayt ichida o‘qimagan.</p>
      )}
      {!!stats.people.length && (
        <>
          <h4>Eng ko‘p o‘qiganlar</h4>
          <ol className="lib-top">
            {stats.people.slice(0, 10).map((p, i) => (
              <li key={i}>
                <b>{p.name}</b>
                <span>
                  {readTime(p.seconds, lang)} · {p.books} kitob
                  {p.finished ? ` · ${p.finished} tugatgan` : ''}
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
