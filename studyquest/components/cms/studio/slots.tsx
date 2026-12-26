'use client';
import { useState, type ReactNode } from 'react';
import { ImageIcon, MousePointerClick } from 'lucide-react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { themeOf, topicCover } from '../../topic-art';
import { useImageGroups, type ImageSection } from '../../backoffice/site-images';
import { emojiArt } from '@/lib/emoji-art';
import {
  BRAND_SLOTS,
  HERO_KINDS,
  courseSlot,
  coverSlot,
  heroSlot,
  pathSlot,
  slotOf,
  visualSlot,
} from '@/lib/cms/slots';
import { TEXTS, PAGES, defaultText } from '@/lib/cms/registry';
import { ANY, type ImageValue } from '@/lib/cms/types';
import { shownImage, shownText, useDesk } from '../desk';
import { startEditor } from '../editor-switch';
import { Badge, DesignSelect } from './bits';
import { ImageSheet } from './image-form';
import { TextSheet } from './text-form';

/* 🖼 Rasm joylari: logotip va brend, kurs va mavzu muqovalari, saytdagi qolgan rasmlar. Har joy mustaqil. */
export type SlotRow = { key: string; title: string; src?: string; icon?: string; info?: ReactNode };

export function SlotGrid({ rows, design }: { rows: SlotRow[]; design: string }) {
  const desk = useDesk();
  const [open, setOpen] = useState<SlotRow | null>(null);
  return (
    <>
      <ul className="st-grid">
        {rows.map((r) => {
          const s = shownImage(desk, r.key, design);
          const v = (s.draft?.value as ImageValue | null | undefined) || s.live;
          const src = v?.small || v?.src || r.src;
          return (
            <li key={r.key}>
              <button
                type="button"
                className={r.key === 'brand.logo.dark' ? 'is-dark' : undefined}
                onClick={() => setOpen(r)}
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="st-grid-empty" aria-hidden="true">
                    {r.icon || <ImageIcon size={26} />}
                  </span>
                )}
                <b>{r.title}</b>
                <small>
                  {s.draft ? (
                    <Badge tone="draft">Qoralama</Badge>
                  ) : s.live ? (
                    <Badge tone="live">Almashtirilgan</Badge>
                  ) : (
                    r.info || slotOf(r.key)?.size
                  )}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
      {open && (
        <ImageSheet
          slot={open.key}
          design={design}
          title={open.title}
          fallback={open.src}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

/** Sayt nomi va qisqa tavsifi — matnlar ro'yxatidagi «brand» sahifasi. */
function BrandTexts({ design }: { design: string }) {
  const desk = useDesk();
  const [edit, setEdit] = useState('');
  const list = TEXTS.filter((d) => d.p === 'brand');
  return (
    <>
      <ul className="st-list">
        {list.map((d) => {
          const s = shownText(desk, d.key, 'uz', design);
          return (
            <li key={d.key}>
              <button type="button" className="st-row" onClick={() => setEdit(d.key)}>
                <span className="st-row-main">
                  <small>{d.s}</small>
                  <b>{s.live}</b>
                  {s.live !== s.base && <s>{defaultText(d, 'uz')}</s>}
                </span>
                {s.draft && <Badge tone="draft">Qoralama</Badge>}
              </button>
            </li>
          );
        })}
      </ul>
      {edit && <TextSheet target={{ key: edit, lang: 'uz', design }} onClose={() => setEdit('')} />}
    </>
  );
}
const group = (s: string) =>
  BRAND_SLOTS.filter((x) => x.s === s).map((x) => ({ key: x.key, title: x.name, src: x.src }));
export function Brand() {
  const [design, setDesign] = useState(ANY);
  return (
    <>
      <div className="bo-card">
        <DesignSelect value={design} onChange={setDesign} />
        <p className="bo-hint">
          Logotip almashsa ham uning havolasi va menyu ishlashi o‘zgarmaydi. Brauzer belgisi va
          telefon ilovasi belgisi har nashrda yangi manzil oladi — eski rasm keshda qolib ketmaydi
          (telefonga o‘rnatilgan ilovada belgi bir necha kunda yangilanishi mumkin).
        </p>
      </div>
      <section className="bo-card">
        <h3>Logotiplar</h3>
        <SlotGrid rows={group('Logotiplar')} design={design} />
      </section>
      <section className="bo-card">
        <h3>Brauzer va ilova belgilari</h3>
        <SlotGrid rows={group('Belgilar')} design={ANY} />
      </section>
      <section className="bo-card">
        <h3>Sayt nomi va tavsifi</h3>
        <BrandTexts design={ANY} />
      </section>
      <section className="bo-card">
        <h3>Banner, kirish sahifasi va fon</h3>
        <SlotGrid
          rows={[...group('Banner'), ...group('Kirish oynasi'), ...group('Fon')]}
          design={design}
        />
      </section>
      <section className="bo-card">
        <h3>Arena o‘yinlari muqovasi</h3>
        <SlotGrid rows={group('Arena muqovalari')} design={design} />
      </section>
      <section className="bo-card">
        <h3>Bosh sahifa illustratsiyasi</h3>
        <p className="bo-hint">
          Qaysi rasm ko‘rinishini foydalanuvchining o‘zi tanlaydi (rasmga ikki marta bosadi). Bu
          yerda har variant alohida almashtiriladi, tanlovlar o‘zgarmaydi. Profil avatari — alohida
          bo‘limda.
        </p>
        <SlotGrid
          rows={HERO_KINDS.map((h) => ({ key: heroSlot(h), title: slotOf(heroSlot(h))!.name }))}
          design={design}
        />
      </section>
    </>
  );
}

export function Covers() {
  const { data } = useApp();
  const [design, setDesign] = useState(ANY);
  const courses = data?.courses || [];
  const [id, setId] = useState('');
  const course = courses.find((c) => c.id === id) || courses[0];
  const lessons = (data?.lessons || [])
    .filter((l) => l.courseId === course?.id)
    .sort((a, b) => a.order - b.order);
  if (!course)
    return <p className="empty-state">Kurslar ro‘yxati yuklanmadi. Sahifani yangilang.</p>;
  return (
    <>
      <div className="bo-card st-filters">
        <label className="ad-field">
          Kurs
          <select value={course.id} onChange={(e) => setId(e.target.value)}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </label>
        <DesignSelect value={design} onChange={setDesign} />
      </div>
      <section className="bo-card">
        <h3>Kurs muqovasi</h3>
        <SlotGrid rows={[{ key: courseSlot(course.id), title: course.title }]} design={design} />
      </section>
      <section className="bo-card">
        <h3>Mavzu muqovalari ({lessons.length})</h3>
        <SlotGrid
          rows={lessons.map((l) => ({
            key: coverSlot(course.id, l.id),
            title: `${l.order + 1}. ${l.title}`,
            src: topicCover(l.id) || undefined,
            icon: themeOf(l.id, course.id).emoji[0],
          }))}
          design={design}
        />
      </section>
    </>
  );
}

const keyOf = (k: string) => visualSlot(k) || pathSlot(k);
/** Saytdagi qolgan rasmlar (belgilar, xizmatlar, kutubxona, arena) — avvalgi «Rasmlar va stikerlar» ro'yxati. */
export function SitePictures({ openSection }: { openSection?: (s: ImageSection) => void }) {
  const groups = useImageGroups();
  const [design, setDesign] = useState(ANY);
  const [n, setN] = useState(0);
  // logotiplar va mavzu muqovalari o'z bo'limlarida
  const list = groups.filter((g) => !g.items.some((x) => x.key === '/unistay-wordmark.svg'));
  const g = list[Math.min(n, list.length - 1)];
  const others: [ImageSection, string][] = [
    ['avatars', 'Avatar rasmlari'],
    ['news', 'E’lon rasmlari'],
    ['promo', 'Reklama rasmlari'],
    ['library', 'Kitob muqovalari'],
    ['push', 'Bildirishnoma rasmlari'],
    ['video', 'Mavzu videolari'],
  ];
  return (
    <>
      <div className="bo-card">
        <p className="bo-hint">
          Eng oson yo‘li — sahifaning o‘zida rasm ustiga bosish.{' '}
          <Button size="sm" variant="secondary" onClick={() => startEditor()}>
            <MousePointerClick size={15} />
            Saytni tahrirlash
          </Button>
        </p>
        <div className="st-filters">
          <label className="ad-field">
            Guruh
            <select value={n} onChange={(e) => setN(+e.target.value)}>
              {list.map((x, i) => (
                <option key={x.name} value={i}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
          <DesignSelect value={design} onChange={setDesign} />
        </div>
      </div>
      <section className="bo-card">
        <h3>{g.name}</h3>
        <SlotGrid
          rows={g.items
            .filter((x) => keyOf(x.key))
            .map((x) => ({
              key: keyOf(x.key),
              title: x.label,
              src: x.shown || (x.icon ? emojiArt(x.icon, x.key) : x.key) || undefined,
              icon: x.icon,
            }))}
          design={design}
        />
      </section>
      {openSection && (
        <section className="bo-card">
          <h3>O‘z bo‘limida boshqariladigan rasmlar</h3>
          <div className="ad-actions">
            {others.map(([id, name]) => (
              <Button key={id} size="sm" variant="outline" onClick={() => openSection(id)}>
                {name}
              </Button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

/** «Sahifalarni tahrirlash»: sahifani tanlash va uni vizual muharrirda ochish. */
export function Pages({ onTexts }: { onTexts: (page: string) => void }) {
  const desk = useDesk();
  const count = new Map<string, number>();
  for (const d of TEXTS) count.set(d.p, (count.get(d.p) || 0) + 1);
  const drafts = new Map<string, number>();
  for (const d of desk.drafts.values()) {
    const p =
      d.kind === 'text'
        ? TEXTS.find((x) => x.key === d.key)?.p
        : d.kind === 'image'
          ? slotOf(d.key)?.p
          : 'home';
    if (p) drafts.set(p, (drafts.get(p) || 0) + 1);
  }
  return (
    <>
      <p className="bo-hint">
        Sahifani oching, o‘zgartirmoqchi bo‘lgan yozuv yoki rasm ustiga bosing. Nashr qilinmaguncha
        o‘zgarishni faqat siz ko‘rasiz.
      </p>
      <ul className="st-pages">
        {Object.entries(PAGES).map(([id, [name, hash]]) => (
          <li key={id}>
            <b>{name}</b>
            <small>
              {count.get(id) || 0} ta yozuv
              {drafts.has(id) && ` · ${drafts.get(id)} ta qoralama`}
            </small>
            <span className="ad-actions">
              <Button size="sm" onClick={() => startEditor({ hash })}>
                <MousePointerClick size={15} />
                Sahifada tahrirlash
              </Button>
              <Button size="sm" variant="outline" onClick={() => onTexts(id)}>
                Yozuvlari
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
