'use client';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowLeft,
  CircleCheck,
  Eye,
  Lightbulb,
  Pencil,
  ShieldCheck,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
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
import { useAsks } from './asks';
import { Oops, useAct, useWords, type Mine } from './common';
import {
  ALONE,
  answeredOf,
  askedOf,
  kindOf,
  maxOf,
  openOf,
  OTHER,
  OTHER_MAX,
  retiredOf,
  TEXT_MAX,
  type Answers,
  type Ask as AskItem,
  type QuestionId,
} from '@/lib/answers';

/* 🧭 19: «Men haqimda» savollari — bittadan beriladi, har biri ixtiyoriy va javob darhol saqlanadi. Hech narsa
   yuklanmaydi. Birinchi savoldan oldin odam javobini kim va nima uchun o'qishini ko'radi va rozilik beradi. Tavsiya
   beradigan AI hozircha yo'q va sahifa buni ochiq aytadi. */
export function Questions({ mine }: { mine: Mine }) {
  const { L } = useWords();
  const { questions, answers, agreed } = mine.view;
  const list = askedOf(questions, answers);
  /** null — hamma savol ko'rib chiqilgan (yakun kartasi) */
  const [at, setAt] = useState<QuestionId | null>(() => openOf(questions, answers));
  const spot = list.findIndex((q) => q.id === at);
  const now = spot >= 0 ? list[spot] : null;
  const head = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const go = (k: QuestionId | null) => {
    moved.current = true;
    setAt(k);
  };
  const place = agreed ? now?.id : 'start';
  // savol almashganda ekran o'quvchi va klaviatura yangi savolga o'tadi
  useEffect(() => {
    if (moved.current) head.current?.focus();
  }, [place]);
  const before = now ? list[spot - 1] : undefined;
  return (
    <div className="pp-cols">
      <div className="pp-main">
        {!agreed ? (
          <Start
            mine={mine}
            head={head}
            begin={(a) => go(openOf(questions, a))}
            count={list.length}
          />
        ) : now ? (
          <Ask
            key={now.id}
            q={now}
            mine={mine}
            head={head}
            place={{ n: spot + 1, of: list.length }}
            back={before && (() => go(before.id))}
            next={(a) => go(openOf(questions, a, now.id))}
          />
        ) : (
          <Rest mine={mine} head={head} go={() => go(openOf(questions, answers))} />
        )}
        <Given
          mine={mine}
          now={now?.id || null}
          edit={go}
          cleared={() => {
            moved.current = true;
          }}
        />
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
          {agreed && (
            <p className="pp-note">
              <Eye size={16} aria-hidden="true" />
              {L(
                'Javoblarni siz va UniStay administratori o‘qiydi. Ular CV va havolaga chiqmaydi, tashqi xizmatlarga yuborilmaydi.',
                'You and the UniStay administrator read the answers. They do not go into a CV or a link and are not sent to outside services.',
                'Ответы читаете вы и администратор UniStay. Они не попадают в CV и ссылку и не передаются внешним сервисам.',
                'passport.who-reads-answers.text',
              )}
            </p>
          )}
        </section>
      </aside>
    </div>
  );
}

/* ---------- 🤝 kim o'qiydi va rozilik ---------- */
function Start({
  mine,
  head,
  begin,
  count,
}: {
  mine: Mine;
  head: React.RefObject<HTMLHeadingElement | null>;
  begin: (a: Answers) => void;
  count: number;
}) {
  const { L } = useWords();
  const act = useAct(mine);
  const [yes, setYes] = useState(false);
  const point = (icon: ReactNode, text: string) => (
    <li>
      {icon}
      <span>{text}</span>
    </li>
  );
  return (
    <form
      className="panel pq pq-start"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!yes) return;
        const v = await act.run({ op: 'agree' });
        if (v) begin(v.answers);
      }}
    >
      <h2 ref={head} tabIndex={-1}>
        {L(
          'Javoblaringizni kim o‘qiydi?',
          'Who reads your answers?',
          'Кто читает ваши ответы?',
          'passport.who-reads.title',
        )}
      </h2>
      <ul className="pq-points">
        {point(
          <Eye size={20} aria-hidden="true" />,
          L(
            'Siz va UniStay administratori. Administrator javobni ismingiz bilan birga ko‘radi. Boshqa foydalanuvchi, o‘qituvchi va xodimlar ko‘rmaydi.',
            'You and the UniStay administrator, who sees the answers together with your name. Other users, teachers and staff do not see them.',
            'Вы и администратор UniStay: он видит ответы вместе с вашим именем. Другие пользователи, преподаватели и сотрудники их не видят.',
            'passport.who-reads-admin.text',
          ),
        )}
        {point(
          <Sparkles size={20} aria-hidden="true" />,
          L(
            'Maqsad bitta: sizga mos grant, loyiha, tanlov va yo‘l xaritasini tavsiya qilish.',
            'For one purpose: to suggest grants, projects, contests and a roadmap that suit you.',
            'Цель одна: предлагать подходящие вам гранты, проекты, конкурсы и план действий.',
            'passport.who-reads-purpose.text',
          ),
        )}
        {point(
          <Undo2 size={20} aria-hidden="true" />,
          L(
            'Hamma savol ixtiyoriy. Javobni istalgan payt o‘zgartirasiz. Hammasini o‘chirsangiz, roziligingiz ham bekor bo‘ladi.',
            'Every question is optional. Change an answer at any time. Deleting all answers also withdraws your consent.',
            'Все вопросы необязательны. Ответ можно изменить в любое время. Если удалить все ответы, согласие тоже отзывается.',
            'passport.who-reads-optional.text',
          ),
        )}
        {point(
          <ShieldCheck size={20} aria-hidden="true" />,
          L(
            'Parol, karta, hujjat raqami va sog‘lig‘ingiz haqidagi ma’lumotni yozmang.',
            'Do not enter passwords, card or document numbers, or anything about your health.',
            'Не указывайте пароли, данные карты, номера документов и сведения о здоровье.',
            'passport.who-reads-secrets.text',
          ),
        )}
      </ul>
      <label className="fn-check pq-agree">
        <input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} />
        <span>
          {L(
            'Roziman: javoblarim shu maqsadda saqlansin va administrator ularni o‘qisin.',
            'I agree: my answers may be stored for this purpose and read by the administrator.',
            'Согласен(на): мои ответы можно хранить для этой цели, а администратор может их читать.',
            'passport.agree-answers.label',
          )}
        </span>
      </label>
      <Oops text={act.error} />
      <div className="ad-actions">
        <Button disabled={!yes || act.busy || !count}>
          {L(
            'Savollarni boshlash',
            'Start the questions',
            'Начать вопросы',
            'passport.start-questions.button',
          )}
        </Button>
      </div>
    </form>
  );
}

/* ---------- ❓ bitta savol ---------- */
function Ask({
  q,
  mine,
  head,
  place,
  back,
  next,
}: {
  q: AskItem;
  mine: Mine;
  head: React.RefObject<HTMLHeadingElement | null>;
  place: { n: number; of: number };
  back?: () => void;
  next: (a: Answers) => void;
}) {
  const { L } = useWords();
  const A = useAsks();
  const act = useAct(mine);
  const read = useReaders();
  const { answers: old, texts } = mine.view;
  const words = A.ask(q);
  const kind = kindOf(q);
  const options = kind === 'one' || kind === 'many' ? A.options(q) : [];
  const saved = old[q.id] as unknown;
  // keyin olib tashlangan variant yangi javobga o'tmaydi
  const [picks, setPicks] = useState<string[]>(() =>
    (Array.isArray(saved) ? saved : [saved]).filter((x) => options.includes(x)),
  );
  const [other, setOther] = useState(texts[q.id] || '');
  const [text, setText] = useState(kind === 'text' && typeof saved === 'string' ? saved : '');
  const [gpa, setGpa] = useState(() => shownNumber(old.gpa?.value));
  const [scale, setScale] = useState<string>(old.gpa?.scale || '');
  const [langs, setLangs] = useState<LangRow[]>(() => langRows(old.langs || []));
  const own = useRef<HTMLInputElement>(null);
  const writes = picks.includes(OTHER);

  const empty = {
    gpa: !gpa,
    langs: !langs.length,
    text: !text.trim(),
    one: !picks.length,
    many: !picks.length,
  }[kind];
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (empty) return;
    if (writes && !other.trim()) {
      act.setError(
        L(
          '«Boshqa» uchun o‘z javobingizni yozing.',
          'Write your own answer for “Other”.',
          'Напишите свой ответ для «Другое».',
          'passport.write-other.text',
        ),
      );
      return own.current?.focus();
    }
    const got =
      kind === 'gpa'
        ? read.gpa(gpa, scale)
        : kind === 'langs'
          ? read.langs(langs)
          : { value: kind === 'text' ? text.trim() : kind === 'many' ? picks : picks[0] };
    if ('error' in got) return act.setError(got.error);
    const v = await act.run({
      op: 'answer',
      key: q.id,
      value: got.value,
      ...(writes ? { text: other.trim() } : {}),
    });
    if (v) next(v.answers);
  };

  const max = maxOf(q);
  const toggle = (x: string) => {
    act.setError('');
    const on = picks.includes(x);
    if (kind === 'one') setPicks([x]);
    else if (on) setPicks(picks.filter((v) => v !== x));
    else setPicks(x === ALONE ? [x] : [...picks.filter((v) => v !== ALONE), x]);
    // «Boshqa» belgilansa, yozish maydoni shu zahoti tayyor
    if (x === OTHER && !on) setTimeout(() => own.current?.focus(), 0);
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
        {words.title}
      </h2>
      {words.hint && (
        <p className="muted" id="pq-hint">
          {words.hint}
        </p>
      )}
      {options.length > 0 && (
        <div
          className="pp-choice pq-options"
          role={kind === 'one' ? 'radiogroup' : 'group'}
          aria-labelledby="pq-title"
          aria-describedby={words.hint && 'pq-hint'}
        >
          {options.map((x) => {
            const on = picks.includes(x);
            return (
              <label key={x} className={on ? 'on' : ''}>
                <input
                  type={kind === 'one' ? 'radio' : 'checkbox'}
                  name={'q-' + q.id}
                  checked={on}
                  disabled={!on && kind === 'many' && picks.length >= max && !picks.includes(ALONE)}
                  onChange={() => toggle(x)}
                />
                <span>{A.option(q, x)}</span>
              </label>
            );
          })}
        </div>
      )}
      {writes && (
        <label className="ad-field">
          {L('O‘z javobingiz', 'Your own answer', 'Ваш ответ', 'passport.own-answer.label')}
          <input
            ref={own}
            maxLength={OTHER_MAX}
            value={other}
            onChange={(e) => {
              act.setError('');
              setOther(e.target.value);
            }}
          />
        </label>
      )}
      {kind === 'gpa' && <GpaInputs gpa={gpa} scale={scale} setGpa={setGpa} setScale={setScale} />}
      {kind === 'langs' && (
        <div className="pq-langs">
          <LangInputs langs={langs} setLangs={setLangs} />
        </div>
      )}
      {kind === 'text' && (
        <label className="ad-field">
          <span className="sr-only">{words.title}</span>
          <textarea
            rows={5}
            maxLength={TEXT_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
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
  const { questions, answers: a } = mine.view;
  const left = askedOf(questions, a).length - answeredOf(questions, a).length;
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
function Given({
  mine,
  now,
  edit,
  cleared,
}: {
  mine: Mine;
  now: QuestionId | null;
  edit: (k: QuestionId) => void;
  cleared: () => void;
}) {
  const { toast } = useApp();
  const { L } = useWords();
  const act = useAct(mine);
  const [ask, setAsk] = useState(false);
  const A = useAsks();
  const { questions, answers: a, texts } = mine.view;
  const list = answeredOf(questions, a);
  // administrator yashirgan savol: javob egasida qoladi, faqat o'chirish mumkin
  const old = retiredOf(questions, a);
  if (!list.length && !old.length) return null;
  return (
    <section className="panel pq-given">
      <h2>
        {L('Javoblarim', 'My answers', 'Мои ответы', 'passport.my-answers.title')}
        <small>
          {list.length} / {askedOf(questions, a).length}
        </small>
      </h2>
      <ul>
        {[...list, ...old].map((q) => {
          const title = A.ask(q).short;
          return (
            <li key={q.id} className={q.id === now ? 'on' : ''}>
              <div>
                <span>{title}</span>
                <b>{A.answer(q, a, texts)}</b>
              </div>
              {q.shown && (
                <button
                  type="button"
                  aria-label={L(
                    'O‘zgartirish: {title}',
                    'Change: {title}',
                    'Изменить: {title}',
                    'passport.change-answer.aria',
                    { title },
                  )}
                  onClick={() => edit(q.id)}
                >
                  <Pencil size={17} aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                className="is-drop"
                disabled={act.busy}
                aria-label={L(
                  'O‘chirish: {title}',
                  'Delete: {title}',
                  'Удалить: {title}',
                  'passport.delete-answer.aria',
                  { title },
                )}
                onClick={async () => {
                  if (await act.run({ op: 'answer', key: q.id, value: null }))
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
          );
        })}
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
            'Savollarga bergan javoblaringiz butunlay o‘chadi va roziligingiz bekor bo‘ladi: administrator ham ularni ko‘rmaydi. Yozuvlaringiz va CV qoladi.',
            'Your answers will be deleted for good and your consent withdrawn, so the administrator will not see them either. Your entries and CVs stay.',
            'Ответы будут удалены навсегда, а согласие отозвано: администратор их тоже не увидит. Записи и CV останутся.',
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
