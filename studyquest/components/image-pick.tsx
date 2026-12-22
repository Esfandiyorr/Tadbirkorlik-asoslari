'use client';
import { useEffect, useMemo } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { useApp } from './provider';
import { shrink } from './site-content';
import { tr } from '@/lib/points';
import type { Vars } from '@/lib/cms/runtime';

/* 🖼 Rasm biriktirish (e'lon, bildirishnoma, kutubxona muqovasi): rasm tanlanadi, brauzerda kichraytiriladi (eng uzun
   tomoni `max` px — odatda 1200; kichik kartochkada ko'rinadigan muqova uchun 600, shunda bazada ~4 baravar kam joy
   oladi), kichik ko'rinishi va «olib tashlash» tugmasi chiqadi. Yuklash — chaqiruvchining ishi. */
export function ImagePick({
  value,
  onChange,
  hint,
  max = 1200,
  label,
  accept = 'image/png,image/jpeg,image/webp,image/gif',
}: {
  value: Blob | null;
  onChange: (b: Blob | null) => void;
  hint?: string;
  /** tugma yozuvi (odatda «🖼 Rasm biriktirish») */
  label?: string;
  /** eng uzun tomoni (px) */
  max?: number;
  accept?: string;
}) {
  const { lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const url = useMemo(() => (value ? URL.createObjectURL(value) : ''), [value]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return (
    <div className="image-pick">
      {url ? (
        <div className="image-pick-thumb">
          <img
            loading="lazy"
            decoding="async"
            src={url}
            alt={L(
              'Tanlangan rasm',
              'Chosen picture',
              'Выбранная картинка',
              'common.chosen-picture.alt',
            )}
          />
          <button
            type="button"
            className="image-pick-x"
            onClick={() => onChange(null)}
            aria-label={L(
              'Rasmni olib tashlash',
              'Remove picture',
              'Убрать картинку',
              'common.remove-picture.aria',
            )}
          >
            <X size={14} />
          </button>
        </div>
      ) : null}
      <label className="promo-file">
        <ImagePlus size={16} aria-hidden="true" />
        <span>
          {value
            ? L(
                'Boshqa rasm tanlash',
                'Choose another picture',
                'Выбрать другую',
                'common.choose-another-picture.label',
              )
            : label ||
              L(
                '🖼 Rasm biriktirish',
                '🖼 Attach a picture',
                '🖼 Прикрепить картинку',
                'common.attach-picture.label',
              )}
        </span>
        <input
          type="file"
          accept={accept}
          aria-label={L('Rasm', 'Picture', 'Картинка', 'common.picture.aria')}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              onChange(await shrink(f, max));
            } catch (err) {
              toast((err as Error).message);
            }
          }}
        />
      </label>
      {hint && <small className="image-pick-hint">{hint}</small>}
    </div>
  );
}
