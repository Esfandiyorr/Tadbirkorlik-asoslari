'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft, Download, Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import { localQuizzes, tri, useArenaApi } from './api';
import { ARENA } from '@/lib/arena/core';
import type { ArenaHome, ArenaSetCard } from '@/lib/arena/types';

/* 📚 09: savollar to'plami — o'qituvchi (yoki talaba) o'z savollarini saqlaydi va xona ochishda tanlaydi.
   Serverda saqlanadi (20 ta to'plamgacha, har birida 30 savolgacha); egasidan boshqa hech kim ko'rmaydi. */

type Q = { q: string; a: string[]; c: number; e?: string };
const blank = (): Q => ({ q: '', a: ['', '', '', ''], c: 0, e: '' });

export function ArenaBank({ id }: { id?: string }) {
  if (id) return <SetEditor id={id === 'yangi' ? '' : id} />;
  return <SetList />;
}

function SetList() {
  const { lang, toast } = useApp();
  const L = tri(lang);
  const { get, post } = useArenaApi();
  const [sets, setSets] = useState<ArenaSetCard[] | null>(null);
  const [err, setErr] = useState('');
  const load = () =>
    get<ArenaHome>()
      .then((h) => setSets(h.sets))
      .catch((e: Error) => setErr(e.message));
  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const drop = async (s: ArenaSetCard) => {
    if (
      !confirm(
        L(
          '«{title}» o‘chirilsinmi?',
          'Delete “{title}”?',
          'Удалить «{title}»?',
          'arena.delete.message',
          { title: s.title },
        ),
      )
    )
      return;
    try {
      await post({ op: 'dropSet', id: s.id });
      void load();
    } catch (e) {
      toast((e as Error).message);
    }
  };
  return (
    <div className="ar-bank">
      <header className="ar-room-head">
        <Button variant="ghost" onClick={() => navigate('arena')}>
          <ArrowLeft size={18} /> Arena
        </Button>
        <div className="ar-room-title">
          <h1>
            {L('Savollar to‘plami', 'Question bank', 'Банк вопросов', 'arena.question-bank.title')}
          </h1>
          <small>
            {L(
              'O‘z savollaringiz — faqat sizga ko‘rinadi. Xona ochishda «Savollar to‘plamim» manbasini tanlang.',
              'Your own questions — visible only to you. Pick “My question sets” when opening a room.',
              'Ваши вопросы — видны только вам. Выберите «Мои наборы» при открытии комнаты.',
              'arena.own-questions-visible-only.text',
            )}
          </small>
        </div>
        <Button
          onClick={() => navigate('arena/toplam/yangi')}
          disabled={!!sets && sets.length >= 20}
        >
          <Plus size={16} />{' '}
          {L('Yangi to‘plam', 'New set', 'Новый набор', 'arena.new-set-2.button')}
        </Button>
      </header>
      {err && (
        <p className="panel ar-panel" role="alert">
          {err}
        </p>
      )}
      {!sets && !err && <div className="skeleton h-40" />}
      {sets && (
        <ul className="ar-rooms">
          {sets.map((s) => (
            <li key={s.id} className="ar-room-card">
              <span className="ar-room-main">
                <b>{s.title}</b>
                <small>
                  {s.n} {L('ta savol', 'questions', 'вопросов', 'arena.questions.text')}
                </small>
              </span>
              <Button variant="outline" size="sm" onClick={() => navigate('arena/toplam/' + s.id)}>
                <Pencil size={14} /> {L('Tahrirlash', 'Edit', 'Изменить', 'arena.edit.button')}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => drop(s)}
                aria-label={L('O‘chirish', 'Delete', 'Удалить', 'arena.delete.aria')}
              >
                <Trash2 size={14} />
              </Button>
            </li>
          ))}
          {!sets.length && (
            <li className="ar-empty">
              {L(
                'Hali to‘plam yo‘q.',
                'No sets yet.',
                'Наборов пока нет.',
                'arena.no-sets-yet.empty',
              )}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function SetEditor({ id }: { id: string }) {
  const { lang, toast } = useApp();
  const L = tri(lang);
  const { get, post } = useArenaApi();
  const [title, setTitle] = useState('');
  const [qs, setQs] = useState<Q[]>(id ? [] : [blank()]);
  const [loaded, setLoaded] = useState(!id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const local = typeof window === 'undefined' ? [] : localQuizzes();
  useEffect(() => {
    if (!id) return;
    get<{ title: string; qs: Q[] }>('?set=' + id)
      .then((s) => {
        setTitle(s.title);
        setQs(s.qs.map((q) => ({ ...q, a: [...q.a, '', '', ''].slice(0, 4), e: q.e || '' })));
        setLoaded(true);
      })
      .catch((e: Error) => setErr(e.message));
  }, [get, id]);
  const upd = (i: number, f: (q: Q) => Q) => setQs((xs) => xs.map((q, k) => (k === i ? f(q) : q)));
  const clean = qs
    .map((q) => {
      const opts = q.a.map((x, k) => ({ x: x.trim(), k })).filter((o) => o.x);
      const c = opts.findIndex((o) => o.k === q.c);
      return {
        q: q.q.trim(),
        a: opts.map((o) => o.x),
        c,
        ...(q.e?.trim() ? { e: q.e.trim() } : {}),
      };
    })
    .filter((q) => q.q.length >= 3 && q.a.length >= 2 && q.c >= 0);
  const save = async () => {
    if (busy) return;
    setBusy(true);
    setErr('');
    try {
      await post({ op: 'saveSet', ...(id ? { id } : {}), title: title.trim(), qs: clean });
      toast(L('Saqlandi', 'Saved', 'Сохранено', 'arena.saved.message'));
      navigate('arena/toplam');
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (!loaded && !err) return <div className="skeleton h-40" />;
  return (
    <div className="ar-bank">
      <header className="ar-room-head">
        <Button variant="ghost" onClick={() => navigate('arena/toplam')}>
          <ArrowLeft size={18} /> {L('To‘plamlar', 'Sets', 'Наборы', 'arena.sets.button')}
        </Button>
        <div className="ar-room-title">
          <h1>
            {id
              ? L('To‘plamni tahrirlash', 'Edit set', 'Изменить набор', 'arena.edit-set.title')
              : L('Yangi to‘plam', 'New set', 'Новый набор', 'arena.new-set.title')}
          </h1>
          <small>
            {clean.length}/{qs.length}{' '}
            {L(
              'ta savol to‘liq',
              'questions complete',
              'вопросов заполнено',
              'arena.questions-complete.text',
            )}{' '}
            ·{' '}
            {L(
              'to‘g‘ri javobni doira bilan belgilang',
              'mark the right answer',
              'отметьте верный ответ',
              'arena.mark-right-answer.text',
            )}
          </small>
        </div>
      </header>
      <div className="ar-form panel">
        <label className="ar-field">
          <span>{L('To‘plam nomi', 'Set title', 'Название набора', 'arena.set-title.label')}</span>
          <input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        </label>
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
                if (!x) return;
                if (!title) setTitle(x.title);
                setQs(
                  x.qs.map((q) => ({ ...q, a: [...q.a, '', '', ''].slice(0, 4), e: q.e || '' })),
                );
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
        <ol className="ar-qedit">
          {qs.map((q, i) => (
            <li key={i}>
              <div className="ar-row">
                <b>{i + 1}.</b>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={q.q}
                  aria-label={
                    L('Savol matni', 'Question text', 'Текст вопроса', 'arena.question-text.aria') +
                    ' ' +
                    (i + 1)
                  }
                  placeholder={L(
                    'Savol matni',
                    'Question text',
                    'Текст вопроса',
                    'arena.question-text.placeholder',
                  )}
                  onChange={(e) => upd(i, (x) => ({ ...x, q: e.target.value }))}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={L(
                    'Savolni o‘chirish',
                    'Remove question',
                    'Удалить вопрос',
                    'arena.remove-question.aria',
                  )}
                  onClick={() => setQs((xs) => xs.filter((_, k) => k !== i))}
                >
                  <Trash2 size={14} />
                </Button>
              </div>
              <div className="ar-qopts">
                {q.a.map((a, k) => (
                  <label key={k} className={q.c === k ? 'is-right' : ''}>
                    <input
                      type="radio"
                      name={'c' + i}
                      checked={q.c === k}
                      onChange={() => upd(i, (x) => ({ ...x, c: k }))}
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
                        upd(i, (x) => ({
                          ...x,
                          a: x.a.map((y, j) => (j === k ? e.target.value : y)),
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <input
                className="ar-qexp"
                value={q.e || ''}
                maxLength={300}
                placeholder={L(
                  'Qisqa izoh (ixtiyoriy)',
                  'Short explanation (optional)',
                  'Пояснение (необязательно)',
                  'arena.short-explanation-optional.placeholder',
                )}
                onChange={(e) => upd(i, (x) => ({ ...x, e: e.target.value }))}
              />
            </li>
          ))}
        </ol>
        <div className="ar-actions">
          <Button
            variant="outline"
            disabled={qs.length >= ARENA.maxQ}
            onClick={() => setQs((xs) => [...xs, blank()])}
          >
            <Plus size={16} />{' '}
            {L('Savol qo‘shish', 'Add question', 'Добавить вопрос', 'arena.add-question.button')}
          </Button>
          <Button disabled={busy || !title.trim() || !clean.length} onClick={save}>
            <Save size={16} /> {L('Saqlash', 'Save', 'Сохранить', 'arena.save.button')}
          </Button>
        </div>
        {err && (
          <p className="ar-err" role="alert">
            {err}
          </p>
        )}
      </div>
    </div>
  );
}
