/* 🎯 Vizual muharrir: bosilgan joyda qaysi element turgani. Yozuv kaliti — matn oxiridagi ko'rinmas belgidan
   (lib/cms/runtime.ts), rasm joyi — data-cms-slot dan aniqlanadi; sahifa bo'ylab matn qidirilmaydi. */
import { markedKeys, unmark } from '@/lib/cms/runtime';
import { pathSlot } from '@/lib/cms/slots';

export type Pick =
  | { kind: 'text'; keys: string[]; el: Element; node?: Text }
  | { kind: 'image'; slot: string; src: string; el: Element }
  /** bosh sahifadagi talaba rasmi: yigit, qiz va neytral variantlari alohida */
  | { kind: 'hero'; slot: string; el: Element }
  /** kalitsiz yozuv: dars slaydi, katalog, foydalanuvchi yoki o'qituvchi kiritgan matn */
  | { kind: 'plain'; text: string; placeholder?: boolean; el: Element }
  | { kind: 'image-other'; el: Element };

const UI = '[data-se-ui]';
const inside = (r: DOMRect, x: number, y: number, gap = 3) =>
  x >= r.left - gap && x <= r.right + gap && y >= r.top - gap && y <= r.bottom + gap;
const rectsOf = (node: Node) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  return [...range.getClientRects()];
};
const isText = (n: Node): n is Text => n.nodeType === 3 && !!unmark((n as Text).data).trim();
const attrKeys = (el: Element) => [
  ...new Set(
    ['placeholder', 'aria-label', 'title', 'alt'].flatMap((a) => markedKeys(el.getAttribute(a))),
  ),
];

function image(el: Element): Pick | null {
  const hero = el.closest('.dh-pic-stage');
  const slotEl = el.closest('[data-cms-slot]') || hero?.querySelector('[data-cms-slot]');
  const slot = slotEl?.getAttribute('data-cms-slot') || '';
  if (hero || slot.startsWith('home.hero.')) return { kind: 'hero', slot, el: hero || slotEl! };
  if (slot) {
    const img = slotEl!.matches('img') ? slotEl! : slotEl!.querySelector('img');
    return {
      kind: 'image',
      slot,
      src: (img as HTMLImageElement | null)?.currentSrc || '',
      el: img || slotEl!,
    };
  }
  if (!el.matches('img')) return null;
  // foydalanuvchining avatari va yuklangan fayllari — sayt dizayni emas
  if (el.closest('[class*="avatar"]')) return { kind: 'image-other', el };
  const src = (el as HTMLImageElement).currentSrc || (el as HTMLImageElement).src;
  try {
    const url = new URL(src, location.href);
    const key =
      url.origin === location.origin && !/^\/(api|_next)\//.test(url.pathname)
        ? pathSlot(url.pathname)
        : '';
    if (key) return { kind: 'image', slot: key, src, el };
  } catch {}
  return { kind: 'image-other', el };
}
/** Bir tugunda bir necha kalit bo'lsa (qo'shib yozilgan matn) — bosilgan joydagisi birinchi. */
function keysAt(node: Text, x: number, y: number): string[] {
  const all = markedKeys(node.data);
  if (all.length < 2) return all;
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const p = doc.caretPositionFromPoint?.(x, y);
  const r = p ? null : doc.caretRangeFromPoint?.(x, y);
  const at = p?.offsetNode === node ? p.offset : r?.startContainer === node ? r.startOffset : -1;
  const first = at < 0 ? '' : markedKeys(node.data.slice(at))[0];
  return first ? [first, ...all.filter((k) => k !== first)] : all;
}
function text(el: Element, x: number, y: number): Pick | null {
  for (const n of el.childNodes)
    if (isText(n) && rectsOf(n).some((r) => inside(r, x, y))) {
      const keys = keysAt(n, x, y);
      if (keys.length) return { kind: 'text', keys, el, node: n };
    }
  return null;
}
function firstMarked(root: Element): Pick | null {
  const own = attrKeys(root);
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const keys = markedKeys((n as Text).data);
    if (keys.length && isText(n)) return { kind: 'text', keys, el: n.parentElement!, node: n };
  }
  return own.length ? { kind: 'text', keys: own, el: root } : null;
}

export function pickAt(x: number, y: number): Pick | null {
  const stack = document.elementsFromPoint(x, y);
  if (!stack.length || stack[0].closest(UI)) return null;
  // 1) aynan shu nuqtadagi yozuv yoki rasm (ustida shaffof havola bo'lsa ham)
  for (const el of stack) {
    if (el === document.body || el === document.documentElement) break;
    if (el.closest(UI)) return null;
    const t = text(el, x, y) || image(el);
    if (t) return t;
    if (el.matches('input,textarea')) {
      const keys = attrKeys(el);
      if (keys.length) return { kind: 'text', keys, el };
    }
  }
  // 2) bosilmaydigan qilib qo'yilgan bezak rasmlar
  for (const el of document.querySelectorAll('[data-cms-slot]')) {
    if (el.closest(UI)) continue;
    const box = (el.matches('img') ? el : el.querySelector('img') || el).getBoundingClientRect();
    if (box.width && inside(box, x, y, 0)) return image(el);
  }
  // 3) kalitsiz yozuv (kurs nomi, slayd, ism) — yonidagi boshqa yozuv bilan adashtirilmaydi
  const other = plain(stack, x, y);
  if (other && /\p{L}{2,}/u.test(other.text)) return other;
  // 4) son yoki tugma va kartochkaning bo'sh joyi — ichidagi birinchi yozuv
  const near = stack[0].closest('button,a,label,summary,h1,h2,h3,h4,p,li,td,th,option,select');
  return (near && firstMarked(near)) || other;
}
function plain(stack: Element[], x: number, y: number): Extract<Pick, { kind: 'plain' }> | null {
  for (const el of stack) {
    if (el === document.body) break;
    for (const n of el.childNodes)
      if (isText(n) && rectsOf(n).some((r) => inside(r, x, y)))
        return { kind: 'plain', text: (n as Text).data.replace(/\s+/g, ' ').trim(), el };
    if (el.matches('input[placeholder],textarea[placeholder]'))
      return { kind: 'plain', text: el.getAttribute('placeholder')!.trim(), placeholder: true, el };
  }
  return null;
}

/** Shu kalitli yozuv sahifaning qayerida turibdi. */
export function findKey(key: string): Pick | null {
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode())
    if (markedKeys((n as Text).data).includes(key) && !n.parentElement?.closest(UI))
      return { kind: 'text', keys: [key], el: n.parentElement!, node: n as Text };
  for (const el of document.querySelectorAll('[placeholder],[aria-label],[title],[alt]'))
    if (attrKeys(el).includes(key) && !el.closest(UI)) return { kind: 'text', keys: [key], el };
  return null;
}
export const findSlot = (slot: string): Element | null => {
  for (const el of document.querySelectorAll(`[data-cms-slot="${CSS.escape(slot)}"]`))
    if (!el.closest(UI)) return el.matches('img') ? el : el.querySelector('img') || el;
  return null;
};
/** Belgilanadigan ramka: yozuvning o'zi (butun kartochka emas) yoki rasm. */
export function boxOfPick(p: Pick): DOMRect | null {
  if (!p.el.isConnected) return null;
  if (p.kind === 'text' && p.node?.isConnected) {
    const list = rectsOf(p.node).filter((r) => r.width > 0);
    if (list.length) {
      const l = Math.min(...list.map((r) => r.left)),
        t = Math.min(...list.map((r) => r.top));
      return new DOMRect(
        l,
        t,
        Math.max(...list.map((r) => r.right)) - l,
        Math.max(...list.map((r) => r.bottom)) - t,
      );
    }
  }
  const r = p.el.getBoundingClientRect();
  return r.width ? r : null;
}
