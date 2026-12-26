'use client';
import { useState, type FormEvent } from 'react';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Confirm } from '../admin/kit';
import { GRANTS_API, Lost, useGrantData, useGrantPost, Wait } from './common';
import { useNames } from './names';
import type { RequestError } from '@/lib/outcome';
import {
  CEFR,
  EMPTY_PROFILE,
  goodScore,
  LANGS,
  LEVELS,
  SCALES,
  STUDY_FIELDS,
  TEST_IDS,
  TESTS,
  type GrantListView,
  type GrantProfile,
  type LangCode,
  type TestId,
} from '@/lib/grants';

/* 🧭 17: moslik uchun ma'lumot — rozilik bilan, faqat to'rt narsa. Tug'ilgan sana, fuqarolik, jins, manzil va hujjat
   so'ralmaydi. Istalgan payt o'chiriladi — shu zahoti moslik ham ko'rinmaydi. */
export function MatchProfile() {
  const { data, error, load } = useGrantData<GrantListView>(GRANTS_API);
  if (!data) return error ? <Lost retry={() => void load()} /> : <Wait />;
  return <Form key={data.profile?.v ?? 'new'} old={data.profile || null} reload={load} />;
}
/** Kiritilayotgan holat: son maydonlari matn bo'lib turadi («4,5» ham, «4.5» ham bo'ladi). */
type LangRow = { lang: LangCode; level: string; test: string; score: string };
const number = (v: string) => (v.trim() ? Number(v.trim().replace(',', '.')) : NaN);
const numeric = (v: string) => v.replace(/[^\d.,]/g, '').slice(0, 5);

function Form({
  old,
  reload,
}: {
  old: { data: GrantProfile; v: number } | null;
  reload: () => Promise<void>;
}) {
  const { toast } = useApp();
  const { L, N } = useNames();
  const post = useGrantPost();
  const from = old?.data || EMPTY_PROFILE;
  const [level, setLevel] = useState<string>(from.level);
  const [fields, setFields] = useState(from.fields);
  const [gpa, setGpa] = useState(from.gpa ? String(from.gpa.value).replace('.', ',') : '');
  const [scale, setScale] = useState<string>(from.gpa?.scale || '');
  const [langs, setLangs] = useState<LangRow[]>(
    from.langs.map((l) => ({
      ...l,
      score: l.score === null ? '' : String(l.score).replace('.', ','),
    })),
  );
  const [agree, setAgree] = useState(!!old);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const free = LANGS.filter((l) => !langs.some((x) => x.lang === l));
  const row = (i: number, x: Partial<LangRow>) =>
    setLangs(langs.map((l, k) => (k === i ? { ...l, ...x } : l)));

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const value = number(gpa);
    if (gpa && !(value > 0 && value <= (scale ? +scale : 100)))
      return setError(
        L(
          'GPA qiymatini tekshiring: u tanlangan shkaladan katta bo‘la olmaydi.',
          'Check the GPA: it cannot be higher than the scale you chose.',
          'Проверьте GPA: он не может быть больше выбранной шкалы.',
          'grants.check-gpa.text',
        ),
      );
    const wrong = langs.find((l) => l.test && !goodScore(l.test as TestId, number(l.score)));
    if (wrong) {
      const t = TESTS[wrong.test as TestId];
      return setError(
        L(
          '{test} natijasini tekshiring: {min} dan {max} gacha bo‘ladi.',
          'Check the {test} result: it is between {min} and {max}.',
          'Проверьте результат {test}: от {min} до {max}.',
          'grants.check-test-result.text',
          { test: t.name, min: t.min, max: t.max },
        ),
      );
    }
    const next: GrantProfile = {
      level: level as GrantProfile['level'],
      fields,
      gpa: gpa ? { value, scale: scale as NonNullable<GrantProfile['gpa']>['scale'] } : null,
      langs: langs.map((l) => ({
        lang: l.lang,
        level: l.level as GrantProfile['langs'][number]['level'],
        test: l.test as TestId | '',
        score: l.test ? number(l.score) : null,
      })),
    };
    setBusy(true);
    setError('');
    try {
      await post({ op: 'profile', v: old?.v ?? null, agree: true, data: next });
      toast(L('Saqlandi', 'Saved', 'Сохранено', 'grants.saved.message'));
      window.location.hash = '#grantlar';
    } catch (err) {
      setError((err as Error).message);
      if ((err as RequestError).code === 'STALE') await reload();
    } finally {
      setBusy(false);
    }
  };
  return (
    <form className="panel gr-form" onSubmit={(e) => void save(e)}>
      <h2>
        {L(
          'Moslik uchun ma’lumotlar',
          'Details for matching',
          'Данные для сравнения',
          'grants.details-matching.title',
        )}
      </h2>
      <p className="ta-privacy">
        <Lock size={17} aria-hidden="true" />
        {L(
          'Bularni faqat siz ko‘rasiz va faqat grant talablari bilan solishtirish uchun ishlatiladi. Hammasi ixtiyoriy: yozilmagani «ma’lumot yetishmaydi» bo‘lib chiqadi.',
          'Only you see these, and they are used only to compare with grant requirements. All fields are optional: anything left empty shows as missing.',
          'Это видите только вы, и используется оно только для сравнения с требованиями. Всё необязательно: пропуски покажем как «не хватает данных».',
          'grants.only-you-see-details.text',
        )}
      </p>
      <label className="ad-field">
        {L(
          'Hozirgi bosqichingiz',
          'Your current stage',
          'Ваш уровень сейчас',
          'grants.current-stage.label',
        )}
        <select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">
            {L('Yozmayman', 'Leave empty', 'Не указывать', 'grants.leave-empty.option')}
          </option>
          {LEVELS.map((x) => (
            <option key={x} value={x}>
              {N.level[x]}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="gr-set">
        <legend>
          {L(
            'Yo‘nalishingiz (ko‘pi bilan 3 ta)',
            'Your field (up to 3)',
            'Ваше направление (до 3)',
            'grants.your-field-up-3.label',
          )}
        </legend>
        <div className="gr-chips">
          {STUDY_FIELDS.map((x) => {
            const on = fields.includes(x);
            return (
              <label key={x} className={on ? 'on' : ''}>
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!on && fields.length >= 3}
                  onChange={() => setFields(on ? fields.filter((v) => v !== x) : [...fields, x])}
                />
                {N.field[x]}
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="gr-set">
        <legend>
          {L(
            'O‘rtacha bahongiz (GPA)',
            'Your grade average (GPA)',
            'Ваш средний балл (GPA)',
            'grants.your-gpa.label',
          )}
        </legend>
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
      </fieldset>
      <fieldset className="gr-set">
        <legend>
          {L(
            'Biladigan tillaringiz',
            'Languages you know',
            'Какие языки знаете',
            'grants.languages-you-know.label',
          )}
        </legend>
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
      </fieldset>
      <label className="fn-check">
        <input
          type="checkbox"
          required
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
        />
        <span>
          {L(
            'Shu ma’lumotlar grant talablari bilan solishtirish uchun saqlanishiga roziman.',
            'I agree to these details being stored for comparison with grant requirements.',
            'Даю согласие на хранение этих данных для сравнения с требованиями грантов.',
            'grants.agree-details-stored.label',
          )}
        </span>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="ad-actions">
        <Button disabled={busy || !agree}>
          {L('Saqlash', 'Save', 'Сохранить', 'grants.save-details.button')}
        </Button>
        {old && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => setSure(true)}>
            {L(
              'Ma’lumotlarimni o‘chirish',
              'Delete my details',
              'Удалить мои данные',
              'grants.delete-my-details.button',
            )}
          </Button>
        )}
      </div>
      {sure && (
        <Confirm
          title={L(
            'Ma’lumotlar o‘chirilsinmi?',
            'Delete your details?',
            'Удалить данные?',
            'grants.delete-details.title',
          )}
          text={L(
            'Rozilik ham bekor bo‘ladi va moslik ko‘rsatilmaydi. Saqlagan grantlaringiz qoladi.',
            'Your consent is withdrawn and matching is hidden. Saved grants stay.',
            'Согласие отзывается, сравнение больше не показывается. Сохранённые гранты останутся.',
            'grants.consent-withdrawn.text',
          )}
          yes={L('O‘chirish', 'Delete', 'Удалить', 'grants.delete.button')}
          no={L('Qoldirish', 'Keep', 'Оставить', 'grants.keep.button')}
          danger
          busy={busy}
          onClose={() => setSure(false)}
          onYes={() => {
            setBusy(true);
            void post({ op: 'forget' })
              .then(() => {
                toast(
                  L(
                    'Ma’lumotlaringiz o‘chirildi',
                    'Your details were deleted',
                    'Данные удалены',
                    'grants.details-deleted.message',
                  ),
                );
                setSure(false);
                return reload();
              })
              .catch((err: Error) => toast(err.message))
              .finally(() => setBusy(false));
          }}
        />
      )}
    </form>
  );
}
