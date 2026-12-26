'use client';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeft, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import {
  docName,
  fundText,
  gpaText,
  grantNames,
  langNeedText,
  someText,
  whenText,
  zoneText,
  type L,
} from '../grants/names';
import { Fault, actionText, nameActions, useDo } from './finance/common';
import { Confirm, LoadFail, Sheet, timeText, useAdminData, useSend } from './kit';
import { COUNTRIES, countryName } from '@/lib/countries';
import {
  ANY,
  CEFR,
  CHECKS,
  COVERS,
  DOC_KINDS,
  EMPTY_GRANT,
  FUNDS,
  GRANT_KINDS,
  grantGaps,
  LANGS,
  LEVELS,
  RECHECK,
  SCALES,
  siteOf,
  STUDY_FIELDS,
  TEST_IDS,
  TESTS,
  ZONES,
  type Change,
  type CheckId,
  type DocKind,
  type GrantCase,
  type GrantData,
  type GrantDesk,
  type GrantGap,
  type GrantRow,
  type LangCode,
  type LangNeed,
  type Need,
  type TestId,
} from '@/lib/grants';

/* 👩‍💼 17: «Grantlar katalogi» (#ishlar/grantlar). Uch alohida ish: kirituvchi yozadi, tekshiruvchi rasmiy manbani ochib
   band-band solishtiradi, nashr qiluvchi saytga chiqaradi. Kim qaysisini qila olishi serverda tekshiriladi
   (lib/server/grants.ts) — bu yerda faqat mavjud tugmalar ko'rinadi. Matnlar o'zbekcha: bo'lim xodimlar uchun. */
nameActions({
  'grant.created': 'Yozuv yaratildi',
  'grant.edited': 'Tahrirlandi',
  'grant.submitted': 'Tekshiruvga yuborildi',
  'grant.returned': 'Tuzatishga qaytarildi',
  'grant.checked': 'Manbasi tekshirildi',
  'grant.rechecked': 'Manba qayta tekshirildi',
  'grant.published': 'Saytga chiqarildi',
  'grant.hidden': 'Saytdan olindi',
  'grant.renewed': 'Yangi qabul uchun ochildi',
  'grant.dropped': 'Qoralama o‘chirildi',
  'grant.rules': 'Qayta tekshirish oralig‘i o‘zgardi',
  'grant.archived': 'Muddati tugadi: arxivga o‘tdi',
  'grant.stale': 'Tekshiruvi eskirdi: ro‘yxatdan olindi',
});
const API = '/api/grants';
/** Xodimlar bo'limi doim o'zbekcha: nomlar foydalanuvchi sahifasidagi bilan bir xil. */
const uz: L = (v, _en, _ru, _key, vars) =>
  v.replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? ''));
const N = grantNames(uz);
const STAGE: Record<GrantRow['stage'], [string, string]> = {
  draft: ['Qoralama', ''],
  review: ['Tekshiruvda', 'wait'],
  checked: ['Nashrga tayyor', 'open'],
  done: ['', ''],
};
const PLACE: Record<GrantRow['place'], [string, string]> = {
  none: ['', ''],
  live: ['Saytda', 'live'],
  recheck: ['Qayta tekshirish kerak', 'rejected'],
  hidden: ['Saytdan olingan', ''],
  archive: ['Arxivda', ''],
};
const CHANGE: Record<Change, string> = N.change;
const SEEN: Record<CheckId, string> = {
  official: 'Havola tashkilotning rasmiy sahifasi',
  deadline: 'Muddat, soati va vaqt mintaqasi manbadagidek',
  needs: 'Bosqich, yo‘nalish, til, GPA va boshqa shartlar manbadagidek',
  money: 'Mablag‘ va hujjatlar ro‘yxati manbadagidek',
};
const Badges = ({ r }: { r: GrantRow }) => (
  <span className="gd-badges">
    {r.sample && <em className="px-badge is-rejected">Namuna</em>}
    {STAGE[r.stage][0] && (
      <em className={'px-badge is-' + STAGE[r.stage][1]}>{STAGE[r.stage][0]}</em>
    )}
    {PLACE[r.place][0] && (
      <em className={'px-badge is-' + PLACE[r.place][1]}>{PLACE[r.place][0]}</em>
    )}
  </span>
);

export function GrantsDesk({ initial = '' }: { initial?: string }) {
  if (initial === 'yangi') return <New />;
  return initial ? <CasePage id={initial} /> : <Desk />;
}

/* ---------- 📋 ro'yxat ---------- */
type Tab = 'all' | 'draft' | 'review' | 'checked' | 'live' | 'recheck' | 'old';
const TABS: [Tab, string][] = [
  ['all', 'Hammasi'],
  ['draft', 'Qoralama'],
  ['review', 'Tekshiruvda'],
  ['checked', 'Nashrga tayyor'],
  ['live', 'Saytda'],
  ['recheck', 'Qayta tekshirish'],
  ['old', 'Arxiv'],
];
const inTab = (r: GrantRow, t: Tab) =>
  t === 'all' ||
  (t === 'live' || t === 'recheck'
    ? r.place === t
    : t === 'old'
      ? r.place === 'archive' || r.place === 'hidden'
      : r.stage === t);
const goneText = (error: { status?: number; message: string }) =>
  error.status === 404 ? 'Bu yozuv topilmadi yoki o‘chirilgan' : undefined;

function Desk() {
  const { data, error, busy, load, setData } = useAdminData<GrantDesk>(API + '?view=desk');
  const [tab, setTab] = useState<Tab>('all');
  const [q, setQ] = useState('');
  const [rules, setRules] = useState(false);
  const [now] = useState(() => Date.now());
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  const words = q.trim().toLowerCase();
  const rows = data.list.filter(
    (r) => inTab(r, tab) && (!words || (r.title + ' ' + r.org).toLowerCase().includes(words)),
  );
  return (
    <div className="gd">
      <div className="gd-top">
        <small>
          Saytdagi har bir yozuv manbasi {data.recheckDays} kunda bir qayta tekshiriladi, aks holda
          ro‘yxatdan olinadi.
          {data.rights.admin && (
            <>
              {' '}
              <button type="button" className="gr-link" onClick={() => setRules(true)}>
                O‘zgartirish
              </button>
            </>
          )}
        </small>
        {data.rights.edit && (
          <Button asChild>
            <a href="#ishlar/grantlar/yangi">
              <Plus size={17} aria-hidden="true" /> Yangi imkoniyat
            </a>
          </Button>
        )}
      </div>
      <div className="fn-seg" role="group" aria-label="Holati">
        {TABS.map(([t, name]) => {
          const n = data.list.filter((r) => inTab(r, t)).length;
          return (
            <button
              key={t}
              type="button"
              className={tab === t ? 'on' : ''}
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
            >
              {name} {n > 0 && t !== 'all' && <>&nbsp;({n})</>}
            </button>
          );
        })}
      </div>
      <div className="ad-search">
        <input
          type="search"
          value={q}
          aria-label="Nomi yoki tashkilot"
          placeholder="Nomi yoki tashkilot"
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      {rows.length ? (
        <ul className="fn-rows">
          {rows.map((r) => {
            const w = whenText(r.deadline, 'uz', now);
            const late =
              r.recheckBy !== null &&
              r.recheckBy - now < RECHECK.warn * 86400_000 &&
              r.place === 'live';
            return (
              <li key={r.id}>
                <a href={'#ishlar/grantlar/' + r.id}>
                  <span className="fn-row-main">
                    <b>{r.title}</b>
                    <span>{[N.kind[r.kind], r.org].filter(Boolean).join(' · ')}</span>
                    <small>
                      {w.main}
                      {w.left && ' · ' + w.left}
                      {r.checkedAt !== null && ' · tekshirilgan: ' + timeText(r.checkedAt)}
                    </small>
                    {late && (
                      <small className="fn-diff">
                        Manbani {timeText(r.recheckBy!)} gacha qayta tekshiring
                      </small>
                    )}
                    {r.note && r.stage === 'draft' && (
                      <small className="fn-diff">Izoh: {r.note}</small>
                    )}
                  </span>
                  <span className="fn-row-side">
                    <Badges r={r} />
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="fn-empty">
          {data.list.length
            ? 'Bu yerda yozuv yo‘q.'
            : 'Katalog bo‘sh. Birinchi imkoniyatni kiriting: u tekshirilib, nashr qilinmaguncha saytda ko‘rinmaydi.'}
        </p>
      )}
      {rules && (
        <Rules
          days={data.recheckDays}
          onClose={() => setRules(false)}
          done={async () => {
            setRules(false);
            setData(null);
            await load();
          }}
        />
      )}
    </div>
  );
}
function Rules({
  days,
  onClose,
  done,
}: {
  days: number;
  onClose: () => void;
  done: () => Promise<void>;
}) {
  const [n, setN] = useState(String(days));
  const act = useDo(done);
  const ok = Number(n) >= RECHECK.min && Number(n) <= RECHECK.max;
  return (
    <Sheet title="Qayta tekshirish oralig‘i" onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (ok) void act.run({ op: 'rules', days: Number(n) }, 'Saqlandi', API);
        }}
      >
        <p className="ad-text">
          Shuncha kun ichida manbasi qayta tekshirilmagan yozuv saytdagi ro‘yxatdan olinadi. Bir
          hafta oldin «Bugungi ishlar»da eslatma chiqadi.
        </p>
        <label className="ad-field">
          Necha kun ({RECHECK.min}–{RECHECK.max})
          <input
            required
            inputMode="numeric"
            maxLength={3}
            value={n}
            onChange={(e) => setN(e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <Fault text={act.error} />
        <div className="ad-actions">
          <Button disabled={act.busy || !ok}>Saqlash</Button>
        </div>
      </form>
    </Sheet>
  );
}

/* ---------- 🗂 bitta yozuv ---------- */
const Back = () => (
  <a className="cb-back" href="#ishlar/grantlar">
    <ArrowLeft size={16} aria-hidden="true" /> Hamma yozuvlar
  </a>
);
function New() {
  return (
    <div className="gd">
      <Back />
      <Editor data={EMPTY_GRANT} sample={false} id={null} v={0} canSample />
    </div>
  );
}
function CasePage({ id }: { id: string }) {
  const { data, error, busy, load } = useAdminData<GrantCase>(
    API + '?view=one&id=' + encodeURIComponent(id),
  );
  if (!data)
    return error ? (
      <LoadFail
        text={goneText(error)}
        detail={error.status === 404 ? undefined : error.message}
        retry={load}
        busy={!!busy}
      />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return <Card key={data.row.id + ':' + data.v} c={data} reload={load} />;
}
type Mode = '' | 'edit' | 'check' | 'recheck' | 'return' | 'hide' | 'drop' | 'publish' | 'renew';
function Card({ c, reload }: { c: GrantCase; reload: () => Promise<void> }) {
  const [mode, setMode] = useState<Mode>('');
  const act = useDo(async () => {
    setMode('');
    await reload();
  });
  const drop = useDo(() => {
    window.location.hash = '#ishlar/grantlar';
  });
  const { row: r, rights: can } = c;
  const [now] = useState(() => Date.now());
  const gaps = grantGaps(c.data, now);
  const base = { id: r.id, v: c.v };
  const working = r.stage !== 'done';
  if (mode === 'edit')
    return (
      <div className="gd">
        <Back />
        <Editor
          data={c.data}
          sample={r.sample}
          canSample={!c.pub}
          id={r.id}
          v={c.v}
          done={reload}
          cancel={() => setMode('')}
        />
      </div>
    );
  const live = r.place === 'live' || r.place === 'recheck';
  return (
    <article className="fn-claim panel" data-testid="grant-case">
      <Back />
      <header>
        <span>
          <small>{[N.kind[r.kind], r.org].filter(Boolean).join(' · ')}</small>
          <h2>{r.title}</h2>
        </span>
        <Badges r={r} />
      </header>
      {r.note && r.stage === 'draft' && <p className="fn-warn">Izoh: {r.note}</p>}
      {r.sample && (
        <p className="fn-warn">Bu namuna yozuv: sinash uchun. U saytga chiqarilmaydi.</p>
      )}
      {r.place === 'recheck' && (
        <p className="fn-warn">
          Manba tekshiruvi eskirgan. Yozuv ro‘yxatdan olingan, faqat saqlaganlar ko‘radi.
        </p>
      )}
      {c.pub && working && !!c.changed.length && live && (
        <p className="ta-term">
          Saytda eski nusxa turibdi. Yangi nusxada o‘zgargan:{' '}
          {c.changed.map((x) => CHANGE[x]).join(', ')}.
        </p>
      )}
      <Data g={c.data} old={working && c.pub && r.place !== 'archive' ? c.pub : null} now={now} />
      <p className="muted">
        {c.editor && <>Oxirgi tahrir: {c.editor}. </>}
        {c.checker && (
          <>
            Tekshirgan: {c.checker}
            {c.selfChecked && ' (o‘zi kiritganini o‘zi tekshirgan)'}.{' '}
          </>
        )}
        {r.checkedAt !== null && <>Saytdagi nusxa manbasi: {timeText(r.checkedAt)}. </>}
        {c.saves > 0 && <>Saqlaganlar: {c.saves}.</>}
      </p>
      {r.stage === 'draft' && !!gaps.length && <Gaps gaps={gaps} />}
      <Fault text={act.error || drop.error} />
      <div className="ad-actions">
        {r.stage === 'review' && can.check && (!c.own || can.admin) && (
          <Button onClick={() => setMode('check')}>Manbani tekshirish</Button>
        )}
        {r.stage === 'checked' && can.publish && !r.sample && (
          <Button onClick={() => setMode('publish')}>Saytga chiqarish</Button>
        )}
        {r.stage === 'draft' && can.edit && (
          <Button
            disabled={act.busy || !!gaps.length}
            onClick={() => void act.run({ op: 'submit', ...base }, 'Tekshiruvga yuborildi', API)}
          >
            Tekshiruvga yuborish
          </Button>
        )}
        {live && can.check && (
          <Button
            variant={r.place === 'recheck' ? 'default' : 'outline'}
            onClick={() => setMode('recheck')}
          >
            Manbani qayta tekshirish
          </Button>
        )}
        {can.edit && r.place !== 'archive' && (
          <Button variant="outline" onClick={() => setMode('edit')}>
            <Pencil size={16} aria-hidden="true" /> Tahrirlash
          </Button>
        )}
        {can.edit && (r.place === 'archive' || (r.place === 'hidden' && r.stage === 'done')) && (
          <Button variant="outline" onClick={() => setMode('renew')}>
            Yangi qabul uchun ochish
          </Button>
        )}
        {(r.stage === 'review' || r.stage === 'checked') && can.check && (
          <Button variant="outline" onClick={() => setMode('return')}>
            Tuzatishga qaytarish
          </Button>
        )}
        {c.pub && r.place !== 'hidden' && (can.publish || can.check) && (
          <Button variant="outline" onClick={() => setMode('hide')}>
            Saytdan olish
          </Button>
        )}
        {!c.pub && can.edit && (
          <Button variant="outline" onClick={() => setMode('drop')}>
            <Trash2 size={16} aria-hidden="true" /> O‘chirish
          </Button>
        )}
      </div>
      {r.stage === 'review' && can.check && c.own && !can.admin && (
        <p className="muted">
          Bu yozuvni o‘zingiz kiritgansiz. Uni boshqa tekshiruvchi tekshiradi.
        </p>
      )}
      {c.log.length > 0 && (
        <details className="fn-ops">
          <summary>Yozuv tarixi</summary>
          <ul className="fn-log">
            {c.log.map((x, i) => (
              <li key={i}>
                <b>{actionText(x.action)}</b>
                <small>
                  {x.by} · {timeText(x.at)}
                </small>
                {x.reason && <span>{x.reason}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {(mode === 'check' || mode === 'recheck') && (
        <CheckSheet
          url={(mode === 'recheck' ? c.pub! : c.data).url}
          again={mode === 'recheck'}
          own={mode === 'check' && c.own}
          busy={act.busy}
          error={act.error}
          onClose={() => setMode('')}
          onYes={(seen, self) =>
            void act.run(
              mode === 'recheck'
                ? { op: 'recheck', ...base, seen }
                : { op: 'check', ...base, seen, self },
              mode === 'recheck'
                ? 'Manba qayta tekshirildi'
                : 'Tekshirildi: endi nashr qilish mumkin',
              API,
            )
          }
        />
      )}
      {(mode === 'return' || mode === 'hide') && (
        <TextSheet
          title={mode === 'return' ? 'Tuzatishga qaytarish' : 'Saytdan olish'}
          text={
            mode === 'return'
              ? 'Nimani tuzatish kerakligini yozing. Izohni kirituvchi ko‘radi.'
              : 'Yozuv katalogdan darhol olinadi. Saqlaganlar uni «Katalogdan olingan» belgisi bilan ko‘radi. Sababini yozing.'
          }
          yes={mode === 'return' ? 'Qaytarish' : 'Saytdan olish'}
          danger={mode === 'hide'}
          busy={act.busy}
          error={act.error}
          onClose={() => setMode('')}
          onYes={(text) =>
            void act.run(
              { op: mode, ...base, text },
              mode === 'return' ? 'Qaytarildi' : 'Saytdan olindi',
              API,
            )
          }
        />
      )}
      {mode === 'publish' && (
        <Confirm
          title="Saytga chiqarilsinmi?"
          text={
            c.pub
              ? 'Yangi nusxa hammaga ko‘rinadi. Saqlaganlarga nima o‘zgargani haqida bitta xabar boradi.'
              : 'Yozuv katalogda hammaga, mehmonlarga ham ko‘rinadi.'
          }
          yes="Saytga chiqarish"
          busy={act.busy}
          onClose={() => setMode('')}
          onYes={() => void act.run({ op: 'publish', ...base }, 'Saytga chiqdi', API)}
        />
      )}
      {mode === 'renew' && (
        <Confirm
          title="Yangi qabul uchun ochilsinmi?"
          text="Yozuv qoralamaga qaytadi, eski sana olib tashlanadi. Yangi sanani rasmiy manbadan kiritasiz."
          yes="Ochish"
          busy={act.busy}
          onClose={() => setMode('')}
          onYes={() => void act.run({ op: 'renew', ...base }, 'Qoralama tayyor', API)}
        />
      )}
      {mode === 'drop' && (
        <Confirm
          title="Qoralama o‘chirilsinmi?"
          text="Bu yozuv hali nashr qilinmagan. O‘chirilsa, qaytarib bo‘lmaydi."
          yes="O‘chirish"
          danger
          busy={drop.busy}
          onClose={() => setMode('')}
          onYes={() => void drop.run({ op: 'drop', ...base }, 'O‘chirildi', API)}
        />
      )}
    </article>
  );
}

const GAP: Record<GrantGap, string> = {
  title: 'nomi',
  org: 'tashkilot',
  countries: 'davlat',
  fields: 'yo‘nalish',
  levels: 'kimlar uchun',
  about: 'o‘zbekcha tavsif',
  langs: 'til talabi',
  gpa: 'GPA talabi',
  docs: '«Boshqa hujjat» nomi',
  deadline: 'muddat (kelajakdagi sana)',
  url: 'rasmiy havola (https://)',
};
const Gaps = ({ gaps }: { gaps: GrantGap[] }) => (
  <p className="fn-warn" role="status">
    Tekshiruvga yuborish uchun to‘ldiring: {gaps.map((g) => GAP[g]).join(', ')}.
  </p>
);

/** Yozuvning to'liq mazmuni; old berilsa — saytdagi nusxadan farqi yonida ko'rinadi. */
function Data({ g, old, now }: { g: GrantData; old: GrantData | null; now: number }) {
  const rows = (x: GrantData): [string, string][] => {
    const w = whenText(x.deadline, 'uz', now);
    const need = (n: Need, v: string) =>
      n === 'none' ? 'Talab yo‘q' : n === 'unknown' ? 'Manbada yozilmagan' : v;
    return [
      ['Nomi', x.title],
      ['Tashkilot', x.org],
      ['Davlat', x.countries.map((k) => countryName(k, 'uz')).join(', ')],
      ['Yo‘nalish', someText(x.fields, N.field, 'Hamma yo‘nalish')],
      ['Kimlar uchun', someText(x.levels, N.level, 'Hamma bosqich')],
      ['Tavsif (o‘zbekcha)', x.about.uz],
      ['Tavsif (inglizcha)', x.about.en],
      ['Tavsif (ruscha)', x.about.ru],
      [
        'Til',
        need(
          x.langNeed,
          x.langs
            .map((l) => langNeedText(N, uz, l) + (l.must ? '' : ' (afzal, shart emas)'))
            .join('\n'),
        ),
      ],
      [
        'GPA',
        need(
          x.gpaNeed,
          x.gpa
            ? 'Kamida ' +
                gpaText(x.gpa.min, x.gpa.scale) +
                (x.gpa.scale ? '' : ' (shkalasi yozilmagan)')
            : '',
        ),
      ],
      ['Mablag‘', fundText(N, x)],
      ['Hujjatlar', x.docs.map((d) => docName(N, d)).join('\n')],
      ['Boshqa majburiy shartlar', x.rules.join('\n')],
      ['Muddat', [w.main, ...w.more].join('\n')],
    ];
  };
  const was = old ? rows(old) : [];
  return (
    <dl className="gd-mini">
      {rows(g).map(([k, v], i) => {
        const before = old ? was[i][1] : v;
        const changed = before !== v;
        return v || changed ? (
          <div key={k} className={changed ? 'is-new' : ''}>
            <dt>{k}</dt>
            <dd>
              {changed && before && <del>{before}</del>}
              {v || '—'}
            </dd>
          </div>
        ) : null;
      })}
      <div className={old && old.url !== g.url ? 'is-new' : ''}>
        <dt>Rasmiy havola</dt>
        <dd>
          {g.url ? (
            <a href={g.url} target="_blank" rel="noopener noreferrer nofollow">
              {siteOf(g.url) || g.url} <ExternalLink size={14} aria-hidden="true" />
            </a>
          ) : (
            '—'
          )}
        </dd>
      </div>
    </dl>
  );
}

function CheckSheet({
  url,
  again,
  own,
  busy,
  error,
  onClose,
  onYes,
}: {
  url: string;
  again: boolean;
  own: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onYes: (seen: CheckId[], self: boolean) => void;
}) {
  const [seen, setSeen] = useState<CheckId[]>([]);
  const [self, setSelf] = useState(false);
  return (
    <Sheet title={again ? 'Manbani qayta tekshirish' : 'Manbani tekshirish'} onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onYes(seen, self);
        }}
      >
        <p className="ad-text">
          Rasmiy sahifani oching va yozuvni band-band solishtiring.
          {again
            ? ' Biror narsa o‘zgargan bo‘lsa, belgilamang — avval yozuvni tahrirlang.'
            : ' Farq bo‘lsa, tuzatishga qaytaring.'}
        </p>
        <Button asChild variant="outline">
          <a href={url} target="_blank" rel="noopener noreferrer nofollow">
            <ExternalLink size={16} aria-hidden="true" /> {siteOf(url)}
          </a>
        </Button>
        <div className="gd-seen">
          {CHECKS.map((k) => (
            <label key={k} className="fn-check">
              <input
                type="checkbox"
                checked={seen.includes(k)}
                onChange={(e) =>
                  setSeen(e.target.checked ? [...seen, k] : seen.filter((x) => x !== k))
                }
              />
              <span>{SEEN[k]}</span>
            </label>
          ))}
          {own && (
            <label className="fn-check">
              <input type="checkbox" checked={self} onChange={(e) => setSelf(e.target.checked)} />
              <span>
                Yozuvni o‘zim kiritganman va o‘zim tekshiryapman
                <small>Ikkinchi odam tekshirgani ishonchliroq. Bu belgi tarixda qoladi.</small>
              </span>
            </label>
          )}
        </div>
        <Fault text={error} />
        <div className="ad-actions">
          <Button disabled={busy || seen.length < CHECKS.length || (own && !self)}>
            {again ? 'Hammasi o‘z kuchida' : 'Tasdiqlash'}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
function TextSheet({
  title,
  text,
  yes,
  danger,
  busy,
  error,
  onClose,
  onYes,
}: {
  title: string;
  text: string;
  yes: string;
  danger?: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onYes: (text: string) => void;
}) {
  const [v, setV] = useState('');
  return (
    <Sheet title={title} onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          onYes(v.trim());
        }}
      >
        <p className="ad-text">{text}</p>
        <label className="ad-field">
          Izoh
          <textarea
            required
            minLength={5}
            maxLength={500}
            rows={3}
            value={v}
            onChange={(e) => setV(e.target.value)}
          />
        </label>
        <Fault text={error} />
        <div className="ad-actions">
          <Button variant={danger ? 'danger' : 'default'} disabled={busy || v.trim().length < 5}>
            {yes}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/* ---------- ✍️ kiritish ---------- */
function Field({
  label,
  note,
  bad,
  children,
}: {
  label: string;
  note?: string;
  bad?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={'ad-field' + (bad ? ' is-bad' : '')}>
      {label}
      {note && <small>{note}</small>}
      {children}
    </label>
  );
}
function Group({
  label,
  note,
  bad,
  children,
}: {
  label: string;
  note?: string;
  bad?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className={'fn-secret' + (bad ? ' is-bad' : '')}>
      <legend>{label}</legend>
      {note && <small className="muted">{note}</small>}
      {children}
    </fieldset>
  );
}
const X = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="gr-x" aria-label={label} onClick={onClick}>
    <Trash2 size={16} aria-hidden="true" />
  </button>
);
/** Test chegarasi: bo'sh — bu test manbada yo'q. Yozilayotgan matn saqlanadi («6,» ham). */
function TestField({
  t,
  value,
  onChange,
}: {
  t: TestId;
  value?: number;
  onChange: (min: number | null) => void;
}) {
  const [v, setV] = useState(value === undefined ? '' : String(value).replace('.', ','));
  return (
    <Field label={TESTS[t].name}>
      <input
        inputMode="decimal"
        value={v}
        placeholder="yo‘q"
        onChange={(e) => {
          const x = numeric(e.target.value);
          setV(x);
          onChange(x ? num(x) : null);
        }}
      />
    </Field>
  );
}
const NEED: Record<Need, string> = {
  unknown: 'Manbada yozilmagan',
  none: 'Talab yo‘q',
  set: 'Talab bor',
};
const num = (v: string) => Number(v.replace(',', '.')) || 0;
const numeric = (v: string) => v.replace(/[^\d.,]/g, '').slice(0, 5);
function Editor({
  data,
  sample,
  canSample,
  id,
  v,
  done,
  cancel,
}: {
  data: GrantData;
  sample: boolean;
  /** nashr qilingan yozuv namunaga aylantirilmaydi */
  canSample: boolean;
  id: string | null;
  v: number;
  done?: () => Promise<void>;
  cancel?: () => void;
}) {
  const { toast } = useApp();
  const send = useSend();
  const [busy, setBusy] = useState(false);
  const [g, setG] = useState(data);
  const [test, setTest] = useState(sample);
  const [gpa, setGpa] = useState(data.gpa ? String(data.gpa.min).replace('.', ',') : '');
  const [now] = useState(() => Date.now());
  const act = useDo(() => done?.());
  const set = (x: Partial<GrantData>) => setG((o) => ({ ...o, ...x }));
  // yangi yozuvda qizil belgi yo'q: kamchiliklar birinchi saqlashdan keyin ko'rsatiladi
  const gaps = id ? grantGaps(g, now) : [];
  const bad = (k: GrantGap) => gaps.includes(k);
  const countries = useMemo(
    () =>
      Object.keys(COUNTRIES).sort((a, b) =>
        countryName(a, 'uz').localeCompare(countryName(b, 'uz')),
      ),
    [],
  );
  const some = (key: 'fields' | 'levels', x: string) => {
    const list = g[key];
    set({
      [key]:
        x === ANY
          ? list.includes(ANY)
            ? []
            : [ANY]
          : list.includes(x)
            ? list.filter((y) => y !== x)
            : [...list.filter((y) => y !== ANY), x],
    });
  };
  const lang = (i: number, x: Partial<LangNeed>) =>
    set({ langs: g.langs.map((l, k) => (k === i ? { ...l, ...x } : l)) });
  const free = LANGS.filter((l) => !g.langs.some((x) => x.lang === l));
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (id)
      return void act.run({ op: 'write', id, v, sample: test, data: g }, 'Qoralama saqlandi', API);
    // yangi yozuv: javobdagi raqam bilan o'z sahifasi ochiladi
    setBusy(true);
    act.setError('');
    try {
      const r = (await send(API, {
        op: 'write',
        id: null,
        v: 0,
        sample: test,
        data: g,
      })) as GrantCase;
      toast('Qoralama saqlandi');
      window.location.hash = '#ishlar/grantlar/' + r.row.id;
    } catch (err) {
      act.setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const chips = (
    key: 'fields' | 'levels',
    all: readonly string[],
    names: Record<string, string>,
    any: string,
  ) => (
    <div className="gr-chips">
      {[ANY, ...all].map((x) => (
        <label key={x} className={g[key].includes(x) ? 'on' : ''}>
          <input type="checkbox" checked={g[key].includes(x)} onChange={() => some(key, x)} />
          {x === ANY ? any : names[x]}
        </label>
      ))}
    </div>
  );
  return (
    <form className="gd-form gr" onSubmit={(e) => void save(e)}>
      <section className="panel">
        <h3>Asosiy</h3>
        <div className="ad-grid">
          <Field label="Turi">
            <select
              value={g.kind}
              onChange={(e) => set({ kind: e.target.value as GrantData['kind'] })}
            >
              {GRANT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {N.kind[k]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tashkilot" bad={bad('org')}>
            <input value={g.org} maxLength={160} onChange={(e) => set({ org: e.target.value })} />
          </Field>
        </div>
        <Field
          label="Rasmiy nomi"
          note="Manbada qanday yozilgan bo‘lsa, shunday."
          bad={bad('title')}
        >
          <input
            value={g.title}
            maxLength={200}
            required
            onChange={(e) => set({ title: e.target.value })}
          />
        </Field>
        <Field
          label="Rasmiy havola"
          note="Tashkilotning o‘z sayti: https:// bilan boshlanadi. Yangilik sayti yoki kanal bo‘lmaydi."
          bad={bad('url')}
        >
          <input
            type="url"
            inputMode="url"
            value={g.url}
            maxLength={500}
            placeholder="https://"
            onChange={(e) => set({ url: e.target.value.trim() })}
          />
        </Field>
        <Field label="Davlat qo‘shish" bad={bad('countries')}>
          <select value="" onChange={(e) => set({ countries: [...g.countries, e.target.value] })}>
            <option value="">Tanlang</option>
            {countries
              .filter((c) => !g.countries.includes(c))
              .map((c) => (
                <option key={c} value={c}>
                  {countryName(c, 'uz')}
                </option>
              ))}
          </select>
        </Field>
        {g.countries.length > 0 && (
          <div className="gr-chips">
            {g.countries.map((c) => (
              <label key={c} className="on">
                <input
                  type="checkbox"
                  checked
                  onChange={() => set({ countries: g.countries.filter((x) => x !== c) })}
                />
                {countryName(c, 'uz')}
              </label>
            ))}
          </div>
        )}
        <Field label="Qisqa tavsif (o‘zbekcha)" bad={bad('about')}>
          <textarea
            rows={3}
            maxLength={1200}
            value={g.about.uz}
            onChange={(e) => set({ about: { ...g.about, uz: e.target.value } })}
          />
        </Field>
        <div className="ad-grid">
          <Field label="Inglizcha" note="Bo‘sh qolsa, o‘zbekchasi chiqadi.">
            <textarea
              rows={3}
              maxLength={1200}
              value={g.about.en}
              onChange={(e) => set({ about: { ...g.about, en: e.target.value } })}
            />
          </Field>
          <Field label="Ruscha" note="Bo‘sh qolsa, o‘zbekchasi chiqadi.">
            <textarea
              rows={3}
              maxLength={1200}
              value={g.about.ru}
              onChange={(e) => set({ about: { ...g.about, ru: e.target.value } })}
            />
          </Field>
        </div>
      </section>

      <section className="panel">
        <h3>Muddat</h3>
        <Field
          label="Manbada qanday yozilgan"
          note="Sanasi yo‘q bo‘lsa, taxmin qilmang: «Noma’lum» deb qoldiring."
        >
          <select
            value={g.deadline.state}
            onChange={(e) =>
              set({
                deadline: {
                  ...g.deadline,
                  state: e.target.value as GrantData['deadline']['state'],
                },
              })
            }
          >
            <option value="unknown">Noma’lum</option>
            <option value="date">Aniq sana bor</option>
            <option value="rolling">Doim ochiq</option>
          </select>
        </Field>
        {g.deadline.state === 'date' && (
          <div className="ad-grid">
            <Field label="Sana" bad={bad('deadline')}>
              <input
                type="date"
                value={g.deadline.day}
                onChange={(e) => set({ deadline: { ...g.deadline, day: e.target.value } })}
              />
            </Field>
            <Field label="Soati" note="Yozilmagan bo‘lsa, bo‘sh qoldiring.">
              <input
                type="time"
                value={g.deadline.time}
                onChange={(e) => set({ deadline: { ...g.deadline, time: e.target.value } })}
              />
            </Field>
            <Field label="Vaqt mintaqasi" note="Soat yozilsa, mintaqa ham kerak.">
              <select
                value={g.deadline.tz}
                onChange={(e) =>
                  set({
                    deadline: { ...g.deadline, tz: e.target.value as GrantData['deadline']['tz'] },
                  })
                }
              >
                <option value="">Yozilmagan</option>
                {ZONES.map((z) => (
                  <option key={z} value={z}>
                    {zoneText(z, now, 'uz')}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}
      </section>

      <section className="panel">
        <h3>Kimlar uchun</h3>
        <Group label="Bosqich" bad={bad('levels')}>
          {chips('levels', LEVELS, N.level, 'Hamma bosqich')}
        </Group>
        <Group label="Yo‘nalish" bad={bad('fields')}>
          {chips('fields', STUDY_FIELDS, N.field, 'Hamma yo‘nalish')}
        </Group>
        <div className="ad-grid">
          <Field label="GPA talabi">
            <select
              value={g.gpaNeed}
              onChange={(e) => {
                const n = e.target.value as Need;
                set({ gpaNeed: n, gpa: n === 'set' ? g.gpa || { min: 0, scale: '' } : null });
              }}
            >
              {(Object.keys(NEED) as Need[]).map((k) => (
                <option key={k} value={k}>
                  {NEED[k]}
                </option>
              ))}
            </select>
          </Field>
          {g.gpaNeed === 'set' && g.gpa && (
            <>
              <Field label="Kamida" bad={bad('gpa')}>
                <input
                  inputMode="decimal"
                  value={gpa}
                  onChange={(e) => {
                    const t = numeric(e.target.value);
                    setGpa(t);
                    set({ gpa: { ...g.gpa!, min: num(t) } });
                  }}
                />
              </Field>
              <Field label="Shkala" note="Manbada yo‘q bo‘lsa, «Yozilmagan».">
                <select
                  value={g.gpa.scale}
                  onChange={(e) =>
                    set({
                      gpa: {
                        ...g.gpa!,
                        scale: e.target.value as NonNullable<GrantData['gpa']>['scale'],
                      },
                    })
                  }
                >
                  <option value="">Yozilmagan</option>
                  {SCALES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
            </>
          )}
        </div>
        <Field label="Til talabi" bad={bad('langs')}>
          <select value={g.langNeed} onChange={(e) => set({ langNeed: e.target.value as Need })}>
            {(Object.keys(NEED) as Need[]).map((k) => (
              <option key={k} value={k}>
                {NEED[k]}
              </option>
            ))}
          </select>
        </Field>
        {g.langNeed === 'set' && (
          <>
            {g.langs.map((l, i) => (
              <div className="gd-line is-lang" key={l.lang}>
                <b>{N.lang[l.lang]}</b>
                <Field label="Daraja">
                  <select
                    value={l.level}
                    onChange={(e) => lang(i, { level: e.target.value as LangNeed['level'] })}
                  >
                    <option value="">Yozilmagan</option>
                    {CEFR.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
                {TEST_IDS.filter((t) => TESTS[t].lang === l.lang).map((t) => (
                  <TestField
                    key={t}
                    t={t}
                    value={l.tests.find((x) => x.t === t)?.min}
                    onChange={(min) =>
                      lang(i, {
                        tests: [
                          ...l.tests.filter((x) => x.t !== t),
                          ...(min === null ? [] : [{ t, min }]),
                        ],
                      })
                    }
                  />
                ))}
                <label className="fn-check">
                  <input
                    type="checkbox"
                    checked={l.must}
                    onChange={(e) => lang(i, { must: e.target.checked })}
                  />
                  <span>Majburiy</span>
                </label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => set({ langs: g.langs.filter((_, k) => k !== i) })}
                >
                  Olib tashlash
                </Button>
              </div>
            ))}
            {g.langs.length < 4 && (
              <Field label="Til qo‘shish">
                <select
                  value=""
                  onChange={(e) =>
                    set({
                      langs: [
                        ...g.langs,
                        { lang: e.target.value as LangCode, must: true, level: '', tests: [] },
                      ],
                    })
                  }
                >
                  <option value="">Tanlang</option>
                  {free.map((x) => (
                    <option key={x} value={x}>
                      {N.lang[x]}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          </>
        )}
        <Group
          label="Boshqa majburiy shartlar"
          note="Fuqarolik, yosh, ish tajribasi. Buni foydalanuvchi o‘zi «Ha» yoki «Yo‘q» deb belgilaydi."
        >
          {g.rules.map((r, i) => (
            <div className="gr-add" key={i}>
              <input
                value={r}
                maxLength={240}
                aria-label={'Shart ' + (i + 1)}
                onChange={(e) =>
                  set({ rules: g.rules.map((x, k) => (k === i ? e.target.value : x)) })
                }
              />
              <X
                label={'Shartni olib tashlash ' + (i + 1)}
                onClick={() => set({ rules: g.rules.filter((_, k) => k !== i) })}
              />
            </div>
          ))}
          {g.rules.length < 10 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="justify-self-start"
              onClick={() => set({ rules: [...g.rules, ''] })}
            >
              <Plus size={16} aria-hidden="true" /> Shart qo‘shish
            </Button>
          )}
        </Group>
      </section>

      <section className="panel">
        <h3>Mablag‘ va hujjatlar</h3>
        <Field label="Mablag‘">
          <select
            value={g.fund}
            onChange={(e) => set({ fund: e.target.value as GrantData['fund'] })}
          >
            {[...FUNDS].reverse().map((x) => (
              <option key={x} value={x}>
                {N.fund[x]}
              </option>
            ))}
          </select>
        </Field>
        {(g.fund === 'full' || g.fund === 'part') && (
          <Group label="Nimalar qoplanadi">
            <div className="gr-chips">
              {COVERS.map((x) => (
                <label key={x} className={g.cover.includes(x) ? 'on' : ''}>
                  <input
                    type="checkbox"
                    checked={g.cover.includes(x)}
                    onChange={() =>
                      set({
                        cover: g.cover.includes(x)
                          ? g.cover.filter((y) => y !== x)
                          : [...g.cover, x],
                      })
                    }
                  />
                  {N.cover[x]}
                </label>
              ))}
            </div>
          </Group>
        )}
        <Field label="Mablag‘ izohi" note="Masalan, oylik miqdori manbada qanday yozilgani.">
          <input
            value={g.fundNote}
            maxLength={300}
            onChange={(e) => set({ fundNote: e.target.value })}
          />
        </Field>
        <Group label="Kerakli hujjatlar" bad={bad('docs')}>
          {g.docs.map((d, i) => (
            <div className="gd-line" key={i}>
              <Field label="Hujjat">
                <select
                  value={d.k}
                  onChange={(e) =>
                    set({
                      docs: g.docs.map((x, k) =>
                        k === i ? { ...x, k: e.target.value as DocKind } : x,
                      ),
                    })
                  }
                >
                  {DOC_KINDS.map((x) => (
                    <option key={x} value={x}>
                      {N.doc[x]}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={d.k === 'other' ? 'Nomi' : 'Izoh (ixtiyoriy)'}>
                <input
                  value={d.n}
                  maxLength={160}
                  onChange={(e) =>
                    set({ docs: g.docs.map((x, k) => (k === i ? { ...x, n: e.target.value } : x)) })
                  }
                />
              </Field>
              <X
                label={'Hujjatni olib tashlash ' + (i + 1)}
                onClick={() => set({ docs: g.docs.filter((_, k) => k !== i) })}
              />
            </div>
          ))}
          {g.docs.length < 20 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="justify-self-start"
              onClick={() =>
                set({
                  docs: [
                    ...g.docs,
                    { k: DOC_KINDS.find((k) => !g.docs.some((d) => d.k === k)) || 'other', n: '' },
                  ],
                })
              }
            >
              <Plus size={16} aria-hidden="true" /> Hujjat qo‘shish
            </Button>
          )}
        </Group>
      </section>
      {canSample && (
        <label className="fn-check">
          <input type="checkbox" checked={test} onChange={(e) => setTest(e.target.checked)} />
          <span>
            Bu namuna (sinash uchun)
            <small>Namuna yozuv hech qachon saytga chiqarilmaydi.</small>
          </span>
        </label>
      )}
      {!!gaps.length && <Gaps gaps={gaps} />}
      <Fault text={act.error} />
      <div className="ad-actions">
        <Button disabled={busy || act.busy || !g.title.trim()}>Qoralamani saqlash</Button>
        {cancel ? (
          <Button type="button" variant="outline" onClick={cancel}>
            Bekor qilish
          </Button>
        ) : (
          <Button asChild variant="outline">
            <a href="#ishlar/grantlar">Bekor qilish</a>
          </Button>
        )}
      </div>
    </form>
  );
}
