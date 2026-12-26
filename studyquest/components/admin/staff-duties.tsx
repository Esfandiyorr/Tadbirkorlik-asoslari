'use client';
import { useMemo, useState } from 'react';
import { Save, Search, ShieldCheck } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import {
  DUTIES,
  DUTY_INFO,
  DUTY_MODULE,
  roleTitle,
  type Duty,
  type StaffPerson,
  type StaffView,
} from '@/lib/admin/duties';
import {
  JOURNAL_SECTION,
  journalAction,
  journalField,
  journalSection,
} from '@/lib/admin/journal-text';
import type { StaffActivity } from '@/lib/server/staff-activity';
import { LoadFail, Pager, isStale, timeText, useAdminData } from './kit';

/* 🧑‍💼 10: «Xodimlar va vakolatlar» — kim nimani boshqara oladi va kim nimani o'zgartirgani (jurnal). */
type View = StaffView & { found?: StaffPerson[] };
export function StaffDuties() {
  const { toast } = useApp();
  const { data, setData, error, busy, setBusy, load, send } =
    useAdminData<View>('/api/admin/staff');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<StaffPerson[] | null>(null);
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={busy === 'load'} />
    ) : (
      <div className="skeleton h-64" />
    );
  const search = async () => {
    if (q.trim().length < 2) return toast('Kamida 2 ta harf yozing');
    setBusy('search');
    try {
      const v = await send<View>('/api/admin/staff?q=' + encodeURIComponent(q.trim()));
      setData(v);
      setFound(v.found || []);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  const save = async (p: StaffPerson, duties: Duty[]) => {
    setBusy(p.id);
    try {
      const v = await send<View>('/api/admin/staff', { op: 'duties', uid: p.id, duties, v: p.v });
      setData(v);
      setFound((f) => f?.filter((x) => x.id !== p.id) || null);
      toast('Saqlandi');
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) await load();
    } finally {
      setBusy('');
    }
  };
  return (
    <>
      <section className="bo-card" aria-labelledby="ad-duties-title">
        <h3 id="ad-duties-title">Xodimlar</h3>
        <p className="bo-hint">
          {data.chief
            ? 'Kerakli vakolatni belgilab saqlang. Administratorga hamma bo‘lim ochiq, unga belgi kerak emas.'
            : 'Vakolatni faqat bosh administrator o‘zgartiradi. Siz ro‘yxatni ko‘ryapsiz.'}
        </p>
        <ul className="ad-people">
          {data.people.map((p) => (
            <Person
              key={p.id + ':' + p.v}
              p={p}
              edit={data.chief && p.role !== 'admin'}
              busy={busy === p.id}
              onSave={(d) => save(p, d)}
            />
          ))}
        </ul>
      </section>
      {data.chief && (
        <section className="bo-card" aria-labelledby="ad-find-title">
          <h3 id="ad-find-title">Yangi xodim</h3>
          <form
            className="ad-search"
            onSubmit={(e) => {
              e.preventDefault();
              void search();
            }}
          >
            <label className="sr-only" htmlFor="ad-find">
              Hisob nomi
            </label>
            <input
              id="ad-find"
              type="search"
              value={q}
              placeholder="Hisob nomi bo‘yicha qidiring"
              onChange={(e) => setQ(e.target.value)}
            />
            <Button type="submit" variant="outline" disabled={busy === 'search'}>
              <Search size={16} />
              Qidirish
            </Button>
          </form>
          {found && !found.length && <p className="bo-hint">Bunday hisob topilmadi.</p>}
          {!!found?.length && (
            <ul className="ad-people">
              {found.map((p) => (
                <Person key={p.id} p={p} edit busy={busy === p.id} onSave={(d) => save(p, d)} />
              ))}
            </ul>
          )}
        </section>
      )}
      <Journal />
    </>
  );
}

function Person({
  p,
  edit,
  busy,
  onSave,
}: {
  p: StaffPerson;
  edit: boolean;
  busy: boolean;
  onSave: (d: Duty[]) => void;
}) {
  const { data } = useApp();
  const [duties, setDuties] = useState<Duty[]>(p.duties);
  const changed = duties.length !== p.duties.length || duties.some((d) => !p.duties.includes(d));
  return (
    <li>
      <div className="ad-person">
        <ShieldCheck size={18} aria-hidden="true" />
        <span>
          <b>{p.name}</b>
          <small>{roleTitle(p)}</small>
        </span>
        {edit && changed && (
          <Button size="sm" disabled={busy} onClick={() => onSave(duties)}>
            <Save size={15} />
            Saqlash
          </Button>
        )}
      </div>
      {p.role !== 'admin' && (
        <div className="ad-duties" role="group" aria-label={p.name + ' vakolatlari'}>
          {/* o'chiq modulning vakolati berilmaydi, lekin oldin berilgani ko'rinib turadi va olib qo'yiladi */}
          {DUTIES.filter(
            (d) =>
              !DUTY_MODULE[d] ||
              !!data?.enabledModules?.includes(DUTY_MODULE[d]) ||
              p.duties.includes(d),
          ).map((d) => (
            <label key={d} title={DUTY_INFO[d].text}>
              <input
                type="checkbox"
                checked={duties.includes(d)}
                disabled={!edit || busy}
                onChange={(e) =>
                  setDuties((x) => (e.target.checked ? [...x, d] : x.filter((y) => y !== d)))
                }
              />
              <span>
                {DUTY_INFO[d].title}
                <small>{DUTY_INFO[d].text}</small>
              </span>
            </label>
          ))}
        </div>
      )}
    </li>
  );
}

const PER_PAGE = 20;
export function Journal() {
  const { data, error, busy, load } = useAdminData<{ rows: StaffActivity[] }>(
    '/api/staff-activity?all=1',
  );
  const [section, setSection] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const rows = useMemo(
    () =>
      (data?.rows || []).filter(
        (r) =>
          (!section || journalSection(r.section, r.action) === section) &&
          (!q ||
            [r.n, r.by, r.target, journalAction(r.action)]
              .join(' ')
              .toLowerCase()
              .includes(q.toLowerCase())),
      ),
    [data, section, q],
  );
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const at = Math.min(page, pages);
  return (
    <section className="bo-card" aria-labelledby="ad-journal-title">
      <h3 id="ad-journal-title">O‘zgarishlar jurnali</h3>
      <p className="bo-hint">
        Kim, qachon va nimani o‘zgartirgani (oxirgi 300 ta amal). Parol, xabar matni va hujjat
        mazmuni yozilmaydi.
      </p>
      {!data ? (
        error ? (
          <LoadFail detail={error.message} retry={load} busy={busy === 'load'} />
        ) : (
          <div className="skeleton h-32" />
        )
      ) : (
        <>
          <div className="ad-filters">
            <label>
              <span className="sr-only">Bo‘lim</span>
              <select
                value={section}
                onChange={(e) => {
                  setSection(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Barcha bo‘limlar</option>
                {Array.from(new Set(Object.values(JOURNAL_SECTION))).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="sr-only">Jurnaldan qidirish</span>
              <input
                type="search"
                value={q}
                placeholder="Xodim yoki amal"
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
              />
            </label>
          </div>
          {!rows.length && <p className="bo-hint">Amal topilmadi.</p>}
          <ul className="ad-journal">
            {rows.slice((at - 1) * PER_PAGE, at * PER_PAGE).map((r) => (
              <li key={r.id}>
                <time dateTime={new Date(r.at).toISOString()}>{timeText(r.at)}</time>
                <span>
                  <b>{journalAction(r.action)}</b>
                  <small>
                    {r.n || r.by} · {journalSection(r.section, r.action)}
                    {r.target ? ' · ' + r.target : ''}
                    {r.f?.length ? ' · ' + r.f.map(journalField).join(', ') : ''}
                  </small>
                </span>
              </li>
            ))}
          </ul>
          <Pager page={at} pages={pages} total={rows.length} onPage={setPage} />
        </>
      )}
    </section>
  );
}
