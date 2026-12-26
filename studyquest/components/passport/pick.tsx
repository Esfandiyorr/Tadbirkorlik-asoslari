'use client';
import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown } from 'lucide-react';
import { useApp } from '../provider';
import { useWords } from './common';
import {
  hasSection,
  idsOf,
  periodText,
  usedContacts,
  type PassportSources,
  type Pick,
  type SectionKey,
  type SectionPick,
} from '@/lib/passport';

/* 🧩 19: nimalar ko'rinishini tanlash va tartiblash — CV'da ham, havolada ham bir xil. Bo'sh bo'lim ro'yxatda yo'q:
   yozuvi bo'lmagan narsa hujjatga ham tushmaydi. */
export function PickEditor<T extends Pick>({
  view,
  pick,
  onChange,
}: {
  view: PassportSources;
  pick: T;
  onChange: (v: T) => void;
}) {
  const { L, W } = useWords();
  const list = pick.sections.filter((s) => hasSection(view, s.key));
  const contacts = usedContacts(view.profile);
  const put = (key: SectionKey, x: Partial<SectionPick>) =>
    onChange({ ...pick, sections: pick.sections.map((s) => (s.key === key ? { ...s, ...x } : s)) });
  const move = (key: SectionKey, by: -1 | 1) => {
    const other = list[list.findIndex((s) => s.key === key) + by];
    if (!other) return;
    const next = [...pick.sections];
    const a = next.findIndex((s) => s.key === key),
      b = next.findIndex((s) => s.key === other.key);
    [next[a], next[b]] = [next[b], next[a]];
    onChange({ ...pick, sections: next });
  };
  return (
    <>
      <fieldset className="pp-set">
        <legend>
          {L(
            'Bo‘limlar va tartibi',
            'Sections and order',
            'Разделы и порядок',
            'passport.sections-order.label',
          )}
        </legend>
        {list.length ? (
          <ol className="pp-pick">
            {list.map((s, i) => (
              <Row
                key={s.key}
                s={s}
                view={view}
                put={(x) => put(s.key, x)}
                up={i > 0 ? () => move(s.key, -1) : undefined}
                down={i < list.length - 1 ? () => move(s.key, 1) : undefined}
              />
            ))}
          </ol>
        ) : (
          <p className="muted">
            {L(
              'Hali yozuv yo‘q. Avval «Yozuvlarim»da nimadir qo‘shing.',
              'No entries yet. Add something in “My entries” first.',
              'Записей пока нет. Сначала добавьте что-нибудь в «Мои записи».',
              'passport.no-entries-to-pick.empty',
            )}
          </p>
        )}
      </fieldset>
      {(view.profile.headline || contacts.length > 0) && (
        <fieldset className="pp-set">
          <legend>
            {L(
              'Tepadagi ma’lumot',
              'Details at the top',
              'Данные вверху',
              'passport.top-details.label',
            )}
          </legend>
          <div className="pp-checks">
            {view.profile.headline && (
              <label className="pp-check">
                <input
                  type="checkbox"
                  checked={pick.headline}
                  onChange={(e) => onChange({ ...pick, headline: e.target.checked })}
                />
                <span>{view.profile.headline}</span>
              </label>
            )}
            {contacts.map((k) => (
              <label className="pp-check" key={k}>
                <input
                  type="checkbox"
                  checked={pick.contact[k]}
                  onChange={(e) =>
                    onChange({ ...pick, contact: { ...pick.contact, [k]: e.target.checked } })
                  }
                />
                <span>
                  {W.contact[k]}: <b>{view.profile[k]}</b>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </>
  );
}

/** Bitta yozuvning ro'yxatdagi nomi. */
function useNames(view: PassportSources, key: SectionKey) {
  const { lang } = useApp();
  const { W } = useWords();
  return (id: string): [string, string] => {
    if (key === 'cert') {
      const c = view.certs.find((x) => x.id === id);
      return [c?.course || id, W.certNo(id)];
    }
    if (key === 'course') return [view.courses.find((x) => x.id === id)?.title || id, ''];
    if (key === 'award') {
      const a = view.awards.find((x) => x.id === id);
      return [a ? a.name[lang === 'en' ? 1 : lang === 'ru' ? 2 : 0] : id, ''];
    }
    const i = view.items.find((x) => x.id === id);
    return i
      ? [i.data.title, [i.data.org, periodText(i.data, W.now)].filter(Boolean).join(' · ')]
      : [id, ''];
  };
}
function Row({
  s,
  view,
  put,
  up,
  down,
}: {
  s: SectionPick;
  view: PassportSources;
  put: (x: Partial<SectionPick>) => void;
  up?: () => void;
  down?: () => void;
}) {
  const { L, W } = useWords();
  const [open, setOpen] = useState(false);
  const nameOf = useNames(view, s.key);
  const all = idsOf(view, s.key),
    title = W.section[s.key];
  const chosen = s.ids.filter((id) => all.includes(id));
  // tanlanganlari o'z tartibida, qolganlari pastda
  const rows = [...chosen, ...all.filter((id) => !chosen.includes(id))];
  const swap = (i: number, by: -1 | 1) => {
    const next = [...chosen];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    put({ ids: next });
  };
  return (
    <li className={s.on ? 'on' : ''} data-section={s.key}>
      <div className="pp-pick-row">
        <label className="pp-check">
          <input
            type="checkbox"
            checked={s.on}
            onChange={(e) =>
              // bo'sh qolgan bo'lim yoqilsa — yozuvlari ham qaytadi, aks holda «yoqdim, chiqmadi» bo'ladi
              put({
                on: e.target.checked,
                ...(e.target.checked && !chosen.length ? { ids: all } : {}),
              })
            }
          />
          <b>{title}</b>
        </label>
        {all.length > 0 && (
          <button
            type="button"
            className="pp-more"
            aria-expanded={open}
            aria-label={L(
              '{section}: {n} / {all} yozuv',
              '{section}: {n} of {all} entries',
              '{section}: записей {n} из {all}',
              'passport.section-count.aria',
              { section: title, n: s.on ? chosen.length : 0, all: all.length },
            )}
            onClick={() => setOpen(!open)}
          >
            {s.on ? chosen.length : 0} / {all.length}
            <ChevronDown size={16} aria-hidden="true" />
          </button>
        )}
        <Arrows name={title} up={up} down={down} />
      </div>
      {open && (
        <ul className="pp-pick-in">
          {rows.map((id) => {
            const at = chosen.indexOf(id);
            const [name, note] = nameOf(id);
            return (
              <li key={id}>
                <label className="pp-check">
                  <input
                    type="checkbox"
                    checked={s.on && at >= 0}
                    onChange={(e) => {
                      const ids = e.target.checked
                        ? [...(s.on ? chosen : []), id]
                        : chosen.filter((x) => x !== id);
                      put({ ids, on: ids.length > 0 });
                    }}
                  />
                  <span>
                    {name}
                    {note && <small>{note}</small>}
                  </span>
                </label>
                {s.on && at >= 0 && chosen.length > 1 && (
                  <Arrows
                    name={name}
                    up={at > 0 ? () => swap(at, -1) : undefined}
                    down={at < chosen.length - 1 ? () => swap(at, 1) : undefined}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}
function Arrows({ name, up, down }: { name: string; up?: () => void; down?: () => void }) {
  const { L } = useWords();
  return (
    <span className="pp-arrows">
      <button
        type="button"
        disabled={!up}
        onClick={up}
        aria-label={L(
          '{name}: yuqoriga',
          '{name}: move up',
          '{name}: выше',
          'passport.move-up.aria',
          {
            name,
          },
        )}
      >
        <ArrowUp size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        disabled={!down}
        onClick={down}
        aria-label={L(
          '{name}: pastga',
          '{name}: move down',
          '{name}: ниже',
          'passport.move-down.aria',
          { name },
        )}
      >
        <ArrowDown size={17} aria-hidden="true" />
      </button>
    </span>
  );
}
