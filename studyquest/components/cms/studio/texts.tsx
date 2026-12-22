'use client';
import { useMemo, useState } from 'react';
import { ArrowUpRight, Pencil, Search } from 'lucide-react';
import { Button } from '../../ui/button';
import { Pager, timeText } from '../../admin/kit';
import { KIND_TITLE, placeOf, PAGES, TEXTS, defaultText, textName } from '@/lib/cms/registry';
import { ANY } from '@/lib/cms/types';
import type { Lang } from '@/lib/types';
import { shownText, useDesk } from '../desk';
import { startEditor } from '../editor-switch';
import { Badge, DesignSelect, LANG_TITLE, LANGS } from './bits';
import { TextSheet, type TextTarget } from './text-form';
import { LegacyTexts } from './legacy-texts';

/* ✏️ «Sayt matnlari»: hamma boshqariladigan yozuvlar, qidiruv va filtr. Texnik kalit ko'rsatilmaydi. */
const PER = 25;
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[\u2018\u2019\u02bb\u02bc'`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export function Texts({ page: page0 = '' }: { page?: string }) {
  const desk = useDesk();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(page0);
  const [lang, setLang] = useState<Lang>('uz');
  const [design, setDesign] = useState(ANY);
  const [only, setOnly] = useState<'all' | 'changed' | 'draft'>('all');
  const [n, setN] = useState(1);
  const [edit, setEdit] = useState<TextTarget | null>(null);
  const rows = useMemo(() => {
    const need = norm(q);
    return TEXTS.filter((d) => {
      if (page && d.p !== page) return false;
      const base = defaultText(d, lang);
      if (!base) return false;
      if (!need && only === 'all') return true;
      const s = shownText(desk, d.key, lang, design);
      if (only === 'draft' && !s.draft) return false;
      if (only === 'changed' && s.from === 'default') return false;
      if (!need) return true;
      const draft = typeof s.draft?.value === 'string' ? s.draft.value : '';
      return norm([base, s.live, draft].join(' \n ')).includes(need);
    }).sort((a, b) => (need ? rank(a) - rank(b) : 0));
    // aynan shunday yozuv birinchi, shu so'zlar bilan boshlanadigani — ikkinchi
    function rank(d: (typeof TEXTS)[number]) {
      const t = norm(shownText(desk, d.key, lang, design).live);
      return t === need ? 0 : t.startsWith(need) ? 1 : 2;
    }
  }, [q, page, lang, design, only, desk]);
  const pages = Math.max(1, Math.ceil(rows.length / PER));
  const now = Math.min(n, pages);
  const places = useMemo(() => {
    const m = new Map<string, number>();
    for (const d of rows) m.set(d.p, (m.get(d.p) || 0) + 1);
    return [...m];
  }, [rows]);
  const reset =
    <T,>(f: (v: T) => void) =>
    (v: T) => {
      f(v);
      setN(1);
    };
  return (
    <>
      <div className="bo-card">
        <label className="ad-search st-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => reset(setQ)(e.target.value)}
            placeholder="Saytdagi yozuvni qidiring, masalan: Davom etish"
            aria-label="Matn qidirish"
          />
        </label>
        <div className="st-filters">
          <label className="ad-field">
            Sahifa
            <select value={page} onChange={(e) => reset(setPage)(e.target.value)}>
              <option value="">Hamma sahifalar</option>
              {Object.entries(PAGES).map(([id, [name]]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="ad-field">
            Til
            <select value={lang} onChange={(e) => reset(setLang)(e.target.value as Lang)}>
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANG_TITLE[l]}
                </option>
              ))}
            </select>
          </label>
          <DesignSelect value={design} onChange={reset(setDesign)} />
          <label className="ad-field">
            Holati
            <select value={only} onChange={(e) => reset(setOnly)(e.target.value as typeof only)}>
              <option value="all">Hammasi</option>
              <option value="changed">O‘zgartirilganlari</option>
              <option value="draft">Qoralamasi borlari</option>
            </select>
          </label>
        </div>
        <p className="bo-hint" role="status">
          {rows.length} ta yozuv
          {q.trim() && places.length > 0 && (
            <>
              :{' '}
              {places
                .slice(0, 8)
                .map(([p, c]) => `${PAGES[p]?.[0] || p} — ${c}`)
                .join(', ')}
              {places.length > 8 && ` va yana ${places.length - 8} ta sahifa`}
            </>
          )}
          .
        </p>
      </div>
      {rows.length === 0 && (
        <p className="empty-state">
          Bunday yozuv topilmadi. Boshqa so‘z yoki tilni tanlab ko‘ring.
        </p>
      )}
      <ul className="st-list">
        {rows.slice((now - 1) * PER, now * PER).map((d) => {
          const s = shownText(desk, d.key, lang, design);
          return (
            <li key={d.key}>
              <button
                type="button"
                className="st-row"
                onClick={() => setEdit({ key: d.key, lang, design })}
              >
                <span className="st-row-main">
                  <small>
                    {PAGES[d.p]?.[0]} → {d.s} · {KIND_TITLE[d.k]}
                    {placeOf(d)}
                  </small>
                  <b>{s.live}</b>
                  {s.live !== s.base && <s>{s.base}</s>}
                  {s.draft && (
                    <span className="st-draft-line">
                      Qoralama:{' '}
                      {typeof s.draft.value === 'string' ? s.draft.value : 'standart matn'}
                    </span>
                  )}
                </span>
                <span className="st-row-side">
                  {s.draft ? (
                    <Badge tone="draft">Qoralama</Badge>
                  ) : (
                    s.from !== 'default' && <Badge tone="live">O‘zgartirilgan</Badge>
                  )}
                  {s.item && (
                    <small>
                      {timeText(s.item.at)}
                      <br />
                      {s.item.n}
                    </small>
                  )}
                  <Pencil size={16} aria-hidden="true" />
                </span>
              </button>
              <button
                type="button"
                className="ad-icon"
                aria-label={'Sahifada ko‘rish: ' + textName(d)}
                title="Sahifada ko‘rish"
                onClick={() => startEditor({ hash: PAGES[d.p]?.[1], find: d.key })}
              >
                <ArrowUpRight size={17} />
              </button>
            </li>
          );
        })}
      </ul>
      <Pager page={now} pages={pages} total={rows.length} onPage={setN} />
      <LegacyTexts />
      {edit && <TextSheet target={edit} onClose={() => setEdit(null)} />}
    </>
  );
}
