'use client';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { LoadFail, timeText, useAdminData } from '../kit';
import { Facts2, Fault, nameActions, useDo } from './common';
import type { BonusFlag, BonusState, BonusTask, ReferralDesk } from '@/lib/commerce/types';

/* 🎁 16.1-6: «Moliya → Takliflar». Shubhali yoki ishlatilgandan keyin manbasi qaytgan mukofotlar bo'yicha qaror.
   Umumiy Wi-Fi yoki qurilma sabab bo'lmaydi: bunday ma'lumot yig'ilmaydi ham, solishtirilmaydi ham. */
nameActions({
  'bonus.created': 'Taklif mukofoti yozildi',
  'bonus.review': 'Taklif mukofoti tekshiruvga chiqdi',
  'bonus.recheck': 'Taklif mukofoti qayta tekshirildi',
  'bonus.cancelled': 'Taklif mukofoti bekor bo‘ldi',
  'bonus.allowed': 'Taklif mukofotiga ruxsat berildi',
  'bonus.stopped': 'Taklif mukofoti rad etildi',
  'bonus.kept': 'Ishlatilgan mukofot shunday qoldirildi',
});
const FLAG: Record<BonusFlag, string> = {
  name: 'Taklif qilgan va do‘stining ismi bir xil',
  payer: 'Do‘stining xaridini taklif qilgan odamning o‘zi to‘lagan bo‘lishi mumkin',
  'same-payer': 'Bir to‘lovchi nomidan bir nechta «do‘st» xarid qilgan',
  many: 'Bir kunda juda ko‘p hisob shu havola bilan ochilgan',
  seller: 'Taklif qilgan odam shu mahsulotdan ulush oladi',
};
const STATE: Record<BonusState, [string, string]> = {
  waiting: ['Kutish muddatida', 'question'],
  review: ['Tekshirish kerak', 'question'],
  active: ['Faol', 'approved'],
  held: ['Xaridda band', 'question'],
  used: ['Ishlatilgan', 'approved'],
  cancelled: ['Bekor qilingan', 'rejected'],
  expired: ['Muddati tugagan', 'rejected'],
};
export function InvitesPanel() {
  const { data, error, busy, load } = useAdminData<ReferralDesk>('/api/referral?view=desk');
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  const s = data.sums;
  return (
    <div className="fn-report">
      <section className="panel fn-ops" aria-labelledby="fn-iv-h">
        <h3 id="fn-iv-h">Hal qilish kerak</h3>
        {!data.tasks.length && <p className="fn-empty">Tekshirish kerak bo‘lgan mukofot yo‘q.</p>}
        <ul className="fn-codes">
          {data.tasks.map((t) => (
            <Task key={t.id + t.v} t={t} onDone={load} />
          ))}
        </ul>
      </section>
      <section className="panel fn-ops" aria-labelledby="fn-iv-s">
        <h3 id="fn-iv-s">Takliflar</h3>
        <dl className="fn-count">
          <div>
            <dt>Ochilgan hisob</dt>
            <dd>{s.joined}</dd>
          </div>
          <div>
            <dt>Kutayotgan mukofot</dt>
            <dd>{s.waiting}</dd>
          </div>
          <div>
            <dt>Faol</dt>
            <dd>{s.active}</dd>
          </div>
          <div>
            <dt>Ishlatilgan</dt>
            <dd>{s.used}</dd>
          </div>
          <div>
            <dt>Bekor bo‘lgan</dt>
            <dd>{s.cancelled}</dd>
          </div>
        </dl>
        <p className="pw-note">
          Miqdor, muddat, mos mahsulot va kutish davri «Moliya → Sozlamalar»da belgilanadi.
        </p>
        <ul className="fn-rows is-plain">
          {data.recent.map((t) => (
            <li key={t.id}>
              <span className="fn-row-main">
                <b>{t.inviter}</b>
                <small>
                  do‘sti {t.friend} · {t.no} · {timeText(t.at)}
                </small>
                {(t.usedNo || t.reason) && (
                  <small>
                    {t.usedNo && 'ishlatilgan: ' + t.usedNo} {t.reason}
                  </small>
                )}
              </span>
              <span className="fn-row-side">
                <b>−{t.percent}%</b>
                <em className={'px-badge is-' + STATE[t.state][1]}>{STATE[t.state][0]}</em>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
function Task({ t, onDone }: { t: BonusTask; onDone: () => Promise<void> }) {
  const [stop, setStop] = useState(false);
  const [reason, setReason] = useState('');
  const { run, busy, error } = useDo(onDone);
  const act = (a: 'give' | 'stop' | 'keep', ok: string) =>
    run({ op: 'decide', id: t.id, v: t.v, act: a, reason: reason.trim() }, ok, '/api/referral');
  const used = t.state === 'used';
  return (
    <li>
      <header>
        <b>{t.inviter}</b>
        <strong>−{t.percent}%</strong>
        <em className={'px-badge is-' + STATE[t.state][1]}>
          {used ? 'Ishlatilgan, manbasi qaytgan' : STATE[t.state][0]}
        </em>
      </header>
      <Facts2
        rows={[
          ['Do‘sti', t.friend],
          ['Do‘stining xaridi', `${t.title} (${t.no})`],
          ['Mukofot ishlatilgan xarid', t.usedNo || ''],
          ['Yozilgan vaqt', timeText(t.at)],
        ]}
      />
      {!!t.flags.length && (
        <div className="fn-warn">
          Nega tekshiruvda:
          <ul>
            {t.flags.map((f) => (
              <li key={f}>{FLAG[f]}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="pw-note">
        {used
          ? 'Do‘stning puli qaytarilgan, chegirma esa ishlatib bo‘lingan. Tizim odamga qarz yozmaydi. Zarur bo‘lsa, u bilan o‘zingiz gaplashing.'
          : 'Belgi — ayb emas. Bir xonadagi yoki bir guruhdagi odamlar ham shunday ko‘rinishi mumkin.'}
      </p>
      {stop && (
        <label className="ad-field">
          Sabab (jurnalda qoladi)
          <input maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      )}
      <Fault text={error} />
      <div className="ad-actions">
        {used ? (
          <Button size="sm" disabled={busy} onClick={() => void act('keep', 'Shunday qoldirildi')}>
            Ko‘rib chiqdim, shunday qolsin
          </Button>
        ) : stop ? (
          <>
            <Button
              size="sm"
              variant="danger"
              disabled={busy || reason.trim().length < 3}
              onClick={() => void act('stop', 'Mukofot bekor qilindi')}
            >
              Mukofotni bekor qilish
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setStop(false)}>
              Orqaga
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" disabled={busy} onClick={() => void act('give', 'Ruxsat berildi')}>
              Mukofot berilsin
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setStop(true)}>
              Rad etish
            </Button>
          </>
        )}
      </div>
    </li>
  );
}
