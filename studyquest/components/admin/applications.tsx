'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, Paperclip } from 'lucide-react';
import { Button } from '../ui/button';
import { LoadFail, Sheet, timeText, useAdminData } from './kit';
import { Facts2, Fault, Reconfirm, actionText, nameActions, useDo } from './finance/common';
import { stamp } from '@/lib/commerce/time';
import type { ApplyCase, ApplyDesk, ApplyRow, ApplyState, FileKind } from '@/lib/teacher-apply';

/* 🎓 16.1-7: «O'qituvchilik arizalari» (#ishlar/ariza). Administrator hujjatni ko'radi, savol beradi, rad etadi yoki
   (parol va 2FA kodi bilan) tasdiqlaydi. Guruh biriktirish va kursni nashr qilish — alohida bo'limlarda. */
nameActions({
  'apply.sent': 'Ariza yuborildi',
  'apply.answered': 'Ariza egasi javob berdi',
  'apply.asked': 'Qo‘shimcha ma’lumot so‘raldi',
  'apply.withdrawn': 'Ariza qaytarib olindi',
  'apply.approved': 'Tasdiqlandi',
  'apply.rejected': 'Rad etildi',
  'apply.docs_removed': 'Hujjatlar muddati tugab, o‘chirildi',
});
const API = '/api/teacher-apply';
const KIND: Record<FileKind, string> = {
  diploma: 'Diplom',
  certificate: 'Sertifikat',
  lesson: 'Namunaviy dars',
};
const STATE: Record<ApplyState, [string, string]> = {
  draft: ['Qoralama', 'question'],
  sent: ['Qaror kutmoqda', 'checking'],
  question: ['Javob kutilmoqda', 'question'],
  approved: ['Tasdiqlangan', 'approved'],
  rejected: ['Rad etilgan', 'rejected'],
  withdrawn: ['Qaytarib olingan', 'rejected'],
};
const Badge = ({ s }: { s: ApplyState }) => (
  <em className={'px-badge is-' + STATE[s][1]}>{STATE[s][0]}</em>
);

export function ApplicationsDesk({ initial = '' }: { initial?: string }) {
  const [closed, setClosed] = useState(false);
  if (initial) return <CasePage id={initial} />;
  return (
    <>
      <div className="fn-seg" role="group" aria-label="Ko‘rinish">
        {(
          [
            [false, 'Ochiq'],
            [true, 'Yopilgan'],
          ] as const
        ).map(([v, name]) => (
          <button
            key={name}
            type="button"
            className={closed === v ? 'on' : ''}
            aria-pressed={closed === v}
            onClick={() => setClosed(v)}
          >
            {name}
          </button>
        ))}
      </div>
      <List key={String(closed)} closed={closed} />
    </>
  );
}
function List({ closed }: { closed: boolean }) {
  const { data, error, busy, load } = useAdminData<ApplyDesk>(
    API + '?view=desk' + (closed ? '&closed=1' : ''),
  );
  const [term, setTerm] = useState(false);
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return (
    <>
      <div
        className={data.docDays ? 'ta-term' : 'fn-warn'}
        role={data.docDays ? undefined : 'status'}
      >
        <span>
          {data.docDays
            ? `Hujjatlar qarordan keyin ${data.docDays} kun saqlanadi.`
            : 'Hujjatlarni saqlash muddati belgilanmagan. Shu sababli hech kim ariza yubora olmaydi.'}
        </span>
        {data.setTerm ? (
          <Button
            size="sm"
            variant={data.docDays ? 'outline' : 'default'}
            onClick={() => setTerm(true)}
          >
            {data.docDays ? 'O‘zgartirish' : 'Muddatni belgilash'}
          </Button>
        ) : (
          !data.docDays && <small>Muddatni moliyaviy vakolati bor administrator belgilaydi.</small>
        )}
      </div>
      {data.list.length ? (
        <ul className="fn-rows">
          {data.list.map((r) => (
            <Row key={r.id} r={r} />
          ))}
        </ul>
      ) : (
        <p className="fn-empty">{closed ? 'Yopilgan ariza yo‘q.' : 'Yangi ariza yo‘q.'}</p>
      )}
      {term && (
        <TermSheet
          days={data.docDays}
          onClose={() => setTerm(false)}
          done={async () => {
            setTerm(false);
            await load();
          }}
        />
      )}
    </>
  );
}
const Row = ({ r }: { r: ApplyRow }) => (
  <li>
    <a href={'#ishlar/ariza/' + r.id}>
      <span className="fn-row-main">
        <b>{r.name}</b>
        <span>{r.direction}</span>
        <small>
          {r.specialty} · {r.files ? r.files + ' ta fayl' : 'faylsiz'} · {timeText(r.upd)}
        </small>
      </span>
      <span className="fn-row-side">
        <Badge s={r.state} />
      </span>
    </a>
  </li>
);
function TermSheet({
  days,
  onClose,
  done,
}: {
  days: number | null;
  onClose: () => void;
  done: () => Promise<void>;
}) {
  const [n, setN] = useState(days ? String(days) : '');
  const [secret, setSecret] = useState({ password: '', code: '' });
  const act = useDo(done);
  return (
    <Sheet title="Hujjatlarni saqlash muddati" onClose={onClose}>
      <form
        className="fn-form"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          void act.run({ op: 'term', days: Number(n), ...secret }, 'Muddat saqlandi', API);
        }}
      >
        <p className="ad-text">
          Muddat ariza yozayotgan odamga ko‘rsatiladi. Qaror chiqqach, shuncha kundan keyin diplom
          va boshqa fayllar serverdan o‘chadi. Allaqachon yuborilgan arizalarda oldingi muddat
          qoladi.
        </p>
        <label className="ad-field">
          Necha kun
          <input
            required
            inputMode="numeric"
            maxLength={4}
            value={n}
            onChange={(e) => setN(e.target.value.replace(/\D/g, ''))}
          />
        </label>
        <Reconfirm value={secret} onChange={setSecret} />
        <Fault text={act.error} />
        <div className="ad-actions">
          <Button disabled={act.busy || !(Number(n) >= 1 && Number(n) <= 3650)}>Saqlash</Button>
        </div>
      </form>
    </Sheet>
  );
}

function CasePage({ id }: { id: string }) {
  const { data, error, busy, load } = useAdminData<ApplyCase>(
    API + '?view=one&id=' + encodeURIComponent(id),
  );
  if (!data)
    return error ? (
      <LoadFail
        text={error.status === 404 ? 'Ariza topilmadi yoki qaytarib olingan' : undefined}
        detail={error.status === 404 ? undefined : error.message}
        retry={load}
        busy={!!busy}
      />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return <Card key={data.app.id + data.app.v} c={data} reload={load} />;
}
type Mode = '' | 'ask' | 'reject' | 'approve';
function Card({ c, reload }: { c: ApplyCase; reload: () => Promise<void> }) {
  const [mode, setMode] = useState<Mode>('');
  const { app, person: p } = c;
  const d = app.data;
  const open = app.state === 'sent' || app.state === 'question';
  return (
    <article className="fn-claim panel">
      <a className="cb-back" href="#ishlar/ariza">
        <ArrowLeft size={16} aria-hidden="true" /> Hamma arizalar
      </a>
      <header>
        <span>
          <small>Yuborilgan: {app.sentAt ? timeText(app.sentAt) : '—'}</small>
          <h2>{p.name}</h2>
        </span>
        <Badge s={app.state} />
      </header>
      <Facts2
        rows={[
          ['Mutaxassisligi', d.specialty],
          ['Tajriba', `${d.years ?? 0} yil`],
          [
            'Qayerda ishlagan',
            <span key="e" className="cr-pre">
              {d.experience}
            </span>,
          ],
          ['O‘qitmoqchi', d.direction],
          [
            'Namunaviy dars',
            d.lesson ? (
              <span key="l" className="cr-pre">
                {d.lesson}
              </span>
            ) : (
              ''
            ),
          ],
          [
            'Video havolasi',
            d.link ? (
              <a key="v" href={d.link} target="_blank" rel="noreferrer noopener">
                {d.link}
              </a>
            ) : (
              ''
            ),
          ],
        ]}
      />
      {app.files.length ? (
        <ul className="cr-proofs">
          {app.files.map((f) => (
            <li key={f.id}>
              <a href={API + '?file=' + encodeURIComponent(f.id)} target="_blank" rel="noreferrer">
                <Paperclip size={14} aria-hidden="true" /> {KIND[f.kind]}: {f.name}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pw-note">
          {app.docsUntil && app.docsUntil <= Date.now()
            ? 'Hujjatlarning saqlash muddati tugagan.'
            : 'Hujjat qo‘shilmagan.'}
        </p>
      )}
      <p className="pw-note">
        {app.docsUntil
          ? app.docsUntil > Date.now() &&
            `Hujjatlar ${stamp(app.docsUntil)} da o‘chadi. Har ochilishi jurnalga yoziladi.`
          : `Hujjatlar qarordan keyin ${app.docDays} kun saqlanadi. Har ochilishi jurnalga yoziladi.`}
      </p>
      {(!!app.thread.length || app.answer) && (
        <ul className="pw-thread">
          {app.thread.map((t, i) => (
            <li key={i} className={t.by === 'admin' ? 'is-admin' : ''}>
              <small>
                {t.by === 'admin' ? 'Administrator' : p.name} · {timeText(t.at)}
              </small>
              {t.text}
            </li>
          ))}
          {app.answer && (
            <li className="is-admin">
              <small>Qaror</small>
              {app.answer}
            </li>
          )}
        </ul>
      )}
      <details className="svc-details">
        <summary>Hisobi haqida</summary>
        <Facts2
          rows={[
            ['Login', p.login],
            ['Hozirgi vakolati', p.role === 'teacher' ? 'O‘qituvchi' : roleText(p.role)],
            ['Guruhi', p.group || 'guruhsiz'],
            ['Xaridlari', p.purchases ? p.purchases + ' ta' : 'yo‘q'],
            ['Ro‘yxatdan o‘tgan', timeText(p.since)],
            [
              'Oldingi arizalari',
              p.before.length
                ? p.before.map((b) => `${STATE[b.state][0]} (${timeText(b.at)})`).join(', ')
                : 'yo‘q',
            ],
          ]}
        />
      </details>
      {open && c.own && (
        <p className="fn-warn" role="status">
          Bu o‘z arizangiz. Qarorni boshqa administrator chiqaradi.
        </p>
      )}
      {open && !c.own && !mode && (
        <div className="ad-actions">
          <Button onClick={() => setMode('approve')}>Tasdiqlash</Button>
          <Button variant="outline" onClick={() => setMode('ask')}>
            Qo‘shimcha ma’lumot so‘rash
          </Button>
          <Button variant="outline" onClick={() => setMode('reject')}>
            Rad etish
          </Button>
        </div>
      )}
      {open && !c.own && mode && (
        <Decide key={mode} c={c} mode={mode} reload={reload} back={() => setMode('')} />
      )}
      {app.state === 'approved' && (
        <p className="pw-note">
          Keyingi ishlar alohida: guruh biriktirish — <a href="#hisoblar">Hisoblar</a>, kurslarini
          ko‘rib chiqish — <a href="#muharrir">Kurs muharriri</a>.
        </p>
      )}
      <details className="svc-details">
        <summary>Tarix · {c.log.length}</summary>
        <ul className="fn-log">
          {c.log.map((h, i) => (
            <li key={i}>
              <small>
                {timeText(h.at)} · {h.by}
              </small>
              <span>
                {actionText(h.action)}
                {h.reason && `: ${h.reason}`}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
const roleText = (r: string) =>
  ({ executor: 'Xizmat ijrochisi', moderator: 'Moderator', mentor: 'Mentor', partner: 'Hamkor' })[
    r
  ] || 'Foydalanuvchi';
const MODES: Record<
  Exclude<Mode, ''>,
  { title: string; label: string; button: string; done: string }
> = {
  ask: {
    title: 'Qo‘shimcha ma’lumot so‘rash',
    label: 'Savolingiz',
    button: 'Savolni yuborish',
    done: 'Savol yuborildi',
  },
  reject: {
    title: 'Rad etish',
    label: 'Sababi (ariza egasi ko‘radi)',
    button: 'Arizani rad etish',
    done: 'Ariza rad etildi',
  },
  approve: {
    title: 'Tasdiqlash',
    label: 'Izoh, ixtiyoriy (ariza egasi ko‘radi)',
    button: 'O‘qituvchi qilish',
    done: 'O‘qituvchi vakolati qo‘shildi',
  },
};
function Decide({
  c,
  mode,
  reload,
  back,
}: {
  c: ApplyCase;
  mode: Exclude<Mode, ''>;
  reload: () => Promise<void>;
  back: () => void;
}) {
  const [text, setText] = useState('');
  const [secret, setSecret] = useState({ password: '', code: '' });
  const act = useDo(reload);
  const m = MODES[mode];
  return (
    <form
      className="fn-form"
      onSubmit={(e) => {
        e.preventDefault();
        void act.run(
          { op: mode, id: c.app.id, v: c.app.v, text, ...(mode === 'approve' ? secret : {}) },
          m.done,
          API,
        );
      }}
    >
      <h3>{m.title}</h3>
      {mode === 'approve' && (
        <ul className="fn-effect">
          <li>{c.person.name} hisobiga o‘qituvchi vakolati qo‘shiladi.</li>
          <li>Guruhi, xaridlari, ballari va boshqa vakolatlari o‘zgarmaydi.</li>
          <li>Guruh o‘zi biriktirilmaydi, kurslari ham sizning ko‘rigingizsiz chiqmaydi.</li>
        </ul>
      )}
      <label className="ad-field">
        {m.label}
        <textarea
          rows={3}
          required={mode !== 'approve'}
          minLength={mode === 'approve' ? undefined : 5}
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {mode === 'approve' && <Reconfirm value={secret} onChange={setSecret} />}
      <Fault text={act.error} />
      <div className="ad-actions">
        <Button variant={mode === 'reject' ? 'danger' : 'default'} disabled={act.busy}>
          {m.button}
        </Button>
        <Button type="button" variant="outline" disabled={act.busy} onClick={back}>
          Orqaga
        </Button>
      </div>
    </form>
  );
}
