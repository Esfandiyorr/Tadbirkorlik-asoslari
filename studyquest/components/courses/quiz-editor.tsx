'use client';
import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../ui/button';
import { useL } from './parts';
import { LIMITS, newId, newQuiz, questionProblem, type WorkQuiz } from '@/lib/courses/draft';
import type { Question } from '@/lib/types';

/* 📝 16: dars testi muharriri. To'g'ri javob faqat muallif va administratorga ko'rinadi — o'quvchiga yuborilmaydi. */
const blank = (type: Question['type'], prompt = ''): Question => ({
  id: newId(),
  type,
  prompt,
  explanation: '',
  ...(type === 'choice'
    ? { options: ['', ''], answer: '' }
    : type === 'boolean'
      ? { answer: true }
      : type === 'short'
        ? { accepted: [''] }
        : { pairs: ['', ''], options: ['', ''], answer: {} }),
});

export function QuizEditor({
  quiz,
  onChange,
  disabled,
}: {
  quiz?: WorkQuiz;
  onChange: (q: WorkQuiz | undefined) => void;
  disabled: boolean;
}) {
  const L = useL();
  if (!quiz)
    return (
      <div className="cx-block">
        <h3>{L('Test', 'Quiz', 'Тест', 'editor.quiz.title')}</h3>
        <p className="cx-hint">
          {L(
            'Ixtiyoriy. O‘quvchi darsdan keyin o‘zini tekshiradi.',
            'Optional. Learners check themselves after the lesson.',
            'Необязательно. Ученик проверит себя после урока.',
            'editor.optional-learners-check-themselves.text',
          )}
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          onClick={() => onChange({ ...newQuiz(), questions: [blank('choice')] })}
        >
          <Plus size={16} aria-hidden="true" />{' '}
          {L('Test qo‘shish', 'Add a quiz', 'Добавить тест', 'editor.add-quiz.button')}
        </Button>
      </div>
    );
  const set = (v: Partial<WorkQuiz>) => onChange({ ...quiz, ...v });
  const number = (label: string, key: 'passing' | 'attempts' | 'minutes', max: number) => (
    <label>
      {label}
      <input
        className="input"
        type="number"
        inputMode="numeric"
        min={1}
        max={max}
        disabled={disabled}
        value={quiz[key]}
        onChange={(e) =>
          set({ [key]: Math.max(1, Math.min(max, Math.round(+e.target.value) || 1)) })
        }
      />
    </label>
  );
  return (
    <div className="cx-block">
      <div className="cx-block-head">
        <h3>{L('Test', 'Quiz', 'Тест', 'editor.quiz-2.title')}</h3>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={disabled}
          onClick={() => {
            if (
              confirm(
                L(
                  'Test va undagi savollar olib tashlansinmi?',
                  'Remove the quiz and its questions?',
                  'Удалить тест и его вопросы?',
                  'editor.remove-quiz-its-questions.message',
                ),
              )
            )
              onChange(undefined);
          }}
        >
          <Trash2 size={15} aria-hidden="true" />{' '}
          {L('Testni olib tashlash', 'Remove quiz', 'Удалить тест', 'editor.remove-quiz.button')}
        </Button>
      </div>
      <div className="cx-three">
        {number(
          L('O‘tish bali, %', 'Pass mark, %', 'Проходной балл, %', 'editor.pass-mark.text'),
          'passing',
          100,
        )}
        {number(
          L('Urinishlar soni', 'Attempts', 'Попытки', 'editor.attempts.text'),
          'attempts',
          10,
        )}
        {number(
          L('Vaqt, daqiqa', 'Time, min', 'Время, мин', 'editor.time-min.text'),
          'minutes',
          120,
        )}
      </div>
      <ol className="cx-questions">
        {quiz.questions.map((q, i) => (
          <QuestionEditor
            key={q.id}
            n={i + 1}
            q={q}
            disabled={disabled}
            onChange={(x) => set({ questions: quiz.questions.map((y) => (y.id === q.id ? x : y)) })}
            onRemove={() => set({ questions: quiz.questions.filter((y) => y.id !== q.id) })}
          />
        ))}
      </ol>
      <Button
        type="button"
        variant="outline"
        disabled={disabled || quiz.questions.length >= LIMITS.questions}
        onClick={() => set({ questions: [...quiz.questions, blank('choice')] })}
      >
        <Plus size={16} aria-hidden="true" />{' '}
        {L('Savol qo‘shish', 'Add a question', 'Добавить вопрос', 'editor.add-question.button')}
      </Button>
    </div>
  );
}

function QuestionEditor({
  q,
  n,
  onChange,
  onRemove,
  disabled,
}: {
  q: Question;
  n: number;
  onChange: (q: Question) => void;
  onRemove: () => void;
  disabled: boolean;
}) {
  const L = useL();
  // to'g'ri javob o'rni raqam bo'yicha eslanadi: variant matni yozilayotganda javob boshqasiga ko'chib ketmaydi
  const [right, setRight] = useState(() =>
    q.answer ? (q.options || []).indexOf(q.answer as string) : -1,
  );
  const options = q.options || [],
    pairs = q.pairs || [];
  const setOptions = (list: string[], at = right) => {
    setRight(at);
    onChange({ ...q, options: list, answer: at >= 0 ? list[at] || '' : '' });
  };
  const setPairs = (left: string[], rightSide: string[]) =>
    onChange({
      ...q,
      pairs: left,
      options: rightSide,
      answer: Object.fromEntries(left.map((k, i) => [k, rightSide[i] || ''])),
    });
  const bad = questionProblem(q);
  const types: Record<Question['type'], string> = {
    choice: L(
      'Bitta to‘g‘ri javob',
      'One correct answer',
      'Один верный ответ',
      'editor.one-correct-answer.text',
    ),
    boolean: L('To‘g‘ri / noto‘g‘ri', 'True / false', 'Верно / неверно', 'editor.true-false.text'),
    short: L('Qisqa javob yozish', 'Short answer', 'Краткий ответ', 'editor.short-answer.text'),
    matching: L('Moslashtirish', 'Matching', 'Соответствие', 'editor.matching.text'),
  };
  const drop = (label: string, onClick: () => void, off: boolean) => (
    <button
      type="button"
      className="cx-x"
      aria-label={label}
      title={label}
      disabled={disabled || off}
      onClick={onClick}
    >
      <Trash2 size={15} aria-hidden="true" />
    </button>
  );
  const remove = L('Olib tashlash', 'Remove', 'Удалить', 'editor.remove.text');
  return (
    <li className={'cx-question' + (bad ? ' is-open' : '')}>
      <div className="cx-block-head">
        <b>{L('{n}-savol', 'Question {n}', 'Вопрос {n}', 'editor.question.text', { n })}</b>
        <select
          className="input"
          aria-label={L('Savol turi', 'Question type', 'Тип вопроса', 'editor.question-type.aria')}
          disabled={disabled}
          value={q.type}
          onChange={(e) => {
            const x = blank(e.target.value as Question['type'], q.prompt);
            setRight(-1);
            onChange({ ...x, id: q.id, explanation: q.explanation });
          }}
        >
          {(Object.keys(types) as Question['type'][]).map((k) => (
            <option key={k} value={k}>
              {types[k]}
            </option>
          ))}
        </select>
        {drop(
          L(
            'Savolni o‘chirish',
            'Delete question',
            'Удалить вопрос',
            'editor.delete-question.text',
          ),
          onRemove,
          false,
        )}
      </div>
      <label>
        {L('Savol matni', 'Question', 'Текст вопроса', 'editor.question.label')}
        <textarea
          className="input"
          rows={2}
          maxLength={500}
          disabled={disabled}
          value={q.prompt}
          onChange={(e) => onChange({ ...q, prompt: e.target.value })}
        />
      </label>
      {q.type === 'choice' && (
        <fieldset className="cx-options" disabled={disabled}>
          <legend>
            {L(
              'Variantlar — to‘g‘risini belgilang',
              'Options — mark the correct one',
              'Варианты — отметьте верный',
              'editor.options-mark-correct-one.label',
            )}
          </legend>
          {options.map((o, i) => (
            <div key={i}>
              <input
                type="radio"
                name={'right-' + q.id}
                aria-label={L(
                  '{n}-variant to‘g‘ri',
                  'Option {n} is correct',
                  'Вариант {n} верный',
                  'editor.option-correct.aria',
                  { n: i + 1 },
                )}
                checked={right === i}
                disabled={!o.trim()}
                onChange={() => setOptions(options, i)}
              />
              <input
                className="input"
                aria-label={L('{n}-variant', 'Option {n}', 'Вариант {n}', 'editor.option.aria', {
                  n: i + 1,
                })}
                maxLength={300}
                value={o}
                onChange={(e) => setOptions(options.map((y, k) => (k === i ? e.target.value : y)))}
              />
              {drop(
                remove,
                () =>
                  setOptions(
                    options.filter((_, k) => k !== i),
                    right === i ? -1 : right > i ? right - 1 : right,
                  ),
                options.length <= 2,
              )}
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={options.length >= LIMITS.options}
            onClick={() => setOptions([...options, ''])}
          >
            <Plus size={15} aria-hidden="true" />{' '}
            {L('Variant', 'Option', 'Вариант', 'editor.option.button')}
          </Button>
        </fieldset>
      )}
      {q.type === 'boolean' && (
        <fieldset className="cx-options is-row" disabled={disabled}>
          <legend>
            {L('To‘g‘ri javob', 'Correct answer', 'Верный ответ', 'editor.correct-answer.label')}
          </legend>
          {[true, false].map((v) => (
            <label key={String(v)}>
              <input
                type="radio"
                name={'bool-' + q.id}
                checked={q.answer === v}
                onChange={() => onChange({ ...q, answer: v })}
              />
              {v
                ? L('To‘g‘ri', 'True', 'Верно', 'editor.true.label')
                : L('Noto‘g‘ri', 'False', 'Неверно', 'editor.false.label')}
            </label>
          ))}
        </fieldset>
      )}
      {q.type === 'short' && (
        <label>
          {L(
            'Qabul qilinadigan javoblar (har biri alohida qatorda)',
            'Accepted answers (one per line)',
            'Принимаемые ответы (по одному в строке)',
            'editor.accepted-answers-one-per.label',
          )}
          <textarea
            className="input"
            rows={3}
            disabled={disabled}
            value={(q.accepted || []).join('\n')}
            onChange={(e) =>
              onChange({
                ...q,
                accepted: e.target.value
                  .split('\n')
                  .slice(0, LIMITS.options)
                  .map((x) => x.slice(0, 200)),
              })
            }
          />
        </label>
      )}
      {q.type === 'matching' && (
        <fieldset className="cx-options is-pairs" disabled={disabled}>
          <legend>
            {L(
              'Juftliklar (chap ↔ o‘ng)',
              'Pairs (left ↔ right)',
              'Пары (слева ↔ справа)',
              'editor.pairs-left-right.label',
            )}
          </legend>
          {pairs.map((p, i) => (
            <div key={i}>
              <input
                className="input"
                aria-label={L(
                  '{n}-juftlik, chap',
                  'Pair {n}, left',
                  'Пара {n}, слева',
                  'editor.pair-left.aria',
                  { n: i + 1 },
                )}
                maxLength={300}
                value={p}
                onChange={(e) =>
                  setPairs(
                    pairs.map((y, k) => (k === i ? e.target.value : y)),
                    options,
                  )
                }
              />
              <input
                className="input"
                aria-label={L(
                  '{n}-juftlik, o‘ng',
                  'Pair {n}, right',
                  'Пара {n}, справа',
                  'editor.pair-right.aria',
                  { n: i + 1 },
                )}
                maxLength={300}
                value={options[i] || ''}
                onChange={(e) =>
                  setPairs(
                    pairs,
                    pairs.map((_, k) => (k === i ? e.target.value : options[k] || '')),
                  )
                }
              />
              {drop(
                remove,
                () =>
                  setPairs(
                    pairs.filter((_, k) => k !== i),
                    options.filter((_, k) => k !== i),
                  ),
                pairs.length <= 2,
              )}
            </div>
          ))}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pairs.length >= LIMITS.options}
            onClick={() => setPairs([...pairs, ''], [...options, ''])}
          >
            <Plus size={15} aria-hidden="true" />{' '}
            {L('Juftlik', 'Pair', 'Пара', 'editor.pair.button')}
          </Button>
        </fieldset>
      )}
      <label>
        {L(
          'Izoh — topshirgandan keyin ko‘rinadi (ixtiyoriy)',
          'Explanation shown after submitting (optional)',
          'Пояснение после сдачи (необязательно)',
          'editor.explanation-shown-after-submitting.label',
        )}
        <input
          className="input"
          maxLength={1000}
          disabled={disabled}
          value={q.explanation}
          onChange={(e) => onChange({ ...q, explanation: e.target.value })}
        />
      </label>
    </li>
  );
}
