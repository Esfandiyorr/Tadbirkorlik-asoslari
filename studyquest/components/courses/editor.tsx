'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Archive,
  ArchiveRestore,
  BookOpen,
  Check,
  Eye,
  Gift,
  ImagePlus,
  Plus,
  Send,
  Trash2,
  Undo2,
  Users,
} from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { LoadFail, Sheet, isStale, useAdminData, useSend } from '../admin/kit';
import { DraftView } from './draft-view';
import { FilePick, LessonEditor, Order, moved, type Upload } from './lesson-editor';
import { LANG_NAME, useL, useLevels } from './parts';
import { Stars } from './page';
import {
  LIMITS,
  courseFile,
  draftProblems,
  newLesson,
  type CourseStats,
  type Problem,
  type VersionState,
  type WorkCard,
  type WorkDraft,
  type WorkFile,
  type WorkLevel,
  type WorkState,
  type WorkView,
} from '@/lib/courses/draft';
import { stamp } from '@/lib/commerce/time';
import { responseError, type RequestError } from '@/lib/outcome';
import type { Lang } from '@/lib/types';

/* 📚 16: «Kurs muharriri» (#muharrir, #muharrir/<kurs>). O'qituvchi faqat o'z kurslarini ko'radi; administrator
   ko'rikka kelganini ochib ko'radi, izoh bilan qaytaradi, tasdiqlaydi, nashr qiladi yoki arxivlaydi. Qoralama o'zi
   saqlanadi. Administratorga tegishli yozuvlar sodda o'zbekchada (boshqaruv sahifalaridagi kabi). */
const API = '/api/teacher-courses';

function useStates() {
  const L = useL();
  const names: Record<WorkState, string> = {
    draft: L('Qoralama', 'Draft', 'Черновик', 'editor.draft.text'),
    review: L('Ko‘rib chiqilmoqda', 'Under review', 'На проверке', 'editor.under-review.text'),
    returned: L('Tuzatish kerak', 'Needs changes', 'Нужны правки', 'editor.needs-changes.text'),
    approved: L('Tasdiqlandi', 'Approved', 'Одобрен', 'editor.approved.text'),
  };
  return names;
}
function StateChips({ w }: { w: WorkCard }) {
  const L = useL();
  const names = useStates();
  const quiet = w.live && w.state === 'draft' && !w.changed;
  return (
    <span className="cx-chips">
      {w.archived ? (
        <span className="cx-state is-archived">
          {L('Arxivda', 'Archived', 'В архиве', 'editor.archived.text')}
        </span>
      ) : (
        !!w.live && (
          <span className="cx-state is-live">
            {L('Saytda', 'Published', 'На сайте', 'editor.published.text')}
          </span>
        )
      )}
      {!quiet && (
        <span className={'cx-state is-' + w.state}>
          {w.live && w.state === 'draft'
            ? L(
                'Yangi o‘zgarishlar bor',
                'Unpublished changes',
                'Есть новые правки',
                'editor.unpublished-changes.text',
              )
            : names[w.state]}
        </span>
      )}
    </span>
  );
}

export function CourseEditor({ id }: { id: string }) {
  return id ? <WorkPage key={id} id={id} /> : <WorkList />;
}

/* ---------- ro'yxat ---------- */
function WorkList() {
  const { data: d } = useApp();
  const L = useL();
  const admin = d?.user?.role === 'admin';
  const { data, error, busy, load, send } = useAdminData<{ works: WorkCard[] }>(API);
  const [making, setMaking] = useState(false),
    [title, setTitle] = useState(''),
    [failed, setFailed] = useState(''),
    [sending, setSending] = useState(false);
  const works = data?.works || [];
  const waiting = works.filter((w) => w.state === 'review' || w.state === 'approved').length;
  return (
    <div className="cx-desk">
      <div className="page-heading">
        <div>
          <h1>
            {L('Kurs muharriri', 'Course editor', 'Редактор курсов', 'editor.course-editor.title')}
          </h1>
          <p>
            {admin
              ? waiting
                ? `${waiting} ta kurs qaroringizni kutmoqda.`
                : 'O‘qituvchilar yuborgan kurslar shu yerda ko‘rib chiqiladi va nashr qilinadi.'
              : L(
                  'Kursingizni yozing va ko‘rib chiqishga yuboring. Saytga administrator chiqaradi.',
                  'Write your course and send it for review. The administrator publishes it.',
                  'Напишите курс и отправьте на проверку. На сайт его выпускает администратор.',
                  'editor.write-course-send-it.text',
                )}
          </p>
        </div>
        <Button onClick={() => setMaking(true)}>
          <Plus size={17} aria-hidden="true" />{' '}
          {L('Yangi kurs', 'New course', 'Новый курс', 'editor.new-course.button')}
        </Button>
      </div>
      {error ? (
        <LoadFail detail={error.message} retry={() => void load()} busy={!!busy} />
      ) : !data ? (
        <div className="skeleton cx-skeleton" />
      ) : !works.length ? (
        <div className="empty-state">
          <BookOpen size={34} aria-hidden="true" />
          <p>
            {admin
              ? 'Hali kurs yo‘q.'
              : L(
                  'Hali kursingiz yo‘q. «Yangi kurs» tugmasidan boshlang.',
                  'You have no courses yet. Start with “New course”.',
                  'У вас пока нет курсов. Начните с кнопки «Новый курс».',
                  'editor.have-no-courses-yet.empty',
                )}
          </p>
        </div>
      ) : (
        <ul className="cx-works">
          {works.map((w) => (
            <li key={w.id}>
              <a href={'#muharrir/' + w.id}>
                <span className="cx-thumb">
                  {w.cover ? (
                    <img src={courseFile(w.cover)} alt="" loading="lazy" />
                  ) : (
                    <BookOpen size={24} aria-hidden="true" />
                  )}
                </span>
                <span className="cx-work-main">
                  <b>{w.title}</b>
                  <small>
                    {[
                      admin && w.owner,
                      L('{n} ta dars', '{n} lessons', 'Уроков: {n}', 'editor.lessons.text', {
                        n: w.lessons,
                      }),
                      !!w.live &&
                        L('{n} o‘quvchi', '{n} learners', 'Учеников: {n}', 'editor.learners.text', {
                          n: w.learners || 0,
                        }),
                      stamp(w.updatedAt),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                  <StateChips w={w} />
                </span>
                <ArrowRight size={17} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {making && (
        <Sheet
          title={L('Yangi kurs', 'New course', 'Новый курс', 'editor.new-course.aria')}
          closeLabel={L('Yopish', 'Close', 'Закрыть', 'editor.close.label')}
          onClose={() => setMaking(false)}
        >
          <form
            className="cx-form"
            onSubmit={async (e) => {
              e.preventDefault();
              setSending(true);
              setFailed('');
              try {
                const r = await send<{ id: string }>(API, { op: 'create', title });
                navigate('muharrir/' + r.id);
              } catch (x) {
                setFailed((x as Error).message);
                setSending(false);
              }
            }}
          >
            <label>
              {L('Kurs nomi', 'Course title', 'Название курса', 'editor.course-title.label')}
              <input
                className="input"
                autoFocus
                required
                minLength={3}
                maxLength={LIMITS.title}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            {failed && (
              <p className="form-error" role="alert">
                {failed}
              </p>
            )}
            <Button type="submit" disabled={sending || title.trim().length < 3}>
              {L('Boshlash', 'Start', 'Начать', 'editor.start.button')}
            </Button>
          </form>
        </Sheet>
      )}
    </div>
  );
}

/* ---------- qoralama: o'zi saqlanadi ---------- */
type Saving = 'saved' | 'waiting' | 'saving' | 'failed' | 'stale';
function useWork(id: string) {
  const send = useSend();
  const [work, setWork] = useState<WorkView | null>(null),
    [draft, setDraft] = useState<WorkDraft | null>(null),
    [error, setError] = useState<RequestError | null>(null),
    [saving, setSaving] = useState<Saving>('saved'),
    [reason, setReason] = useState('');
  const rev = useRef(0),
    latest = useRef<WorkDraft | null>(null),
    sent = useRef<WorkDraft | null>(null),
    running = useRef<Promise<boolean> | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const take = useCallback((w: WorkView) => {
    rev.current = w.rev;
    latest.current = w.draft;
    sent.current = w.draft;
    setWork(w);
    setDraft(w.draft);
    setSaving('saved');
    setReason('');
  }, []);
  const load = useCallback(async () => {
    setError(null);
    try {
      take(await send<WorkView>(API + '?id=' + encodeURIComponent(id)));
    } catch (e) {
      setError(e as RequestError);
    }
  }, [id, send, take]);
  useEffect(() => void load(), [load]);
  /** Saqlanmagan yozuv bo'lsa yuboradi. true — hammasi serverda. */
  const flush = useCallback((): Promise<boolean> => {
    if (timer.current) clearTimeout(timer.current);
    if (running.current) return running.current.then(() => flush());
    if (!latest.current || latest.current === sent.current) return Promise.resolve(true);
    const body = latest.current;
    setSaving('saving');
    const job = send<{ rev: number }>(API, { op: 'save', id, rev: rev.current, draft: body })
      .then((r) => {
        rev.current = r.rev;
        sent.current = body;
        if (latest.current === body) setSaving('saved');
        return true;
      })
      .catch((e: RequestError) => {
        setSaving(isStale(e) ? 'stale' : 'failed');
        setReason(e.message);
        return false;
      })
      .finally(() => {
        running.current = null;
      });
    running.current = job;
    return job.then((ok) => (ok && latest.current !== sent.current ? flush() : ok));
  }, [id, send]);
  const edit = useCallback(
    (next: WorkDraft) => {
      latest.current = next;
      setDraft(next);
      setSaving((s) => (s === 'stale' ? s : 'waiting'));
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 1500);
    },
    [flush],
  );
  useEffect(() => {
    const leave = (e: BeforeUnloadEvent) => {
      if (latest.current !== sent.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', leave);
    return () => {
      window.removeEventListener('beforeunload', leave);
      void flush();
    };
  }, [flush]);
  return { work, draft, error, saving, reason, load, take, edit, flush, rev, send };
}

function useProblems() {
  const L = useL();
  return (d: WorkDraft, p: Problem) => {
    const i = d.lessons.findIndex((l) => l.id === p.lesson);
    const where =
      i < 0
        ? ''
        : L('{n}-dars', 'Lesson {n}', 'Урок {n}', 'editor.lesson.text', { n: i + 1 }) +
          (p.question
            ? ', ' +
              L('{n}-savol', 'question {n}', 'вопрос {n}', 'editor.question-2.text', {
                n: p.question,
              })
            : '') +
          ': ';
    const text: Record<Problem['code'], string> = {
      title: L(
        'Kurs nomini yozing.',
        'Write the course title.',
        'Напишите название курса.',
        'editor.write-course-title.label',
      ),
      about: L(
        'Kurs haqida kamida bir gap yozing.',
        'Write at least one sentence about the course.',
        'Напишите хотя бы одно предложение о курсе.',
        'editor.write-at-least-one.text',
      ),
      lessons: L(
        'Kamida bitta dars qo‘shing.',
        'Add at least one lesson.',
        'Добавьте хотя бы один урок.',
        'editor.add-at-least-one.text',
      ),
      'lesson-title': L(
        'dars nomini yozing.',
        'write the lesson title.',
        'напишите название урока.',
        'editor.write-lesson-title.text',
      ),
      'lesson-empty': L(
        'matn, rasm, video yoki fayl qo‘shing.',
        'add text, a picture, a video or a file.',
        'добавьте текст, картинку, видео или файл.',
        'editor.add-text-picture-video.text',
      ),
      'quiz-empty': L(
        'testga savol qo‘shing yoki testni olib tashlang.',
        'add a question or remove the quiz.',
        'добавьте вопрос или удалите тест.',
        'editor.add-question-remove-quiz.text',
      ),
      'question-text': L(
        'savol matnini yozing.',
        'write the question.',
        'напишите вопрос.',
        'editor.write-question.text',
      ),
      'question-options': L(
        'variantlar to‘ldirilsin va takrorlanmasin.',
        'fill in the options without repeats.',
        'заполните варианты без повторов.',
        'editor.fill-in-options-without.text',
      ),
      'question-answer': L(
        'to‘g‘ri javobni belgilang.',
        'mark the correct answer.',
        'отметьте верный ответ.',
        'editor.mark-correct-answer.text',
      ),
      trials: L(
        'Ko‘pi bilan {n} ta bepul dars belgilang.',
        'Mark at most {n} free lessons.',
        'Отметьте не больше {n} бесплатных уроков.',
        'editor.mark-at-most-free.text',
        { n: LIMITS.trials },
      ),
      'all-trial': L(
        'Hamma dars bepul bo‘lmasin: kamida bittasi sotiladigan bo‘lsin.',
        'Not every lesson can be free: keep at least one paid.',
        'Не все уроки могут быть бесплатными: оставьте хотя бы один платный.',
        'editor.not-every-lesson-can.text',
      ),
    };
    return where + text[p.code];
  };
}

type Tab = 'about' | 'lessons' | 'results' | 'history';
function WorkPage({ id }: { id: string }) {
  const { data: d, toast, request, refresh } = useApp();
  const L = useL();
  const w = useWork(id);
  const admin = d?.user?.role === 'admin';
  const [tab, setTab] = useState<Tab>('about'),
    [open, setOpen] = useState(''),
    [preview, setPreview] = useState(false),
    [sheet, setSheet] = useState<'' | 'problems' | 'return' | 'publish'>(''),
    [busy, setBusy] = useState(false);
  const say = useProblems();
  const { work, draft } = w;
  const upload: Upload = useCallback(
    async (kind, file) => {
      try {
        if (file.size > LIMITS.bytes)
          throw new Error(
            L(
              'Fayl 20 MB dan oshmasin.',
              'The file must be up to 20 MB.',
              'Файл не больше 20 МБ.',
              'editor.file-must-be-up.error',
            ),
          );
        const form = new FormData();
        form.set('input', JSON.stringify({ op: 'upload', id, kind, name: file.name.slice(-120) }));
        form.set('file', file);
        const r = await request(API, { method: 'POST', body: form });
        if (!r.ok) throw await responseError(r);
        return ((await r.json()) as { file: WorkFile }).file;
      } catch (e) {
        toast((e as Error).message);
        return null;
      }
    },
    [id, request, toast, L],
  );
  if (w.error)
    return (
      <div className="cx-desk">
        <LoadFail detail={w.error.message} retry={() => void w.load()} />
        <Button variant="outline" onClick={() => navigate('muharrir')}>
          {L('Barcha kurslar', 'All courses', 'Все курсы', 'editor.all-courses.button')}
        </Button>
      </div>
    );
  if (!work || !draft) return <div className="skeleton cx-skeleton" />;
  const editable = work.mine && (work.state === 'draft' || work.state === 'returned'),
    problems = draftProblems(draft),
    changed = !work.live || work.changed || w.saving !== 'saved' || draft !== work.draft;
  /** Amal: avval saqlanmagan yozuv yuboriladi, javob — kursning yangi holati. */
  async function act(body: Record<string, unknown>, done: string, after?: () => void) {
    setBusy(true);
    try {
      if (editable && !(await w.flush())) return;
      const next = await w.send<WorkView>(API, body);
      w.take(next);
      setSheet('');
      toast(done);
      after?.();
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) await w.load();
    } finally {
      setBusy(false);
    }
  }
  const submit = async () => {
    if (problems.length) return setSheet('problems');
    if (!(await w.flush())) return;
    await act(
      { op: 'submit', id, rev: w.rev.current },
      L(
        'Yuborildi. Administrator ko‘rib chiqadi.',
        'Sent. The administrator will review it.',
        'Отправлено. Администратор проверит.',
        'editor.sent-administrator-will-review.text',
      ),
    );
  };
  const lesson = draft.lessons.find((l) => l.id === open);
  const setLessons = (lessons: WorkDraft['lessons']) => w.edit({ ...draft, lessons });
  const tabs: [Tab, string][] = [
    ['about', L('Kurs haqida', 'About', 'О курсе', 'editor.about.text')],
    [
      'lessons',
      L('Darslar', 'Lessons', 'Уроки', 'editor.lessons-2.text') + ' · ' + draft.lessons.length,
    ],
    ...(work.live
      ? ([['results', L('Natijalar', 'Results', 'Результаты', 'editor.results.text')]] as [
          Tab,
          string,
        ][])
      : []),
    ...(work.versions.length
      ? ([['history', L('Tarix', 'History', 'История', 'editor.history.text')]] as [Tab, string][])
      : []),
  ];
  return (
    <div className="cx-desk">
      <Button variant="ghost" className="back-link" onClick={() => navigate('muharrir')}>
        <ArrowLeft size={16} />{' '}
        {L('Barcha kurslar', 'All courses', 'Все курсы', 'editor.all-courses-2.button')}
      </Button>
      <header className="cx-head">
        <div>
          <h1>
            {draft.title ||
              L(
                'Nomsiz kurs',
                'Untitled course',
                'Курс без названия',
                'editor.untitled-course.title',
              )}
          </h1>
          <StateChips w={{ ...work, changed: work.live ? changed : undefined }} />
          {admin && work.owner && !work.mine && <small>Muallif: {work.owner}</small>}
        </div>
        <div className="cx-actions">
          {editable && (
            <>
              <SaveMark
                saving={w.saving}
                retry={() => void w.flush()}
                reload={() => void w.load()}
              />
              <Button variant="outline" onClick={() => setPreview(!preview)} aria-pressed={preview}>
                <Eye size={17} aria-hidden="true" />{' '}
                {preview
                  ? L(
                      'Tahrirga qaytish',
                      'Back to editing',
                      'К правке',
                      'editor.back-editing.button',
                    )
                  : L('Ko‘rinishi', 'Preview', 'Просмотр', 'editor.preview.button')}
              </Button>
              <Button
                disabled={busy || !changed || w.saving === 'stale'}
                onClick={() => void submit()}
              >
                <Send size={17} aria-hidden="true" />{' '}
                {L(
                  'Ko‘rib chiqishga yuborish',
                  'Send for review',
                  'Отправить на проверку',
                  'editor.send-for-review.button',
                )}
              </Button>
            </>
          )}
          {work.mine && (work.state === 'review' || work.state === 'approved') && (
            <Button
              variant="outline"
              disabled={busy}
              onClick={() =>
                void act(
                  { op: 'withdraw', id },
                  L(
                    'Kurs yana tahrirga ochildi.',
                    'You can edit the course again.',
                    'Курс снова открыт для правки.',
                    'editor.can-edit-course-again.text',
                  ),
                )
              }
            >
              <Undo2 size={17} aria-hidden="true" />{' '}
              {L('Qaytarib olish', 'Take back', 'Забрать назад', 'editor.take-back.button')}
            </Button>
          )}
        </div>
      </header>
      <Notice work={work} admin={admin} />
      {w.saving === 'failed' && (
        <p className="form-error" role="alert">
          {w.reason}
        </p>
      )}
      {admin && (work.state === 'review' || work.state === 'approved') ? (
        <Review
          work={work}
          busy={busy}
          onReturn={() => setSheet('return')}
          onApprove={() =>
            void act(
              { op: 'decide', id, version: work.version, approve: true, note: '' },
              'Tasdiqlandi. Endi nashr qilishingiz mumkin.',
            )
          }
          onPublish={() => setSheet('publish')}
        />
      ) : preview && editable ? (
        <DraftView draft={draft} />
      ) : (
        <>
          <div className="course-tabs" role="tablist" aria-label={draft.title}>
            {tabs.map(([k, name]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                className={tab === k ? 'on' : ''}
                onClick={() => {
                  setTab(k);
                  setOpen('');
                }}
              >
                {name}
              </button>
            ))}
          </div>
          {tab === 'about' &&
            (editable ? (
              <About draft={draft} edit={w.edit} upload={upload} />
            ) : (
              <DraftView draft={draft} />
            ))}
          {tab === 'lessons' &&
            (!editable ? (
              <DraftView draft={draft} />
            ) : lesson ? (
              <>
                <Button variant="ghost" className="back-link" onClick={() => setOpen('')}>
                  <ArrowLeft size={16} />{' '}
                  {L('Barcha darslar', 'All lessons', 'Все уроки', 'editor.all-lessons.button')}
                </Button>
                <LessonEditor
                  key={lesson.id}
                  lesson={lesson}
                  disabled={false}
                  upload={upload}
                  trials={work.trials}
                  trialsFull={draft.lessons.filter((l) => l.trial).length >= LIMITS.trials}
                  onChange={(x) => setLessons(draft.lessons.map((l) => (l.id === x.id ? x : l)))}
                />
              </>
            ) : (
              <Lessons draft={draft} setLessons={setLessons} open={setOpen} problems={problems} />
            ))}
          {tab === 'results' && <Results id={id} />}
          {tab === 'history' && <History work={work} />}
          <Bottom
            work={work}
            admin={admin}
            busy={busy}
            onArchive={(on) =>
              void act(
                { op: 'archive', id, on },
                on ? 'Kurs arxivlandi.' : 'Kurs yana ochildi.',
                () => void refresh(),
              )
            }
            onRemove={async () => {
              if (
                !confirm(
                  L(
                    'Qoralama butunlay o‘chirilsinmi? Uni qaytarib bo‘lmaydi.',
                    'Delete the draft for good? This cannot be undone.',
                    'Удалить черновик навсегда? Отменить нельзя.',
                    'editor.delete-draft-for-good.message',
                  ),
                )
              )
                return;
              setBusy(true);
              try {
                await w.send(API, { op: 'remove', id });
                navigate('muharrir');
              } catch (e) {
                toast((e as Error).message);
                setBusy(false);
              }
            }}
          />
        </>
      )}
      {sheet === 'problems' && (
        <Sheet
          title={L(
            'Yana ozgina qoldi',
            'Almost there',
            'Осталось немного',
            'editor.almost-there.aria',
          )}
          closeLabel={L('Yopish', 'Close', 'Закрыть', 'editor.close-2.label')}
          onClose={() => setSheet('')}
        >
          <ul className="cx-problems">
            {problems.map((p, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => {
                    setSheet('');
                    setPreview(false);
                    setTab(p.lesson || p.code === 'lessons' ? 'lessons' : 'about');
                    setOpen(p.lesson || '');
                  }}
                >
                  {say(draft, p)} <ArrowRight size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
      {sheet === 'return' && (
        <ReturnSheet
          busy={busy}
          onClose={() => setSheet('')}
          onSend={(note) =>
            void act(
              { op: 'decide', id, version: work.version, approve: false, note },
              'Izoh bilan o‘qituvchiga qaytarildi.',
            )
          }
        />
      )}
      {sheet === 'publish' && (
        <PublishSheet
          work={work}
          busy={busy}
          onClose={() => setSheet('')}
          onPublish={(trial) =>
            void act(
              { op: 'publish', id, version: work.version, trial },
              'Kurs saytda.',
              () => void refresh(),
            )
          }
        />
      )}
    </div>
  );
}

function SaveMark({
  saving,
  retry,
  reload,
}: {
  saving: Saving;
  retry: () => void;
  reload: () => void;
}) {
  const L = useL();
  if (saving === 'failed')
    return (
      <Button size="sm" variant="outline" onClick={retry}>
        {L(
          'Saqlanmadi — qayta urinish',
          'Not saved — retry',
          'Не сохранено — повторить',
          'editor.not-saved-retry.button',
        )}
      </Button>
    );
  if (saving === 'stale')
    return (
      <Button size="sm" variant="outline" onClick={reload}>
        {L(
          'Boshqa oynada o‘zgargan — yangilash',
          'Changed in another tab — reload',
          'Изменено в другом окне — обновить',
          'editor.changed-in-another-tab.button',
        )}
      </Button>
    );
  return (
    <span className="cx-saved" role="status">
      {saving === 'saved' ? (
        <>
          <Check size={15} aria-hidden="true" />{' '}
          {L('Saqlandi', 'Saved', 'Сохранено', 'editor.saved.text')}
        </>
      ) : (
        L('Saqlanmoqda…', 'Saving…', 'Сохраняется…', 'editor.saving.text')
      )}
    </span>
  );
}

/** Hozir nima bo'layotgani va keyingi qadam — bitta gapda. */
function Notice({ work: w, admin }: { work: WorkView; admin: boolean }) {
  const L = useL();
  const note = w.versions[0]?.note;
  if (w.state === 'returned')
    return (
      <div className="cx-note is-warn" role="status">
        <b>
          {L(
            'Administrator tuzatishni so‘radi:',
            'The administrator asked for changes:',
            'Администратор просит исправить:',
            'editor.administrator-asked-for-changes.text',
          )}
        </b>
        <p>{note}</p>
      </div>
    );
  if (w.state === 'review' && !admin)
    return (
      <p className="cx-note" role="status">
        {L(
          'Administrator kursni ko‘rib chiqmoqda. Qaror chiqqach xabar keladi.',
          'The administrator is reviewing the course. You will be notified.',
          'Администратор проверяет курс. О решении придёт уведомление.',
          'editor.administrator-reviewing-course.text',
        )}
      </p>
    );
  if (w.state === 'approved' && !admin)
    return (
      <p className="cx-note is-good" role="status">
        {L(
          'Kurs tasdiqlandi. Administrator uni tez orada saytga chiqaradi.',
          'The course is approved. The administrator will publish it soon.',
          'Курс одобрен. Администратор скоро выпустит его на сайт.',
          'editor.course-approved-administrator-will.text',
        )}
      </p>
    );
  if (w.live && w.changed && w.mine && w.state === 'draft')
    return (
      <p className="cx-note" role="status">
        {L(
          'Saytda avvalgi nusxa turibdi. Yangi o‘zgarishlar tasdiqlangach chiqadi.',
          'The site still shows the previous version. New changes appear once approved.',
          'На сайте прежняя версия. Новые правки появятся после одобрения.',
          'editor.site-still-shows-previous.text',
        )}
      </p>
    );
  return null;
}

function About({
  draft,
  edit,
  upload,
}: {
  draft: WorkDraft;
  edit: (d: WorkDraft) => void;
  upload: Upload;
}) {
  const L = useL();
  const levels = useLevels();
  return (
    <div className="cx-block cx-form">
      <label>
        {L('Kurs nomi', 'Course title', 'Название курса', 'editor.course-title-2.label')}
        <input
          className="input"
          maxLength={LIMITS.title}
          value={draft.title}
          onChange={(e) => edit({ ...draft, title: e.target.value })}
        />
      </label>
      <label>
        {L(
          'Kurs haqida — nimani o‘rganadi va kim uchun',
          'About — what learners get and who it is for',
          'О курсе — чему научит и для кого',
          'editor.about-what-learners-get.label',
        )}
        <textarea
          className="input"
          rows={5}
          maxLength={LIMITS.about}
          value={draft.about}
          onChange={(e) => edit({ ...draft, about: e.target.value })}
        />
      </label>
      <div className="cx-two">
        <label>
          {L('Dars tili', 'Language', 'Язык курса', 'editor.language.label')}
          <select
            className="input"
            value={draft.lang}
            onChange={(e) => edit({ ...draft, lang: e.target.value as Lang })}
          >
            {(Object.keys(LANG_NAME) as Lang[]).map((k) => (
              <option key={k} value={k}>
                {LANG_NAME[k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {L('Daraja', 'Level', 'Уровень', 'editor.level.label')}
          <select
            className="input"
            value={draft.level}
            onChange={(e) => edit({ ...draft, level: e.target.value as WorkLevel })}
          >
            {(Object.keys(levels) as WorkLevel[]).map((k) => (
              <option key={k} value={k}>
                {levels[k]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="cx-cover-edit">
        <b>{L('Muqova', 'Cover', 'Обложка', 'editor.cover.text')}</b>
        {draft.cover && <img src={courseFile(draft.cover)} alt="" />}
        <div className="cx-actions">
          <FilePick
            accept="image/png,image/jpeg,image/webp"
            icon={<ImagePlus size={16} aria-hidden="true" />}
            label={
              draft.cover
                ? L(
                    'Muqovani almashtirish',
                    'Replace cover',
                    'Заменить обложку',
                    'editor.replace-cover.label',
                  )
                : L(
                    'Muqova yuklash',
                    'Upload a cover',
                    'Загрузить обложку',
                    'editor.upload-cover.label',
                  )
            }
            onPick={async (f) => {
              const x = await upload('cover', f);
              if (x) edit({ ...draft, cover: x.id });
            }}
          />
          {draft.cover && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => edit({ ...draft, cover: undefined })}
            >
              {L('Olib tashlash', 'Remove', 'Удалить', 'editor.remove-2.button')}
            </Button>
          )}
        </div>
        <p className="cx-hint">
          {L(
            'Eni bo‘yidan kattaroq rasm chiroyli chiqadi. Bo‘lmasa sayt o‘zi muqova chizadi.',
            'A landscape picture looks best. Without one the site draws a cover itself.',
            'Лучше горизонтальная картинка. Без неё сайт нарисует обложку сам.',
            'editor.landscape-picture-looks-best.text',
          )}
        </p>
      </div>
    </div>
  );
}

function Lessons({
  draft,
  setLessons,
  open,
  problems,
}: {
  draft: WorkDraft;
  setLessons: (l: WorkDraft['lessons']) => void;
  open: (id: string) => void;
  problems: Problem[];
}) {
  const L = useL();
  const list = draft.lessons;
  const bad = new Set(problems.map((p) => p.lesson));
  return (
    <div className="cx-block">
      {!list.length && (
        <p className="cx-hint">
          {L(
            'Birinchi darsni qo‘shing. Darsda matn, rasm, video, fayl va test bo‘lishi mumkin.',
            'Add the first lesson. It can hold text, pictures, a video, files and a quiz.',
            'Добавьте первый урок: текст, картинки, видео, файлы и тест.',
            'editor.add-first-lesson-it.text',
          )}
        </p>
      )}
      <ol className="cx-lesson-list">
        {list.map((l, i) => {
          const name =
            l.title ||
            L('Nomsiz dars', 'Untitled lesson', 'Урок без названия', 'editor.untitled-lesson.text');
          return (
            <li key={l.id}>
              <button type="button" className="cx-lesson-name" onClick={() => open(l.id)}>
                <span>{i + 1}.</span> <b>{name}</b>
                {l.trial && (
                  <Gift
                    size={15}
                    aria-label={L(
                      'Bepul sinov darsi',
                      'Free sample',
                      'Пробный урок',
                      'editor.free-sample.aria',
                    )}
                  />
                )}
                {bad.has(l.id) && (
                  <small>
                    {L('To‘ldirilmagan', 'Incomplete', 'Не заполнен', 'editor.incomplete.text')}
                  </small>
                )}
              </button>
              <Order
                i={i}
                count={list.length}
                name={name}
                disabled={false}
                onMove={(by) => setLessons(moved(list, i, by))}
              />
              <button
                type="button"
                className="cx-x"
                aria-label={L(
                  'O‘chirish: {name}',
                  'Delete: {name}',
                  'Удалить: {name}',
                  'editor.delete-2.aria',
                  { name },
                )}
                onClick={() => {
                  if (
                    confirm(
                      L(
                        '«{name}» o‘chirilsinmi?',
                        'Delete “{name}”?',
                        'Удалить «{name}»?',
                        'editor.delete.message',
                        { name },
                      ),
                    )
                  )
                    setLessons(list.filter((x) => x.id !== l.id));
                }}
              >
                <Trash2 size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ol>
      <Button
        type="button"
        variant="outline"
        disabled={list.length >= LIMITS.lessons}
        onClick={() => {
          const l = newLesson();
          setLessons([...list, l]);
          open(l.id);
        }}
      >
        <Plus size={16} aria-hidden="true" />{' '}
        {L('Dars qo‘shish', 'Add a lesson', 'Добавить урок', 'editor.add-lesson.button')}
      </Button>
    </div>
  );
}

function Results({ id }: { id: string }) {
  const L = useL();
  const { data, error, load, busy } = useAdminData<CourseStats>(
    API + '?stats=1&id=' + encodeURIComponent(id),
  );
  if (error) return <LoadFail detail={error.message} retry={() => void load()} busy={!!busy} />;
  if (!data) return <div className="skeleton cx-skeleton" />;
  const tiles: [string, number][] = [
    [L('Yozilgan', 'Enrolled', 'Записались', 'editor.enrolled.text'), data.learners],
    [L('Boshlagan', 'Started', 'Начали', 'editor.started.text'), data.started],
    [L('Tugatgan', 'Finished', 'Закончили', 'editor.finished.text'), data.finished],
  ];
  return (
    <div className="cx-results">
      <div className="cx-tiles">
        {tiles.map(([name, n]) => (
          <div key={name}>
            <b>{n}</b>
            <span>{name}</span>
          </div>
        ))}
        <div>
          <b>{data.stars.count ? data.stars.avg : '—'}</b>
          <span>
            {L(
              'Baho ({n} ta fikr)',
              'Rating ({n} reviews)',
              'Оценка (отзывов: {n})',
              'editor.rating-reviews.text',
              { n: data.stars.count },
            )}
          </span>
        </div>
      </div>
      <p className="cx-hint">
        <Users size={15} aria-hidden="true" />{' '}
        {L(
          'Bu yerda faqat sonlar bor. Ism va baholar — «Ballar» bo‘limida, sizga biriktirilgan guruhlar uchun.',
          'Only totals are shown here. Names and marks are in “Points”, for the groups assigned to you.',
          'Здесь только числа. Имена и оценки — в разделе «Баллы», для закреплённых за вами групп.',
          'editor.only-totals-shown-here.text',
        )}
      </p>
      <div className="cx-table">
        <table>
          <thead>
            <tr>
              <th scope="col">{L('Dars', 'Lesson', 'Урок', 'editor.lesson.label')}</th>
              <th scope="col">{L('O‘qigan', 'Read', 'Прочитали', 'editor.read.label')}</th>
              <th scope="col">
                {L('Test ishlagan', 'Took quiz', 'Прошли тест', 'editor.took-quiz.label')}
              </th>
              <th scope="col">{L('Testdan o‘tgan', 'Passed', 'Сдали', 'editor.passed.label')}</th>
            </tr>
          </thead>
          <tbody>
            {data.lessons.map((l, i) => (
              <tr key={l.id}>
                <th scope="row">
                  {i + 1}. {l.title}
                </th>
                <td>{l.read}</td>
                <td>{l.tried}</td>
                <td>{l.passed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!!data.reviews.length && (
        <section className="cx-reviews">
          <h2>{L('Fikrlar', 'Reviews', 'Отзывы', 'editor.reviews.title')}</h2>
          <ul>
            {data.reviews.map((r, i) => (
              <li key={i}>
                <Stars value={r.stars} /> <small>{stamp(r.at)}</small>
                {r.text && <p>{r.text}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function History({ work }: { work: WorkView }) {
  const L = useL();
  const names: Record<VersionState, string> = {
    review: L('Ko‘rib chiqilmoqda', 'Under review', 'На проверке', 'editor.under-review-2.text'),
    withdrawn: L('Qaytarib olingan', 'Taken back', 'Отозвана', 'editor.taken-back.text'),
    returned: L('Tuzatishga qaytarilgan', 'Returned', 'Возвращена', 'editor.returned.text'),
    approved: L('Tasdiqlangan', 'Approved', 'Одобрена', 'editor.approved-2.text'),
    live: L('Hozir saytda', 'On the site now', 'Сейчас на сайте', 'editor.on-site-now.text'),
    replaced: L(
      'Avval saytda bo‘lgan',
      'Was on the site',
      'Была на сайте',
      'editor.was-on-site.text',
    ),
  };
  return (
    <ul className="cx-history">
      {work.versions.map((v) => (
        <li key={v.version}>
          <b>
            {L('{n}-nusxa', 'Version {n}', 'Версия {n}', 'editor.version.text', { n: v.version })} ·{' '}
            {names[v.state]}
          </b>
          <small>
            {L('Yuborilgan: {at}', 'Sent: {at}', 'Отправлена: {at}', 'editor.sent.text', {
              at: stamp(v.at),
            })}
            {v.publishedAt
              ? ' · ' +
                L(
                  'Nashr: {at}',
                  'Published: {at}',
                  'Опубликована: {at}',
                  'editor.published-2.text',
                  {
                    at: stamp(v.publishedAt),
                  },
                )
              : ''}
          </small>
          {v.note && <p>{v.note}</p>}
        </li>
      ))}
    </ul>
  );
}

function Bottom({
  work: w,
  admin,
  busy,
  onArchive,
  onRemove,
}: {
  work: WorkView;
  admin: boolean;
  busy: boolean;
  onArchive: (on: boolean) => void;
  onRemove: () => void;
}) {
  const L = useL();
  const removable = w.mine && !w.live && w.state !== 'review' && w.state !== 'approved';
  if (!w.live && !removable) return null;
  return (
    <footer className="cx-bottom">
      {!!w.live && (
        <Button variant="outline" onClick={() => navigate('course/' + w.id)}>
          <BookOpen size={16} aria-hidden="true" />{' '}
          {L(
            'Saytdagi sahifasi',
            'Open on the site',
            'Страница на сайте',
            'editor.open-on-site.button',
          )}
        </Button>
      )}
      {admin && !!w.live && (
        <>
          <Button variant="outline" onClick={() => navigate('admin/courseAccess')}>
            Narx va ruxsatlar
          </Button>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() => {
              if (
                w.archived ||
                confirm(
                  'Kurs arxivlansinmi? Ro‘yxatdan chiqadi, yangi o‘quvchi va xaridor qabul qilmaydi. O‘qiyotgan va sotib olganlar davom etadi.',
                )
              )
                onArchive(!w.archived);
            }}
          >
            {w.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
            {w.archived ? 'Arxivdan chiqarish' : 'Arxivlash'}
          </Button>
        </>
      )}
      {removable && (
        <Button variant="ghost" disabled={busy} onClick={onRemove}>
          <Trash2 size={16} aria-hidden="true" />{' '}
          {L(
            'Qoralamani o‘chirish',
            'Delete draft',
            'Удалить черновик',
            'editor.delete-draft.button',
          )}
        </Button>
      )}
    </footer>
  );
}

/* ---------- administrator: ko'rik va nashr ---------- */
type Opened = { version: number; state: VersionState; draft: WorkDraft };
function Review({
  work: w,
  busy,
  onReturn,
  onApprove,
  onPublish,
}: {
  work: WorkView;
  busy: boolean;
  onReturn: () => void;
  onApprove: () => void;
  onPublish: () => void;
}) {
  const at = (v: number) => `${API}?id=${encodeURIComponent(w.id)}&version=${v}`;
  const now = useAdminData<Opened>(at(w.version || 1));
  const send = useSend();
  const [live, setLive] = useState<WorkDraft | null>(null);
  useEffect(() => {
    if (!w.live) return;
    let on = true;
    send<Opened>(at(w.live))
      .then((v) => on && setLive(v.draft))
      .catch(() => {});
    return () => {
      on = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w.id, w.live, send]);
  if (now.error)
    return <LoadFail detail={now.error.message} retry={() => void now.load()} busy={!!now.busy} />;
  if (!now.data) return <div className="skeleton cx-skeleton" />;
  return (
    <>
      <div className="cx-decide">
        <p>
          {w.state === 'review'
            ? `${w.version}-nusxa ko‘rikka yuborilgan. Darslarni ochib ko‘ring va qaror qiling.`
            : `${w.version}-nusxa tasdiqlangan. Nashr qilinsa saytda ${w.live ? 'avvalgisining o‘rnini egallaydi' : 'paydo bo‘ladi'}.`}
        </p>
        <div className="cx-actions">
          {w.state === 'review' ? (
            <>
              <Button disabled={busy} onClick={onApprove}>
                <Check size={17} aria-hidden="true" /> Tasdiqlash
              </Button>
              <Button variant="outline" disabled={busy} onClick={onReturn}>
                <Undo2 size={17} aria-hidden="true" /> Izoh bilan qaytarish
              </Button>
            </>
          ) : (
            <Button disabled={busy} onClick={onPublish}>
              Saytga chiqarish
            </Button>
          )}
        </div>
      </div>
      <DraftView draft={now.data.draft} live={live} />
    </>
  );
}
function ReturnSheet({
  busy,
  onClose,
  onSend,
}: {
  busy: boolean;
  onClose: () => void;
  onSend: (note: string) => void;
}) {
  const [note, setNote] = useState('');
  return (
    <Sheet title="Tuzatishga qaytarish" onClose={onClose}>
      <form
        className="cx-form"
        onSubmit={(e) => {
          e.preventDefault();
          onSend(note);
        }}
      >
        <label>
          Nimani tuzatish kerak? O‘qituvchi shu yozuvni o‘qiydi.
          <textarea
            className="input"
            rows={5}
            maxLength={1000}
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        <Button type="submit" disabled={busy || note.trim().length < 5}>
          Qaytarish
        </Button>
      </form>
    </Sheet>
  );
}
function PublishSheet({
  work: w,
  busy,
  onClose,
  onPublish,
}: {
  work: WorkView;
  busy: boolean;
  onClose: () => void;
  onPublish: (trial: Record<string, string[]>) => void;
}) {
  const lessons = useMemo(() => w.draft.lessons.filter((l) => l.trial), [w.draft]);
  const [pick, setPick] = useState<Record<string, string[]>>({});
  const flip = (lesson: string, file: string) =>
    setPick((p) => ({
      ...p,
      [lesson]: p[lesson].includes(file)
        ? p[lesson].filter((x) => x !== file)
        : [...p[lesson], file],
    }));
  return (
    <Sheet title="Saytga chiqarish" onClose={onClose}>
      <div className="cx-form">
        <p>
          «{w.draft.title}» — {w.draft.lessons.length} ta dars.{' '}
          {w.live && 'O‘quvchilarning natijalari va xaridlari saqlanadi.'}
        </p>
        <p className="cx-note">
          <b>
            {w.price?.paid ? 'Pullik kurs: ' + (w.price.text || 'narxi yozilmagan') : 'Bepul kurs'}
          </b>
          <br />
          <a href="#admin/courseAccess">Narxni o‘zgartirish</a> — nashrdan oldin qo‘yib oling.
        </p>
        {w.trials && lessons.length > 0 && (
          <fieldset className="cx-trials">
            <legend>Bepul sinov darsi</legend>
            <p className="cx-hint">
              Belgilangan darsning matni va rasmlarini hamma o‘qiydi. Ilovalardan faqat siz
              belgilaganlari ochiladi; testi yopiq qoladi.
            </p>
            {lessons.map((l) => {
              const on = !!pick[l.id];
              return (
                <div key={l.id}>
                  <label className="cx-check">
                    <input
                      type="checkbox"
                      checked={on}
                      onChange={() =>
                        setPick((p) => {
                          const { [l.id]: had, ...rest } = p;
                          return had ? rest : { ...p, [l.id]: [] };
                        })
                      }
                    />
                    <b>{l.title}</b>
                  </label>
                  {on &&
                    [
                      ...(l.video?.youtube || l.video?.file
                        ? [{ id: 'video', name: 'Dars videosi' }]
                        : []),
                      ...l.files,
                    ].map((f) => (
                      <label key={f.id} className="cx-check is-sub">
                        <input
                          type="checkbox"
                          checked={pick[l.id].includes(f.id)}
                          onChange={() => flip(l.id, f.id)}
                        />
                        <span>{f.name}</span>
                      </label>
                    ))}
                </div>
              );
            })}
          </fieldset>
        )}
        <Button disabled={busy} onClick={() => onPublish(pick)}>
          Saytga chiqarish
        </Button>
      </div>
    </Sheet>
  );
}
