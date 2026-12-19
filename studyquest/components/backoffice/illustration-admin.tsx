'use client';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as RPointerEvent,
} from 'react';
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  History,
  ImagePlus,
  Monitor,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useSkin } from '../skin';
import { useL } from './common';
import { SKINS, skinName } from '@/lib/skins';
import {
  ROTATION_USE,
  SECTION_SLOTS,
  heroKey,
  type IllusKind,
  type Illustration,
} from '@/lib/illustrations';

/* 🖼 «Matnlar va rasmlar → Dizaynlar → Rasmlar kutubxonasi»: administrator dasturchisiz dizayn rasmlarini boshqaradi —
   yangi rasm yuklash (nomi, dizayni, turi va joyi bilan), qirqish, tartibni o'zgartirish, yashirish va
   faollashtirish, almashtirish (yangi versiya), oldingi versiyaga qaytish, standart bosh sahifa rasmini belgilash,
   kompyuter va telefon ko'rinishida sinash, arxivlash va (faqat qo'shilgan rasmni) qayerda ishlatilganini ko'rib
   o'chirish. Har o'zgarish tarixga yoziladi. Hamma tekshiruv serverda (lib/server/illustrations.ts). */

type AdminItem = Illustration & {
  usage: string[];
  versions: { n: number; at: number; by: string; thumb: string }[];
};
type AdminView = {
  skins: string[];
  defaults: Record<string, string>;
  items: AdminItem[];
  log: { at: number; by: string; action: string; item: string; name: string; note?: string }[];
};
type Tab = IllusKind | 'archive' | 'log';
type Crop = { x: number; y: number; w: number; h: number };
const MAX_SEND = 4 * 1024 * 1024;
const ASPECT: Record<IllusKind, number> = { hero: 1140 / 740, cover: 3 / 2, section: 1 };
const OPEN_EVENT = 'sq-open-design-library';

/** «Rasmlar va stikerlar» dagi tugma: kutubxonaga o'tish. */
export function openDesignLibrary() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}
const when = (t: number) =>
  new Intl.DateTimeFormat('uz-UZ', {
    timeZone: 'Asia/Tashkent',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(t);

/** 4 MB dan katta rasm brauzerda kichraytiriladi (qirqish shu kichraytirilgan rasm piksellarida). */
async function fit(file: File): Promise<Blob> {
  if (file.size <= MAX_SEND) return file;
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type))
    throw new Error('PNG, JPEG, WebP yoki AVIF rasm tanlang.');
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const out = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, 'image/webp', 0.9));
  if (!out || out.size > MAX_SEND) throw new Error('Rasm juda katta — kichikroq rasm tanlang.');
  return out;
}

export function IllustrationAdmin() {
  const { request, toast, lang, data } = useApp();
  const L = useL();
  const { view: skinView, reload } = useSkin();
  const [view, setView] = useState<AdminView | null>(null);
  const [failed, setFailed] = useState('');
  const [skin, setSkin] = useState('daftar');
  const [tab, setTab] = useState<Tab>('hero');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ item?: AdminItem; kind: IllusKind } | null>(null);
  const [trying, setTrying] = useState<AdminItem | null>(null);
  const [removing, setRemoving] = useState<AdminItem | null>(null);
  const root = useRef<HTMLElement | null>(null);
  const load = useCallback(async () => {
    const r = await request('/api/illustrations').catch(() => null);
    const v = r
      ? ((await r.json().catch(() => null)) as (AdminView & { error?: string }) | null)
      : null;
    if (!r?.ok || !v?.items)
      return setFailed(
        v?.error ||
          L('Kutubxona ochilmadi.', 'Could not open the library.', 'Библиотека не открылась.'),
      );
    setFailed('');
    setView(v);
  }, [request, L]);
  useEffect(() => {
    void load();
    const go = () => {
      root.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      root.current?.focus({ preventScroll: true });
    };
    window.addEventListener(OPEN_EVENT, go);
    return () => window.removeEventListener(OPEN_EVENT, go);
  }, [load]);
  const done = (v: AdminView, message: string) => {
    setView(v);
    reload(); // talabalar ko'radigan ro'yxat ham yangilanadi
    toast(message);
  };
  const post = async (body: Record<string, unknown>, message: string) => {
    setBusy(true);
    try {
      const r = await request('/api/illustrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const v = (await r.json().catch(() => null)) as (AdminView & { error?: string }) | null;
      if (!r.ok || !v?.items)
        throw new Error(v?.error || L('Saqlanmadi', 'Not saved', 'Не сохранено'));
      done(v, message);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!skinView?.staff || !skinView.config) return null;
  const items = (view?.items || []).filter((x) => x.skin === skin);
  const shown =
    tab === 'archive'
      ? items.filter((x) => x.status === 'archived')
      : tab === 'log'
        ? []
        : items
            .filter((x) => x.kind === tab && x.status !== 'archived')
            .sort((a, b) => a.order - b.order);
  const heroes = items.filter((x) => x.kind === 'hero' && x.status === 'active');
  const tabs: [Tab, string][] = [
    ['hero', L('Bosh sahifa', 'Home', 'Главная')],
    ['section', L('Bo‘limlar', 'Sections', 'Разделы')],
    ['cover', L('Mavzu muqovalari', 'Topic covers', 'Обложки тем')],
    ['archive', L('Arxiv', 'Archive', 'Архив')],
    ['log', L('Tarix', 'History', 'История')],
  ];
  const topicName = (slot: string) => {
    const id = slot.split('/').pop();
    const lesson = data?.lessons.find((l) => l.id === id);
    return lesson ? `${id?.toUpperCase()} · ${lesson.title}` : slot;
  };
  return (
    <section
      className="bo-card ill-admin"
      aria-labelledby="ill-admin-title"
      ref={root}
      tabIndex={-1}
      id="dizayn-rasmlari"
    >
      <h3 id="ill-admin-title">
        {L('Rasmlar kutubxonasi', 'Picture library', 'Библиотека картинок')}
      </h3>
      <p className="bo-hint">
        {L(
          'Dizayn rasmlari: bosh sahifa, bo‘limlar va mavzu muqovalari. Asl dizayn rasmlari bu yerda o‘zgarmaydi. Yashirilgan yoki o‘chirilgan rasm o‘rniga foydalanuvchilar shu dizaynning standart rasmini ko‘radi.',
          'Design pictures: home, sections and topic covers. Original design pictures are not changed here. If a picture is hidden or deleted, users see the design’s default one.',
          'Картинки дизайна: главная, разделы и обложки тем. Картинки исходного дизайна здесь не меняются. Вместо скрытой или удалённой картинки показывается стандартная.',
        )}
      </p>
      <div className="ill-bar">
        <label>
          {L('Dizayn', 'Design', 'Дизайн')}
          <select className="input" value={skin} onChange={(e) => setSkin(e.target.value)}>
            {(view?.skins || ['daftar']).map((k) => {
              const d = SKINS.find((s) => s.key === k);
              return (
                <option key={k} value={k}>
                  {d ? skinName(d, lang) : k}
                </option>
              );
            })}
          </select>
        </label>
        <div
          className="ill-tabs"
          role="tablist"
          aria-label={L('Rasm turlari', 'Picture types', 'Типы картинок')}
        >
          {tabs.map(([key, name]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              className={tab === key ? 'on' : ''}
              onClick={() => setTab(key)}
            >
              {key === 'log' && <History size={15} aria-hidden="true" />} {name}
            </button>
          ))}
        </div>
      </div>
      {failed && <p className="bo-hint bo-bad">{failed}</p>}
      {tab === 'hero' && (
        <label className="ill-default">
          {L('Standart bosh sahifa rasmi', 'Default home picture', 'Картинка главной по умолчанию')}
          <select
            className="input"
            value={view?.defaults[skin] || 'random'}
            disabled={busy}
            onChange={(e) =>
              void post(
                { op: 'default', skin, hero: e.target.value },
                L('Standart rasm saqlandi', 'Default saved', 'Сохранено'),
              )
            }
          >
            <option value="random">
              {L(
                'Tasodifiy (har foydalanuvchida o‘zgarmas)',
                'Random (stable per user)',
                'Случайная (своя у каждого)',
              )}
            </option>
            {heroes.map((x) => (
              <option key={x.id} value={heroKey(x)}>
                {x.name}
              </option>
            ))}
          </select>
          <small className="bo-hint">
            {L(
              'Rasmni o‘zi tanlamagan foydalanuvchilarga ko‘rsatiladi. O‘zi tanlaganlarning tanlovi saqlanadi.',
              'Shown to users who have not picked a picture. Their own choices are kept.',
              'Показывается тем, кто сам не выбрал. Выбор остальных сохраняется.',
            )}
          </small>
        </label>
      )}
      {tab !== 'log' && tab !== 'archive' && (
        <div className="row-actions">
          <Button size="sm" disabled={busy} onClick={() => setEditing({ kind: tab })}>
            <ImagePlus size={15} />{' '}
            {L('Yangi rasm yuklash', 'Upload a new picture', 'Загрузить новую')}
          </Button>
        </div>
      )}
      {tab === 'log' ? (
        <ol className="ill-log">
          {(view?.log || []).length === 0 && (
            <li className="bo-hint">
              {L('Hali o‘zgarish yo‘q.', 'No changes yet.', 'Изменений пока нет.')}
            </li>
          )}
          {(view?.log || []).map((x, i) => (
            <li key={x.at + ':' + i}>
              <time dateTime={new Date(x.at).toISOString()}>{when(x.at)}</time> · <b>{x.by}</b> ·{' '}
              {x.name}
              {x.note ? ' — ' + x.note : ''}
            </li>
          ))}
        </ol>
      ) : (
        <ul className="ill-list">
          {shown.length === 0 && (
            <li className="bo-hint">
              {L('Bu yerda rasm yo‘q.', 'No pictures here.', 'Здесь картинок нет.')}
            </li>
          )}
          {shown.map((x, i) => (
            <li key={x.id} className={'ill-item is-' + x.status}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={x.thumb}
                alt=""
                width={96}
                height={Math.round((96 * x.h) / x.w)}
                loading="lazy"
                decoding="async"
              />
              <div className="ill-body">
                <NameField
                  item={x}
                  busy={busy}
                  onSave={(name) =>
                    void post(
                      { op: 'update', id: x.id, name },
                      L('Nomi saqlandi', 'Name saved', 'Название сохранено'),
                    )
                  }
                />
                <p className="ill-meta">
                  <span className={'ill-badge is-' + x.status}>
                    {x.status === 'active'
                      ? L('Faol', 'Active', 'Активна')
                      : x.status === 'hidden'
                        ? L('Yashirin', 'Hidden', 'Скрыта')
                        : L('Arxivda', 'Archived', 'В архиве')}
                  </span>
                  <span className="ill-badge">
                    {x.builtin
                      ? L('Tayyor rasm', 'Built-in', 'Готовая')
                      : L('Qo‘shilgan', 'Added', 'Добавлена')}
                  </span>
                  <span className="ill-badge">v{x.version}</span>
                  {x.kind === 'cover' && <span className="ill-badge">{topicName(x.slot)}</span>}
                  {x.kind === 'section' && <span className="ill-badge">{x.slot}</span>}
                  {view?.defaults[skin] === heroKey(x) && x.kind === 'hero' && (
                    <span className="ill-badge is-default">
                      <Star size={12} aria-hidden="true" />{' '}
                      {L('Standart', 'Default', 'По умолчанию')}
                    </span>
                  )}
                  <span className="ill-date">
                    {L('Yangilangan', 'Updated', 'Обновлена')}: {when(x.updatedAt)}
                  </span>
                </p>
                {/* aylanish pastdagi katakchada ko'rinadi — ro'yxatda takrorlanmaydi */}
                {x.usage.some((u) => u !== ROTATION_USE) && (
                  <ul
                    className="ill-usage"
                    aria-label={L('Qayerda ishlatiladi', 'Where it is used', 'Где используется')}
                  >
                    {x.usage
                      .filter((u) => u !== ROTATION_USE)
                      .map((u) => (
                        <li key={u}>{u}</li>
                      ))}
                  </ul>
                )}
                {x.kind === 'hero' && x.status === 'active' && (
                  <label className="bo-check ill-rotate">
                    <input
                      type="checkbox"
                      checked={x.rotate}
                      disabled={busy}
                      onChange={(e) =>
                        void post(
                          { op: 'update', id: x.id, rotate: e.target.checked },
                          L('Saqlandi', 'Saved', 'Сохранено'),
                        )
                      }
                    />
                    {L(
                      'Surishda navbat bilan chiqadi',
                      'Shown when swiping',
                      'Показывается при пролистывании',
                    )}
                  </label>
                )}
                <div className="ill-actions">
                  {tab !== 'archive' && (
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy || i === 0}
                        aria-label={L('Yuqoriga', 'Move up', 'Выше')}
                        onClick={() =>
                          void post(
                            { op: 'move', id: x.id, dir: -1 },
                            L('Tartib saqlandi', 'Order saved', 'Порядок сохранён'),
                          )
                        }
                      >
                        <ArrowUp size={15} />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy || i === shown.length - 1}
                        aria-label={L('Pastga', 'Move down', 'Ниже')}
                        onClick={() =>
                          void post(
                            { op: 'move', id: x.id, dir: 1 },
                            L('Tartib saqlandi', 'Order saved', 'Порядок сохранён'),
                          )
                        }
                      >
                        <ArrowDown size={15} />
                      </Button>
                    </>
                  )}
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => setTrying(x)}>
                    <Monitor size={15} /> {L('Sinab ko‘rish', 'Try it', 'Проверить')}
                  </Button>
                  {x.status !== 'archived' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setEditing({ item: x, kind: x.kind })}
                    >
                      <RefreshCw size={15} /> {L('Almashtirish', 'Replace', 'Заменить')}
                    </Button>
                  )}
                  {x.versions.some((v) => v.n < x.version) || (x.builtin && x.version > 0) ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void post(
                          { op: 'revert', id: x.id },
                          L(
                            'Oldingi rasm qaytarildi',
                            'Previous picture restored',
                            'Прежняя картинка возвращена',
                          ),
                        )
                      }
                    >
                      <RotateCcw size={15} />{' '}
                      {L('Oldingi rasmga qaytish', 'Back to previous', 'Вернуть прежнюю')}
                    </Button>
                  ) : null}
                  {x.status === 'active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void post(
                          { op: 'update', id: x.id, status: 'hidden' },
                          L('Yashirildi', 'Hidden', 'Скрыта'),
                        )
                      }
                    >
                      <EyeOff size={15} /> {L('Yashirish', 'Hide', 'Скрыть')}
                    </Button>
                  )}
                  {x.status !== 'active' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void post(
                          { op: 'update', id: x.id, status: 'active' },
                          L('Faollashtirildi', 'Activated', 'Активирована'),
                        )
                      }
                    >
                      <Eye size={15} /> {L('Faollashtirish', 'Activate', 'Активировать')}
                    </Button>
                  )}
                  {x.status !== 'archived' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() =>
                        void post(
                          { op: 'update', id: x.id, status: 'archived' },
                          L('Arxivlandi', 'Archived', 'В архиве'),
                        )
                      }
                    >
                      <Archive size={15} /> {L('Arxivlash', 'Archive', 'В архив')}
                    </Button>
                  )}
                  {!x.builtin && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => setRemoving(x)}
                    >
                      <Trash2 size={15} /> {L('O‘chirish', 'Delete', 'Удалить')}
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <UploadDialog
          skin={skin}
          kind={editing.kind}
          item={editing.item}
          topics={(data?.lessons || []).map((l) => ({
            slot: `${l.courseId}/${l.id}`,
            name: `${l.id.toUpperCase()} · ${l.title}`,
          }))}
          onClose={() => setEditing(null)}
          onSaved={(v) => {
            setEditing(null);
            done(
              v,
              editing.item
                ? L('Rasm almashtirildi', 'Picture replaced', 'Картинка заменена')
                : L('Rasm qo‘shildi', 'Picture added', 'Картинка добавлена'),
            );
          }}
        />
      )}
      {trying && <TryDialog item={trying} src={trying.src} onClose={() => setTrying(null)} />}
      {removing && (
        <Modal
          title={L('Rasmni o‘chirish', 'Delete the picture', 'Удалить картинку')}
          onClose={() => setRemoving(null)}
        >
          <p>
            <b>{removing.name}</b>
          </p>
          {removing.usage.length ? (
            <>
              <p>
                {L(
                  'Bu rasm hozir ishlatilmoqda:',
                  'This picture is in use:',
                  'Картинка используется:',
                )}
              </p>
              <ul className="ill-usage">
                {removing.usage.map((u) => (
                  <li key={u}>{u}</li>
                ))}
              </ul>
              <p className="bo-hint">
                {L(
                  'O‘chirilsa, ular shu dizaynning standart rasmini ko‘radi. O‘chirish o‘rniga arxivlash ham mumkin.',
                  'If deleted, they will see the design’s default picture. You can archive it instead.',
                  'После удаления им покажется стандартная картинка. Можно вместо этого архивировать.',
                )}
              </p>
            </>
          ) : (
            <p className="bo-hint">
              {L(
                'Hozir hech qayerda ishlatilmayapti.',
                'Not used anywhere now.',
                'Сейчас нигде не используется.',
              )}
            </p>
          )}
          <div className="row-actions">
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => {
                const x = removing;
                setRemoving(null);
                void post(
                  { op: 'update', id: x.id, status: 'archived' },
                  L('Arxivlandi', 'Archived', 'В архиве'),
                );
              }}
            >
              <Archive size={15} /> {L('Arxivlash', 'Archive', 'В архив')}
            </Button>
            <Button
              size="sm"
              variant="default"
              className="ill-danger"
              disabled={busy}
              onClick={() => {
                const x = removing;
                setRemoving(null);
                void post(
                  { op: 'delete', id: x.id, confirm: true },
                  L('O‘chirildi', 'Deleted', 'Удалена'),
                );
              }}
            >
              <Trash2 size={15} /> {L('Baribir o‘chirish', 'Delete anyway', 'Всё равно удалить')}
            </Button>
          </div>
        </Modal>
      )}
    </section>
  );
}

function NameField({
  item,
  busy,
  onSave,
}: {
  item: AdminItem;
  busy: boolean;
  onSave: (name: string) => void;
}) {
  const L = useL();
  const [name, setName] = useState<string | null>(null);
  const value = name ?? item.name;
  return (
    <form
      className="ill-name"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim() && value.trim() !== item.name) onSave(value.trim());
        setName(null);
      }}
    >
      <input
        className="input"
        value={value}
        maxLength={80}
        aria-label={L('Rasm nomi', 'Picture name', 'Название картинки')}
        onChange={(e) => setName(e.target.value)}
      />
      {name !== null && name.trim() !== item.name && (
        <Button size="sm" type="submit" disabled={busy}>
          {L('Saqlash', 'Save', 'Сохранить')}
        </Button>
      )}
    </form>
  );
}

function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const L = useL();
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className={'ill-dialog' + (wide ? ' is-wide' : '')}
      aria-label={title}
      onClose={(e) => e.target === e.currentTarget && onClose()}
    >
      <header>
        <h4>{title}</h4>
        <button
          type="button"
          className="ill-close"
          aria-label={L('Yopish', 'Close', 'Закрыть')}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      {children}
    </dialog>
  );
}

/** Kompyuter va telefon ko'rinishida sinash: rasm saytdagi joyiga o'xshash ramkada. */
function TryDialog({
  item,
  src,
  onClose,
}: {
  item: { kind: IllusKind; name: string };
  src: string;
  onClose: () => void;
}) {
  const L = useL();
  return (
    <Modal
      title={L('Sinab ko‘rish', 'Try it', 'Проверка') + ' · ' + item.name}
      onClose={onClose}
      wide
    >
      <div className="ill-try">
        {(['desktop', 'phone'] as const).map((d) => (
          <figure key={d} className={'ill-frame is-' + d + ' is-' + item.kind}>
            <figcaption>
              {d === 'desktop' ? (
                <Monitor size={14} aria-hidden="true" />
              ) : (
                <Smartphone size={14} aria-hidden="true" />
              )}{' '}
              {d === 'desktop'
                ? L('Kompyuter', 'Desktop', 'Компьютер')
                : L('Telefon', 'Phone', 'Телефон')}
            </figcaption>
            <div className="ill-frame-page">
              {item.kind === 'hero' && (
                <div className="ill-frame-text">
                  <i />
                  <i />
                  <i />
                </div>
              )}
              <div className="ill-frame-pic">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" />
              </div>
            </div>
          </figure>
        ))}
      </div>
    </Modal>
  );
}

/** Yangi rasm yoki almashtirish: fayl → (ixtiyoriy) qirqish → sinab ko'rish → saqlash. */
function UploadDialog({
  skin,
  kind,
  item,
  topics,
  onClose,
  onSaved,
}: {
  skin: string;
  kind: IllusKind;
  item?: AdminItem;
  topics: { slot: string; name: string }[];
  onClose: () => void;
  onSaved: (v: AdminView) => void;
}) {
  const { request, toast } = useApp();
  const L = useL();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [cutting, setCutting] = useState(false);
  const [name, setName] = useState('');
  const [slot, setSlot] = useState(
    kind === 'section' ? 'courses' : kind === 'cover' ? topics[0]?.slot || '' : '',
  );
  const [busy, setBusy] = useState(false);
  const [trying, setTrying] = useState(false);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const pick = async (file: File | undefined) => {
    if (!file) return;
    try {
      const b = await fit(file);
      const bitmap = await createImageBitmap(b);
      setSize({ w: bitmap.width, h: bitmap.height });
      setBlob(b);
      setUrl(URL.createObjectURL(b));
      setCrop(null);
      setCutting(false);
      // fayl o'qilayotganda admin yozib qo'ygan nomni ustidan yozmaymiz
      if (!item) setName((n) => n || file.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80));
    } catch (e) {
      toast((e as Error).message);
    }
  };
  const save = async () => {
    if (!blob) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set('file', blob, 'rasm');
      if (crop && cutting) form.set('crop', JSON.stringify(crop));
      if (item) form.set('id', item.id);
      else {
        form.set('skin', skin);
        form.set('kind', kind);
        form.set('slot', slot);
        form.set('name', name);
      }
      const r = await request('/api/illustrations', { method: 'PUT', body: form });
      const v = (await r.json().catch(() => null)) as (AdminView & { error?: string }) | null;
      if (!r.ok || !v?.items)
        throw new Error(v?.error || L('Saqlanmadi', 'Not saved', 'Не сохранено'));
      onSaved(v);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const title = item
    ? L('Rasmni almashtirish', 'Replace the picture', 'Заменить картинку') + ' · ' + item.name
    : L('Yangi rasm', 'New picture', 'Новая картинка');
  return (
    <Modal title={title} onClose={onClose} wide>
      <div className="ill-upload">
        <label className="ill-file">
          <Upload size={16} aria-hidden="true" />{' '}
          {L(
            'Rasm faylini tanlang (PNG, JPEG, WebP yoki AVIF)',
            'Choose an image (PNG, JPEG, WebP or AVIF)',
            'Выберите файл (PNG, JPEG, WebP или AVIF)',
          )}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif"
            onChange={(e) => void pick(e.target.files?.[0])}
          />
        </label>
        {!item && (
          <>
            <label>
              {L('Nomi', 'Name', 'Название')}
              <input
                className="input"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {kind === 'section' && (
              <label>
                {L('Bo‘lim', 'Section', 'Раздел')}
                <select className="input" value={slot} onChange={(e) => setSlot(e.target.value)}>
                  {SECTION_SLOTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {kind === 'cover' && (
              <label>
                {L('Mavzu', 'Topic', 'Тема')}
                <select className="input" value={slot} onChange={(e) => setSlot(e.target.value)}>
                  {topics.map((t) => (
                    <option key={t.slot} value={t.slot}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </>
        )}
        {url && size && (
          <>
            <label className="bo-check">
              <input
                type="checkbox"
                checked={cutting}
                onChange={(e) => setCutting(e.target.checked)}
              />
              {L('Rasmni qirqish', 'Crop the picture', 'Обрезать картинку')}
            </label>
            {cutting ? (
              <Cropper url={url} size={size} aspect={ASPECT[kind]} onChange={setCrop} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="ill-upload-preview" src={url} alt="" />
            )}
            <small className="bo-hint">
              {L('Asl rasm', 'Original', 'Оригинал')}: {size.w} × {size.h} px.{' '}
              {L(
                'Serverda tekshiriladi, EXIF va joylashuv ma’lumoti olib tashlanadi, WebP’ga aylantiriladi.',
                'Checked on the server; EXIF and location data are removed; converted to WebP.',
                'Проверяется на сервере; EXIF и геоданные удаляются; сохраняется в WebP.',
              )}
            </small>
          </>
        )}
        <div className="row-actions">
          <Button size="sm" variant="outline" disabled={!url} onClick={() => setTrying(true)}>
            <Smartphone size={15} />{' '}
            {L(
              'Kompyuter va telefonda sinash',
              'Try on desktop and phone',
              'Проверить на компьютере и телефоне',
            )}
          </Button>
          <Button
            size="sm"
            disabled={!blob || busy || (!item && !name.trim())}
            onClick={() => void save()}
          >
            <Upload size={15} /> {L('Saqlash', 'Save', 'Сохранить')}
          </Button>
        </div>
      </div>
      {trying && url && (
        <TryDialog
          item={{ kind, name: name || item?.name || '' }}
          src={url}
          onClose={() => setTrying(false)}
        />
      )}
    </Modal>
  );
}

/** Qirqish: ramkani surib joylashtirish va kattaligini o'zgartirish (nisbat — rasm turiga mos). */
function Cropper({
  url,
  size,
  aspect,
  onChange,
}: {
  url: string;
  size: { w: number; h: number };
  aspect: number;
  onChange: (c: Crop) => void;
}) {
  const L = useL();
  const maxW = Math.min(size.w, size.h * aspect);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const box = useRef<HTMLDivElement | null>(null);
  const w = Math.round(maxW * scale),
    h = Math.round(w / aspect);
  const x = Math.round((size.w - w) * pos.x),
    y = Math.round((size.h - h) * pos.y);
  useEffect(() => onChange({ x, y, w, h }), [x, y, w, h, onChange]);
  const move = (e: RPointerEvent) => {
    const d = drag.current,
      el = box.current;
    if (!d || !el) return;
    const r = el.getBoundingClientRect();
    const k = size.w / r.width;
    const free = { x: size.w - w || 1, y: size.h - h || 1 };
    setPos({
      x: Math.min(1, Math.max(0, d.px + ((e.clientX - d.x) * k) / free.x)),
      y: Math.min(1, Math.max(0, d.py + ((e.clientY - d.y) * k) / free.y)),
    });
  };
  return (
    <div className="ill-crop">
      <div className="ill-crop-box" ref={box}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={url} alt="" draggable={false} />
        <div
          className="ill-crop-frame"
          role="slider"
          tabIndex={0}
          aria-label={L(
            'Qirqish ramkasi (strelkalar bilan suring)',
            'Crop frame (move with arrow keys)',
            'Рамка обрезки (стрелки)',
          )}
          aria-valuetext={`${x}, ${y}, ${w} × ${h}`}
          style={{
            left: (x / size.w) * 100 + '%',
            top: (y / size.h) * 100 + '%',
            width: (w / size.w) * 100 + '%',
            height: (h / size.h) * 100 + '%',
          }}
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
          }}
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={(e) => {
            const step = 0.04;
            const k: Record<string, [number, number]> = {
              ArrowLeft: [-step, 0],
              ArrowRight: [step, 0],
              ArrowUp: [0, -step],
              ArrowDown: [0, step],
            };
            const d = k[e.key];
            if (!d) return;
            e.preventDefault();
            setPos((p) => ({
              x: Math.min(1, Math.max(0, p.x + d[0])),
              y: Math.min(1, Math.max(0, p.y + d[1])),
            }));
          }}
        />
      </div>
      <label>
        {L('Ramka kattaligi', 'Frame size', 'Размер рамки')}
        <input
          type="range"
          min={0.3}
          max={1}
          step={0.01}
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
        />
      </label>
      <small className="bo-hint">
        {w} × {h} px
      </small>
    </div>
  );
}
