'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Copy,
  FileUp,
  Pencil,
  Play,
  Plus,
  Share2,
  Target,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import { rt, type ArenaMe } from '../arena-online';
import {
  COURSE_TOPICS,
  courseQuestions,
  parseQuestions,
  questionsText,
  TOPIC_NAMES,
  type MCQ,
} from '@/lib/edu/material';
import { docxText } from '@/lib/edu/docx';
import {
  createRoom,
  hostLoad,
  hostSave,
  playerId,
  putWithClock,
  roomPath,
  usePoll,
  useBase,
  SV,
  closeRoom,
  type RoomMeta,
} from './room';
import {
  decodeShare,
  downloadCsv,
  encodeShare,
  fmtTime,
  load,
  recordResult,
  save,
  ShareBox,
  shuffle,
  siteUrl,
  uid,
  useL,
} from './ui';
import { InvitePeers } from './invite';

/* ⚡ Jonli test: talaba (yoki o'qituvchi) o'z savollaridan test tuzadi, xona ochadi va kursdoshlarini PIN, havola, QR
   yoki onlayn ro'yxatdan taklif qiladi. Hisobsiz ham qo'shilish mumkin (faqat ism). Ball — tezlik + ketma-ketlik
   bonusi (kunlik jonli test bilan bir xil qoida); reytingga qo'shilmaydi — bu mashq. */

export type MyQuiz = {
  id: string;
  title: string;
  sec: number;
  qs: MCQ[];
  at: number;
  /** final raund — oxirgi savol ikki barobar */ final?: boolean;
};
const KEY = 'sq-edu-quizzes';
export const SHAPES = ['▲', '◆', '●', '■', '★', '⬟'];
const SECS = [10, 15, 20, 30, 45, 60, 90];
const ALL_SAME = (a: number[], b: number[]) =>
  a.length === b.length && [...a].sort().every((x, i) => x === [...b].sort()[i]);

export function myQuizzes() {
  return load<MyQuiz[]>(KEY, []);
}
function saveQuizzes(qs: MyQuiz[]) {
  save(KEY, qs.slice(0, 60));
}
export function quizPoints(dtMs: number, secMs: number, streak: number) {
  const base = Math.round(1000 * (1 - Math.max(0, Math.min(secMs, dtMs)) / secMs / 2));
  return base + Math.min(500, Math.max(0, streak - 1) * 100);
}

/* ================= 📝 Test tuzish va «Mening testlarim» ================= */

export function QuizHub({ me, share }: { me: ArenaMe | null; share?: string }) {
  const { lang, toast, data, legacy, setLogin } = useApp();
  const L = useL();
  const base = useBase();
  const [list, setList] = useState<MyQuiz[]>([]);
  const [edit, setEdit] = useState<MyQuiz | null>(null);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState('');
  const [shareFor, setShareFor] = useState<{ id: string; url: string } | null>(null);
  useEffect(() => setList(myQuizzes()), []);
  // ulashilgan test havolasi: #arena/jonli~<ma'lumot>
  useEffect(() => {
    if (!share) return;
    void decodeShare<MyQuiz>(share).then((q) => {
      if (!q?.qs?.length)
        return toast(L('Havola buzilgan', 'The link is broken', 'Ссылка повреждена'));
      const copy = { ...q, id: uid(8), at: Date.now() };
      const next = [copy, ...myQuizzes()];
      saveQuizzes(next);
      setList(next);
      toast(
        '📥 ' +
          L('Test «Mening testlarim»ga qo‘shildi', 'Quiz added to My quizzes', 'Тест добавлен'),
      );
      history.replaceState(history.state, '', '#arena/jonli');
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [share]);
  const persist = (q: MyQuiz) => {
    const next = [q, ...myQuizzes().filter((x) => x.id !== q.id)];
    saveQuizzes(next);
    setList(next);
  };
  const remove = (id: string) => {
    const next = myQuizzes().filter((x) => x.id !== id);
    saveQuizzes(next);
    setList(next);
  };
  async function host(q: MyQuiz, teams: string[] = []) {
    if (!me) {
      if (data?.mode === 'demo') navigate('login');
      else setLogin(true);
      return;
    }
    if (!base)
      return toast(
        L(
          'Jonli xona hozir ishlamayapti',
          'Live rooms are unavailable',
          'Живые комнаты недоступны',
        ),
      );
    setBusy(q.id);
    try {
      const { pin } = await createRoom(
        base,
        {
          k: 'quiz',
          t: q.title,
          h: me.id,
          hn: (me.name + ' ' + me.surname).trim(),
          ...(teams.length ? { teams } : {}),
        },
        { ph: 'lobby', n: q.qs.length },
      );
      hostSave(pin, { quiz: q, i: -1, tot: {}, st: {}, cor: {} });
      navigate('arena/h/quiz/' + pin);
    } catch {
      toast(
        L(
          'Xona ochilmadi — internetni tekshiring',
          'Could not open a room',
          'Комната не открылась',
        ),
      );
    } finally {
      setBusy('');
    }
  }
  if (edit)
    return (
      <QuizEditor
        quiz={edit}
        onCancel={() => setEdit(null)}
        onSave={(q) => {
          persist(q);
          setEdit(null);
          toast('💾 ' + L('Saqlandi', 'Saved', 'Сохранено'));
        }}
      />
    );
  const signedIn = !!data?.user || !!legacy;
  return (
    <div className="edu-quizhub">
      <div className="edu-quizhub-top">
        <a className="edu-daily" href="#arena/play/live">
          <span aria-hidden="true">⚡</span>
          <span>
            <b>{L('Kunlik jonli test', 'Daily live quiz', 'Ежедневный живой тест')}</b>
            <small>
              {L(
                'O‘qituvchi o‘tkazadigan test — g‘oliblar reytingga ball oladi',
                'Run by the teacher — winners get ranking points',
                'Проводит преподаватель — победители получают баллы',
              )}
            </small>
          </span>
        </a>
        <form
          className="edu-pin big"
          onSubmit={(e) => {
            e.preventDefault();
            if (/^\d{6}$/.test(pin)) navigate('arena/j/' + pin);
          }}
        >
          <input
            inputMode="numeric"
            maxLength={6}
            placeholder={L('O‘yin PIN-kodi', 'Game PIN', 'PIN-код игры')}
            aria-label={L('O‘yin PIN-kodi', 'Game PIN', 'PIN-код игры')}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" disabled={pin.length !== 6}>
            {L('Kirish', 'Join', 'Войти')}
          </button>
        </form>
      </div>
      <section className="panel edu-mine">
        <div className="section-heading">
          <h2>📝 {L('Mening testlarim', 'My quizzes', 'Мои тесты')}</h2>
          <div className="edu-row">
            <Button
              onClick={() => setEdit({ id: uid(8), title: '', sec: 20, qs: [], at: Date.now() })}
            >
              <Plus size={16} /> {L('Yangi test', 'New quiz', 'Новый тест')}
            </Button>
          </div>
        </div>
        <p className="edu-hint">
          {L(
            'Savollarni o‘zingiz yozing, Word (.docx) yoki matn faylidan yuklang yoki kurs savollaridan tanlang. Testlar shu brauzerda saqlanadi; «Ulashish» havolasi bilan kursdoshingiz ham o‘z ro‘yxatiga qo‘sha oladi.',
            'Write questions yourself, load a Word (.docx) or text file, or pick from the course bank. Quizzes are saved in this browser; a “Share” link lets classmates add them too.',
            'Пишите вопросы сами, загрузите Word (.docx) или текст, или выберите из банка курса. Тесты хранятся в этом браузере; ссылкой «Поделиться» их могут добавить однокурсники.',
          )}
        </p>
        {!list.length ? (
          <div className="edu-empty small">
            <span aria-hidden="true">🗒️</span>
            <b>{L('Hali test yo‘q', 'No quizzes yet', 'Тестов пока нет')}</b>
            <small>
              {L(
                '«Yangi test» ni bosing — 1 daqiqada tayyor.',
                'Press “New quiz” — ready in a minute.',
                'Нажмите «Новый тест».',
              )}
            </small>
          </div>
        ) : (
          <ul className="edu-quizlist">
            {list.map((q) => (
              <li key={q.id}>
                <div className="edu-quizlist-info">
                  <b>{q.title || L('Nomsiz test', 'Untitled quiz', 'Без названия')}</b>
                  <small>
                    {q.qs.length} {L('ta savol', 'questions', 'вопросов')} · {q.sec}{' '}
                    {L('soniya', 's', 'сек')}
                  </small>
                </div>
                <div className="edu-row">
                  <Button
                    size="sm"
                    disabled={!q.qs.length || busy === q.id}
                    onClick={() => void host(q)}
                  >
                    <Play size={15} />{' '}
                    {busy === q.id ? '…' : L('Jonli o‘tkazish', 'Host live', 'Провести')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!q.qs.length || busy === q.id}
                    onClick={() => void host(q, ['Qizillar', 'Ko‘klar'])}
                    title={L('2 jamoa bilan', 'With 2 teams', 'Две команды')}
                  >
                    <Users size={15} /> {L('Jamoaviy', 'Teams', 'Команды')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!q.qs.length}
                    onClick={() => navigate('arena/jonli/mashq/' + q.id)}
                  >
                    <Target size={15} /> {L('Mashq', 'Practise', 'Тренировка')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEdit(q)}
                    aria-label={L('Tahrirlash', 'Edit', 'Изменить')}
                  >
                    <Pencil size={15} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={L('Ulashish', 'Share', 'Поделиться')}
                    onClick={async () =>
                      setShareFor(
                        shareFor?.id === q.id
                          ? null
                          : { id: q.id, url: siteUrl('arena/jonli~' + (await encodeShare(q))) },
                      )
                    }
                  >
                    <Share2 size={15} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={L('Nusxa', 'Duplicate', 'Копия')}
                    onClick={() =>
                      persist({ ...q, id: uid(8), title: q.title + ' (2)', at: Date.now() })
                    }
                  >
                    <Copy size={15} />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                    onClick={() => {
                      if (confirm(L('Test o‘chirilsinmi?', 'Delete this quiz?', 'Удалить тест?')))
                        remove(q.id);
                    }}
                  >
                    <Trash2 size={15} />
                  </Button>
                </div>
                {shareFor?.id === q.id && (
                  <ShareBox
                    url={shareFor.url}
                    title={'📝 ' + q.title}
                    qr={shareFor.url.length < 1800}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {!signedIn && (
          <p className="edu-hint">
            🔐{' '}
            {L(
              'Testni jonli o‘tkazish uchun hisobingizga kiring. Qo‘shilish uchun esa hisob shart emas — PIN yetadi.',
              'Sign in to host a live quiz. Joining needs no account — the PIN is enough.',
              'Чтобы провести тест, войдите. Для участия аккаунт не нужен — достаточно PIN.',
            )}
          </p>
        )}
      </section>
      <HowTo lang={lang} />
    </div>
  );
}

function HowTo({ lang }: { lang: string }) {
  const L = (uz: string, en: string, ru: string) => (lang === 'en' ? en : lang === 'ru' ? ru : uz);
  return (
    <section className="panel edu-steps">
      <h2>🚀 {L('Qanday o‘tkaziladi?', 'How does it work?', 'Как это работает?')}</h2>
      <ol>
        <li>
          {L('Test tuzing yoki yuklang', 'Create or load a quiz', 'Создайте или загрузите тест')}
        </li>
        <li>
          {L(
            '«Jonli o‘tkazish» — 6 xonali PIN, havola va QR chiqadi',
            '“Host live” — you get a 6-digit PIN, a link and a QR',
            '«Провести» — появятся PIN, ссылка и QR',
          )}
        </li>
        <li>
          {L(
            'Kursdoshlarni onlayn ro‘yxatdan taklif qiling yoki havolani Telegramga tashlang',
            'Invite classmates from the online list or post the link to Telegram',
            'Пригласите однокурсников из списка онлайн или отправьте ссылку в Telegram',
          )}
        </li>
        <li>
          {L(
            'Hamma kirgach «Boshlash» — savollar ekranda, javoblar telefonda',
            'When everyone is in, press “Start” — questions on screen, answers on phones',
            'Когда все вошли — «Начать»: вопросы на экране, ответы на телефонах',
          )}
        </li>
      </ol>
    </section>
  );
}

/* ---------- tahrirlovchi ---------- */
function QuizEditor({
  quiz,
  onSave,
  onCancel,
}: {
  quiz: MyQuiz;
  onSave: (q: MyQuiz) => void;
  onCancel: () => void;
}) {
  const { toast } = useApp();
  const L = useL();
  const [q, setQ] = useState<MyQuiz>(quiz);
  const [bulk, setBulk] = useState('');
  const [mode, setMode] = useState<'' | 'text' | 'course'>(quiz.qs.length ? '' : 'text');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(10);
  const file = useRef<HTMLInputElement>(null);
  const setQs = (qs: MCQ[]) => setQ((x) => ({ ...x, qs }));
  const upd = (i: number, patch: Partial<MCQ>) =>
    setQs(q.qs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const addParsed = (text: string) => {
    const { qs, bad } = parseQuestions(text);
    if (!qs.length)
      return toast(
        L(
          'Savol topilmadi. Namunadagi formatda yozing (to‘g‘ri javob oldida + belgisi).',
          'No questions found. Follow the sample format (+ before the right answer).',
          'Вопросы не найдены. Пишите по образцу (+ перед верным ответом).',
        ),
      );
    setQs([...q.qs, ...qs].slice(0, 100));
    setBulk('');
    setMode('');
    toast(
      '✅ ' +
        qs.length +
        ' ' +
        L('ta savol qo‘shildi', 'questions added', 'вопросов добавлено') +
        (bad ? ' · ⚠️ ' + bad + ' ' + L('tasi o‘qilmadi', 'skipped', 'пропущено') : ''),
    );
  };
  async function onFile(f: File) {
    try {
      const text = /\.docx$/i.test(f.name) ? await docxText(await f.arrayBuffer()) : await f.text();
      if (!q.title) setQ((x) => ({ ...x, title: f.name.replace(/\.[^.]+$/, '').slice(0, 80) }));
      addParsed(text);
    } catch {
      toast(
        L(
          'Faylni o‘qib bo‘lmadi (.docx yoki .txt tanlang)',
          'Could not read the file',
          'Не удалось прочитать файл',
        ),
      );
    }
  }
  const problems = q.qs
    .map((x, i) =>
      x.t.trim().length < 3
        ? i + 1 + ': ' + L('savol matni', 'question text', 'текст вопроса')
        : x.o.filter((o) => o.trim()).length < 2
          ? i + 1 + ': ' + L('kamida 2 variant', 'at least 2 options', 'минимум 2 варианта')
          : !x.c.length
            ? i +
              1 +
              ': ' +
              L('to‘g‘ri javobni belgilang', 'mark the right answer', 'отметьте верный ответ')
            : '',
    )
    .filter(Boolean);
  return (
    <div className="edu-editor">
      <div className="edu-editor-head">
        <Button variant="ghost" onClick={onCancel}>
          <ArrowLeft size={18} /> {L('Orqaga', 'Back', 'Назад')}
        </Button>
        <input
          className="input edu-title-input"
          placeholder={L('Test nomi (masalan, 11-mavzu: Narx)', 'Quiz title', 'Название теста')}
          value={q.title}
          maxLength={80}
          onChange={(e) => setQ({ ...q, title: e.target.value })}
        />
        <label className="edu-inline">
          ⏱{' '}
          <select value={q.sec} onChange={(e) => setQ({ ...q, sec: +e.target.value })}>
            {SECS.map((s) => (
              <option key={s} value={s}>
                {s} {L('soniya', 's', 'сек')}
              </option>
            ))}
          </select>
        </label>
        <Button
          disabled={!q.qs.length || !!problems.length || !q.title.trim()}
          onClick={() => onSave({ ...q, title: q.title.trim(), at: Date.now() })}
        >
          💾 {L('Saqlash', 'Save', 'Сохранить')}
        </Button>
      </div>
      {!q.title.trim() && q.qs.length > 0 && (
        <p className="edu-warn">
          ✏️ {L('Test nomini yozing.', 'Name the quiz.', 'Назовите тест.')}
        </p>
      )}
      {problems.length > 0 && <p className="edu-warn">⚠️ {problems.slice(0, 4).join(' · ')}</p>}
      <div className="edu-import">
        <Button
          variant={mode === 'text' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setMode(mode === 'text' ? '' : 'text')}
        >
          📋 {L('Matndan qo‘shish', 'Paste text', 'Вставить текст')}
        </Button>
        <Button variant="outline" size="sm" onClick={() => file.current?.click()}>
          <FileUp size={15} /> {L('Word / .txt fayl', 'Word / .txt file', 'Word / .txt')}
        </Button>
        <Button
          variant={mode === 'course' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setMode(mode === 'course' ? '' : 'course')}
        >
          <BookOpen size={15} /> {L('Kurs savollaridan', 'From the course', 'Из курса')}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setQs([...q.qs, { t: '', o: ['', '', '', ''], c: [] }])}
        >
          <Plus size={15} /> {L('Savol', 'Question', 'Вопрос')}
        </Button>
        <input
          ref={file}
          type="file"
          accept=".docx,.txt,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void onFile(f);
          }}
        />
      </div>
      {mode === 'text' && (
        <div className="panel edu-bulk">
          <textarea
            className="input"
            rows={9}
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            placeholder={
              '1. Foyda qanday hisoblanadi?\n+ Tushum − xarajatlar\nTushum + xarajatlar\nFaqat tushum\nFaqat xarajatlar\n\n2. MVP nima?\nYakuniy mahsulot\n+ Eng sodda ishlaydigan variant\nReklama turi\nSoliq turi'
            }
          />
          <p className="edu-hint">
            {L(
              'Savollar orasida bo‘sh qator. To‘g‘ri javob oldiga + (yoki oxiriga *) qo‘ying. HEMIS formati (++++ / ==== / #) ham o‘qiladi. 2–6 ta variant; bir nechta to‘g‘ri javob ham bo‘lishi mumkin.',
              'Leave a blank line between questions. Put + before the right answer (or * after it). The HEMIS format (++++ / ==== / #) also works. 2–6 options; several right answers are allowed.',
              'Пустая строка между вопросами. Перед верным ответом + (или * в конце). Формат HEMIS (++++ / ==== / #) тоже читается. 2–6 вариантов.',
            )}
          </p>
          <Button disabled={!bulk.trim()} onClick={() => addParsed(bulk)}>
            {L('Qo‘shish', 'Add', 'Добавить')}
          </Button>
        </div>
      )}
      {mode === 'course' && (
        <div className="panel edu-bulk">
          <div className="edu-row">
            <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
              <option value="">{L('Barcha mavzular', 'All topics', 'Все темы')}</option>
              {COURSE_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t.slice(1)}-{L('mavzu', 'topic', 'тема')}: {TOPIC_NAMES[t]} (
                  {courseQuestions(t).length})
                </option>
              ))}
            </select>
            <select className="input" value={count} onChange={(e) => setCount(+e.target.value)}>
              {[5, 10, 15, 20, 30].map((n) => (
                <option key={n} value={n}>
                  {n} {L('ta savol', 'questions', 'вопросов')}
                </option>
              ))}
            </select>
            <Button
              onClick={() => {
                const have = new Set(q.qs.map((x) => x.t));
                const pick = shuffle(courseQuestions(topic).filter((x) => !have.has(x.t))).slice(
                  0,
                  count,
                );
                setQs([...q.qs, ...pick.map(({ tp: _tp, ...x }) => x)].slice(0, 100));
                if (!q.title)
                  setQ((x) => ({
                    ...x,
                    title: topic
                      ? topic.slice(1) + '-mavzu: ' + TOPIC_NAMES[topic]
                      : 'Tadbirkorlik asoslari',
                  }));
                setMode('');
              }}
            >
              {L('Tanlash', 'Pick', 'Выбрать')}
            </Button>
          </div>
        </div>
      )}
      <ol className="edu-qlist">
        {q.qs.map((x, i) => (
          <li key={i} className="panel">
            <div className="edu-q-top">
              <b>{i + 1}</b>
              <textarea
                className="input"
                rows={2}
                maxLength={300}
                placeholder={L('Savol matni', 'Question', 'Вопрос')}
                value={x.t}
                onChange={(e) => upd(i, { t: e.target.value })}
              />
              <div className="edu-q-tools">
                <select
                  aria-label={L('Vaqt', 'Time', 'Время')}
                  value={x.s || ''}
                  onChange={(e) => upd(i, { s: e.target.value ? +e.target.value : undefined })}
                >
                  <option value="">⏱ {q.sec}s</option>
                  {SECS.map((s) => (
                    <option key={s} value={s}>
                      ⏱ {s}s
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="↑"
                  disabled={!i}
                  onClick={() => setQs(swap(q.qs, i, i - 1))}
                >
                  <ArrowUp size={15} />
                </button>
                <button
                  type="button"
                  aria-label="↓"
                  disabled={i === q.qs.length - 1}
                  onClick={() => setQs(swap(q.qs, i, i + 1))}
                >
                  <ArrowDown size={15} />
                </button>
                <button
                  type="button"
                  aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                  onClick={() => setQs(q.qs.filter((_, j) => j !== i))}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
            <div className="edu-opts">
              {x.o.map((o, j) => (
                <label key={j} className={'edu-opt c' + j + (x.c.includes(j) ? ' is-right' : '')}>
                  <input
                    type="checkbox"
                    checked={x.c.includes(j)}
                    aria-label={L('To‘g‘ri javob', 'Right answer', 'Верный ответ')}
                    onChange={() =>
                      upd(i, {
                        c: x.c.includes(j) ? x.c.filter((k) => k !== j) : [...x.c, j].sort(),
                      })
                    }
                  />
                  <span aria-hidden="true">{SHAPES[j]}</span>
                  <input
                    className="input"
                    maxLength={120}
                    value={o}
                    placeholder={L('Variant', 'Option', 'Вариант') + ' ' + (j + 1)}
                    onChange={(e) =>
                      upd(i, { o: x.o.map((v, k) => (k === j ? e.target.value : v)) })
                    }
                  />
                  {x.o.length > 2 && (
                    <button
                      type="button"
                      aria-label={L('Variantni olib tashlash', 'Remove option', 'Убрать вариант')}
                      onClick={() =>
                        upd(i, {
                          o: x.o.filter((_, k) => k !== j),
                          c: x.c.filter((k) => k !== j).map((k) => (k > j ? k - 1 : k)),
                        })
                      }
                    >
                      ×
                    </button>
                  )}
                </label>
              ))}
              {x.o.length < 6 && (
                <button
                  type="button"
                  className="edu-addopt"
                  onClick={() => upd(i, { o: [...x.o, ''] })}
                >
                  + {L('variant', 'option', 'вариант')}
                </button>
              )}
              <button
                type="button"
                className="edu-addopt"
                onClick={() => upd(i, { o: ['To‘g‘ri', 'Noto‘g‘ri'], c: [] })}
              >
                ✔/✖ {L('To‘g‘ri yoki noto‘g‘ri', 'True / false', 'Верно / неверно')}
              </button>
            </div>
          </li>
        ))}
      </ol>
      {q.qs.length > 0 && (
        <details className="edu-export">
          <summary>
            📄 {L('Matn ko‘rinishida (nusxa olish uchun)', 'As text (to copy)', 'Как текст')}
          </summary>
          <textarea className="input" rows={8} readOnly value={questionsText(q.qs)} />
        </details>
      )}
    </div>
  );
}
function swap<T>(a: T[], i: number, j: number) {
  const x = a.slice();
  [x[i], x[j]] = [x[j], x[i]];
  return x;
}

/* ================= 🎯 Yolg'iz mashq ================= */
export function PracticeQuiz({
  quiz,
  gameId = 'jonli-test',
  onExit,
}: {
  quiz: MyQuiz;
  gameId?: string;
  onExit: () => void;
}) {
  const L = useL();
  const [order] = useState(() => quiz.qs.map((_, i) => i));
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [score, setScore] = useState(0);
  const [right, setRight] = useState(0);
  const [streak, setStreak] = useState(0);
  const [shownAt, setShownAt] = useState(() => Date.now());
  const [left, setLeft] = useState(0);
  const q = quiz.qs[order[i]];
  const sec = (q?.s || quiz.sec) * 1000;
  const multi = (q?.c.length || 0) > 1;
  useEffect(() => {
    if (done || !q) return;
    const t = setInterval(() => {
      const l = Math.max(0, sec - (Date.now() - shownAt));
      setLeft(l);
      if (!l) setDone(true);
    }, 200);
    return () => clearInterval(t);
  }, [done, q, sec, shownAt]);
  function submit(choice: number[]) {
    if (done) return;
    setPicked(choice);
    setDone(true);
    const ok = ALL_SAME(choice, q.c);
    if (ok) {
      const st = streak + 1;
      setStreak(st);
      setRight((r) => r + 1);
      setScore((s) => s + quizPoints(Date.now() - shownAt, sec, st));
    } else setStreak(0);
  }
  function next() {
    if (i + 1 >= quiz.qs.length) {
      recordResult(gameId, score, quiz.qs.length * 1500, quiz.title);
      setI(quiz.qs.length);
      return;
    }
    setI(i + 1);
    setPicked([]);
    setDone(false);
    setShownAt(Date.now());
  }
  if (i >= quiz.qs.length)
    return (
      <div className="panel edu-final">
        <div className="edu-final-score">🏁 {score}</div>
        <p>
          {L('To‘g‘ri javoblar', 'Right answers', 'Верных ответов')}: <b>{right}</b> /{' '}
          {quiz.qs.length}
        </p>
        <div className="edu-row center">
          <Button
            onClick={() => (
              setI(0),
              setScore(0),
              setRight(0),
              setStreak(0),
              setPicked([]),
              setDone(false),
              setShownAt(Date.now())
            )}
          >
            🔁 {L('Qayta', 'Again', 'Ещё раз')}
          </Button>
          <Button variant="outline" onClick={onExit}>
            {L('Yakunlash', 'Finish', 'Готово')}
          </Button>
        </div>
      </div>
    );
  return (
    <div className="edu-play">
      <div className="edu-play-bar">
        <span>
          {i + 1} / {quiz.qs.length}
        </span>
        <span className="edu-timer-pill">⏱ {fmtTime(done ? 0 : left)}</span>
        <span>⭐ {score}</span>
      </div>
      <h2 className="edu-play-q">{q.t}</h2>
      {multi && !done && (
        <p className="edu-hint">
          {L(
            'Bir nechta to‘g‘ri javob bor',
            'Several answers are right',
            'Несколько верных ответов',
          )}
        </p>
      )}
      <AnswerGrid
        options={q.o}
        multi={multi}
        disabled={done}
        reveal={done ? q.c : undefined}
        picked={picked}
        onPick={(c) => submit(c)}
      />
      {done && (
        <div className="edu-row center">
          <p className={ALL_SAME(picked, q.c) ? 'success-text' : 'edu-warn'}>
            {ALL_SAME(picked, q.c)
              ? '✅ ' + L('To‘g‘ri!', 'Correct!', 'Верно!')
              : picked.length
                ? '❌ ' + L('Noto‘g‘ri', 'Wrong', 'Неверно')
                : '⏰ ' + L('Vaqt tugadi', 'Time is up', 'Время вышло')}
          </p>
          <Button onClick={next}>{L('Keyingi', 'Next', 'Далее')} →</Button>
        </div>
      )}
    </div>
  );
}

/** Javob tugmalari (rangli, belgili) — telefon va proyektor uchun katta. */
export function AnswerGrid({
  options,
  multi,
  disabled,
  reveal,
  picked = [],
  onPick,
  counts,
}: {
  options: string[];
  multi?: boolean;
  disabled?: boolean;
  reveal?: number[];
  picked?: number[];
  onPick?: (c: number[]) => void;
  counts?: number[];
}) {
  const L = useL();
  const [sel, setSel] = useState<number[]>([]);
  useEffect(() => setSel([]), [options.join('|')]);
  const total = counts
    ? Math.max(
        1,
        counts.reduce((a, b) => a + b, 0),
      )
    : 1;
  return (
    <>
      <div className={'edu-answers n' + options.length}>
        {options.map((o, j) => {
          const on = multi ? sel.includes(j) : picked.includes(j);
          const cls =
            'edu-ans c' +
            j +
            (on ? ' is-picked' : '') +
            (reveal ? (reveal.includes(j) ? ' is-right' : ' is-dim') : '');
          return (
            <button
              key={j}
              type="button"
              className={cls}
              disabled={disabled || !onPick}
              aria-pressed={on}
              onClick={() => {
                if (multi) setSel(sel.includes(j) ? sel.filter((k) => k !== j) : [...sel, j]);
                else onPick?.([j]);
              }}
            >
              <span className="edu-ans-shape" aria-hidden="true">
                {SHAPES[j]}
              </span>
              <span className="edu-ans-text">{o}</span>
              {counts && (
                <span className="edu-ans-count">
                  <i style={{ width: Math.round((100 * (counts[j] || 0)) / total) + '%' }} />
                  {counts[j] || 0}
                </span>
              )}
              {reveal?.includes(j) && <span className="edu-ans-ok">✓</span>}
            </button>
          );
        })}
      </div>
      {multi && !disabled && onPick && (
        <div className="edu-row center">
          <Button disabled={!sel.length} onClick={() => onPick(sel.slice().sort())}>
            {L('Javobni yuborish', 'Submit', 'Ответить')}
          </Button>
        </div>
      )}
    </>
  );
}

/* ================= 🎤 Boshlovchi ekrani ================= */
type HostState = {
  quiz: MyQuiz;
  i: number;
  /** jami ball, ketma-ketlik, to'g'ri javoblar soni */
  tot: Record<string, number>;
  st: Record<string, number>;
  cor: Record<string, number>;
  /** savol boshlangan server vaqti */
  at?: number;
  ph?: 'lobby' | 'q' | 'r' | 'top' | 'end';
};
type Player = { n?: string; tm?: number; at?: number };
type Ans = { c?: number[]; t?: number };

export function HostQuiz({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const { toast } = useApp();
  const L = useL();
  const base = useBase();
  const [h, setH] = useState<HostState | null>(() =>
    typeof window === 'undefined' ? null : hostLoad<HostState>(pin),
  );
  const meta = usePoll<RoomMeta>(base, roomPath(pin, 'meta'), 15000);
  const ph = h?.ph || 'lobby';
  const players = usePoll<Record<string, Player>>(
    base,
    roomPath(pin, 'p'),
    ph === 'lobby' ? 2000 : 5000,
  );
  const answers = usePoll<Record<string, Ans>>(
    base,
    ph === 'q' && h ? roomPath(pin, 'a', String(h.i)) : null,
    1000,
  );
  const skew = useRef(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<'q' | 'top'>('q');
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  const persist = (x: HostState) => {
    hostSave(pin, x);
    setH(x);
  };
  const ps = players.data || {};
  const pids = Object.keys(ps);
  const teams = meta.data?.teams || [];
  const q = h ? h.quiz.qs[h.i] : undefined;
  const secMs = q ? (q.s || h!.quiz.sec) * 1000 : 0;
  const deadline = h?.at ? h.at + secMs - skew.current : 0;
  const answered = Object.keys(answers.data || {}).filter((p) => ps[p]).length;
  const left = ph === 'q' ? Math.max(0, deadline - now) : 0;
  const ranking = useMemo(() => {
    if (!h) return [];
    return pids
      .map((p) => ({ p, n: ps[p]?.n || '?', tm: ps[p]?.tm, s: h.tot[p] || 0, c: h.cor[p] || 0 }))
      .sort((a, b) => b.s - a.s || b.c - a.c || a.n.localeCompare(b.n));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [h, players.data]);
  const teamRank = useMemo(() => {
    if (!teams.length) return [];
    return teams
      .map((name, t) => {
        const m = ranking.filter((r) => r.tm === t);
        return {
          name,
          t,
          n: m.length,
          s: m.length ? Math.round(m.reduce((a, r) => a + r.s, 0) / m.length) : 0,
        };
      })
      .sort((a, b) => b.s - a.s);
  }, [ranking, teams]);

  // vaqt tugadi yoki hamma javob berdi → javob ochiladi
  useEffect(() => {
    if (ph !== 'q' || busy || !h?.at) return;
    if (now > deadline + 900 || (pids.length > 0 && answered >= pids.length)) void reveal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, answered, ph]);

  async function ask(i: number) {
    if (!h || busy) return;
    setBusy(true);
    try {
      const qq = h.quiz.qs[i];
      await rt(base, 'DELETE', roomPath(pin, 'a', String(i))).catch(() => {});
      const { v, skew: s } = await putWithClock<{ at?: number }>(base, roomPath(pin, 'st'), {
        ph: 'q',
        i,
        n: h.quiz.qs.length,
        q: { t: qq.t, o: qq.o, m: qq.c.length > 1 },
        sec: qq.s || h.quiz.sec,
        at: SV,
      });
      skew.current = s;
      answers.setData(null);
      setView('q');
      persist({ ...h, i, ph: 'q', at: v?.at || Date.now() + s });
    } catch {
      toast(L('Ulanish uzildi — qayta bosing', 'Connection lost — press again', 'Связь потеряна'));
    } finally {
      setBusy(false);
    }
  }
  async function reveal() {
    if (!h || !q || busy) return;
    setBusy(true);
    try {
      const a = (await rt<Record<string, Ans>>(base, 'GET', roomPath(pin, 'a', String(h.i)))) || {};
      const tot = { ...h.tot },
        st = { ...h.st },
        cor = { ...h.cor },
        gained: Record<string, number> = {},
        counts = q.o.map(() => 0);
      const limit = (h.at || 0) + secMs + 1500;
      for (const p of Object.keys(ps)) {
        const x = a[p];
        const ok = !!x?.c && typeof x.t === 'number' && x.t <= limit && ALL_SAME(x.c, q.c);
        x?.c?.forEach((j) => j >= 0 && j < counts.length && counts[j]++);
        if (ok) {
          st[p] = (st[p] || 0) + 1;
          cor[p] = (cor[p] || 0) + 1;
          gained[p] =
            quizPoints((x!.t as number) - (h.at || 0), secMs, st[p]) *
            (h.quiz.final && h.i + 1 === h.quiz.qs.length ? 2 : 1);
          tot[p] = (tot[p] || 0) + gained[p];
        } else st[p] = 0;
      }
      const rank = Object.keys(ps).sort((x, y) => (tot[y] || 0) - (tot[x] || 0));
      const sc: Record<string, [number, number, number, number]> = {};
      rank.forEach((p, k) => (sc[p] = [tot[p] || 0, k + 1, gained[p] || 0, gained[p] ? 1 : 0]));
      const last = h.i + 1 >= h.quiz.qs.length;
      await rt(base, 'PUT', roomPath(pin, 'sc'), sc);
      await rt(base, 'PUT', roomPath(pin, 'st'), {
        ph: 'r',
        i: h.i,
        n: h.quiz.qs.length,
        q: { t: q.t, o: q.o, m: q.c.length > 1 },
        c: q.c,
        cnt: counts,
        last,
        top: rank.slice(0, 5).map((p) => ({ n: ps[p]?.n || '?', s: tot[p] || 0 })),
      });
      persist({ ...h, ph: 'r', tot, st, cor });
    } catch {
      toast(L('Ulanish uzildi — qayta bosing', 'Connection lost — press again', 'Связь потеряна'));
    } finally {
      setBusy(false);
    }
  }
  async function finish() {
    if (!h) return;
    setBusy(true);
    try {
      await rt(base, 'PUT', roomPath(pin, 'st'), {
        ph: 'end',
        n: h.quiz.qs.length,
        top: ranking.slice(0, 10).map((r) => ({ n: r.n, s: r.s, c: r.c })),
        ...(teamRank.length ? { tt: teamRank.map((t) => ({ n: t.name, s: t.s })) } : {}),
      });
      persist({ ...h, ph: 'end' });
    } catch {
      toast(L('Ulanish uzildi — qayta bosing', 'Connection lost — press again', 'Связь потеряна'));
    } finally {
      setBusy(false);
    }
  }
  if (!h)
    return (
      <div className="panel edu-final">
        <p>
          {L(
            'Bu xona boshqa qurilmada boshqariladi yoki muddati tugagan.',
            'This room is run from another device or has expired.',
            'Эта комната управляется с другого устройства или устарела.',
          )}
        </p>
        <Button onClick={() => navigate('arena/j/' + pin)}>
          {L('Ishtirokchi sifatida kirish', 'Join as a player', 'Войти как участник')}
        </Button>
      </div>
    );
  const link = siteUrl('arena/j/' + pin);
  const exportCsv = () =>
    downloadCsv('jonli-test-' + pin + '.csv', [
      [
        '#',
        L('Ism', 'Name', 'Имя'),
        ...(teams.length ? [L('Jamoa', 'Team', 'Команда')] : []),
        L('Ball', 'Score', 'Баллы'),
        L('To‘g‘ri', 'Correct', 'Верно'),
      ],
      ...ranking.map((r, k) => [
        k + 1,
        r.n,
        ...(teams.length ? [teams[r.tm ?? -1] || ''] : []),
        r.s,
        r.c + ' / ' + h.quiz.qs.length,
      ]),
    ]);
  return (
    <div className="edu-host">
      <div className="edu-host-bar">
        <Button variant="ghost" onClick={() => navigate('arena/jonli')}>
          <ArrowLeft size={18} /> {L('Testlarim', 'My quizzes', 'Мои тесты')}
        </Button>
        <b className="edu-host-title">⚡ {h.quiz.title}</b>
        <span className="edu-pin-badge" aria-label="PIN">
          PIN <b>{pin.slice(0, 3) + ' ' + pin.slice(3)}</b>
        </span>
        <span className="edu-host-count">
          <Users size={16} /> {pids.length}
        </span>
      </div>
      {ph === 'lobby' && (
        <div className="edu-lobby">
          <div className="edu-lobby-join panel">
            <p>
              {L('Telefonda oching:', 'On a phone open:', 'Откройте на телефоне:')}{' '}
              <b>{location.host}</b> → {L('O‘yin maydoni → PIN', 'Game arena → PIN', 'Арена → PIN')}
            </p>
            <div className="edu-bigpin">{pin.slice(0, 3) + ' ' + pin.slice(3)}</div>
            <ShareBox url={link} title={'⚡ ' + h.quiz.title + ' — PIN ' + pin} />
          </div>
          <div className="panel edu-lobby-players">
            <h2>
              👥 {L('Qo‘shilganlar', 'Joined', 'Присоединились')}: {pids.length}
            </h2>
            {!pids.length ? (
              <p className="edu-hint">
                {L('Kursdoshlaringiz kutilmoqda…', 'Waiting for players…', 'Ждём участников…')}
              </p>
            ) : (
              <ul className="edu-chips">
                {pids.map((p) => (
                  <li key={p} className={teams.length ? 'team-' + (ps[p]?.tm ?? 0) : ''}>
                    {ps[p]?.n || '?'}
                    <button
                      type="button"
                      aria-label={L('Chiqarish', 'Remove', 'Удалить')}
                      onClick={() =>
                        void rt(base, 'DELETE', roomPath(pin, 'p', p)).then(players.refresh)
                      }
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <Button size="lg" disabled={!pids.length || busy} onClick={() => void ask(0)}>
              <Play size={18} /> {L('Boshlash', 'Start', 'Начать')}
            </Button>
          </div>
          {me && <InvitePeers me={me} pin={pin} title={h.quiz.title} kind="quiz" />}
        </div>
      )}
      {(ph === 'q' || ph === 'r') && q && (
        <div className="edu-stage">
          <div className="edu-play-bar">
            <span>
              {L('Savol', 'Question', 'Вопрос')} {h.i + 1} / {h.quiz.qs.length}
            </span>
            {ph === 'q' ? (
              <span className="edu-timer-pill big">{Math.ceil(left / 1000)}</span>
            ) : (
              <span />
            )}
            <span>
              ✍️ {answered} / {pids.length}
            </span>
          </div>
          {view === 'top' && ph === 'r' ? (
            <Leaders
              rows={ranking.map((r) => ({ n: r.n, s: r.s }))}
              teams={teamRank.map((t) => ({ n: t.name, s: t.s }))}
            />
          ) : (
            <>
              <h2 className="edu-play-q big">{q.t}</h2>
              <AnswerGrid
                options={q.o}
                disabled
                reveal={ph === 'r' ? q.c : undefined}
                counts={
                  ph === 'r'
                    ? q.o.map(
                        (_, j) =>
                          Object.values(answers.data || {}).filter((a) => a.c?.includes(j)).length,
                      )
                    : undefined
                }
              />
            </>
          )}
          <div className="edu-row center">
            {ph === 'q' && (
              <Button variant="outline" disabled={busy} onClick={() => void reveal()}>
                ⏭ {L('Javobni ochish', 'Reveal now', 'Показать ответ')}
              </Button>
            )}
            {ph === 'r' && (
              <>
                <Button variant="outline" onClick={() => setView(view === 'top' ? 'q' : 'top')}>
                  🏆{' '}
                  {view === 'top'
                    ? L('Savolga qaytish', 'Back to question', 'К вопросу')
                    : L('Reyting', 'Leaderboard', 'Рейтинг')}
                </Button>
                {h.i + 1 < h.quiz.qs.length ? (
                  <Button disabled={busy} onClick={() => void ask(h.i + 1)}>
                    {L('Keyingi savol', 'Next question', 'Следующий')} →
                  </Button>
                ) : (
                  <Button disabled={busy} onClick={() => void finish()}>
                    🏁 {L('Natijalar', 'Results', 'Итоги')}
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {ph === 'end' && (
        <div className="edu-stage">
          <Podium rows={ranking.slice(0, 3).map((r) => ({ n: r.n, s: r.s }))} />
          {teamRank.length > 0 && (
            <Leaders rows={[]} teams={teamRank.map((t) => ({ n: t.name, s: t.s }))} />
          )}
          <table className="edu-table">
            <thead>
              <tr>
                <th>#</th>
                <th>{L('Ism', 'Name', 'Имя')}</th>
                {teams.length > 0 && <th>{L('Jamoa', 'Team', 'Команда')}</th>}
                <th>{L('Ball', 'Score', 'Баллы')}</th>
                <th>{L('To‘g‘ri', 'Correct', 'Верно')}</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((r, k) => (
                <tr key={r.p}>
                  <td>{k + 1}</td>
                  <td>{r.n}</td>
                  {teams.length > 0 && <td>{teams[r.tm ?? -1] || '—'}</td>}
                  <td>{r.s}</td>
                  <td>
                    {r.c} / {h.quiz.qs.length}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="edu-row center">
            <Button variant="outline" onClick={exportCsv}>
              📊 Excel (CSV)
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                void closeRoom(base, pin);
                hostSave(pin, null);
                navigate('arena/jonli');
              }}
            >
              {L('Xonani yopish', 'Close the room', 'Закрыть комнату')}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function Podium({ rows }: { rows: { n: string; s: number }[] }) {
  const order = [1, 0, 2].filter((k) => rows[k]);
  return (
    <div className="edu-podium" aria-label="Podium">
      {order.map((k) => (
        <div key={k} className={'edu-podium-col p' + (k + 1)}>
          <span className="edu-podium-medal" aria-hidden="true">
            {['🥇', '🥈', '🥉'][k]}
          </span>
          <b>{rows[k].n}</b>
          <small>{rows[k].s}</small>
          <i />
        </div>
      ))}
    </div>
  );
}
export function Leaders({
  rows,
  teams,
}: {
  rows: { n: string; s: number }[];
  teams?: { n: string; s: number }[];
}) {
  const L = useL();
  const max = Math.max(1, ...rows.map((r) => r.s), ...(teams || []).map((t) => t.s));
  return (
    <div className="edu-leaders">
      {teams && teams.length > 0 && (
        <>
          <h3>🛡️ {L('Jamoalar (o‘rtacha ball)', 'Teams (average)', 'Команды (среднее)')}</h3>
          <ol>
            {teams.map((t, k) => (
              <li key={t.n} className={'team-' + k}>
                <span>{t.n}</span>
                <i style={{ width: (100 * t.s) / max + '%' }} />
                <b>{t.s}</b>
              </li>
            ))}
          </ol>
        </>
      )}
      {rows.length > 0 && (
        <ol>
          {rows.slice(0, 8).map((r, k) => (
            <li key={k + r.n}>
              <span>
                {k + 1}. {r.n}
              </span>
              <i style={{ width: (100 * r.s) / max + '%' }} />
              <b>{r.s}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/* ================= 📱 Ishtirokchi ================= */
type QuizSt = {
  ph?: 'lobby' | 'q' | 'r' | 'end';
  i?: number;
  n?: number;
  q?: { t: string; o: string[]; m?: boolean };
  sec?: number;
  at?: number;
  c?: number[];
  cnt?: number[];
  top?: { n: string; s: number; c?: number }[];
  tt?: { n: string; s: number }[];
  last?: boolean;
};
export function PlayQuiz({
  pin,
  pid,
  meta,
  skew,
}: {
  pin: string;
  pid: string;
  meta: RoomMeta;
  skew: number;
}) {
  const { toast } = useApp();
  const L = useL();
  const base = useBase();
  const st = usePoll<QuizSt>(base, roomPath(pin, 'st'), 1000);
  const ph = st.data?.ph || 'lobby';
  const mine = usePoll<[number, number, number, number]>(
    base,
    ph === 'r' || ph === 'end' ? roomPath(pin, 'sc', pid) : null,
    3000,
  );
  const [sent, setSent] = useState<Record<number, number[]>>({});
  const [now, setNow] = useState(() => Date.now());
  const recorded = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (ph === 'end' && mine.data && !recorded.current) {
      recorded.current = true;
      recordResult('jonli-test', mine.data[0], (st.data?.n || 1) * 1500, meta.t);
    }
  }, [ph, mine.data, st.data?.n, meta.t]);
  const s = st.data;
  const i = s?.i ?? -1;
  const left = s?.at && s.sec ? Math.max(0, s.at + s.sec * 1000 - skew - now) : 0;
  async function answer(c: number[]) {
    if (sent[i]) return;
    setSent({ ...sent, [i]: c });
    try {
      await rt(base, 'PUT', roomPath(pin, 'a', String(i), pid), { c, t: SV });
    } catch {
      setSent((x) => {
        const y = { ...x };
        delete y[i];
        return y;
      });
      toast(L('Javob yuborilmadi — qayta bosing', 'Not sent — tap again', 'Не отправлено'));
    }
  }
  if (!st.loaded) return <div className="skeleton h-40" />;
  if (ph === 'lobby')
    return (
      <div className="edu-wait">
        <span className="edu-wait-ic" aria-hidden="true">
          🎉
        </span>
        <h2>{L('Siz o‘yindasiz!', 'You’re in!', 'Вы в игре!')}</h2>
        <p>
          {L(
            'Boshlovchi testni boshlashini kuting…',
            'Wait for the host to start…',
            'Ждите начала…',
          )}
        </p>
      </div>
    );
  if (ph === 'q' && s?.q) {
    const done = !!sent[i];
    return (
      <div className="edu-play">
        <div className="edu-play-bar">
          <span>
            {i + 1} / {s.n}
          </span>
          <span className="edu-timer-pill">{Math.ceil(left / 1000)}</span>
          <span />
        </div>
        <h2 className="edu-play-q">{s.q.t}</h2>
        {done || !left ? (
          <div className="edu-wait">
            <span className="edu-wait-ic" aria-hidden="true">
              {done ? '📨' : '⏰'}
            </span>
            <p>
              {done
                ? L(
                    'Javobingiz qabul qilindi. Natijani kuting…',
                    'Answer received. Wait for the result…',
                    'Ответ принят. Ждите результат…',
                  )
                : L('Vaqt tugadi', 'Time is up', 'Время вышло')}
            </p>
          </div>
        ) : (
          <AnswerGrid options={s.q.o} multi={!!s.q.m} onPick={(c) => void answer(c)} />
        )}
      </div>
    );
  }
  if (ph === 'r' && s) {
    const my = sent[i];
    const ok = !!my && !!s.c && ALL_SAME(my, s.c);
    return (
      <div className={'edu-result ' + (ok ? 'is-ok' : 'is-bad')}>
        <span className="edu-result-ic" aria-hidden="true">
          {ok ? '✅' : my ? '❌' : '⏰'}
        </span>
        <h2>
          {ok
            ? L('To‘g‘ri!', 'Correct!', 'Верно!')
            : my
              ? L('Noto‘g‘ri', 'Wrong', 'Неверно')
              : L('Javob berilmadi', 'No answer', 'Нет ответа')}
        </h2>
        {mine.data && (
          <p>
            +{mine.data[2]} · {L('Jami', 'Total', 'Всего')}: <b>{mine.data[0]}</b> · {mine.data[1]}-
            {L('o‘rin', 'place', 'место')}
          </p>
        )}
        {s.q && s.c && (
          <p className="edu-hint">
            {L('To‘g‘ri javob', 'Right answer', 'Верный ответ')}:{' '}
            <b>{s.c.map((j) => s.q!.o[j]).join(', ')}</b>
          </p>
        )}
      </div>
    );
  }
  if (ph === 'end' && s)
    return (
      <div className="edu-stage">
        <Podium rows={(s.top || []).slice(0, 3)} />
        {mine.data && (
          <p className="edu-final-line">
            {L('Sizning natijangiz', 'Your result', 'Ваш результат')}: <b>{mine.data[0]}</b> ·{' '}
            {mine.data[1]}-{L('o‘rin', 'place', 'место')}
          </p>
        )}
        {s.tt && <Leaders rows={[]} teams={s.tt} />}
        <div className="edu-row center">
          <Button onClick={() => navigate('arena')}>
            {L('O‘yin maydoniga', 'To the arena', 'На арену')}
          </Button>
        </div>
      </div>
    );
  return null;
}

/** Ulashilgan testni ochish uchun (mashq sahifasi). */
export function quizById(id: string) {
  return myQuizzes().find((q) => q.id === id) || null;
}
export const TEAM_NAMES = [
  'Qizillar',
  'Ko‘klar',
  'Sariqlar',
  'Yashillar',
  'Binafshalar',
  'Kulranglar',
  'Pushtilar',
  'Moviylar',
  'To‘q sariqlar',
  'Oqlar',
];

/* ================= ⚔️ 34. Jamoaviy bellashuv ================= */
export function BattleSetup({ me }: { me: ArenaMe | null }) {
  const { toast, data, setLogin } = useApp();
  const L = useL();
  const base = useBase();
  const [src, setSrc] = useState('');
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(10);
  const [teams, setTeams] = useState(2);
  const [names, setNames] = useState<string[]>(TEAM_NAMES.slice(0, 10));
  const [final, setFinal] = useState(true);
  const [busy, setBusy] = useState(false);
  const mine = typeof window === 'undefined' ? [] : myQuizzes();
  async function start() {
    if (!me) return data?.mode === 'demo' ? navigate('login') : setLogin(true);
    const qz = mine.find((q) => q.id === src);
    const qs = qz
      ? qz.qs
      : shuffle(courseQuestions(topic))
          .slice(0, count)
          .map(({ tp: _tp, ...x }) => x);
    if (!qs.length) return;
    setBusy(true);
    try {
      const quiz: MyQuiz = {
        id: uid(8),
        title: '⚔️ ' + (qz?.title || (topic ? TOPIC_NAMES[topic] : 'Tadbirkorlik asoslari')),
        sec: qz?.sec || 20,
        qs,
        at: Date.now(),
        final,
      };
      const { pin } = await createRoom(
        base,
        {
          k: 'quiz',
          t: quiz.title,
          h: me.id,
          hn: (me.name + ' ' + me.surname).trim(),
          teams: names.slice(0, teams).map((n, i) => n.trim() || TEAM_NAMES[i]),
        },
        { ph: 'lobby', n: qs.length },
      );
      hostSave(pin, { quiz, i: -1, tot: {}, st: {}, cor: {} });
      navigate('arena/h/quiz/' + pin);
    } catch {
      toast(
        L(
          'Xona ochilmadi — internetni tekshiring',
          'Could not open a room',
          'Комната не открылась',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="edu-setup panel">
      <label className="edu-field">
        {L('Savollar', 'Questions', 'Вопросы')}
        <select className="input" value={src} onChange={(e) => setSrc(e.target.value)}>
          <option value="">
            {L('Kurs savollar bankidan', 'From the course bank', 'Из банка курса')}
          </option>
          {mine.map((q) => (
            <option key={q.id} value={q.id}>
              📝 {q.title} ({q.qs.length})
            </option>
          ))}
        </select>
      </label>
      {!src && (
        <div className="edu-row">
          <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">{L('Barcha mavzular', 'All topics', 'Все темы')}</option>
            {COURSE_TOPICS.map((t) => (
              <option key={t} value={t}>
                {t.slice(1)}-{L('mavzu', 'topic', 'тема')}: {TOPIC_NAMES[t]}
              </option>
            ))}
          </select>
          <select className="input" value={count} onChange={(e) => setCount(+e.target.value)}>
            {[5, 10, 15, 20].map((n) => (
              <option key={n} value={n}>
                {n} {L('ta savol', 'questions', 'вопросов')}
              </option>
            ))}
          </select>
        </div>
      )}
      <label className="edu-field">
        {L('Jamoalar soni', 'Number of teams', 'Число команд')}
        <input
          className="input"
          type="range"
          min={2}
          max={10}
          value={teams}
          onChange={(e) => setTeams(+e.target.value)}
        />{' '}
        <b>{teams}</b>
      </label>
      <div className="edu-teams">
        {names.slice(0, teams).map((n, i) => (
          <input
            key={i}
            className={'input team-' + i}
            value={n}
            maxLength={20}
            onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
            aria-label={L('Jamoa nomi', 'Team name', 'Название команды')}
          />
        ))}
      </div>
      <label className="edu-check">
        <input type="checkbox" checked={final} onChange={(e) => setFinal(e.target.checked)} /> 🏁{' '}
        {L(
          'Final raund: oxirgi savol ikki barobar ball',
          'Final round: last question scores double',
          'Финал: последний вопрос — двойные очки',
        )}
      </label>
      <p className="edu-hint">
        {L(
          'Ishtirokchilar kirishda jamoasini tanlaydi. Jamoa bali — a’zolar balining o‘rtachasi (kichik jamoa ham teng imkoniyatda). Ballar server vaqti bilan hisoblanadi; har savolga bitta javob.',
          'Players pick a team when joining. Team score is the average of its members (fair for small teams). Scores use server time; one answer per question.',
          'Участники выбирают команду при входе. Балл команды — среднее.',
        )}
      </p>
      <Button disabled={busy} onClick={() => void start()}>
        <Play size={16} /> {L('Bellashuvni ochish', 'Open the battle', 'Открыть битву')}
      </Button>
    </div>
  );
}
