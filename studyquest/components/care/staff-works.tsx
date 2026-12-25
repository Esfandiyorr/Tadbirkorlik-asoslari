'use client';
import { useState } from 'react';
import { Eye, FileUp, ImageIcon, MapPin, Send } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Sheet, isStale, timeText } from '../admin/kit';
import { servicesAct } from '../service-files';
import { SamplePage, pageUrl, pinsOf } from './viewer';
import { responseError } from '@/lib/outcome';
import {
  FILE_TYPES,
  fileSize,
  type FixMark,
  type ServicesAdminView,
  type WorkOrder,
  type WorkVersion,
  type WorkView,
} from '@/lib/services';

/* 📦 16.1-1: ijrochi va administrator uchun — mijoz ko'radigan namuna, versiyalar va yuborish tugmasi.
   Namuna yasalmasa asl fayl hech qachon yuborilmaydi: «alohida namuna yuklang» deb shu yerning o'zida so'raladi. */
type Shown = Pick<WorkVersion, 'pages' | 'total' | 'from'> & { n: number };
const FROM = {
  auto: 'fayldan avtomatik',
  own: 'alohida yuklangan',
  none: 'namunasiz (asl fayl ochiq)',
} as const;

export function SampleSheet({
  product,
  shown: w,
  marks,
  title,
  onClose,
}: {
  product: string;
  shown: Shown;
  marks?: FixMark[];
  title: string;
  onClose: () => void;
}) {
  return (
    <Sheet wide title={title} onClose={onClose}>
      <div className="cr-view">
        <p className="pw-note">
          Mijoz aynan shuni ko‘radi. Suv belgisi rasmning o‘ziga bosilgan
          {w.total > w.pages.length
            ? `; jami ${w.total} sahifadan ${w.pages.length} tasi ko‘rsatiladi`
            : ''}
          .
        </p>
        <div className="cr-pages">
          {w.pages.map((p, i) => (
            <SamplePage
              key={i}
              src={pageUrl(product, w.n, i)}
              w={p.w}
              h={p.h}
              no={i}
              pins={pinsOf(marks, w.n, i)}
            />
          ))}
        </div>
      </div>
    </Sheet>
  );
}

export function StaffWorks({
  order: o,
  who,
  can,
  onDone,
  reload,
}: {
  order: WorkOrder;
  who: 'admin' | 'exec';
  /** hozir yuborish mumkinmi (bosqich va kelishuv bo'yicha) */
  can: boolean;
  onDone: (v: WorkView | ServicesAdminView) => void;
  reload: () => Promise<void>;
}) {
  const { request, toast } = useApp();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  /** server «alohida namuna kerak» dedi */
  const [need, setNeed] = useState(false);
  const [note, setNote] = useState('');
  const [pick, setPick] = useState('');
  const [show, setShow] = useState<{ v: Shown; title: string } | null>(null);
  const key = o.uk + '/' + o.id;
  const outs = o.files.filter((f) => f.side === 'out');
  const works = [...(o.works || [])].reverse();
  const pre = o.sampleNow;
  const pages = pick
    .split(/[^\d]+/)
    .map(Number)
    .filter((n) => n > 0 && n < 1000)
    .slice(0, 5);

  async function call(input: Record<string, unknown>, name: string, done: string) {
    setBusy(name);
    setError('');
    try {
      const r = await servicesAct<{ work?: WorkView; admin?: ServicesAdminView }>(
        request,
        who === 'exec' ? 'work' : 'admin',
        { uk: o.uk, id: o.id, ...input },
      );
      onDone((r.work || r.admin)!);
      setNeed(false);
      setNote('');
      toast(done);
    } catch (e) {
      setError((e as Error).message);
      if ((e as { code?: string }).code === 'SAMPLE') setNeed(true);
      if (isStale(e)) await reload();
    } finally {
      setBusy('');
    }
  }
  async function own(file: File | undefined) {
    if (!file) return;
    setBusy('own');
    setError('');
    try {
      const form = new FormData();
      form.append('input', JSON.stringify({ op: 'sample', who, o: key }));
      form.append('file', file);
      const r = await request('/api/order-care', { method: 'POST', body: form });
      if (!r.ok) throw await responseError(r);
      const v = (await r.json()) as { work?: WorkView; admin?: ServicesAdminView };
      onDone((v.work || v.admin)!);
      setNeed(false);
      toast('Namuna saqlandi. Endi yuborishingiz mumkin.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy('');
    }
  }
  const ready = outs.length > 0 || !!o.link;
  const isPdf = outs.some((f) => f.ext === 'pdf');
  return (
    <section className="cr-staff" aria-label="Mijoz ko‘radigan namuna">
      {!!o.marks?.length && <Marks marks={o.marks} />}
      {can && ready && (
        <>
          <b className="svc-sub">Mijoz ko‘radigan namuna</b>
          <p className="pw-note">
            Mijozga to‘lovgacha faqat suv belgili namuna ko‘rinadi. Asl fayl va havola to‘lov to‘liq
            tasdiqlangach ochiladi.
          </p>
          {pre ? (
            <div className="cr-ready">
              <ImageIcon size={18} aria-hidden="true" />
              <span>
                <b>Namuna tayyor</b>
                <small>
                  {pre.pages.length} sahifa · {FROM[pre.from]} · {timeText(pre.at)}
                </small>
              </span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShow({ v: { ...pre, n: 0 }, title: 'Yuboriladigan namuna' })}
              >
                <Eye size={15} aria-hidden="true" /> Ko‘rish
              </Button>
            </div>
          ) : (
            <p className="muted">
              Tayyorlamasangiz, server yuborishda birinchi sahifalardan yasaydi.
            </p>
          )}
          {who === 'exec' && (
            <form
              className="cr-pick"
              onSubmit={(e) => {
                e.preventDefault();
                void call({ op: 'sample', pages }, 'sample', 'Namuna tayyorlandi.');
              }}
            >
              {isPdf && (
                <label className="ad-field">
                  PDF’dan qaysi sahifalar ko‘rsatilsin? (ko‘pi bilan 5 ta)
                  <input
                    className="input"
                    inputMode="numeric"
                    value={pick}
                    onChange={(e) => setPick(e.target.value)}
                    placeholder="1, 3, 7 — bo‘sh qoldirilsa boshidagilar"
                  />
                </label>
              )}
              <Button type="submit" size="sm" variant="outline" disabled={!!busy}>
                {busy === 'sample' ? 'Tayyorlanmoqda…' : 'Namunani oldindan ko‘rish'}
              </Button>
            </form>
          )}
          <label className={'svc-attach-btn is-small' + (need ? ' is-need' : '')}>
            <FileUp size={15} aria-hidden="true" />
            {busy === 'own' ? 'Yuklanmoqda…' : 'Alohida namuna yuklash (PDF yoki rasm)'}
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp"
              disabled={!!busy}
              onChange={(e) => {
                void own(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
          {need && (
            <p className="fn-warn" role="status">
              Bu turdagi fayldan namuna yasab bo‘lmadi. Mijozga hech narsa yuborilmadi. Ishning bir
              qismini PDF yoki rasm qilib yuklang, keyin qayta yuboring.
            </p>
          )}
        </>
      )}
      {error && !need && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {can && who === 'exec' && (
        <form
          className="cr-send"
          onSubmit={(e) => {
            e.preventDefault();
            void call(
              { op: 'submit', ...(note.trim() ? { note: note.trim() } : {}) },
              'send',
              'Ko‘rib chiqishga yuborildi. Administrator mijozga topshiradi.',
            );
          }}
        >
          <label className="ad-field">
            Bu versiyada nima o‘zgardi? (ixtiyoriy, mijoz ko‘radi)
            <input
              className="input"
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <Button type="submit" disabled={!!busy || !ready}>
            <Send size={16} aria-hidden="true" />
            {busy === 'send' ? 'Namuna tayyorlanmoqda…' : 'Ko‘rib chiqishga yuborish'}
          </Button>
        </form>
      )}
      {can && who === 'admin' && (
        <div className="ad-actions">
          <Button
            disabled={!!busy || !ready}
            onClick={() =>
              void call(
                { op: 'status', status: 'review', was: o.stage },
                'send',
                'Mijozga yuborildi — unga bildirishnoma ketdi.',
              )
            }
          >
            <Send size={16} aria-hidden="true" />
            {busy === 'send' ? 'Namuna tayyorlanmoqda…' : 'Mijozga yuborish'}
          </Button>
        </div>
      )}
      {!!works.length && (
        <details className="svc-details" open={!can}>
          <summary>Versiyalar · {works.length}</summary>
          <ul className="cr-versions">
            {works.map((w) => (
              <li key={w.n}>
                <span>
                  <b>{w.n}-versiya</b>
                  <small>
                    {timeText(w.at)} · {w.by} ·{' '}
                    {w.shown ? 'mijozga topshirilgan' : 'hali topshirilmagan'}
                  </small>
                  {w.note && <small>{w.note}</small>}
                  {w.files.map((f) => (
                    <small key={f.id}>
                      {FILE_TYPES[f.ext].icon} {f.name} · {fileSize(f.size)}
                    </small>
                  ))}
                </span>
                {w.pages.length ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setShow({ v: w, title: w.n + '-versiya namunasi' })}
                  >
                    <Eye size={15} aria-hidden="true" /> Namuna
                  </Button>
                ) : (
                  <small className="muted">
                    {w.from === 'none' ? FROM.none : 'namunasi yopilgan'}
                  </small>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {show && (
        <SampleSheet
          product={key}
          shown={show.v}
          marks={o.marks}
          title={show.title}
          onClose={() => setShow(null)}
        />
      )}
    </section>
  );
}
/** Mijoz (yoki administrator) belgilagan tuzatishlar — oxirgisi yuqorida. */
export function Marks({ marks }: { marks: FixMark[] }) {
  return (
    <div className="cr-marks">
      <b>
        <MapPin size={16} aria-hidden="true" /> Tuzatish kerak bo‘lgan joylar
      </b>
      <ol>
        {marks
          .map((m, i) => ({ m, no: i + 1 }))
          .reverse()
          .map(({ m, no }) => (
            <li key={no} value={no}>
              <small>
                {m.n ? m.n + '-versiya' : 'Umumiy'}
                {m.page !== undefined && `, ${m.page + 1}-sahifa`}
                {m.x !== undefined && ' (nuqta bilan)'}
                {m.where && ` · ${m.where}`} · {timeText(m.at)}
              </small>
              {m.text}
            </li>
          ))}
      </ol>
    </div>
  );
}
