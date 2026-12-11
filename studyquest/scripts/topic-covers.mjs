// Mavzu muqovalari: har mavzu uchun mavzuga mos chizilgan sahna (public/covers/<id>.svg).
// Rasmlar mavzu kartochkasidagi rangli fon ustida o'ng tomonda turadi (components/topic-art.tsx).
// O'zgartirish: shu faylni tahrirlang va `node scripts/topic-covers.mjs` ni ishga tushiring.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'covers');
const n = (v) => +v.toFixed(2);

// ---------- umumiy ranglar ----------
const grad = (id, a, b, c) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/>` +
  (c
    ? `<stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/>`
    : `<stop offset="1" stop-color="${b}"/>`) +
  `</linearGradient>`;
const marker = (id, color) =>
  `<marker id="${id}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0 0L10 5L0 10z" fill="${color}"/></marker>`;
const DEFS =
  '<defs>' +
  `<linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e8e6fb"/></linearGradient>` +
  `<linearGradient id="silver" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#cbd5e1"/></linearGradient>` +
  grad('gold', '#fef9c3', '#fde047', '#f59e0b') +
  grad('mint', '#d1fae5', '#34d399', '#059669') +
  grad('sky', '#e0f2fe', '#38bdf8', '#0284c7') +
  grad('rose', '#ffe4e6', '#fb7185', '#e11d48') +
  grad('violet', '#ede9fe', '#a78bfa', '#6d28d9') +
  grad('coral', '#ffedd5', '#fb923c', '#ea580c') +
  grad('ink', '#64748b', '#1e293b') +
  grad('box', '#fde4b8', '#e7b46a') +
  `<linearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity=".22"/></linearGradient>` +
  `<radialGradient id="halo"><stop offset="0" stop-color="#fef08a" stop-opacity=".85"/><stop offset="1" stop-color="#fef08a" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="sh"><stop offset="0" stop-color="#0b0533" stop-opacity=".34"/><stop offset="1" stop-color="#0b0533" stop-opacity="0"/></radialGradient>` +
  `<filter id="d" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#0b0533" flood-opacity=".28"/></filter>` +
  `<clipPath id="gc"><circle r="40"/></clipPath>` +
  marker('aw', '#fff') +
  marker('am', '#10b981') +
  marker('ac', '#f97316') +
  '</defs>';

// ---------- yordamchilar ----------
const T = (x, y, s, body, r = 0) =>
  `<g transform="translate(${x} ${y})${s !== 1 ? ` scale(${s})` : ''}${r ? ` rotate(${r})` : ''}">${body}</g>`;
const D = (body) => `<g filter="url(#d)">${body}</g>`;
const ground = (cx, cy, rx) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${n(rx * 0.15)}" fill="url(#sh)"/>`;
const sparkle = (x, y, s = 1, color = '#fff') =>
  T(
    x,
    y,
    s,
    `<path d="M0-10C1-3 3-1 10 0 3 1 1 3 0 10-1 3-3 1-10 0-3-1-1-3 0-10z" fill="${color}" opacity=".92"/>`,
  );
const star5 = (r, fill) => {
  const p = [];
  for (let k = 0; k < 10; k++) {
    const a = ((-90 + k * 36) * Math.PI) / 180,
      rr = k % 2 ? r * 0.46 : r;
    p.push(n(rr * Math.cos(a)) + ' ' + n(rr * Math.sin(a)));
  }
  return `<path d="M${p.join('L')}z" fill="${fill}" stroke="${fill}" stroke-width="${n(r * 0.12)}" stroke-linejoin="round"/>`;
};
const arc = (r, a0, a1) => {
  const p = (a) => [n(r * Math.cos((a * Math.PI) / 180)), n(r * Math.sin((a * Math.PI) / 180))];
  const [x0, y0] = p(a0),
    [x1, y1] = p(a1);
  return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`;
};
const cycle = (r, width = 4) =>
  `<g fill="none" stroke="#fff" stroke-width="${width}" stroke-linecap="round" opacity=".6">` +
  `<path d="${arc(r, 200, 325)}" marker-end="url(#aw)"/><path d="${arc(r, 20, 145)}" marker-end="url(#aw)"/></g>`;
const badge = (r, fill, inner) => D(`<circle r="${r}" fill="${fill}"/>${inner}`);
const check = (s = 1, color = '#fff', w = 4) =>
  `<path d="M${-9 * s} 0l${6 * s} ${7 * s} ${12 * s}-${13 * s}" stroke="${color}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;

// ---------- buyumlar ----------
const bulb = () =>
  `<circle cy="-50" r="38" fill="url(#halo)"/>` +
  `<g stroke="#fde68a" stroke-width="3.2" stroke-linecap="round"><path d="M0-90v-6M-32-80l-4-4M32-80l4-4M-40-52h-6M40-52h6"/></g>` +
  D(
    `<path d="M0-76c-15 0-25 11-25 24 0 10 6 16 10 21 2 3 3 6 3 9h24c0-3 1-6 3-9 4-5 10-11 10-21 0-13-10-24-25-24z" fill="url(#gold)"/>` +
      `<path d="M-6-22v-10l3-4 3 4 3-4 3 4v10" stroke="#b45309" stroke-width="2.2" fill="none" stroke-linejoin="round"/>` +
      `<path d="M-14-54c0-8 5-13 12-14" stroke="#fff" stroke-opacity=".85" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      `<rect x="-11" y="-21" width="22" height="6" rx="2" fill="#c4b5fd"/><rect x="-11" y="-14" width="22" height="6" rx="2" fill="#a78bfa"/><rect x="-6" y="-7" width="12" height="7" rx="3.5" fill="#7c3aed"/>`,
  );
const person = (shirt, skin = '#fcd9b8', hair = '#3b2a20', extra = '') =>
  D(
    `<rect x="-6" y="-38" width="12" height="10" rx="3" fill="#f1b98f"/>` +
      `<path d="M-26 0v-12c0-13 11-22 26-22s26 9 26 22v12z" fill="${shirt}"/>` +
      extra +
      `<circle cy="-50" r="15" fill="${skin}"/>` +
      `<path d="M-15-52c0-11 7-18 15-18s15 7 15 18c-3-6-9-9-15-9s-12 3-15 9z" fill="${hair}"/>` +
      `<circle cx="-5" cy="-48" r="1.8" fill="#1e1b4b"/><circle cx="5" cy="-48" r="1.8" fill="#1e1b4b"/>` +
      `<path d="M-4.5-42.5q4.5 3.5 9 0" stroke="#1e1b4b" stroke-width="1.8" fill="none" stroke-linecap="round"/>`,
  );
const doc = (w, h, lines = 4, accent = '#a5b4fc', extra = '') =>
  D(
    `<rect width="${w}" height="${h}" rx="7" fill="url(#paper)"/>` +
      `<path d="M${w - 16} 0h9a7 7 0 0 1 7 7v9z" fill="#c7d2fe"/>` +
      Array.from(
        { length: lines },
        (_, i) =>
          `<rect x="10" y="${14 + i * 10}" width="${n((w - 20) * (i % 3 === 2 ? 0.55 : 0.85))}" height="4" rx="2" fill="${accent}" opacity=".75"/>`,
      ).join('') +
      extra,
  );
const coinStack = (count) => {
  let s = '';
  for (let i = 0; i < count; i++) {
    const y = -i * 6;
    s += `<path d="M-16 ${y - 6}v6a16 5 0 0 0 32 0v-6z" fill="#d97706"/><ellipse cy="${y - 6}" rx="16" ry="5" fill="#fbbf24"/>`;
  }
  return D(
    s +
      `<ellipse cy="${-count * 6}" rx="10" ry="3" fill="none" stroke="#fef3c7" stroke-width="1.6"/>`,
  );
};
const calculator = () =>
  D(
    `<rect x="-22" y="-58" width="44" height="58" rx="8" fill="url(#ink)"/>` +
      `<rect x="-16" y="-52" width="32" height="13" rx="3" fill="#a7f3d0"/><rect x="-1" y="-48" width="13" height="5" rx="1.5" fill="#047857" opacity=".55"/>` +
      [0, 1, 2]
        .flatMap((r) =>
          [0, 1, 2].map(
            (c) =>
              `<rect x="${n(-16 + c * 11.5)}" y="${n(-34 + r * 10.5)}" width="9" height="8" rx="2" fill="${r === 2 && c === 2 ? '#fb923c' : '#e2e8f0'}"/>`,
          ),
        )
        .join(''),
  );
const building = () =>
  D(
    `<path d="M-50-62L0-90l50 28z" fill="url(#paper)"/>` +
      `<circle cy="-72" r="6" fill="url(#gold)"/>` +
      `<rect x="-47" y="-64" width="94" height="7" rx="2" fill="#e0e7ff"/>` +
      [-36, -12, 12, 36]
        .map(
          (x) =>
            `<rect x="${x - 5}" y="-57" width="10" height="43" fill="#fff"/><rect x="${x + 2}" y="-57" width="3" height="43" fill="#e0e7ff"/>`,
        )
        .join('') +
      `<rect x="-50" y="-14" width="100" height="7" rx="2" fill="#e0e7ff"/><rect x="-56" y="-7" width="112" height="7" rx="2" fill="#c7d2fe"/>`,
  );
const seal = () =>
  `<path d="M-8 6l-6 20 8-4 5 7 3-20z" fill="#e11d48"/><path d="M8 6l6 20-8-4-5 7-3-20z" fill="#be123c"/>` +
  `<circle r="14" fill="url(#rose)"/><circle r="9.5" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.5"/>` +
  star5(5.5, '#fff');
const pen = () =>
  D(
    `<rect x="-4" y="-30" width="8" height="46" rx="3" fill="url(#violet)"/>` +
      `<path d="M-4 16h8l-4 10z" fill="#fde68a"/><path d="M-1.2 22.5h2.4l-1.2 3.5z" fill="#1e1b4b"/>` +
      `<rect x="-4" y="-30" width="8" height="9" rx="3" fill="#4c1d95"/><rect x="2" y="-26" width="2" height="18" rx="1" fill="#ddd6fe"/>`,
  );
const percent = (r = 16, fill = 'url(#coral)') =>
  badge(
    r,
    fill,
    `<path d="M-7 7L7-7" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="-5.5" cy="-5.5" r="3" fill="#fff"/><circle cx="5.5" cy="5.5" r="3" fill="#fff"/>`,
  );
const gear = (r, teeth, fill, hole = '#fff') => {
  const step = (Math.PI * 2) / teeth,
    w = step * 0.22,
    ri = r * 0.78,
    p = [];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    for (const [rr, aa] of [
      [ri, a - w * 1.25],
      [r, a - w * 0.75],
      [r, a + w * 0.75],
      [ri, a + w * 1.25],
    ])
      p.push(n(rr * Math.cos(aa)) + ' ' + n(rr * Math.sin(aa)));
  }
  return D(
    `<path d="M${p.join('L')}z" fill="${fill}" stroke="${fill}" stroke-width="2" stroke-linejoin="round"/><circle r="${n(r * 0.32)}" fill="${hole}" opacity=".9"/>`,
  );
};
const laptop = (screen) =>
  D(
    `<rect x="-48" y="-72" width="96" height="62" rx="6" fill="url(#ink)"/><rect x="-43" y="-67" width="86" height="52" rx="3" fill="#f8fafc"/>` +
      screen +
      `<path d="M-58-10h116l-6 8a6 6 0 0 1-5 2h-94a6 6 0 0 1-5-2z" fill="url(#silver)"/><rect x="-12" y="-10" width="24" height="3" rx="1.5" fill="#94a3b8"/>`,
  );
const megaphone = () =>
  `<g stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" opacity=".85"><path d="M28-14q8 14 0 28"/><path d="M38-24q14 24 0 48"/></g>` +
  D(
    `<path d="M-16 10l4 16h9l-3-14z" fill="#9a3412"/>` +
      `<path d="M-30-10h12l32-18v56l-32-18h-12a6 6 0 0 1-6-6v-8a6 6 0 0 1 6-6z" fill="url(#coral)"/>` +
      `<ellipse cx="14" rx="6" ry="28" fill="#fed7aa"/><ellipse cx="14" rx="3" ry="20" fill="#fdba74"/>`,
  );
const truck = () =>
  D(
    `<rect x="-55" y="-56" width="70" height="44" rx="6" fill="url(#paper)"/><rect x="-55" y="-32" width="70" height="6" fill="#fb923c"/>` +
      `<path d="M15-44h22l14 16v16H15z" fill="url(#sky)"/><path d="M21-39h13l9 11H21z" fill="#e0f2fe"/>` +
      `<rect x="-57" y="-14" width="110" height="6" rx="3" fill="#334155"/>` +
      [-35, 33]
        .map(
          (x) =>
            `<circle cx="${x}" cy="-6" r="10" fill="#1e293b"/><circle cx="${x}" cy="-6" r="4" fill="#cbd5e1"/>`,
        )
        .join(''),
  );
const parcel = () =>
  D(
    `<rect x="-20" y="-34" width="40" height="34" rx="3" fill="url(#box)"/><path d="M-20-34l6-8h28l6 8z" fill="#fbe3bd"/>` +
      `<rect x="-4" y="-42" width="8" height="42" fill="#fff" opacity=".55"/><rect x="-15" y="-14" width="12" height="8" rx="1.5" fill="#fff" opacity=".85"/>`,
  );
const easel = () =>
  `<path d="M-30 0l18-60M30 0L12-60M0-60V-2" stroke="#7c2d12" stroke-width="5" stroke-linecap="round"/>` +
  D(
    `<rect x="-48" y="-100" width="96" height="62" rx="6" fill="url(#paper)"/><rect x="-52" y="-104" width="104" height="8" rx="4" fill="#92400e"/>` +
      `<rect x="-38" y="-56" width="12" height="10" rx="2" fill="#c4b5fd"/><rect x="-20" y="-62" width="12" height="16" rx="2" fill="#a78bfa"/><rect x="-2" y="-60" width="12" height="14" rx="2" fill="#93c5fd"/><rect x="16" y="-72" width="12" height="26" rx="2" fill="#6ee7b7"/>` +
      `<path d="M-38-66l18-12 14 6 24-18" stroke="#10b981" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#am)"/>`,
  );
const mic = () =>
  `<path d="M0-44V-4M-14-2h28" stroke="#334155" stroke-width="5" stroke-linecap="round"/>` +
  `<path d="M-14-58a14 14 0 0 0 28 0" stroke="#475569" stroke-width="4" fill="none"/>` +
  D(
    `<rect x="-10" y="-86" width="20" height="34" rx="10" fill="url(#ink)"/><path d="M-10-76h20M-10-68h20" stroke="#94a3b8" stroke-width="1.5"/><rect x="-6" y="-82" width="3" height="14" rx="1.5" fill="#fff" opacity=".5"/>`,
  );
const rocket = () =>
  `<path d="M-8 24C-6 36 0 48 0 48S6 36 8 24z" fill="url(#gold)"/>` +
  D(
    `<path d="M-12 6l-10 18h12zM12 6l10 18H10z" fill="url(#rose)"/>` +
      `<path d="M0-36c14 12 15 36 12 60h-24c-3-24-2-48 12-60z" fill="url(#paper)"/>` +
      `<path d="M0-36c6 5 9 11 10.5 17h-21C-9-25-6-31 0-36z" fill="url(#rose)"/>` +
      `<circle cy="-4" r="7" fill="url(#sky)" stroke="#c7d2fe" stroke-width="3"/>`,
  );
const store = () => {
  let awn = '';
  for (let i = 0; i < 6; i++) {
    const x = n(-50 + i * 16.67),
      c = i % 2 ? '#fff' : '#fb7185';
    awn += `<rect x="${x}" y="-76" width="16.67" height="18" fill="${c}"/><path d="M${x} -58a8.33 8.33 0 0 0 16.67 0z" fill="${c}"/>`;
  }
  return D(
    `<rect x="-30" y="-92" width="60" height="16" rx="5" fill="url(#violet)"/><rect x="-18" y="-86" width="36" height="4" rx="2" fill="#fff" opacity=".85"/>` +
      `<rect x="-46" y="-62" width="92" height="62" rx="4" fill="url(#paper)"/>` +
      awn +
      `<rect x="-38" y="-42" width="38" height="28" rx="3" fill="#e0f2fe"/><path d="M-32-20l12-16M-24-18l10-13" stroke="#fff" stroke-width="3" stroke-linecap="round"/>` +
      `<rect x="8" y="-42" width="26" height="42" rx="3" fill="url(#sky)"/><circle cx="28" cy="-20" r="2" fill="#fff"/>`,
  );
};
const cart = () =>
  D(
    `<rect x="-16" y="-60" width="14" height="20" rx="3" fill="url(#coral)"/><circle cx="8" cy="-48" r="10" fill="url(#mint)"/>` +
      `<path d="M-24-42h52l-8 26h-36z" fill="url(#sky)" opacity=".92"/>` +
      `<path d="M-40-52h10l10 36h40l8-26h-52" stroke="#334155" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<circle cx="-14" cy="-6" r="6" fill="#1e293b"/><circle cx="16" cy="-6" r="6" fill="#1e293b"/>`,
  );
const tag = () =>
  `<path d="M14 0c10-2 16-14 26-12" stroke="#fff" stroke-width="2" fill="none"/>` +
  D(
    `<path d="M-30-16h40l18 16-18 16h-40a6 6 0 0 1-6-6v-20a6 6 0 0 1 6-6z" fill="url(#gold)"/><circle cx="14" r="4" fill="#fff"/>` +
      `<rect x="-28" y="-7" width="30" height="5" rx="2.5" fill="#92400e" opacity=".55"/><rect x="-28" y="3" width="20" height="5" rx="2.5" fill="#92400e" opacity=".35"/>`,
  );
const scales = () =>
  `<g stroke="#fef3c7" stroke-width="1.6" opacity=".9"><path d="M-48-73l-12 29M-48-73l12 29M48-83l-12 29M48-83l12 29"/></g>` +
  D(
    `<rect x="-3" y="-80" width="6" height="74" rx="3" fill="#d97706"/><path d="M-24 0a24 8 0 0 1 48 0z" fill="#b45309"/>` +
      `<rect x="-50" y="-81" width="100" height="5" rx="2.5" fill="#92400e" transform="rotate(-6 0 -78)"/><circle cy="-82" r="5" fill="url(#gold)"/>` +
      `<path d="M-64-44h32a16 8 0 0 1-32 0z" fill="url(#silver)"/><path d="M32-54h32a16 8 0 0 1-32 0z" fill="url(#silver)"/>`,
  ) +
  T(-48, -45, 0.62, coinStack(3)) +
  T(48, -55, 0.58, parcel());
const wallet = () =>
  D(
    `<rect x="-24" y="-36" width="40" height="24" rx="3" fill="url(#mint)" transform="rotate(-10)"/><rect x="-10" y="-38" width="40" height="24" rx="3" fill="#6ee7b7" transform="rotate(8)"/>` +
      `<rect x="-36" y="-22" width="72" height="48" rx="10" fill="url(#violet)"/>` +
      `<rect x="-31" y="-17" width="62" height="38" rx="7" fill="none" stroke="#ede9fe" stroke-dasharray="3 3" stroke-width="1.2" opacity=".7"/>` +
      `<path d="M10-6h28v20H10a10 10 0 0 1 0-20z" fill="#5b21b6"/><circle cx="14" cy="4" r="4" fill="url(#gold)"/>`,
  );
const barsCard = (vals) =>
  D(
    `<rect width="96" height="70" rx="10" fill="url(#paper)"/>` +
      vals
        .map((v, i) => {
          const h = n(v * 44);
          return `<rect x="${12 + i * 19}" y="${n(60 - h)}" width="12" height="${h}" rx="3" fill="${['#c4b5fd', '#93c5fd', '#fda4af', '#6ee7b7'][i % 4]}"/>`;
        })
        .join('') +
      `<path d="M12 46l20-14 18 8 30-26" stroke="#10b981" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round" marker-end="url(#am)"/>`,
  );
const globe = () =>
  D(
    `<circle r="40" fill="url(#sky)"/>` +
      `<g clip-path="url(#gc)" fill="url(#mint)"><path d="M-30-24c8-7 20-5 22 4s-6 12-2 19-9 11-15 5-12-9-10-16 1-8 5-12z"/><path d="M6-34c12-1 24 6 27 15s-7 9-14 7-7 9-14 7-7-11-5-18 0-11 6-11z"/><path d="M2 12c9-3 19 2 19 11s-9 14-16 12-10-9-8-14 2-7 5-9z"/></g>` +
      `<ellipse rx="16" ry="40" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/><path d="M-40 0h80" stroke="#fff" stroke-opacity=".35" stroke-width="1.5"/>` +
      `<path d="M-26-24a34 34 0 0 1 18-11" stroke="#fff" stroke-opacity=".75" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  );
const ship = () =>
  D(
    `<rect x="-40" y="-30" width="18" height="12" rx="1.5" fill="#fb923c"/><rect x="-20" y="-30" width="18" height="12" rx="1.5" fill="#34d399"/><rect x="0" y="-30" width="18" height="12" rx="1.5" fill="#38bdf8"/>` +
      `<rect x="-30" y="-42" width="18" height="12" rx="1.5" fill="#fbbf24"/><rect x="-10" y="-42" width="18" height="12" rx="1.5" fill="#a78bfa"/>` +
      `<rect x="22" y="-46" width="20" height="28" rx="2" fill="url(#paper)"/><rect x="26" y="-41" width="12" height="5" rx="1" fill="#7dd3fc"/>` +
      `<path d="M-52-18h104l-14 18h-76z" fill="url(#ink)"/><rect x="-49" y="-18" width="98" height="4" fill="#fff" opacity=".8"/>`,
  ) +
  `<path d="M-62 5q8-6 16 0t16 0 16 0 16 0 16 0 16 0 16 0 16 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/>`;
const shield = () =>
  D(
    `<path d="M0-34l28 10v18c0 20-12 32-28 40-16-8-28-20-28-40v-18z" fill="url(#mint)"/><path d="M0-26l20 7v13c0 15-9 24-20 30z" fill="#fff" opacity=".18"/>` +
      check(1.15, '#fff', 5),
  );
const warning = () =>
  D(
    `<path d="M0-26c3 0 5 1.5 6.5 4l19 33c3 5-.5 11-6.5 11h-38c-6 0-9.5-6-6.5-11l19-33c1.5-2.5 3.5-4 6.5-4z" fill="url(#gold)"/>` +
      `<rect x="-3" y="-12" width="6" height="16" rx="3" fill="#7c2d12"/><circle cy="11" r="3.4" fill="#7c2d12"/>`,
  );
const waiter = () =>
  person(
    'url(#ink)',
    '#fcd9b8',
    '#1f2937',
    `<path d="M-9-34l9 20 9-20z" fill="#fff"/><path d="M-8-31l8 4 8-4v9l-8-4-8 4z" fill="#e11d48"/>`,
  ) +
  `<path d="M22-20q16-12 20-40" stroke="#1e293b" stroke-width="9" fill="none" stroke-linecap="round"/>` +
  D(
    `<circle cx="43" cy="-62" r="5" fill="#fcd9b8"/><ellipse cx="46" cy="-66" rx="25" ry="4" fill="url(#silver)"/>` +
      `<path d="M30-68a16 15 0 0 1 32 0z" fill="url(#silver)"/><circle cx="46" cy="-84" r="3" fill="#94a3b8"/><path d="M36-72a11 11 0 0 1 6-8" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/>`,
  );
const bell = () =>
  D(
    `<rect x="-34" y="-8" width="68" height="8" rx="3" fill="url(#ink)"/><path d="M-28-8a28 28 0 0 1 56 0z" fill="url(#gold)"/>` +
      `<rect x="-3" y="-42" width="6" height="8" rx="2" fill="#b45309"/><circle cy="-44" r="5" fill="url(#gold)"/>` +
      `<path d="M-18-16a20 20 0 0 1 10-14" stroke="#fff" stroke-width="3.5" stroke-opacity=".75" fill="none" stroke-linecap="round"/>`,
  );
const bubble = (x, y, r) =>
  `<g transform="translate(${x} ${y})"><circle r="${r}" fill="url(#glass)" stroke="#fff" stroke-opacity=".85" stroke-width="1.5"/>` +
  `<path d="M${n(-r * 0.55)} ${n(-r * 0.1)}a${n(r * 0.6)} ${n(r * 0.6)} 0 0 1 ${n(r * 0.42)} ${n(-r * 0.42)}" stroke="#fff" stroke-width="${n(Math.max(1.5, r * 0.18))}" fill="none" stroke-linecap="round"/></g>`;
const soap = () =>
  D(
    `<rect x="-4" y="-84" width="8" height="13" fill="#94a3b8"/><path d="M-6-90h28a4 4 0 0 1 0 8H-6z" fill="#64748b"/>` +
      `<rect x="-9" y="-73" width="18" height="12" rx="3" fill="#e0f2fe"/>` +
      `<rect x="-22" y="-62" width="44" height="62" rx="12" fill="url(#sky)"/><rect x="-17" y="-56" width="5" height="40" rx="2.5" fill="#fff" opacity=".35"/>` +
      `<rect x="-14" y="-44" width="30" height="26" rx="5" fill="#fff" opacity=".9"/><path d="M1-40c4 6 7 9 7 12a7 7 0 0 1-14 0c0-3 3-6 7-12z" fill="#38bdf8"/>`,
  );
const plateSet = () =>
  D(`<rect x="-60" y="-36" width="24" height="72" rx="5" fill="url(#rose)"/>`) +
  `<g stroke="#f8fafc" stroke-linecap="round" fill="none"><path d="M-48-10v40" stroke-width="4"/><path d="M-53-32v12a5 5 0 0 0 10 0v-12M-48-32v10" stroke-width="2.5"/></g>` +
  D(
    `<circle r="34" fill="url(#paper)"/><circle r="24" fill="none" stroke="#c7d2fe" stroke-width="2"/>` +
      `<circle cx="-6" cy="-5" r="9" fill="url(#mint)"/><circle cx="8" cy="2" r="7.5" fill="url(#coral)"/><circle cx="-1" cy="10" r="5.5" fill="url(#gold)"/>`,
  ) +
  D(`<path d="M44 32V-2h-2c0-14 2-26 6-32v66z" fill="url(#silver)"/>`);
const wineGlass = () =>
  D(
    `<path d="M-14-70h28c0 18-4 30-14 32-10-2-14-14-14-32z" fill="url(#glass)" stroke="#fff" stroke-opacity=".85" stroke-width="1.5"/>` +
      `<path d="M-12.5-56h25c-1.5 10-5.5 16-12.5 17.5-7-1.5-11-7.5-12.5-17.5z" fill="url(#rose)"/>` +
      `<rect x="-1.5" y="-38" width="3" height="34" fill="#fff" opacity=".9"/><ellipse cy="-3" rx="13" ry="3.5" fill="#fff" opacity=".9"/>`,
  );
const speech = (x, y, w, h, fill, text, color, size = 13) =>
  D(
    `<g transform="translate(${x} ${y})"><rect width="${w}" height="${h}" rx="${n(h / 2.4)}" fill="${fill}"/><path d="M12 ${h - 2}l-3 11 13-9z" fill="${fill}"/>` +
      (text
        ? `<text x="${n(w / 2)}" y="${n(h / 2 + size * 0.36)}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${size}" fill="${color}">${text}</text>`
        : '') +
      `</g>`,
  );
const heart = (fill) =>
  `<path d="M0 10C-12 2-14-4-14-8A7 7 0 0 1 0-10 7 7 0 0 1 14-8C14-4 12 2 0 10z" fill="${fill}"/>`;
const menu = () =>
  D(
    `<rect width="70" height="96" rx="8" fill="url(#paper)"/><path d="M0 8a8 8 0 0 1 8-8h54a8 8 0 0 1 8 8v12H0z" fill="#7c3aed"/>` +
      `<rect x="18" y="7" width="34" height="5" rx="2.5" fill="#fff" opacity=".9"/>` +
      ['#34d399', '#f59e0b', '#fb7185', '#38bdf8', '#a78bfa']
        .map((c, i) => {
          const y = 28 + i * 13;
          return `<circle cx="10" cy="${y + 2}" r="3" fill="${c}"/><rect x="17" y="${y}" width="${i % 2 ? 26 : 34}" height="4" rx="2" fill="#c7d2fe"/><rect x="55" y="${y}" width="8" height="4" rx="2" fill="#fbbf24"/>`;
        })
        .join(''),
  );
const peanut = () =>
  `<g transform="rotate(-30)"><ellipse cy="-7" rx="8" ry="9" fill="#d6a064"/><ellipse cy="7" rx="9" ry="10" fill="#c98f4f"/>` +
  `<path d="M-3-11h0M3-6h0M-3 4h0M3 9h0" stroke="#8a5a2b" stroke-width="2.4" stroke-linecap="round"/></g>`;
const wheat = () =>
  `<path d="M0 22V-20" stroke="#b45309" stroke-width="2.4" stroke-linecap="round"/>` +
  [0, 1, 2]
    .map((i) => {
      const y = -12 + i * 9;
      return `<ellipse cx="-5" cy="${y}" rx="3.4" ry="6" transform="rotate(-32 -5 ${y})" fill="url(#gold)"/><ellipse cx="5" cy="${y}" rx="3.4" ry="6" transform="rotate(32 5 ${y})" fill="url(#gold)"/>`;
    })
    .join('') +
  `<ellipse cy="-21" rx="3.4" ry="6" fill="url(#gold)"/>`;
const medal = () =>
  D(
    `<path d="M-18-46l10 28h12l-10-28z" fill="url(#sky)"/><path d="M18-46L8-18H-4l10-28z" fill="url(#rose)"/>` +
      `<circle r="24" fill="url(#gold)"/><circle r="17" fill="none" stroke="#fff" stroke-opacity=".65" stroke-width="2"/>` +
      star5(11, '#fff'),
  );
const chefHat = () =>
  D(
    `<path d="M-24-18c-10-2-14-14-6-22 4-4 10-4 13-2 2-10 10-14 17-14s15 4 17 14c3-2 9-2 13 2 8 8 4 20-6 22z" fill="url(#paper)"/>` +
      `<rect x="-22" y="-20" width="44" height="20" rx="4" fill="url(#silver)"/><path d="M-12-15v10M0-15v10M12-15v10" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>`,
  );
const ticket = (accent = '#fb923c') =>
  D(
    `<path d="M0 6a6 6 0 0 1 6-6h44a6 6 0 0 1 6 6v74l-7-5-7 5-7-5-7 5-7-5-7 5-7-5-7 5z" fill="url(#paper)"/>` +
      `<rect x="9" y="9" width="38" height="7" rx="3" fill="${accent}"/>` +
      [0, 1, 2, 3]
        .map(
          (i) =>
            `<rect x="9" y="${24 + i * 10}" width="${i % 2 ? 22 : 28}" height="4" rx="2" fill="#c7d2fe"/><rect x="40" y="${24 + i * 10}" width="7" height="4" rx="2" fill="#a5b4fc"/>`,
        )
        .join('') +
      `<rect x="9" y="64" width="38" height="2" rx="1" fill="#a5b4fc"/>`,
  );
const coffee = () =>
  `<path d="M-6-50c-4-6 4-10 0-16M6-50c-4-6 4-10 0-16" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".85"/>` +
  D(
    `<ellipse cy="-4" rx="30" ry="6" fill="url(#silver)"/><path d="M19-34h5a8 8 0 0 1 0 16h-6" stroke="#e0e7ff" stroke-width="5" fill="none"/>` +
      `<path d="M-20-40h40v14c0 12-9 20-20 20s-20-8-20-20z" fill="url(#paper)"/><ellipse cy="-40" rx="20" ry="4" fill="#92400e"/>` +
      `<path d="M0-38.5c-3-2.5-5-2.5-5-1s2 2 5 3c3-1 5-1.5 5-3s-2-1.5-5 1z" fill="#fde68a"/>`,
  );
const pos = () =>
  D(
    `<g transform="rotate(-8 0 -100)"><rect x="-17" y="-114" width="36" height="26" rx="4" fill="url(#coral)"/><rect x="-11" y="-108" width="9" height="7" rx="1.5" fill="url(#gold)"/></g>` +
      `<rect x="-26" y="-92" width="52" height="92" rx="10" fill="url(#ink)"/><rect x="-19" y="-84" width="38" height="26" rx="4" fill="#a7f3d0"/>` +
      check(0.9, '#047857', 3.5).replace('<path d="M', '<path transform="translate(0 -71)" d="M') +
      [0, 1, 2]
        .flatMap((r) =>
          [0, 1, 2].map(
            (c) =>
              `<rect x="${-17 + c * 12}" y="${-50 + r * 11}" width="10" height="8" rx="2" fill="#cbd5e1"/>`,
          ),
        )
        .join('') +
      ['#f43f5e', '#fbbf24', '#10b981']
        .map(
          (f, c) => `<rect x="${-17 + c * 12}" y="-17" width="10" height="8" rx="2" fill="${f}"/>`,
        )
        .join(''),
  );
const card = () =>
  D(
    `<rect x="-32" y="-20" width="64" height="40" rx="6" fill="url(#violet)"/><rect x="-24" y="-7" width="12" height="9" rx="2" fill="url(#gold)"/>` +
      `<rect x="-24" y="8" width="34" height="4" rx="2" fill="#fff" opacity=".75"/><circle cx="14" cy="-10" r="5" fill="#fb923c"/><circle cx="21" cy="-10" r="5" fill="#fbbf24" opacity=".9"/>`,
  );
const access = () =>
  badge(
    20,
    'url(#sky)',
    `<circle cx="-2" cy="-12" r="3" fill="#fff"/><path d="M-2-7v9h9l4 8" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M-6-1a8 8 0 1 0 10 10" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  );
const clock = () =>
  D(
    `<circle r="30" fill="url(#paper)"/><circle r="28.5" fill="none" stroke="#c7d2fe" stroke-width="3"/>` +
      Array.from({ length: 12 }, (_, i) => {
        const a = (i * 30 * Math.PI) / 180,
          r0 = i % 3 ? 23 : 20;
        return `<path d="M${n(r0 * Math.sin(a))} ${n(-r0 * Math.cos(a))}L${n(25 * Math.sin(a))} ${n(-25 * Math.cos(a))}" stroke="${i % 3 ? '#c7d2fe' : '#a5b4fc'}" stroke-width="${i % 3 ? 1.6 : 2.6}" stroke-linecap="round"/>`;
      }).join('') +
      `<path d="M0 0V-17" stroke="#1e1b4b" stroke-width="3.5" stroke-linecap="round"/><path d="M0 0l12 6" stroke="#7c3aed" stroke-width="3" stroke-linecap="round"/><circle r="3" fill="#7c3aed"/>`,
  );
const checklist = (done = 3) =>
  D(
    `<rect width="56" height="74" rx="7" fill="url(#paper)"/><rect x="16" y="-5" width="24" height="10" rx="4" fill="url(#ink)"/>` +
      [0, 1, 2, 3]
        .map((i) => {
          const y = 14 + i * 14,
            ok = i < done;
          return (
            `<rect x="8" y="${y}" width="10" height="10" rx="2.5" fill="${ok ? '#10b981' : '#e0e7ff'}"/>` +
            (ok
              ? `<path d="M10.5 ${y + 5}l2.3 2.3 4-4.6" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
              : '') +
            `<rect x="23" y="${y + 3}" width="${i % 2 ? 20 : 26}" height="4" rx="2" fill="#c7d2fe"/>`
          );
        })
        .join(''),
  );
const gradCap = () =>
  D(
    `<path d="M-20 6v12c0 6 9 10 20 10s20-4 20-10V6L0 14z" fill="#334155"/><path d="M0-14L36 0 0 14-36 0z" fill="url(#ink)"/>` +
      `<path d="M0 0l28 4v16" stroke="#fbbf24" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="28" cy="22" r="3.5" fill="#fbbf24"/><circle r="2.5" fill="#fbbf24"/>`,
  );
const trophy = () =>
  D(
    `<path d="M-22-70h-10a10 10 0 0 0 0 20c4 0 8-1 10-3M22-70h10a10 10 0 0 1 0 20c-4 0-8-1-10-3" stroke="#f59e0b" stroke-width="5" fill="none" stroke-linecap="round"/>` +
      `<path d="M-24-76h48v14c0 18-11 28-24 28s-24-10-24-28z" fill="url(#gold)"/><rect x="-5" y="-35" width="10" height="14" fill="#f59e0b"/>` +
      `<rect x="-20" y="-22" width="40" height="8" rx="3" fill="#b45309"/><rect x="-26" y="-14" width="52" height="12" rx="4" fill="url(#ink)"/><rect x="-10" y="-11" width="20" height="5" rx="1.5" fill="#fbbf24"/>` +
      `<path d="M-15-70v8c0 6 2 11 5 14" stroke="#fff" stroke-opacity=".65" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      T(2, -57, 1, star5(8, '#fff')),
  );
const cloche = () =>
  D(
    `<ellipse cy="-4" rx="40" ry="6" fill="url(#paper)"/><path d="M-32-8a32 30 0 0 1 64 0z" fill="url(#silver)"/><rect x="-34" y="-10" width="68" height="4" rx="2" fill="#94a3b8"/>` +
      `<circle cy="-42" r="5" fill="#94a3b8"/><path d="M-20-16a24 24 0 0 1 12-17" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  );
const magnifier = () =>
  D(
    `<path d="M14 14l16 16" stroke="#334155" stroke-width="8" stroke-linecap="round"/><circle r="18" fill="url(#glass)" stroke="#fff" stroke-width="5"/>` +
      `<path d="M-9-6a10 10 0 0 1 6-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  );
const flask = () =>
  D(
    `<path d="M-8-80h16v24l24 44c3 6-1 12-8 12h-48c-7 0-11-6-8-12l24-44z" fill="url(#glass)" stroke="#fff" stroke-width="2.5" stroke-opacity=".9"/>` +
      `<path d="M-20-34h40l12 22c3 6-1 12-8 12h-48c-7 0-11-6-8-12z" fill="url(#mint)"/>` +
      `<rect x="-12" y="-86" width="24" height="7" rx="3.5" fill="#fff"/>` +
      `<circle cx="-8" cy="-18" r="4" fill="#fff" opacity=".6"/><circle cx="6" cy="-24" r="2.6" fill="#fff" opacity=".6"/><circle cx="10" cy="-12" r="3" fill="#fff" opacity=".55"/>`,
  );
const plane = () =>
  D(
    `<path d="M24 0c0-3-3-4-6-4H6L-6-20h-6l6 16h-8l-5-6h-5l3 10-3 10h5l5-6h8l-6 16h6L6 4h12c3 0 6-1 6-4z" fill="#fff"/>`,
  );
const pin = () =>
  D(
    `<path d="M0 0c-8-12-14-20-14-28a14 14 0 0 1 28 0c0 8-6 16-14 28z" fill="url(#rose)"/><circle cy="-28" r="5" fill="#fff"/>`,
  );
const avatar = (color) =>
  D(
    `<circle r="12" fill="url(#paper)"/><circle cy="-3" r="4.2" fill="${color}"/><path d="M-7 7a7 6 0 0 1 14 0z" fill="${color}"/>`,
  );
const canvasBoard = () => {
  const p = ['#ede9fe', '#e0f2fe', '#ffedd5', '#d1fae5', '#ffe4e6'],
    d = ['#a78bfa', '#38bdf8', '#fb923c', '#34d399', '#fb7185'];
  let t = '';
  for (let c = 0; c < 5; c++) {
    const x = n(8 + c * 19);
    if (c === 1 || c === 3)
      t +=
        `<rect x="${x}" y="8" width="17" height="18" rx="3" fill="${p[c]}"/><rect x="${x}" y="28" width="17" height="18" rx="3" fill="${p[c]}"/>` +
        `<rect x="${n(+x + 4)}" y="13" width="9" height="3" rx="1.5" fill="${d[c]}"/><rect x="${n(+x + 4)}" y="33" width="9" height="3" rx="1.5" fill="${d[c]}"/>`;
    else
      t += `<rect x="${x}" y="8" width="17" height="38" rx="3" fill="${p[c]}"/><rect x="${n(+x + 4)}" y="14" width="9" height="3" rx="1.5" fill="${d[c]}"/><rect x="${n(+x + 4)}" y="20" width="6" height="3" rx="1.5" fill="${d[c]}"/>`;
  }
  return D(
    `<rect width="110" height="74" rx="8" fill="url(#paper)"/>` +
      t +
      `<rect x="8" y="49" width="46" height="17" rx="3" fill="#fef3c7"/><rect x="56" y="49" width="46" height="17" rx="3" fill="#d1fae5"/>` +
      `<rect x="13" y="55" width="20" height="3" rx="1.5" fill="#f59e0b"/><rect x="61" y="55" width="20" height="3" rx="1.5" fill="#10b981"/>`,
  );
};

// ---------- sahnalar (240 x 150) ----------
const scenes = {
  // Tadbirkorlik tafakkuri va biznes imkoniyatlar: g'oya (chiroq) va yuqoriga olib boruvchi zinapoya, bayroq
  m1: () =>
    ground(140, 142, 92) +
    `<path d="M72 46Q122 6 170 24" stroke="#fff" stroke-width="2.5" stroke-dasharray="2 7" stroke-linecap="round" fill="none" opacity=".85"/>` +
    D(
      `<rect x="88" y="112" width="34" height="30" rx="5" fill="url(#paper)"/><rect x="122" y="90" width="34" height="52" rx="5" fill="url(#paper)"/><rect x="156" y="68" width="34" height="74" rx="5" fill="url(#paper)"/>` +
        `<rect x="88" y="112" width="34" height="7" rx="3" fill="#c4b5fd"/><rect x="122" y="90" width="34" height="7" rx="3" fill="#7dd3fc"/><rect x="156" y="68" width="34" height="7" rx="3" fill="#6ee7b7"/>`,
    ) +
    D(
      `<rect x="171" y="22" width="4" height="48" rx="2" fill="#f8fafc"/><path d="M175 24h30l-8 10 8 10h-30z" fill="url(#coral)"/><circle cx="173" cy="21" r="3.5" fill="url(#gold)"/>`,
    ) +
    T(50, 116, 0.95, bulb()) +
    sparkle(86, 38, 0.8) +
    sparkle(216, 62, 0.6) +
    sparkle(128, 60, 0.5),
  // Mijoz muammosi asosida biznes g'oya: mijoz, savol, lupa va g'oya
  m2: () =>
    ground(124, 142, 96) +
    T(68, 142, 1.15, person('url(#sky)')) +
    speech(88, 14, 50, 38, '#fff', '?', '#e11d48', 28) +
    `<path d="M146 30Q178 26 184 54" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="3 6" stroke-linecap="round" marker-end="url(#aw)"/>` +
    T(132, 116, 0.7, magnifier()) +
    T(190, 140, 0.88, bulb()) +
    sparkle(30, 44, 0.7) +
    sparkle(222, 30, 0.55),
  // Mahsulotni kam xarajat bilan sinash (moliya va kredit): kolba, tangalar, karta
  m3: () =>
    ground(124, 142, 96) +
    T(58, 106, 1, card(), -14) +
    T(126, 140, 1.05, flask()) +
    T(192, 140, 1, coinStack(4)) +
    T(170, 44, 1, badge(13, 'url(#mint)', check(0.75, '#fff', 3.2))) +
    sparkle(92, 44, 0.65) +
    sparkle(220, 72, 0.5),
  // Biznesni qonuniy rasmiylashtirish: davlat binosi, guvohnoma va muhr
  m4: () =>
    ground(122, 142, 92) +
    T(100, 140, 1.05, building()) +
    T(150, 66, 1, doc(62, 74, 4, '#a5b4fc', T(46, 58, 0.85, seal())), 8) +
    T(214, 62, 0.85, pen(), 32) +
    sparkle(40, 50, 0.7) +
    sparkle(218, 128, 0.5),
  // Soliqlar va hujjatlar: hujjatlar, foiz belgisi, kalkulyator, chek
  m5: () =>
    ground(122, 142, 96) +
    T(26, 62, 0.92, ticket(), -8) +
    T(80, 40, 1, doc(62, 84, 6, '#c7d2fe'), -6) +
    T(96, 50, 1, doc(62, 84, 6, '#a5b4fc')) +
    T(160, 58, 1, percent(16)) +
    T(196, 142, 1.05, calculator()) +
    sparkle(214, 30, 0.6),
  // Biznes-model qanday ishlaydi: model kanvasi va bir-biriga ulangan tishli g'ildiraklar
  m6: () =>
    ground(120, 142, 96) +
    T(34, 22, 1.25, canvasBoard()) +
    T(190, 114, 1, gear(22, 9, 'url(#gold)')) +
    T(219, 84, 1, gear(14, 8, 'url(#mint)')) +
    sparkle(206, 30, 0.6) +
    sparkle(22, 128, 0.5),
  // CRM nima?: mijozlar ro'yxati ekrani va unga ulangan mijozlar
  m7: () =>
    ground(124, 142, 94) +
    `<g stroke="#fff" stroke-width="2" stroke-dasharray="2 5" stroke-linecap="round" fill="none" opacity=".8"><path d="M40 48L82 74M206 40L164 70M214 106L178 104M32 110L70 106"/></g>` +
    T(
      124,
      140,
      1.15,
      laptop(
        ['#a78bfa', '#38bdf8', '#fb923c']
          .map(
            (c, i) =>
              `<circle cx="-33" cy="${-57 + i * 14}" r="5" fill="${c}"/><rect x="-24" y="${-60 + i * 14}" width="34" height="3.5" rx="1.75" fill="#cbd5e1"/><rect x="-24" y="${-54.5 + i * 14}" width="22" height="3" rx="1.5" fill="#e2e8f0"/><rect x="22" y="${-60 + i * 14}" width="14" height="7" rx="3.5" fill="${['#d1fae5', '#fef3c7', '#ffe4e6'][i]}"/>`,
          )
          .join(''),
      ),
    ) +
    T(40, 48, 1, avatar('#38bdf8')) +
    T(206, 40, 1, avatar('#fb923c')) +
    T(214, 106, 1, avatar('#10b981')) +
    T(32, 110, 1, avatar('#f59e0b')) +
    T(124, 22, 1, badge(12, 'url(#rose)', T(0, 1, 0.55, heart('#fff')))),
  // Mahsulotni reklama qilish va mijozga yetkazish: karnay, yuk mashinasi, quti
  m8: () =>
    ground(136, 142, 96) +
    T(58, 66, 1.05, megaphone(), -12) +
    `<path d="M96 104H78M98 116H72M94 128H78" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".75"/>` +
    T(160, 140, 1, truck()) +
    T(36, 140, 0.8, parcel()) +
    T(140, 70, 0.55, parcel()) +
    sparkle(116, 30, 0.6),
  // Biznes g'oyani taqdim etish: taqdimot doskasi, mikrofon, raketa
  m9: () =>
    ground(120, 142, 96) +
    `<path d="M168 134Q176 104 192 80" stroke="#fff" stroke-width="2.5" stroke-dasharray="2 6" stroke-linecap="round" fill="none" opacity=".8"/>` +
    T(120, 142, 1, easel()) +
    T(42, 142, 0.9, mic()) +
    T(200, 56, 0.82, rocket(), 30) +
    sparkle(30, 34, 0.6) +
    sparkle(222, 116, 0.55),
  // Savdo jarayonini tashkil etish va mijozlar bilan ishlash: do'kon, savat, mijoz mamnunligi
  m10: () =>
    ground(122, 142, 98) +
    T(108, 140, 1.08, store()) +
    T(196, 140, 0.9, cart()) +
    speech(16, 20, 40, 30, '#fff', '', '') +
    T(36, 35, 0.75, heart('#e11d48')) +
    sparkle(206, 34, 0.6),
  // Mahsulot narxini shakllantirish: tarozi (mahsulot va pul) va narx yorlig'i
  m11: () =>
    ground(116, 142, 92) +
    T(106, 140, 1.12, scales()) +
    T(188, 46, 1, tag(), 22) +
    sparkle(30, 40, 0.65) +
    sparkle(222, 104, 0.5),
  // Pul oqimini rejalashtirish: hamyon, kirim (yashil) va chiqim (to'q sariq)
  m12: () =>
    ground(120, 142, 92) +
    `<path d="M34 64Q58 36 84 70" stroke="#10b981" stroke-width="5" fill="none" stroke-linecap="round" marker-end="url(#am)"/>` +
    `<path d="M160 70Q186 36 210 62" stroke="#f97316" stroke-width="5" fill="none" stroke-linecap="round" marker-end="url(#ac)"/>` +
    T(32, 142, 0.75, coinStack(4)) +
    T(120, 100, 1.2, wallet()) +
    T(
      214,
      98,
      1,
      D(
        `<circle r="9" fill="url(#gold)"/><circle r="5.5" fill="none" stroke="#fef3c7" stroke-width="1.5"/>`,
      ),
    ) +
    T(
      200,
      124,
      0.8,
      D(
        `<circle r="9" fill="url(#gold)"/><circle r="5.5" fill="none" stroke="#fef3c7" stroke-width="1.5"/>`,
      ),
    ) +
    T(
      56,
      24,
      1,
      badge(
        11,
        'url(#mint)',
        `<path d="M-5 0h10M0-5v10" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
      ),
    ) +
    T(
      188,
      24,
      1,
      badge(
        11,
        'url(#coral)',
        `<path d="M-5 0h10" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
      ),
    ),
  // Foyda va zarar tahlili: diagramma, o'sish va pasayish belgilari
  m13: () =>
    ground(122, 142, 94) +
    T(58, 36, 1.3, barsCard([0.32, 0.52, 0.42, 0.8])) +
    T(
      200,
      46,
      1,
      badge(
        15,
        'url(#mint)',
        `<path d="M0 8V-8M-7-1l7-7 7 7" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
      ),
    ) +
    T(
      38,
      110,
      1,
      badge(
        15,
        'url(#coral)',
        `<path d="M0-8V8M-7 1l7 7 7-7" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,
      ),
    ) +
    sparkle(214, 112, 0.6),
  // Biznes-reja va tashqi bozor: reja hujjati, globus, kema va samolyot
  m14: () =>
    ground(134, 142, 98) +
    T(
      22,
      46,
      0.95,
      doc(
        62,
        80,
        3,
        '#a5b4fc',
        `<path d="M12 58q10-14 22-6t18-10" stroke="#f43f5e" stroke-width="2" stroke-dasharray="3 3" fill="none" stroke-linecap="round"/>` +
          T(50, 44, 0.45, pin()),
      ),
    ) +
    `<ellipse cx="154" cy="70" rx="66" ry="22" transform="rotate(-16 154 70)" stroke="#fff" stroke-width="2" stroke-dasharray="3 6" fill="none" opacity=".8"/>` +
    T(154, 70, 1, globe()) +
    T(212, 44, 0.62, plane(), -24) +
    T(160, 140, 0.85, ship()),
  // Jamoa, xodimlarni boshqarish va xavflar: jamoa, himoya qalqoni, ogohlantirish
  m15: () =>
    ground(120, 142, 98) +
    T(80, 142, 0.88, person('url(#coral)', '#f3c9a5', '#1f2937')) +
    T(160, 142, 0.88, person('url(#mint)', '#f8d4b4', '#7c2d12')) +
    T(120, 142, 1.08, person('url(#violet)')) +
    T(200, 92, 0.9, shield()) +
    T(42, 54, 0.75, warning()) +
    sparkle(220, 30, 0.55),
  // 🍽️ Kasbiy etika va xizmat sikli: ofitsiant, xizmat aylanasi, qo'ng'iroqcha
  r1: () =>
    ground(120, 142, 94) +
    T(108, 78, 1, cycle(56, 4)) +
    T(100, 142, 1.12, waiter()) +
    T(198, 140, 0.9, bell()) +
    sparkle(30, 40, 0.65),
  // Sanitariya va xavfsiz xizmat: sovun, pufakchalar, himoya
  r2: () =>
    ground(116, 142, 90) +
    T(98, 142, 1.15, soap()) +
    bubble(152, 92, 14) +
    bubble(170, 58, 10) +
    bubble(146, 36, 7) +
    bubble(54, 62, 9) +
    bubble(40, 104, 6) +
    T(196, 112, 0.72, shield()) +
    sparkle(206, 34, 0.7) +
    sparkle(30, 30, 0.5),
  // Stol servirovkasi va taom uzatish: likopcha, vilka-pichoq, qadah
  r3: () =>
    `<rect x="40" y="32" width="160" height="108" rx="18" fill="#fff" opacity=".16"/>` +
    T(110, 86, 1, plateSet()) +
    T(194, 132, 0.9, wineGlass()) +
    sparkle(30, 38, 0.6) +
    sparkle(212, 30, 0.5),
  // Xorijiy mehmon bilan muloqot: globus va turli tillardagi salomlar
  r4: () =>
    ground(120, 142, 70) +
    T(120, 88, 1.05, globe()) +
    speech(18, 26, 56, 26, 'url(#sky)', 'Hello', '#fff') +
    speech(162, 22, 58, 26, 'url(#mint)', 'Salom', '#fff') +
    speech(10, 98, 68, 26, '#fff', 'Bonjour', '#7c3aed') +
    speech(164, 100, 66, 26, 'url(#rose)', 'Привет', '#fff'),
  // Menyu va allergenlar bilan ishlash: menyu, yeryong'oq va bug'doy belgilari
  r5: () =>
    ground(118, 142, 92) +
    T(74, 30, 1.12, menu()) +
    T(184, 54, 1, badge(20, 'url(#paper)', peanut())) +
    T(188, 110, 1, badge(20, 'url(#paper)', wheat())) +
    T(202, 38, 0.42, warning()) +
    T(206, 94, 0.42, warning()) +
    sparkle(36, 46, 0.6),
  // Xalqaro mezonlar va xizmat uslublari: medal, baho yulduzlari, taom
  r6: () =>
    ground(120, 142, 94) +
    T(120, 70, 1.15, medal()) +
    [80, 100, 120, 140, 160].map((x) => T(x, 124, 1, D(star5(8.5, 'url(#gold)')))).join('') +
    T(40, 140, 0.62, cloche()) +
    T(204, 138, 0.62, coffee()) +
    T(206, 36, 0.36, globe()) +
    sparkle(36, 36, 0.6),
  // Buyurtma va zal bilan oshxona hamkorligi: buyurtma cheki, oshpaz qalpog'i
  r7: () =>
    ground(120, 142, 94) +
    T(30, 30, 1.15, ticket('#7c3aed')) +
    `<path d="M104 70Q132 44 158 66" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="3 6" stroke-linecap="round" marker-end="url(#aw)"/>` +
    `<path d="M158 118Q132 140 106 124" stroke="#fff" stroke-width="3" fill="none" stroke-dasharray="3 6" stroke-linecap="round" marker-end="url(#aw)" opacity=".7"/>` +
    T(186, 112, 1.1, chefHat()) +
    T(132, 92, 0.55, bell()) +
    sparkle(218, 36, 0.6),
  // Tavsiya berish va to'lovni rasmiylashtirish: qahva, to'lov terminali, chek
  r8: () =>
    ground(122, 142, 96) +
    T(52, 140, 1, coffee()) +
    T(128, 140, 0.95, pos()) +
    T(166, 52, 0.9, ticket('#10b981'), 10) +
    sparkle(30, 40, 0.6) +
    sparkle(220, 132, 0.5),
  // Shikoyat va inklyuziv xizmat: mehmon, mehr bilan javob, imkoniyati cheklanganlar belgisi
  r9: () =>
    ground(120, 142, 94) +
    T(62, 142, 1.05, person('url(#rose)', '#f8d4b4', '#4a2c17')) +
    speech(92, 22, 60, 44, '#fff', '', '') +
    T(122, 44, 1, heart('#e11d48')) +
    T(188, 98, 1.2, access()) +
    sparkle(214, 36, 0.65) +
    sparkle(34, 34, 0.5),
  // To'liq smena bo'yicha amaliy mashq: soat va aylanish, bajarilgan ishlar ro'yxati
  r10: () =>
    ground(124, 142, 94) +
    T(104, 80, 1, cycle(52, 4)) +
    T(104, 80, 1.22, clock()) +
    T(166, 58, 1.05, checklist(3)) +
    T(32, 44, 1, D(star5(11, 'url(#gold)'))) +
    sparkle(36, 124, 0.5),
  // Yakuniy nazariy imtihon: test varag'i, qalam, bitiruvchi qalpog'i
  r11: () =>
    ground(118, 142, 92) +
    T(
      64,
      28,
      1.12,
      doc(
        64,
        86,
        0,
        '',
        `<text x="12" y="28" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="20" fill="#e11d48">A+</text>` +
          [0, 1, 2]
            .map(
              (i) =>
                `<path d="M12 ${44 + i * 13}l3 3 6-6" stroke="#10b981" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="26" y="${42 + i * 13}" width="${i === 1 ? 20 : 26}" height="4" rx="2" fill="#c7d2fe"/>`,
            )
            .join(''),
      ),
    ) +
    T(160, 96, 1, pen(), 34) +
    T(188, 50, 1, gradCap()) +
    sparkle(34, 44, 0.6),
  // Yakuniy amaliy imtihon: kubok, taom, yulduzlar
  r12: () =>
    ground(120, 142, 94) +
    T(122, 140, 1.2, trophy()) +
    T(44, 140, 0.7, cloche()) +
    T(196, 60, 1, D(star5(12, 'url(#gold)'))) +
    T(212, 104, 1, D(star5(8, 'url(#gold)'))) +
    `<g opacity=".9"><rect x="70" y="30" width="6" height="3" rx="1" fill="#fde047" transform="rotate(30 73 31)"/><rect x="176" y="26" width="6" height="3" rx="1" fill="#f9a8d4" transform="rotate(-20 179 27)"/><rect x="58" y="60" width="5" height="3" rx="1" fill="#7dd3fc" transform="rotate(60 60 61)"/><rect x="170" y="120" width="6" height="3" rx="1" fill="#86efac" transform="rotate(-40 173 121)"/></g>` +
    sparkle(96, 26, 0.6),
};

fs.mkdirSync(out, { recursive: true });
for (const [id, draw] of Object.entries(scenes)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150">${DEFS}${draw()}</svg>\n`;
  fs.writeFileSync(path.join(out, id + '.svg'), svg);
}
console.log('covers:', Object.keys(scenes).length, '→', path.relative(process.cwd(), out));
