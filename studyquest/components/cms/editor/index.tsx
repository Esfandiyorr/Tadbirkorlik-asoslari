'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Eye,
  History,
  LayoutList,
  LogOut,
  MousePointerClick,
  Navigation,
  Redo2,
  RotateCcw,
  Save,
  Send,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import '../studio/studio.css';
import './editor.css';
import { useApp } from '../../provider';
import { useSkin } from '../../skin';
import { Button } from '../../ui/button';
import { LoadFail, Sheet, timeText } from '../../admin/kit';
import { textDef, textName, textProblem } from '@/lib/cms/registry';
import { setCms, unmark } from '@/lib/cms/runtime';
import { HERO_KINDS, HERO_TITLE, heroSlot, slotOf } from '@/lib/cms/slots';
import {
  ANY,
  LAYOUT_KEY,
  itemId,
  liveImage,
  type ImageValue,
  type LayoutValue,
} from '@/lib/cms/types';
import type { Lang } from '@/lib/types';
import { DeskProvider, shownImage, shownText, useDesk, type Conflict, type Desk } from '../desk';
import { setCmsDraft, useCmsDesign, type DraftLayer } from '../live';
import { clearStart, editorStart, stopEditor } from '../editor-switch';
import { Badge, LANG_TITLE, NoPublish, Seg, ValueView, refTitle } from '../studio/bits';
import { PublishSheet, summaryOf } from '../studio/drafts';
import { ImageSheet } from '../studio/image-form';
import { LayoutEditor } from '../studio/layout-editor';
import { PreviewPanel, type LocalChange } from '../studio/preview';
import { ConflictNote, PastVersions, TextFields, useLinks, type Scope } from '../studio/text-form';
import { LeaveAsk } from '../studio/theme-editor';
import { boxOfPick, findKey, findSlot, pickAt, type Pick } from './pick';

/* ✏️ 10.2: vizual muharrir. Administrator sahifaning o'zida yozuv yoki rasm ustiga bosadi va o'zgarishni shu zahoti
   o'z oynasida ko'radi. Saqlanmaguncha hech narsa serverga yuborilmaydi, nashr qilinmaguncha boshqalar ko'rmaydi.
   Bir xil shakllar, vakolat, qoralama va nashr — «Dizayn va kontent» bo'limi bilan umumiy. */
type Edits = Map<string, LocalChange>;
type Target =
  | { kind: 'text'; key: string; lang: Lang; design: string; others: string[] }
  | { kind: 'image'; slot: string; src: string }
  | { kind: 'hero'; slot: string }
  | { kind: 'plain'; text: string; placeholder?: boolean }
  | { kind: 'layout' };

export default function EditorRoot() {
  return (
    <DeskProvider>
      <Editor />
    </DeskProvider>
  );
}

const problemOf = (c: LocalChange) => {
  const d = c.kind === 'text' ? textDef(c.key) : undefined;
  return d && typeof c.value === 'string' ? textProblem(d, c.lang as Lang, c.value) : '';
};
/** Qoralamalar va saqlanmagan o'zgarishlar — hozirgi dizaynda ko'rinadigan bitta qatlam. */
function layerFor(desk: Desk, edits: Edits, design: string): DraftLayer {
  const all = new Map<string, LocalChange>(desk.drafts);
  for (const [id, c] of edits) if (!problemOf(c)) all.set(id, c);
  const out: DraftLayer = { texts: {}, images: {} };
  for (const c of all.values()) {
    if (c.design !== ANY && c.design !== design) continue;
    // shu dizaynning o'z qiymati bor — «hamma dizaynlar»dagi o'zgarish uni yopmaydi
    const own = itemId({ ...c, design });
    if (c.design === ANY && (desk.items.has(own) || all.has(own))) continue;
    if (c.kind === 'text') (out.texts[c.lang as Lang] ??= {})[c.key] = c.value as string | null;
    else if (c.kind === 'image')
      out.images[c.key] = c.shown !== undefined ? c.shown : liveImage(c.value as ImageValue | null);
    else out.layout = c.value as LayoutValue | null;
  }
  return out;
}

function Editor() {
  const desk = useDesk();
  const { lang, data, toast } = useApp();
  const design = useCmsDesign();
  const { setPreview: showDesign } = useSkin();
  const [mode, setMode] = useState<'edit' | 'browse'>('edit');
  // ---------- o'zgarishlar va bekor/qayta bajarish ----------
  const [hist, setHist] = useState<{ list: Edits[]; at: number }>({ list: [new Map()], at: 0 });
  const edits = hist.list[hist.at];
  const group = useRef({ key: '', at: 0 });
  /** key — bitta ish (masalan, shu yozuvni terish): ketma-ket harflar bitta qadam bo'lib yig'iladi */
  const change = useCallback((key: string, f: (m: Edits) => void) => {
    const now = Date.now();
    const same = key !== '' && group.current.key === key && now - group.current.at < 1200;
    group.current = { key, at: now };
    setHist((h) => {
      const next = new Map(h.list[h.at]);
      f(next);
      const keep = h.list.slice(0, same && h.at > 0 ? h.at : h.at + 1).slice(-60);
      return { list: [...keep, next], at: keep.length };
    });
  }, []);
  const undo = useCallback(() => {
    group.current.key = '';
    setHist((h) => ({ ...h, at: Math.max(0, h.at - 1) }));
  }, []);
  const redo = useCallback(() => {
    group.current.key = '';
    setHist((h) => ({ ...h, at: Math.min(h.list.length - 1, h.at + 1) }));
  }, []);
  const clear = useCallback((ids?: string[]) => {
    group.current.key = '';
    setHist((h) => {
      const left = new Map(ids ? [...h.list[h.at]].filter(([id]) => !ids.includes(id)) : []);
      return { list: [left], at: 0 };
    });
  }, []);

  // ---------- jonli ko'rinish: faqat shu oynada ----------
  const layer = useMemo(() => layerFor(desk, edits, design), [desk, edits, design]);
  useEffect(() => {
    const t = setTimeout(() => setCmsDraft(layer), 90);
    return () => clearTimeout(t);
  }, [layer]);
  useEffect(
    () => () => {
      setCmsDraft(null);
      setCms({ marks: false });
    },
    [],
  );
  useEffect(() => setCms({ marks: mode === 'edit' }), [mode]);

  // ---------- tanlash ----------
  const [target, setTarget] = useState<Target | null>(null);
  const [selected, setSelected] = useState<Pick | null>(null);
  const [hover, setHover] = useState<Pick | null>(null);
  const [missing, setMissing] = useState(false);
  const pickText = useCallback(
    (keys: string[], over?: string) =>
      setTarget({ kind: 'text', key: keys[0], others: keys, lang, design: over || ANY }),
    [lang],
  );
  const select = useCallback(
    (p: Pick | null) => {
      setMissing(false);
      if (!p) return;
      if (p.kind === 'image-other')
        return toast(
          'Bu foydalanuvchi yoki o‘quv materiali rasmi — u o‘z bo‘limida almashtiriladi.',
        );
      if (p.kind === 'plain') {
        if (!/\p{L}{2,}/u.test(p.text)) return toast('Bu son yoki belgi — uni sayt o‘zi qo‘yadi.');
        setTarget({ kind: 'plain', text: p.text, placeholder: p.placeholder });
      } else if (p.kind === 'text') pickText(p.keys);
      else if (p.kind === 'hero') setTarget({ kind: 'hero', slot: p.slot });
      else if (!slotOf(p.slot)) return;
      else setTarget({ kind: 'image', slot: p.slot, src: p.src });
      setSelected(p);
      setHover(null);
    },
    [pickText, toast],
  );
  const close = useCallback(() => {
    setTarget(null);
    setSelected(null);
    setMissing(false);
  }, []);
  // boshqa sahifaga o'tilganda tanlov yopiladi, o'zgarishlar qoladi
  const [hash, setHash] = useState(() => location.hash || '#home');
  useEffect(() => {
    const f = () => {
      setHash(location.hash || '#home');
      close();
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, [close]);

  useEffect(() => {
    if (mode !== 'edit') return;
    document.documentElement.classList.add('cv-pick');
    const ui = (e: Event) => !!(e.target as Element | null)?.closest?.('[data-se-ui]');
    // tugma va havolalar o'z ishini bajarmaydi: to'lov, topshirish yoki boshqa amal ishga tushmaydi
    const stop = (e: Event) => {
      if (ui(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    const hush = (e: Event) => {
      if (!ui(e)) e.stopImmediatePropagation();
    };
    const down = (e: MouseEvent) => {
      if (ui(e)) return;
      e.stopImmediatePropagation();
      if ((e.target as Element).closest('select,input,textarea,[contenteditable]'))
        e.preventDefault();
    };
    const click = (e: MouseEvent) => {
      if (ui(e)) return;
      stop(e);
      select(pickAt(e.clientX, e.clientY));
    };
    const key = (e: KeyboardEvent) => {
      if (ui(e)) return;
      if (['Enter', ' ', 'ArrowLeft', 'ArrowRight'].includes(e.key)) stop(e);
      else hush(e);
      if (e.key === 'Escape') close();
    };
    let frame = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      cancelAnimationFrame(frame);
      const { clientX, clientY } = e;
      frame = requestAnimationFrame(() => setHover(pickAt(clientX, clientY)));
    };
    const list: [string, (e: never) => void][] = [
      ['click', click],
      ['dblclick', stop],
      ['auxclick', stop],
      ['submit', stop],
      ['change', stop],
      ['input', hush],
      ['pointerdown', hush],
      ['touchstart', hush],
      ['mousedown', down],
      ['keydown', key],
      ['dragstart', stop],
    ];
    for (const [n, f] of list) window.addEventListener(n, f as EventListener, true);
    window.addEventListener('pointermove', move, { passive: true });
    return () => {
      document.documentElement.classList.remove('cv-pick');
      cancelAnimationFrame(frame);
      setHover(null);
      for (const [n, f] of list) window.removeEventListener(n, f as EventListener, true);
      window.removeEventListener('pointermove', move);
    };
  }, [mode, select, close]);

  // «Sahifada ko'rish»: ro'yxatdan kelgan yozuvni topib tanlaymiz
  useEffect(() => {
    const key = editorStart()?.find;
    if (!key || !desk.state) return;
    let left = 24;
    const t = setInterval(() => {
      const p = findKey(key);
      if (!p && left-- > 0) return;
      clearInterval(t);
      clearStart();
      if (p) {
        p.el.scrollIntoView({ block: 'center' });
        select(p);
      } else {
        // yozuv faqat ma'lum holatda chiqadi (xabar, xato, boshqa foydalanuvchi)
        pickText([key]);
        setMissing(true);
      }
    }, 200);
    return () => clearInterval(t);
  }, [desk.state, select, pickText]);

  // ---------- klaviatura, oynani yopish ----------
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
      if ((e.target as Element).closest?.('input,textarea,dialog')) return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [undo, redo]);
  const count = edits.size;
  useEffect(() => {
    if (!count) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [count]);

  // ---------- saqlash va nashr ----------
  const mine = useRef(new Set<string>());
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [publish, setPublish] = useState<string[] | null>(null);
  const [preview, setPreview] = useState(false);
  const [leave, setLeave] = useState(false);
  const bad = [...edits.values()].filter(problemOf);
  const save = async (then: 'stay' | 'publish' | 'leave', force = false) => {
    if (!edits.size) return true;
    if (bad.length) {
      toast(`${bad.length} ta yozuvni to‘g‘rilang: ${problemOf(bad[0])}`);
      return false;
    }
    const list = [...edits.values()].map((c) => ({
      kind: c.kind,
      key: c.key,
      lang: c.lang,
      design: c.design,
      value: typeof c.value === 'string' ? c.value.trim() : c.value,
      ...(force ? { expect: conflicts.find((x) => x.id === itemId(c))?.draft?.v } : {}),
    }));
    const r = await desk.saveDrafts(
      then,
      list,
      then === 'publish' ? undefined : `Qoralama saqlandi: ${list.length} ta o‘zgarish`,
    );
    if (!r) return false;
    r.saved.forEach((id) => mine.current.add(id));
    clear(r.saved);
    setConflicts(r.conflicts);
    if (!r.conflicts.length) return true;
    await desk.reload();
    return false;
  };
  const drafts = [...desk.drafts.values()];
  const own = drafts.filter((d) => mine.current.has(d.id));
  // muharrirda tanlangan ko'rinish chiqishda o'z holiga qaytadi — shaxsiy tanlov o'zgarmagan
  const quit = () => {
    void showDesign(null);
    stopEditor();
  };
  const exit = () => (count ? setLeave(true) : quit());

  // ---------- panel joyi: sahifani to'smaydi ----------
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('cv-on');
    const el = panel.current;
    const o = new ResizeObserver(
      () => el && root.style.setProperty('--cv-h', el.offsetHeight + 'px'),
    );
    if (el) o.observe(el);
    return () => {
      o.disconnect();
      root.classList.remove('cv-on');
      root.style.removeProperty('--cv-h');
    };
  }, [desk.state]);
  // telefonda tanlangan element panel ustida ko'rinib tursin
  useEffect(() => {
    const el = target && target.kind !== 'image' ? selected?.el : undefined;
    const root = document.documentElement;
    root.classList.toggle('cv-target', !!target && !el?.closest('.bottom-nav'));
    if (!el || innerWidth > 760) return;
    const t = setTimeout(() => {
      const box = selected && boxOfPick(selected);
      const room = innerHeight - (panel.current?.offsetHeight || 0);
      if (box && (box.top < 70 || box.bottom > room - 12))
        scrollBy({ top: box.top - Math.max(76, (room - box.height) / 2), behavior: 'smooth' });
    }, 80);
    return () => {
      clearTimeout(t);
      root.classList.remove('cv-target');
    };
  }, [selected, target]);
  const onPage = !/^#(admin|studiya|lesson|quiz)/.test(hash);

  const ui = (
    <div className="cv" data-se-ui>
      {mode === 'edit' && hover && hover.el !== selected?.el && <Outline p={hover} />}
      {mode === 'edit' && selected && target && <Outline p={selected} on target={target} />}
      <aside ref={panel} className="cv-panel" aria-label="Saytni tahrirlash">
        <header className="cv-head">
          <h2>Saytni tahrirlash</h2>
          <Seg
            label="Rejim"
            value={mode}
            onChange={(m) => {
              setMode(m);
              close();
            }}
            options={[
              {
                id: 'browse',
                name: (
                  <>
                    <Navigation size={16} aria-hidden="true" /> <span>Sahifani ko‘rish</span>
                  </>
                ),
              },
              {
                id: 'edit',
                name: (
                  <>
                    <MousePointerClick size={16} aria-hidden="true" /> <span>Tahrirlash</span>
                  </>
                ),
              },
            ]}
          />
          <div className="cv-tools">
            <button
              type="button"
              className="ad-icon"
              aria-label="Bekor qilish"
              title="Bekor qilish"
              disabled={hist.at === 0}
              onClick={undo}
            >
              <Undo2 size={19} />
            </button>
            <button
              type="button"
              className="ad-icon"
              aria-label="Qayta bajarish"
              title="Qayta bajarish"
              disabled={hist.at === hist.list.length - 1}
              onClick={redo}
            >
              <Redo2 size={19} />
            </button>
            <button
              type="button"
              className="ad-icon cv-exit"
              aria-label="Tahrirlashdan chiqish"
              title="Tahrirlashdan chiqish"
              onClick={exit}
            >
              <LogOut size={19} />
            </button>
          </div>
        </header>
        <div className={'cv-body' + (target && target.kind !== 'image' ? ' has-target' : '')}>
          {!desk.state ? (
            desk.error ? (
              <LoadFail detail={desk.error.message} retry={() => void desk.reload()} />
            ) : (
              <div className="skeleton h-32" />
            )
          ) : target?.kind === 'text' ? (
            <TextPane
              key={target.key}
              target={target}
              edits={edits}
              change={change}
              missing={missing}
              selected={selected}
              shownDesign={design}
              onTarget={setTarget}
              onClose={close}
            />
          ) : target?.kind === 'hero' ? (
            <HeroPane
              slot={target.slot}
              onPick={(slot, src) => setTarget({ kind: 'image', slot, src })}
              onClose={close}
            />
          ) : target?.kind === 'plain' ? (
            <PlainPane target={target} admin={data?.user?.role === 'admin'} onClose={close} />
          ) : target?.kind === 'layout' ? (
            <LayoutPane design={design} edits={edits} change={change} onClose={close} />
          ) : (
            <Idle
              mode={mode}
              edits={edits}
              home={hash === '#home' || hash === '#dashboard'}
              onPage={onPage}
              onLayout={() => setTarget({ kind: 'layout' })}
              onDrop={(id) => change('', (m) => m.delete(id))}
              drafts={drafts.length}
            />
          )}
        </div>
        <footer className="cv-foot">
          <Button size="sm" variant="outline" onClick={() => setPreview(true)}>
            <Eye size={16} />
            <span>Oldindan ko‘rish</span>
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!count || !!desk.busy}
            onClick={() => void save('stay')}
          >
            <Save size={16} />
            <span>Qoralamani saqlash{count ? ` (${count})` : ''}</span>
          </Button>
          <Button
            size="sm"
            disabled={(!count && !drafts.length) || !!desk.busy || !desk.can('publish')}
            onClick={() =>
              void save('publish').then((ok) => {
                if (ok) setPublish([...mine.current]);
              })
            }
          >
            <Send size={16} />
            <span>Nashr qilish</span>
          </Button>
          <NoPublish />
        </footer>
      </aside>
      {target?.kind === 'image' && (
        <ImageSheet
          slot={target.slot}
          fallback={target.src}
          local={
            edits.get(itemId({ kind: 'image', key: target.slot, lang: '*', design: ANY }))
              ?.value as ImageValue | null | undefined
          }
          onApply={(c) =>
            change('', (m) => m.set(itemId(c.ref), { ...c.ref, value: c.value, shown: c.shown }))
          }
          onClose={close}
        />
      )}
      {preview && (
        <Sheet title="Oldindan ko‘rish" wide onClose={() => setPreview(false)}>
          <p className="bo-hint">
            Sun’iy ma’lumotlar bilan: to‘lov, buyurtma, imtihon, ball va profil o‘zgarmaydi.
            Saqlanmagan o‘zgarishlaringiz ham shu yerda ko‘rinadi.
          </p>
          <PreviewPanel
            design={design}
            changes={[...edits.values()].filter((c) => !problemOf(c))}
            hash={onPage ? hash : '#home'}
          />
        </Sheet>
      )}
      {publish && (
        <PublishSheet
          only={own.length ? [...publish] : undefined}
          onClose={() => setPublish(null)}
          onDone={() => mine.current.clear()}
        />
      )}
      {conflicts.length > 0 && (
        <Sheet title="Boshqa administrator ham o‘zgartirgan" onClose={() => setConflicts([])}>
          <p className="ad-text">
            Qolgan o‘zgarishlar saqlandi. Quyidagilari hali saqlanmadi — hech kimning ishi ustiga
            yozilmadi.
          </p>
          <ul className="st-changes">
            {conflicts.map((c) => {
              const x = edits.get(c.id);
              return x ? (
                <li key={c.id}>
                  <b>{refTitle(x).name}</b>
                  <div className="st-diff">
                    <span>
                      <small>
                        {c.draft?.n || 'Boshqa administrator'}
                        {c.draft ? ', ' + timeText(c.draft.at) : ''}
                      </small>
                      <ValueView kind={x.kind} value={c.draft?.value} />
                    </span>
                    <span>
                      <small>Siz</small>
                      <ValueView kind={x.kind} value={x.value} />
                    </span>
                  </div>
                </li>
              ) : null;
            })}
          </ul>
          <ConflictNote
            list={conflicts}
            busy={!!desk.busy}
            onTake={() => {
              clear(conflicts.map((c) => c.id));
              setConflicts([]);
            }}
            onForce={() => void save('stay', true)}
          />
        </Sheet>
      )}
      {leave && (
        <LeaveAsk
          busy={!!desk.busy}
          count={count}
          onSave={() =>
            void save('leave').then((ok) => {
              setLeave(false);
              if (ok) quit();
            })
          }
          onDrop={() => {
            clear();
            quit();
          }}
          onStay={() => setLeave(false)}
        />
      )}
    </div>
  );
  return createPortal(ui, document.body);
}

/** Tanlangan element ramkasi. Sahifa siljisa yoki qayta chizilsa — o'rnini o'zi topadi. */
function Outline({ p, on, target }: { p: Pick; on?: boolean; target?: Target }) {
  const [r, setR] = useState<DOMRect | null>(null);
  useEffect(() => {
    let cur = p;
    const place = () => {
      let box = boxOfPick(cur);
      if (!box && target) {
        const el = target.kind === 'image' ? findSlot(target.slot) : null;
        const again: Pick | null =
          target.kind === 'text'
            ? findKey(target.key)
            : el && target.kind === 'image'
              ? { kind: 'image', slot: target.slot, src: '', el }
              : null;
        if (again) {
          cur = again;
          box = boxOfPick(again);
        }
      }
      setR((old) =>
        old &&
        box &&
        old.x === box.x &&
        old.y === box.y &&
        old.width === box.width &&
        old.height === box.height
          ? old
          : box,
      );
    };
    place();
    const t = setInterval(place, 250);
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      clearInterval(t);
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [p, target]);
  if (!r) return null;
  return (
    <span
      className={'cv-box' + (on ? ' is-on' : '') + (p.kind === 'plain' ? ' is-plain' : '')}
      style={{ left: r.x - 4, top: r.y - 3, width: r.width + 8, height: r.height + 6 }}
      aria-hidden="true"
    />
  );
}

function PaneHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="cv-pane-head">
      <h3>{title}</h3>
      <button type="button" className="ad-icon" aria-label="Yopish" onClick={onClose}>
        <X size={18} />
      </button>
    </div>
  );
}

type Change = (key: string, f: (m: Edits) => void) => void;
function TextPane({
  target,
  edits,
  change,
  missing,
  selected,
  shownDesign,
  onTarget,
  onClose,
}: {
  target: Extract<Target, { kind: 'text' }>;
  edits: Edits;
  change: Change;
  missing: boolean;
  selected: Pick | null;
  shownDesign: string;
  onTarget: (t: Target) => void;
  onClose: () => void;
}) {
  const desk = useDesk();
  const [scope, setScope] = useState<Scope>('one');
  const [past, setPast] = useState(false);
  const { key, lang, design } = target;
  const links = useLinks(key, lang);
  const s = shownText(desk, key, lang, design);
  const id = itemId({ kind: 'text', key, lang, design });
  const mine = edits.get(id);
  const saved = s.draft ? ((s.draft.value as string | null) ?? s.base) : s.live;
  const value = mine ? ((mine.value as string | null) ?? s.base) : saved;
  const put = (v: string | null, where: Scope) =>
    change('text:' + id + where, (m) => {
      for (const k of links.keys) {
        if (k !== key && where === 'one') continue;
        const ref = { kind: 'text' as const, key: k, lang, design };
        const x = shownText(desk, k, lang, design);
        const now = x.draft
          ? (x.draft.value as string | null)
          : x.item || x.live !== x.base
            ? x.live
            : null;
        const next = v === null || v === x.base ? null : v;
        // boshlang'ich holatiga qaytgan o'zgarish — o'zgarish emas
        if (next === now || (next ?? x.base) === (now ?? x.base)) m.delete(itemId(ref));
        else m.set(itemId(ref), { ...ref, value: next });
      }
    });
  const d = textDef(key);
  // shu ekranda sig'yaptimi — taxmin emas, elementning o'zi o'lchanadi
  const [cut, setCut] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      const el = selected?.el as HTMLElement | undefined;
      setCut(
        !!mine && !!el?.isConnected && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0,
      );
    }, 300);
    return () => clearTimeout(t);
  }, [value, selected, mine]);
  if (!d) return null;
  return (
    <>
      <PaneHead title="Yozuv" onClose={onClose} />
      {missing && (
        <p className="st-note">
          Bu yozuv hozir sahifada ko‘rinmayapti: u faqat ma’lum holatda chiqadi (masalan, xabar yoki
          bo‘sh ro‘yxat). O‘zgartirsangiz, o‘sha holatda yangisi chiqadi.
        </p>
      )}
      {target.others.length > 1 && (
        <label className="ad-field">
          Bu yerda bir nechta yozuv yonma-yon turibdi
          <select value={key} onChange={(e) => onTarget({ ...target, key: e.target.value })}>
            {target.others.map((k) => (
              <option key={k} value={k}>
                {textDef(k) ? textName(textDef(k)!) : k}
              </option>
            ))}
          </select>
        </label>
      )}
      <fieldset className="cv-plain-set" disabled={!desk.can('text')}>
        <TextFields
          target={target}
          onTarget={(t) => onTarget({ ...target, ...t })}
          value={value}
          onValue={(v) => put(v, scope)}
          scope={scope}
          onScope={(x) => {
            setScope(x);
            if (x === 'all' && value !== s.live) put(value, 'all');
            else if (x === 'one')
              change('', (m) => {
                for (const k of links.keys)
                  if (k !== key) m.delete(itemId({ kind: 'text', key: k, lang, design }));
              });
          }}
          current={s.live}
        />
      </fieldset>
      {d.k === 'button' && (
        <p className="bo-hint">
          Tugmaning faqat yozuvi o‘zgaradi, bosilganda bajaradigan ishi o‘zgarmaydi.
        </p>
      )}
      {cut && (
        <p className="st-warn" role="status">
          Shu ekranda yozuv joyiga sig‘mayapti. Qisqaroq yozing yoki telefon ko‘rinishini
          tekshiring.
        </p>
      )}
      {design !== ANY && design !== shownDesign && (
        <p className="st-note">
          Bu o‘zgarish faqat «{desk.designName(design)}» dizaynida ko‘rinadi — «Oldindan ko‘rish»da
          tekshiring.
        </p>
      )}
      {s.draft && !mine && (
        <p className="st-note">
          Qoralama bor: {s.draft.n || 'administrator'}, {timeText(s.draft.at)}.
        </p>
      )}
      {!desk.can('text') && (
        <p className="bo-hint">Matnni o‘zgartirish uchun vakolat berilmagan.</p>
      )}
      <div className="ad-actions">
        <Button
          size="sm"
          variant="outline"
          disabled={!desk.can('text') || value === s.base}
          onClick={() => {
            change('', () => {});
            put(null, scope);
          }}
        >
          <RotateCcw size={15} />
          Standartga qaytarish
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setPast(true)}>
          <History size={15} />
          Oldingi versiyalar
        </Button>
      </div>
      {past && (
        <PastVersions
          r={{ kind: 'text', key, lang, design }}
          onClose={() => setPast(false)}
          onDone={() => setPast(false)}
        />
      )}
    </>
  );
}

/** Talaba rasmi: uch varianti alohida. Kim qaysi rasmni tanlagani va profil avatari o'zgarmaydi. */
function HeroPane({
  slot,
  onPick,
  onClose,
}: {
  slot: string;
  onPick: (slot: string, src: string) => void;
  onClose: () => void;
}) {
  const desk = useDesk();
  return (
    <>
      <PaneHead title="Bosh sahifa illustratsiyasi" onClose={onClose} />
      <p className="ad-text">
        Yigit, qiz va neytral rasm alohida almashtiriladi. Foydalanuvchi qaysi birini tanlagan
        bo‘lsa, o‘shanisi ko‘rinaveradi; profil avatari bunga bog‘liq emas.
      </p>
      <ul className="cv-heroes">
        {HERO_KINDS.map((h) => {
          const x = shownImage(desk, heroSlot(h), ANY);
          return (
            <li key={h}>
              <button
                type="button"
                onClick={() => onPick(heroSlot(h), `/skins/daftar/hero-${h}.webp`)}
              >
                <span>
                  <b>{HERO_TITLE[h]}</b>
                  <small>
                    {slot === heroSlot(h) ? 'Hozir ekranda shu turibdi. ' : ''}
                    {x.draft ? 'Qoralamasi bor' : x.live ? 'Almashtirilgan' : 'Saytning asl rasmi'}
                  </small>
                </span>
                Almashtirish
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Kalitsiz yozuv (dars slaydi, katalog): eski usul — butun saytda birdan va darhol. */
function PlainPane({
  target,
  admin,
  onClose,
}: {
  target: Extract<Target, { kind: 'plain' }>;
  admin: boolean;
  onClose: () => void;
}) {
  return (
    <>
      <PaneHead title="Alohida boshqarilmaydigan yozuv" onClose={onClose} />
      <blockquote className="cv-quote">{unmark(target.text)}</blockquote>
      <p className="ad-text">
        Bu — kurs, dars, e’lon yoki foydalanuvchi ma’lumotidan kelgan yozuv. Uni o‘z bo‘limida
        (kurslar, e’lonlar, xizmatlar) o‘zgartirgan ma’qul.
      </p>
      {admin && (
        <>
          <p className="st-warn">
            Shu yerda almashtirsangiz, aynan shunday yozilgan hamma joy birdan va darhol o‘zgaradi:
            qoralama va oldindan ko‘rish yo‘q.
          </p>
          <div className="ad-actions">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('sq-edit-plain', {
                    detail: { text: target.text, placeholder: target.placeholder },
                  }),
                );
                onClose();
              }}
            >
              Baribir almashtirish
            </Button>
          </div>
        </>
      )}
    </>
  );
}

/** Bosh sahifa bo'limlari joyi (hozir ko'rinib turgan tayyor dizaynda). */
function LayoutPane({
  design,
  edits,
  change,
  onClose,
}: {
  design: string;
  edits: Edits;
  change: Change;
  onClose: () => void;
}) {
  const desk = useDesk();
  const ref = { kind: 'layout' as const, key: LAYOUT_KEY, lang: '*' as const, design };
  const id = itemId(ref);
  const saved =
    ((desk.drafts.get(id) || desk.items.get(id))?.value as LayoutValue | null | undefined) || null;
  const mine = edits.get(id);
  return (
    <>
      <PaneHead title="Bosh sahifa bo‘limlari" onClose={onClose} />
      <p className="bo-hint">
        «{desk.designName(design)}» dizaynida. Bu yerda o‘zingizning bosh sahifangiz turibdi;
        foydalanuvchiniki qanday chiqishini «Oldindan ko‘rish»da tekshiring.
      </p>
      {design.startsWith('d-') ? (
        <p className="ad-text">
          Yaratilgan dizaynning bo‘limlari uning o‘z konstruktorida o‘zgaradi: Dizayn va kontent →
          Dizaynlar kutubxonasi.
        </p>
      ) : desk.can('edit') ? (
        <LayoutEditor
          value={mine ? (mine.value as LayoutValue | null) : saved}
          onChange={(v) =>
            change('', (m) => {
              if (JSON.stringify(v) === JSON.stringify(saved)) m.delete(id);
              else m.set(id, { ...ref, value: v });
            })
          }
        />
      ) : (
        <p className="ad-text">
          Bo‘limlar joyini o‘zgartirish uchun «Dizaynni tahrirlash» vakolati kerak.
        </p>
      )}
    </>
  );
}

function Idle({
  mode,
  edits,
  home,
  onPage,
  onLayout,
  onDrop,
  drafts,
}: {
  mode: 'edit' | 'browse';
  edits: Edits;
  home: boolean;
  onPage: boolean;
  onLayout: () => void;
  onDrop: (id: string) => void;
  drafts: number;
}) {
  const desk = useDesk();
  const { toast } = useApp();
  const { setPreview, ready } = useSkin();
  const design = useCmsDesign();
  const list = [...edits];
  return (
    <>
      <p className="cv-hint">
        {mode === 'browse'
          ? 'Sayt odatdagidek ishlaydi. Kerakli sahifani oching va «Tahrirlash»ni bosing.'
          : onPage
            ? 'O‘zgartirmoqchi bo‘lgan yozuv yoki rasm ustiga bosing. Tugmalar bu rejimda ishlamaydi.'
            : 'Bu sahifa alohida boshqariladi. «Sahifani ko‘rish»ga o‘tib, boshqa sahifani oching.'}
      </p>
      {ready && desk.themes && (
        <label className="ad-field">
          Sahifa qaysi dizaynda tursin (faqat sizda)
          <select
            value={design}
            onChange={(e) => {
              setPreview(e.target.value).catch((x: Error) => toast(x.message));
            }}
          >
            {[
              ...desk.themes.builtins,
              ...desk.themes.themes.filter((t) => t.status === 'published'),
            ].map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {home && mode === 'edit' && (
        <Button size="sm" variant="outline" onClick={onLayout}>
          <LayoutList size={16} />
          Bo‘limlar joyini o‘zgartirish
        </Button>
      )}
      {list.length > 0 && (
        <section className="cv-changes">
          <h3>Saqlanmagan o‘zgarishlar</h3>
          <p className="bo-hint">{summaryOf(list.map(([, c]) => c)).join(' ')}</p>
          <ul>
            {list.map(([id, c]) => {
              const t = refTitle(c);
              const wrong = problemOf(c);
              return (
                <li key={id}>
                  <span>
                    <b>{t.name}</b>
                    <small>
                      {t.page} → {t.section}
                      {c.lang !== '*' && ` · ${LANG_TITLE[c.lang as Lang]}`}
                    </small>
                    {wrong && <small className="st-bad">{wrong}</small>}
                  </span>
                  <button
                    type="button"
                    className="ad-icon"
                    aria-label={'O‘zgarishni bekor qilish: ' + t.name}
                    onClick={() => onDrop(id)}
                  >
                    <Trash2 size={17} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {drafts > 0 && (
        <p className="cv-drafts">
          <Badge tone="draft">{drafts} ta qoralama</Badge> sizga ko‘rinib turibdi, saytda hali yo‘q.
        </p>
      )}
    </>
  );
}
