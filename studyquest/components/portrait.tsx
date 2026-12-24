'use client';
import { useState } from 'react';
import { Camera } from 'lucide-react';
import { useApp } from './provider';
import { useCabinet } from './cabinet-feed';
import { PortraitEditor } from './parts';
import { got } from '@/lib/cabinet';
import { tr } from '@/lib/points';

const initials = (name: string) =>
  name
    .split(' ')
    .map((x) => x[0])
    .slice(0, 2)
    .join('');

/** O'z rasmi, qo'yilmagan (yoki ochilmagan) bo'lsa — ism harflari. */
export function Face() {
  const { data } = useApp();
  const { feed } = useCabinet();
  const [broken, setBroken] = useState('');
  const photo = got(feed?.me)?.photo;
  if (!photo || photo === broken) return <>{initials(data?.user?.name || '')}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={'/api/cabinet/photo?v=' + photo}
      alt=""
      width={148}
      height={148}
      decoding="async"
      onError={() => setBroken(photo)}
    />
  );
}

/** Dumaloq profil rasmi va «kamera» tugmasi. Rasmni faqat egasi ko'radi (server ham faqat unga beradi); rasm
    saqlanmaydigan rejimda tugma chiqmaydi. */
export function Portrait() {
  const { lang } = useApp();
  const { feed } = useCabinet();
  const me = got(feed?.me);
  const [open, setOpen] = useState(false);
  return (
    <div className="cb-portrait">
      <span className="cb-face" aria-hidden="true">
        <Face />
      </span>
      {me && (
        <button type="button" className="cb-camera" onClick={() => setOpen(true)}>
          <Camera size={18} aria-hidden="true" />
          <span className="sr-only">
            {me.photo
              ? tr(
                  lang,
                  'Rasmni almashtirish',
                  'Change the photo',
                  'Сменить фото',
                  'cabinet.change-photo.button',
                )
              : tr(
                  lang,
                  'Rasm qo‘yish',
                  'Add a photo',
                  'Добавить фото',
                  'cabinet.add-photo.button',
                )}
          </span>
        </button>
      )}
      {open && <PortraitEditor photo={me?.photo || ''} onClose={() => setOpen(false)} />}
    </div>
  );
}
