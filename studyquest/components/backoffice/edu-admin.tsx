'use client';
import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  ImageUp,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { openSiteImageEditor, useSiteContent } from '../site-content';
import { useEduCatalog } from '../edu/hub';
import {
  builtinCat,
  builtinItem,
  EDU_IMAGE,
  isExternal,
  mergeCatalog,
  T3,
  TONES,
  type EduData,
  type EduItem,
} from '@/lib/edu/catalog';
import { useL } from './common';

/* 🎮 «O'yin maydoni» katalogi (administrator): bo'limlar (yangi bo'lim, nom, belgi, rang, rasm, tartib, yashirish)
   va har bo'limdagi yozuvlar — o'yin, sayt yoki xizmat havolasi (nom, matn, havola, rasm, belgi, tartib).
   Kod ichidagi vositalarning nomi, matni va rasmini ham o'zgartirish yoki yashirish mumkin. */

type ItemForm = {
  id?: string;
  t: string;
  d: string;
  url: string;
  cat: string;
  icon: string;
  tone: string;
  badge: '' | 'new' | 'popular';
  builtin: boolean;
};
type CatForm = { id?: string; t: string; d: string; icon: string; tone: string };

export function EduAdmin() {
  const { request, toast, lang } = useApp();
  const L = useL();
  const { data, set } = useEduCatalog(true);
  const content = useSiteContent();
  const { cats, items } = useMemo(() => mergeCatalog(data, true), [data]);
  const [cat, setCat] = useState('sites');
  const [form, setForm] = useState<ItemForm | null>(null);
  const [catForm, setCatForm] = useState<CatForm | null>(null);
  const [busy, setBusy] = useState(false);
  async function post(input: unknown, done?: string) {
    setBusy(true);
    try {
      const r = await request('/api/site/edu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      const v = await r.json();
      if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Xatolik');
      set(v as EduData);
      if (done) toast(done);
      return v as EduData;
    } catch (e) {
      toast((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }
  const current = cats.find((c) => c.id === cat) || cats[0];
  const list = items.filter((x) => x.cats.includes(current?.id || ''));
  const image = (id: string) => content.images[EDU_IMAGE(id)];
  const editImage = (id: string, label: string, icon: string) =>
    openSiteImageEditor(EDU_IMAGE(id), { label, icon, shown: image(id) });
  const move = (kind: 'cat' | 'item', ids: string[], i: number, d: number) => {
    const x = ids.slice();
    const j = i + d;
    if (j < 0 || j >= x.length) return;
    [x[i], x[j]] = [x[j], x[i]];
    void post({ op: 'order', kind, ids: x });
  };
  const edit = (x: EduItem) =>
    setForm({
      id: x.id,
      t: T3('uz', x.title),
      d: T3('uz', x.desc),
      url: isExternal(x.to) ? x.to : '',
      cat: current.id,
      icon: x.icon,
      tone: x.tone,
      badge: x.tags.includes('new') ? 'new' : x.tags.includes('popular') ? 'popular' : '',
      builtin: !x.custom,
    });
  const overridden = (id: string) => !!data?.items?.[id];
  return (
    <div className="edu-admin">
      <div className="edu-row">
        <Button
          variant="outline"
          onClick={() =>
            editImage('hero', L('O‘yin maydoni banneri', 'Arena banner', 'Баннер арены'), '🎮')
          }
        >
          <ImageUp size={15} /> {L('Banner rasmi', 'Banner picture', 'Картинка баннера')}
        </Button>
        <Button variant="outline" asChild>
          <a href="#arena" target="_blank" rel="noopener">
            👁 {L('Sahifani ko‘rish', 'View the page', 'Открыть страницу')}
          </a>
        </Button>
      </div>

      <section className="panel" style={{ padding: 16 }}>
        <div className="section-heading">
          <h3>🗂 {L('Bo‘limlar', 'Categories', 'Разделы')}</h3>
          <Button
            size="sm"
            onClick={() => setCatForm({ t: '', d: '', icon: '📁', tone: 'violet' })}
          >
            <Plus size={15} /> {L('Yangi bo‘lim', 'New category', 'Новый раздел')}
          </Button>
        </div>
        <div className="edu-admin-cats" role="tablist">
          {cats.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={cat === c.id}
              className={(cat === c.id ? 'is-on' : '') + (c.hidden ? ' is-hidden' : '')}
              onClick={() => (setCat(c.id), setForm(null))}
            >
              {c.icon} {T3(lang, c.title)} ({items.filter((x) => x.cats.includes(c.id)).length})
              {c.hidden ? ' 🙈' : ''}
            </button>
          ))}
        </div>
        {current && (
          <div className="edu-row" style={{ marginTop: 10 }}>
            <b>
              {current.icon} {T3(lang, current.title)}
            </b>
            <small className="edu-hint">{T3(lang, current.desc)}</small>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setCatForm({
                  id: current.id,
                  t: T3('uz', current.title),
                  d: T3('uz', current.desc),
                  icon: current.icon,
                  tone: current.tone,
                })
              }
            >
              <Pencil size={14} /> {L('Tahrirlash', 'Edit', 'Изменить')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => editImage('cat-' + current.id, T3(lang, current.title), current.icon)}
            >
              <ImageUp size={14} /> {L('Rasm', 'Picture', 'Картинка')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void post({ op: 'hide', kind: 'cat', id: current.id, hidden: !current.hidden })
              }
            >
              {current.hidden ? <Eye size={14} /> : <EyeOff size={14} />}{' '}
              {current.hidden
                ? L('Ko‘rsatish', 'Show', 'Показать')
                : L('Yashirish', 'Hide', 'Скрыть')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-label="↑"
              onClick={() =>
                move(
                  'cat',
                  cats.map((c) => c.id),
                  cats.indexOf(current),
                  -1,
                )
              }
            >
              <ArrowUp size={14} />
            </Button>
            <Button
              size="sm"
              variant="outline"
              aria-label="↓"
              onClick={() =>
                move(
                  'cat',
                  cats.map((c) => c.id),
                  cats.indexOf(current),
                  1,
                )
              }
            >
              <ArrowDown size={14} />
            </Button>
            {current.custom ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  confirm(L('Bo‘lim o‘chirilsinmi?', 'Delete this category?', 'Удалить раздел?')) &&
                  void post(
                    { op: 'catDel', id: current.id },
                    L('O‘chirildi', 'Deleted', 'Удалено'),
                  ).then((v) => v && setCat('sites'))
                }
              >
                <Trash2 size={14} /> {L('O‘chirish', 'Delete', 'Удалить')}
              </Button>
            ) : (
              data?.cats?.[current.id] && (
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={busy}
                  onClick={() =>
                    void post(
                      { op: 'catDel', id: current.id },
                      L('Asl holiga qaytdi', 'Restored', 'Восстановлено'),
                    )
                  }
                >
                  <RotateCcw size={14} /> {L('Asl holi', 'Reset', 'Сбросить')}
                </Button>
              )
            )}
          </div>
        )}
        {catForm && (
          <form
            className="edu-admin-form panel"
            onSubmit={(e) => {
              e.preventDefault();
              void post(
                {
                  op: 'cat',
                  ...(catForm.id ? { id: catForm.id } : {}),
                  t: catForm.t.trim(),
                  d: catForm.d.trim(),
                  icon: catForm.icon.trim() || '📁',
                  tone: catForm.tone,
                },
                L('Saqlandi ✅', 'Saved ✅', 'Сохранено ✅'),
              ).then((v) => {
                if (!v) return;
                if (!catForm.id) {
                  const nw = Object.entries(v.cats || {})
                    .filter(([id, c]) => c.custom && !builtinCat(id))
                    .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0];
                  if (nw) setCat(nw[0]);
                }
                setCatForm(null);
              });
            }}
          >
            <label className="edu-field">
              {L('Nomi', 'Name', 'Название')}
              <input
                className="input"
                required
                minLength={2}
                maxLength={60}
                value={catForm.t}
                onChange={(e) => setCatForm({ ...catForm, t: e.target.value })}
              />
            </label>
            <label className="edu-field">
              {L('Belgi (emoji)', 'Icon (emoji)', 'Значок (эмодзи)')}
              <input
                className="input"
                maxLength={8}
                value={catForm.icon}
                onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
              />
            </label>
            <label className="edu-field">
              {L('Rang', 'Colour', 'Цвет')}
              <select
                className="input"
                value={catForm.tone}
                onChange={(e) => setCatForm({ ...catForm, tone: e.target.value })}
              >
                {TONES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="edu-field is-wide">
              {L('Qisqa izoh', 'Short description', 'Описание')}
              <input
                className="input"
                maxLength={200}
                value={catForm.d}
                onChange={(e) => setCatForm({ ...catForm, d: e.target.value })}
              />
            </label>
            <div className="edu-row is-wide">
              <Button disabled={busy}>{L('Saqlash', 'Save', 'Сохранить')}</Button>
              <Button type="button" variant="outline" onClick={() => setCatForm(null)}>
                {L('Bekor qilish', 'Cancel', 'Отмена')}
              </Button>
            </div>
          </form>
        )}
      </section>

      <section className="panel" style={{ padding: 16 }}>
        <div className="section-heading">
          <h3>
            {current?.icon} {current ? T3(lang, current.title) : ''} —{' '}
            {L('yozuvlar', 'items', 'записи')}
          </h3>
          <Button
            size="sm"
            onClick={() =>
              setForm({
                t: '',
                d: '',
                url: 'https://',
                cat: current?.id || 'sites',
                icon: '🔗',
                tone: 'blue',
                badge: 'new',
                builtin: false,
              })
            }
          >
            <Plus size={15} />{' '}
            {L('Havola yoki o‘yin qo‘shish', 'Add a link or game', 'Добавить ссылку или игру')}
          </Button>
        </div>
        <p className="edu-hint">
          {L(
            'Sayt, o‘yin yoki xizmat havolasini qo‘shing: nomi, qisqa matni, havolasi va rasmi bilan. Foydalanuvchi kartochkani bosganda havola yangi oynada ochiladi.',
            'Add a website, game or service link with a name, short text, link and picture. Users open it in a new tab.',
            'Добавляйте сайт, игру или сервис: название, текст, ссылка и картинка. Пользователь открывает её в новой вкладке.',
          )}
        </p>
        {form && (
          <form
            className="edu-admin-form panel"
            onSubmit={(e) => {
              e.preventDefault();
              void post(
                {
                  op: 'item',
                  ...(form.id ? { id: form.id } : {}),
                  t: form.t.trim(),
                  d: form.d.trim(),
                  ...(form.url.trim() && form.url.trim() !== 'https://'
                    ? { url: form.url.trim() }
                    : {}),
                  cat: form.cat,
                  icon: form.icon.trim() || '🔗',
                  tone: form.tone,
                  badge: form.badge,
                },
                L('Saqlandi ✅', 'Saved ✅', 'Сохранено ✅'),
              ).then((v) => {
                if (!v) return;
                if (!form.id) {
                  const nw = Object.entries(v.items || {})
                    .filter(([id, x]) => x.custom && !builtinItem(id))
                    .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0];
                  if (
                    nw &&
                    confirm(
                      L(
                        'Saqlandi. Endi rasm yuklaysizmi?',
                        'Saved. Upload a picture now?',
                        'Сохранено. Загрузить картинку?',
                      ),
                    )
                  )
                    editImage(nw[0], form.t, form.icon);
                }
                setForm(null);
              });
            }}
          >
            <label className="edu-field">
              {L('Nomi', 'Name', 'Название')}
              <input
                className="input"
                required
                minLength={2}
                maxLength={80}
                value={form.t}
                onChange={(e) => setForm({ ...form, t: e.target.value })}
              />
            </label>
            {(!form.builtin || isExternal(form.url)) && (
              <label className="edu-field">
                {L('Havola', 'Link', 'Ссылка')}
                <input
                  className="input"
                  type="url"
                  required={!form.builtin}
                  maxLength={500}
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                />
              </label>
            )}
            <label className="edu-field">
              {L('Bo‘lim', 'Category', 'Раздел')}
              <select
                className="input"
                value={form.cat}
                onChange={(e) => setForm({ ...form, cat: e.target.value })}
              >
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.icon} {T3(lang, c.title)}
                  </option>
                ))}
              </select>
            </label>
            <label className="edu-field">
              {L(
                'Belgi (emoji — rasm bo‘lmasa)',
                'Icon (emoji, if no picture)',
                'Значок (если нет картинки)',
              )}
              <input
                className="input"
                maxLength={8}
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
              />
            </label>
            <label className="edu-field">
              {L('Rang', 'Colour', 'Цвет')}
              <select
                className="input"
                value={form.tone}
                onChange={(e) => setForm({ ...form, tone: e.target.value })}
              >
                {TONES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label className="edu-field">
              {L('Yorliq', 'Badge', 'Метка')}
              <select
                className="input"
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value as ItemForm['badge'] })}
              >
                <option value="">—</option>
                <option value="new">{L('Yangi', 'New', 'Новое')}</option>
                <option value="popular">{L('Ommabop', 'Popular', 'Популярное')}</option>
              </select>
            </label>
            <label className="edu-field is-wide">
              {L(
                'Qisqa matn (kartochkada ko‘rinadi)',
                'Short text (shown on the card)',
                'Короткий текст',
              )}
              <textarea
                className="input"
                rows={2}
                maxLength={300}
                value={form.d}
                onChange={(e) => setForm({ ...form, d: e.target.value })}
              />
            </label>
            <div className="edu-row is-wide">
              <Button disabled={busy}>{L('Saqlash', 'Save', 'Сохранить')}</Button>
              <Button type="button" variant="outline" onClick={() => setForm(null)}>
                {L('Bekor qilish', 'Cancel', 'Отмена')}
              </Button>
            </div>
          </form>
        )}
        {!list.length ? (
          <p className="edu-hint">
            🗂{' '}
            {L(
              'Bu bo‘lim hozircha bo‘sh — foydalanuvchilarga «Tez orada» ko‘rinadi.',
              'This category is empty — users see “Coming soon”.',
              'Раздел пуст — пользователи видят «Скоро».',
            )}
          </p>
        ) : (
          <ul className="edu-admin-list">
            {list.map((x, i) => (
              <li key={x.id} className={'tone-' + x.tone + (x.hidden ? ' is-hidden' : '')}>
                <span className="edu-admin-thumb">
                  {image(x.id) ? (
                    <img loading="lazy" decoding="async" src={image(x.id)} alt="" />
                  ) : (
                    x.icon
                  )}
                </span>
                <span className="edu-admin-info">
                  <b>
                    {x.n ? '№' + x.n + ' ' : ''}
                    {T3(lang, x.title)}
                    {x.hidden ? ' 🙈' : ''}
                    {x.tags.includes('new') ? ' 🆕' : x.tags.includes('popular') ? ' 🔥' : ''}
                  </b>
                  <small>{T3(lang, x.desc)}</small>
                  <small>
                    {isExternal(x.to)
                      ? '🔗 ' + x.to
                      : '🧩 ' + L('sayt ichidagi vosita', 'built-in tool', 'встроенный инструмент')}
                  </small>
                </span>
                <span className="edu-row">
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={L('Tahrirlash', 'Edit', 'Изменить')}
                    onClick={() => edit(x)}
                  >
                    <Pencil size={14} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={L('Rasm', 'Picture', 'Картинка')}
                    onClick={() => editImage(x.id, T3(lang, x.title), x.icon)}
                  >
                    <ImageUp size={14} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={
                      x.hidden
                        ? L('Ko‘rsatish', 'Show', 'Показать')
                        : L('Yashirish', 'Hide', 'Скрыть')
                    }
                    disabled={busy}
                    onClick={() =>
                      void post({ op: 'hide', kind: 'item', id: x.id, hidden: !x.hidden })
                    }
                  >
                    {x.hidden ? <Eye size={14} /> : <EyeOff size={14} />}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label="↑"
                    disabled={!i || busy}
                    onClick={() =>
                      move(
                        'item',
                        list.map((y) => y.id),
                        i,
                        -1,
                      )
                    }
                  >
                    <ArrowUp size={14} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label="↓"
                    disabled={i === list.length - 1 || busy}
                    onClick={() =>
                      move(
                        'item',
                        list.map((y) => y.id),
                        i,
                        1,
                      )
                    }
                  >
                    <ArrowDown size={14} />
                  </Button>
                  {x.custom ? (
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                      disabled={busy}
                      onClick={() =>
                        confirm(
                          L('O‘chirilsinmi?', 'Delete?', 'Удалить?') + ' ' + T3(lang, x.title),
                        ) &&
                        void post(
                          { op: 'itemDel', id: x.id },
                          L('O‘chirildi', 'Deleted', 'Удалено'),
                        )
                      }
                    >
                      <Trash2 size={14} />
                    </Button>
                  ) : (
                    overridden(x.id) && (
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={L('Asl holi', 'Reset', 'Сбросить')}
                        disabled={busy}
                        onClick={() =>
                          void post(
                            { op: 'itemDel', id: x.id },
                            L('Asl holiga qaytdi', 'Restored', 'Восстановлено'),
                          )
                        }
                      >
                        <RotateCcw size={14} />
                      </Button>
                    )
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
