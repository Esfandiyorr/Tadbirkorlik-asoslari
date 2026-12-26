'use client';
import { useState, type FormEvent } from 'react';
import { ArrowLeft, BadgeCheck, Paperclip, Undo2 } from 'lucide-react';
import { Button } from '../ui/button';
import { LoadFail, Sheet, timeText, useAdminData } from './kit';
import { Facts2, Fault, useDo } from './finance/common';
import { periodText, type PassportCase } from '@/lib/passport';
import { passportWords, type Say } from '@/lib/passport-text';

/* 👩‍💼 19: «Pasport hujjatlari» (#ishlar/pasport) — odam yozuvini tasdiqlovchi hujjat bilan yuborgan. Xodim hujjatni ochib,
   nomi, tashkiloti va sanasini solishtiradi. O'z yozuvi navbatda ko'rinmaydi. Ruxsatni server tekshiradi. */
const API = '/api/passport';
/** Xodimlar bo'limi doim o'zbekcha: nomlar foydalanuvchi sahifasidagi bilan bir xil. */
const uz: Say = (v, _en, _ru, _key, vars) =>
  v.replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? ''));
const W = passportWords(uz);

export function PassportDesk({ initial = '' }: { initial?: string }) {
  const { data, error, busy, load } = useAdminData<{ list: PassportCase[] }>(API + '?view=desk');
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  const one = initial && data.list.find((x) => x.id === initial);
  if (one) return <Case key={one.id + one.v} x={one} done={load} />;
  return (
    <>
      {initial && (
        <p className="ad-text" role="status">
          Bu yozuv navbatda yo‘q: egasi qaytarib olgan yoki qaror chiqqan.
        </p>
      )}
      {data.list.length ? (
        <ul className="fn-rows">
          {data.list.map((x) => (
            <li key={x.id}>
              <a href={'#ishlar/pasport/' + x.id}>
                <span className="fn-row-main">
                  <b>{x.data.title}</b>
                  <span>
                    {x.name} · {W.kind[x.kind]}
                  </span>
                  <small>Yuborilgan: {timeText(x.at)}</small>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="fn-empty">Tekshiruv kutayotgan hujjat yo‘q.</p>
      )}
    </>
  );
}
function Case({ x, done }: { x: PassportCase; done: () => Promise<void> }) {
  const [back, setBack] = useState(false);
  const [text, setText] = useState('');
  const [seen, setSeen] = useState(false);
  const act = useDo(done);
  const d = x.data;
  return (
    <article className="fn-claim panel">
      <a className="cb-back" href="#ishlar/pasport">
        <ArrowLeft size={16} aria-hidden="true" /> Hamma hujjatlar
      </a>
      <header>
        <span>
          <small>Yuborilgan: {timeText(x.at)}</small>
          <h2>{d.title}</h2>
        </span>
      </header>
      <Facts2
        rows={[
          ['Egasi', x.name],
          ['Turi', W.kind[x.kind]],
          ['Tashkilot', d.org],
          ['Daraja', d.level && W.levelText(d.level)],
          [x.kind === 'document' ? 'Berilgan' : 'Muddati', periodText(d, W.now)],
          [
            'Tavsif',
            d.text && (
              <span key="t" className="cr-pre">
                {d.text}
              </span>
            ),
          ],
          [
            'Havola',
            d.link && (
              <a key="l" href={d.link} target="_blank" rel="noreferrer noopener">
                {d.link}
              </a>
            ),
          ],
        ]}
      />
      {x.file && (
        <ul className="cr-proofs">
          <li>
            <a
              href={API + '?file=' + encodeURIComponent(x.file.id)}
              target="_blank"
              rel="noreferrer"
              onClick={() => setSeen(true)}
            >
              <Paperclip size={14} aria-hidden="true" /> {x.file.name}
            </a>
          </li>
        </ul>
      )}
      <p className="ad-text">
        Tasdiqlasangiz, yozuv yonida «UniStay tasdiqlagan» belgisi chiqadi. Hujjatdagi ism, nom,
        tashkilot va sana yozuvdagidek bo‘lsin. Shubha bo‘lsa — sababini yozib qaytaring.
      </p>
      <Fault text={act.error} />
      <div className="ad-actions">
        <Button
          disabled={act.busy || !seen}
          onClick={() => void act.run({ op: 'approve', id: x.id, v: x.v }, 'Tasdiqlandi', API)}
        >
          <BadgeCheck size={17} aria-hidden="true" /> Tasdiqlash
        </Button>
        <Button variant="outline" disabled={act.busy} onClick={() => setBack(true)}>
          <Undo2 size={17} aria-hidden="true" /> Qaytarish
        </Button>
      </div>
      {!seen && <small className="muted">Tasdiqlash uchun avval hujjatni oching.</small>}
      {back && (
        <Sheet title="Yozuvni qaytarish" onClose={() => setBack(false)}>
          <form
            className="fn-form"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              void act.run({ op: 'return', id: x.id, v: x.v, text }, 'Qaytarildi', API);
            }}
          >
            <label className="ad-field">
              Sababi (egasi ko‘radi)
              <textarea
                required
                minLength={5}
                maxLength={500}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
            <Fault text={act.error} />
            <div className="ad-actions">
              <Button disabled={act.busy || text.trim().length < 5}>Qaytarish</Button>
            </div>
          </form>
        </Sheet>
      )}
    </article>
  );
}
