'use client';
import { useRef, useState } from 'react';
import { Download, Eye, FileText, Plus, Save, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Confirm } from '../admin/kit';
import { Oops, PASSPORT_API, useAct, useWords, type Mine } from './common';
import { PdfPages } from './pdf';
import { PickEditor } from './pick';
import { responseError } from '@/lib/outcome';
import { CV_LANG_NAME, purposeWords } from '@/lib/passport-text';
import {
  CV_LANGS,
  CV_TITLE,
  LIMITS,
  newSetup,
  portfolioOf,
  PURPOSES,
  type CvDraft,
  type CvLang,
  type CvSetup,
} from '@/lib/passport';

/* 📄 19: «CV tayyorlash» — maqsad, til, bo'limlar va tartibi, keyin ko'rib chiqish va PDF. PDF serverda yasaladi va
   saqlanmaydi; ekranda ko'ringan fayl bilan yuklab olingani bitta. Tanlov (qoralama) faqat egasiga ko'rinadi. */
export type CvWork = { id: string | null; v: number; title: string; setup: CvSetup };
type Built = { of: string; file: Blob; pages: number; missing: string };

export function CvTab({
  mine,
  work,
  setWork,
}: {
  mine: Mine;
  work: CvWork | null;
  setWork: (w: CvWork) => void;
}) {
  const { lang, request, toast } = useApp();
  const { L } = useWords();
  const purposes = purposeWords(L);
  const { view } = mine;
  const act = useAct(mine);
  const [built, setBuilt] = useState<Built | null>(null);
  const [making, setMaking] = useState(false);
  const [drop, setDrop] = useState<CvDraft | null>(null);
  const shown = useRef<HTMLElement>(null);
  const fresh = (): CvWork => ({
    id: null,
    v: 0,
    title: '',
    setup: newSetup(view, 'job', lang as CvLang),
  });
  const w = work || fresh();
  const { setup } = w;
  const put = (x: Partial<CvSetup>) => setWork({ ...w, setup: { ...setup, ...x } });
  const copy = portfolioOf(view, setup);
  const of = JSON.stringify(setup);
  const same = built?.of === of;

  /** Shu tanlov bo'yicha fayl: tayyori bo'lsa o'zi, bo'lmasa server yasaydi. */
  const make = async (): Promise<Built | null> => {
    if (built && same) return built;
    setMaking(true);
    act.setError('');
    try {
      const r = await request(PASSPORT_API, {
        method: 'POST',
        body: JSON.stringify({ op: 'pdf', setup }),
      });
      if (!r.ok) throw await responseError(r);
      const next: Built = {
        of,
        file: await r.blob(),
        pages: Number(r.headers.get('x-pages')) || 1,
        missing: decodeURIComponent(r.headers.get('x-missing') || ''),
      };
      setBuilt(next);
      return next;
    } catch (e) {
      act.setError((e as Error).message);
      return null;
    } finally {
      setMaking(false);
    }
  };
  const preview = async () => {
    // telefonda ko'rinish pastda: tayyor bo'lgach o'sha yerga o'tiladi
    if ((await make()) && matchMedia('(max-width: 980px)').matches)
      shown.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const download = async () => {
    const b = await make();
    if (!b) return;
    const url = URL.createObjectURL(b.file);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CV — ${copy.name.replace(/[\\/:*?"<>|]/g, ' ').trim()}.pdf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };
  const save = async () => {
    const title = w.title.trim() || purposes[setup.purpose].title;
    const v = await act.run({ op: 'cv', id: w.id, v: w.v, title, setup });
    if (!v) return;
    const kept = w.id ? v.cvs.find((c) => c.id === w.id) : v.cvs[v.cvs.length - 1];
    if (kept) setWork({ id: kept.id, v: kept.v, title: kept.title, setup: kept.setup });
    toast(L('Saqlandi', 'Saved', 'Сохранено', 'passport.saved.message'));
  };
  const ready = copy.sections.length > 0;
  return (
    <div className="pp-cv">
      <div className="pp-main">
        {view.cvs.length > 0 && (
          <section className="panel pp-drafts">
            <h2>
              {L('Saqlangan CV’lar', 'Saved CVs', 'Сохранённые CV', 'passport.saved-cvs.title')}
            </h2>
            <ul>
              {view.cvs.map((c) => (
                <li key={c.id} className={c.id === w.id ? 'on' : ''}>
                  <button
                    type="button"
                    aria-pressed={c.id === w.id}
                    onClick={() => setWork({ id: c.id, v: c.v, title: c.title, setup: c.setup })}
                  >
                    <FileText size={17} aria-hidden="true" />
                    <span>
                      <b>{c.title}</b>
                      <small>
                        {purposes[c.setup.purpose].title} · {CV_LANG_NAME[c.setup.lang]}
                      </small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className="pp-x"
                    aria-label={L(
                      '{title}: o‘chirish',
                      '{title}: delete',
                      '{title}: удалить',
                      'passport.delete-cv.aria',
                      { title: c.title },
                    )}
                    onClick={() => setDrop(c)}
                  >
                    <Trash2 size={17} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            {w.id && (
              <button type="button" className="pp-link" onClick={() => setWork(fresh())}>
                <Plus size={16} aria-hidden="true" />
                {L('Yangi CV', 'New CV', 'Новое CV', 'passport.new-cv.button')}
              </button>
            )}
          </section>
        )}
        <section className="panel pp-build">
          <fieldset className="pp-set">
            <legend>
              {L(
                'CV nima uchun?',
                'What is the CV for?',
                'Для чего CV?',
                'passport.cv-purpose.label',
              )}
            </legend>
            <div className="pp-choice">
              {PURPOSES.map((p) => (
                <label key={p} className={setup.purpose === p ? 'on' : ''}>
                  <input
                    type="radio"
                    name="cv-purpose"
                    checked={setup.purpose === p}
                    onChange={() => {
                      // yangi maqsad — yangi tartib; aloqa ma'lumoti va til tanlovi qoladi
                      const n = newSetup(view, p, setup.lang);
                      put({ ...n, contact: setup.contact, headline: setup.headline });
                    }}
                  />
                  <span>
                    <b>{purposes[p].title}</b>
                    <small>{purposes[p].text}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="ad-field">
            {L('CV tili', 'CV language', 'Язык CV', 'passport.cv-language.label')}
            <select value={setup.lang} onChange={(e) => put({ lang: e.target.value as CvLang })}>
              {CV_LANGS.map((x) => (
                <option key={x} value={x}>
                  {CV_LANG_NAME[x]}
                </option>
              ))}
            </select>
            <small>
              {L(
                'Sarlavhalar shu tilda chiqadi. O‘zingiz yozgan matn tarjima qilinmaydi va o‘zgarmaydi.',
                'Headings appear in this language. The text you wrote is not translated or changed.',
                'Заголовки будут на этом языке. Ваш текст не переводится и не меняется.',
                'passport.own-text-not-translated.text',
              )}
            </small>
          </label>
          <PickEditor view={view} pick={setup} onChange={(s) => setWork({ ...w, setup: s })} />
          <label className="ad-field">
            {L(
              'CV nomi (faqat o‘zingiz uchun)',
              'CV title (only for you)',
              'Название CV (только для вас)',
              'passport.cv-title.label',
            )}
            <input
              value={w.title}
              maxLength={CV_TITLE}
              placeholder={purposes[setup.purpose].title}
              onChange={(e) => setWork({ ...w, title: e.target.value })}
            />
          </label>
          {!ready && (
            <p className="pp-note" role="status">
              {L(
                'Kamida bitta to‘ldirilgan bo‘limni tanlang.',
                'Choose at least one section with entries.',
                'Выберите хотя бы один заполненный раздел.',
                'passport.choose-section.text',
              )}
            </p>
          )}
          <Oops text={act.error} />
          <div className="ad-actions">
            <Button disabled={making || !ready} onClick={() => void preview()}>
              <Eye size={17} aria-hidden="true" />
              {making
                ? L('Tayyorlanmoqda…', 'Preparing…', 'Готовим…', 'passport.preparing.button')
                : L('Oldindan ko‘rish', 'Preview', 'Предпросмотр', 'passport.preview.button')}
            </Button>
            <Button variant="outline" disabled={making || !ready} onClick={() => void download()}>
              <Download size={17} aria-hidden="true" />
              {L('PDF yuklab olish', 'Download PDF', 'Скачать PDF', 'passport.download-pdf.button')}
            </Button>
            <Button
              variant="outline"
              disabled={act.busy || !ready || (!w.id && view.cvs.length >= LIMITS.cvs)}
              onClick={() => void save()}
            >
              <Save size={17} aria-hidden="true" />
              {L(
                'Tanlovni saqlash',
                'Save choices',
                'Сохранить выбор',
                'passport.save-choices.button',
              )}
            </Button>
          </div>
        </section>
      </div>
      <section
        ref={shown}
        className="pp-preview"
        aria-label={L('CV ko‘rinishi', 'CV preview', 'Вид CV', 'passport.cv-preview.aria')}
      >
        {built ? (
          <>
            <p className="pp-pages" role="status">
              {same
                ? L('{n} bet', '{n} page(s)', 'Страниц: {n}', 'passport.page-count.text', {
                    n: built.pages,
                  })
                : L(
                    'Tanlov o‘zgardi. Yangi ko‘rinish uchun «Oldindan ko‘rish»ni bosing.',
                    'Your choices changed. Press “Preview” to refresh.',
                    'Выбор изменился. Нажмите «Предпросмотр», чтобы обновить.',
                    'passport.preview-outdated.text',
                  )}
            </p>
            {same && built.missing && (
              <p className="pp-warn" role="alert">
                {L(
                  'Bu belgilar PDF shriftida yo‘q va tushib qoldi: {list}',
                  'These characters are not in the PDF font and were left out: {list}',
                  'Этих символов нет в шрифте PDF, они пропущены: {list}',
                  'passport.missing-characters.text',
                  { list: built.missing },
                )}
              </p>
            )}
            <div className={same ? '' : 'is-old'}>
              <PdfPages file={built.file} />
            </div>
          </>
        ) : (
          <div className="pp-blank">
            <FileText size={34} aria-hidden="true" />
            <p>
              {L(
                'CV shu yerda ko‘rinadi. Ko‘rgan faylingizning aynan o‘zi yuklab olinadi.',
                'Your CV appears here. The file you download is exactly the one you see.',
                'CV появится здесь. Скачается именно тот файл, который вы видите.',
                'passport.cv-appears-here.text',
              )}
            </p>
          </div>
        )}
        <p className="pp-note">
          {L(
            'Yuklab olingan PDF — alohida fayl. Uni kimgadir yuborsangiz, keyin saytdan qaytarib olib yoki o‘zgartirib bo‘lmaydi.',
            'A downloaded PDF is a separate file. Once you send it to someone, it cannot be recalled or changed from the site.',
            'Скачанный PDF — отдельный файл. Если вы его кому-то отправите, отозвать или изменить его с сайта нельзя.',
            'passport.pdf-cannot-be-recalled.text',
          )}
        </p>
      </section>
      {drop && (
        <Confirm
          danger
          title={L(
            'CV o‘chirilsinmi?',
            'Delete this CV?',
            'Удалить CV?',
            'passport.delete-cv.title',
          )}
          text={L(
            '«{title}» tanlovi o‘chadi. Yozuvlaringiz va oldin yuklab olingan PDF qoladi.',
            'The choices saved as “{title}” will be deleted. Your entries and downloaded PDFs stay.',
            'Выбор «{title}» будет удалён. Ваши записи и скачанные PDF останутся.',
            'passport.delete-cv.text',
            { title: drop.title },
          )}
          yes={L('O‘chirish', 'Delete', 'Удалить', 'passport.delete.button')}
          no={L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          busy={act.busy}
          onClose={() => setDrop(null)}
          onYes={async () => {
            const ok = await act.run({ op: 'cv-drop', id: drop.id });
            if (ok && w.id === drop.id) setWork({ ...w, id: null, v: 0 });
            setDrop(null);
          }}
        />
      )}
    </div>
  );
}
