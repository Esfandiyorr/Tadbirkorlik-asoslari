'use client';
import { useState } from 'react';
import { ArrowLeft, Clock3, ImageIcon, MessageCircleQuestion } from 'lucide-react';
import { Button } from '../../ui/button';
import { LoadFail, Sheet, timeText, useAdminData } from '../kit';
import {
  BankFacts,
  Facts2,
  Fault,
  Honor,
  factsBody,
  factsReady,
  newFacts,
  sumValue,
  useDo,
} from './common';
import { money, toTiyin } from '@/lib/commerce/money';
import type { ClaimRow, FinanceDesk } from '@/lib/commerce/types';

/* ✅ 15: «To'lovlarni tekshirish» — bitta so'rov bitta qator, uch qaror: tasdiqlash, aniqlik kiritish, rad etish. */
const STATE: Record<ClaimRow['state'], string> = {
  checking: 'Tekshirish kutmoqda',
  question: 'Javob kutilmoqda',
  approved: 'Tasdiqlangan',
  rejected: 'Rad etilgan',
};
export function ClaimsDesk({ initial = '' }: { initial?: string }) {
  const [done, setDone] = useState(false);
  return initial ? (
    <ClaimPage id={initial} />
  ) : (
    <>
      <div className="fn-seg" role="group" aria-label="Ko‘rinish">
        <button
          type="button"
          className={done ? '' : 'on'}
          aria-pressed={!done}
          onClick={() => setDone(false)}
        >
          Kutayotganlar
        </button>
        <button
          type="button"
          className={done ? 'on' : ''}
          aria-pressed={done}
          onClick={() => setDone(true)}
        >
          Qaror qilinganlar
        </button>
      </div>
      {done ? <DoneList /> : <OpenList />}
    </>
  );
}
function OpenList() {
  const { data, error, busy, load } = useAdminData<FinanceDesk>('/api/finance');
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return (
    <>
      {!data.claims.length && <p className="fn-empty">Tekshirish kerak bo‘lgan to‘lov yo‘q.</p>}
      <ClaimRows rows={data.claims} />
      <IncomeWithout onDone={load} />
    </>
  );
}
function DoneList() {
  const { data, error, busy, load } = useAdminData<{ claims: ClaimRow[] }>(
    '/api/finance?view=claims',
  );
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  if (!data.claims.length) return <p className="fn-empty">Hali qaror qilingan to‘lov yo‘q.</p>;
  return <ClaimRows rows={data.claims} />;
}
function ClaimRows({ rows }: { rows: ClaimRow[] }) {
  return (
    <ul className="fn-rows">
      {rows.map((c) => (
        <li key={c.id}>
          <a href={'#ishlar/tolov/' + c.id}>
            <span className="fn-row-main">
              <b>{c.buyer.name}</b>
              <span>{c.title}</span>
              <small>
                To‘lagan: {c.payer} · {timeText(c.paidAt)}
                {c.opNo && ' · № ' + c.opNo} {c.receipt && '· chek bor'}
              </small>
            </span>
            <span className="fn-row-side">
              <b>{money(c.amount)}</b>
              {c.amount !== c.expected && c.state !== 'approved' && (
                <small className="fn-diff">kutilgan: {money(c.expected)}</small>
              )}
              <em className={'px-badge is-' + c.state}>
                {c.second ? 'Ikkinchi tushum' : STATE[c.state]}
              </em>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}

function ClaimPage({ id }: { id: string }) {
  const { data, error, busy, load } = useAdminData<{ claim: ClaimRow }>(
    '/api/finance?view=claim&id=' + encodeURIComponent(id),
  );
  if (!data)
    return error ? (
      <LoadFail
        text={error.status === 404 ? 'So‘rov topilmadi' : undefined}
        detail={error.status === 404 ? undefined : error.message}
        retry={load}
        busy={!!busy}
      />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return <ClaimCard key={data.claim.id + data.claim.v} claim={data.claim} reload={load} />;
}
function ClaimCard({ claim: c, reload }: { claim: ClaimRow; reload: () => Promise<void> }) {
  const [mode, setMode] = useState<'' | 'approve' | 'ask' | 'reject'>('');
  const [facts, setFacts] = useState(() => newFacts(c.amount, c.paidAt));
  const [text, setText] = useState('');
  const [honor, setHonor] = useState<boolean | null>(null);
  const { run, busy, error, setError } = useDo(reload);
  const open = c.state === 'checking' || c.state === 'question';
  const sum = toTiyin(sumValue(facts.amount));
  const ask = !!c.disc?.ask;
  // chegirma saqlanmasa — to'liq narx kutiladi
  const due = ask && honor === false ? c.expected + c.disc!.off : c.expected;
  const go = (m: typeof mode) => {
    setError('');
    setText('');
    setMode(m);
  };
  return (
    <article className="fn-claim panel">
      <a className="cb-back" href="#ishlar/tolov">
        <ArrowLeft size={16} aria-hidden="true" /> Hamma to‘lovlar
      </a>
      <header>
        <span>
          <small>
            {c.kind === 'course' ? 'Kurs' : 'Xizmat'} · {c.no}
          </small>
          <h2>{c.title}</h2>
        </span>
        <em className={'px-badge is-' + c.state}>{STATE[c.state]}</em>
      </header>
      {c.second && (
        <p className="fn-warn" role="status">
          Bu buyurtma avval to‘langan. Tasdiqlansa, pul «Ortiqcha tushum»ga yoziladi — ikkinchi kurs
          yoki huquq ochilmaydi.
        </p>
      )}
      {c.alike > 0 && (
        <p className="fn-warn" role="status">
          Shu ism va summa bilan yana {c.alike} ta so‘rov bor. Bu takror degani emas: har birini
          bank operatsiyasi raqami bilan ajrating.
        </p>
      )}
      {c.late && (
        <p className="fn-warn" role="status">
          {ask
            ? 'Chegirma muddati tugaganidan keyin yuborilgan. Tasdiqlashda chegirmani saqlash yoki saqlamaslikni o‘zingiz tanlaysiz. Foydalanuvchidan avtomatik qo‘shimcha pul so‘ralmaydi.'
            : 'Narx muddati tugaganidan keyin yuborilgan. Pul bankda bo‘lsa, odatdagidek tasdiqlang.'}
        </p>
      )}
      <Facts2
        rows={[
          ['Kim uchun', c.buyer.name + (c.buyer.group ? ` (${c.buyer.group})` : '')],
          ['Kim to‘lagan', c.payer],
          [
            'Chegirma',
            c.disc && `${c.disc.label}: ${money(c.disc.list)} dan −${money(c.disc.off)}`,
          ],
          ['Kutilgan summa', money(c.expected)],
          [
            'Bildirilgan summa',
            <span key="s" className={c.amount !== c.expected ? 'fn-diff' : ''}>
              {money(c.amount)}
            </span>,
          ],
          ['To‘langan vaqt', timeText(c.paidAt)],
          ['Tranzaksiya raqami', c.opNo || 'yozilmagan'],
          ['Avval tasdiqlangan', c.received ? money(c.received) : ''],
          ['Yuborilgan', timeText(c.at)],
          ['Rad etish sababi', c.reason],
        ]}
      />
      {c.receipt ? (
        <a
          className="fn-receipt"
          href={'/api/pay?receipt=' + c.id}
          target="_blank"
          rel="noreferrer"
        >
          <img src={'/api/pay?receipt=' + c.id} alt="To‘lov cheki" loading="lazy" />
          <span>
            <ImageIcon size={16} aria-hidden="true" /> Chekni kattalashtirish
          </span>
        </a>
      ) : (
        <p className="muted">Chek biriktirilmagan. Bu xato emas — bankdan tekshiring.</p>
      )}
      <p className="pw-note">
        Chek yoki ism o‘zi to‘lovni isbotlamaydi — bank ko‘chirmasiga qarang.
      </p>
      {!!c.thread.length && (
        <ul className="pw-thread">
          {c.thread.map((m, i) => (
            <li key={i} className={'is-' + m.by}>
              <small>
                {m.by === 'admin' ? 'Administrator' : c.buyer.name} · {timeText(m.at)}
              </small>
              {m.text}
            </li>
          ))}
        </ul>
      )}
      {open && !mode && (
        <div className="ad-actions">
          <Button onClick={() => go('approve')}>Tasdiqlash</Button>
          <Button variant="outline" onClick={() => go('ask')}>
            <MessageCircleQuestion size={16} aria-hidden="true" />
            Aniqlik kiritish
          </Button>
          <Button variant="outline" onClick={() => go('reject')}>
            Rad etish
          </Button>
        </div>
      )}
      {mode === 'approve' && (
        <form
          className="fn-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                {
                  op: 'approve',
                  id: c.id,
                  v: c.v,
                  ...factsBody(facts),
                  ...(ask ? { honor } : {}),
                },
                'To‘lov tasdiqlandi',
              )
            )
              setMode('');
          }}
        >
          <h3>Tasdiqlash</h3>
          <BankFacts value={facts} onChange={setFacts} />
          {ask && (
            <Honor
              value={honor}
              onChange={setHonor}
              text={`Saqlansa kutiladi: ${money(c.expected)}. Saqlanmasa: ${money(c.expected + c.disc!.off)}.`}
            />
          )}
          <div className="fn-effect">
            <b>Tasdiqlansa:</b>
            <ul>
              {c.second ? (
                <li>{money(sum)} ortiqcha tushum sifatida yoziladi, yangi huquq ochilmaydi.</li>
              ) : sum >= due ? (
                <>
                  <li>
                    {c.buyer.name}: {c.opens}.
                  </li>
                  {sum > due && <li>{money(sum - due)} ortiqcha — alohida tekshiruvga chiqadi.</li>}
                </>
              ) : (
                <li>
                  Hali ochilmaydi: yana {money(due - sum)} to‘lash kerakligi foydalanuvchiga
                  yoziladi.
                </li>
              )}
              {c.share && sum > 0 && honor !== false && (
                <li>
                  {c.kind === 'course' ? 'O‘qituvchi' : 'Ijrochi'} ulushi ({c.share.payee}): shu
                  to‘lovdan {money(c.share.amount)}.
                </li>
              )}
            </ul>
          </div>
          <Fault text={error} />
          <div className="ad-actions">
            <Button type="submit" disabled={busy || !factsReady(facts) || (ask && honor === null)}>
              Tasdiqlash
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => go('')}>
              Orqaga
            </Button>
          </div>
        </form>
      )}
      {(mode === 'ask' || mode === 'reject') && (
        <form
          className="fn-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await run(
              mode === 'ask'
                ? { op: 'ask', id: c.id, v: c.v, text: text.trim() }
                : { op: 'reject', id: c.id, v: c.v, reason: text.trim() },
              mode === 'ask' ? 'Savol yuborildi' : 'So‘rov rad etildi',
            );
            if (ok) setMode('');
          }}
        >
          <h3>{mode === 'ask' ? 'Aniqlik kiritish' : 'Rad etish'}</h3>
          <label className="ad-field">
            {mode === 'ask' ? 'Savolingiz' : 'Qisqa sabab (foydalanuvchi ko‘radi)'}
            <textarea
              required
              minLength={3}
              maxLength={mode === 'ask' ? 500 : 300}
              value={text}
              placeholder={
                mode === 'ask'
                  ? 'Masalan: bankda bu vaqtda tushum ko‘rinmadi. Vaqtini aniqlab bering.'
                  : 'Masalan: bankda bunday tushum topilmadi.'
              }
              onChange={(e) => setText(e.target.value)}
            />
            <small>
              {mode === 'ask'
                ? 'Foydalanuvchi shu so‘rovning o‘zida javob beradi. Qayta pul so‘ralmaydi.'
                : 'Foydalanuvchi ma’lumotni tuzatib, qayta yubora oladi.'}
            </small>
          </label>
          <Fault text={error} />
          <div className="ad-actions">
            <Button
              type="submit"
              variant={mode === 'reject' ? 'danger' : 'default'}
              disabled={busy || text.trim().length < 3}
            >
              {mode === 'ask' ? 'Savolni yuborish' : 'Rad etish'}
            </Button>
            <Button type="button" variant="ghost" disabled={busy} onClick={() => go('')}>
              Orqaga
            </Button>
          </div>
        </form>
      )}
      {!open && (
        <p className="muted">
          <Clock3 size={15} aria-hidden="true" /> Qaror qilingan. Tarixi: «Moliya → Qaytarish»da
          buyurtma raqami bo‘yicha.
        </p>
      )}
    </article>
  );
}

/** Foydalanuvchi «To'lov qildim»ni bosmagan, lekin bankda pul ko'rindi. */
function IncomeWithout({ onDone }: { onDone: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [no, setNo] = useState('');
  const [facts, setFacts] = useState(() => newFacts());
  const [honor, setHonor] = useState<boolean | null>(null);
  const { run, busy, error, code } = useDo(onDone);
  // server so'ragandagina chiqadi: shu buyurtmada muddati o'tgan chegirma bor
  const ask = code === 'HONOR' || honor !== null;
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Bankda pul bor, lekin xabar yo‘q
      </Button>
      {open && (
        <Sheet title="Xabarsiz tushum" onClose={() => setOpen(false)}>
          <form
            className="fn-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const body = {
                op: 'income',
                no,
                ...factsBody(facts),
                ...(honor === null ? {} : { honor }),
              };
              if (await run(body, 'Tushum yozildi')) {
                setOpen(false);
                setNo('');
                setHonor(null);
                setFacts(newFacts());
              }
            }}
          >
            <p className="ad-text">
              Bank izohidagi buyurtma raqamini yozing. Buyurtma avval to‘langan bo‘lsa, pul alohida
              «Ortiqcha tushum»ga chiqadi.
            </p>
            <label className="ad-field">
              Buyurtma raqami
              <input
                required
                value={no}
                placeholder="US-XXXXXXXX"
                autoCapitalize="characters"
                onChange={(e) => {
                  setNo(e.target.value.toUpperCase());
                  setHonor(null);
                }}
              />
            </label>
            <BankFacts value={facts} onChange={setFacts} />
            {ask && <Honor value={honor} onChange={setHonor} />}
            <Fault text={error} />
            <div className="ad-actions">
              <Button type="submit" disabled={busy || !factsReady(facts) || no.trim().length < 11}>
                Tushumni yozish
              </Button>
            </div>
          </form>
        </Sheet>
      )}
    </>
  );
}
