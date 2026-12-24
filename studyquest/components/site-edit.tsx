'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImageUp, MousePointerClick, Pause, RotateCcw, Save, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { tr } from '@/lib/points';
import { editableSiteText } from '@/lib/site-visuals';
import {
  SiteContent,
  EDIT,
  normText,
  skipped,
  originalText,
  originalPlaceholder,
  originalImage,
  countText,
  current,
  publishSiteContent,
  useSiteContent,
  ImageTarget,
  shrink,
} from './site-content';

type Target =
  | { kind: 'text'; o: string; shown: string }
  | { kind: 'placeholder'; o: string; shown: string }
  | ImageTarget;

/** Eski tahrirlash rejimi: kontent moduli o'chirilganda ishlaydi. Yangi muharrir yoqilganda (off) undan faqat
    rasm va kalitsiz yozuv oynasi qoladi. */
export function EditMode({ off }: { off: boolean }) {
  const { lang, request, toast } = useApp();
  const L = (uz: string, en: string, ru: string) => tr(lang, uz, en, ru);
  const [on, setOn] = useState(false),
    [paused, setPaused] = useState(false),
    [target, setTarget] = useState<Target | null>(null);
  const hover = useRef<Element | null>(null);
  useEffect(() => {
    const sync = () => {
      try {
        setOn(!off && sessionStorage.getItem(EDIT) === '1');
      } catch {}
    };
    sync();
    const image = (event: Event) => setTarget((event as CustomEvent<ImageTarget>).detail);
    const plain = (event: Event) => {
      const { text, placeholder } = (event as CustomEvent<{ text: string; placeholder?: boolean }>)
        .detail;
      // ekrandagi yozuv avval almashtirilgan bo'lishi mumkin — aslini topamiz
      const o = Object.entries(current.texts).find(([, n]) => normText(n) === text)?.[0] || text;
      setTarget({ kind: placeholder ? 'placeholder' : 'text', o, shown: text });
    };
    window.addEventListener('sq-edit', sync);
    window.addEventListener('sq-edit-image', image);
    window.addEventListener('sq-edit-plain', plain);
    return () => {
      window.removeEventListener('sq-edit', sync);
      window.removeEventListener('sq-edit-image', image);
      window.removeEventListener('sq-edit-plain', plain);
    };
  }, [off]);
  const finish = useCallback(() => {
    try {
      sessionStorage.removeItem(EDIT);
    } catch {}
    setOn(false);
    setTarget(null);
  }, []);
  useEffect(() => {
    if (!on || paused) return;
    document.documentElement.classList.add('se-editing');
    const unmark = () => {
      hover.current?.classList.remove('se-hover');
      hover.current = null;
    };
    const pick = (e: MouseEvent): Target | null => {
      const el = e.target as Element | null;
      if (!el || el.closest('[data-se-ui]')) return null;
      const visual = el.closest<HTMLElement>('[data-se-visual]');
      if (visual?.dataset.seVisual)
        return {
          kind: 'image',
          o: visual.dataset.seVisual,
          icon: visual.dataset.seFallback,
          shown: visual.dataset.seOriginal,
        };
      const img = el.closest('img');
      if (img) {
        const o = originalImage(img as HTMLImageElement);
        return o ? { kind: 'image', o, shown: (img as HTMLImageElement).src } : null;
      }
      if ((el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.getAttribute('placeholder'))
        return {
          kind: 'placeholder',
          o: originalPlaceholder(el),
          shown: el.getAttribute('placeholder')!,
        };
      const doc = document as Document & {
        caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node } | null;
        caretRangeFromPoint?: (x: number, y: number) => Range | null;
      };
      let node: Node | null | undefined =
        doc.caretPositionFromPoint?.(e.clientX, e.clientY)?.offsetNode ??
        doc.caretRangeFromPoint?.(e.clientX, e.clientY)?.startContainer;
      if (!(node?.nodeType === 3 && el.contains(node) && editableSiteText((node as Text).data))) {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        node = null;
        for (let t = walker.nextNode(); t; t = walker.nextNode())
          if (editableSiteText((t as Text).data) && !skipped(t.parentElement)) {
            node = t;
            break;
          }
      }
      if (!node || skipped(node.parentElement)) return null;
      return { kind: 'text', o: originalText(node as Text), shown: normText((node as Text).data) };
    };
    const move = (e: MouseEvent) => {
      const el = e.target as Element | null;
      if (!el || el === hover.current) return;
      unmark();
      if (el.closest('[data-se-ui]')) return;
      hover.current = el;
      el.classList.add('se-hover');
    };
    const click = (e: MouseEvent) => {
      if ((e.target as Element | null)?.closest?.('[data-se-ui]')) return;
      e.preventDefault();
      e.stopPropagation();
      const t = pick(e);
      if (t && t.kind !== 'image' && !editableSiteText(t.o))
        return toast(
          L(
            'Bu son yoki belgi — uni o‘zgartirib bo‘lmaydi.',
            'This is a number or symbol — it cannot be changed.',
            'Это число или символ — изменить нельзя.',
          ),
        );
      if (t) setTarget(t);
    };
    const block = (e: Event) => {
      if (!(e.target as Element | null)?.closest?.('[data-se-ui]')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('mouseover', move, true);
    document.addEventListener('click', click, true);
    document.addEventListener('submit', block, true);
    document.addEventListener('auxclick', block, true);
    return () => {
      unmark();
      document.documentElement.classList.remove('se-editing');
      document.removeEventListener('mouseover', move, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('submit', block, true);
      document.removeEventListener('auxclick', block, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, paused, toast, lang]);
  if (!on && !target) return null;
  return createPortal(
    <>
      {on && (
        <div
          className="se-bar"
          data-se-ui
          role="region"
          aria-label={L('Tahrirlash rejimi', 'Edit mode', 'Режим правки')}
        >
          <span>
            {paused
              ? L(
                  '🧭 Sahifalar bo‘ylab yuring, keyin «Tahrirlashga qaytish»ni bosing.',
                  '🧭 Browse the pages, then press “Back to editing”.',
                  '🧭 Перейдите на нужную страницу и нажмите «Вернуться к правке».',
                )
              : L(
                  '✏️ O‘zgartirmoqchi bo‘lgan yozuv yoki rasm ustiga bosing.',
                  '✏️ Click any text or picture to change it.',
                  '✏️ Нажмите на текст или картинку, чтобы изменить.',
                )}
          </span>
          <Button size="sm" variant="secondary" onClick={() => setPaused(!paused)}>
            {paused ? <MousePointerClick size={14} /> : <Pause size={14} />}
            {paused
              ? L('Tahrirlashga qaytish', 'Back to editing', 'Вернуться к правке')
              : L('Sahifalar bo‘ylab yurish', 'Browse pages', 'Перейти по страницам')}
          </Button>
          <Button size="sm" onClick={finish}>
            <X size={14} />
            {L('Tayyor', 'Done', 'Готово')}
          </Button>
        </div>
      )}
      {target && (
        <Editor
          key={target.kind + target.o}
          target={target}
          close={() => setTarget(null)}
          request={request}
          toast={toast}
          L={L}
        />
      )}
    </>,
    document.body,
  );
}

function Editor({
  target,
  close,
  request,
  toast,
  L,
}: {
  target: Target;
  close: () => void;
  request: (url: string, init?: RequestInit) => Promise<Response>;
  toast: (m: string) => void;
  L: (uz: string, en: string, ru: string) => string;
}) {
  const content = useSiteContent();
  const changed = target.kind === 'image' ? content.images[target.o] : content.texts[target.o];
  const [value, setValue] = useState(target.kind === 'image' ? '' : changed || target.o),
    [file, setFile] = useState<{ blob: Blob; url: string } | null>(null),
    [busy, setBusy] = useState(false);
  const count = target.kind === 'text' ? countText(target.o) : 0;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [close]);
  const fileUrl = file?.url;
  useEffect(
    () => () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    },
    [fileUrl],
  );
  async function post(input: unknown) {
    const r = await request('/api/platform', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'siteText', input }),
      }),
      v = await r.json();
    if (!r.ok) throw new Error(v.error || v.issues?.[0]?.message || 'Xatolik');
    return v as SiteContent;
  }
  async function run(work: () => Promise<SiteContent>, done: string) {
    setBusy(true);
    try {
      publishSiteContent(await work());
      toast(done);
      close();
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const save = () =>
    target.kind === 'image'
      ? file &&
        run(
          async () => {
            const form = new FormData();
            form.append('o', target.o);
            form.append('file', file.blob, 'rasm');
            const r = await request('/api/site/upload', { method: 'POST', body: form }),
              v = await r.json();
            if (!r.ok) throw new Error(v.error || 'Xatolik');
            return v;
          },
          L('Rasm almashtirildi ✅', 'Picture replaced ✅', 'Картинка заменена ✅'),
        )
      : run(
          () => post({ op: 'set', o: target.o, n: value }),
          L('Matn saqlandi ✅', 'Text saved ✅', 'Текст сохранён ✅'),
        );
  const reset = () =>
    run(
      () =>
        post(
          target.kind === 'image'
            ? { op: 'removeImage', o: target.o }
            : { op: 'remove', o: target.o },
        ),
      L('Asl holiga qaytarildi', 'Restored the original', 'Возвращён исходный вариант'),
    );
  return (
    <div
      className="se-scrim"
      data-se-ui
      onMouseDown={(e) => e.target === e.currentTarget && close()}
    >
      <section className="se-dialog" role="dialog" aria-modal="true" aria-labelledby="se-title">
        <h2 id="se-title">
          {target.kind === 'image'
            ? L('🖼 Rasmni almashtirish', '🖼 Replace the picture', '🖼 Заменить картинку')
            : L('✏️ Matnni o‘zgartirish', '✏️ Change the text', '✏️ Изменить текст')}
        </h2>
        {target.kind === 'image' ? (
          <>
            {target.label && <p className="se-label">{target.label}</p>}
            <div className="se-images">
              <figure>
                {file?.url || changed || target.shown ? (
                  <img
                    loading="lazy"
                    decoding="async"
                    src={file?.url || changed || target.shown}
                    alt=""
                  />
                ) : (
                  <span className="se-visual-preview" aria-hidden="true">
                    {target.icon || '🖼️'}
                  </span>
                )}
                <figcaption>
                  {file
                    ? L('Yangi rasm', 'New picture', 'Новая картинка')
                    : L('Hozirgi rasm', 'Current picture', 'Текущая картинка')}
                </figcaption>
              </figure>
            </div>
            <label className="se-file">
              <ImageUp size={16} />
              {L('Yangi rasm tanlash', 'Choose a new picture', 'Выбрать новую картинку')}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (!f) return;
                  try {
                    const blob = await shrink(f, target.o.startsWith('/visuals/') ? 800 : 1600);
                    setFile({ blob, url: URL.createObjectURL(blob) });
                  } catch (err) {
                    toast((err as Error).message);
                  }
                }}
              />
            </label>
            <p className="se-note">
              {L(
                'Rasm shu tasvir ishlatilgan joylarda yangilanadi. Katta fayl avtomatik kichraytiriladi.',
                'The picture updates wherever this visual is used. Large files are resized automatically.',
                'Картинка обновится во всех местах, где она используется. Большие файлы уменьшатся автоматически.',
              )}
            </p>
          </>
        ) : (
          <>
            <p className="se-label">{L('Asl matn', 'Original text', 'Исходный текст')}</p>
            <blockquote className="se-original">{target.o}</blockquote>
            <label className="se-label" htmlFor="se-new">
              {L('Yangi matn', 'New text', 'Новый текст')}
            </label>
            <textarea
              id="se-new"
              rows={Math.min(8, Math.max(2, Math.ceil(value.length / 60)))}
              maxLength={2000}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoFocus
            />
            <p className="se-note">
              {target.kind === 'placeholder'
                ? L(
                    'Bu — kiritish maydonidagi kulrang yordamchi yozuv.',
                    'This is the grey hint inside an input.',
                    'Это серая подсказка в поле ввода.',
                  )
                : L(
                    `Saytning hamma joyida aynan shu yozuv o‘zgaradi (bu sahifada ${Math.max(1, count)} ta joyda). Faqat hozirgi tildagi ko‘rinishi o‘zgaradi.`,
                    `This exact text changes everywhere on the site (${Math.max(1, count)} place(s) on this page). Only the current language is changed.`,
                    `Этот текст меняется на всём сайте (${Math.max(1, count)} на этой странице). Меняется только текущий язык.`,
                  )}
            </p>
          </>
        )}
        <div className="se-actions">
          <Button
            disabled={
              busy ||
              (target.kind === 'image'
                ? !file
                : !normText(value) || normText(value) === normText(changed || target.o))
            }
            onClick={() => void save()}
          >
            <Save size={15} />
            {L('Saqlash', 'Save', 'Сохранить')}
          </Button>
          {changed && (
            <Button variant="outline" disabled={busy} onClick={() => void reset()}>
              <RotateCcw size={15} />
              {L('Asl holiga qaytarish', 'Restore the original', 'Вернуть исходный')}
            </Button>
          )}
          <Button variant="ghost" disabled={busy} onClick={close}>
            {L('Bekor qilish', 'Cancel', 'Отмена')}
          </Button>
        </div>
      </section>
    </div>
  );
}
