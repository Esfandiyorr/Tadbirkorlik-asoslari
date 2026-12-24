'use client';
import { useState } from 'react';
import { Check, Eye, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { useSkin } from './skin';
import { tr } from '@/lib/points';
import type { Vars } from '@/lib/cms/runtime';
import { saveable, nameOf } from './skin-names';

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
