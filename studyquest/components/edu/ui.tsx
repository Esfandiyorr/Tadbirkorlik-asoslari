'use client';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import qrcode from 'qrcode-generator';
import { ArrowLeft, Copy, Printer, Send } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import { T3, type EduItem } from '@/lib/edu/catalog';
import { oldGamesOpen } from '@/lib/arena/closed';

/* 🧰 EduMetod vositalari uchun umumiy qismlar: sarlavha, saqlash, ulashish havolasi va QR, chop etish,
   CSV (Excel) yuklab olish, natijalar tarixi (🥇 Jonli reyting shu yerdan o'qiydi). */

export function useL() {
  const { lang } = useApp();
  return (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
}

export function ToolHead({ item, children }: { item: EduItem; children?: ReactNode }) {
  const { lang } = useApp();
  const L = useL();
  return (
    <header className={'edu-tool-head tone-' + item.tone}>
      <Button
        variant="ghost"
        onClick={() => navigate(oldGamesOpen() ? 'arena' : 'arena/vositalar')}
      >
        <ArrowLeft size={18} />
        {oldGamesOpen()
          ? L('O‘yin maydoni', 'Game arena', 'Игровая арена')
          : L('Dars vositalari', 'Class tools', 'Инструменты урока')}
      </Button>
      <div className="edu-tool-title">
        <span className="edu-tool-icon" aria-hidden="true">
          {item.icon}
        </span>
        <div>
          <h1>
            {T3(lang, item.title)}
            {item.n ? (
              <small className="edu-tool-n">№ {String(item.n).padStart(2, '0')}</small>
            ) : null}
          </h1>
          <p>{T3(lang, item.desc)}</p>
        </div>
      </div>
      {children && <div className="edu-tool-actions">{children}</div>}
    </header>
  );
}

/* ---------- brauzerda saqlash ---------- */
export function load<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
export function save(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
/** Holat + brauzerda saqlash (sahifa qayta ochilganda tiklanadi). */
export function useStored<T>(key: string, fallback: T) {
  const [v, setV] = useState<T>(fallback);
  const ready = useRef(false);
  useEffect(() => {
    setV(load(key, fallback));
    ready.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (ready.current) save(key, v);
  }, [key, v]);
  return [v, setV] as const;
}

/* ---------- yordamchilar ---------- */
export const uid = (n = 10) =>
  Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) =>
    'abcdefghijkmnpqrstuvwxyz23456789'.charAt(b % 32),
  ).join('');
export function shuffle<T>(a: T[], rnd: () => number = Math.random) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}
/** Javoblarni solishtirish: katta-kichik harf, ortiqcha bo'shliq va apostrof turlari (o‘, oʻ, o') farq qilmaydi. */
export const normAns = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/[.,!?;:]+$/g, '')
    .trim();
export const sameAns = (a: string, b: string) => normAns(a) === normAns(b);
export function fmtTime(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

/* ---------- yuklab olish va chop etish ---------- */
export function downloadBlob(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
export const downloadText = (name: string, text: string, type = 'text/plain') =>
  downloadBlob(name, new Blob([text], { type: type + ';charset=utf-8' }));
/** Excel ochadigan CSV (UTF-8, BOM bilan — o'zbekcha harflar buzilmaydi). */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => {
    const s = String(v ?? '');
    return /[";\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  downloadText(name, '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n'), 'text/csv');
}
const esc = (s: string) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  );
export { esc as escHtml };
/** Chop etish (PDF sifatida saqlash ham shu oynadan): alohida oynada toza sahifa. */
export function printHtml(title: string, body: string, css = '') {
  const w = window.open('', '_blank', 'width=900,height=700');
  if (!w) {
    alert('Chop etish oynasi ochilmadi — brauzerda qalqib chiquvchi oynalarga ruxsat bering.');
    return;
  }
  w.document.write(
    '<!doctype html><html lang="uz"><head><meta charset="utf-8"><title>' +
      esc(title) +
      '</title><style>' +
      'body{font:14px/1.45 Arial,Helvetica,sans-serif;color:#111;margin:24px}h1{font-size:20px;margin:0 0 6px}h2{font-size:16px;margin:16px 0 6px}' +
      'table{border-collapse:collapse}td,th{border:1px solid #999;padding:6px 8px;vertical-align:top}.muted{color:#666}' +
      '.page{page-break-after:always}.page:last-child{page-break-after:auto}@media print{body{margin:10mm}button{display:none}}' +
      css +
      '</style></head><body>' +
      body +
      '<script>setTimeout(function(){print()},350)<\/script></body></html>',
  );
  w.document.close();
}
/** SVG elementni PNG qilib yuklab olish (diagrammalar uchun). */
export async function svgToPng(svg: SVGSVGElement, name: string, scale = 2) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const box = svg.viewBox.baseVal;
  const w = box?.width || svg.clientWidth,
    h = box?.height || svg.clientHeight;
  clone.setAttribute('width', String(w));
  clone.setAttribute('height', String(h));
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const css = getComputedStyle(document.body);
  clone.style.fontFamily = css.fontFamily;
  const src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(new XMLSerializer().serializeToString(clone));
  const img = new Image();
  await new Promise((ok, no) => {
    img.onload = ok;
    img.onerror = no;
    img.src = src;
  });
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  await new Promise<void>((ok) =>
    c.toBlob((b) => {
      if (b) downloadBlob(name, b);
      ok();
    }, 'image/png'),
  );
}
export function downloadSvg(svg: SVGSVGElement, name: string) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  downloadText(name, new XMLSerializer().serializeToString(clone), 'image/svg+xml');
}

/* ---------- 🔗 ulashish: ma'lumot havolaning o'zida (server kerak emas) ---------- */
const b64 = (u8: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000)
    s += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64 = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
};
async function pipe(u8: Uint8Array, stream: CompressionStream | DecompressionStream) {
  return new Uint8Array(
    await new Response(new Blob([u8 as BlobPart]).stream().pipeThrough(stream)).arrayBuffer(),
  );
}
export async function encodeShare(obj: unknown) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== 'undefined')
    try {
      return 'z' + b64(await pipe(raw, new CompressionStream('deflate-raw')));
    } catch {}
  return 'j' + b64(raw);
}
export async function decodeShare<T>(s: string): Promise<T | null> {
  try {
    let u8 = unb64(s.slice(1));
    if (s[0] === 'z') u8 = await pipe(u8, new DecompressionStream('deflate-raw'));
    else if (s[0] !== 'j') return null;
    return JSON.parse(new TextDecoder().decode(u8)) as T;
  } catch {
    return null;
  }
}
export const siteUrl = (hash: string) =>
  typeof location === 'undefined' ? hash : location.origin + location.pathname + '#' + hash;

export function QR({ text, size = 180, label }: { text: string; size?: number; label?: string }) {
  const src = useMemo(() => {
    try {
      const q = qrcode(0, 'M');
      q.addData(text);
      q.make();
      return q.createDataURL(6, 2);
    } catch {
      return '';
    }
  }, [text]);
  if (!src) return null;
  return (
    <img
      loading="lazy"
      decoding="async"
      className="edu-qr"
      src={src}
      width={size}
      height={size}
      alt={label || 'QR'}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}

/** Havola: nusxa olish, Telegramda ulashish va QR. */
export function ShareBox({ url, title, qr = true }: { url: string; title: string; qr?: boolean }) {
  const { toast } = useApp();
  const L = useL();
  return (
    <div className="edu-share">
      {qr && <QR text={url} size={150} label={L('QR-kod', 'QR code', 'QR-код')} />}
      <div className="edu-share-body">
        <input
          readOnly
          value={url}
          aria-label={L('Havola', 'Link', 'Ссылка')}
          onFocus={(e) => e.target.select()}
        />
        <div className="edu-row">
          <Button
            size="sm"
            onClick={() => {
              void navigator.clipboard?.writeText(url).then(
                () => toast('📋 ' + L('Havola nusxalandi', 'Link copied', 'Ссылка скопирована')),
                () =>
                  toast(
                    L('Nusxa olinmadi — havolani belgilab oling', 'Copy failed', 'Не скопировано'),
                  ),
              );
            }}
          >
            <Copy size={15} /> {L('Nusxa olish', 'Copy', 'Копировать')}
          </Button>
          <Button size="sm" variant="outline" asChild>
            <a
              href={
                'https://t.me/share/url?url=' +
                encodeURIComponent(url) +
                '&text=' +
                encodeURIComponent(title)
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              <Send size={15} /> Telegram
            </a>
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PrintButton({ onClick, label }: { onClick: () => void; label?: string }) {
  const L = useL();
  return (
    <Button size="sm" variant="outline" onClick={onClick}>
      <Printer size={15} /> {label || L('Chop etish / PDF', 'Print / PDF', 'Печать / PDF')}
    </Button>
  );
}

/* ---------- 🥇 natijalar tarixi (shu brauzerda) ---------- */
export type ResultRow = { g: string; s: number; m: number; at: number; n?: string };
const RESULTS = 'sq-edu-results';
export function recordResult(g: string, s: number, m: number, n?: string) {
  const rows = load<ResultRow[]>(RESULTS, []);
  rows.push({ g, s: Math.round(s), m: Math.round(m), at: Date.now(), ...(n ? { n } : {}) });
  save(RESULTS, rows.slice(-500));
}
export const readResults = () => load<ResultRow[]>(RESULTS, []);

/** Soniyalar bilan ortga sanash (to'xtatish mumkin). */
export function useCountdown(seconds: number, running: boolean, onEnd?: () => void) {
  const [left, setLeft] = useState(seconds * 1000);
  const end = useRef(0),
    cb = useRef(onEnd);
  cb.current = onEnd;
  useEffect(() => {
    setLeft(seconds * 1000);
  }, [seconds]);
  useEffect(() => {
    if (!running) return;
    end.current = Date.now() + left;
    const t = setInterval(() => {
      const l = Math.max(0, end.current - Date.now());
      setLeft(l);
      if (!l) {
        clearInterval(t);
        cb.current?.();
      }
    }, 200);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return { left, reset: (s = seconds) => setLeft(s * 1000) };
}

/** Oddiy matnli ro'yxat (har qatorda bitta). */
export const lines = (s: string) =>
  s
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
