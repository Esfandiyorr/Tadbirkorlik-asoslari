'use client';
import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Plus, Trash2, X } from 'lucide-react';
import { useApp } from './provider';
import { SitePicture, openSiteImageEditor, useSiteContent, shrink } from './site-content';
import { visualPath } from '@/lib/site-visuals';
import { Button } from './ui/button';
import { markLocalSeen, useClamped, useNews } from './announcements';
import { dueText, tr } from '@/lib/points';
import { FRESH_MS, PROMO_KIND, PROMO_KINDS, type PromoItem, type PromoKind } from '@/lib/promo';
import type { Lang } from '@/lib/types';

/* 🛍 Reklama e'lonlari: mahsulotlar, kurslar va grant dasturlari. Talaba ularni bildirishnomalar oynasidagi
   «E'lonlar» ro'yxatida (va kerak bo'lsa bir martalik katta oynada) ko'radi. Ma'lumot e'lonlar bilan bitta so'rovda
   keladi (useNews → promo). Yon menyudagi aylanuvchi oyna yangi dizaynda olib tashlandi.
   Administrator «Sayt boshqaruvi → 🛍 2-e'lon oynasi»da qo'shadi va o'chiradi. */

const external = (link: string) =>
  link.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {};

export function PromoSlide({
  item,
  lang,
  now,
  onOpen,
}: {
  item: PromoItem;
  lang: Lang;
  now: number;
  /** bosilganda to'liq matn (bo'lmasa — oddiy ko'rinish, masalan boshqaruvdagi namuna) */
  onOpen?: () => void;
}) {
  const k = PROMO_KIND[item.kind] || PROMO_KIND.other;
  const [ref, clamped] = useClamped<HTMLSpanElement>();
  const hasImage = Boolean(useSiteContent().images[visualPath('promo', item.id)] || item.img);
  const body = (
    <>
      <SitePicture
        className="promo-img"
        imageKey={visualPath('promo', item.id)}
        original={item.img}
      />
      <span className="promo-kind">
        <span aria-hidden="true">{k.icon}</span> {tr(lang, ...k.name)}
        {now - item.at < FRESH_MS && <em>{tr(lang, 'YANGI', 'NEW', 'НОВОЕ')}</em>}
      </span>
      <b>{item.h}</b>
      {item.t && (
        <span className="promo-text" ref={ref}>
          {item.t}
        </span>
      )}
      {clamped && onOpen && (
        <span className="promo-more">
          {tr(lang, 'To‘liq o‘qish', 'Read all', 'Читать полностью')} →
        </span>
      )}
    </>
  );
  return (
    <div className={'promo-slide is-' + item.kind + (hasImage ? ' has-img' : '')}>
      {onOpen ? (
        <button type="button" className="promo-open" aria-haspopup="dialog" onClick={onOpen}>
          {body}
        </button>
      ) : (
        <div className="promo-open">{body}</div>
      )}
      {item.link && (
        <a className="promo-cta" href={item.link} {...external(item.link)}>
          {item.cta || tr(lang, 'Batafsil', 'Learn more', 'Подробнее')} →
        </a>
      )}
    </div>
  );
}

type Form = {
  kind: PromoKind;
  h: string;
  t: string;
  link: string;
  cta: string;
  until: string;
  pop: boolean;
};
const EMPTY: Form = { kind: 'course', h: '', t: '', link: '', cta: '', until: '', pop: true };

/** Administrator → «🛍 2-e'lon oynasi»: reklama e'lonini (rasm bilan) qo'shish va o'chirish. */
export function PromoAdmin() {
  const { request, lang, toast } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const { data: d, now, setPromo } = useNews();
  const [form, setForm] = useState<Form>(EMPTY),
    [image, setImage] = useState<Blob | null>(null),
    [busy, setBusy] = useState('');
  const preview = useMemo(() => (image ? URL.createObjectURL(image) : ''), [image]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  async function post(input: Record<string, unknown>) {
    const r = await request('/api/platform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'promo', input }),
      }),
      v = await r.json();
    if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Xatolik');
    setPromo(v.promo || []);
    return v as { id?: string; promo: PromoItem[] };
  }
  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy('add');
    try {
      // «Ko'rinadi» — shu kun oxirigacha (Toshkent vaqti).
      const until = form.until ? Date.parse(form.until + 'T23:59:59+05:00') : undefined;
      const v = await post({
        op: 'add',
        kind: form.kind,
        h: form.h.trim(),
        ...(form.t.trim() ? { t: form.t.trim() } : {}),
        ...(form.link.trim() ? { link: form.link.trim() } : {}),
        ...(form.cta.trim() ? { cta: form.cta.trim() } : {}),
        ...(until ? { until } : {}),
        ...(form.pop ? { pop: true } : {}),
      });
      // o'zi joylagan e'lon administratorning o'ziga katta oynada chiqmasin
      if (v.id && form.pop) markLocalSeen(v.id);
      if (image && v.id) {
        const body = new FormData();
        body.set('id', v.id);
        body.set('file', image, 'promo.' + (image.type.split('/')[1] || 'png'));
        const r = await request('/api/site/promo', { method: 'POST', body }),
          x = await r.json();
        if (!r.ok) throw new Error(x.error || 'Rasm yuklanmadi');
        setPromo(x.promo || []);
      }
      toast('🛍️ ' + L('E’lon joylandi', 'Posted', 'Опубликовано'));
      setForm({ ...EMPTY, kind: form.kind, pop: form.pop });
      setImage(null);
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy('');
    }
  }
  async function remove(id: string) {
    setBusy('rm' + id);
    try {
      await post({ op: 'remove', id });
      toast(L('E’lon o‘chirildi', 'Deleted', 'Удалено'));
    } catch (err) {
      toast((err as Error).message);
    } finally {
      setBusy('');
    }
  }
  const n = now();
  const draft: PromoItem = {
    id: 'draft',
    kind: form.kind,
    h: form.h.trim() || L('Sarlavha', 'Title', 'Заголовок'),
    at: n,
    ...(form.t.trim() ? { t: form.t.trim() } : {}),
    ...(form.link.trim() ? { link: '#' } : {}),
    ...(form.cta.trim() ? { cta: form.cta.trim() } : {}),
    ...(preview ? { img: preview } : {}),
  };
  const list = d?.promo || [];
  return (
    <section className="panel promo-manage">
      <p className="muted">
        {L(
          'Reklama e’lonlari talabaning «E’lonlar» ro‘yxatida (qo‘ng‘iroqcha belgisi ostida) chiqadi; talaba e’lonni bosib to‘liq o‘qiydi. Bir vaqtda 10 tagacha e’lon ko‘rinadi; muddati o‘tgani o‘zi yo‘qoladi.',
          'Offers appear in the student’s “Announcements” list (under the bell icon); students click an offer to read its full text. Up to 10 offers are shown; expired ones disappear by themselves.',
          'Предложения показываются в списке «Объявления» (под значком колокольчика); полный текст открывается нажатием. Показывается до 10 предложений; просроченные исчезают сами.',
        )}
      </p>
      <div className="promo-admin-grid">
        <form className="promo-admin-form" onSubmit={(e) => void add(e)}>
          <div
            className="promo-kinds"
            role="radiogroup"
            aria-label={L('E’lon turi', 'Kind', 'Тип')}
          >
            {PROMO_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={form.kind === k}
                className={form.kind === k ? 'on' : ''}
                onClick={() => set({ kind: k })}
              >
                {PROMO_KIND[k].icon} {tr(lang, ...PROMO_KIND[k].name)}
              </button>
            ))}
          </div>
          <input
            className="input"
            required
            minLength={2}
            maxLength={70}
            value={form.h}
            onChange={(e) => set({ h: e.target.value })}
            aria-label={L('Sarlavha', 'Title', 'Заголовок')}
            placeholder={L(
              'Sarlavha, masalan: «Yoshlar grant dasturi — 50 mln so‘mgacha»',
              'Title, e.g. “Youth grant — up to 50 mln so‘m”',
              'Заголовок, например: «Молодёжный грант — до 50 млн сум»',
            )}
          />
          <textarea
            className="input"
            maxLength={1000}
            rows={4}
            value={form.t}
            onChange={(e) => set({ t: e.target.value })}
            aria-label={L('Matn', 'Text', 'Текст')}
            placeholder={L(
              'Matn: kimlar uchun, muddati, shartlari (1000 belgigacha, ixtiyoriy; uzun matnni talaba bosib o‘qiydi)',
              'Text: who it is for, deadline, conditions (up to 1000 characters, optional)',
              'Текст (до 1000 символов, необязательно)',
            )}
          />
          <div className="promo-admin-row">
            <input
              className="input"
              maxLength={300}
              value={form.link}
              onChange={(e) => set({ link: e.target.value })}
              aria-label={L('Havola', 'Link', 'Ссылка')}
              placeholder={L(
                'Havola: https://… yoki #courses (ixtiyoriy)',
                'Link: https://… or #courses (optional)',
                'Ссылка: https://… или #courses',
              )}
            />
            <input
              className="input"
              maxLength={24}
              value={form.cta}
              onChange={(e) => set({ cta: e.target.value })}
              aria-label={L('Tugma yozuvi', 'Button text', 'Текст кнопки')}
              placeholder={L(
                'Tugma: «Ariza topshirish» (ixtiyoriy)',
                'Button: “Apply” (optional)',
                'Кнопка: «Подать заявку»',
              )}
            />
          </div>
          <div className="promo-admin-row">
            <label className="promo-file">
              <ImagePlus size={16} aria-hidden="true" />
              <span>
                {image
                  ? L('Rasm tanlandi', 'Picture chosen', 'Картинка выбрана')
                  : L('Rasm (ixtiyoriy)', 'Picture (optional)', 'Картинка')}
              </span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                aria-label={L('Rasm', 'Picture', 'Картинка')}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    setImage(await shrink(f, 1200));
                  } catch (err) {
                    toast((err as Error).message);
                  }
                }}
              />
            </label>
            {image && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setImage(null)}
                aria-label={L('Rasmni olib tashlash', 'Remove picture', 'Убрать картинку')}
              >
                <X size={14} />
              </Button>
            )}
            <label className="promo-until">
              <span>{L('Ko‘rinadi:', 'Visible until:', 'Показывать до:')}</span>
              <input
                className="input"
                type="date"
                value={form.until}
                onChange={(e) => set({ until: e.target.value })}
                aria-label={L('Qaysi kungacha ko‘rinadi', 'Visible until', 'Показывать до')}
              />
            </label>
          </div>
          <label className="news-admin-pop">
            <input
              type="checkbox"
              checked={form.pop}
              onChange={(e) => set({ pop: e.target.checked })}
            />
            <span>
              📣{' '}
              {L(
                'Saytga kirganda hammaga bir marta katta oynada ko‘rsatish',
                'Show it once to everyone in a big window when they open the site',
                'Показать всем один раз в большом окне при входе на сайт',
              )}
            </span>
          </label>
          <Button type="submit" disabled={busy === 'add' || form.h.trim().length < 2}>
            <Plus size={15} /> {L('E’lonni joylash', 'Post', 'Опубликовать')}
          </Button>
        </form>
        <div className="promo-preview">
          <small className="muted">{L('Ko‘rinishi:', 'Preview:', 'Предпросмотр:')}</small>
          <div className="promo-box">
            <div className="promo-stage">
              <PromoSlide item={draft} lang={lang} now={n} />
            </div>
          </div>
        </div>
      </div>
      <ul className="promo-admin-list">
        {list.map((x) => (
          <li key={x.id}>
            <SitePicture
              imageKey={visualPath('promo', x.id)}
              original={x.img}
              fallback={
                <span className="promo-thumb" aria-hidden="true">
                  {PROMO_KIND[x.kind].icon}
                </span>
              }
            />
            <span>
              <b>{x.h}</b>
              {x.t && <span>{x.t}</span>}
              <small>
                {tr(lang, ...PROMO_KIND[x.kind].name)} · {dueText(x.at, lang, n).date}
                {x.until ? ' → ' + dueText(x.until, lang, n).date : ''}
                {x.link ? ' · ' + x.link : ''}
              </small>
            </span>
            <span className="bo-row-btns">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  openSiteImageEditor(visualPath('promo', x.id), { shown: x.img, label: x.h })
                }
              >
                {L('Rasm', 'Picture', 'Картинка')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={!!busy}
                aria-label={L('O‘chirish', 'Delete', 'Удалить') + ': ' + x.h}
                onClick={() => void remove(x.id)}
              >
                <Trash2 size={14} />
              </Button>
            </span>
          </li>
        ))}
        {!list.length && (
          <li className="muted">
            {L('Hozircha e’lon yo‘q.', 'No offers yet.', 'Пока нет предложений.')}
          </li>
        )}
      </ul>
    </section>
  );
}
