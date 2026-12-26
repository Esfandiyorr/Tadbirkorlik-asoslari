'use client';
import { useState, type FormEvent } from 'react';
import { CircleCheck, Lock } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Confirm } from '../admin/kit';
import { GRANTS_API, Lost, useGrantData, useGrantPost, Wait } from './common';
import { GpaInputs, langRows, LangInputs, shownNumber, useReaders } from './inputs';
import { useNames } from './names';
import type { RequestError } from '@/lib/outcome';
import {
  EMPTY_PROFILE,
  LEVELS,
  STUDY_FIELDS,
  type GrantListView,
  type GrantProfile,
} from '@/lib/grants';

/* 🧭 17: moslik uchun ma'lumot — rozilik bilan, faqat to'rt narsa. Tug'ilgan sana, fuqarolik, jins, manzil va hujjat
   so'ralmaydi. Istalgan payt o'chiriladi — shu zahoti moslik ham ko'rinmaydi. */
export function MatchProfile() {
  const { data, error, load } = useGrantData<GrantListView>(GRANTS_API);
  if (!data) return error ? <Lost retry={() => void load()} /> : <Wait />;
  return (
    <Form
      key={data.profile?.v ?? 'new'}
      old={data.profile || null}
      hint={data.hint}
      reload={load}
    />
  );
}
function Form({
  old,
  hint,
  reload,
}: {
  old: { data: GrantProfile; v: number } | null;
  /** «Men haqimda» savollaridagi javoblar: qayta yozilmasin. Saqlanmaguncha hech narsa solishtirilmaydi */
  hint?: GrantProfile;
  reload: () => Promise<void>;
}) {
  const { toast } = useApp();
  const { L, N } = useNames();
  const post = useGrantPost();
  const from = old?.data || hint || EMPTY_PROFILE;
  const [level, setLevel] = useState<string>(from.level);
  const [fields, setFields] = useState(from.fields);
  const [gpa, setGpa] = useState(() => shownNumber(from.gpa?.value));
  const [scale, setScale] = useState<string>(from.gpa?.scale || '');
  const [langs, setLangs] = useState(() => langRows(from.langs));
  const [agree, setAgree] = useState(!!old);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sure, setSure] = useState(false);
  const read = useReaders();

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const g = read.gpa(gpa, scale);
    const l = read.langs(langs);
    if ('error' in g) return setError(g.error);
    if ('error' in l) return setError(l.error);
    const next: GrantProfile = {
      level: level as GrantProfile['level'],
      fields,
      gpa: g.value,
      langs: l.value,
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
      {!old && hint && (
        <p className="ta-privacy" role="status">
          <CircleCheck size={17} aria-hidden="true" />
          {L(
            '«Men haqimda» savollaridagi javoblaringiz qo‘yildi. Tekshirib, saqlang.',
            'Filled in from your “About me” answers. Check them and save.',
            'Подставлены ваши ответы из раздела «Обо мне». Проверьте и сохраните.',
            'grants.filled-from-answers.text',
          )}
        </p>
      )}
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
        <GpaInputs gpa={gpa} scale={scale} setGpa={setGpa} setScale={setScale} />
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
        <LangInputs langs={langs} setLangs={setLangs} />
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
