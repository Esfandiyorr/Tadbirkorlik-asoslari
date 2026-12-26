'use client';
import { Plus, Trash2 } from 'lucide-react';
import { useNames } from './names';
import {
  CEFR,
  goodScore,
  LANGS,
  SCALES,
  TEST_IDS,
  TESTS,
  type GrantProfile,
  type LangCode,
  type TestId,
} from '@/lib/grants';

/* 🧮 GPA va til maydonlari: moslik oynasi (17) va «Men haqimda» savollari (19) bitta kod va bitta tekshiruvdan foydalanadi. */
/** Kiritilayotgan holat: son maydonlari matn bo'lib turadi («4,5» ham, «4.5» ham bo'ladi). */
export type LangRow = { lang: LangCode; level: string; test: string; score: string };
const number = (v: string) => (v.trim() ? Number(v.trim().replace(',', '.')) : NaN);
const numeric = (v: string) => v.replace(/[^\d.,]/g, '').slice(0, 5);

export const shownNumber = (v: number | null | undefined) =>
  v === null || v === undefined ? '' : String(v).replace('.', ',');
export const langRows = (v: GrantProfile['langs']): LangRow[] =>
  v.map((l) => ({ ...l, score: shownNumber(l.score) }));

/** Kiritilganini tekshirib, saqlanadigan ko'rinishga keltiradi. */
export function useReaders() {
  const { L } = useNames();
  return {
    gpa(gpa: string, scale: string): { value: GrantProfile['gpa'] } | { error: string } {
      const value = number(gpa);
      if (!gpa) return { value: null };
      if (!(value > 0 && value <= (scale ? +scale : 100)))
        return {
          error: L(
            'GPA qiymatini tekshiring: u tanlangan shkaladan katta bo‘la olmaydi.',
            'Check the GPA: it cannot be higher than the scale you chose.',
            'Проверьте GPA: он не может быть больше выбранной шкалы.',
            'grants.check-gpa.text',
          ),
        };
      return { value: { value, scale: scale as NonNullable<GrantProfile['gpa']>['scale'] } };
    },
    langs(langs: LangRow[]): { value: GrantProfile['langs'] } | { error: string } {
      const wrong = langs.find((l) => l.test && !goodScore(l.test as TestId, number(l.score)));
      if (wrong) {
        const t = TESTS[wrong.test as TestId];
        return {
          error: L(
            '{test} natijasini tekshiring: {min} dan {max} gacha bo‘ladi.',
            'Check the {test} result: it is between {min} and {max}.',
            'Проверьте результат {test}: от {min} до {max}.',
            'grants.check-test-result.text',
            { test: t.name, min: t.min, max: t.max },
          ),
        };
      }
      return {
        value: langs.map((l) => ({
          lang: l.lang,
          level: l.level as GrantProfile['langs'][number]['level'],
          test: l.test as TestId | '',
          score: l.test ? number(l.score) : null,
        })),
      };
    },
  };
}

export function GpaInputs({
  gpa,
  scale,
  setGpa,
  setScale,
}: {
  gpa: string;
  scale: string;
  setGpa: (v: string) => void;
  setScale: (v: string) => void;
}) {
  const { L } = useNames();
  return (
    <>
      <div className="gr-two">
        <label className="ad-field">
          {L('Baho', 'Grade', 'Балл', 'grants.grade.label')}
          <input
            inputMode="decimal"
            value={gpa}
            placeholder="4,5"
            onChange={(e) => setGpa(numeric(e.target.value))}
          />
        </label>
        <label className="ad-field">
          {L(
            'Shkala: eng yuqori baho',
            'Scale: highest grade',
            'Шкала: высший балл',
            'grants.scale-highest-grade.label',
          )}
          <select value={scale} onChange={(e) => setScale(e.target.value)}>
            <option value="">
              {L('Bilmayman', 'I don’t know', 'Не знаю', 'grants.do-not-know.option')}
            </option>
            {SCALES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      <small>
        {L(
          'Shkala noma’lum bo‘lsa, GPA solishtirilmaydi: taxminiy aylantirish qilinmaydi.',
          'If the scale is unknown, GPA is not compared: no guessing.',
          'Если шкала неизвестна, GPA не сравнивается: мы ничего не угадываем.',
          'grants.scale-unknown-not-compared.text',
        )}
      </small>
    </>
  );
}

export function LangInputs({
  langs,
  setLangs,
}: {
  langs: LangRow[];
  setLangs: (v: LangRow[]) => void;
}) {
  const { L, N } = useNames();
  const free = LANGS.filter((l) => !langs.some((x) => x.lang === l));
  const row = (i: number, x: Partial<LangRow>) =>
    setLangs(langs.map((l, k) => (k === i ? { ...l, ...x } : l)));
  return (
    <>
      {langs.map((l, i) => {
        const tests = TEST_IDS.filter((t) => TESTS[t].lang === l.lang);
        return (
          <div className="gr-lang" key={l.lang}>
            <b>{N.lang[l.lang]}</b>
            <label className="ad-field">
              {L('Daraja', 'Level', 'Уровень', 'grants.level.label')}
              <select value={l.level} onChange={(e) => row(i, { level: e.target.value })}>
                <option value="">—</option>
                {CEFR.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            {tests.length > 0 && (
              <label className="ad-field">
                {L('Test', 'Test', 'Тест', 'grants.test.label')}
                <select
                  value={l.test}
                  onChange={(e) => row(i, { test: e.target.value, score: '' })}
                >
                  <option value="">
                    {L('Topshirmaganman', 'Not taken', 'Ещё не сдан', 'grants.not-taken.option')}
                  </option>
                  {tests.map((t) => (
                    <option key={t} value={t}>
                      {TESTS[t].name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {l.test && (
              <label className="ad-field">
                {L('Natija', 'Result', 'Результат', 'grants.result.label')}
                <input
                  inputMode="decimal"
                  required
                  value={l.score}
                  onChange={(e) => row(i, { score: numeric(e.target.value) })}
                />
              </label>
            )}
            <button
              type="button"
              className="gr-x"
              aria-label={L(
                'Olib tashlash: {title}',
                'Remove: {title}',
                'Убрать: {title}',
                'grants.remove-language.aria',
                { title: N.lang[l.lang] },
              )}
              onClick={() => setLangs(langs.filter((_, k) => k !== i))}
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          </div>
        );
      })}
      {free.length > 0 && langs.length < 6 && (
        <label className="gr-addlang">
          <Plus size={16} aria-hidden="true" />
          <select
            value=""
            aria-label={L(
              'Til qo‘shish',
              'Add a language',
              'Добавить язык',
              'grants.add-language.aria',
            )}
            onChange={(e) =>
              setLangs([
                ...langs,
                { lang: e.target.value as LangCode, level: '', test: '', score: '' },
              ])
            }
          >
            <option value="">
              {L('Til qo‘shish', 'Add a language', 'Добавить язык', 'grants.add-language.option')}
            </option>
            {free.map((x) => (
              <option key={x} value={x}>
                {N.lang[x]}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
