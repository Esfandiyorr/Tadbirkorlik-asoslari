'use client';
import { useState } from 'react';
import { Check, Eye, Palette, RotateCcw, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { useSkin } from './skin';
import { HomeArtSettings } from './home-art';
import { tr } from '@/lib/points';
import { DEFAULT_SKIN, skinName, skinNote, skinOf } from '@/lib/skins';

/* 🎨 «Kabinet → Sozlamalar → Dizaynlar»: faol Premium obunachi (yoki administrator hammaga ochgan bo'lsa — har bir
   foydalanuvchi) «Asl dizayn» va «Daftar» orasidan tanlaydi.
   «Ko'rib chiqish» — faqat shu oynada (hech narsa yozilmaydi), «Bekor qilish» — hech narsa yozmaydi,
   «Qo'llash» — server muvaffaqiyatli javob bergandan keyingina saqlanadi, «Asl dizaynga qaytish» — har doim mumkin.
   Obunasizlarga bu bo'lim (reklama yoki qulflangan karta ham) ko'rinmaydi. Xodim rasmlarni tekshirish uchun
   faqat ko'rib chiqadi. Daftar qo'llangan bo'lsa — shu yerda «Bosh sahifa rasmi» ham (components/home-art.tsx). */

export function SkinSettings({ page = false }: { page?: boolean }) {
  const { lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const { view, preview, setPreview, save } = useSkin();
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!view?.module || !(view.open || view.staff)) return null;
  const current = view.choice;
  // saqlash: faol obunachi yoki administrator hammaga ochgan (xodim aks holda faqat ko'rib chiqadi)
  const canSave = view.open;
  const selected = picked || preview || current;
  const run = async (key: string) => {
    setBusy(true);
    try {
      await save(key);
      setPicked(null);
      toast(
        key === DEFAULT_SKIN
          ? L('Asl dizayn qaytarildi', 'Original design restored', 'Исходный дизайн возвращён')
          : L('Dizayn saqlandi', 'Design saved', 'Дизайн сохранён'),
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
        <Palette size={20} aria-hidden="true" /> {L('Dizaynlar', 'Designs', 'Дизайны')}
      </h2>
      <p className="muted">
        {!canSave
          ? L(
              'Xodimlar dizaynni faqat ko‘rib chiqadi — rasmlarni tekshirish uchun. Saqlash faol Premium obunachilarga.',
              'Staff can only preview a design to check its pictures. Saving is for active Premium subscribers.',
              'Сотрудники только просматривают дизайн, чтобы проверить картинки. Сохранять могут активные подписчики Premium.',
            )
          : L(
              'Bosh sahifa va menyu ko‘rinishini tanlang. Darslar, ballar va javoblaringiz o‘zgarmaydi.',
              'Choose how the home page and menu look. Your lessons, points and answers stay the same.',
              'Выберите вид главной страницы и меню. Уроки, баллы и ответы не меняются.',
            )}
      </p>
      {view.renew && (
        <p className="skin-renew" role="status">
          {L(
            'Obunangiz yangilandi. «Daftar» dizaynini qayta yoqishingiz mumkin.',
            'Your subscription was renewed. You can switch the Notebook design on again.',
            'Подписка продлена. Дизайн «Тетрадь» можно включить снова.',
          )}
        </p>
      )}
      <div className="skin-options" role="radiogroup" aria-label={L('Dizayn', 'Design', 'Дизайн')}>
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
                    <em className="skin-current">{L('Hozirgi', 'Current', 'Текущий')}</em>
                  )}
                  {def.access === 'premium' && !view.free && <em className="skin-tag">Premium</em>}
                </b>
                <small>{skinNote(def, lang)}</small>
              </span>
            </button>
          );
        })}
      </div>
      <div className="row-actions skin-actions">
        {selected !== current && selected !== preview && (
          <Button variant="outline" disabled={busy} onClick={() => setPreview(selected)}>
            <Eye size={16} /> {L('Ko‘rib chiqish', 'Preview', 'Предпросмотр')}
          </Button>
        )}
        {canSave && selected !== current && (
          <Button disabled={busy} onClick={() => void run(selected)}>
            <Check size={16} /> {L('Qo‘llash', 'Apply', 'Применить')}
          </Button>
        )}
        {(preview || picked) && (
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              setPreview(null);
              setPicked(null);
            }}
          >
            <X size={16} /> {L('Bekor qilish', 'Cancel', 'Отмена')}
          </Button>
        )}
        {canSave && current !== DEFAULT_SKIN && (
          <Button variant="secondary" disabled={busy} onClick={() => void run(DEFAULT_SKIN)}>
            <RotateCcw size={16} />{' '}
            {L('Asl dizaynga qaytish', 'Back to original', 'Вернуть исходный')}
          </Button>
        )}
      </div>
      <HomeArtSettings />
    </section>
  );
}

/** Ko'rib chiqilayotganda pastdagi kichik panel: istalgan sahifada «Qo'llash» yoki «Bekor qilish». */
export function SkinPreviewBar() {
  const { lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const { view, preview, setPreview, save } = useSkin();
  const [busy, setBusy] = useState(false);
  const def = skinOf(preview);
  if (!preview || !def || !view?.module) return null;
  return (
    <div
      className="skin-preview-bar"
      role="region"
      aria-label={L('Dizaynni ko‘rib chiqish', 'Design preview', 'Предпросмотр дизайна')}
    >
      <span>
        <Eye size={16} aria-hidden="true" /> {L('Ko‘rib chiqilmoqda', 'Previewing', 'Просмотр')}:{' '}
        <b>{skinName(def, lang)}</b>
      </span>
      {view.open && (
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await save(preview);
              toast(L('Dizayn saqlandi', 'Design saved', 'Дизайн сохранён'));
            } catch (e) {
              toast((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Check size={15} /> {L('Qo‘llash', 'Apply', 'Применить')}
        </Button>
      )}
      <Button size="sm" variant="outline" disabled={busy} onClick={() => setPreview(null)}>
        <X size={15} /> {L('Bekor qilish', 'Cancel', 'Отмена')}
      </Button>
    </div>
  );
}

/** #dizaynlar — to'g'ridan-to'g'ri havola: modul yopiq yoki obuna yo'q bo'lsa «Bu bo'lim hozircha yoqilmagan». */
export function SkinsPage() {
  const { lang } = useApp();
  const { view, ready } = useSkin();
  if (!ready) return <div className="loading-line" aria-hidden="true" />;
  if (!view?.module || !(view.open || view.staff))
    return (
      <section className="panel feature-closed" role="status">
        <span aria-hidden="true">🔒</span>
        <h1>
          {lang === 'ru'
            ? 'Раздел пока не включён'
            : lang === 'en'
              ? 'This section is not enabled yet'
              : 'Bu bo‘lim hozircha yoqilmagan'}
        </h1>
      </section>
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            {tr(lang, 'KABINET · SOZLAMALAR', 'ACCOUNT · SETTINGS', 'КАБИНЕТ · НАСТРОЙКИ')}
          </span>
          <h1>{tr(lang, 'Dizaynlar', 'Designs', 'Дизайны')}</h1>
        </div>
      </div>
      <SkinSettings page />
    </>
  );
}
