'use client';
import { useState } from 'react';
import { Check, Eye, Palette, RotateCcw, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { useSkin, type SkinView } from './skin';
import { HomeArtSettings } from './home-art';
import { tr } from '@/lib/points';
import { DEFAULT_SKIN, skinName, skinNote, skinOf } from '@/lib/skins';
import { DesignSwatch } from './cms/swatch';
import type { Vars } from '@/lib/cms/runtime';
import type { Lang } from '@/lib/types';

/* 🎨 «Kabinet → Sozlamalar → Dizaynlar»: faol Premium obunachi (yoki administrator hammaga ochgan bo'lsa — har bir
   foydalanuvchi) «Asl dizayn» va «Daftar» orasidan tanlaydi.
   «Ko'rib chiqish» — faqat shu oynada (hech narsa yozilmaydi), «Bekor qilish» — hech narsa yozmaydi,
   «Qo'llash» — server muvaffaqiyatli javob bergandan keyingina saqlanadi, «Asl dizaynga qaytish» — har doim mumkin.
   Obunasizlarga bu bo'lim (reklama yoki qulflangan karta ham) ko'rinmaydi. Xodim rasmlarni tekshirish uchun
   faqat ko'rib chiqadi. Daftar qo'llangan bo'lsa — shu yerda «Bosh sahifa rasmi» ham (components/home-art.tsx). */

export function SkinSettings({ page = false }: { page?: boolean }) {
  const { lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { view, preview, setPreview, setSeason, save } = useSkin();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!skinsShown(view)) return null;
  const current = view.choice;
  const designs = view.designs || [];
  const selected = picked || preview || current;
  // saqlash: tayyor dizayn — faol obunachi yoki administrator hammaga ochgan (xodim aks holda faqat ko'rib chiqadi);
  // yaratilgan dizayn — ro'yxatda bo'lsa ochiq (server ham tekshiradi)
  const canSave = saveable(view, selected);
  const tryOut = async (key: string) => {
    setBusy(true);
    try {
      await setPreview(key);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const run = async (key: string) => {
    setBusy(true);
    try {
      await save(key);
      setPicked(null);
      toast(
        key === DEFAULT_SKIN
          ? L(
              'Asl dizayn qaytarildi',
              'Original design restored',
              'Исходный дизайн возвращён',
              'designs.original-design-restored.message',
            )
          : L('Dizayn saqlandi', 'Design saved', 'Дизайн сохранён', 'designs.design-saved.message'),
      );
    } catch (e) {
      // saqlanmadi — ko'rinish va tanlov o'zgarmaydi
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      className={'panel profile-card skin-settings' + (page ? ' is-page' : '')}
      id="dizaynlar"
      aria-labelledby="skin-settings-title"
    >
      <h2 id="skin-settings-title">
        <Palette size={20} aria-hidden="true" />{' '}
        {L('Dizaynlar', 'Designs', 'Дизайны', 'designs.designs.title')}
      </h2>
      <p className="muted">
        {!view.open && !designs.length
          ? L(
              'Xodimlar dizaynni faqat ko‘rib chiqadi — rasmlarni tekshirish uchun. Saqlash faol Premium obunachilarga.',
              'Staff can only preview a design to check its pictures. Saving is for active Premium subscribers.',
              'Сотрудники только просматривают дизайн, чтобы проверить картинки. Сохранять могут активные подписчики Premium.',
              'designs.staff-can-only-preview.text',
            )
          : L(
              'Bosh sahifa va menyu ko‘rinishini tanlang. Darslar, ballar va javoblaringiz o‘zgarmaydi.',
              'Choose how the home page and menu look. Your lessons, points and answers stay the same.',
              'Выберите вид главной страницы и меню. Уроки, баллы и ответы не меняются.',
              'designs.choose-how-home-page.text',
            )}
      </p>
      {view.renew && (
        <p className="skin-renew" role="status">
          {L(
            'Obunangiz yangilandi. «{design}» dizaynini qayta yoqishingiz mumkin.',
            'Your subscription was renewed. You can switch the “{design}” design on again.',
            'Подписка продлена. Дизайн «{design}» можно включить снова.',
            'designs.subscription-was-renewed-can.text',
            { design: nameOf(view, view.renewId || 'daftar', lang) },
          )}
        </p>
      )}
      {view.season && (
        <div className="skin-season">
          <span>
            <b>{view.season.title}</b>
            <small>
              {L(
                'Mavsumiy ko‘rinish. Tugagach, o‘z dizayningiz qaytadi.',
                'A seasonal look. Your own design returns when it ends.',
                'Сезонный вид. После него вернётся ваш дизайн.',
                'designs.seasonal-look.text',
              )}
            </small>
          </span>
          <Button
            size="sm"
            variant={view.season.on ? 'outline' : 'default'}
            disabled={busy}
            onClick={() => {
              setBusy(true);
              setSeason(view.season!.id, !view.season!.on)
                .catch((e: Error) => toast(e.message))
                .finally(() => setBusy(false));
            }}
          >
            {view.season.on
              ? L('O‘chirish', 'Turn off', 'Выключить', 'designs.season-off.button')
              : L('Yoqish', 'Turn on', 'Включить', 'designs.season-on.button')}
          </Button>
        </div>
      )}
      <div
        className="skin-options"
        role="radiogroup"
        aria-label={L('Dizayn', 'Design', 'Дизайн', 'designs.design.aria')}
      >
        {view.skins.map((key) => {
          const def = skinOf(key);
          if (!def) return null;
          const on = selected === key;
          return (
            <button
              type="button"
              key={key}
              role="radio"
              aria-checked={on}
              className={'skin-option' + (on ? ' on' : '')}
              onClick={() => setPicked(key)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={def.preview}
                alt=""
                loading="lazy"
                decoding="async"
                width={240}
                height={160}
              />
              <span className="skin-option-text">
                <b>
                  {skinName(def, lang)}
                  {key === current && (
                    <em className="skin-current">
                      {L('Hozirgi', 'Current', 'Текущий', 'designs.current.button')}
                    </em>
                  )}
                  {def.access === 'premium' && !view.free && <em className="skin-tag">Premium</em>}
                </b>
                <small>{skinNote(def, lang)}</small>
              </span>
            </button>
          );
        })}
        {/* 10.3: administrator yaratgan dizaynlar (server faqat shu foydalanuvchiga ochiqlarini beradi) */}
        {designs.map((d) => {
          const on = selected === d.id;
          return (
            <button
              type="button"
              key={d.id}
              role="radio"
              aria-checked={on}
              className={'skin-option' + (on ? ' on' : '')}
              onClick={() => setPicked(d.id)}
            >
              <DesignSwatch design={d} />
              <span className="skin-option-text">
                <b>
                  {d.name}
                  {d.id === current && (
                    <em className="skin-current">
                      {L('Hozirgi', 'Current', 'Текущий', 'designs.current-2.button')}
                    </em>
                  )}
                  {d.access === 'premium' && <em className="skin-tag">Premium</em>}
                </b>
                {d.desc && <small>{d.desc}</small>}
              </span>
            </button>
          );
        })}
      </div>
      <div className="row-actions skin-actions">
        {selected !== current && selected !== preview && (
          <Button variant="outline" disabled={busy} onClick={() => void tryOut(selected)}>
            <Eye size={16} />{' '}
            {L('Ko‘rib chiqish', 'Preview', 'Предпросмотр', 'designs.preview.button')}
          </Button>
        )}
        {canSave && selected !== current && (
          <Button disabled={busy} onClick={() => void run(selected)}>
            <Check size={16} /> {L('Qo‘llash', 'Apply', 'Применить', 'designs.apply.button')}
          </Button>
        )}
        {(preview || picked) && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              void setPreview(null);
              setPicked(null);
            }}
          >
            <X size={16} /> {L('Bekor qilish', 'Cancel', 'Отмена', 'designs.cancel.button')}
          </Button>
        )}
        {current !== DEFAULT_SKIN && (
          <Button variant="secondary" disabled={busy} onClick={() => void run(DEFAULT_SKIN)}>
            <RotateCcw size={16} />{' '}
            {L(
              'Asl dizaynga qaytish',
              'Back to original',
              'Вернуть исходный',
              'designs.back-original.button',
            )}
          </Button>
        )}
      </div>
      <HomeArtSettings />
    </section>
  );
}

const skinsShown = (v: SkinView | null): v is SkinView =>
  !!v?.module && (v.open || v.staff || !!v.designs?.length || !!v.season);
const saveable = (v: SkinView, key: string) =>
  key === DEFAULT_SKIN || v.open || !!v.designs?.some((d) => d.id === key);
const nameOf = (v: SkinView, key: string, lang: Lang) => {
  const def = skinOf(key);
  return def ? skinName(def, lang) : v.designs?.find((d) => d.id === key)?.name || '';
};

/** Ko'rib chiqilayotganda pastdagi kichik panel: istalgan sahifada «Qo'llash» yoki «Bekor qilish». */
export function SkinPreviewBar() {
  const { lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const { view, preview, setPreview, save } = useSkin();
  const [busy, setBusy] = useState(false);
  const name = preview && view ? nameOf(view, preview, lang) : '';
  if (!preview || !name || !view?.module) return null;
  return (
    <div
      className="skin-preview-bar"
      role="region"
      aria-label={L(
        'Dizaynni ko‘rib chiqish',
        'Design preview',
        'Предпросмотр дизайна',
        'designs.design-preview.aria',
      )}
    >
      <span>
        <Eye size={16} aria-hidden="true" />{' '}
        {L('Ko‘rib chiqilmoqda', 'Previewing', 'Просмотр', 'designs.previewing.text')}:{' '}
        <b>{name}</b>
      </span>
      {saveable(view, preview) && (
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await save(preview);
              toast(
                L(
                  'Dizayn saqlandi',
                  'Design saved',
                  'Дизайн сохранён',
                  'designs.design-saved-2.message',
                ),
              );
            } catch (e) {
              toast((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Check size={15} /> {L('Qo‘llash', 'Apply', 'Применить', 'designs.apply-2.button')}
        </Button>
      )}
      <Button size="sm" variant="outline" disabled={busy} onClick={() => void setPreview(null)}>
        <X size={15} /> {L('Bekor qilish', 'Cancel', 'Отмена', 'designs.cancel-2.button')}
      </Button>
    </div>
  );
}

/** #dizaynlar — to'g'ridan-to'g'ri havola: modul yopiq yoki obuna yo'q bo'lsa «Bu bo'lim hozircha yoqilmagan». */
export function SkinsPage() {
  const { lang } = useApp();
  const { view, ready } = useSkin();
  if (!ready) return <div className="loading-line" aria-hidden="true" />;
  if (!skinsShown(view))
    return (
      <section className="panel feature-closed" role="status">
        <span aria-hidden="true">🔒</span>
        <h1>
          {tr(
            lang,
            'Bu bo‘lim hozircha yoqilmagan',
            'This section is not enabled yet',
            'Раздел пока не включён',
            'designs.this-section-not-enabled.title',
          )}
        </h1>
      </section>
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {tr(
              lang,
              'KABINET · SOZLAMALAR',
              'ACCOUNT · SETTINGS',
              'КАБИНЕТ · НАСТРОЙКИ',
              'designs.account-settings.text',
            )}
          </span>
          <h1>{tr(lang, 'Dizaynlar', 'Designs', 'Дизайны', 'designs.designs-2.title')}</h1>
        </div>
      </div>
      <SkinSettings page />
    </>
  );
}
