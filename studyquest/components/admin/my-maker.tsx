'use client';
import { useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, Clock3, ImagePlus, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { makerAction, makerSample } from '../service-files';
import { LoadFail, isStale, useAdminData } from './kit';
import { SERVICE_KINDS, type MyMaker } from '@/lib/services';

/* 🧑‍🔧 14: ijrochining o'z sahifasi. Buyurtma fayllari bu yerga o'zi tushmaydi: namuna rasmi alohida yuklanadi. */
const ASK = {
  wait: 'Ish egasidan ruxsat kutilmoqda',
  yes: 'Ish egasi ruxsat berdi',
  no: 'Ish egasi ruxsat bermadi',
};
export function MyMakerPage() {
  const { request, toast } = useApp();
  const {
    data,
    setData,
    error,
    busy: loading,
    load,
  } = useAdminData<MyMaker>('/api/services?maker=me');
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', kinds: [] as string[], want: false });
  const [exp, setExp] = useState('');
  const [s, setS] = useState({ title: '', kind: '', order: '' });
  const [file, setFile] = useState<File | null>(null);
  const v = data?.v;
  useEffect(() => {
    if (data) setF({ name: data.name, kinds: data.kinds, want: data.want });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat yangi versiya kelganda formani yangilash
  }, [v]);
  if (error)
    return <LoadFail detail={error.message} retry={() => void load()} busy={loading === 'load'} />;
  if (!data) return <div className="skeleton" style={{ height: 180 }} />;
  async function send(job: () => Promise<{ my: MyMaker }>, done: string) {
    setBusy(true);
    try {
      setData((await job()).my);
      toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) await load();
      return false;
    } finally {
      setBusy(false);
    }
  }
  const act = (input: Record<string, unknown>, done: string) =>
    send(() => makerAction<{ my: MyMaker }>(request, 'maker', input), done);
  async function addSample(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    if (
      await send(
        () => makerSample<{ my: MyMaker }>(request, s, file),
        s.order ? 'Yuborildi. Ish egasidan ruxsat so‘raldi.' : 'Yuborildi. Administrator ko‘radi.',
      )
    ) {
      setS({ title: '', kind: '', order: '' });
      setFile(null);
    }
  }
  return (
    <div className="mm">
      <p className="muted">
        {data.open
          ? 'Sahifangiz ochiq. Ism yoki yo‘nalishni o‘zgartirsangiz, administrator qayta tasdiqlaydi.'
          : data.want
            ? 'Sahifangiz administrator tasdig‘ini kutmoqda.'
            : 'Sahifangiz yashirin. To‘ldirib, «Buyurtmachilarga ko‘rsatilsin»ni belgilang.'}
      </p>
      <form
        className="panel sc-form"
        onSubmit={(e) => {
          e.preventDefault();
          void act({ op: 'page', v: data.v, ...f, name: f.name.trim() }, 'Saqlandi.');
        }}
      >
        <label className="ad-field">
          Ko‘rinadigan ism
          <input
            className="input"
            maxLength={80}
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </label>
        <fieldset className="sc-dirs">
          <legend>Yo‘nalishlarim</legend>
          {SERVICE_KINDS.map((k) => (
            <label key={k.id}>
              <input
                type="checkbox"
                checked={f.kinds.includes(k.id)}
                onChange={(e) =>
                  setF({
                    ...f,
                    kinds: e.target.checked
                      ? [...f.kinds, k.id]
                      : f.kinds.filter((x) => x !== k.id),
                  })
                }
              />
              {k.name[0]}
            </label>
          ))}
        </fieldset>
        <label className="st-check">
          <input
            type="checkbox"
            checked={f.want}
            onChange={(e) => setF({ ...f, want: e.target.checked })}
          />
          <span>Buyurtmachilarga ko‘rsatilsin</span>
        </label>
        <Button type="submit" disabled={busy || f.name.trim().length < 2 || !f.kinds.length}>
          Saqlash
        </Button>
      </form>

      <section className="panel">
        <h3>Tajribam</h3>
        <p className="muted">Har qator administrator tekshirgandan keyin ko‘rinadi.</p>
        <ul className="ma-rows">
          {data.exp.map((x) => (
            <li key={x.id}>
              <span>
                {x.ok ? (
                  <BadgeCheck size={15} aria-label="Tasdiqlangan" />
                ) : (
                  <Clock3 size={15} aria-label="Tekshirilmoqda" />
                )}{' '}
                {x.text}
              </span>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                aria-label={'O‘chirish: ' + x.text}
                onClick={() => void act({ op: 'expDrop', id: x.id }, 'O‘chirildi.')}
              >
                <Trash2 size={15} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
        <form
          className="svc-msg-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await act({ op: 'expAdd', text: exp.trim() }, 'Tekshirishga yuborildi.'))
              setExp('');
          }}
        >
          <input
            className="input"
            maxLength={200}
            value={exp}
            onChange={(e) => setExp(e.target.value)}
            placeholder="Masalan: 3 yil grafik dizayner"
            aria-label="Yangi tajriba"
          />
          <Button
            type="submit"
            size="sm"
            variant="outline"
            disabled={busy || exp.trim().length < 5}
          >
            Qo‘shish
          </Button>
        </form>
      </section>

      <section className="panel">
        <h3>Ish namunalarim</h3>
        <p className="muted">
          Rasmda ism, telefon va boshqa shaxsiy ma’lumot bo‘lmasin. Buyurtmadan namuna faqat egasi
          ruxsat bersa ko‘rinadi.
        </p>
        {!!data.samples.length && (
          <ul className="ma-samples">
            {data.samples.map((x) => (
              <li key={x.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/services/sample?m=${encodeURIComponent(data.id)}&s=${x.id}`}
                  alt={x.title}
                  loading="lazy"
                />
                <span>
                  <b>{x.title}</b>
                  <small>
                    {x.shown
                      ? 'Sahifada ko‘rinadi'
                      : x.own || x.ask === 'yes'
                        ? 'Administrator tekshiradi'
                        : ASK[x.ask || 'wait']}
                  </small>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void act({ op: 'sampleDrop', id: x.id }, 'O‘chirildi.')}
                  >
                    O‘chirish
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <form className="sc-form" onSubmit={(e) => void addSample(e)}>
          <div className="sc-two">
            <label className="ad-field">
              Namuna nomi
              <input
                className="input"
                maxLength={100}
                value={s.title}
                onChange={(e) => setS({ ...s, title: e.target.value })}
              />
            </label>
            <label className="ad-field">
              Yo‘nalishi
              <select
                className="input"
                value={s.kind}
                onChange={(e) => setS({ ...s, kind: e.target.value })}
              >
                <option value="">Tanlang</option>
                {SERVICE_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name[0]}
                  </option>
                ))}
              </select>
            </label>
            <label className="ad-field">
              Qaysi ishdan
              <select
                className="input"
                value={s.order}
                onChange={(e) => setS({ ...s, order: e.target.value })}
              >
                <option value="">O‘z ishim (buyurtma emas)</option>
                {data.orders.map((o) => (
                  <option key={o.ref} value={o.ref}>
                    Buyurtma: {o.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="ad-field">
              Rasm (PNG, JPEG yoki WebP, 4 MB gacha)
              <input
                key={file ? 'bor' : 'yoq'}
                className="input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
              />
              {file && <small>{file.name}</small>}
            </label>
          </div>
          <Button type="submit" disabled={busy || !file || s.title.trim().length < 3 || !s.kind}>
            <ImagePlus size={15} aria-hidden="true" /> Namunani yuborish
          </Button>
        </form>
      </section>
    </div>
  );
}
