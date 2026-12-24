'use client';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { tr } from '@/lib/points';
import { ImagePick } from './image-pick';
import type { Vars } from '@/lib/cms/runtime';
import { PremiumData, MARK_DEFAULT, setMyMark } from './premium';

/** Belgini almashtirish oynasi: telefondan rasm (256 px gacha kichraytiriladi) yoki asl TerDU belgisi. */
export function MarkEditor({ current, onClose }: { current: string | null; onClose: () => void }) {
  const { lang, call, toast, data } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const [pick, setPick] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  async function save(img: string | null) {
    setBusy(true);
    try {
      const v = (await call('premiumMark', { img })) as PremiumData;
      if (data?.user?.id) setMyMark(data.user.id, v.mark || null);
      toast(
        img
          ? L(
              '🏅 Belgingiz saqlandi',
              '🏅 Your badge is saved',
              '🏅 Значок сохранён',
              'premium.badge-saved.message',
            )
          : L(
              'Asl belgi qaytarildi',
              'The original badge is back',
              'Возвращён исходный значок',
              'premium.original-badge-back.message',
            ),
      );
      onClose();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function upload() {
    if (!pick) return;
    const base64 = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1] || '');
      r.onerror = () =>
        reject(
          new Error(
            L(
              'Rasm o‘qilmadi',
              'Could not read',
              'Не удалось прочитать',
              'premium.could-not-read.error',
            ),
          ),
        );
      r.readAsDataURL(pick);
    });
    await save(base64);
  }
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section
        className="panel mark-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mark-editor-h"
      >
        <button
          ref={closeRef}
          type="button"
          className="av-close"
          aria-label={L('Yopish', 'Close', 'Закрыть', 'premium.close.aria')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <h2 id="mark-editor-h">
          {L(
            'Premium belgingiz',
            'Your Premium badge',
            'Ваш значок Premium',
            'premium.premium-badge.title',
          )}
        </h2>
        <p className="muted">
          {L(
            'Ismingizdan keyin turadigan belgi. Telefoningizdan istalgan rasmni yuklab qo‘yishingiz mumkin — uni faqat o‘zingiz ko‘rasiz.',
            'The badge after your name. Upload any picture from your phone — only you see it.',
            'Значок после вашего имени. Загрузите любую картинку с телефона — её видите только вы.',
            'premium.badge-after-name-upload.text',
          )}
        </p>
        <div className="mark-editor-now">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" decoding="async" src={current || MARK_DEFAULT} alt="" />
          <small>
            {current
              ? L('Sizning belgingiz', 'Your badge', 'Ваш значок', 'premium.badge.text')
              : L('Asl belgi', 'Original badge', 'Исходный значок', 'premium.original-badge.text')}
          </small>
        </div>
        <ImagePick
          value={pick}
          onChange={setPick}
          max={256}
          label={L(
            '📷 Telefondan rasm tanlash',
            '📷 Choose a picture',
            '📷 Выбрать картинку',
            'premium.choose-picture.label',
          )}
          hint={L(
            'Kvadrat rasm (masalan, logotip yoki stiker) yaxshi ko‘rinadi.',
            'A square picture (a logo or a sticker) looks best.',
            'Лучше всего — квадратная картинка (логотип или стикер).',
            'premium.square-picture-logo-sticker.text',
          )}
        />
        <div className="mark-editor-actions">
          <Button disabled={!pick || busy} onClick={() => void upload()}>
            {L('Saqlash', 'Save', 'Сохранить', 'premium.save.button')}
          </Button>
          {current && (
            <Button variant="outline" disabled={busy} onClick={() => void save(null)}>
              {L(
                'Asl belgiga qaytarish',
                'Back to the original',
                'Вернуть исходный',
                'premium.back-original.button',
              )}
            </Button>
          )}
        </div>
      </section>
    </div>,
    document.body,
  );
}
