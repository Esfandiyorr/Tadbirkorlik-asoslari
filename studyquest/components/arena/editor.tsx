'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Download, ImagePlus, Plus, Save, Trash2, X } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { shrink } from '../site-content';
import { localQuizzes, tri, useArenaApi } from './api';
import { SetCover, useCatName } from './cards';
import {
  BANK,
  BANK_CATS,
  arenaImg,
  type BankCat,
  type BankDraft,
  type BankList,
} from '@/lib/arena/bank';
import { responseError } from '@/lib/outcome';

/* ✍️ Savollar blankasini tuzish: nomi, yo'nalishi, muqovasi, kutubxonaga qo'yish va savollar (har biriga rasm ham).
   Yozilgani shu oynada (sessionStorage) saqlanib turadi — sahifa yangilansa yoki tasodifan yopilsa qaytadi; blanka
   saqlangach o'chadi. Rasm tanlangan zahoti yuklanadi; saqlanmagan blankaning rasmlarini server o'zi tozalaydi. */

type Q = { k: number; q: string; a: string[]; c: number; e: string; img?: string };
type Form = { title: string; cat: BankCat; cover?: string; shared: boolean; by: string; qs: Q[] };
let next = 1;
const blank = (): Q => ({ k: next++, q: '', a: ['', '', '', ''], c: 0, e: '' });
const four = (a: string[]) => [...a, '', '', ''].slice(0, 4);
const KEEP = 'sq-arena-blanka:';

function useUpload() {
  const { request } = useApp();
  return useCallback(
    async (file: File) => {
      const body = await shrink(file, 1280);
      const r = await request('/api/arena/rasm', {
        method: 'POST',
        headers: { 'Content-Type': body.type || 'application/octet-stream' },
        body,
      });
      if (!r.ok) throw await responseError(r);
      return ((await r.json()) as { key: string }).key;
    },
    [request],
  );
}

/** Rasm tugmasi: tanlash → yuklash → ko'rinish va «olib tashlash». */
function PicButton({
  value,
  label,
  onChange,
  onBusy,
}: {
  value?: string;
  label: string;
  onChange: (key?: string) => void;
  onBusy: (on: boolean) => void;
}) {
  const { lang, toast } = useApp();
  const L = tri(lang);
  const upload = useUpload();
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file || busy) return;
    setBusy(true);
    onBusy(true);
    try {
      onChange(await upload(file));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
      onBusy(false);
    }
  };
  return (
    <span className="ar-pic-btn">
      <label className={'promo-file' + (busy ? ' is-busy' : '')}>
        <ImagePlus size={16} aria-hidden="true" />
        <span>
          {busy
            ? L('Yuklanmoqda…', 'Uploading…', 'Загрузка…', 'arena.uploading.label')
            : value
              ? L(
                  'Boshqa rasm',
                  'Another picture',
                  'Другая картинка',
                  'arena.another-picture.label',
                )
              : label}
        </span>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={busy}
          onChange={(e) => {
            void pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {value && !busy && (
        <Button type="button" size="sm" variant="ghost" onClick={() => onChange(undefined)}>
          <X size={14} />{' '}
          {L('Rasmni olish', 'Remove picture', 'Убрать картинку', 'arena.remove-picture.button')}
        </Button>
      )}
    </span>
  );
}

export function SetEditor({ id }: { id: string }) {
  const { lang, toast, data } = useApp();
  const L = tri(lang);
  const cat = useCatName();
  const { get, post } = useArenaApi();
  const [form, setForm] = useState<Form | null>(null);
  const [old, setOld] = useState<BankDraft | null>(null);
  const [can, setCan] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploads, setUploads] = useState(0);
  const [err, setErr] = useState('');
  const [tried, setTried] = useState(false);
  const dirty = useRef(false);
  const local = typeof window === 'undefined' ? [] : localQuizzes();
  const keep = KEEP + (data?.user?.id || '') + ':' + (id || 'yangi');

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [list, set] = await Promise.all([
          get<BankList>('?bank=mine'),
          id ? get<BankDraft>('?set=' + id) : null,
        ]);
        if (!alive) return;
        setCan(list.share);
        setOld(set);
        let saved: Form | null = null;
        try {
          saved = JSON.parse(sessionStorage.getItem(keep) || 'null') as Form | null;
        } catch {}
        if (saved && Array.isArray(saved.qs) && (!set || set.mine)) {
          dirty.current = true;
          setForm({ ...saved, qs: saved.qs.map((q) => ({ ...q, k: next++, a: four(q.a) })) });
          return;
        }
        setForm(
          set
            ? {
                title: set.title,
                cat: set.cat,
                cover: set.cover,
                shared: set.shared,
                by: set.by,
                qs: set.qs.map((q) => ({ ...q, k: next++, a: four(q.a), e: q.e || '' })),
              }
            : { title: '', cat: 'other', shared: false, by: '', qs: [blank(), blank(), blank()] },
        );
      } catch (e) {
        if (alive) setErr((e as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [get, id, keep]);

  useEffect(() => {
    if (!form || !dirty.current) return;
    const t = setTimeout(() => {
      try {
        sessionStorage.setItem(keep, JSON.stringify(form));
      } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [form, keep]);

  const set = (p: Partial<Form>) => {
    dirty.current = true;
    setForm((f) => (f ? { ...f, ...p } : f));
  };
  const upd = (k: number, p: Partial<Q>) => {
    dirty.current = true;
    setForm((f) => (f ? { ...f, qs: f.qs.map((q) => (q.k === k ? { ...q, ...p } : q)) } : f));
  };
  const onBusy = (on: boolean) => setUploads((n) => n + (on ? 1 : -1));

  const back = (
    <Button
      variant="ghost"
      onClick={() => navigate(id ? 'arena/blanka/' + id : 'arena/blanka/meniki')}
    >
      <ArrowLeft size={18} /> {L('Blankalar', 'Sets', 'Бланки', 'arena.sets-2.button')}
    </Button>
  );
  if (!form)
    return err ? (
      <section className="panel ar-panel" role="alert">
        {back}
        <h1>
          {L(
            'Blanka ochilmadi',
            'Could not open the set',
            'Бланк не открылся',
            'arena.could-not-open-set-2.title',
          )}
        </h1>
        <p>{err}</p>
      </section>
    ) : (
      <div className="skeleton h-40" />
    );
  if (old && !old.mine) return <ReadOnly set={old} back={back} />;

  /** Bo'sh qoldirilgan savol hisobga olinmaydi; boshlangani to'liq bo'lishi kerak. */
  const problem = (q: Q): string => {
    const opts = q.a.filter((x) => x.trim());
    if (!q.q.trim() && !opts.length && !q.img && !q.e.trim()) return 'empty';
    if (q.q.trim().length < 3)
      return L(
        'Savol matnini yozing',
        'Write the question',
        'Напишите вопрос',
        'arena.write-question.text',
      );
    if (opts.length < 2)
      return L(
        'Kamida 2 ta variant yozing',
        'Write at least 2 options',
        'Минимум 2 варианта',
        'arena.write-at-least-2.text',
      );
    if (!q.a[q.c].trim())
      return L(
        'To‘g‘ri javobni belgilang',
        'Mark the right answer',
        'Отметьте верный ответ',
        'arena.mark-right-answer.text',
      );
    return '';
  };
  const ready = form.qs.filter((q) => !problem(q));
  const bad = form.qs.filter((q) => problem(q) && problem(q) !== 'empty');
  const few = form.shared && ready.length < BANK.minShared;
  const save = async () => {
    setTried(true);
    if (busy || uploads) return;
    if (!form.title.trim())
      return setErr(
        L(
          'Blankaga nom bering.',
          'Give the set a title.',
          'Дайте бланку название.',
          'arena.give-set-title.text',
        ),
      );
    if (bad.length)
      return setErr(
        L(
          'Belgilangan savollarni to‘ldiring yoki o‘chiring.',
          'Complete or remove the marked questions.',
          'Заполните или удалите отмеченные вопросы.',
          'arena.complete-remove-marked-questions.text',
        ),
      );
    if (!ready.length)
      return setErr(
        L(
          'Kamida bitta savol yozing.',
          'Write at least one question.',
          'Напишите хотя бы один вопрос.',
          'arena.write-at-least-one.text',
        ),
      );
    if (few)
      return setErr(
        L(
          'Kutubxonaga qo‘yish uchun kamida {n} ta savol kerak.',
          'At least {n} questions are needed for the library.',
          'Для библиотеки нужно минимум {n} вопроса.',
          'arena.at-least-questions-needed-3.text',
          { n: BANK.minShared },
        ),
      );
    setBusy(true);
    setErr('');
    try {
      const r = await post<{ set: string }>({
        op: 'saveSet',
        ...(id ? { id } : {}),
        title: form.title.trim(),
        cat: form.cat,
        ...(form.cover ? { cover: form.cover } : {}),
        shared: form.shared,
        by: form.by.trim(),
        qs: ready.map((q) => {
          const opts = q.a.map((x, k) => ({ x: x.trim(), k })).filter((o) => o.x);
          return {
            q: q.q.trim(),
            a: opts.map((o) => o.x),
            c: opts.findIndex((o) => o.k === q.c),
            ...(q.e.trim() ? { e: q.e.trim() } : {}),
            ...(q.img ? { img: q.img } : {}),
          };
        }),
      });
      dirty.current = false;
      try {
        sessionStorage.removeItem(keep);
      } catch {}
      toast(L('Blanka saqlandi', 'The set is saved', 'Бланк сохранён', 'arena.set-saved.message'));
      navigate('arena/blanka/' + r.set);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ar-bank">
      <header className="ar-room-head">
        {back}
        <div className="ar-room-title">
          <h1>
            {id
              ? L('Blankani tahrirlash', 'Edit the set', 'Изменить бланк', 'arena.edit-set.title')
              : L(
                  'Yangi savollar blankasi',
                  'New question set',
                  'Новый бланк вопросов',
                  'arena.new-question-set.title',
                )}
          </h1>
          <small>
            {L(
              'Tayyor savollar: {n}',
              'Questions ready: {n}',
              'Готово вопросов: {n}',
              'arena.questions-ready.text',
              {
                n: ready.length,
              },
            )}
          </small>
        </div>
      </header>
      <div className="ar-form panel ar-setform">
        <div className="ar-setform-cover">
          <SetCover cat={form.cat} cover={form.cover} eager />
          {can && (
            <PicButton
              value={form.cover}
              label={L('Muqova rasmi', 'Cover picture', 'Обложка', 'arena.cover-picture.label')}
              onChange={(cover) => set({ cover })}
              onBusy={onBusy}
            />
          )}
          {can && !form.cover && (
            <small className="ar-muted">
              {L(
                'Rasm qo‘ymasangiz — yo‘nalish belgisi turadi.',
                'Without a picture the category icon is shown.',
                'Без картинки будет значок направления.',
                'arena.without-picture-category-icon.text',
              )}
            </small>
          )}
        </div>
        <div className="ar-setform-main">
          <label className="ar-field">
            <span>{L('Blanka nomi', 'Set title', 'Название бланка', 'arena.set-title.label')}</span>
            <input
              value={form.title}
              maxLength={BANK.titleMax}
              aria-invalid={tried && !form.title.trim()}
              placeholder={L(
                'Masalan: Ingliz tili bo‘yicha savollar',
                'e.g. English language questions',
                'Напр.: вопросы по английскому',
                'arena.e-g-english-language.placeholder',
              )}
              onChange={(e) => set({ title: e.target.value })}
            />
          </label>
          <fieldset className="ar-field">
            <legend>{L('Yo‘nalish', 'Category', 'Направление', 'arena.category.label')}</legend>
            <div className="ar-cats">
              {BANK_CATS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={form.cat === c}
                  onClick={() => set({ cat: c })}
                >
                  {cat(c)}
                </button>
              ))}
            </div>
          </fieldset>
          {(can || form.shared) && (
            <div className="ar-field">
              <label className="ar-check">
                <input
                  type="checkbox"
                  checked={form.shared}
                  onChange={(e) => set({ shared: e.target.checked })}
                />
                <span>
                  <b>
                    {L(
                      'Kutubxonaga qo‘yish',
                      'Add to the library',
                      'Добавить в библиотеку',
                      'arena.add-library.label',
                    )}
                  </b>
                  <small>
                    {L(
                      'Hamma shu blanka bilan o‘ynay oladi. To‘g‘ri javoblar ko‘rinmaydi. Belgilanmasa — faqat sizniki.',
                      'Everyone can play this set. Right answers stay hidden. Unchecked — only yours.',
                      'Все смогут играть по бланку. Ответы не видны. Без отметки — только ваш.',
                      'arena.everyone-can-play-this.text',
                    )}
                  </small>
                </span>
              </label>
              {form.shared && (
                <input
                  value={form.by}
                  maxLength={BANK.byMax}
                  aria-label={L(
                    'Muallif nomi',
                    'Author name',
                    'Имя автора',
                    'arena.author-name.aria',
                  )}
                  placeholder={L(
                    'Muallif nomi yoki taxallus (bo‘sh — ismingiz)',
                    'Author name or nickname (empty — your name)',
                    'Имя автора или ник (пусто — ваше имя)',
                    'arena.author-name-nickname-empty.placeholder',
                  )}
                  onChange={(e) => set({ by: e.target.value })}
                />
              )}
            </div>
          )}
          {!id && local.length > 0 && (
            <div className="ar-row">
              <Download size={16} aria-hidden="true" />
              <select
                aria-label={L(
                  'Mening testlarimdan olish',
                  'Import from My quizzes',
                  'Импорт из Моих тестов',
                  'arena.import-from-my-quizzes.aria',
                )}
                value=""
                onChange={(e) => {
                  const x = local.find((l) => l.id === e.target.value);
                  if (x)
                    set({
                      title: form.title || x.title,
                      qs: x.qs.map((q) => ({ ...q, k: next++, a: four(q.a), e: q.e || '' })),
                    });
                }}
              >
                <option value="">
                  {L(
                    '«Mening testlarim»dan olish…',
                    'Import from “My quizzes”…',
                    'Импорт из «Моих тестов»…',
                    'arena.import-from-my-quizzes.label',
                  )}
                </option>
                {local.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} ({x.qs.length})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      <ol className="ar-qedit">
        {form.qs.map((q, i) => {
          const p = tried ? problem(q) : '';
          const n = String(i + 1);
          return (
            <li key={q.k} className={p && p !== 'empty' ? 'is-bad' : ''}>
              <div className="ar-row">
                <b>{n}.</b>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={q.q}
                  aria-label={L(
                    'Savol matni {n}',
                    'Question text {n}',
                    'Текст вопроса {n}',
                    'arena.question-text.aria',
                    { n },
                  )}
                  placeholder={L(
                    'Savol matni',
                    'Question text',
                    'Текст вопроса',
                    'arena.question-text.placeholder',
                  )}
                  onChange={(e) => upd(q.k, { q: e.target.value })}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={L(
                    'Savolni o‘chirish {n}',
                    'Remove question {n}',
                    'Удалить вопрос {n}',
                    'arena.remove-question.aria',
                    { n },
                  )}
                  onClick={() => set({ qs: form.qs.filter((x) => x.k !== q.k) })}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
              {q.img && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="ar-q-img"
                  src={arenaImg(q.img)}
                  alt={L(
                    'Savol rasmi',
                    'Question picture',
                    'Картинка вопроса',
                    'arena.question-picture-2.alt',
                  )}
                  loading="lazy"
                />
              )}
              {(can || q.img) && (
                <PicButton
                  value={q.img}
                  label={L(
                    'Savolga rasm qo‘shish',
                    'Add a picture',
                    'Добавить картинку',
                    'arena.add-picture.label',
                  )}
                  onChange={(img) => upd(q.k, { img })}
                  onBusy={onBusy}
                />
              )}
              <div className="ar-qopts">
                {q.a.map((a, k) => (
                  <label key={k} className={q.c === k ? 'is-right' : ''}>
                    <input
                      type="radio"
                      name={'c' + q.k}
                      checked={q.c === k}
                      onChange={() => upd(q.k, { c: k })}
                      aria-label={
                        L(
                          'To‘g‘ri javob',
                          'Right answer',
                          'Верный ответ',
                          'arena.right-answer.aria',
                        ) +
                        ' ' +
                        'ABCD'[k]
                      }
                    />
                    <span>{'ABCD'[k]}</span>
                    <input
                      value={a}
                      maxLength={120}
                      placeholder={
                        L('Variant', 'Option', 'Вариант', 'arena.option.placeholder') +
                        ' ' +
                        'ABCD'[k]
                      }
                      onChange={(e) =>
                        upd(q.k, { a: q.a.map((y, j) => (j === k ? e.target.value : y)) })
                      }
                    />
                  </label>
                ))}
              </div>
              <input
                className="ar-qexp"
                value={q.e}
                maxLength={300}
                aria-label={L(
                  'Izoh {n}',
                  'Explanation {n}',
                  'Пояснение {n}',
                  'arena.explanation.aria',
                  { n },
                )}
                placeholder={L(
                  'Qisqa izoh — javobdan keyin ko‘rinadi (ixtiyoriy)',
                  'Short explanation shown after the answer (optional)',
                  'Пояснение после ответа (необязательно)',
                  'arena.short-explanation-shown-after.placeholder',
                )}
                onChange={(e) => upd(q.k, { e: e.target.value })}
              />
              {p && p !== 'empty' && <p className="ar-err">{p}</p>}
            </li>
          );
        })}
      </ol>
      <div className="ar-savebar">
        <Button
          variant="outline"
          disabled={form.qs.length >= BANK.maxQ}
          onClick={() => set({ qs: [...form.qs, blank()] })}
        >
          <Plus size={16} />{' '}
          {L('Savol qo‘shish', 'Add question', 'Добавить вопрос', 'arena.add-question.button')}
        </Button>
        <Button disabled={busy || uploads > 0} onClick={() => void save()}>
          <Save size={16} />{' '}
          {busy
            ? L('Saqlanmoqda…', 'Saving…', 'Сохранение…', 'arena.saving.button')
            : L('Blankani saqlash', 'Save the set', 'Сохранить бланк', 'arena.save-set.button')}
        </Button>
        {err && (
          <p className="ar-err" role="alert">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}

/** Moderator tekshiruvi: savollar to'g'ri javoblari bilan, o'zgartirib bo'lmaydi. */
function ReadOnly({ set, back }: { set: BankDraft; back: React.ReactNode }) {
  const { lang } = useApp();
  const L = tri(lang);
  return (
    <div className="ar-bank">
      <header className="ar-room-head">
        {back}
        <div className="ar-room-title">
          <h1>{set.title}</h1>
          <small>
            {L(
              'Tekshiruv ko‘rinishi — blankani faqat egasi o‘zgartiradi.',
              'Review only — the owner edits the set.',
              'Только просмотр — бланк меняет владелец.',
              'arena.review-only-owner-edits.text',
            )}
          </small>
        </div>
      </header>
      <ol className="ar-qedit">
        {set.qs.map((q, i) => (
          <li key={i}>
            <b>
              {i + 1}. {q.q}
            </b>
            {q.img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="ar-q-img"
                src={arenaImg(q.img)}
                alt={L(
                  'Savol rasmi',
                  'Question picture',
                  'Картинка вопроса',
                  'arena.question-picture-3.alt',
                )}
                loading="lazy"
              />
            )}
            <ul className="ar-readopts">
              {q.a.map((a, k) => (
                <li key={k} className={k === q.c ? 'is-right' : ''}>
                  {'ABCD'[k]}) {a}{' '}
                  {k === q.c && (
                    <Check
                      size={15}
                      aria-label={L(
                        'To‘g‘ri javob',
                        'Right answer',
                        'Верный ответ',
                        'arena.right-answer-2.aria',
                      )}
                    />
                  )}
                </li>
              ))}
            </ul>
            {q.e && <p className="ar-muted">{q.e}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}
