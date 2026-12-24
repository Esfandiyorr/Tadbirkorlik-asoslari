'use client';
import { useMemo, useState, type FormEvent } from 'react';
import { FileUp, RefreshCw } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { ImagePick } from '../image-pick';
import { Sheet, isStale } from '../admin/kit';
import {
  ACCESS_INFO,
  FILE_NAME,
  LIBRARY_ACCESS,
  LIBRARY_KIND,
  LIBRARY_KINDS,
  LIBRARY_LANGUAGES,
  LIBRARY_LANGUAGE_NAME,
  LIBRARY_RIGHTS,
  RIGHTS_INFO,
  STATE_INFO,
  fileType,
  mayHost,
  sizeText,
  type LibraryAccess,
  type LibraryAdminItem,
  type LibraryAdminView,
  type LibraryKind,
  type LibraryLanguage,
  type LibraryRights,
} from '@/lib/library';
import {
  ACCEPT,
  libraryAct,
  pickFile,
  sendFile,
  uploadInfo,
  type Picked,
} from '@/lib/library-upload';

/* ✍️ 10: material shakli. Yangi material qoralama, tekshiruv yoki darhol nashr sifatida saqlanadi; borida — ma'lumot
   alohida, fayl alohida yangilanadi (yangi fayl tekshirilmaguncha talabada eskisi ochiladi, manzil o'zgarmaydi). */
type Target = 'draft' | 'review' | 'published';
export function MaterialForm({
  item,
  view,
  onView,
  onClose,
}: {
  item: LibraryAdminItem | null;
  view: LibraryAdminView;
  onView: (v: LibraryAdminView) => void;
  onClose: () => void;
}) {
  const { data, request, toast } = useApp();
  const [f, setF] = useState(() => ({
    kind: (item?.kind || 'book') as LibraryKind,
    h: item?.h || '',
    a: item?.a || '',
    t: item?.t || '',
    link: item?.link || '',
    language: (item?.language || '') as LibraryLanguage | '',
    course: item?.course || '',
    lesson: item?.lesson || '',
    access: (item?.access || 'all') as LibraryAccess,
    rights: (item?.rights || '') as LibraryRights | '',
    note: item?.note || '',
    dl: !!item?.dl,
    reviewBy: item?.reviewBy || '',
  }));
  const [cover, setCover] = useState<Blob | null>(null);
  const [file, setFile] = useState<Picked | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const courses = data?.courses || [];
  const topics = useMemo(
    () =>
      (data?.lessons || [])
        .filter((l) => l.courseId === f.course)
        .sort((a, b) => a.order - b.order),
    [data?.lessons, f.course],
  );
  const link = f.link.trim();
  const hosted = !!file || !!item?.file;
  const problem = (to?: Target) =>
    f.h.trim().length < 2
      ? 'Material nomini yozing.'
      : link && !/^https:\/\/\S+$/.test(link)
        ? 'Havola https:// bilan boshlansin.'
        : f.access === 'course' && !f.course
          ? 'Kurs qatnashchilariga ochish uchun kursni tanlang.'
          : to && to !== 'draft' && !hosted && !link
            ? 'Fayl yuklang yoki havola qo‘shing.'
            : (to ? to !== 'draft' : item?.state === 'published') &&
                hosted &&
                !mayHost(f.rights || undefined)
              ? 'Fayl joylash uchun foydalanish huquqini tanlang.'
              : '';
  async function pick(x?: File) {
    setError('');
    if (!x) return setFile(null);
    setBusy('Fayl o‘qilmoqda…');
    try {
      const p = await pickFile(x, view.storage.max);
      setFile(p);
      // fayl o'qilayotganda yozilgan nom ustidan yozilmaydi
      const name = x.name.replace(/\.[a-z]+$/i, '').slice(0, 120);
      setF((cur) => (cur.h.trim() ? cur : { ...cur, h: name }));
    } catch (e) {
      setFile(null);
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  const fields = () => ({
    kind: f.kind,
    h: f.h.trim(),
    ...(f.a.trim() ? { a: f.a.trim() } : {}),
    ...(f.t.trim() ? { t: f.t.trim() } : {}),
    ...(link ? { link } : {}),
    ...(f.language ? { language: f.language } : {}),
    ...(f.course ? { course: f.course } : {}),
    ...(f.lesson ? { lesson: f.lesson } : {}),
    access: f.access,
    ...(f.rights ? { rights: f.rights } : {}),
    ...(f.note.trim() ? { note: f.note.trim() } : {}),
    ...(f.dl && mayHost(f.rights || undefined) ? { dl: true } : {}),
    ...(f.reviewBy ? { reviewBy: f.reviewBy } : {}),
  });
  const upload = (p: number) => setBusy(`Fayl yuklanmoqda: ${p}%`);
  async function save(to?: Target) {
    const bad = problem(to);
    if (bad) return setError(bad);
    setError('');
    setBusy('Saqlanmoqda…');
    try {
      if (!item) {
        let r = await libraryAct(
          request,
          { op: 'add', ...fields(), state: to, ...(file ? { upload: uploadInfo(file) } : {}) },
          cover,
        );
        onView(r);
        if (file) onView((r = await sendFile(request, file, r, upload)));
        toast(to === 'published' ? 'Material nashr qilindi.' : 'Material saqlandi.');
      } else {
        let r = await libraryAct(
          request,
          { op: 'edit', id: item.id, v: item.v, ...fields() },
          cover,
        );
        onView(r);
        if (file) {
          const v = r.items.find((x) => x.id === item.id)?.v ?? item.v + 1;
          r = await libraryAct(request, { op: 'upload', id: item.id, v, upload: uploadInfo(file) });
          onView(r);
          onView((r = await sendFile(request, file, r, upload)));
        }
        toast(file ? 'Material va fayli yangilandi.' : 'Saqlandi.');
      }
      onClose();
    } catch (e) {
      setError((e as Error).message);
      if (isStale(e)) toast('Bu material hozirgina o‘zgargan — yangi holat yuklandi.');
      if (isStale(e)) onClose();
    } finally {
      setBusy('');
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(item ? undefined : 'draft');
  };
  return (
    <Sheet title={item ? 'Materialni tahrirlash' : 'Yangi material'} onClose={onClose} wide>
      <form className="sc-form lb-form" onSubmit={submit} noValidate>
        {item?.back && (
          <p className="lb-back">
            <b>Qaytarilgan:</b> {item.back}
          </p>
        )}
        <div className="sc-two">
          <label className="ad-field">
            Turi
            <select
              className="input"
              value={f.kind}
              onChange={(e) => set({ kind: e.target.value as LibraryKind })}
            >
              {LIBRARY_KINDS.map((k) => (
                <option key={k} value={k}>
                  {LIBRARY_KIND[k].name[0]}
                </option>
              ))}
            </select>
          </label>
          <label className="ad-field">
            Tili
            <select
              className="input"
              value={f.language}
              onChange={(e) => set({ language: e.target.value as LibraryLanguage | '' })}
            >
              <option value="">Ko‘rsatilmagan</option>
              {LIBRARY_LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {LIBRARY_LANGUAGE_NAME[l]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="ad-field">
          Nomi
          <input
            className="input"
            maxLength={120}
            value={f.h}
            onChange={(e) => set({ h: e.target.value })}
          />
        </label>
        <label className="ad-field">
          Muallif yoki manba
          <input
            className="input"
            maxLength={100}
            value={f.a}
            onChange={(e) => set({ a: e.target.value })}
          />
        </label>
        <label className="ad-field">
          Qisqa tavsif
          <textarea
            className="input"
            rows={2}
            maxLength={600}
            value={f.t}
            onChange={(e) => set({ t: e.target.value })}
          />
        </label>

        <fieldset className="lb-set">
          <legend>Manba</legend>
          <label className={'lb-file' + (file ? ' is-set' : '')}>
            {item?.file ? (
              <RefreshCw size={17} aria-hidden="true" />
            ) : (
              <FileUp size={17} aria-hidden="true" />
            )}
            <span>
              <b>{item?.file ? 'Faylni yangilash' : 'Fayl tanlash'}</b>
              <small>
                {file
                  ? `${file.file.name} · ${sizeText(file.file.size)}${file.pages ? ` · ${file.pages} bet` : ''}`
                  : item?.file
                    ? `Hozir: ${FILE_NAME[fileType(item.file)]} · ${sizeText(item.file.size)}. Manzil o‘zgarmaydi.`
                    : `PDF, PowerPoint, Word, Excel · ${Math.round(view.storage.max / 1048576)} MB gacha`}
              </small>
            </span>
            <input
              type="file"
              accept={ACCEPT}
              aria-label="Material fayli"
              onChange={(e) => void pick(e.target.files?.[0])}
            />
          </label>
          <label className="ad-field">
            {hosted ? 'Havola (ixtiyoriy)' : 'Yoki havola'}
            <input
              className="input"
              maxLength={500}
              inputMode="url"
              placeholder="https://…"
              value={f.link}
              onChange={(e) => set({ link: e.target.value })}
            />
          </label>
        </fieldset>

        <div className="sc-two">
          <label className="ad-field">
            Kurs
            <select
              className="input"
              value={f.course}
              onChange={(e) => set({ course: e.target.value, lesson: '' })}
            >
              <option value="">Umumiy</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
          <label className="ad-field">
            Mavzu
            <select
              className="input"
              value={f.lesson}
              disabled={!f.course || !topics.length}
              onChange={(e) => set({ lesson: e.target.value })}
            >
              <option value="">Butun kurs</option>
              {topics.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.order + 1}. {l.title}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="sc-two">
          <label className="ad-field">
            Kim ocha oladi
            <select
              className="input"
              value={f.access}
              onChange={(e) => set({ access: e.target.value as LibraryAccess })}
            >
              {LIBRARY_ACCESS.map((x) => (
                <option key={x} value={x}>
                  {ACCESS_INFO[x]}
                </option>
              ))}
            </select>
          </label>
          <label className="ad-field">
            Foydalanish huquqi
            <select
              className="input"
              value={f.rights}
              onChange={(e) => set({ rights: e.target.value as LibraryRights | '' })}
            >
              <option value="">Ko‘rsatilmagan</option>
              {LIBRARY_RIGHTS.map((x) => (
                <option key={x} value={x} disabled={x === 'link' && hosted}>
                  {RIGHTS_INFO[x][0]}
                </option>
              ))}
            </select>
          </label>
          <label className="ad-field">
            Huquq asosi
            <input
              className="input"
              maxLength={300}
              placeholder="Masalan: CC BY 4.0"
              value={f.note}
              onChange={(e) => set({ note: e.target.value })}
            />
            <small>Faqat xodimlarga ko‘rinadi.</small>
          </label>
          <label className="ad-field">
            Qayta tekshirish sanasi
            <input
              className="input"
              type="date"
              value={f.reviewBy}
              onChange={(e) => set({ reviewBy: e.target.value })}
            />
            <small>Shu kuni «Bugungi ishlar»da eslatiladi.</small>
          </label>
        </div>
        {hosted && (
          <label className="lb-check">
            <input
              type="checkbox"
              checked={f.dl && mayHost(f.rights || undefined)}
              disabled={!mayHost(f.rights || undefined)}
              onChange={(e) => set({ dl: e.target.checked })}
            />
            Foydalanuvchi faylni yuklab ola oladi
          </label>
        )}
        <ImagePick value={cover} onChange={setCover} max={600} label="Muqova rasmi" />
        {!!item?.log?.length && (
          <details className="lb-log">
            <summary>Fayl tarixi ({item.log.length})</summary>
            <ul>
              {item.log.map((x) => (
                <li key={x.v}>
                  {new Date(x.at + 5 * 3600_000).toISOString().slice(0, 10)} · {FILE_NAME[x.type]} ·{' '}
                  {sizeText(x.size)}
                </li>
              ))}
            </ul>
          </details>
        )}
        {error && (
          <p className="error-state" role="alert">
            {error}
          </p>
        )}
        {busy && (
          <p className="lb-busy" role="status">
            {busy}
          </p>
        )}
        <div className="ad-actions">
          {item ? (
            <Button type="submit" disabled={!!busy}>
              Saqlash
            </Button>
          ) : (
            <>
              <Button type="button" disabled={!!busy} onClick={() => void save('published')}>
                Nashr qilish
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={!!busy}
                onClick={() => void save('review')}
              >
                Tekshiruvga yuborish
              </Button>
              <Button type="submit" variant="outline" disabled={!!busy}>
                {STATE_INFO.draft} saqlash
              </Button>
            </>
          )}
        </div>
      </form>
    </Sheet>
  );
}
