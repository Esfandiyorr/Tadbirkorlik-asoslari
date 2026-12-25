'use client';
import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  FileText,
  Gift,
  Heading,
  ImagePlus,
  List,
  Paperclip,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import { Button } from '../ui/button';
import { fileSize, useL } from './parts';
import { QuizEditor } from './quiz-editor';
import {
  LIMITS,
  courseFile,
  newId,
  type WorkFile,
  type WorkLesson,
  type WorkPage,
} from '@/lib/courses/draft';
import { parseYouTube, ytWatch } from '@/lib/youtube';

/* ✍️ 16: bitta darsni tahrirlash. Fayl yuklanishi bilan qoralamaga qo'shiladi; saqlashni tashqi oyna bajaradi. */
export type Upload = (
  kind: 'cover' | 'image' | 'file' | 'video',
  file: File,
) => Promise<WorkFile | null>;

/** Ro'yxatdagi elementni surish. */
export const moved = <T,>(list: T[], i: number, by: number): T[] => {
  const out = [...list],
    [x] = out.splice(i, 1);
  out.splice(i + by, 0, x);
  return out;
};
export function Order({
  i,
  count,
  name,
  onMove,
  disabled,
}: {
  i: number;
  count: number;
  name: string;
  onMove: (by: number) => void;
  disabled: boolean;
}) {
  const L = useL();
  const up = L('Yuqoriga: {name}', 'Move up: {name}', 'Вверх: {name}', 'editor.move-up.text', {
      name,
    }),
    down = L('Pastga: {name}', 'Move down: {name}', 'Вниз: {name}', 'editor.move-down.text', {
      name,
    });
  return (
    <span className="cx-order">
      <button type="button" aria-label={up} disabled={disabled || !i} onClick={() => onMove(-1)}>
        <ArrowUp size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        aria-label={down}
        disabled={disabled || i >= count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDown size={16} aria-hidden="true" />
      </button>
    </span>
  );
}

/** Fayl tanlash tugmasi: yuklanayotganda qayta bosib bo'lmaydi. */
export function FilePick({
  accept,
  label,
  icon,
  onPick,
  disabled,
}: {
  accept: string;
  label: string;
  icon: React.ReactNode;
  onPick: (f: File) => Promise<unknown>;
  disabled?: boolean;
}) {
  const L = useL();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="outline"
        disabled={disabled || busy}
        onClick={() => input.current?.click()}
      >
        {icon}{' '}
        {busy ? L('Yuklanmoqda…', 'Uploading…', 'Загрузка…', 'editor.uploading.button') : label}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        accept={accept}
        aria-label={label}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setBusy(true);
          await onPick(f).finally(() => setBusy(false));
        }}
      />
    </>
  );
}

function PageEditor({
  page,
  n,
  count,
  onChange,
  onMove,
  onRemove,
  upload,
  disabled,
}: {
  page: WorkPage;
  n: number;
  count: number;
  onChange: (p: WorkPage) => void;
  onMove: (by: number) => void;
  onRemove: () => void;
  upload: Upload;
  disabled: boolean;
}) {
  const L = useL();
  const area = useRef<HTMLTextAreaElement>(null);
  /** Belgilangan matnga oddiy belgi qo'yish: foydalanuvchi belgilarni eslab o'tirmaydi. */
  const mark = (kind: 'head' | 'bold' | 'list') => {
    const t = area.current;
    if (!t) return;
    const a = t.selectionStart,
      b = t.selectionEnd,
      v = page.body;
    let next: string, from: number, to: number;
    if (kind === 'bold') {
      const word =
        v.slice(a, b) || L('qalin matn', 'bold text', 'жирный текст', 'editor.bold-text.text');
      next = v.slice(0, a) + '**' + word + '**' + v.slice(b);
      from = a + 2;
      to = from + word.length;
    } else {
      const start = v.lastIndexOf('\n', a - 1) + 1,
        sign = kind === 'head' ? '# ' : '- ',
        lines = v.slice(start, b).split('\n');
      const body = lines.map((l) => (l.startsWith(sign) ? l : sign + l)).join('\n');
      next = v.slice(0, start) + body + v.slice(b);
      from = to = start + body.length;
    }
    onChange({ ...page, body: next.slice(0, LIMITS.body) });
    requestAnimationFrame(() => {
      t.focus();
      t.setSelectionRange(from, to);
    });
  };
  const name = L('{n}-sahifa', 'Page {n}', 'Страница {n}', 'editor.page.text', { n });
  return (
    <li className="cx-page-edit">
      <div className="cx-block-head">
        <b>{name}</b>
        <Order i={n - 1} count={count} name={name} onMove={onMove} disabled={disabled} />
        <button
          type="button"
          className="cx-x"
          disabled={disabled || count < 2}
          aria-label={L(
            'O‘chirish: {name}',
            'Delete: {name}',
            'Удалить: {name}',
            'editor.delete.aria',
            { name },
          )}
          onClick={() => {
            if (
              (!page.body.trim() && !page.image) ||
              confirm(
                L(
                  'Sahifa o‘chirilsinmi?',
                  'Delete this page?',
                  'Удалить страницу?',
                  'editor.delete-this-page.message',
                ),
              )
            )
              onRemove();
          }}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
      <label>
        {L(
          'Sarlavha (ixtiyoriy)',
          'Heading (optional)',
          'Заголовок (необязательно)',
          'editor.heading-optional.label',
        )}
        <input
          className="input"
          maxLength={LIMITS.title}
          disabled={disabled}
          value={page.title}
          onChange={(e) => onChange({ ...page, title: e.target.value })}
        />
      </label>
      <div className="cx-text-edit">
        <div
          className="cx-marks"
          role="toolbar"
          aria-label={L(
            'Matnni bezash',
            'Text formatting',
            'Оформление текста',
            'editor.text-formatting.aria',
          )}
        >
          {(
            [
              ['head', Heading, L('Sarlavha', 'Heading', 'Заголовок', 'editor.heading.text')],
              ['bold', Bold, L('Qalin', 'Bold', 'Жирный', 'editor.bold.text')],
              ['list', List, L('Ro‘yxat', 'List', 'Список', 'editor.list.text')],
            ] as const
          ).map(([kind, Icon, label]) => (
            <button key={kind} type="button" disabled={disabled} onClick={() => mark(kind)}>
              <Icon size={15} aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
        <textarea
          ref={area}
          className="input"
          aria-label={L(
            '{n}-sahifa matni',
            'Page {n} text',
            'Текст страницы {n}',
            'editor.page-text.aria',
            { n },
          )}
          rows={8}
          maxLength={LIMITS.body}
          disabled={disabled}
          value={page.body}
          onChange={(e) => onChange({ ...page, body: e.target.value })}
        />
      </div>
      <div className="cx-picture-edit">
        {page.image && <img src={courseFile(page.image)} alt="" loading="lazy" />}
        <FilePick
          accept="image/png,image/jpeg,image/webp"
          icon={<ImagePlus size={16} aria-hidden="true" />}
          label={
            page.image
              ? L(
                  'Rasmni almashtirish',
                  'Replace picture',
                  'Заменить картинку',
                  'editor.replace-picture.label',
                )
              : L('Rasm qo‘shish', 'Add a picture', 'Добавить картинку', 'editor.add-picture.label')
          }
          disabled={disabled}
          onPick={async (f) => {
            const x = await upload('image', f);
            if (x) onChange({ ...page, image: x.id });
          }}
        />
        {page.image && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChange({ ...page, image: undefined })}
          >
            {L(
              'Rasmni olib tashlash',
              'Remove picture',
              'Убрать картинку',
              'editor.remove-picture.button',
            )}
          </Button>
        )}
      </div>
    </li>
  );
}

function VideoEditor({
  lesson,
  onChange,
  upload,
  disabled,
}: {
  lesson: WorkLesson;
  onChange: (l: WorkLesson) => void;
  upload: Upload;
  disabled: boolean;
}) {
  const L = useL();
  const v = lesson.video;
  const [link, setLink] = useState(v?.youtube ? ytWatch(v.youtube, v.start || 0) : ''),
    [bad, setBad] = useState(false);
  return (
    <div className="cx-block">
      <h3>{L('Video', 'Video', 'Видео', 'editor.video.title')}</h3>
      {v?.file ? (
        <div className="cx-file-row">
          <Video size={18} aria-hidden="true" />
          <span>
            <b>{v.file.name}</b> <small>{fileSize(v.file.size)}</small>
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChange({ ...lesson, video: undefined })}
          >
            {L('Olib tashlash', 'Remove', 'Удалить', 'editor.remove.button')}
          </Button>
        </div>
      ) : (
        <>
          <label>
            {L(
              'YouTube havolasi',
              'YouTube link',
              'Ссылка на YouTube',
              'editor.youtube-link.label',
            )}
            <input
              className="input"
              type="url"
              inputMode="url"
              placeholder="https://youtu.be/…"
              disabled={disabled}
              value={link}
              aria-invalid={bad}
              onChange={(e) => {
                const text = e.target.value.trim(),
                  hit = text ? parseYouTube(text) : null;
                setLink(e.target.value);
                setBad(!!text && !hit);
                onChange({
                  ...lesson,
                  video: hit ? { youtube: hit.id, ...(hit.s ? { start: hit.s } : {}) } : undefined,
                });
              }}
            />
          </label>
          {bad && (
            <p className="form-error" role="alert">
              {L(
                'Bu YouTube videosining havolasi emas.',
                'This is not a YouTube video link.',
                'Это не ссылка на видео YouTube.',
                'editor.this-not-youtube-video.text',
              )}
            </p>
          )}
          {!v?.youtube && (
            <FilePick
              accept="video/mp4"
              icon={<Video size={16} aria-hidden="true" />}
              label={L(
                'MP4 yuklash (20 MB gacha)',
                'Upload MP4 (up to 20 MB)',
                'Загрузить MP4 (до 20 МБ)',
                'editor.upload-mp4-up-20.label',
              )}
              disabled={disabled}
              onPick={async (f) => {
                const x = await upload('video', f);
                if (x) onChange({ ...lesson, video: { file: x } });
              }}
            />
          )}
          <p className="cx-hint">
            {L(
              'Pullik kursda MP4 yuklagan ma’qul: YouTube havolasini ochgan odam uni boshqalarga ham bera oladi.',
              'For a paid course MP4 is safer: anyone who opens a YouTube link can pass it on.',
              'Для платного курса лучше MP4: ссылку YouTube можно передать другим.',
              'editor.for-paid-course-mp4.text',
            )}
          </p>
        </>
      )}
    </div>
  );
}

export function LessonEditor({
  lesson,
  onChange,
  upload,
  trials,
  trialsFull,
  disabled,
}: {
  lesson: WorkLesson;
  onChange: (l: WorkLesson) => void;
  upload: Upload;
  /** bepul sinov darslari bo'limi yoqilgan */
  trials: boolean;
  trialsFull: boolean;
  disabled: boolean;
}) {
  const L = useL();
  const set = (v: Partial<WorkLesson>) => onChange({ ...lesson, ...v });
  const pages = lesson.pages;
  return (
    <div className="cx-lesson-edit">
      <div className="cx-block">
        <label>
          {L('Dars nomi', 'Lesson title', 'Название урока', 'editor.lesson-title.label')}
          <input
            className="input"
            maxLength={LIMITS.title}
            disabled={disabled}
            value={lesson.title}
            onChange={(e) => set({ title: e.target.value })}
          />
        </label>
        <div className="cx-two">
          <label>
            {L(
              'Qisqacha (ixtiyoriy)',
              'Short summary (optional)',
              'Кратко (необязательно)',
              'editor.short-summary-optional.label',
            )}
            <input
              className="input"
              maxLength={500}
              disabled={disabled}
              value={lesson.about}
              onChange={(e) => set({ about: e.target.value })}
            />
          </label>
          <label>
            {L(
              'O‘qish vaqti, daqiqa',
              'Reading time, min',
              'Время чтения, мин',
              'editor.reading-time-min.label',
            )}
            <input
              className="input"
              type="number"
              inputMode="numeric"
              min={1}
              max={LIMITS.minutes}
              disabled={disabled}
              value={lesson.minutes}
              onChange={(e) =>
                set({
                  minutes: Math.max(1, Math.min(LIMITS.minutes, Math.round(+e.target.value) || 1)),
                })
              }
            />
          </label>
        </div>
      </div>
      <div className="cx-block">
        <h3>{L('Dars matni', 'Lesson text', 'Текст урока', 'editor.lesson-text.title')}</h3>
        <ol className="cx-pages">
          {pages.map((p, i) => (
            <PageEditor
              key={p.id}
              page={p}
              n={i + 1}
              count={pages.length}
              disabled={disabled}
              upload={upload}
              onChange={(x) => set({ pages: pages.map((y) => (y.id === p.id ? x : y)) })}
              onMove={(by) => set({ pages: moved(pages, i, by) })}
              onRemove={() => set({ pages: pages.filter((y) => y.id !== p.id) })}
            />
          ))}
        </ol>
        <Button
          type="button"
          variant="outline"
          disabled={disabled || pages.length >= LIMITS.pages}
          onClick={() => set({ pages: [...pages, { id: newId(), title: '', body: '' }] })}
        >
          <Plus size={16} aria-hidden="true" />{' '}
          {L('Sahifa qo‘shish', 'Add a page', 'Добавить страницу', 'editor.add-page.button')}
        </Button>
      </div>
      <VideoEditor
        key={lesson.id}
        lesson={lesson}
        onChange={onChange}
        upload={upload}
        disabled={disabled}
      />
      <div className="cx-block">
        <h3>{L('Fayllar', 'Files', 'Файлы', 'editor.files.title')}</h3>
        {lesson.files.map((f) => (
          <div className="cx-file-row" key={f.id}>
            <FileText size={18} aria-hidden="true" />
            <span>
              <a href={courseFile(f.id)} target="_blank" rel="noopener">
                {f.name}
              </a>{' '}
              <small>{fileSize(f.size)}</small>
            </span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              aria-label={L(
                'Olib tashlash: {name}',
                'Remove: {name}',
                'Удалить: {name}',
                'editor.remove.aria',
                {
                  name: f.name,
                },
              )}
              onClick={() => set({ files: lesson.files.filter((x) => x.id !== f.id) })}
            >
              <Trash2 size={15} aria-hidden="true" />
            </Button>
          </div>
        ))}
        <FilePick
          accept=".pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg,.webp"
          icon={<Paperclip size={16} aria-hidden="true" />}
          label={L('Fayl qo‘shish', 'Add a file', 'Добавить файл', 'editor.add-file.label')}
          disabled={disabled || lesson.files.length >= LIMITS.files}
          onPick={async (f) => {
            const x = await upload('file', f);
            if (x) set({ files: [...lesson.files, x] });
          }}
        />
        <p className="cx-hint">
          {L(
            'PDF, Word, PowerPoint, Excel yoki rasm, 20 MB gacha.',
            'PDF, Word, PowerPoint, Excel or a picture, up to 20 MB.',
            'PDF, Word, PowerPoint, Excel или картинка, до 20 МБ.',
            'editor.pdf-word-powerpoint-excel.text',
          )}
        </p>
      </div>
      <QuizEditor quiz={lesson.quiz} disabled={disabled} onChange={(quiz) => set({ quiz })} />
      {trials && (
        <div className="cx-block">
          <label className="cx-check">
            <input
              type="checkbox"
              disabled={disabled || (!lesson.trial && trialsFull)}
              checked={!!lesson.trial}
              onChange={(e) => set({ trial: e.target.checked || undefined })}
            />
            <span>
              <b>
                <Gift size={16} aria-hidden="true" />{' '}
                {L(
                  'Bepul sinov darsi',
                  'Free sample lesson',
                  'Бесплатный пробный урок',
                  'editor.free-sample-lesson.label',
                )}
              </b>
              <small>
                {L(
                  'Pullik kursda bu darsni hamma sotib olmasdan o‘qiydi. Ko‘pi bilan {n} ta; qaysi ilovalar ochilishini administrator tasdiqlaydi.',
                  'In a paid course anyone can read this lesson without buying. Up to {n}; the administrator approves which attachments open.',
                  'В платном курсе этот урок можно прочитать без покупки. Не больше {n}; какие вложения открыть, подтверждает администратор.',
                  'editor.in-paid-course-anyone.text',
                  { n: LIMITS.trials },
                )}
              </small>
            </span>
          </label>
        </div>
      )}
    </div>
  );
}
