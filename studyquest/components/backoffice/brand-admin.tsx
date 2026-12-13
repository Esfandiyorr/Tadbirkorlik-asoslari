'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImageUp, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { useApp } from '../provider';
import { BrandMark } from '../brand-mark';
import { shrink } from '../site-content';
import { useAdminView, useL } from './common';
import {
  BRAND_IMAGES,
  DEFAULT_BRAND,
  HEX_COLOR,
  HOME_SECTIONS,
  type Brand,
  type HomeLayout,
  type SiteSettings,
} from '@/lib/site-settings';

/* 🏷 Sayt boshqaruvi → Brending: platforma nomi, logotip, belgi, sarlavha, tavsif, asosiy rang va bosh sahifa
   bo'limlarining tartibi. Kurs nomlari (masalan, «Tadbirkorlik asoslari») va eski havolalar bunga bog'liq emas.
   O'zgarishlar bir daqiqa ichida hammaga ko'rinadi (sahifa keshi 60 soniya). */

type Draft = Pick<Brand, 'name' | 'shortName' | 'title' | 'description' | 'accent'>;
const draftOf = (b: Brand): Draft => ({
  name: b.name,
  shortName: b.shortName,
  title: b.title,
  description: b.description,
  accent: b.accent,
});

export function BrandAdmin() {
  const L = useL();
  const { lang, request, toast } = useApp();
  const { data, setData, error, busy, act } = useAdminView<SiteSettings>('siteBrand', 'siteBrand');
  const [draft, setDraft] = useState<Draft>(draftOf(DEFAULT_BRAND));
  const [home, setHome] = useState<HomeLayout>([]);
  const [uploading, setUploading] = useState('');
  const loaded = useRef(false);
  useEffect(() => {
    if (!data) return;
    if (!loaded.current) setDraft(draftOf(data.brand));
    setHome(data.home);
    loaded.current = true;
  }, [data]);

  if (error) return <p className="soft-empty panel">{error}</p>;
  if (!data) return <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…')}</p>;

  const set = (k: keyof Draft) => (e: { target: { value: string } }) =>
    setDraft((d) => ({ ...d, [k]: e.target.value }));
  const colorOk = HEX_COLOR.test(draft.accent);
  const changed = JSON.stringify(draft) !== JSON.stringify(draftOf(data.brand));
  const homeChanged = JSON.stringify(home) !== JSON.stringify(data.home);

  async function upload(kind: 'logo' | 'icon', file: File | undefined) {
    if (!file) return;
    setUploading(kind);
    try {
      const form = new FormData();
      form.append('o', BRAND_IMAGES[kind]);
      form.append('file', await shrink(file, kind === 'icon' ? 512 : 800), 'rasm');
      const r = await request('/api/site/upload', { method: 'POST', body: form }),
        v = await r.json();
      if (!r.ok) throw new Error(v.error || 'Xatolik');
      const fresh = await request('/api/platform?view=siteBrand');
      if (fresh.ok) setData(await fresh.json());
      toast(L('Rasm yuklandi ✅', 'Image uploaded ✅', 'Картинка загружена ✅'));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setUploading('');
    }
  }

  const move = (i: number, dir: -1 | 1) =>
    setHome((rows) => {
      const j = i + dir;
      if (j < 0 || j >= rows.length) return rows;
      const next = rows.slice();
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const preview: Brand = {
    ...data.brand,
    ...draft,
    accent: colorOk ? draft.accent : data.brand.accent,
  };
  const image = (kind: 'logo' | 'icon', label: string, hint: string) => (
    <div className="ds-image-field">
      {data.brand[kind] ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={data.brand[kind]} alt="" />
      ) : (
        <span className="ds-row-icon" aria-hidden="true">
          <ImageUp size={18} />
        </span>
      )}
      <div className="ds-row-text">
        <b>{label}</b>
        <small>{hint}</small>
      </div>
      <label className="ds-upload">
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={!!uploading}
          onChange={(e) => {
            void upload(kind, e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <span>
          {uploading === kind
            ? L('Yuklanmoqda…', 'Uploading…', 'Загрузка…')
            : L('Yuklash', 'Upload', 'Загрузить')}
        </span>
      </label>
      {data.brand[kind] && (
        <Button
          size="sm"
          variant="ghost"
          disabled={!!busy}
          aria-label={L('Olib tashlash', 'Remove', 'Удалить')}
          onClick={() =>
            void act(
              { op: 'removeImage', kind },
              'img-' + kind,
              L('Standart belgi qaytarildi', 'Default restored', 'Возвращён стандартный'),
            ).catch(() => {})
          }
        >
          <Trash2 size={15} />
        </Button>
      )}
    </div>
  );

  return (
    <div className="ds-brand-admin">
      <div
        className="ds-card ds-brand-preview"
        aria-label={L('Ko‘rinishi', 'Preview', 'Предпросмотр')}
      >
        <span className="ds-brand">
          <BrandMark brand={preview} />
        </span>
        <span className="ds-preview-btn" style={{ background: preview.accent }}>
          {L('Tugma', 'Button', 'Кнопка')}
        </span>
      </div>

      <form
        className="ds-card ds-form"
        onSubmit={(e) => {
          e.preventDefault();
          void act(
            { op: 'brand', ...draft },
            'brand',
            L('Brend saqlandi ✅', 'Brand saved ✅', 'Бренд сохранён ✅'),
          )
            .then((v) => v && setDraft(draftOf(v.brand)))
            .catch(() => {});
        }}
      >
        <h3 className="ds-section-title">
          {L('Nomi va rangi', 'Name and colour', 'Название и цвет')}
        </h3>
        <label>
          {L('Platforma nomi', 'Platform name', 'Название платформы')}
          <input
            className="input"
            required
            maxLength={40}
            value={draft.name}
            onChange={set('name')}
          />
        </label>
        <label>
          {L(
            'Qisqa nom (telefon ilovasi)',
            'Short name (phone app)',
            'Короткое название (приложение)',
          )}
          <input
            className="input"
            required
            maxLength={20}
            value={draft.shortName}
            onChange={set('shortName')}
          />
        </label>
        <label>
          {L('Brauzer sarlavhasi', 'Browser title', 'Заголовок вкладки')}
          <input
            className="input"
            required
            maxLength={70}
            value={draft.title}
            onChange={set('title')}
          />
        </label>
        <label>
          {L('Qisqa tavsif', 'Short description', 'Краткое описание')}
          <textarea
            className="input"
            rows={2}
            maxLength={200}
            value={draft.description}
            onChange={set('description')}
          />
        </label>
        <label>
          {L('Asosiy rang', 'Accent colour', 'Основной цвет')}
          <span className="ds-color-field">
            <input
              type="color"
              value={colorOk ? draft.accent : DEFAULT_BRAND.accent}
              onChange={set('accent')}
              aria-label={L('Rangni tanlash', 'Pick colour', 'Выбрать цвет')}
            />
            <input
              className="input"
              value={draft.accent}
              onChange={set('accent')}
              maxLength={7}
              pattern="#[0-9a-fA-F]{6}"
              spellCheck={false}
            />
            {draft.accent.toLowerCase() !== DEFAULT_BRAND.accent && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setDraft((d) => ({ ...d, accent: DEFAULT_BRAND.accent }))}
              >
                {L('Standart', 'Default', 'Стандарт')}
              </Button>
            )}
          </span>
        </label>
        <Button type="submit" disabled={!changed || !colorOk || !!busy}>
          {busy === 'brand'
            ? L('Saqlanmoqda…', 'Saving…', 'Сохранение…')
            : L('Saqlash', 'Save', 'Сохранить')}
        </Button>
      </form>

      <section className="ds-card ds-form">
        <h3 className="ds-section-title">
          {L('Logotip va belgi', 'Logo and icon', 'Логотип и значок')}
        </h3>
        {image(
          'logo',
          L('Logotip', 'Logo', 'Логотип'),
          L(
            'Menyuda nom o‘rnida chiqadi. Gorizontal PNG yoki WEBP.',
            'Shown in the menu instead of the name. Horizontal PNG or WEBP.',
            'Показывается в меню вместо названия. Горизонтальный PNG или WEBP.',
          ),
        )}
        {image(
          'icon',
          L('Belgi (favicon va ilova)', 'Icon (favicon and app)', 'Значок (favicon и приложение)'),
          L(
            'Kvadrat rasm, kamida 512×512 px.',
            'Square image, at least 512×512 px.',
            'Квадратное изображение, не меньше 512×512 px.',
          ),
        )}
      </section>

      <section className="ds-card ds-sections-admin">
        <div className="ds-form" style={{ paddingBottom: 4 }}>
          <h3 className="ds-section-title">
            {L('Bosh sahifa bo‘limlari', 'Home sections', 'Разделы главной')}
          </h3>
          <p className="muted">
            {L(
              'Talabaning bosh sahifasida qaysi bo‘limlar va qaysi tartibda chiqishini tanlang. Bo‘sh bo‘limlar o‘zi yashirinadi.',
              'Choose which sections students see on Home and in what order. Empty sections hide themselves.',
              'Выберите, какие разделы и в каком порядке видны на главной. Пустые разделы скрываются сами.',
            )}
          </p>
        </div>
        <ol>
          {home.map((row, i) => {
            const info = HOME_SECTIONS.find((s) => s.id === row.id)!;
            const name = info.name[lang === 'en' ? 1 : lang === 'ru' ? 2 : 0];
            return (
              <li key={row.id}>
                <span>
                  {name}
                  {!info.ready && (
                    <small>
                      {' · '}
                      {L('modul hali ochilmagan', 'module not live yet', 'модуль ещё не открыт')}
                    </small>
                  )}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={i === 0}
                  aria-label={L('Yuqoriga', 'Move up', 'Выше') + ': ' + name}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp size={15} />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={i === home.length - 1}
                  aria-label={L('Pastga', 'Move down', 'Ниже') + ': ' + name}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown size={15} />
                </Button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.on}
                  aria-label={name}
                  className={'ds-switch' + (row.on ? ' on' : '')}
                  onClick={() =>
                    setHome((rows) => rows.map((r) => (r.id === row.id ? { ...r, on: !r.on } : r)))
                  }
                >
                  <i />
                </button>
              </li>
            );
          })}
        </ol>
        <div className="ds-actions" style={{ padding: 12 }}>
          <Button
            disabled={!homeChanged || !!busy}
            onClick={() =>
              void act(
                { op: 'home', sections: home },
                'home',
                L('Tartib saqlandi ✅', 'Order saved ✅', 'Порядок сохранён ✅'),
              ).catch(() => {})
            }
          >
            {L('Saqlash', 'Save', 'Сохранить')}
          </Button>
          {homeChanged && (
            <Button variant="ghost" onClick={() => setHome(data.home)}>
              {L('Bekor qilish', 'Cancel', 'Отмена')}
            </Button>
          )}
        </div>
      </section>

      <div>
        <Button
          variant="outline"
          disabled={!!busy}
          onClick={() => {
            if (
              !confirm(
                L(
                  'Nom, rang va bo‘limlar tartibi standart holatga qaytsinmi? Yuklangan rasmlar qoladi.',
                  'Reset name, colour and section order to defaults? Uploaded images stay.',
                  'Вернуть название, цвет и порядок разделов по умолчанию? Загруженные картинки останутся.',
                ),
              )
            )
              return;
            void act(
              { op: 'reset' },
              'reset',
              L('Standart holatga qaytarildi', 'Reset to defaults', 'Сброшено'),
            )
              .then((v) => v && setDraft(draftOf(v.brand)))
              .catch(() => {});
          }}
        >
          {L('Standart holatga qaytarish', 'Reset to defaults', 'Сбросить')}
        </Button>
      </div>
    </div>
  );
}
