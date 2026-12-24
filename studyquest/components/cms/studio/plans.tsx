'use client';
import { useState } from 'react';
import { CalendarPlus, Eye, ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { Button } from '../../ui/button';
import { Confirm, Sheet, fromLocalInput, timeText, toLocalInput } from '../../admin/kit';
import { liveImage, type CmsPlan, type LivePlan, type PlanAudience } from '@/lib/cms/types';
import { useDesk } from '../desk';
import { Badge, LANG_TITLE, LANGS } from './bits';
import { MediaPicker } from './media';
import { PreviewPanel } from './preview';

/* 📅 «Rejalashtirilgan o'zgarishlar»: bayram va mavsum dizaynlari. Vaqt Toshkent bo'yicha kiritiladi, amalda
   ekanini har so'rovda server soati hal qiladi — server qayta ishga tushsa ham to'g'ri ishlaydi. Reja tugagach
   foydalanuvchining oldingi dizayni o'zi qaytadi: shaxsiy tanlov hech qachon almashtirilmaydi. */
const AUDIENCE: Record<PlanAudience, string> = {
  all: 'Hamma',
  students: 'Guruhi bor foydalanuvchilar',
  independent: 'Mustaqil foydalanuvchilar',
  teachers: 'O‘qituvchilar',
  premium: 'Premium obunachilar',
  guests: 'Mehmonlar (kirmaganlar)',
};
type Form = Omit<CmsPlan, 'id' | 'v' | 'at' | 'by' | 'n'> & { id?: string; v: number };
const DAY = 86_400_000;
const fresh = (): Form => {
  const start = Math.ceil(Date.now() / 3600_000) * 3600_000;
  return {
    v: 0,
    title: '',
    design: 'asl',
    start,
    end: start + 7 * DAY,
    audience: 'all',
    mode: 'offer',
    banner: {},
    art: null,
    on: true,
  };
};
const stage = (p: CmsPlan, now: number) =>
  !p.on
    ? (['off', 'O‘chirilgan'] as const)
    : p.end <= now
      ? (['off', 'Tugagan'] as const)
      : p.start <= now
        ? (['live', 'Hozir amalda'] as const)
        : (['draft', 'Kutilmoqda'] as const);
const liveOf = (p: Form): LivePlan => ({
  id: p.id || 'namuna',
  title: p.title,
  design: p.design,
  start: p.start,
  end: p.end,
  audience: p.audience,
  mode: 'default',
  banner: p.banner,
  art: liveImage(p.art),
});

export function Plans() {
  const desk = useDesk();
  const [form, setForm] = useState<Form | null>(null);
  const [drop, setDrop] = useState<CmsPlan | null>(null);
  const [look, setLook] = useState<Form | null>(null);
  const now = Date.now();
  if (!desk.themes) return <div className="skeleton h-64" />;
  const can = desk.can('publish');
  return (
    <>
      <div className="ad-actions">
        <Button disabled={!can} onClick={() => setForm(fresh())}>
          <CalendarPlus size={16} />
          Yangi reja
        </Button>
      </div>
      {!can && <p className="bo-hint">Reja tuzish uchun «Nashr qilish» vakolati kerak.</p>}
      {!desk.themes.plans.length && (
        <p className="empty-state">
          Reja yo‘q. Masalan, Navro‘z yoki Yangi yil dizaynini boshlanish va tugash vaqti bilan shu
          yerda rejalashtirasiz.
        </p>
      )}
      <ul className="st-list">
        {desk.themes.plans.map((p) => {
          const [tone, name] = stage(p, now);
          return (
            <li key={p.id} className="st-plan">
              <span>
                <b>{p.title}</b> <Badge tone={tone}>{name}</Badge>
                <small>
                  «{desk.designName(p.design)}» · {timeText(p.start)} — {timeText(p.end)} ·{' '}
                  {AUDIENCE[p.audience]} ·{' '}
                  {p.mode === 'default'
                    ? 'shu davrda standart ko‘rinish'
                    : 'foydalanuvchi o‘zi yoqadi'}
                </small>
              </span>
              <span className="ad-actions">
                <Button size="sm" variant="secondary" onClick={() => setLook(p)}>
                  <Eye size={15} />
                  Ko‘rish
                </Button>
                {can && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setForm(p)}>
                      <Pencil size={15} />
                      Tahrirlash
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={!!desk.busy}
                      onClick={() =>
                        void desk.act(
                          'plan-on',
                          { op: 'plan.save', ...input(p), on: !p.on, overlapOk: true },
                          p.on ? 'Reja o‘chirildi' : 'Reja yoqildi',
                        )
                      }
                    >
                      {p.on ? 'O‘chirib turish' : 'Yoqish'}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setDrop(p)}>
                      <Trash2 size={15} />
                      O‘chirib tashlash
                    </Button>
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      {form && <PlanForm first={form} onClose={() => setForm(null)} />}
      {look && (
        <Sheet title={'Ko‘rish: ' + look.title} wide onClose={() => setLook(null)}>
          <PreviewPanel design={look.design} fixedDesign plan={liveOf(look)} />
        </Sheet>
      )}
      {drop && (
        <Confirm
          title="Rejani o‘chirib tashlash"
          text={`«${drop.title}» rejasi o‘chadi. Dizaynning o‘zi va foydalanuvchilar tanlovi qoladi.`}
          yes="O‘chirib tashlash"
          danger
          busy={!!desk.busy}
          onClose={() => setDrop(null)}
          onYes={() =>
            void desk
              .act('plan-drop', { op: 'plan.delete', id: drop.id, v: drop.v }, 'Reja o‘chirildi')
              .then(() => setDrop(null))
          }
        />
      )}
    </>
  );
}
const input = (p: Form) => ({
  ...(p.id ? { id: p.id } : {}),
  v: p.v,
  title: p.title,
  design: p.design,
  start: p.start,
  end: p.end,
  audience: p.audience,
  mode: p.mode,
  banner: p.banner,
  art: p.art,
  on: p.on,
});
type Overlap = { id: string; title: string; start: number; end: number };
function PlanForm({ first, onClose }: { first: Form; onClose: () => void }) {
  const desk = useDesk();
  const [p, setP] = useState(first);
  const [pick, setPick] = useState(false);
  const [overlaps, setOverlaps] = useState<Overlap[]>([]);
  const put = (x: Partial<Form>) => {
    setP((y) => ({ ...y, ...x }));
    setOverlaps([]);
  };
  const themes = desk.themes!;
  const wrong = p.end <= p.start;
  const save = async (overlapOk: boolean) => {
    const r = await desk.act<{ plan?: CmsPlan; overlaps?: Overlap[] }>('plan', {
      op: 'plan.save',
      ...input(p),
      overlapOk,
    });
    if (r?.overlaps?.length) setOverlaps(r.overlaps);
    else if (r) onClose();
  };
  return (
    <Sheet title={p.id ? 'Rejani tahrirlash' : 'Yangi reja'} onClose={onClose}>
      <label className="ad-field">
        Nomi
        <input
          value={p.title}
          maxLength={80}
          placeholder="Masalan: Navro‘z"
          onChange={(e) => put({ title: e.target.value })}
        />
      </label>
      <label className="ad-field">
        Dizayn
        <select value={p.design} onChange={(e) => put({ design: e.target.value })}>
          {themes.builtins.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
          {themes.themes
            .filter((x) => x.status !== 'archived')
            .map((x) => (
              <option
                key={x.id}
                value={x.id}
                disabled={x.status !== 'published' && x.id !== p.design}
              >
                {x.name}
                {x.status !== 'published' ? ' — avval nashr qiling' : ''}
              </option>
            ))}
        </select>
      </label>
      <div className="st-filters">
        <label className="ad-field">
          Boshlanishi (Toshkent vaqti)
          <input
            type="datetime-local"
            value={toLocalInput(p.start)}
            onChange={(e) => put({ start: fromLocalInput(e.target.value) || p.start })}
          />
        </label>
        <label className="ad-field">
          Tugashi (Toshkent vaqti)
          <input
            type="datetime-local"
            value={toLocalInput(p.end)}
            aria-invalid={wrong}
            onChange={(e) => put({ end: fromLocalInput(e.target.value) || p.end })}
          />
        </label>
      </div>
      {wrong && (
        <p className="st-bad" role="alert">
          Tugash vaqti boshlanishidan keyin bo‘lsin.
        </p>
      )}
      <label className="ad-field">
        Kimlarga
        <select
          value={p.audience}
          onChange={(e) => put({ audience: e.target.value as PlanAudience })}
        >
          {(Object.keys(AUDIENCE) as PlanAudience[]).map((x) => (
            <option key={x} value={x}>
              {AUDIENCE[x]}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="st-scope">
        <legend>Qanday qo‘llanadi</legend>
        <label>
          <input
            type="radio"
            name="plan-mode"
            checked={p.mode === 'offer'}
            onChange={() => put({ mode: 'offer' })}
          />
          Ixtiyoriy: foydalanuvchi bosh sahifadagi banner orqali o‘zi yoqadi
        </label>
        <label>
          <input
            type="radio"
            name="plan-mode"
            checked={p.mode === 'default'}
            onChange={() => put({ mode: 'default' })}
          />
          Vaqtincha standart: o‘zi dizayn tanlamaganlarga ko‘rinadi, xohlagan odam o‘chirib qo‘yadi
        </label>
      </fieldset>
      {LANGS.map((l) => (
        <label className="ad-field" key={l}>
          Banner matni ({LANG_TITLE[l]}
          {l === 'uz' ? '' : ', ixtiyoriy'})
          <input
            value={p.banner[l] || ''}
            maxLength={160}
            onChange={(e) => put({ banner: { ...p.banner, [l]: e.target.value } })}
          />
        </label>
      ))}
      <div className="st-cover">
        {p.art?.src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.art.small || p.art.src} alt="" />
        ) : (
          <span className="bo-hint">Maxsus rasm qo‘yilmagan (ixtiyoriy).</span>
        )}
        <span className="ad-actions">
          <Button size="sm" variant="outline" onClick={() => setPick(true)}>
            <ImageIcon size={15} />
            Rasm tanlash
          </Button>
          {p.art && (
            <Button size="sm" variant="ghost" onClick={() => put({ art: null })}>
              Olib tashlash
            </Button>
          )}
        </span>
      </div>
      <label className="st-check">
        <input type="checkbox" checked={p.on} onChange={(e) => put({ on: e.target.checked })} />
        Reja yoqilgan
      </label>
      {overlaps.length > 0 && (
        <div className="st-warn" role="alert">
          <b>Shu vaqtda boshqa reja ham bor:</b>
          <ul>
            {overlaps.map((x) => (
              <li key={x.id}>
                {x.title}: {timeText(x.start)} — {timeText(x.end)}
              </li>
            ))}
          </ul>
          Saqlasangiz, ikkalasi ustma-ust kelgan paytda keyin boshlangani ko‘rinadi.
        </div>
      )}
      <div className="ad-actions">
        <Button
          disabled={wrong || p.title.trim().length < 2 || !!desk.busy}
          onClick={() => void save(overlaps.length > 0)}
        >
          {overlaps.length ? 'Baribir saqlash' : 'Saqlash'}
        </Button>
        <Button variant="outline" onClick={onClose}>
          Bekor qilish
        </Button>
      </div>
      {pick && (
        <MediaPicker
          cat="holiday"
          onClose={() => setPick(false)}
          onPick={(m) => {
            put({ art: { media: m.id, src: m.src, small: m.small, w: m.w, h: m.h } });
            setPick(false);
          }}
        />
      )}
    </Sheet>
  );
}
