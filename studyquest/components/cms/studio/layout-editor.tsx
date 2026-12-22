'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical, Lock, RotateCcw } from 'lucide-react';
import { Button } from '../../ui/button';
import {
  BLOCKS,
  BLOCK_TITLE,
  LOCKED_BLOCKS,
  cleanBlocks,
  type BlockId,
  type BlockList,
  type LayoutSpec,
} from '@/lib/cms/theme';
import { Seg } from './bits';

/* 🧩 Bosh sahifa bo'limlari tartibi: sudrab (sichqoncha yoki barmoq bilan tutqichidan), «Yuqoriga»/«Pastga»
   tugmalari bilan. Faqat tayyor ro'yxatdagi bo'limlar; majburiy bo'limlar yashirilmaydi (server ham rad etadi). */
export const defaultBlocks = (): BlockList => ({ order: [...BLOCKS], hidden: [] });

export function LayoutEditor({
  value,
  onChange,
}: {
  value: LayoutSpec;
  onChange: (v: LayoutSpec) => void;
}) {
  const [view, setView] = useState<'desktop' | 'mobile'>(() =>
    innerWidth < 760 ? 'mobile' : 'desktop',
  );
  if (!value)
    return (
      <div className="st-blocks-off">
        <p className="ad-text">
          Hozir bosh sahifa dizaynning o‘z joylashuvida chiziladi. Tartibni o‘zgartirsangiz,
          bo‘limlar quyidagi ro‘yxat bo‘yicha chiqadi.
        </p>
        <Button size="sm" onClick={() => onChange({ desktop: defaultBlocks(), mobile: null })}>
          Bo‘limlar tartibini o‘zgartirish
        </Button>
      </div>
    );
  const same = view === 'mobile' && !value.mobile;
  const list = cleanBlocks(view === 'mobile' ? value.mobile || value.desktop : value.desktop);
  // tartib bitta bo'lsa — o'zgarish kompyuterda ham, telefonda ham chiqadi
  const put = (b: BlockList) =>
    onChange(view === 'mobile' && !same ? { ...value, mobile: b } : { ...value, desktop: b });
  return (
    <div className="st-blocks-box">
      <div className="ad-actions">
        <Seg
          label="Qaysi ekran"
          value={view}
          onChange={setView}
          options={[
            { id: 'desktop', name: 'Kompyuter' },
            { id: 'mobile', name: 'Telefon' },
          ]}
        />
        <Button size="sm" variant="ghost" onClick={() => onChange(null)}>
          <RotateCcw size={14} />
          Dizaynning o‘z joylashuviga qaytarish
        </Button>
      </div>
      {view === 'mobile' && (
        <label className="st-check">
          <input
            type="checkbox"
            checked={same}
            onChange={(e) =>
              onChange({
                ...value,
                mobile: e.target.checked ? null : structuredClone(value.desktop),
              })
            }
          />
          <span>
            Telefonda ham kompyuterdagi tartib
            <small>Belgini olsangiz, telefon uchun alohida tartib tuzasiz.</small>
          </span>
        </label>
      )}
      <Blocks list={list} onChange={put} />
    </div>
  );
}

function Blocks({ list, onChange }: { list: BlockList; onChange: (b: BlockList) => void }) {
  const [drag, setDrag] = useState<BlockId | null>(null);
  const [say, setSay] = useState('');
  const box = useRef<HTMLOListElement>(null);
  const order = useRef(list.order);
  order.current = list.order;
  const move = (id: BlockId, to: number) => {
    const next = order.current.filter((x) => x !== id);
    next.splice(Math.max(0, Math.min(next.length, to)), 0, id);
    if (next.join() === order.current.join()) return;
    onChange({ ...list, order: next });
    setSay(`${BLOCK_TITLE[id]}: ${next.indexOf(id) + 1}-o‘rin`);
  };
  /** Barmoq ostidagi qator: qatorlar balandligi bir xil emas, shuning uchun o'rtasi bilan solishtiriladi. */
  const over = (y: number) => {
    const rows = [...(box.current?.children || [])] as HTMLElement[];
    const at = rows.findIndex((r) => {
      const b = r.getBoundingClientRect();
      return y < b.top + b.height / 2;
    });
    return at < 0 ? rows.length : at;
  };
  // qator surilganda DOM'dagi o'rni almashadi — shuning uchun harakat butun oynada kuzatiladi
  const step = useRef<(y: number) => void>(() => {});
  step.current = (y) => {
    if (!drag) return;
    const to = over(y),
      now = order.current.indexOf(drag);
    move(drag, to > now ? to - 1 : to);
  };
  useEffect(() => {
    if (!drag) return;
    const go = (e: PointerEvent) => step.current(e.clientY);
    const end = () => setDrag(null);
    window.addEventListener('pointermove', go);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    return () => {
      window.removeEventListener('pointermove', go);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
    };
  }, [drag]);
  return (
    <>
      <ol className="st-blocks" ref={box}>
        {list.order.map((id, i) => {
          const locked = LOCKED_BLOCKS.includes(id),
            hidden = list.hidden.includes(id);
          return (
            <li key={id} className={(drag === id ? 'is-drag ' : '') + (hidden ? 'is-hidden' : '')}>
              <span
                className="st-grip"
                aria-hidden="true"
                onPointerDown={(e) => {
                  if (e.button) return;
                  e.preventDefault();
                  setDrag(id);
                }}
              >
                <GripVertical size={18} />
              </span>
              <b>
                {i + 1}. {BLOCK_TITLE[id]}
              </b>
              <span className="st-block-btns">
                <button
                  type="button"
                  className="ad-icon"
                  disabled={!i}
                  aria-label={`${BLOCK_TITLE[id]}: yuqoriga`}
                  title="Yuqoriga"
                  onClick={() => move(id, i - 1)}
                >
                  <ArrowUp size={18} />
                </button>
                <button
                  type="button"
                  className="ad-icon"
                  disabled={i === list.order.length - 1}
                  aria-label={`${BLOCK_TITLE[id]}: pastga`}
                  title="Pastga"
                  onClick={() => move(id, i + 1)}
                >
                  <ArrowDown size={18} />
                </button>
                {locked ? (
                  <span
                    className="ad-icon is-static"
                    role="img"
                    aria-label="Majburiy bo‘lim — yashirib bo‘lmaydi"
                    title="Majburiy bo‘lim — yashirib bo‘lmaydi"
                  >
                    <Lock size={17} />
                  </span>
                ) : (
                  <button
                    type="button"
                    className="ad-icon"
                    aria-pressed={!hidden}
                    aria-label={`${BLOCK_TITLE[id]}: ${hidden ? 'ko‘rsatish' : 'yashirish'}`}
                    title={hidden ? 'Ko‘rsatish' : 'Yashirish'}
                    onClick={() =>
                      onChange({
                        ...list,
                        hidden: hidden ? list.hidden.filter((x) => x !== id) : [...list.hidden, id],
                      })
                    }
                  >
                    {hidden ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="bo-hint">
        Qulf belgili bo‘limlarda majburiy vazifalar, imtihon va muddat ogohlantirishlari bor —
        ularni faqat surish mumkin. Yashirilgan bo‘limning ma’lumoti o‘chmaydi. «Buyurtmalar holati»
        faqat faol buyurtmasi bor foydalanuvchida chiqadi.
      </p>
      <span className="sr-only" role="status">
        {say}
      </span>
    </>
  );
}
