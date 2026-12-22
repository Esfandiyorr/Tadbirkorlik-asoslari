'use client';
import { useEffect, useRef, useState, type PointerEvent as RPointer } from 'react';
import { Crosshair, Move, RotateCw, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '../../ui/button';

/* ✂️ Rasmni joyga moslash: surish, kattalashtirish/kichraytirish, burish va markaziy nuqta. Asl fayl o'zgarmaydi —
   natija faqat shu joy uchun serverda tayyorlanadi. */
export type Box = { x: number; y: number; w: number; h: number };
export type Fit = {
  /** null — butun rasm */
  crop: Box | null;
  turn: 0 | 90 | 180 | 270;
  focus: { x: number; y: number };
};
export const WHOLE: Fit = { crop: null, turn: 0, focus: { x: 50, y: 50 } };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const sizeOf = (w: number, h: number, turn: number) => (turn % 180 ? [h, w] : [w, h]);
/** Nisbat, kattalik va markaz bo'yicha qirqish chegarasi (0…1). */
export function boxOf(
  W: number,
  H: number,
  ratio: number,
  zoom: number,
  cx: number,
  cy: number,
): Box {
  const w0 = W / H > ratio ? (H * ratio) / W : 1,
    h0 = W / H > ratio ? 1 : W / ratio / H;
  const w = w0 / zoom,
    h = h0 / zoom;
  return { x: clamp(cx - w / 2, 0, 1 - w), y: clamp(cy - h / 2, 0, 1 - h), w, h };
}

/** Rasmning tanlangan qismi — berilgan ramkani to'ldirib chiqadi (haqiqiy natija bilan bir xil). */
export function Cropped({ src, w, h, fit }: { src: string; w: number; h: number; fit: Fit }) {
  const [W, H] = sizeOf(w, h, fit.turn);
  const c = fit.crop || { x: 0, y: 0, w: 1, h: 1 };
  const side = fit.turn % 180 !== 0;
  return (
    <span
      className="st-crop-layer"
      style={{
        width: 100 / c.w + '%',
        height: 100 / c.h + '%',
        left: (-c.x / c.w) * 100 + '%',
        top: (-c.y / c.h) * 100 + '%',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        draggable={false}
        style={{
          width: side ? (H / W) * 100 + '%' : '100%',
          height: side ? (W / H) * 100 + '%' : '100%',
          transform: `translate(-50%, -50%) rotate(${fit.turn}deg)`,
        }}
      />
    </span>
  );
}
export const aspectOf = (w: number, h: number, fit: Fit) => {
  const [W, H] = sizeOf(w, h, fit.turn);
  return fit.crop ? (W * fit.crop.w) / (H * fit.crop.h) : W / H;
};

export function Cropper({
  src,
  w,
  h,
  ratio,
  fit,
  onFit,
}: {
  src: string;
  w: number;
  h: number;
  /** joy nisbati; bo'lmasa — rasmning o'z nisbati */
  ratio?: number;
  fit: Fit;
  onFit: (f: Fit) => void;
}) {
  const [W, H] = sizeOf(w, h, fit.turn);
  const own = W / H;
  const [zoom, setZoom] = useState(() => {
    if (!fit.crop) return 1;
    const base = boxOf(W, H, aspectOf(w, h, fit), 1, 0.5, 0.5);
    return clamp(base.w / fit.crop.w, 1, 5);
  });
  const [free, setFree] = useState(() => (fit.crop ? aspectOf(w, h, fit) : ratio || own));
  const [tool, setTool] = useState<'move' | 'focus'>('move');
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; cx: number; cy: number } | null>(null);
  const aspect = fit.crop ? free : own;
  const center = fit.crop
    ? { cx: fit.crop.x + fit.crop.w / 2, cy: fit.crop.y + fit.crop.h / 2 }
    : { cx: 0.5, cy: 0.5 };
  const apply = (z: number, cx: number, cy: number, r = free, turn = fit.turn) => {
    const [A, B] = sizeOf(w, h, turn);
    onFit({ ...fit, turn, crop: boxOf(A, B, r, z, cx, cy) });
  };
  const setZ = (z: number) => {
    const v = clamp(z, 1, 5);
    setZoom(v);
    apply(v, center.cx, center.cy);
  };
  const focusAt = (e: RPointer) => {
    const r = frame.current!.getBoundingClientRect();
    onFit({
      ...fit,
      focus: {
        x: Math.round(clamp(((e.clientX - r.left) / r.width) * 100, 0, 100)),
        y: Math.round(clamp(((e.clientY - r.top) / r.height) * 100, 0, 100)),
      },
    });
  };
  useEffect(() => {
    // g'ildirak bilan kattalashtirish (sahifa aylanmasin)
    const el = frame.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (tool !== 'move' || !e.ctrlKey) return;
      e.preventDefault();
      setZ(zoom - Math.sign(e.deltaY) * 0.15);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  });
  return (
    <div className="st-crop">
      <div
        ref={frame}
        className={'st-crop-frame is-' + tool}
        style={{ aspectRatio: String(aspect), maxWidth: `min(100%, calc(46vh * ${aspect}))` }}
        role="group"
        aria-label={
          tool === 'move' ? 'Rasmni surib joylang' : 'Rasmning eng muhim nuqtasini bosing'
        }
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          if (tool === 'focus') return focusAt(e);
          drag.current = { x: e.clientX, y: e.clientY, ...center };
        }}
        onPointerMove={(e) => {
          if (tool === 'focus') {
            if (e.buttons) focusAt(e);
            return;
          }
          const d = drag.current;
          if (!d || !frame.current) return;
          const r = frame.current.getBoundingClientRect();
          const c = fit.crop || boxOf(W, H, free, zoom, 0.5, 0.5);
          apply(
            zoom,
            d.cx - ((e.clientX - d.x) / r.width) * c.w,
            d.cy - ((e.clientY - d.y) / r.height) * c.h,
          );
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <Cropped src={src} w={w} h={h} fit={fit} />
        {tool === 'focus' && (
          <span className="st-focus" style={{ left: fit.focus.x + '%', top: fit.focus.y + '%' }} />
        )}
      </div>
      <div className="st-crop-tools">
        <Button
          size="sm"
          variant="outline"
          aria-label="Kichraytirish"
          onClick={() => setZ(zoom - 0.25)}
        >
          <ZoomOut size={16} />
        </Button>
        <input
          type="range"
          min={1}
          max={5}
          step={0.01}
          value={zoom}
          aria-label="Kattalashtirish"
          onChange={(e) => setZ(+e.target.value)}
        />
        <Button
          size="sm"
          variant="outline"
          aria-label="Kattalashtirish"
          onClick={() => setZ(zoom + 0.25)}
        >
          <ZoomIn size={16} />
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            const turn = ((fit.turn + 90) % 360) as Fit['turn'];
            if (fit.crop) {
              setZoom(1);
              apply(1, 0.5, 0.5, free, turn);
            } else onFit({ ...fit, turn });
          }}
        >
          <RotateCw size={15} />
          Burish
        </Button>
        <Button
          size="sm"
          variant={tool === 'focus' ? 'default' : 'outline'}
          aria-pressed={tool === 'focus'}
          onClick={() => setTool(tool === 'focus' ? 'move' : 'focus')}
        >
          {tool === 'focus' ? <Move size={15} /> : <Crosshair size={15} />}
          {tool === 'focus' ? 'Surishga qaytish' : 'Markaziy nuqta'}
        </Button>
      </div>
      <div className="st-crop-tools">
        <label className="ad-field">
          Kesish shakli
          <select
            value={
              fit.crop ? (ratio && Math.abs(free - ratio) < 0.02 ? 'slot' : String(free)) : 'whole'
            }
            onChange={(e) => {
              const v = e.target.value;
              if (v === 'whole') return onFit({ ...fit, crop: null });
              const r = v === 'slot' ? ratio || own : v === 'own' ? own : +v;
              setFree(r);
              setZoom(1);
              apply(1, 0.5, 0.5, r);
            }}
          >
            <option value="whole">Kesilmagan, butun rasm</option>
            {ratio && <option value="slot">Shu joyga mos (tavsiya)</option>}
            <option value={String(16 / 9)}>16 : 9 — yotiq</option>
            <option value={String(3 / 2)}>3 : 2</option>
            <option value={String(4 / 3)}>4 : 3</option>
            <option value="1">1 : 1 — kvadrat</option>
            <option value={String(3 / 4)}>3 : 4 — tik</option>
            {fit.crop &&
              ![16 / 9, 3 / 2, 4 / 3, 1, 3 / 4].includes(free) &&
              !(ratio && Math.abs(free - ratio) < 0.02) && (
                <option value={String(free)}>Hozirgidek</option>
              )}
          </select>
        </label>
        <p className="bo-hint">
          {tool === 'focus'
            ? 'Yuz yoki eng muhim joyni bosing — rasm tor joyda kesilsa ham shu qismi ko‘rinib turadi.'
            : 'Rasmni barmoq yoki sichqoncha bilan suring.'}
        </p>
      </div>
    </div>
  );
}

/** Tanlangan qismni yangi fayl qilib tayyorlash (kutubxonadagi rasmning yangi versiyasi uchun). */
export async function renderFit(src: string, w: number, h: number, fit: Fit, width: number) {
  const img = await new Promise<HTMLImageElement>((ok, bad) => {
    const x = new Image();
    x.onload = () => ok(x);
    x.onerror = () => bad(new Error('Rasm ochilmadi.'));
    x.src = src;
  });
  const [W, H] = sizeOf(w, h, fit.turn);
  const c = fit.crop || { x: 0, y: 0, w: 1, h: 1 };
  const k = Math.min(1, width / (W * c.w));
  const out = document.createElement('canvas');
  out.width = Math.max(16, Math.round(W * c.w * k));
  out.height = Math.max(16, Math.round(H * c.h * k));
  const g = out.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.translate(-c.x * W * k, -c.y * H * k);
  g.scale(k, k);
  g.translate(W / 2, H / 2);
  g.rotate((fit.turn * Math.PI) / 180);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, 'image/webp', 0.94));
  if (!blob) throw new Error('Rasmni tayyorlab bo‘lmadi.');
  return new File([blob], 'rasm.webp', { type: blob.type });
}
