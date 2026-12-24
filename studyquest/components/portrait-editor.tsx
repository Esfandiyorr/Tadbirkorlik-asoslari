'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ImagePlus, Trash2, X, ZoomIn } from 'lucide-react';
import { useApp } from './provider';
import { patchMe } from './cabinet-feed';
import { Button } from './ui/button';
import { tr } from '@/lib/points';
import type { Vars } from '@/lib/cms/runtime';

/* 🖼 Profil rasmini qo'yish: rasm tanlanadi, doira ichida suriladi va kattalashtiriladi, brauzerning o'zida 512×512
   qilib qirqiladi (sekin internetda ham tez ketadi) va serverga yuboriladi. Asl fayl hech qayerga yuborilmaydi. */
const SIDE = 512,
  MAX_ZOOM = 3;
type View = { z: number; x: number; y: number };
// odamning yuzi odatda rasm o'rtasidan sal yuqorida
const START: View = { z: 1, x: 0.5, y: 0.42 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sideOf = (img: ImageBitmap, z: number) => Math.min(img.width, img.height) / z;
/** Markaz rasm chegarasidan chiqib ketmaydi. */
const fit = (img: ImageBitmap, v: View): View => {
  const w = sideOf(img, v.z) / img.width / 2,
    h = sideOf(img, v.z) / img.height / 2;
  return { z: v.z, x: clamp(v.x, w, 1 - w), y: clamp(v.y, h, 1 - h) };
};

export function PortraitEditor({ photo, onClose }: { photo: string; onClose: () => void }) {
  const { data, lang, request, toast } = useApp();
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  const box = useRef<HTMLDialogElement>(null);
  const stage = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<ImageBitmap | null>(null);
  const [view, setView] = useState<View>(START);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const uid = data?.user?.id || '';

  useEffect(() => {
    const d = box.current;
    const back = document.activeElement as HTMLElement | null;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
      if (back?.isConnected) back.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => () => img?.close(), [img]);
  useEffect(() => {
    const ctx = img && stage.current?.getContext('2d');
    if (!img || !ctx) return;
    const s = sideOf(img, view.z);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, SIDE, SIDE);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      view.x * img.width - s / 2,
      view.y * img.height - s / 2,
      s,
      s,
      0,
      0,
      SIDE,
      SIDE,
    );
  }, [img, view]);

  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      const next = await createImageBitmap(file);
      if (Math.min(next.width, next.height) < 96) {
        next.close();
        throw new Error('small');
      }
      setImg(next);
      setView(fit(next, START));
    } catch {
      setError(
        L(
          'Bu rasm ochilmadi. PNG, JPEG yoki WebP, eni va bo‘yi kamida 96 px rasm tanlang.',
          'This picture could not be opened. Choose a PNG, JPEG or WebP of at least 96 × 96 px.',
          'Не удалось открыть картинку. Выберите PNG, JPEG или WebP не меньше 96 × 96 px.',
          'cabinet.picture-not-opened.error',
        ),
      );
    }
  };
  const move = (dx: number, dy: number) =>
    img &&
    setView((v) => {
      const s = sideOf(img, v.z);
      return fit(img, { z: v.z, x: v.x - (dx * s) / img.width, y: v.y - (dy * s) / img.height });
    });
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (d?.id !== e.pointerId) return;
    const w = e.currentTarget.clientWidth || 1;
    move((e.clientX - d.x) / w, (e.clientY - d.y) / w);
    drag.current = { ...d, x: e.clientX, y: e.clientY };
  };
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[
      e.key
    ];
    if (!step) return;
    e.preventDefault();
    move(step[0] * 0.04, step[1] * 0.04);
  };

  const send = async (init: RequestInit, done: (r: { photo?: string }) => void) => {
    setBusy(true);
    setError('');
    try {
      const r = await request('/api/cabinet/photo', init);
      const j = (await r.json().catch(() => ({}))) as { photo?: string; error?: string };
      if (!r.ok) throw new Error(j.error || '');
      done(j);
      onClose();
    } catch (e) {
      const text = e instanceof TypeError ? '' : (e as Error).message;
      setError(
        text ||
          L(
            'Saqlanmadi. Internetni tekshirib, qayta urinib ko‘ring.',
            'Not saved. Check your connection and try again.',
            'Не сохранено. Проверьте интернет и попробуйте ещё раз.',
            'cabinet.photo-not-saved.error',
          ),
      );
      setBusy(false);
    }
  };
  const save = async () => {
    const c = stage.current;
    if (!c) return;
    const blob = (type: string) => new Promise<Blob | null>((ok) => c.toBlob(ok, type, 0.88));
    let body = await blob('image/webp');
    if (body?.type !== 'image/webp') body = await blob('image/jpeg');
    if (!body) return;
    await send({ method: 'POST', headers: { 'Content-Type': body.type }, body }, (r) => {
      patchMe(uid, { photo: r.photo });
      toast(L('Rasm qo‘yildi', 'Photo saved', 'Фото сохранено', 'cabinet.photo-saved.message'));
    });
  };
  const drop = () =>
    send({ method: 'DELETE' }, () => {
      patchMe(uid, { photo: undefined });
      toast(L('Rasm o‘chirildi', 'Photo removed', 'Фото удалено', 'cabinet.photo-removed.message'));
    });

  return (
    <dialog
      ref={box}
      className="cb-dialog"
      aria-labelledby="cb-photo-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => e.target === box.current && !busy && onClose()}
    >
      <header>
        <h2 id="cb-photo-title">
          {L('Profil rasmi', 'Profile photo', 'Фото профиля', 'cabinet.profile-photo.title')}
        </h2>
        <button
          type="button"
          className="cb-x"
          aria-label={L('Yopish', 'Close', 'Закрыть', 'cabinet.close.aria')}
          disabled={busy}
          onClick={onClose}
        >
          <X size={19} aria-hidden="true" />
        </button>
      </header>
      {img ? (
        <>
          <canvas
            ref={stage}
            className="cb-stage"
            width={SIDE}
            height={SIDE}
            tabIndex={0}
            role="img"
            aria-label={L(
              'Rasm: surib yoki strelka tugmalari bilan joylashtiring',
              'Picture: drag it or use the arrow keys',
              'Картинка: двигайте пальцем, мышью или стрелками',
              'cabinet.picture-drag-it-or.aria',
            )}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onKeyDown={onKey}
          />
          <label className="cb-zoom">
            <ZoomIn size={18} aria-hidden="true" />
            <span className="sr-only">
              {L('Kattalashtirish', 'Zoom', 'Масштаб', 'cabinet.zoom.label')}
            </span>
            <input
              type="range"
              min={1}
              max={MAX_ZOOM}
              step={0.02}
              value={view.z}
              onChange={(e) => setView((v) => fit(img, { ...v, z: Number(e.target.value) }))}
            />
          </label>
        </>
      ) : (
        <span className="cb-face is-big" aria-hidden="true">
          {photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={'/api/cabinet/photo?v=' + photo} alt="" width={176} height={176} />
          ) : (
            <ImagePlus size={44} />
          )}
        </span>
      )}
      <p className="cb-note">
        {L(
          'Rasmni faqat o‘zingiz ko‘rasiz: reytingda, guruhda va boshqa odamlarga chiqmaydi.',
          'Only you can see this photo. It is not shown in the ranking, the group or to other people.',
          'Фото видите только вы: в рейтинге, группе и другим людям оно не показывается.',
          'cabinet.only-can-see-photo.text',
        )}
      </p>
      {error && (
        <p className="cb-error" role="alert">
          {error}
        </p>
      )}
      <div className="cb-dialog-acts">
        {img && (
          <Button disabled={busy} onClick={() => void save()}>
            {busy
              ? L('Saqlanmoqda…', 'Saving…', 'Сохраняем…', 'cabinet.photo-saving.button')
              : L('Saqlash', 'Save', 'Сохранить', 'cabinet.save.button')}
          </Button>
        )}
        <label className={'cb-pick' + (img ? '' : ' is-main') + (busy ? ' is-off' : '')}>
          <ImagePlus size={17} aria-hidden="true" />
          {img || photo
            ? L('Boshqa rasm', 'Another photo', 'Другое фото', 'cabinet.another-photo.label')
            : L('Rasm tanlash', 'Choose a photo', 'Выбрать фото', 'cabinet.choose-photo.label')}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {photo && !img && (
          <Button variant="outline" disabled={busy} onClick={() => void drop()}>
            <Trash2 size={16} aria-hidden="true" />
            {L('Rasmni o‘chirish', 'Remove', 'Удалить', 'cabinet.remove-photo.button')}
          </Button>
        )}
      </div>
    </dialog>
  );
}
