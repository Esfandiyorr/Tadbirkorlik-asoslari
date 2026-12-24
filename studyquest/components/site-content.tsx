'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from './provider';
import { emojiArt } from '@/lib/emoji-art';
import { daftarIcon } from '@/lib/daftar-icons';
import { DEFAULT_SKIN } from '@/lib/skins';
import { sectionArt } from '@/lib/illustrations';
import { useShownSkin, useSkinArt } from './skin';
import { Emo } from './emo';
import {
  cmsFileImages,
  cmsImage,
  forgetCms,
  loadCms,
  restoreCms,
  safeMode,
  useCmsFiles,
  useCmsImage,
} from './cms/live';
import { CmsImg } from './cms/picture';
import { EditorGate } from './cms/editor-gate';
import { BrandHead, PageBackground } from './cms/brand';
import { isManagedText, setCms } from '@/lib/cms/runtime';
import { pathSlot, visualSlot } from '@/lib/cms/slots';
import { SiteEdit } from './parts';

/* ✏️ Saytdagi matn va rasmlarni administrator o'zgartiradi (Sayt boshqaruvi → Matnlar va rasmlar).
   O'zgarishlar /api/site/content dan keladi va sahifaga qo'llanadi: ko'rinib turgan yozuv (bo'shliqlari bitta qilib)
   aynan mos kelsa — yangisi bilan, rasm yo'li mos kelsa — yangi rasm bilan almashtiriladi. Faqat matn sifatida
   (HTML emas) qo'yiladi. Tahrirlash rejimida administrator istalgan yozuv yoki rasm ustiga bosib o'zgartiradi. */

export type SiteContent = {
  texts: Record<string, string>;
  images: Record<string, string>;
  rev: number;
};
export const CACHE = 'sq-site-content',
  EDIT = 'sq-edit';
const SKIP =
  'script,style,noscript,textarea,code,pre,[contenteditable="true"],[data-se-ui],[data-se-visual]';
export const normText = (s: string) => s.replace(/\s+/g, ' ').trim();

export let texts = new Map<string, string>(),
  images = new Map<string, string>();
// Kuzatilayotgan tugunlar: asl qiymati (o — kalit, raw — aynan asl ko'rinishi) va hozir qo'yilgan yangisi.
type Seen = { o: string; raw: string; shown: string };
const textOrigin = new WeakMap<Text, Seen>(),
  attrOrigin = new WeakMap<Element, Seen>(),
  imgOrigin = new WeakMap<HTMLImageElement, Seen & { srcset: string | null }>();
const touched = new Set<Node>();

/** Rasm kaliti: shu saytdagi yo'l (/terdu-logo.png). Tashqi, data:, avatar va yuklangan rasmlar — yo'q. */
export function srcKey(src: string | null) {
  if (!src || /^(data|blob):/i.test(src)) return null;
  try {
    const u = new URL(src, location.href);
    if (u.origin !== location.origin || /^\/(api|avatars)\//.test(u.pathname)) return null;
    const decoded = decodeURI(u.pathname);
    return /^[A-Za-z0-9._~%/-]+$/.test(decoded) ? decoded : u.pathname;
  } catch {
    return null;
  }
}
export const skipped = (el: Element | null) => !!el?.closest(SKIP);
/** Kodda oddiy <img> bo'lgan rasm: yangi tizimda qo'yilgani ustun, keyin eski almashtirish. */
const pictureFor = (path: string) => cmsImage(pathSlot(path))?.src || images.get(path);
const swap = (raw: string, r: string) =>
  (raw.match(/^\s*/)?.[0] || '') + r + (raw.match(/\s*$/)?.[0] || '');

/* Har bir tugun uchun bir xil qoida: tugunda asl yoki biz qo'ygan qiymat tursa — joriy o'zgarishga moslanadi
   (o'zgarish olib tashlangan bo'lsa — asl qiymat qaytadi); boshqa qiymat tursa (React yoki dvigatel yangisini
   chizgan) — kuzatuv yangidan boshlanadi. O'zimiz qilgan o'zgarish qayta kelganda hech narsa qilinmaydi. */
function applyText(node: Text) {
  const data = node.data;
  if (data.length > 2000) return;
  const k = normText(data),
    seen = textOrigin.get(node);
  if (seen) {
    if (k === seen.shown || k === seen.o) {
      const r = texts.get(seen.o);
      if (r === undefined) {
        if (data !== seen.raw) node.data = seen.raw;
        textOrigin.delete(node);
        touched.delete(node);
      } else if (k !== r) {
        node.data = swap(seen.raw, r);
        seen.shown = r;
      }
      return;
    }
    textOrigin.delete(node);
    touched.delete(node);
  }
  // 10.1: yangi tizim bergan matn — eski mexanizm ikkinchi marta almashtirmaydi
  const r = k && !isManagedText(k) && texts.get(k);
  if (!r || skipped(node.parentElement)) return;
  textOrigin.set(node, { o: k, raw: data, shown: r });
  touched.add(node);
  node.data = swap(data, r);
}
function applyPlaceholder(el: Element) {
  const raw = el.getAttribute('placeholder') || '',
    k = normText(raw),
    seen = attrOrigin.get(el);
  if (seen) {
    if (k === seen.shown || k === seen.o) {
      const r = texts.get(seen.o);
      if (r === undefined) {
        if (raw !== seen.raw) el.setAttribute('placeholder', seen.raw);
        attrOrigin.delete(el);
        touched.delete(el);
      } else if (k !== r) {
        el.setAttribute('placeholder', r);
        seen.shown = r;
      }
      return;
    }
    attrOrigin.delete(el);
    touched.delete(el);
  }
  const r = k && !isManagedText(k) && texts.get(k);
  if (!r || skipped(el)) return;
  attrOrigin.set(el, { o: k, raw, shown: r });
  touched.add(el);
  el.setAttribute('placeholder', r);
}
function applyImage(img: HTMLImageElement) {
  const src = img.getAttribute('src') || '',
    seen = imgOrigin.get(img);
  if (seen) {
    if (src === seen.shown || srcKey(src) === seen.o) {
      const r = pictureFor(seen.o);
      if (r === undefined) {
        if (src !== seen.raw) img.setAttribute('src', seen.raw);
        if (seen.srcset) img.setAttribute('srcset', seen.srcset);
        imgOrigin.delete(img);
        touched.delete(img);
      } else if (src !== r) {
        img.setAttribute('src', r);
        seen.shown = r;
      }
      return;
    }
    imgOrigin.delete(img);
    touched.delete(img);
  }
  const k = srcKey(src),
    r = k && pictureFor(k);
  // [data-cms-slot] — rasm joyi yangi tizimda: uning rasmi React'da tanlanadi
  if (!r || skipped(img) || img.closest('[data-cms-slot]')) return;
  imgOrigin.set(img, { o: k!, raw: src, shown: r, srcset: img.getAttribute('srcset') });
  touched.add(img);
  img.removeAttribute('srcset');
  img.setAttribute('src', r);
}
/** Berilgan qism (yoki butun sahifa) ichida o'zgarishlarni qo'llash. Taqdimot nusxasi ham shu bilan o'tadi. */
export function applySiteContent(root: Node) {
  if (!texts.size && !images.size && !touched.size) return;
  if (root.nodeType === 3) return applyText(root as Text);
  if (root.nodeType !== 1 && root.nodeType !== 11) return;
  if (root.nodeType === 1) {
    const el = root as Element;
    if (skipped(el)) return;
    if (el.tagName === 'IMG') applyImage(el as HTMLImageElement);
    if (el.hasAttribute('placeholder')) applyPlaceholder(el);
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.nodeType === 1 && (n as Element).matches(SKIP)
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 3) applyText(n as Text);
    else if ((n as Element).tagName === 'IMG') applyImage(n as HTMLImageElement);
    else if ((n as Element).hasAttribute('placeholder')) applyPlaceholder(n as Element);
  }
}
let watch: MutationObserver | null = null,
  watching = false;
function syncWatch() {
  const need = !!(texts.size || images.size || touched.size || cmsFileImages());
  if (!watch || need === watching) return;
  if (need)
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['src', 'placeholder'],
    });
  else watch.disconnect();
  watching = need;
}
// Yangi qiymat → asl kalit (taqdimot nusxasi kabi tugunni ko'chirib yozadigan joylarda aslini topish uchun).
let textBack = new Map<string, string>(),
  imageBack = new Map<string, string>();
function setMaps(c: SiteContent) {
  const oldText = textBack,
    oldImage = imageBack;
  texts = new Map(Object.entries(c.texts || {}).map(([k, v]) => [normText(k), normText(v)]));
  images = new Map(Object.entries(c.images || {}));
  // kalitli matnlar eski tahrirni o'zi qo'llaydi (sahifa bo'ylab qidirilmaydi)
  setCms({ legacy: Object.fromEntries(texts) });
  textBack = new Map([...texts].map(([o, n]) => [n, o]));
  imageBack = new Map([...images].map(([o, u]) => [u, o]));
  // Kuzatilmagan, lekin eski yangi qiymatni ko'rsatayotgan tugunlar (masalan, morphdom ko'chirgan) ham olinadi.
  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode: (n) =>
        n.nodeType === 1 && (n as Element).matches(SKIP)
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT,
    },
  );
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === 3 && !textOrigin.has(n as Text)) {
      const t = n as Text,
        k = normText(t.data),
        o = oldText.get(k);
      if (o !== undefined && o !== k) {
        textOrigin.set(t, { o, raw: swap(t.data, o), shown: k });
        touched.add(t);
      }
    } else if ((n as Element).tagName === 'IMG' && !imgOrigin.has(n as HTMLImageElement)) {
      const img = n as HTMLImageElement,
        src = img.getAttribute('src') || '',
        o = oldImage.get(src);
      if (o !== undefined) {
        imgOrigin.set(img, { o, raw: o, shown: src, srcset: null });
        touched.add(img);
      }
    }
  }
  for (const n of [...touched]) {
    if (!n.isConnected) {
      touched.delete(n);
      continue;
    }
    if (n.nodeType === 3) applyText(n as Text);
    else if ((n as Element).tagName === 'IMG') applyImage(n as HTMLImageElement);
    else applyPlaceholder(n as Element);
  }
  applySiteContent(document.body);
  syncWatch();
}
/** Ko'rinib turgan yozuvning asl ko'rinishi (o'zgartirilgan bo'lsa — asl matni). */
export function originalText(node: Text) {
  const k = normText(node.data);
  return textOrigin.get(node)?.o ?? textBack.get(k) ?? k;
}
export function originalPlaceholder(el: Element) {
  const k = normText(el.getAttribute('placeholder') || '');
  return attrOrigin.get(el)?.o ?? textBack.get(k) ?? k;
}
export function originalImage(img: HTMLImageElement) {
  const src = img.getAttribute('src') || '';
  return imgOrigin.get(img)?.o ?? imageBack.get(src) ?? srcKey(src);
}
export function countText(o: string) {
  let n = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = walker.nextNode(); t; t = walker.nextNode())
    if (!skipped(t.parentElement) && originalText(t as Text) === o) n++;
  return n;
}

const listeners = new Set<(c: SiteContent) => void>();
export let current: SiteContent = { texts: {}, images: {}, rev: 0 };
/** Yangi holatni hamma joyga yoyish (administrator saqlaganda darhol). */
export function publishSiteContent(c: SiteContent) {
  current = { ...c, texts: c.texts || {}, images: c.images || {} };
  try {
    localStorage.setItem(CACHE, JSON.stringify(current));
  } catch {}
  setMaps(current);
  listeners.forEach((f) => f(current));
}
export function useSiteContent() {
  const [c, setC] = useState(current);
  useEffect(() => {
    listeners.add(setC);
    setC(current);
    return () => {
      listeners.delete(setC);
    };
  }, []);
  return c;
}
export function SiteVisual({
  imageKey,
  icon,
  className = '',
  children,
  section,
}: {
  imageKey: string;
  icon: string;
  className?: string;
  children?: ReactNode;
  /** katta bo'lim rasmi (masalan, 'arena'): premium dizaynda shu dizaynning qo'lda chizilgan rasmi chiqadi */
  section?: string;
}) {
  const content = useSiteContent();
  const skin = useShownSkin();
  const items = useSkinArt();
  const slot = visualSlot(imageKey);
  const placed = useCmsImage(slot);
  const src = placed?.src || content.images[imageKey];
  const fallback = content.texts[icon] || icon;
  const styled = skin !== DEFAULT_SKIN && !src;
  // premium dizayn: katta bo'limda — dizayn rasmi, kichik bezakda — bir xil chiziqli ikonka (asl dizayn o'zgarmaydi)
  const drawn = styled && section ? sectionArt(items, skin, section) : undefined;
  const line = styled && !drawn && children === undefined && !!daftarIcon(fallback);
  // yuklangan rasm bo'lmasa — emoji o'rniga sayt uchun chizilgan rasm (lib/emoji-art.ts); ichki belgi (children) bo'lsa — o'sha
  const art = !src && !line && children === undefined ? emojiArt(fallback, imageKey) : undefined;
  return (
    <span
      className={className}
      data-se-visual={imageKey}
      data-se-fallback={fallback}
      data-cms-slot={slot || undefined}
      aria-hidden="true"
    >
      {placed ? (
        <CmsImg img={placed} className="se-visual-image" sizes="160px" />
      ) : src ? (
        <img decoding="async" className="se-visual-image" src={src} alt="" loading="lazy" />
      ) : drawn ? (
        <img
          className="se-art se-skin-art"
          src={drawn.src}
          width={drawn.w}
          height={drawn.h}
          alt=""
          loading="lazy"
          decoding="async"
        />
      ) : line ? (
        <Emo e={fallback} />
      ) : art ? (
        <img className="se-art" src={art} alt="" loading="lazy" decoding="async" />
      ) : (
        (children ?? fallback)
      )}
    </span>
  );
}

export function SitePicture({
  imageKey,
  original,
  className,
  fallback,
}: {
  imageKey: string;
  original?: string;
  className?: string;
  fallback?: ReactNode;
}) {
  const legacy = useSiteContent().images[imageKey];
  const slot = visualSlot(imageKey);
  const placed = useCmsImage(slot);
  const src = legacy || original;
  if (placed)
    return (
      <CmsImg
        img={placed}
        className={className}
        data-cms-slot={slot}
        data-se-visual={imageKey}
        data-se-original={original}
      />
    );
  return src ? (
    <img
      decoding="async"
      className={className}
      src={src}
      alt=""
      loading="lazy"
      data-cms-slot={slot || undefined}
      data-se-visual={imageKey}
      data-se-original={original}
    />
  ) : (
    fallback || null
  );
}

export type ImageTarget = {
  kind: 'image';
  o: string;
  shown?: string;
  icon?: string;
  label?: string;
};

export function openSiteImageEditor(o: string, options: Omit<ImageTarget, 'kind' | 'o'> = {}) {
  window.dispatchEvent(
    new CustomEvent('sq-edit-image', { detail: { kind: 'image', o, ...options } }),
  );
}

/** Sayt boshqaruvidan: tahrirlash rejimini yoqib bosh sahifaga o'tish. */
export function startEditMode() {
  try {
    sessionStorage.setItem(EDIT, '1');
  } catch {}
  window.dispatchEvent(new Event('sq-edit'));
  if (location.hash.startsWith('#admin')) location.hash = 'home';
}

function sameEntries(a: Record<string, string>, b: Record<string, string>) {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}

/** Butun saytga o'zgarishlarni qo'llovchi qatlam + administrator uchun tahrirlash rejimi. */
export function SiteContentLayer() {
  const { data, request } = useApp();
  // 10.1: nashr qilingan matn va rasmlar. Yopiq sinovni faqat vakolatli xodim ko'radi.
  const uid = data?.user?.id || '';
  const tester = !!data?.user?.cms?.includes('view');
  const ready = !!data;
  const requestRef = useRef(request);
  requestRef.current = request;
  useEffect(() => {
    restoreCms();
  }, []);
  useEffect(() => {
    if (!ready) return;
    const load = () => void loadCms((url) => requestRef.current(url), tester);
    load();
    const visible = () => document.visibilityState === 'visible' && load();
    const timer = setInterval(load, 5 * 60000);
    window.addEventListener('sq-cms', load);
    window.addEventListener('online', load);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearInterval(timer);
      window.removeEventListener('sq-cms', load);
      window.removeEventListener('online', load);
      document.removeEventListener('visibilitychange', visible);
      if (tester) forgetCms();
    };
  }, [ready, uid, tester]);
  useEffect(() => {
    if (safeMode()) return;
    try {
      const saved = JSON.parse(localStorage.getItem(CACHE) || 'null');
      if (saved?.texts) publishSiteContent(saved);
    } catch {}
    let stop = false;
    const load = () => {
      const before = current;
      return fetch('/api/site/content')
        .then((r) => (r.ok ? r.json() : null))
        .then((c: SiteContent | null) => {
          if (
            !stop &&
            before === current &&
            c &&
            (c.rev !== current.rev ||
              !sameEntries(c.texts, current.texts) ||
              !sameEntries(c.images, current.images))
          )
            publishSiteContent(c);
        })
        .catch(() => {});
    };
    void load();
    const timer = setInterval(load, 5 * 60000);
    // Kuzatuvchi faqat o'zgarish bor paytda ulanadi — oddiy holatda sahifaga hech qanday yuk yo'q.
    watch = new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'childList') m.addedNodes.forEach((n) => applySiteContent(n));
        else if (m.type === 'characterData') applyText(m.target as Text);
        else if (m.target.nodeType === 1) {
          const el = m.target as Element;
          if (m.attributeName === 'src' && el.tagName === 'IMG') applyImage(el as HTMLImageElement);
          else if (m.attributeName === 'placeholder') applyPlaceholder(el);
        }
      }
    });
    syncWatch();
    return () => {
      stop = true;
      clearInterval(timer);
      watch?.disconnect();
      watch = null;
      watching = false;
    };
  }, []);
  // kodda oddiy <img> bo'lib qolgan rasmlar (masalan, hujjat belgisi) almashtirilgan bo'lsa — qayta qo'llanadi
  const files = useCmsFiles();
  useEffect(() => {
    applySiteContent(document.body);
    syncWatch();
  }, [files]);
  return (
    <>
      <BrandHead />
      <PageBackground />
      {tester && <EditorGate />}
      {data?.user?.role === 'admin' && <SiteEdit off={tester} />}
    </>
  );
}

/** Rasmni brauzerda kichraytirish: eng uzun tomoni 1600 px gacha, WEBP (iloji bo'lmasa — PNG/JPEG). */
export async function shrink(file: File, max = 1600): Promise<Blob> {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type))
    throw new Error('PNG, JPEG, WEBP yoki GIF rasm tanlang.');
  if (file.type === 'image/gif') {
    if (file.size > 3 * 1024 * 1024) throw new Error('GIF 3 MB dan oshmasin.');
    return file;
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size <= 400000) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = (type: string) => new Promise<Blob | null>((ok) => canvas.toBlob(ok, type, 0.86));
  let out = await blob('image/webp');
  if (!out || out.type !== 'image/webp')
    out = await blob(file.type === 'image/png' ? 'image/png' : 'image/jpeg');
  if (!out) throw new Error('Rasmni tayyorlab bo‘lmadi.');
  if (out.size > 3 * 1024 * 1024) throw new Error('Rasm juda katta — kichikroq rasm tanlang.');
  return out;
}
