'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FileUp, Shuffle } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import {
  COURSE_TOPICS,
  courseQuestions,
  parsePairs,
  TOPIC_NAMES,
  type MCQ,
} from '@/lib/edu/material';
import { docxText } from '@/lib/edu/docx';
import {
  makeTickets,
  generateTests,
  giftExport,
  type GenQ,
  type GenType,
} from '@/lib/edu/generate';
import { ALL_BUILTIN, T3 } from '@/lib/edu/catalog';
import {
  downloadCsv,
  downloadText,
  escHtml,
  lines,
  load,
  printHtml,
  PrintButton,
  readResults,
  save,
  shuffle,
  uid,
  useL,
} from './ui';
import { myQuizzes, type MyQuiz } from './live-quiz';
import { oldGamesOpen } from '@/lib/arena/closed';

/* 🎫 Imtihon biletlari, 🧪 universal test generatori, 🥇 natijalar reytingi. */

/* ---------- 49. Imtihon biletlari ---------- */
type TicketForm = {
  uni: string;
  fac: string;
  dep: string;
  subj: string;
  head: string;
  year: string;
  n: number;
  per: [number, number, number];
  banks: [string, string, string];
};
const BANK_NAMES = ['Nazariy savollar', 'Amaliy savollar', 'Tahliliy / vaziyatli savollar'];
function wordDoc(title: string, body: string) {
  return (
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' +
    escHtml(title) +
    '</title><style>body{font-family:"Times New Roman";font-size:14pt}table{border-collapse:collapse;width:100%}td{border:1px solid #000;padding:4pt}.page{page-break-after:always}</style></head><body>' +
    body +
    '</body></html>'
  );
}
export function Tickets() {
  const L = useL();
  const [f, setF] = useState<TicketForm>({
    uni: 'Termiz davlat universiteti',
    fac: 'Iqtisodiyot fakulteti',
    dep: 'Iqtisodiyot kafedrasi',
    subj: 'Tadbirkorlik asoslari',
    head: 'Kafedra mudiri: ____________',
    year: '2026–2027 o‘quv yili',
    n: 25,
    per: [1, 1, 1],
    banks: [
      courseQuestions('m1')
        .slice(0, 10)
        .map((q) => q.t)
        .join('\n'),
      'Mahsulot tannarxi 12 000 so‘m, ustama 25%. Sotuv narxini hisoblang. | 2\nDoimiy xarajat 30 mln, narx 50 000, o‘zgaruvchan xarajat 30 000. Zararsizlik nuqtasini toping. | 3\nOylik tushum 80 mln, xarajatlar 65 mln. Rentabellikni hisoblang. | 2',
      'Kampus yonida qahvaxona ochish g‘oyasiga SWOT tahlil qiling. | 3\nNarx oshgani sababli mijozlar kamaygan vaziyatda qanday qaror qabul qilasiz? | 3',
    ],
  });
  const [seed, setSeed] = useState(1);
  const [draw, setDraw] = useState<number | null>(null);
  useEffect(() => {
    const s = load<TicketForm | null>('sq-edu-tickets', null);
    if (s) setF(s);
  }, []);
  useEffect(() => save('sq-edu-tickets', f), [f]);
  const banks = f.banks.map((b) =>
    lines(b).map((l) => {
      const [t, d] = l.split('|').map((x) => x.trim());
      return { t, d: +d || 1 };
    }),
  );
  const tickets = useMemo(() => makeTickets(banks, f.n, f.per, seed), [f, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const usage = new Map<string, number>();
  tickets.forEach((t) => t.forEach((q) => usage.set(q.t, (usage.get(q.t) || 0) + 1)));
  const maxRepeat = Math.max(0, ...usage.values());
  const covered = banks.flat().filter((q) => usage.has(q.t)).length;
  const header = (i: number) =>
    '<div style="text-align:center"><b>' +
    escHtml(f.uni) +
    '</b><br>' +
    escHtml(f.fac) +
    ' · ' +
    escHtml(f.dep) +
    '<br>«' +
    escHtml(f.subj) +
    '» fanidan ' +
    escHtml(f.year) +
    '<br><b>' +
    (i + 1) +
    '-BILET</b></div>';
  const ticketHtml = (t: { t: string }[], i: number) =>
    '<div class="page">' +
    header(i) +
    '<ol style="margin-top:14px">' +
    t.map((q) => '<li style="margin:10px 0">' + escHtml(q.t) + '</li>').join('') +
    '</ol><p style="margin-top:30px">' +
    escHtml(f.head) +
    '</p></div>';
  const set = (p: Partial<TicketForm>) => setF({ ...f, ...p });
  return (
    <div className="edu-method">
      <div className="edu-grid-form">
        {(
          [
            ['uni', L('Universitet', 'University', 'Университет')],
            ['fac', L('Fakultet', 'Faculty', 'Факультет')],
            ['dep', L('Kafedra', 'Department', 'Кафедра')],
            ['subj', L('Fan', 'Subject', 'Предмет')],
            ['year', L('O‘quv yili', 'Year', 'Учебный год')],
            [
              'head',
              L('Tasdiq / imzo qatori', 'Approval / signature line', 'Утверждение / подпись'),
            ],
          ] as [keyof TicketForm, string][]
        ).map(([k, label]) => (
          <label key={k} className="edu-field">
            {label}
            <input
              className="input"
              value={String(f[k])}
              maxLength={120}
              onChange={(e) => set({ [k]: e.target.value } as Partial<TicketForm>)}
            />
          </label>
        ))}
        <label className="edu-field">
          {L('Biletlar soni', 'Number of tickets', 'Число билетов')}
          <input
            className="input"
            type="number"
            min={1}
            max={100}
            value={f.n}
            onChange={(e) => set({ n: Math.max(1, Math.min(100, +e.target.value)) })}
          />
        </label>
      </div>
      <div className="edu-three">
        {BANK_NAMES.map((b, i) => (
          <label key={i} className="edu-field">
            {b} — {L('biletda', 'per ticket', 'в билете')}:
            <select
              className="input"
              value={f.per[i]}
              onChange={(e) =>
                set({
                  per: f.per.map((v, j) => (j === i ? +e.target.value : v)) as [
                    number,
                    number,
                    number,
                  ],
                })
              }
            >
              {[0, 1, 2, 3].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
            <textarea
              className="input"
              rows={7}
              value={f.banks[i]}
              onChange={(e) =>
                set({
                  banks: f.banks.map((v, j) => (j === i ? e.target.value : v)) as [
                    string,
                    string,
                    string,
                  ],
                })
              }
              placeholder={L(
                'Har qatorda bitta savol; murakkablik: « | 1–3»',
                'One question per line; difficulty: “ | 1–3”',
                'По вопросу в строке; сложность « | 1–3»',
              )}
            />
            <small className="edu-hint">
              {banks[i].length} {L('ta savol', 'questions', 'вопросов')}
            </small>
          </label>
        ))}
      </div>
      <p
        className={
          maxRepeat >
          Math.ceil(
            (f.n * Math.max(...f.per)) /
              Math.max(1, Math.min(...banks.filter((_, i) => f.per[i]).map((b) => b.length || 1))),
          )
            ? 'edu-warn'
            : 'edu-hint'
        }
      >
        📊 {L('Qamrov', 'Coverage', 'Охват')}: {covered} / {banks.flat().length} ·{' '}
        {L('bitta savol ko‘pi bilan', 'max uses of one question', 'макс. повторов')}: {maxRepeat}{' '}
        {L('marta', 'times', 'раз')}
      </p>
      <div className="edu-row">
        <Button variant="outline" onClick={() => setSeed(seed + 1)}>
          <Shuffle size={15} /> {L('Qayta taqsimlash', 'Redistribute', 'Перераспределить')}
        </Button>
        <PrintButton
          onClick={() =>
            printHtml(
              f.subj + ' — biletlar',
              tickets.map(ticketHtml).join(''),
              'body{font-family:"Times New Roman";font-size:16px}',
            )
          }
        />
        <Button
          variant="outline"
          onClick={() =>
            downloadText(
              'biletlar.doc',
              wordDoc(f.subj, tickets.map(ticketHtml).join('')),
              'application/msword',
            )
          }
        >
          📝 Word
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv('biletlar.csv', [
              [L('Bilet', 'Ticket', 'Билет'), '1', '2', '3', '4', '5'],
              ...tickets.map((t, i) => [i + 1, ...t.map((q) => q.t)]),
            ])
          }
        >
          📊 Excel
        </Button>
        <Button onClick={() => setDraw(Math.floor(Math.random() * tickets.length))}>
          🎲 {L('Talabaga tasodifiy bilet', 'Random ticket for a student', 'Случайный билет')}
        </Button>
      </div>
      {draw !== null && tickets[draw] && (
        <div className="panel edu-ticket is-drawn" role="status">
          <b>
            🎫 {draw + 1}-{L('bilet', 'ticket', 'билет')}
          </b>
          <ol>
            {tickets[draw].map((q, i) => (
              <li key={i}>{q.t}</li>
            ))}
          </ol>
        </div>
      )}
      <div className="edu-tickets">
        {tickets.slice(0, 12).map((t, i) => (
          <div key={i} className="panel edu-ticket">
            <b>
              {i + 1}-{L('bilet', 'ticket', 'билет')}
            </b>
            <ol>
              {t.map((q, k) => (
                <li key={k}>{q.t}</li>
              ))}
            </ol>
          </div>
        ))}
      </div>
      {tickets.length > 12 && (
        <p className="edu-hint">
          … +{tickets.length - 12} —{' '}
          {L('to‘liq ro‘yxat chop etishda', 'all of them in print', 'все — при печати')}
        </p>
      )}
    </div>
  );
}

/* ---------- 50. Universal test generatori ---------- */
const TYPES: { id: GenType; uz: string; bloom: string }[] = [
  { id: 'single', uz: 'Bitta to‘g‘ri javob', bloom: 'Bilish' },
  { id: 'multi', uz: 'Bir nechta to‘g‘ri javob', bloom: 'Tushunish' },
  { id: 'tf', uz: 'To‘g‘ri / noto‘g‘ri', bloom: 'Bilish' },
  { id: 'open', uz: 'Ochiq savol', bloom: 'Tushunish' },
  { id: 'match', uz: 'Moslashtirish', bloom: 'Tushunish' },
  { id: 'order', uz: 'Ketma-ketlik', bloom: 'Tahlil' },
  { id: 'blank', uz: 'Bo‘sh joyni to‘ldirish', bloom: 'Bilish' },
  { id: 'situation', uz: 'Vaziyatli savol', bloom: 'Baholash' },
  { id: 'calc', uz: 'Hisob-kitobli savol', bloom: 'Qo‘llash' },
  { id: 'image', uz: 'Rasmli savol (rasmni o‘zingiz qo‘yasiz)', bloom: 'Tahlil' },
];
export function TestGenerator() {
  const { toast } = useApp();
  const L = useL();
  const [src, setSrc] = useState<'course' | 'text'>('course');
  const [topic, setTopic] = useState('m11');
  const [text, setText] = useState('');
  const [types, setTypes] = useState<GenType[]>(['single', 'tf', 'blank', 'open', 'calc', 'match']);
  const [n, setN] = useState(15);
  const [out, setOut] = useState<GenQ[]>([]);
  const [warn, setWarn] = useState<string[]>([]);
  const file = useRef<HTMLInputElement>(null);
  const run = () => {
    const bank = src === 'course' ? courseQuestions(topic) : [];
    const { qs, warnings } = generateTests({
      text: src === 'text' ? text : '',
      bank,
      types,
      n,
      seed: Date.now(),
    });
    setOut(qs);
    setWarn(warnings);
    if (!qs.length)
      toast(
        L(
          'Savol tuzilmadi — matnni uzunroq qiling yoki boshqa turlarni tanlang.',
          'No questions — use a longer text or other types.',
          'Не получилось — возьмите длиннее текст.',
        ),
      );
  };
  const asText = (q: GenQ, i: number, answers: boolean) =>
    '<li><p><b>' +
    escHtml(q.t) +
    '</b> <span class="muted">[' +
    escHtml(TYPES.find((t) => t.id === q.ty)?.uz || '') +
    ' · ' +
    escHtml(q.bloom) +
    ']</span></p>' +
    (q.o
      ? '<ol type="A">' +
        q.o
          .map((o, j) => '<li>' + escHtml(o) + (answers && q.c?.includes(j) ? ' ✔' : '') + '</li>')
          .join('') +
        '</ol>'
      : '') +
    (q.pairs
      ? '<table>' +
        q.pairs
          .map(
            (p, j) =>
              '<tr><td>' +
              (j + 1) +
              '. ' +
              escHtml(p.a) +
              '</td><td>' +
              (answers ? escHtml(p.b) : '') +
              '</td></tr>',
          )
          .join('') +
        '</table>'
      : '') +
    (answers && q.a ? '<p>✔ ' + escHtml(q.a) + '</p>' : '') +
    (answers && q.e ? '<p class="muted">' + escHtml(q.e) + '</p>' : '') +
    '</li>';
  const doc = (answers: boolean) =>
    '<h1>' +
    escHtml(src === 'course' ? TOPIC_NAMES[topic] : L('Test', 'Test', 'Тест')) +
    '</h1><ol>' +
    out.map((q, i) => asText(q, i, answers)).join('') +
    '</ol>';
  const toLive = () => {
    const mcq: MCQ[] = out
      .filter((q) => q.o && q.c && q.o.length >= 2)
      .map((q) => ({ t: q.t, o: q.o!, c: q.c! }));
    if (!mcq.length)
      return toast(
        L(
          'Jonli testga mos (variantli) savol yo‘q',
          'No multiple-choice questions to use',
          'Нет вопросов с вариантами',
        ),
      );
    const quiz: MyQuiz = {
      id: uid(8),
      title:
        src === 'course'
          ? topic.slice(1) + '-mavzu: ' + TOPIC_NAMES[topic]
          : L('Generator testi', 'Generated quiz', 'Сгенерированный тест'),
      sec: 20,
      qs: mcq,
      at: Date.now(),
    };
    save('sq-edu-quizzes', [quiz, ...myQuizzes()].slice(0, 60));
    toast(
      '⚡ ' + L('«Mening testlarim»ga qo‘shildi', 'Added to My quizzes', 'Добавлено в Мои тесты'),
    );
    // 🏟 09: eski jonli test yopilgan — yangi xona ochishda «Mening testlarim» manba sifatida chiqadi
    navigate(oldGamesOpen() ? 'arena/jonli' : 'arena/yangi');
  };
  return (
    <div className="edu-method">
      <div className="edu-tabs">
        <button
          type="button"
          className={src === 'course' ? 'is-on' : ''}
          onClick={() => setSrc('course')}
        >
          📚 {L('Kurs mavzusidan', 'From a course topic', 'Из темы курса')}
        </button>
        <button
          type="button"
          className={src === 'text' ? 'is-on' : ''}
          onClick={() => setSrc('text')}
        >
          📄 {L('Matn yoki fayldan', 'From text or a file', 'Из текста или файла')}
        </button>
      </div>
      {src === 'course' ? (
        <select className="input" value={topic} onChange={(e) => setTopic(e.target.value)}>
          {COURSE_TOPICS.map((t) => (
            <option key={t} value={t}>
              {t.slice(1)}-{L('mavzu', 'topic', 'тема')}: {TOPIC_NAMES[t]} (
              {courseQuestions(t).length})
            </option>
          ))}
        </select>
      ) : (
        <div className="edu-form">
          <textarea
            className="input"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={L(
              'Darslik matnini qo‘ying. «Atama — ta’rif» ko‘rinishidagi qatorlar va raqamlangan bosqichlar yaxshi savolga aylanadi.',
              'Paste a lesson text. “Term — definition” lines and numbered steps make good questions.',
              'Вставьте текст урока.',
            )}
          />
          <Button variant="outline" size="sm" onClick={() => file.current?.click()}>
            <FileUp size={15} /> Word (.docx) / .txt
          </Button>
          <input
            ref={file}
            type="file"
            accept=".docx,.txt"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              try {
                setText(
                  /\.docx$/i.test(f.name) ? await docxText(await f.arrayBuffer()) : await f.text(),
                );
              } catch {
                toast(
                  L('Faylni o‘qib bo‘lmadi', 'Could not read the file', 'Не удалось прочитать'),
                );
              }
            }}
          />
        </div>
      )}
      <fieldset className="edu-types">
        <legend>
          {L(
            'Savol turlari (Bloom darajasi)',
            'Question types (Bloom level)',
            'Типы вопросов (Блум)',
          )}
        </legend>
        {TYPES.map((t) => (
          <label key={t.id} className="edu-check">
            <input
              type="checkbox"
              checked={types.includes(t.id)}
              onChange={() =>
                setTypes(types.includes(t.id) ? types.filter((x) => x !== t.id) : [...types, t.id])
              }
            />{' '}
            {t.uz} <small>· {t.bloom}</small>
          </label>
        ))}
      </fieldset>
      <div className="edu-row">
        <label className="edu-inline">
          {L('Savollar soni', 'Questions', 'Вопросов')}
          <select className="input" value={n} onChange={(e) => setN(+e.target.value)}>
            {[5, 10, 15, 20, 30].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
        <Button
          disabled={!types.length || (src === 'text' && text.trim().length < 80)}
          onClick={run}
        >
          🧪 {L('Test tuzish', 'Generate', 'Сгенерировать')}
        </Button>
      </div>
      <p className="edu-hint">
        {L(
          'Savollar qoidalar asosida tuziladi (sun’iy intellekt ishlatilmaydi): noto‘g‘ri javoblar o‘sha manbadagi boshqa tushunchalardan olinadi, to‘g‘ri javob o‘rni tasodifiy. Natijani tekshirib, kerak bo‘lsa tahrirlang.',
          'Questions are built by rules (no AI): wrong options come from other ideas in the same source and the right answer’s place is random. Review and edit the result.',
          'Вопросы строятся по правилам (без ИИ). Проверьте результат.',
        )}
      </p>
      {warn.length > 0 && <p className="edu-warn">⚠️ {warn.join(' · ')}</p>}
      {out.length > 0 && (
        <>
          <div className="edu-row">
            <PrintButton onClick={() => printHtml('Test', doc(false))} />
            <PrintButton
              onClick={() => printHtml('Test — javoblar', doc(true))}
              label={L('Javoblar kaliti', 'Answer key', 'Ключ ответов')}
            />
            <Button
              variant="outline"
              onClick={() =>
                downloadText('test.doc', wordDoc('Test', doc(false)), 'application/msword')
              }
            >
              📝 Word
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv('test.csv', [
                  [
                    '#',
                    L('Turi', 'Type', 'Тип'),
                    'Bloom',
                    L('Savol', 'Question', 'Вопрос'),
                    'A',
                    'B',
                    'C',
                    'D',
                    L('Javob', 'Answer', 'Ответ'),
                  ],
                  ...out.map((q, i) => [
                    i + 1,
                    q.ty,
                    q.bloom,
                    q.t,
                    ...(q.o || ['', '', '', '']).slice(0, 4),
                    q.a || (q.c || []).map((j) => 'ABCDEF'[j]).join(','),
                  ]),
                ])
              }
            >
              📊 Excel
            </Button>
            <Button
              variant="outline"
              onClick={() => downloadText('test-moodle.gift.txt', giftExport(out))}
            >
              🎓 Moodle GIFT
            </Button>
            <Button onClick={toLive}>
              ⚡ {L('Jonli testga aylantirish', 'Turn into a live quiz', 'В живой тест')}
            </Button>
          </div>
          <ol className="edu-genlist">
            {out.map((q, i) => (
              <li key={i} className="panel">
                <small className="edu-tag">
                  {TYPES.find((t) => t.id === q.ty)?.uz} · {q.bloom}
                </small>
                <input
                  className="input"
                  value={q.t}
                  onChange={(e) =>
                    setOut(out.map((x, j) => (j === i ? { ...x, t: e.target.value } : x)))
                  }
                />
                {q.o && (
                  <ol type="A">
                    {q.o.map((o, j) => (
                      <li key={j} className={q.c?.includes(j) ? 'is-right' : ''}>
                        {o}
                      </li>
                    ))}
                  </ol>
                )}
                {q.pairs && (
                  <ul>
                    {q.pairs.map((p, j) => (
                      <li key={j}>
                        {p.a} → {p.b}
                      </li>
                    ))}
                  </ul>
                )}
                {q.a && <p className="edu-answer">✔ {q.a}</p>}
                <span className="edu-row">
                  <button
                    type="button"
                    className="edu-addopt"
                    onClick={() => setOut(out.filter((_, j) => j !== i))}
                  >
                    🗑 {L('O‘chirish', 'Delete', 'Удалить')}
                  </button>
                  <button
                    type="button"
                    className="edu-addopt"
                    onClick={() => {
                      const r = generateTests({
                        text: src === 'text' ? text : '',
                        bank: src === 'course' ? courseQuestions(topic) : [],
                        types: [q.ty],
                        n: 1,
                        seed: Date.now() + i,
                      }).qs[0];
                      if (r) setOut(out.map((x, j) => (j === i ? r : x)));
                    }}
                  >
                    🔁 {L('Qayta yaratish', 'Regenerate', 'Пересоздать')}
                  </button>
                </span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/* ---------- 38. Natijalar reytingi (shu brauzerdagi o'yinlar) ---------- */
export function Leaderboard() {
  const { lang } = useApp();
  const L = useL();
  const [period, setPeriod] = useState<'day' | 'week' | 'month' | 'all'>('week');
  const [rows, setRows] = useState(readResults());
  const [hide, setHide] = useState(false);
  useEffect(() => setRows(readResults()), []);
  const now = Date.now();
  const span = { day: 86400000, week: 7 * 86400000, month: 30 * 86400000, all: Infinity }[period];
  const list = rows.filter((r) => now - r.at <= span);
  const byGame = new Map<string, { n: number; best: number; sum: number; pct: number }>();
  for (const r of list) {
    const x = byGame.get(r.g) || { n: 0, best: 0, sum: 0, pct: 0 };
    x.n++;
    x.best = Math.max(x.best, r.s);
    x.sum += r.s;
    x.pct = Math.max(x.pct, r.m ? Math.round((100 * r.s) / r.m) : 0);
    byGame.set(r.g, x);
  }
  // turli o'yinlarni adolatli solishtirish: maksimalga nisbatan foiz (normallashtirish)
  const total = list.reduce((a, r) => a + (r.m ? (100 * r.s) / r.m : 0), 0);
  const level = Math.floor(Math.sqrt(total / 50)) + 1;
  const name = (g: string) => {
    const it = ALL_BUILTIN.find((x) => x.id === g);
    return it ? it.icon + ' ' + T3(lang, it.title) : g;
  };
  return (
    <div className="edu-method">
      <div className="edu-row">
        <div className="edu-tabs">
          {(
            [
              ['day', L('Bugun', 'Today', 'Сегодня')],
              ['week', L('Hafta', 'Week', 'Неделя')],
              ['month', L('Oy', 'Month', 'Месяц')],
              ['all', L('Hammasi', 'All time', 'Всё время')],
            ] as const
          ).map(([p, label]) => (
            <button
              key={p}
              type="button"
              className={period === p ? 'is-on' : ''}
              onClick={() => setPeriod(p)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="edu-check">
          <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /> 🙈{' '}
          {L('Ballarni yashirish (proyektor uchun)', 'Hide scores (for projector)', 'Скрыть баллы')}
        </label>
      </div>
      <div className="edu-exit-sum">
        <div>
          <b>{list.length}</b>
          <small>{L('o‘yin', 'games', 'игр')}</small>
        </div>
        <div>
          <b>{hide ? '•••' : Math.round(total)}</b>
          <small>{L('normallashtirilgan ball', 'normalised points', 'норм. баллы')}</small>
        </div>
        <div>
          <b>
            {L('Daraja', 'Level', 'Уровень')} {level}
          </b>
          <small>{level >= 5 ? '🏆' : level >= 3 ? '🥈' : '🌱'}</small>
        </div>
      </div>
      {!list.length ? (
        <p className="edu-hint">
          {L(
            'Bu davrda o‘ynalgan o‘yin yo‘q. O‘yin maydonidagi o‘yinlarni o‘ynang — natijalar shu yerda yig‘iladi.',
            'No games in this period. Play games in the arena — results gather here.',
            'Нет игр за период.',
          )}
        </p>
      ) : (
        <table className="edu-table">
          <thead>
            <tr>
              <th>{L('O‘yin', 'Game', 'Игра')}</th>
              <th>{L('Marta', 'Plays', 'Раз')}</th>
              <th>{L('Eng yaxshi', 'Best', 'Лучший')}</th>
              <th>{L('Eng yaxshi %', 'Best %', 'Лучший %')}</th>
            </tr>
          </thead>
          <tbody>
            {[...byGame.entries()]
              .sort((a, b) => b[1].pct - a[1].pct)
              .map(([g, x]) => (
                <tr key={g}>
                  <td>{name(g)}</td>
                  <td>{x.n}</td>
                  <td>{hide ? '•••' : x.best}</td>
                  <td>
                    <span className="edu-pct">
                      <i style={{ width: x.pct + '%' }} />
                      {x.pct}%
                    </span>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      )}
      <p className="edu-hint">
        🔒{' '}
        {L(
          'Natijalar faqat shu qurilmada saqlanadi va hech kimga ko‘rsatilmaydi. Jonli testdagi umumiy reyting — xona ichida (boshlovchi ekranida). Kursning rasmiy reytingi — «Reyting» bo‘limida.',
          'Results stay on this device and are not shown to anyone. The live quiz ranking is inside the room. The official course ranking is under “Ranking”.',
          'Результаты хранятся только на этом устройстве. Официальный рейтинг — в разделе «Рейтинг».',
        )}
      </p>
    </div>
  );
}
