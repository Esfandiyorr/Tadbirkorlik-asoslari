'use client';
import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BookImage,
  CalendarClock,
  ChevronDown,
  FileClock,
  Home,
  ImageIcon,
  Images,
  LayoutTemplate,
  LifeBuoy,
  MousePointerClick,
  Palette,
  PencilLine,
  Plus,
  Send,
  Type,
} from 'lucide-react';
import './studio.css';
import { Button } from '../../ui/button';
import { LoadFail, timeText } from '../../admin/kit';
import { IllustrationAdmin } from '../../backoffice/illustration-admin';
import type { ImageSection } from '../../backoffice/site-images';
import { DeskProvider, useDesk } from '../desk';
import { startEditor } from '../editor-switch';
import { Badge } from './bits';
import { Drafts, summaryOf } from './drafts';
import { HistoryLog } from './history';
import { MediaLibrary } from './media';
import { Plans } from './plans';
import { Restore } from './restore';
import { Brand, Covers, Pages, SitePictures } from './slots';
import { Texts } from './texts';
import { NewTheme, Themes } from './themes';

/* 🎨 «Dizayn va kontent» (UniStay Design Studio). Birinchi ekranda faqat to'rtta amal; qolgan bo'limlar —
   «Studiyaning hamma bo'limlari» ichida. Shu fayl va uning ichidagilar faqat vakolatli xodim ochganda yuklanadi. */
const PARTS = [
  { id: 'umumiy', name: 'Umumiy ko‘rinish', note: 'Asosiy amallar va holat', icon: Home },
  { id: 'matnlar', name: 'Sayt matnlari', note: 'Har bir yozuv, uch tilda', icon: Type },
  {
    id: 'rasmlar',
    name: 'Rasmlar kutubxonasi',
    note: 'Yuklash, kesish, almashtirish',
    icon: Images,
  },
  {
    id: 'brend',
    name: 'Logotip va brend',
    note: 'Logotip, sayt nomi, Arena muqovalari',
    icon: BadgeCheck,
  },
  { id: 'muqovalar', name: 'Kurs muqovalari', note: 'Kurs va mavzu rasmlari', icon: BookImage },
  {
    id: 'sahifalar',
    name: 'Sahifalarni tahrirlash',
    note: 'Sahifaning o‘zida bosib',
    icon: LayoutTemplate,
  },
  {
    id: 'dizaynlar',
    name: 'Dizaynlar kutubxonasi',
    note: 'Standart, Daftar va yangilari',
    icon: Palette,
  },
  { id: 'yangi', name: 'Yangi dizayn yaratish', note: 'Nusxadan yoki fayldan', icon: Plus },
  { id: 'qoralamalar', name: 'Qoralamalar', note: 'Hali nashr qilinmaganlar', icon: PencilLine },
  {
    id: 'rejalar',
    name: 'Rejalashtirilgan o‘zgarishlar',
    note: 'Bayram va mavsum ko‘rinishi',
    icon: CalendarClock,
  },
  { id: 'tarix', name: 'O‘zgarishlar tarixi', note: 'Kim, qachon, nimani', icon: FileClock },
  {
    id: 'tiklash',
    name: 'Tiklash va zaxira',
    note: 'Xavfsiz ko‘rinish, vakolatlar',
    icon: LifeBuoy,
  },
] as const;
type Part = (typeof PARTS)[number]['id'];
type Where = { part: Part; page?: string; design?: string; from?: string };
const KEEP = 'sq-studio';
const read = (): Where => {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEEP) || 'null') as Where | null;
    if (v && PARTS.some((p) => p.id === v.part)) return v;
  } catch {}
  return { part: 'umumiy' };
};

export function Studio({
  openSection,
}: {
  /** administrator bo'limlariga o'tish (avatar, e'lon, zaxira…) — boshqa xodimda yo'q */
  openSection?: (s: ImageSection | 'backup') => void;
}) {
  return (
    <DeskProvider>
      <Inside openSection={openSection} />
    </DeskProvider>
  );
}
function Inside({ openSection }: { openSection?: (s: ImageSection | 'backup') => void }) {
  const desk = useDesk();
  const [at, setAt] = useState<Where>(read);
  const go = (w: Where) => {
    setAt(w);
    try {
      sessionStorage.setItem(KEEP, JSON.stringify(w));
    } catch {}
  };
  // bo'lim almashganda yuqoridan boshlanadi
  const [moved, setMoved] = useState(0);
  const open = (w: Where) => {
    go(w);
    setMoved((n) => n + 1);
  };
  useEffect(() => {
    if (moved) document.querySelector('.studio')?.scrollIntoView({ block: 'start' });
  }, [moved]);
  if (!desk.state)
    return desk.error ? (
      <LoadFail
        detail={desk.error.message}
        retry={() => void Promise.all([desk.reload(), desk.reloadThemes()])}
      />
    ) : (
      <div className="skeleton h-64" />
    );
  const part = PARTS.find((p) => p.id === at.part)!;
  const drafts =
    desk.drafts.size +
    (desk.themes?.themes.filter((t) => t.dirty && t.status !== 'archived').length || 0);
  let body: ReactNode;
  if (at.part === 'umumiy') body = <Overview open={open} drafts={drafts} />;
  else if (at.part === 'matnlar') body = <Texts key={at.page || ''} page={at.page} />;
  else if (at.part === 'rasmlar')
    body = (
      <>
        <MediaLibrary />
        <details className="bo-card st-fold">
          <summary>Saytdagi rasm joylari</summary>
          <SitePictures openSection={openSection} />
        </details>
        <details className="bo-card st-fold">
          <summary>Daftar dizayni illustratsiyalari (foydalanuvchi tanlaydigan rasmlar)</summary>
          <div className="bo-section">
            <IllustrationAdmin />
          </div>
        </details>
      </>
    );
  else if (at.part === 'brend') body = <Brand />;
  else if (at.part === 'muqovalar') body = <Covers />;
  else if (at.part === 'sahifalar')
    body = <Pages onTexts={(page) => open({ part: 'matnlar', page })} />;
  else if (at.part === 'dizaynlar')
    body = (
      <Themes
        open={at.design || ''}
        onOpen={(design) => open({ part: 'dizaynlar', design })}
        onNew={(from) => open({ part: 'yangi', from })}
      />
    );
  else if (at.part === 'yangi')
    body = <NewTheme from={at.from} onDone={(design) => open({ part: 'dizaynlar', design })} />;
  else if (at.part === 'qoralamalar')
    body = <Drafts openDesign={(design) => open({ part: 'dizaynlar', design })} />;
  else if (at.part === 'rejalar') body = <Plans />;
  else if (at.part === 'tarix') body = <HistoryLog />;
  else
    body = (
      <Restore
        openHistory={() => open({ part: 'tarix' })}
        openBackup={openSection && (() => openSection('backup'))}
      />
    );
  return (
    <div className="studio">
      {at.part !== 'umumiy' && !at.design && (
        <div className="st-head">
          <Button size="sm" variant="outline" onClick={() => open({ part: 'umumiy' })}>
            <ArrowLeft size={16} />
            Dizayn va kontent
          </Button>
          <h3>
            <part.icon size={19} aria-hidden="true" /> {part.name}
          </h3>
          <label>
            <span className="sr-only">Boshqa bo‘lim</span>
            <select value={at.part} onChange={(e) => open({ part: e.target.value as Part })}>
              {PARTS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {desk.error && (
        <LoadFail
          detail={desk.error.message}
          retry={() => void Promise.all([desk.reload(), desk.reloadThemes()])}
        />
      )}
      {body}
    </div>
  );
}

const MODE = {
  test: ['draft', 'Yopiq sinov: nashrni faqat vakolatli xodimlar ko‘radi'],
  all: ['live', 'Nashr hammaga ko‘rinadi'],
  off: ['off', 'O‘chirilgan: hamma standart ko‘rinishda'],
} as const;
function Overview({ open, drafts }: { open: (w: Where) => void; drafts: number }) {
  const desk = useDesk();
  const { cfg } = desk.state!;
  const [tone, text] = MODE[cfg.mode];
  const main: { name: string; note: string; icon: typeof Home; go: () => void; off?: boolean }[] = [
    {
      name: 'Matnni o‘zgartirish',
      note: 'Yozuvni qidirib topib, yangisini yozasiz',
      icon: Type,
      go: () => open({ part: 'matnlar' }),
    },
    {
      name: 'Rasmni almashtirish',
      note: 'Logotip, muqova va boshqa rasmlar',
      icon: ImageIcon,
      go: () => open({ part: 'rasmlar' }),
    },
    {
      name: 'Saytni tahrirlash',
      note: 'Sahifaning o‘zida yozuv yoki rasm ustiga bosasiz',
      icon: MousePointerClick,
      go: () => startEditor({ hash: '#home' }),
    },
    {
      name: 'Dizaynlarim',
      note: 'Rang, shrift, bo‘limlar tartibi',
      icon: Palette,
      go: () => open({ part: 'dizaynlar' }),
    },
  ];
  const list = [...desk.drafts.values()];
  return (
    <>
      <ul className="st-main">
        {main.map((x) => (
          <li key={x.name}>
            <button type="button" onClick={x.go}>
              <x.icon size={26} aria-hidden="true" />
              <b>{x.name}</b>
              <small>{x.note}</small>
            </button>
          </li>
        ))}
      </ul>
      <div className="bo-card st-state">
        <Badge tone={tone}>{text}</Badge>
        {!!cfg.at && (
          <small>
            Oxirgi nashr: {timeText(cfg.at)} ({cfg.rev}-nashr)
          </small>
        )}
        {drafts > 0 && (
          <span className="ad-actions">
            <small>
              {drafts} ta qoralama. {summaryOf(list).join(' ')}
            </small>
            <Button size="sm" onClick={() => open({ part: 'qoralamalar' })}>
              <Send size={15} />
              Ko‘rib chiqish
            </Button>
          </span>
        )}
      </div>
      <details className="bo-card st-fold">
        <summary>
          Studiyaning hamma bo‘limlari <ChevronDown size={16} aria-hidden="true" />
        </summary>
        <ul className="st-parts">
          {PARTS.filter((p) => p.id !== 'umumiy').map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => open({ part: p.id })}>
                <p.icon size={20} aria-hidden="true" />
                <span>
                  <b>{p.name}</b>
                  <small>{p.note}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
