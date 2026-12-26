'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, CircleCheck, Lightbulb, Lock, Pencil, Trash2 } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Confirm } from '../admin/kit';
import {
  GpaInputs,
  langRows,
  LangInputs,
  shownNumber,
  useReaders,
  type LangRow,
} from '../grants/inputs';
import { useNames } from '../grants/names';
import { Oops, useAct, useWords, type Mine } from './common';
import {
  ALONE,
  answeredOf,
  askedOf,
  CHOICES,
  IDEA_MAX,
  isMany,
  MANY,
  openOf,
  type Answers,
  type Question,
} from '@/lib/answers';
import { choiceWords, questionWords } from '@/lib/answers-text';
import { LEVELS, STUDY_FIELDS, TESTS } from '@/lib/grants';

/* 🧭 19: «Men haqimda» savollari — bittadan beriladi, har biri ixtiyoriy va javob darhol saqlanadi. Hech narsa
   yuklanmaydi. Javoblar faqat egasiga; tavsiya beradigan AI hozircha yo'q va sahifa buni ochiq aytadi. */
export function Questions({ mine }: { mine: Mine }) {
  const { L } = useWords();
  const { answers } = mine.view;
  const list = askedOf(answers);
  /** null — hamma savol ko'rib chiqilgan (yakun kartasi) */
  const [at, setAt] = useState<Question | null>(() => openOf(answers));
  const now = at && list.includes(at) ? at : null;
  const head = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const go = (k: Question | null) => {
    moved.current = true;
    setAt(k);
  };
  // savol almashganda ekran o'quvchi va klaviatura yangi savolga o'tadi
  useEffect(() => {
    if (moved.current) head.current?.focus();
  }, [now]);
  const before = now ? list[list.indexOf(now) - 1] : undefined;
  return (
    <div className="pp-cols">
      <div className="pp-main">
        {now ? (
          <Ask
            key={now}
            k={now}
            mine={mine}
            head={head}
            place={{ n: list.indexOf(now) + 1, of: list.length }}
            back={before && (() => go(before))}
            next={(a) => go(openOf(a, now))}
          />
        ) : (
          <Rest mine={mine} head={head} go={() => go(openOf(answers))} />
        )}
        <Given mine={mine} now={now} edit={go} cleared={() => go('goals')} />
      </div>
      <aside className="pp-side">
        <section className="panel">
          <h2>
            <Lightbulb size={20} aria-hidden="true" />
            {L(
              'Bu nima uchun kerak?',
              'What is this for?',
              'Для чего это нужно?',
              'passport.why-questions.title',
            )}
          </h2>
          <p>
            {L(
              'Javoblaringizga qarab sizga mos grant, loyiha, tanlov va yo‘l xaritasini tavsiya qilamiz. Shaxsiy tavsiyalar keyinroq qo‘shiladi, javoblaringiz esa hozirdan saqlanadi.',
              'We will use your answers to suggest grants, projects, contests and a roadmap that suit you. Personal suggestions will be added later; your answers are saved now.',
              'По вашим ответам мы будем подсказывать подходящие гранты, проекты, конкурсы и план действий. Личные рекомендации появятся позже, а ответы сохраняются уже сейчас.',
              'passport.why-questions.text',
            )}
          </p>
          <p className="pp-note">
            <Lock size={16} aria-hidden="true" />
            {L(
              'Javoblarni faqat siz ko‘rasiz. Ular CV va havolaga chiqmaydi, tashqi xizmatlarga yuborilmaydi. Istalgan payt o‘zgartirasiz yoki o‘chirasiz.',
              'Only you see the answers. They do not go into a CV or a link and are not sent to outside services. Change or delete them at any time.',
              'Ответы видите только вы. Они не попадают в CV и ссылку и не передаются внешним сервисам. Их можно изменить или удалить в любой момент.',
              'passport.answers-private.text',
            )}
          </p>
        </section>
      </aside>
    </div>
  );
}

/* ---------- ❓ bitta savol ---------- */
function Ask({
  k,
  mine,
  head,
  place,
  back,
  next,
}: {
  k: Question;
  mine: Mine;
  head: React.RefObject<HTMLHeadingElement | null>;
  place: { n: number; of: number };
  back?: () => void;
  next: (a: Answers) => void;
}) {
  const { L } = useWords();
  const { N } = useNames();
  const act = useAct(mine);
  const read = useReaders();
  const old = mine.view.answers;
  const q = questionWords(L)[k];
  const [picks, setPicks] = useState<string[]>(() => {
    const v = old[k];
    return typeof v === 'string' ? [v] : Array.isArray(v) && k !== 'langs' ? (v as string[]) : [];
  });
  const [gpa, setGpa] = useState(() => shownNumber(old.gpa?.value));
  const [scale, setScale] = useState<string>(old.gpa?.scale || '');
  const [langs, setLangs] = useState<LangRow[]>(() => langRows(old.langs || []));
  const [idea, setIdea] = useState(old.idea || '');

  const kind = k === 'gpa' || k === 'langs' || k === 'idea' ? k : 'pick';
  const empty = { gpa: !gpa, langs: !langs.length, idea: !idea.trim(), pick: !picks.length }[kind];
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (empty) return;
    const got =
      kind === 'gpa'
        ? read.gpa(gpa, scale)
        : kind === 'langs'
          ? read.langs(langs)
          : { value: kind === 'idea' ? idea.trim() : isMany(k) ? picks : picks[0] };
    if ('error' in got) return act.setError(got.error);
    const v = await act.run({ op: 'answer', key: k, value: got.value });
    if (v) next(v.answers);
  };

  const options: [string, string][] =
    k === 'level'
      ? LEVELS.map((x) => [x, N.level[x]])
      : k === 'fields'
        ? STUDY_FIELDS.map((x) => [x, N.field[x]])
        : k in CHOICES
          ? CHOICES[k as keyof typeof CHOICES].map((x) => [
              x,
              choiceWords(L)[k as keyof typeof CHOICES][x],
            ])
          : [];
  const max = isMany(k) ? MANY[k] : 1;
  const toggle = (x: string) => {
    if (max === 1) return setPicks([x]);
    if (picks.includes(x)) return setPicks(picks.filter((v) => v !== x));
    setPicks(x === ALONE ? [x] : [...picks.filter((v) => v !== ALONE), x]);
  };
  return (
    <form className="panel pq" onSubmit={(e) => void save(e)}>
      <div className="pq-place">
        <span>
          {L(
            'Savol {n} / {of}',
            'Question {n} of {of}',
            'Вопрос {n} из {of}',
            'passport.question-place.text',
            place,
          )}
        </span>
        <progress max={place.of} value={place.n} aria-hidden="true" />
      </div>
      <h2 ref={head} id="pq-title" tabIndex={-1}>
        {q.title}
      </h2>
      {q.hint && (
        <p className="muted" id="pq-hint">
          {q.hint}
        </p>
      )}
      {kind === 'pick' && (
        <div
          className="pp-choice pq-options"
          role={max === 1 ? 'radiogroup' : 'group'}
          aria-labelledby="pq-title"
          aria-describedby={q.hint && 'pq-hint'}
        >
          {options.map(([x, name]) => {
            const on = picks.includes(x);
            return (
              <label key={x} className={on ? 'on' : ''}>
                <input
                  type={max === 1 ? 'radio' : 'checkbox'}
                  name={'q-' + k}
                  checked={on}
                  disabled={!on && max > 1 && picks.length >= max && !picks.includes(ALONE)}
                  onChange={() => toggle(x)}
                />
                <span>{name}</span>
              </label>
            );
          })}
        </div>
      )}
      {kind === 'gpa' && <GpaInputs gpa={gpa} scale={scale} setGpa={setGpa} setScale={setScale} />}
      {kind === 'langs' && (
        <div className="pq-langs">
          <LangInputs langs={langs} setLangs={setLangs} />
        </div>
      )}
      {kind === 'idea' && (
        <label className="ad-field">
          <span className="sr-only">{q.title}</span>
          <textarea
            rows={5}
            maxLength={IDEA_MAX}
            value={idea}
            onChange={(e) => setIdea(e.target.value)}
          />
        </label>
      )}
      <Oops text={act.error} />
      <div className="ad-actions">
        <Button disabled={empty || act.busy}>
          {L(
            'Saqlash va davom etish',
            'Save and continue',
            'Сохранить и продолжить',
            'passport.save-answer.button',
          )}
        </Button>
        <Button type="button" variant="outline" disabled={act.busy} onClick={() => next(old)}>
          {L('O‘tkazib yuborish', 'Skip', 'Пропустить', 'passport.skip-question.button')}
        </Button>
        {back && (
          <Button type="button" variant="ghost" disabled={act.busy} onClick={back}>
            <ArrowLeft size={16} aria-hidden="true" />
            {L(
              'Oldingi savol',
              'Previous question',
              'Предыдущий вопрос',
              'passport.previous-question.button',
            )}
          </Button>
        )}
      </div>
    </form>
  );
}

/* ---------- 🏁 savollar tugadi ---------- */
function Rest({
  mine,
  head,
  go,
}: {
  mine: Mine;
  head: React.RefObject<HTMLHeadingElement | null>;
  go: () => void;
}) {
  const { data } = useApp();
  const { L } = useWords();
  const a = mine.view.answers;
  const left = askedOf(a).length - answeredOf(a).length;
  const grants = !!data?.enabledModules?.includes('grant-ai');
  return (
    <section className="panel pq">
      <h2 ref={head} tabIndex={-1}>
        {!left && <CircleCheck size={22} aria-hidden="true" />}
        {left
          ? L(
              'Yana {n} ta savol qoldi',
              'Questions left: {n}',
              'Осталось вопросов: {n}',
              'passport.questions-left.title',
              { n: left },
            )
          : L(
              'Rahmat! Hamma savolga javob berdingiz',
              'Thank you! You answered every question',
              'Спасибо! Вы ответили на все вопросы',
              'passport.all-answered.title',
            )}
      </h2>
      <p className="muted">
        {left
          ? L(
              'Istagan payt davom ettirasiz, javoblaringiz saqlanib turadi.',
              'Continue whenever you like, your answers are kept.',
              'Продолжить можно в любое время, ответы сохранены.',
              'passport.continue-any-time.text',
            )
          : L(
              'Biror narsa o‘zgarsa, javobni pastdan yangilang. Endi tajribangizni yozib, CV tuzsangiz bo‘ladi.',
              'If anything changes, update the answer below. Now you can add your experience and make a CV.',
              'Если что-то изменится, обновите ответ ниже. Теперь можно добавить опыт и создать CV.',
              'passport.all-answered.text',
            )}
      </p>
      <div className="ad-actions">
        {left > 0 && (
          <Button onClick={go}>
            {L('Davom etish', 'Continue', 'Продолжить', 'passport.continue-questions.button')}
          </Button>
        )}
        <Button asChild variant={left ? 'outline' : 'default'}>
          <a href="#pasport/yozuvlar">
            {L(
              'Tajribamni yozish',
              'Add my experience',
              'Добавить опыт',
              'passport.add-experience.button',
            )}
          </a>
        </Button>
        {grants && (
          <Button asChild variant="outline">
            <a href="#grantlar/moslik">
              {L(
                'Mos grantlarni ko‘rish',
                'See matching grants',
                'Подходящие гранты',
                'passport.matching-grants.button',
              )}
            </a>
          </Button>
        )}
      </div>
    </section>
  );
}

/* ---------- 📋 javoblarim ---------- */
function useAnswerText() {
  const { L } = useWords();
  const { N } = useNames();
  const C = choiceWords(L);
  return (k: Question, a: Answers): string => {
    switch (k) {
      case 'level':
        return a.level ? N.level[a.level] : '';
      case 'fields':
        return (a.fields || []).map((x) => N.field[x]).join(', ');
      case 'gpa':
        return a.gpa ? shownNumber(a.gpa.value) + (a.gpa.scale ? ' / ' + a.gpa.scale : '') : '';
      case 'langs':
        return (a.langs || [])
          .map((l) =>
            [
              N.lang[l.lang],
              l.level && ' ' + l.level,
              l.test && ` (${TESTS[l.test].name} ${shownNumber(l.score)})`,
            ]
              .filter(Boolean)
              .join(''),
          )
          .join(', ');
      case 'idea':
        return a.idea || '';
      default: {
        const v = a[k];
        return (Array.isArray(v) ? v : v ? [v] : []).map((x) => C[k][x]).join(', ');
      }
    }
  };
}
function Given({
  mine,
  now,
  edit,
  cleared,
}: {
  mine: Mine;
  now: Question | null;
  edit: (k: Question) => void;
  cleared: () => void;
}) {
  const { toast } = useApp();
  const { L } = useWords();
  const act = useAct(mine);
  const [ask, setAsk] = useState(false);
  const text = useAnswerText();
  const a = mine.view.answers;
  const list = answeredOf(a);
  const words = questionWords(L);
  if (!list.length) return null;
  return (
    <section className="panel pq-given">
      <h2>
        {L('Javoblarim', 'My answers', 'Мои ответы', 'passport.my-answers.title')}
        <small>
          {list.length} / {askedOf(a).length}
        </small>
      </h2>
      <ul>
        {list.map((k) => (
          <li key={k} className={k === now ? 'on' : ''}>
            <div>
              <span>{words[k].short}</span>
              <b>{text(k, a)}</b>
            </div>
            <button
              type="button"
              aria-label={L(
                'O‘zgartirish: {title}',
                'Change: {title}',
                'Изменить: {title}',
                'passport.change-answer.aria',
                { title: words[k].short },
              )}
              onClick={() => edit(k)}
            >
              <Pencil size={17} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="is-drop"
              disabled={act.busy}
              aria-label={L(
                'O‘chirish: {title}',
                'Delete: {title}',
                'Удалить: {title}',
                'passport.delete-answer.aria',
                { title: words[k].short },
              )}
              onClick={async () => {
                if (await act.run({ op: 'answer', key: k, value: null }))
                  toast(
                    L(
                      'Javob o‘chirildi',
                      'Answer deleted',
                      'Ответ удалён',
                      'passport.answer-deleted.message',
                    ),
                  );
              }}
            >
              <Trash2 size={17} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <Oops text={act.error} />
      <button type="button" className="pp-link" onClick={() => setAsk(true)}>
        {L(
          'Hamma javobni o‘chirish',
          'Delete all answers',
          'Удалить все ответы',
          'passport.delete-answers.button',
        )}
      </button>
      {ask && (
        <Confirm
          danger
          title={L(
            'Hamma javob o‘chirilsinmi?',
            'Delete all answers?',
            'Удалить все ответы?',
            'passport.delete-answers.title',
          )}
          text={L(
            'Savollarga bergan javoblaringiz butunlay o‘chadi. Yozuvlaringiz va CV qoladi.',
            'Your answers to the questions will be deleted for good. Your entries and CVs stay.',
            'Ваши ответы на вопросы будут удалены навсегда. Записи и CV останутся.',
            'passport.delete-answers.text',
          )}
          yes={L('O‘chirish', 'Delete', 'Удалить', 'passport.delete.button')}
          no={L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          busy={act.busy}
          onClose={() => setAsk(false)}
          onYes={async () => {
            const ok = await act.run({ op: 'answers-drop' });
            setAsk(false);
            if (ok) cleared();
          }}
        />
      )}
    </section>
  );
}
