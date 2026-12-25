'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CircleCheck, CloudOff, FileText, Lock, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { Confirm } from './admin/kit';
import { BackToCabinet } from './cabinet-back';
import { useL } from './courses/parts';
import { stamp } from '@/lib/commerce/time';
import { responseError } from '@/lib/outcome';
import {
  APPLY_BYTES,
  APPLY_FILES,
  APPLY_MAX,
  EMPTY_APPLY,
  applyGaps,
  type Application,
  type ApplyData,
  type ApplyFile,
  type ApplyGap,
  type ApplyView,
  type FileKind,
} from '@/lib/teacher-apply';

/* 🎓 16.1-7: «O'qituvchi bo'lish» — #ariza. Bitta sahifa: qoralama → tekshirish → yuborish → javob → qaror. Kurs, guruh
   yoki Premium so'ralmaydi. Kim qila olishi va hujjat kimga ochilishi — serverda (lib/server/teacher-apply.ts). */
const API = '/api/teacher-apply';
type L = ReturnType<typeof useL>;
type Post = (body: object, file?: File) => Promise<ApplyView | null>;

const kindName = (L: L, k: FileKind) =>
  k === 'diploma'
    ? L('Diplom', 'Diploma', 'Диплом', 'apply.diploma.text')
    : k === 'certificate'
      ? L('Sertifikat', 'Certificate', 'Сертификат', 'apply.certificate.text')
      : L('Namunaviy dars', 'Sample lesson', 'Пробный урок', 'apply.sample-lesson.text');
const sizeText = (n: number) =>
  n >= 1024 * 1024
    ? (n / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'
    : Math.max(1, Math.round(n / 1024)) + ' KB';

export function TeacherApplyPage() {
  const { data, request } = useApp();
  const L = useL();
  const [v, setV] = useState<ApplyView | null>(null);
  const [lost, setLost] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [again, setAgain] = useState(false);
  // birinchi saqlashda ariza id oladi — shakl shu paytda qaytadan boshlanmasin; faqat bekor qilinganda tozalanadi
  const [round, setRound] = useState(0);
  const load = useCallback(async () => {
    try {
      const r = await request(API);
      if (!r.ok) throw await responseError(r);
      setV(await r.json());
      setLost(false);
    } catch {
      setLost(true);
    }
  }, [request]);
  useEffect(() => void load(), [load]);
  const post: Post = async (body, file) => {
    setBusy(true);
    setError('');
    try {
      const form = file && new FormData();
      if (form) {
        form.set('input', JSON.stringify(body));
        form.set('file', file);
      }
      const r = await request(API, { method: 'POST', body: form || JSON.stringify(body) });
      if (!r.ok) throw await responseError(r);
      const next = (await r.json()) as ApplyView;
      setV(next);
      if ((body as { op?: string }).op === 'withdraw') setRound((n) => n + 1);
      return next;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  };
  const app = v?.app;
  const page = () => {
    if (!v)
      return lost ? (
        <div className="iv-lost panel" role="alert">
          <CloudOff size={26} aria-hidden="true" />
          <b>
            {L(
              'Ma’lumot olinmadi',
              'Could not load',
              'Не удалось загрузить',
              'apply.could-not-load.text',
            )}
          </b>
          <Button variant="outline" onClick={() => void load()}>
            <RotateCcw size={15} aria-hidden="true" />
            {L('Qayta urinish', 'Try again', 'Повторить', 'apply.try-again.button')}
          </Button>
        </div>
      ) : (
        <p className="muted">{L('Yuklanmoqda…', 'Loading…', 'Загрузка…', 'apply.loading.text')}</p>
      );
    if (v.already || app?.state === 'approved') return <Teacher v={v} />;
    if (app?.state === 'sent') return <Sent app={app} busy={busy} error={error} post={post} />;
    if (app?.state === 'rejected' && !again)
      return (
        <section className="panel">
          <h2>
            {L(
              'Ariza rad etildi',
              'Application declined',
              'Заявка отклонена',
              'apply.application-declined.title',
            )}
          </h2>
          <blockquote className="ta-answer">
            <small>{L('Sababi', 'Reason', 'Причина', 'apply.reason.text')}</small>
            {app.answer}
          </blockquote>
          <DocsLeft app={app} />
          <div className="ad-actions">
            <Button onClick={() => setAgain(true)}>
              {L(
                'Yangi ariza yozish',
                'Write a new application',
                'Написать новую заявку',
                'apply.write-new-application.button',
              )}
            </Button>
          </div>
        </section>
      );
    return <Form key={round} v={v} busy={busy} error={error} post={post} />;
  };
  return (
    <div className="ta">
      {data?.cabinet && <BackToCabinet />}
      <h1>
        {L(
          'O‘qituvchi bo‘lish',
          'Become a teacher',
          'Стать преподавателем',
          'apply.become-teacher.title',
        )}
      </h1>
      {page()}
    </div>
  );
}

/* ---------- ✍️ qoralama va tekshirish ---------- */
function Form({
  v,
  busy,
  error,
  post,
}: {
  v: ApplyView;
  busy: boolean;
  error: string;
  post: Post;
}) {
  const { toast } = useApp();
  const L = useL();
  const open = v.app?.state === 'draft' || v.app?.state === 'question' ? v.app : null;
  const asked = open?.state === 'question';
  // rad etilgan arizaning matni yangi qoralamaga ko'chadi, hujjatlari esa yo'q
  const [d, setD] = useState<ApplyData>(open?.data || v.app?.data || EMPTY_APPLY);
  const [check, setCheck] = useState(false);
  const [tried, setTried] = useState(false);
  const [answer, setAnswer] = useState('');
  const files = open?.files || [];
  const gaps = applyGaps(d, files);
  const dirty = !open || JSON.stringify(d) !== JSON.stringify(open.data);
  // sahifadan chiqib ketganda yozilgani yo'qolmasin
  useEffect(() => {
    if (!dirty || JSON.stringify(d) === JSON.stringify(EMPTY_APPLY)) return;
    const stop = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', stop);
    return () => window.removeEventListener('beforeunload', stop);
  }, [d, dirty]);
  const set = (x: Partial<ApplyData>) => setD((o) => ({ ...o, ...x }));
  const save = () => post({ op: 'save', v: open?.v ?? null, data: d });
  const bad = (g: ApplyGap) => tried && gaps.includes(g);
  const review = async () => {
    setTried(true);
    if (gaps.length) {
      document.querySelector<HTMLElement>('.ta [data-gap]')?.focus();
      return;
    }
    if (!dirty || (await save())) {
      setCheck(true);
      window.scrollTo(0, 0);
    }
  };
  if (check && open)
    return (
      <Review
        v={v}
        app={open}
        busy={busy}
        error={error}
        back={() => setCheck(false)}
        answer={answer}
        post={post}
      />
    );
  return (
    <form
      className="ta-form"
      onSubmit={(e) => {
        e.preventDefault();
        void review();
      }}
    >
      {asked ? (
        <section className="panel ta-ask">
          <h2>
            {L(
              'Administratorning savoli',
              'Question from the administrator',
              'Вопрос администратора',
              'apply.question-from-administrator.title',
            )}
          </h2>
          <Thread app={open} />
          <Field label={L('Javobingiz', 'Your answer', 'Ваш ответ', 'apply.answer.label')}>
            <textarea
              rows={3}
              required
              minLength={2}
              maxLength={1500}
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
          </Field>
        </section>
      ) : (
        <p className="ta-lead">
          {L(
            'O‘zingiz haqingizda yozing, namunaviy dars va hujjatlaringizni qo‘shing. Administrator ko‘rib chiqib, javobini shu sahifada yozadi.',
            'Tell us about yourself, add a sample lesson and your documents. An administrator reviews them and replies on this page.',
            'Расскажите о себе, добавьте пробный урок и документы. Администратор проверит их и ответит на этой странице.',
            'apply.tell-us-about-yourself.text',
          )}
        </p>
      )}
      <section className="panel">
        <h2>{L('Tajribangiz', 'Your experience', 'Ваш опыт', 'apply.experience.title')}</h2>
        <div className="ad-grid">
          <Field
            label={L(
              'Mutaxassisligingiz',
              'Your speciality',
              'Ваша специальность',
              'apply.speciality.label',
            )}
            bad={
              bad('specialty') &&
              L(
                'Mutaxassisligingizni yozing',
                'Enter your speciality',
                'Укажите специальность',
                'apply.enter-speciality.text',
              )
            }
          >
            <input
              value={d.specialty}
              maxLength={APPLY_MAX.specialty}
              placeholder={L(
                'Masalan: buxgalter',
                'For example: accountant',
                'Например: бухгалтер',
                'apply.for-example-accountant.placeholder',
              )}
              onChange={(e) => set({ specialty: e.target.value })}
            />
          </Field>
          <Field
            label={L(
              'Ish tajribasi, yil',
              'Years of experience',
              'Опыт работы, лет',
              'apply.years-experience.label',
            )}
            bad={
              bad('years') &&
              L(
                'Necha yil ishlaganingizni yozing',
                'Enter the number of years',
                'Укажите количество лет',
                'apply.enter-number-years.text',
              )
            }
          >
            <input
              inputMode="numeric"
              value={d.years ?? ''}
              maxLength={2}
              onChange={(e) => {
                const n = e.target.value.replace(/\D/g, '');
                set({ years: n ? Math.min(70, Number(n)) : null });
              }}
            />
          </Field>
        </div>
        <Field
          label={L(
            'Qayerda va nima ish qilgansiz',
            'Where you worked and what you did',
            'Где и кем вы работали',
            'apply.where-worked-what-did.label',
          )}
          bad={
            bad('experience') &&
            L(
              'Tajribangizni bir-ikki gapda yozing',
              'Describe your experience in a sentence or two',
              'Опишите опыт в одном-двух предложениях',
              'apply.describe-experience-in-sentence.text',
            )
          }
        >
          <textarea
            rows={4}
            value={d.experience}
            maxLength={APPLY_MAX.experience}
            onChange={(e) => set({ experience: e.target.value })}
          />
        </Field>
      </section>
      <section className="panel">
        <h2>
          {L(
            'Nimani o‘qitasiz',
            'What you will teach',
            'Чему будете учить',
            'apply.what-will-teach.title',
          )}
        </h2>
        <Field
          label={L('Yo‘nalish', 'Subject', 'Направление', 'apply.subject.label')}
          bad={
            bad('direction') &&
            L(
              'Yo‘nalishni yozing',
              'Enter the subject',
              'Укажите направление',
              'apply.enter-subject.text',
            )
          }
        >
          <input
            value={d.direction}
            maxLength={APPLY_MAX.direction}
            placeholder={L(
              'Masalan: kichik biznesda soliqlar',
              'For example: taxes for small business',
              'Например: налоги для малого бизнеса',
              'apply.for-example-taxes-for.placeholder',
            )}
            onChange={(e) => set({ direction: e.target.value })}
          />
        </Field>
        <Field
          label={L(
            'Namunaviy dars: mavzusi va rejasi',
            'Sample lesson: topic and plan',
            'Пробный урок: тема и план',
            'apply.sample-lesson-topic-plan.label',
          )}
          note={L(
            'Reja yozing, video havolasini qo‘ying yoki faylni pastda yuklang — bittasi yetarli.',
            'Write a plan, paste a video link or upload a file below — one of these is enough.',
            'Напишите план, вставьте ссылку на видео или загрузите файл ниже — достаточно одного.',
            'apply.write-plan-paste-video.text',
          )}
          bad={
            bad('lesson') &&
            L(
              'Reja, havola yoki fayl qo‘shing',
              'Add a plan, a link or a file',
              'Добавьте план, ссылку или файл',
              'apply.add-plan-link-file.text',
            )
          }
        >
          <textarea
            rows={4}
            value={d.lesson}
            maxLength={APPLY_MAX.lesson}
            onChange={(e) => set({ lesson: e.target.value })}
          />
        </Field>
        <Field
          label={L(
            'Video havolasi (ixtiyoriy)',
            'Video link (optional)',
            'Ссылка на видео (необязательно)',
            'apply.video-link-optional.label',
          )}
          bad={
            bad('link') &&
            L(
              'Havola https:// bilan boshlansin',
              'The link must start with https://',
              'Ссылка должна начинаться с https://',
              'apply.link-must-start-with.text',
            )
          }
        >
          <input
            type="url"
            inputMode="url"
            value={d.link}
            maxLength={APPLY_MAX.link}
            placeholder="https://"
            onChange={(e) => set({ link: e.target.value.trim() })}
          />
        </Field>
      </section>
      <Docs v={v} files={files} busy={busy} dirty={dirty} save={save} post={post} />
      {tried && !!gaps.length && (
        <p className="form-error" role="alert">
          {L(
            'Belgilangan joylarni to‘ldiring.',
            'Fill in the marked fields.',
            'Заполните отмеченные поля.',
            'apply.fill-in-marked-fields.text',
          )}
        </p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="ad-actions">
        <Button disabled={busy || v.docDays === null}>
          {L('Tekshirib chiqish', 'Review', 'Проверить', 'apply.review.button')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !dirty}
          onClick={() =>
            void save().then(
              (ok) =>
                ok &&
                toast(
                  L(
                    'Qoralama saqlandi',
                    'Draft saved',
                    'Черновик сохранён',
                    'apply.draft-saved.message',
                  ),
                ),
            )
          }
        >
          {dirty
            ? L('Qoralamani saqlash', 'Save draft', 'Сохранить черновик', 'apply.save-draft.button')
            : L(
                'Qoralama saqlangan',
                'Draft saved',
                'Черновик сохранён',
                'apply.draft-saved.button',
              )}
        </Button>
        {open && <Withdraw app={open} busy={busy} post={post} />}
      </div>
    </form>
  );
}
function Field({
  label,
  note,
  bad,
  children,
}: {
  label: string;
  note?: string;
  bad?: string | false;
  children: ReactNode;
}) {
  return (
    <label
      className={'ad-field' + (bad ? ' is-bad' : '')}
      {...(bad ? { 'data-gap': true, tabIndex: -1 } : {})}
    >
      {label}
      {note && <small>{note}</small>}
      {children}
      {bad && (
        <em className="ta-bad" role="alert">
          {bad}
        </em>
      )}
    </label>
  );
}

/* ---------- 📎 hujjatlar ---------- */
/** Kim ko'radi va qancha saqlanadi — hujjat yuklashdan oldin aytiladi. */
function Privacy({ days }: { days: number | null }) {
  const L = useL();
  return (
    <p className="ta-privacy">
      <Lock size={17} aria-hidden="true" />
      {days
        ? L(
            'Hujjatlarni faqat siz va administrator ko‘radi, saytda e’lon qilinmaydi. Qaror chiqqach {days} kun saqlanadi, keyin o‘chiriladi.',
            'Only you and the administrator can see your documents; they are never published. They are kept for {days} days after the decision and then deleted.',
            'Документы видите только вы и администратор, на сайте они не публикуются. После решения они хранятся {days} дн. и затем удаляются.',
            'apply.only-administrator-can-see.text',
            { days },
          )
        : L(
            'Hujjatlarni saqlash muddati hali belgilanmagan, shuning uchun hujjat va ariza qabul qilinmayapti. Yozganlaringizni qoralama qilib saqlab turing.',
            'The document retention period is not set yet, so documents and applications are not accepted. You can save what you have written as a draft.',
            'Срок хранения документов ещё не установлен, поэтому документы и заявки пока не принимаются. Сохраните написанное как черновик.',
            'apply.document-retention-period-not.text',
          )}
    </p>
  );
}
function Docs({
  v,
  files,
  busy,
  dirty,
  save,
  post,
}: {
  v: ApplyView;
  files: ApplyFile[];
  busy: boolean;
  dirty: boolean;
  save: () => Promise<ApplyView | null>;
  post: Post;
}) {
  const L = useL();
  const pick = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState<FileKind>('diploma');
  const [error, setError] = useState('');
  const days = (v.app?.state !== 'rejected' && v.app?.docDays) || v.docDays;
  const add = async (f: File) => {
    setError('');
    if (f.size > APPLY_BYTES)
      return setError(
        L(
          'Fayl 10 MB dan oshmasin.',
          'The file must be under 10 MB.',
          'Файл должен быть меньше 10 МБ.',
          'apply.file-must-be-under.error',
        ),
      );
    // fayl arizaga bog'lanadi: qoralama saqlanmagan bo'lsa avval o'zi saqlanadi
    if (dirty && !(await save())) return;
    await post({ op: 'file', kind }, f);
  };
  return (
    <section className="panel">
      <h2>{L('Hujjatlar', 'Documents', 'Документы', 'apply.documents.title')}</h2>
      <Privacy days={days} />
      <FileList
        files={files}
        side={(f) => (
          <button
            type="button"
            className="ta-drop"
            disabled={busy}
            aria-label={L(
              '{name} — olib tashlash',
              'Remove {name}',
              'Удалить {name}',
              'apply.remove.aria',
              {
                name: f.name,
              },
            )}
            onClick={() => void post({ op: 'unfile', file: f.id })}
          >
            <Trash2 size={17} aria-hidden="true" />
          </button>
        )}
      />
      {!!v.docDays && files.length < APPLY_FILES && (
        <>
          <div className="ta-add">
            <Field
              label={L(
                'Hujjat turi',
                'Document type',
                'Тип документа',
                'apply.document-type.label',
              )}
            >
              <select value={kind} onChange={(e) => setKind(e.target.value as FileKind)}>
                {(['diploma', 'certificate', 'lesson'] as const).map((k) => (
                  <option key={k} value={k}>
                    {kindName(L, k)}
                  </option>
                ))}
              </select>
            </Field>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => pick.current?.click()}
            >
              <Upload size={16} aria-hidden="true" />
              {busy
                ? L('Yuklanmoqda…', 'Uploading…', 'Загрузка…', 'apply.uploading.button')
                : L('Fayl tanlash', 'Choose a file', 'Выбрать файл', 'apply.choose-file.button')}
            </Button>
            <input
              ref={pick}
              type="file"
              hidden
              accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.pptx"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) void add(f);
              }}
            />
          </div>
          <p className="muted">
            {L(
              'PDF, rasm, Word yoki PowerPoint, har biri 10 MB gacha, ko‘pi bilan {n} ta.',
              'PDF, image, Word or PowerPoint, up to 10 MB each, {n} files at most.',
              'PDF, изображение, Word или PowerPoint, до 10 МБ каждый, не больше {n}.',
              'apply.pdf-image-word-powerpoint.text',
              { n: APPLY_FILES },
            )}
          </p>
        </>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
function FileList({ files, side }: { files: ApplyFile[]; side?: (f: ApplyFile) => ReactNode }) {
  const L = useL();
  if (!files.length) return null;
  return (
    <ul className="ta-files">
      {files.map((f) => (
        <li key={f.id}>
          <FileText size={18} aria-hidden="true" />
          <a href={API + '?file=' + encodeURIComponent(f.id)} target="_blank" rel="noreferrer">
            <b>{f.name}</b>
            <small>
              {kindName(L, f.kind)}, {sizeText(f.size)}
            </small>
          </a>
          {side?.(f)}
        </li>
      ))}
    </ul>
  );
}

/* ---------- 👀 yuborishdan oldin tekshirish ---------- */
function Summary({ app }: { app: Application }) {
  const L = useL();
  const d = app.data;
  const rows: [string, ReactNode][] = [
    [L('Mutaxassislik', 'Speciality', 'Специальность', 'apply.speciality.text'), d.specialty],
    [
      L('Tajriba', 'Experience', 'Опыт', 'apply.experience.text'),
      <>
        {L('{n} yil', '{n} years', '{n} лет', 'apply.years.text', { n: d.years ?? 0 })}
        <span className="ta-pre">{d.experience}</span>
      </>,
    ],
    [L('Yo‘nalish', 'Subject', 'Направление', 'apply.subject.text'), d.direction],
    [
      L('Namunaviy dars', 'Sample lesson', 'Пробный урок', 'apply.sample-lesson-2.text'),
      <>
        {d.lesson && <span className="ta-pre">{d.lesson}</span>}
        {d.link && (
          <a href={d.link} target="_blank" rel="noreferrer noopener">
            {d.link}
          </a>
        )}
        {!d.lesson && !d.link && L('Faylda', 'In the file', 'В файле', 'apply.in-file.text')}
      </>,
    ],
  ];
  return (
    <>
      <dl className="ta-facts">
        {rows.map(([k, x]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{x}</dd>
          </div>
        ))}
      </dl>
      <FileList files={app.files} />
    </>
  );
}
function Review({
  v,
  app,
  busy,
  error,
  back,
  answer,
  post,
}: {
  v: ApplyView;
  app: Application;
  busy: boolean;
  error: string;
  back: () => void;
  answer: string;
  post: Post;
}) {
  const { toast } = useApp();
  const L = useL();
  const [agree, setAgree] = useState(false);
  const days = app.docDays ?? v.docDays ?? 0;
  return (
    <section className="panel">
      <h2>
        {L(
          'Yuborishdan oldin tekshiring',
          'Check before sending',
          'Проверьте перед отправкой',
          'apply.check-before-sending.title',
        )}
      </h2>
      {answer && (
        <blockquote className="ta-answer">
          <small>{L('Javobingiz', 'Your answer', 'Ваш ответ', 'apply.answer.text')}</small>
          {answer}
        </blockquote>
      )}
      <Summary app={app} />
      {!app.files.some((f) => f.kind !== 'lesson') && (
        <p className="ta-tip">
          {L(
            'Diplom yoki sertifikat qo‘shilmagan. Administrator uni so‘rashi mumkin.',
            'No diploma or certificate is attached. The administrator may ask for one.',
            'Диплом или сертификат не приложен. Администратор может его запросить.',
            'apply.no-diploma-certificate-attached.text',
          )}
        </p>
      )}
      <p>
        {L(
          'Tasdiqlansa, guruhingiz, xaridlaringiz va ballaringiz saqlanadi. Lekin o‘qituvchiga darslar javoblari bilan ochiladi, shuning uchun yangi ball yozilmaydi va reytingda ko‘rinmaysiz.',
          'If approved, your group, purchases and points stay. But teachers see lessons with answers, so no new points are added and you are not shown in the ranking.',
          'После одобрения ваша группа, покупки и баллы сохранятся. Но преподаватель видит уроки с ответами, поэтому новые баллы не начисляются и в рейтинге вы не показываетесь.',
          'apply.if-approved-group-purchases.text',
        )}
      </p>
      <label className="ta-agree">
        <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
        <span>
          {L(
            'Ma’lumotlarim to‘g‘ri. Hujjatlarimni administrator ko‘rishiga va qarordan keyin {days} kun saqlanishiga roziman.',
            'My details are correct. I agree that the administrator can see my documents and that they are kept for {days} days after the decision.',
            'Мои данные верны. Я согласен, что администратор увидит мои документы и что они хранятся {days} дн. после решения.',
            'apply.my-details-correct-i.label',
            { days },
          )}
        </span>
      </label>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="ad-actions">
        <Button
          disabled={busy || !agree}
          onClick={() =>
            void post({ op: 'send', v: app.v, docDays: days, agree: true, text: answer }).then(
              (ok) => {
                if (!ok) return;
                window.scrollTo(0, 0);
                toast(
                  L(
                    'Ariza yuborildi',
                    'Application sent',
                    'Заявка отправлена',
                    'apply.application-sent.message',
                  ),
                );
              },
            )
          }
        >
          {answer
            ? L(
                'Javobni yuborish',
                'Send the answer',
                'Отправить ответ',
                'apply.send-answer.button',
              )
            : L(
                'Arizani yuborish',
                'Send application',
                'Отправить заявку',
                'apply.send-application.button',
              )}
        </Button>
        <Button variant="outline" disabled={busy} onClick={back}>
          {L('Tuzatish', 'Edit', 'Изменить', 'apply.edit.button')}
        </Button>
      </div>
    </section>
  );
}
function Thread({ app }: { app: Application | null }) {
  const L = useL();
  if (!app?.thread.length) return null;
  return (
    <ul className="pw-thread">
      {app.thread.map((t, i) => (
        <li key={i} className={t.by === 'admin' ? 'is-admin' : ''}>
          <small>
            {t.by === 'admin'
              ? L('Administrator', 'Administrator', 'Администратор', 'apply.administrator.text')
              : L('Siz', 'You', 'Вы', 'apply.you.text')}{' '}
            · {stamp(t.at)}
          </small>
          {t.text}
        </li>
      ))}
    </ul>
  );
}
function Withdraw({ app, busy, post }: { app: Application; busy: boolean; post: Post }) {
  const L = useL();
  const [ask, setAsk] = useState(false);
  return (
    <>
      <Button type="button" variant="ghost" disabled={busy} onClick={() => setAsk(true)}>
        {L(
          'Arizani bekor qilish',
          'Cancel application',
          'Отменить заявку',
          'apply.cancel-application.button',
        )}
      </Button>
      {ask && (
        <Confirm
          title={L(
            'Ariza bekor qilinsinmi?',
            'Cancel the application?',
            'Отменить заявку?',
            'apply.cancel-application.aria',
          )}
          text={L(
            'Yozganlaringiz va hujjatlaringiz darhol o‘chiriladi.',
            'Your text and documents are deleted right away.',
            'Ваш текст и документы будут сразу удалены.',
            'apply.text-documents-deleted-right.text',
          )}
          yes={L('Ha, o‘chirilsin', 'Yes, delete it', 'Да, удалить', 'apply.yes-delete-it.text')}
          no={L('Yo‘q, qolsin', 'No, keep it', 'Нет, оставить', 'apply.no-keep-it.text')}
          danger
          busy={busy}
          onYes={() => void post({ op: 'withdraw', v: app.v }).then(() => setAsk(false))}
          onClose={() => setAsk(false)}
        />
      )}
    </>
  );
}

/* ---------- ⏳ tekshiruvda ---------- */
function Sent({
  app,
  busy,
  error,
  post,
}: {
  app: Application;
  busy: boolean;
  error: string;
  post: Post;
}) {
  const L = useL();
  return (
    <section className="panel">
      <h2>
        {L(
          'Arizangiz tekshirilmoqda',
          'Your application is being reviewed',
          'Ваша заявка на проверке',
          'apply.application-being-reviewed.title',
        )}
      </h2>
      <p>
        {L(
          'Yuborilgan: {at}. Javob shu sahifada va bildirishnomada chiqadi.',
          'Sent: {at}. The reply will appear on this page and in your notifications.',
          'Отправлено: {at}. Ответ появится на этой странице и в уведомлениях.',
          'apply.sent-reply-will-appear.text',
          { at: stamp(app.sentAt || app.upd) },
        )}
      </p>
      <Thread app={app} />
      <Summary app={app} />
      <Privacy days={app.docDays} />
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="ad-actions">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() => void post({ op: 'edit', v: app.v })}
        >
          {L(
            'Tuzatish uchun qaytarib olish',
            'Take back to edit',
            'Вернуть для правки',
            'apply.take-back-edit.button',
          )}
        </Button>
        <Withdraw app={app} busy={busy} post={post} />
      </div>
    </section>
  );
}
function DocsLeft({ app }: { app: Application }) {
  const L = useL();
  if (!app.files.length || !app.docsUntil) return null;
  return (
    <>
      <FileList files={app.files} />
      <p className="muted">
        {L(
          'Hujjatlaringiz {at} da o‘chiriladi.',
          'Your documents will be deleted on {at}.',
          'Ваши документы будут удалены {at}.',
          'apply.documents-will-be-deleted.text',
          { at: stamp(app.docsUntil) },
        )}
      </p>
    </>
  );
}

/* ---------- 🎓 tasdiqdan keyin ---------- */
function Teacher({ v }: { v: ApplyView }) {
  const { data } = useApp();
  const L = useL();
  const k = v.kept;
  const editor = !!data?.enabledModules?.includes('teacher-courses');
  const kept = k
    ? [
        k.group &&
          L('guruhingiz ({g})', 'your group ({g})', 'ваша группа ({g})', 'apply.group.text', {
            g: k.group,
          }),
        k.purchases > 0 &&
          L(
            'xaridlaringiz ({n} ta)',
            'your purchases ({n})',
            'ваши покупки ({n})',
            'apply.purchases.text',
            {
              n: k.purchases,
            },
          ),
        k.points > 0 &&
          L('ballaringiz ({n})', 'your points ({n})', 'ваши баллы ({n})', 'apply.points.text', {
            n: String(k.points).replace('.', ','),
          }),
      ].filter(Boolean)
    : [];
  return (
    <section className="panel">
      <h2>
        {L('Siz o‘qituvchisiz', 'You are a teacher', 'Вы преподаватель', 'apply.teacher.title')}
      </h2>
      {v.app?.state === 'approved' && v.app.answer && (
        <blockquote className="ta-answer">
          <small>
            {L('Administrator', 'Administrator', 'Администратор', 'apply.administrator-2.text')}
          </small>
          {v.app.answer}
        </blockquote>
      )}
      <ol className="ta-next">
        <li className={v.mfa ? 'is-done' : ''}>
          <CircleCheck size={20} aria-hidden="true" />
          <span>
            <b>
              {L(
                'Ikki bosqichli kirishni yoqing',
                'Turn on two-step sign-in',
                'Включите двухэтапный вход',
                'apply.turn-on-two-step.text',
              )}
            </b>
            <small>
              {v.mfa
                ? L('Yoqilgan', 'On', 'Включён', 'apply.on.text')
                : L(
                    'O‘qituvchi bo‘limlari faqat shundan keyin ochiladi.',
                    'Teacher sections open only after this.',
                    'Разделы преподавателя откроются только после этого.',
                    'apply.teacher-sections-open-only.text',
                  )}
            </small>
          </span>
        </li>
        <li>
          <CircleCheck size={20} aria-hidden="true" />
          <span>
            <b>
              {L(
                'Kursingizni yozing',
                'Write your course',
                'Напишите свой курс',
                'apply.write-course.text',
              )}
            </b>
            <small>
              {L(
                'Tayyor kursni administrator alohida ko‘rib chiqadi va nashr qiladi.',
                'An administrator reviews and publishes the finished course separately.',
                'Готовый курс администратор отдельно проверит и опубликует.',
                'apply.administrator-reviews-publishes.text',
              )}
            </small>
          </span>
        </li>
        <li>
          <CircleCheck size={20} aria-hidden="true" />
          <span>
            <b>
              {L(
                'Guruh biriktirilishini kuting',
                'Wait for a group',
                'Дождитесь группы',
                'apply.wait-for-group.text',
              )}
            </b>
            <small>
              {L(
                'Guruhni administrator alohida biriktiradi.',
                'An administrator assigns groups separately.',
                'Группу администратор назначает отдельно.',
                'apply.administrator-assigns-groups.text',
              )}
            </small>
          </span>
        </li>
      </ol>
      {!!kept.length && (
        <p>
          {L('Saqlanib qoldi: {list}.', 'Kept: {list}.', 'Сохранено: {list}.', 'apply.kept.text', {
            list: kept.join(', '),
          })}
        </p>
      )}
      {v.app?.state === 'approved' && <DocsLeft app={v.app} />}
      <div className="ad-actions">
        {!v.mfa ? (
          <Button asChild>
            <a href="#profile/sozlamalar">
              {L(
                'Kirish sozlamasini ochish',
                'Open sign-in settings',
                'Открыть настройки входа',
                'apply.open-sign-in-settings.label',
              )}
            </a>
          </Button>
        ) : (
          editor && (
            <Button asChild>
              <a href="#muharrir">
                {L(
                  'Kurs muharririni ochish',
                  'Open the course editor',
                  'Открыть редактор курсов',
                  'apply.open-course-editor.label',
                )}
              </a>
            </Button>
          )
        )}
      </div>
    </section>
  );
}
