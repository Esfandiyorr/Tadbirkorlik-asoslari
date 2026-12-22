'use client';
import { useMemo, useState, type ReactNode } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { Button } from '../../ui/button';
import { Confirm, Sheet, timeText } from '../../admin/kit';
import { defaultText, textDef } from '@/lib/cms/registry';
import { slotOf } from '@/lib/cms/slots';
import { ANY, itemId, type ItemRef } from '@/lib/cms/types';
import type { Lang } from '@/lib/types';
import { useDesk, type DraftRow } from '../desk';
import { Badge, LANG_TITLE, ValueView, refTitle } from './bits';
import { TextSheet, type TextTarget } from './text-form';
import { ImageSheet } from './image-form';

/* 📤 Qoralamalar va nashr: nima o'zgargani umumiy xulosa bilan, eski va yangi holat yonma-yon, nashr qilinadigan
   o'zgarishlar tanlanadi. Nashr bitta tranzaksiya: xato bo'lsa — saytda oldingi versiya qoladi. */
const isBackground = (r: Pick<ItemRef, 'kind' | 'key'>) =>
  r.kind === 'image' && slotOf(r.key)?.cat === 'background';
/** «5 ta matn o'zgartirildi. 3 ta rasm almashtirildi. …» */
export function summaryOf(list: Pick<ItemRef, 'kind' | 'key'>[]): string[] {
  const n = { text: 0, image: 0, layout: 0, bg: 0 };
  for (const x of list)
    if (isBackground(x)) n.bg++;
    else n[x.kind]++;
  return [
    n.text ? `${n.text} ta matn o‘zgartirildi.` : '',
    n.image ? `${n.image} ta rasm almashtirildi.` : '',
    n.layout ? `${n.layout} ta dizaynda bo‘limlar joyi o‘zgartirildi.` : '',
    n.bg ? `${n.bg} ta fon yangilandi.` : '',
  ].filter(Boolean);
}

/** Eski ↔ yangi solishtirish bilan tanlash ro'yxati. */
export function ChangeList({
  list,
  picked,
  onPick,
  aside,
}: {
  list: DraftRow[];
  picked: Set<string>;
  onPick: (s: Set<string>) => void;
  aside?: (d: DraftRow) => ReactNode;
}) {
  const desk = useDesk();
  return (
    <ul className="st-changes">
      {list.map((d) => {
        const t = refTitle(d);
        const def = d.kind === 'text' && textDef(d.key);
        const base = (def && defaultText(def, d.lang as Lang)) || undefined;
        const live = desk.items.get(itemId(d)) || desk.items.get(itemId({ ...d, design: ANY }));
        const legacy =
          d.kind === 'text' && !live && desk.state?.legacy.find((x) => x.o === base)?.n;
        return (
          <li key={d.id}>
            <label>
              <input
                type="checkbox"
                checked={picked.has(d.id)}
                onChange={(e) => {
                  const next = new Set(picked);
                  if (e.target.checked) next.add(d.id);
                  else next.delete(d.id);
                  onPick(next);
                }}
              />
              <span>
                <small>
                  {t.page} → {t.section}
                  {d.lang !== '*' && ` · ${LANG_TITLE[d.lang as Lang]}`}
                  {d.design !== ANY && ` · «${desk.designName(d.design)}»`}
                </small>
                <b>{t.name}</b>
              </span>
            </label>
            <div className="st-diff">
              <span>
                <small>Hozir saytda</small>
                <ValueView
                  kind={d.kind}
                  value={live ? live.value : legacy || undefined}
                  base={base}
                />
              </span>
              <span>
                <small>Yangisi</small>
                <ValueView kind={d.kind} value={d.value} base={base} />
              </span>
            </div>
            <small className="bo-hint">
              {d.n || 'Administrator'}, {timeText(d.at)}
              {d.by !== desk.state?.me && ' — boshqa administrator'}
            </small>
            {aside?.(d)}
          </li>
        );
      })}
    </ul>
  );
}

/** Nashrdan oldingi oxirgi oyna. */
export function PublishSheet({
  only,
  onClose,
  onDone,
}: {
  /** faqat shu qoralamalar (muharrirdagi o'zgarishlar) — bo'lmasa hammasi */
  only?: string[];
  onClose: () => void;
  onDone?: () => void;
}) {
  const desk = useDesk();
  const list = useMemo(
    () => [...desk.drafts.values()].filter((d) => !only || only.includes(d.id)),
    [desk.drafts, only],
  );
  const [picked, setPicked] = useState(() => new Set(list.map((d) => d.id)));
  const [note, setNote] = useState('');
  const chosen = list.filter((d) => picked.has(d.id));
  const test = desk.state?.cfg.mode !== 'all';
  return (
    <Sheet title="Nashr qilish" onClose={onClose} wide>
      <div className="st-summary" role="status">
        {chosen.length ? (
          summaryOf(chosen).map((x) => <b key={x}>{x}</b>)
        ) : (
          <b>Hech narsa tanlanmagan.</b>
        )}
      </div>
      <p className="bo-hint">
        {test
          ? 'Kontent tizimi hozir yopiq sinovda: nashrni faqat vakolatli xodimlar ko‘radi. Hammaga ochish — «Tiklash va zaxira» bo‘limida.'
          : 'Nashr qilingach, o‘zgarish hamma foydalanuvchilarga ko‘rinadi. Oldingi holat tarixda saqlanadi.'}
      </p>
      {list.length > 1 && (
        <div className="ad-actions">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setPicked(new Set(list.map((d) => d.id)))}
          >
            Hammasini tanlash
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setPicked(new Set())}>
            Tanlovni olib tashlash
          </Button>
        </div>
      )}
      <ChangeList list={list} picked={picked} onPick={setPicked} />
      <label className="ad-field">
        Izoh (ixtiyoriy)
        <input
          value={note}
          maxLength={160}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Masalan: yangi o‘quv yiliga tayyorgarlik"
        />
      </label>
      <div className="ad-actions">
        <Button
          disabled={!chosen.length || !!desk.busy || !desk.can('publish')}
          onClick={async () => {
            if (
              await desk.publish(
                'publish',
                chosen.map((d) => d.id),
                note,
              )
            ) {
              onDone?.();
              onClose();
            }
          }}
        >
          <Send size={16} />
          {chosen.length ? `Nashr qilish (${chosen.length})` : 'Nashr qilish'}
        </Button>
        <Button variant="outline" onClick={onClose}>
          Ortga
        </Button>
      </div>
      {!desk.can('publish') && (
        <p className="bo-hint">
          Sizda «Nashr qilish» vakolati yo‘q. Qoralamalar saqlandi — ularni vakolatli administrator
          nashr qiladi.
        </p>
      )}
    </Sheet>
  );
}

export function Drafts({ openDesign }: { openDesign: (id: string) => void }) {
  const desk = useDesk();
  const list = [...desk.drafts.values()].sort((a, b) => b.at - a.at);
  const themes = desk.themes?.themes.filter((t) => t.status !== 'archived' && t.dirty) || [];
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [publish, setPublish] = useState<string[] | null>(null);
  const [drop, setDrop] = useState(false);
  const [text, setText] = useState<TextTarget | null>(null);
  const [image, setImage] = useState<{ slot: string; design: string } | null>(null);
  const chosen = list.filter((d) => picked.has(d.id));
  return (
    <>
      {!list.length && !themes.length && (
        <p className="empty-state">
          Qoralama yo‘q. O‘zgartirilgan, lekin nashr qilinmagan ishlar shu yerda turadi.
        </p>
      )}
      {list.length > 0 && (
        <section className="bo-card">
          <h3>Matn, rasm va joylashuv ({list.length})</h3>
          <p className="st-summary">{summaryOf(list).join(' ')}</p>
          <div className="ad-actions">
            <Button
              disabled={!!desk.busy}
              onClick={() => setPublish(chosen.length ? chosen.map((d) => d.id) : [])}
            >
              <Send size={16} />
              {chosen.length
                ? `Tanlanganini nashr qilish (${chosen.length})`
                : 'Ko‘rib chiqib nashr qilish'}
            </Button>
            {chosen.length > 0 && (
              <Button variant="outline" disabled={!!desk.busy} onClick={() => setDrop(true)}>
                <Trash2 size={16} />
                Bekor qilish
              </Button>
            )}
          </div>
          <ChangeList
            list={list}
            picked={picked}
            onPick={setPicked}
            aside={(d) =>
              d.kind !== 'layout' && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    d.kind === 'text'
                      ? setText({ key: d.key, lang: d.lang as Lang, design: d.design })
                      : setImage({ slot: d.key, design: d.design })
                  }
                >
                  Tahrirlash
                </Button>
              )
            }
          />
        </section>
      )}
      {themes.length > 0 && (
        <section className="bo-card">
          <h3>Nashr qilinmagan dizaynlar ({themes.length})</h3>
          <ul className="st-list">
            {themes.map((t) => (
              <li key={t.id}>
                <button type="button" className="st-row" onClick={() => openDesign(t.id)}>
                  <span className="st-row-main">
                    <b>{t.name}</b>
                    <small>
                      {timeText(t.at)}, {t.n}
                    </small>
                  </span>
                  <Badge tone="draft">
                    {t.versions.length ? 'Nashrdan keyin o‘zgargan' : 'Hali nashr qilinmagan'}
                  </Badge>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {publish && (
        <PublishSheet
          only={publish.length ? publish : undefined}
          onClose={() => setPublish(null)}
          onDone={() => setPicked(new Set())}
        />
      )}
      {drop && (
        <Confirm
          title="Qoralamani bekor qilish"
          text="Tanlangan qoralamalar o‘chadi. Saytdagi hozirgi ko‘rinish o‘zgarmaydi."
          count={chosen.length}
          yes="Bekor qilish"
          danger
          busy={!!desk.busy}
          onClose={() => setDrop(false)}
          onYes={() =>
            void desk
              .act(
                'drop',
                { op: 'drop', ids: chosen.map((d) => ({ id: d.id, v: d.v })) },
                'Qoralamalar bekor qilindi',
              )
              .then((ok) => {
                if (ok) setPicked(new Set());
                setDrop(false);
              })
          }
        />
      )}
      {text && <TextSheet target={text} onClose={() => setText(null)} />}
      {image && (
        <ImageSheet slot={image.slot} design={image.design} onClose={() => setImage(null)} />
      )}
    </>
  );
}
