'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Shuffle, Volume2 } from 'lucide-react';
import { Button } from '../ui/button';
import {
  questionsFromPairs,
  SAMPLE_GROUPS,
  SAMPLE_SEQUENCES,
  SAMPLE_TEXT,
  SAMPLE_TF,
  type Group,
  type Pair,
  type Sequence,
  type TF,
} from '@/lib/edu/material';
import {
  DIRS_EASY,
  DIRS_HARD,
  DIRS_MEDIUM,
  lineCells,
  makeWordSearch,
  rng,
  sameCells,
  wordCells,
  type Cell,
} from '@/lib/edu/wordsearch';
import { PairsEditor, usePairs } from './material-ui';
import {
  escHtml,
  fmtTime,
  load,
  printHtml,
  PrintButton,
  recordResult,
  sameAns,
  save,
  shuffle,
  useL,
  lines,
} from './ui';
import { AnswerGrid } from './live-quiz';

/* 🧩 Interaktiv o'yinlar (EduMetod 3–12, 41, 44): bitta material — ko'p o'yin. Hammasi brauzerda ishlaydi
   (hisob shart emas), natija «🥇 Jonli reyting» tarixiga yoziladi, chop etiladigan varianti bor. */

function useClock(running: boolean) {
  const [t0, setT0] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  return { ms: now - t0, reset: () => (setT0(Date.now()), setNow(Date.now())) };
}
function Stat({ items }: { items: [string, string | number][] }) {
  return (
    <div className="edu-stats">
      {items.map(([k, v]) => (
        <span key={k}>
          {k}: <b>{v}</b>
        </span>
      ))}
    </div>
  );
}
function Win({ text, onAgain }: { text: string; onAgain: () => void }) {
  const L = useL();
  return (
    <div className="edu-win">
      <span aria-hidden="true">🎉</span>
      <p>{text}</p>
      <Button onClick={onAgain}>
        <RotateCcw size={15} /> {L('Qayta o‘ynash', 'Play again', 'Ещё раз')}
      </Button>
    </div>
  );
}

/* ---------- 3. Mosini topish ---------- */
export function Matching({ share }: { share?: string }) {
  const L = useL();
  const [pairs, setPairs] = usePairs(share);
  const [level, setLevel] = useState<6 | 10 | 99>(6);
  const [seed, setSeed] = useState(1);
  const set = useMemo(() => shuffle(pairs).slice(0, level), [pairs, level, seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const right = useMemo(() => shuffle(set.map((_, i) => i)), [set]);
  const [pick, setPick] = useState<number | null>(null);
  const [done, setDone] = useState<number[]>([]);
  const [bad, setBad] = useState<number | null>(null);
  const [miss, setMiss] = useState(0);
  const clock = useClock(done.length < set.length);
  useEffect(() => {
    setDone([]);
    setPick(null);
    setMiss(0);
    clock.reset();
  }, [set]); // eslint-disable-line react-hooks/exhaustive-deps
  const finished = set.length > 0 && done.length === set.length;
  const score = Math.max(
    0,
    done.length * 100 - miss * 20 + (finished ? Math.max(0, 300 - Math.round(clock.ms / 1000)) : 0),
  );
  useEffect(() => {
    if (finished) recordResult('matching', score, set.length * 100 + 300);
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (j: number) => {
    if (pick === null || done.includes(j)) return;
    if (pick === j) setDone([...done, j]);
    else {
      setBad(j);
      setMiss(miss + 1);
      setTimeout(() => setBad(null), 600);
    }
    setPick(null);
  };
  return (
    <div className="edu-game">
      <PairsEditor pairs={pairs} onChange={setPairs} tool="matching" />
      <div className="edu-row">
        <div className="edu-tabs">
          {([6, 10, 99] as const).map((n) => (
            <button
              key={n}
              type="button"
              className={level === n ? 'is-on' : ''}
              onClick={() => setLevel(n)}
            >
              {n === 6
                ? L('Oson', 'Easy', 'Легко')
                : n === 10
                  ? L('O‘rta', 'Medium', 'Средне')
                  : L('Qiyin (hammasi)', 'Hard (all)', 'Сложно (все)')}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={() => setSeed(seed + 1)}>
          <Shuffle size={15} /> {L('Aralashtirish', 'Shuffle', 'Перемешать')}
        </Button>
        <PrintButton
          onClick={() =>
            printHtml(
              L('Mosini topish', 'Matching', 'Найди пару'),
              '<h1>' +
                L('Mosini topish', 'Matching', 'Найди пару') +
                '</h1><p class="muted">' +
                L(
                  'Har bir atama oldiga mos ta’rif harfini yozing.',
                  'Write the letter of the matching meaning.',
                  'Впишите букву определения.',
                ) +
                '</p><table style="width:100%"><tr><td style="width:45%">' +
                set.map((p, i) => i + 1 + '. ' + escHtml(p.a) + ' ____').join('<br>') +
                '</td><td>' +
                right
                  .map((j, k) => String.fromCharCode(65 + k) + ') ' + escHtml(set[j].b))
                  .join('<br>') +
                '</td></tr></table>',
            )
          }
        />
      </div>
      <Stat
        items={[
          [L('Topildi', 'Found', 'Найдено'), done.length + ' / ' + set.length],
          [L('Xato', 'Mistakes', 'Ошибки'), miss],
          ['⏱', fmtTime(clock.ms)],
          ['⭐', score],
        ]}
      />
      {finished ? (
        <Win
          text={L(
            `Barchasi topildi! ${score} ball.`,
            `All matched! ${score} points.`,
            `Всё найдено! ${score} очков.`,
          )}
          onAgain={() => setSeed(seed + 1)}
        />
      ) : (
        <div className="edu-match">
          <ul>
            {set.map((p, i) => (
              <li key={i}>
                <button
                  type="button"
                  draggable={!done.includes(i)}
                  onDragStart={(e) => (e.dataTransfer.setData('text/plain', String(i)), setPick(i))}
                  className={
                    'edu-match-term' +
                    (pick === i ? ' is-on' : '') +
                    (done.includes(i) ? ' is-done' : '')
                  }
                  disabled={done.includes(i)}
                  onClick={() => setPick(pick === i ? null : i)}
                >
                  {p.a}
                </button>
              </li>
            ))}
          </ul>
          <ul>
            {right.map((j) => (
              <li key={j}>
                <button
                  type="button"
                  className={
                    'edu-match-def' +
                    (done.includes(j) ? ' is-done' : '') +
                    (bad === j ? ' is-bad' : '')
                  }
                  disabled={done.includes(j)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => (e.preventDefault(), choose(j))}
                  onClick={() => choose(j)}
                >
                  {set[j].b}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="edu-hint">
        {L(
          'Chapdagi atamani bosing (yoki sudrang), so‘ng o‘ngdagi mos ta’rifni bosing.',
          'Tap (or drag) a term on the left, then its meaning on the right.',
          'Нажмите термин слева, затем определение справа.',
        )}
      </p>
    </div>
  );
}

/* ---------- 4. So'zlarni qidirish ---------- */
export function WordSearchGame({ share }: { share?: string }) {
  const L = useL();
  const [pairs, setPairs] = usePairs(share);
  const [size, setSize] = useState(12);
  const [lvl, setLvl] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [clues, setClues] = useState(false);
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const words = useMemo(
    () =>
      pairs
        .filter((p) => wordCells(p.a).length >= 3 && wordCells(p.a).length <= size)
        .slice(0, Math.round(size * 0.9)),
    [pairs, size],
  );
  const ws = useMemo(
    () =>
      makeWordSearch(
        words.map((p) => p.a),
        size,
        lvl === 'easy' ? DIRS_EASY : lvl === 'medium' ? DIRS_MEDIUM : DIRS_HARD,
        rng(seed),
      ),
    [words, size, lvl, seed],
  );
  const [found, setFound] = useState<string[]>([]);
  const [start, setStart] = useState<Cell | null>(null);
  const [hover, setHover] = useState<Cell | null>(null);
  const clock = useClock(found.length < ws.placed.length);
  useEffect(() => {
    setFound([]);
    clock.reset();
  }, [ws]); // eslint-disable-line react-hooks/exhaustive-deps
  const finished = ws.placed.length > 0 && found.length === ws.placed.length;
  useEffect(() => {
    if (finished) recordResult('wordsearch', ws.placed.length * 100, ws.placed.length * 100);
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps
  const sel = start && hover ? lineCells(start, hover) || [start] : start ? [start] : [];
  const foundCells = new Set(
    ws.placed.filter((p) => found.includes(p.w)).flatMap((p) => p.cells.map((c) => c.join(','))),
  );
  const selSet = new Set(sel.map((c) => c.join(',')));
  const end = (c: Cell) => {
    if (!start) return;
    const line = lineCells(start, c);
    if (line) {
      const hit = ws.placed.find((p) => !found.includes(p.w) && sameCells(p.cells, line));
      if (hit) setFound([...found, hit.w]);
    }
    setStart(null);
    setHover(null);
  };
  const cellAt = (e: React.PointerEvent): Cell | null => {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-rc]');
    const v = el?.getAttribute('data-rc');
    return v ? (v.split(',').map(Number) as Cell) : null;
  };
  const print = (answers: boolean) =>
    printHtml(
      L('So‘zlarni qidirish', 'Word search', 'Поиск слов'),
      '<h1>' +
        L('So‘zlarni qidirish', 'Word search', 'Поиск слов') +
        '</h1><table style="border-collapse:collapse;margin:10px 0">' +
        ws.grid
          .map(
            (row, r) =>
              '<tr>' +
              row
                .map((ch, c) => {
                  const on =
                    answers && ws.placed.some((p) => p.cells.some(([a, b]) => a === r && b === c));
                  return (
                    '<td style="width:28px;height:28px;text-align:center;font-weight:700;' +
                    (on ? 'background:#fde68a' : '') +
                    '">' +
                    escHtml(ch) +
                    '</td>'
                  );
                })
                .join('') +
              '</tr>',
          )
          .join('') +
        '</table><h2>' +
        L('Topiladigan so‘zlar', 'Words to find', 'Слова') +
        '</h2><ol>' +
        ws.placed
          .map(
            (p) =>
              '<li>' +
              escHtml(clues ? words.find((x) => x.a === p.w)?.b || p.w : p.w) +
              (answers && clues ? ' — <b>' + escHtml(p.w) + '</b>' : '') +
              '</li>',
          )
          .join('') +
        '</ol>',
    );
  return (
    <div className="edu-game">
      <PairsEditor pairs={pairs} onChange={setPairs} tool="wordsearch" />
      <div className="edu-row">
        <select
          className="input"
          value={size}
          onChange={(e) => setSize(+e.target.value)}
          aria-label={L('Jadval o‘lchami', 'Grid size', 'Размер')}
        >
          {[8, 10, 12, 15, 18, 20].map((n) => (
            <option key={n} value={n}>
              {n}×{n}
            </option>
          ))}
        </select>
        <div className="edu-tabs">
          {(['easy', 'medium', 'hard'] as const).map((x) => (
            <button
              key={x}
              type="button"
              className={lvl === x ? 'is-on' : ''}
              onClick={() => setLvl(x)}
            >
              {x === 'easy'
                ? L('→ ↓', '→ ↓', '→ ↓')
                : x === 'medium'
                  ? L('+ diagonal', '+ diagonal', '+ диагональ')
                  : L('Barcha yo‘nalish', 'All directions', 'Все направления')}
            </button>
          ))}
        </div>
        <label className="edu-check">
          <input type="checkbox" checked={clues} onChange={(e) => setClues(e.target.checked)} />{' '}
          {L('Ta’rif bo‘yicha', 'By meaning', 'По определению')}
        </label>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSeed(Math.floor(Math.random() * 1e9))}
        >
          <Shuffle size={15} /> {L('Yangi jadval', 'New grid', 'Новая сетка')}
        </Button>
        <PrintButton onClick={() => print(false)} />
        <PrintButton
          onClick={() => print(true)}
          label={L('Javoblari bilan', 'With answers', 'С ответами')}
        />
      </div>
      <Stat
        items={[
          [L('Topildi', 'Found', 'Найдено'), found.length + ' / ' + ws.placed.length],
          ['⏱', fmtTime(clock.ms)],
        ]}
      />
      {finished && (
        <Win
          text={L('Barcha so‘zlar topildi!', 'All words found!', 'Все слова найдены!')}
          onAgain={() => setSeed(Math.floor(Math.random() * 1e9))}
        />
      )}
      <div className="edu-ws">
        <div
          className="edu-ws-grid"
          style={{ gridTemplateColumns: `repeat(${ws.size}, 1fr)` }}
          onPointerDown={(e) => {
            const c = cellAt(e);
            if (c)
              (setStart(c),
                setHover(c),
                (e.target as Element).releasePointerCapture?.(e.pointerId));
          }}
          onPointerMove={(e) => start && setHover(cellAt(e) || hover)}
          onPointerUp={(e) => end(cellAt(e) || hover || start!)}
        >
          {ws.grid.map((row, r) =>
            row.map((ch, c) => (
              <span
                key={r + '-' + c}
                data-rc={r + ',' + c}
                className={
                  (foundCells.has(r + ',' + c) ? 'is-found ' : '') +
                  (selSet.has(r + ',' + c) ? 'is-sel' : '')
                }
              >
                {ch}
              </span>
            )),
          )}
        </div>
        <ol className="edu-ws-words">
          {ws.placed.map((p) => (
            <li key={p.w} className={found.includes(p.w) ? 'is-found' : ''}>
              {clues && !found.includes(p.w) ? words.find((x) => x.a === p.w)?.b : p.w}
            </li>
          ))}
        </ol>
      </div>
      {ws.skipped.length > 0 && (
        <p className="edu-hint">
          ⚠️ {L('Sig‘madi', 'Did not fit', 'Не поместились')}: {ws.skipped.join(', ')}
        </p>
      )}
    </div>
  );
}

/* ---------- 5. Flesh-kartalar (Leitner takrorlash) ---------- */
const BOX_DAYS = [0, 1, 3, 7, 16];
type Boxes = Record<string, { b: number; due: number; seen: number }>;
function speak(text: string) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    const voices = speechSynthesis.getVoices();
    const v =
      voices.find((x) => /^uz/i.test(x.lang)) ||
      voices.find((x) => /^tr/i.test(x.lang)) ||
      voices.find((x) => /^ru/i.test(x.lang));
    if (v) u.voice = v;
    u.rate = 0.95;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {}
}
export function Flashcards({ share }: { share?: string }) {
  const L = useL();
  const [pairs, setPairs] = usePairs(share);
  const [boxes, setBoxes] = useState<Boxes>({});
  const [mode, setMode] = useState<'learn' | 'test' | 'write'>('learn');
  const [backFirst, setBackFirst] = useState(false);
  const [order, setOrder] = useState<number[]>([]);
  const [k, setK] = useState(0);
  const [flip, setFlip] = useState(false);
  const [typed, setTyped] = useState('');
  const [checked, setChecked] = useState<boolean | null>(null);
  useEffect(() => setBoxes(load<Boxes>('sq-edu-cards', {})), []);
  const now = Date.now();
  const due = (p: Pair) => (boxes[p.a]?.due || 0) <= now;
  useEffect(() => {
    // avval vaqti kelganlari, keyin qolganlari
    const idx = pairs.map((_, i) => i);
    setOrder([
      ...shuffle(idx.filter((i) => due(pairs[i]))),
      ...shuffle(idx.filter((i) => !due(pairs[i]))),
    ]);
    setK(0);
    setFlip(false);
  }, [pairs]); // eslint-disable-line react-hooks/exhaustive-deps
  const p = pairs[order[k] ?? 0];
  const mark = (level: 0 | 1 | 2) => {
    const cur = boxes[p.a] || { b: 0, due: 0, seen: 0 };
    const b = level === 2 ? Math.min(4, cur.b + 1) : level === 1 ? Math.max(1, cur.b) : 0;
    const next = { ...boxes, [p.a]: { b, due: now + BOX_DAYS[b] * 86400000, seen: cur.seen + 1 } };
    setBoxes(next);
    save('sq-edu-cards', next);
    setFlip(false);
    setTyped('');
    setChecked(null);
    setK((k + 1) % Math.max(1, order.length));
  };
  const known = pairs.filter((x) => (boxes[x.a]?.b || 0) >= 3).length;
  const learning = pairs.filter((x) => (boxes[x.a]?.b || 0) > 0 && (boxes[x.a]?.b || 0) < 3).length;
  const quiz = useMemo(() => questionsFromPairs(pairs), [pairs, k]); // eslint-disable-line react-hooks/exhaustive-deps
  const front = p ? (backFirst ? p.b : p.a) : '',
    back = p ? (backFirst ? p.a : p.b) : '';
  return (
    <div className="edu-game">
      <PairsEditor pairs={pairs} onChange={setPairs} tool="flashcards" />
      <div className="edu-row">
        <div className="edu-tabs">
          {(
            [
              ['learn', L('Kartalar', 'Cards', 'Карточки')],
              ['test', L('Test', 'Test', 'Тест')],
              ['write', L('Yozma', 'Write', 'Письменно')],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={mode === m ? 'is-on' : ''}
              onClick={() => (setMode(m), setChecked(null), setTyped(''))}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="edu-check">
          <input
            type="checkbox"
            checked={backFirst}
            onChange={(e) => setBackFirst(e.target.checked)}
          />{' '}
          {L('Avval ta’rif', 'Meaning first', 'Сначала определение')}
        </label>
        <Button size="sm" variant="outline" onClick={() => setOrder(shuffle(order))}>
          <Shuffle size={15} />
        </Button>
        <PrintButton
          onClick={() =>
            printHtml(
              L('Flesh-kartalar', 'Flashcards', 'Карточки'),
              '<table style="width:100%">' +
                pairs
                  .map(
                    (x) =>
                      '<tr><td style="width:35%;height:70px;font-weight:700;font-size:16px">' +
                      escHtml(x.a) +
                      '</td><td>' +
                      escHtml(x.b) +
                      '</td></tr>',
                  )
                  .join('') +
                '</table><p class="muted">' +
                L(
                  'Qirqing va buklang: oldida atama, orqasida ta’rif.',
                  'Cut and fold: term in front, meaning behind.',
                  'Разрежьте и сложите.',
                ) +
                '</p>',
            )
          }
        />
      </div>
      <Stat
        items={[
          [L('Bilaman', 'Known', 'Знаю'), known],
          [L('O‘rganyapman', 'Learning', 'Учу'), learning],
          [L('Yangi', 'New', 'Новые'), pairs.length - known - learning],
          [L('Bugun takrorlash', 'Due today', 'Сегодня'), pairs.filter(due).length],
        ]}
      />
      {p && mode === 'learn' && (
        <>
          <button
            type="button"
            className={'edu-card3d' + (flip ? ' is-flip' : '')}
            onClick={() => setFlip(!flip)}
            aria-label={L('Kartani aylantirish', 'Flip the card', 'Перевернуть')}
          >
            <span className="edu-card3d-in">
              <span className="edu-card3d-front">{front}</span>
              <span className="edu-card3d-back">{back}</span>
            </span>
          </button>
          <div className="edu-row center">
            <Button variant="outline" size="sm" onClick={() => speak(flip ? back : front)}>
              <Volume2 size={15} /> {L('Ovozli o‘qish', 'Read aloud', 'Озвучить')}
            </Button>
            <span className="edu-hint">
              {k + 1} / {order.length}
            </span>
          </div>
          <div className="edu-row center">
            <Button variant="outline" onClick={() => mark(0)}>
              😕 {L('Bilmayman', 'Don’t know', 'Не знаю')}
            </Button>
            <Button variant="outline" onClick={() => mark(1)}>
              🤔 {L('O‘rganyapman', 'Learning', 'Учу')}
            </Button>
            <Button onClick={() => mark(2)}>😎 {L('Bilaman', 'Know it', 'Знаю')}</Button>
          </div>
        </>
      )}
      {p && mode === 'test' && quiz[order[k]] && (
        <div className="edu-play">
          <h2 className="edu-play-q">{quiz[order[k]].t}</h2>
          <AnswerGrid
            key={k}
            options={quiz[order[k]].o}
            reveal={checked === null ? undefined : quiz[order[k]].c}
            disabled={checked !== null}
            onPick={(c) => setChecked(c[0] === quiz[order[k]].c[0])}
          />
          {checked !== null && (
            <div className="edu-row center">
              <b className={checked ? 'success-text' : 'edu-warn'}>{checked ? '✅' : '❌'}</b>
              <Button onClick={() => mark(checked ? 2 : 0)}>
                {L('Keyingi', 'Next', 'Далее')} →
              </Button>
            </div>
          )}
        </div>
      )}
      {p && mode === 'write' && (
        <form
          className="edu-play edu-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (checked === null) setChecked(sameAns(typed, p.a));
            else mark(checked ? 2 : 0);
          }}
        >
          <h2 className="edu-play-q">{p.b}</h2>
          <input
            className="input"
            autoFocus
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={L('Atamani yozing', 'Type the term', 'Впишите термин')}
          />
          {checked !== null && (
            <p className={checked ? 'success-text' : 'edu-warn'}>
              {checked
                ? '✅ ' + L('To‘g‘ri!', 'Correct!', 'Верно!')
                : '❌ ' + L('To‘g‘ri javob', 'Answer', 'Ответ') + ': ' + p.a}
            </p>
          )}
          <Button>
            {checked === null
              ? L('Tekshirish', 'Check', 'Проверить')
              : L('Keyingi', 'Next', 'Далее')}
          </Button>
        </form>
      )}
    </div>
  );
}

/* ---------- 7. To'g'ri yoki noto'g'ri ---------- */
export function TrueFalse() {
  const L = useL();
  const [items, setItems] = useState<TF[]>(SAMPLE_TF);
  const [text, setText] = useState('');
  const [edit, setEdit] = useState(false);
  const [order, setOrder] = useState<number[]>(() => items.map((_, i) => i));
  const [k, setK] = useState(0);
  const [ans, setAns] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [right, setRight] = useState(0);
  const [sec, setSec] = useState(15);
  const [t0, setT0] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const s = load<TF[] | null>('sq-edu-tf', null);
    if (s?.length) setItems(s);
  }, []);
  useEffect(() => {
    setOrder(shuffle(items.map((_, i) => i)));
    setK(0);
    setScore(0);
    setRight(0);
    setStreak(0);
    setAns(null);
    setT0(Date.now());
  }, [items]);
  useEffect(() => {
    if (ans !== null) return;
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, [ans]);
  const it = items[order[k]];
  const left = Math.max(0, sec * 1000 - (now - t0));
  useEffect(() => {
    if (ans === null && it && !left) answer(null);
  }, [left]); // eslint-disable-line react-hooks/exhaustive-deps
  function answer(v: boolean | null) {
    const ok = v !== null && v === it.v;
    setAns(v === null ? !it.v : v);
    if (ok) {
      const st = streak + 1;
      setStreak(st);
      setRight(right + 1);
      setScore(score + 100 + Math.round((left / (sec * 1000)) * 50) + Math.min(100, (st - 1) * 20));
    } else setStreak(0);
  }
  const done = k >= order.length;
  useEffect(() => {
    if (done && order.length) recordResult('truefalse', score, order.length * 250);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="edu-game">
      <div className="edu-row">
        <span className="edu-material-info">
          📦 {items.length} {L('ta tasdiq', 'statements', 'утверждений')}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => (
            setText(
              items.map((x) => (x.v ? '+ ' : '- ') + x.s + (x.e ? ' | ' + x.e : '')).join('\n'),
            ),
            setEdit(!edit)
          )}
        >
          ✏️ {L('Materialni o‘zgartirish', 'Edit material', 'Изменить')}
        </Button>
        <select
          className="input"
          value={sec}
          onChange={(e) => setSec(+e.target.value)}
          aria-label={L('Vaqt', 'Time', 'Время')}
        >
          {[10, 15, 20, 30].map((s) => (
            <option key={s} value={s}>
              ⏱ {s}s
            </option>
          ))}
        </select>
      </div>
      {edit && (
        <div className="panel edu-bulk">
          <textarea
            className="input"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="edu-hint">
            {L(
              'Har qatorda: «+ to‘g‘ri tasdiq» yoki «- noto‘g‘ri tasdiq», izoh «|» dan keyin.',
              'Per line: “+ true statement” or “- false statement”, explanation after “|”.',
              'По строке: «+ верно» или «- неверно», пояснение после «|».',
            )}
          </p>
          <Button
            onClick={() => {
              const xs = lines(text)
                .map((l) => {
                  const m = l.match(/^([+-]|✅|❌)\s*(.+?)(?:\s*\|\s*(.+))?$/);
                  return m
                    ? { s: m[2], v: m[1] === '+' || m[1] === '✅', ...(m[3] ? { e: m[3] } : {}) }
                    : null;
                })
                .filter(Boolean) as TF[];
              if (xs.length >= 2) (setItems(xs), save('sq-edu-tf', xs), setEdit(false));
            }}
          >
            {L('Qo‘llash', 'Apply', 'Применить')}
          </Button>
        </div>
      )}
      <Stat
        items={[
          [L('Savol', 'Item', 'Вопрос'), Math.min(k + 1, order.length) + ' / ' + order.length],
          ['🔥', streak],
          ['⭐', score],
        ]}
      />
      {done ? (
        <Win
          text={L(
            `${right} / ${order.length} to‘g‘ri · ${score} ball`,
            `${right} / ${order.length} right · ${score} points`,
            `${right} / ${order.length} верно · ${score} очков`,
          )}
          onAgain={() => setItems([...items])}
        />
      ) : (
        it && (
          <div className="edu-play">
            {ans === null && (
              <div className="edu-timebar">
                <i style={{ width: (100 * left) / (sec * 1000) + '%' }} />
              </div>
            )}
            <h2 className="edu-play-q big">{it.s}</h2>
            {ans === null ? (
              <div className="edu-tf">
                <button type="button" className="is-true" onClick={() => answer(true)}>
                  ✔ {L('To‘g‘ri', 'True', 'Верно')}
                </button>
                <button type="button" className="is-false" onClick={() => answer(false)}>
                  ✖ {L('Noto‘g‘ri', 'False', 'Неверно')}
                </button>
              </div>
            ) : (
              <div className="edu-row center">
                <p className={ans === it.v ? 'success-text' : 'edu-warn'}>
                  {ans === it.v
                    ? '✅ ' + L('To‘g‘ri!', 'Correct!', 'Верно!')
                    : '❌ ' +
                      L('Aslida', 'Actually', 'На самом деле') +
                      ': ' +
                      (it.v ? L('to‘g‘ri', 'true', 'верно') : L('noto‘g‘ri', 'false', 'неверно'))}
                  {it.e && <small className="edu-hint"> — {it.e}</small>}
                </p>
                <Button
                  onClick={() => (setK(k + 1), setAns(null), setT0(Date.now()), setNow(Date.now()))}
                >
                  {L('Keyingi', 'Next', 'Далее')} →
                </Button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

/* ---------- 8. Anagramma ---------- */
function scramble(cells: string[]) {
  if (cells.length < 2) return cells;
  for (let t = 0; t < 20; t++) {
    const s = shuffle(cells);
    if (s.join('') !== cells.join('')) return s;
  }
  return cells.slice().reverse();
}
export function Anagram({ share }: { share?: string }) {
  const L = useL();
  const [pairs, setPairs] = usePairs(share);
  const [lvl, setLvl] = useState<'easy' | 'hard'>('easy');
  const list = useMemo(
    () =>
      shuffle(
        pairs.filter((p) => {
          const n = wordCells(p.a).length;
          return lvl === 'easy' ? n >= 3 && n <= 7 : n >= 6;
        }),
      ),
    [pairs, lvl],
  );
  const [k, setK] = useState(0);
  const p = list[k];
  const cells = useMemo(() => (p ? wordCells(p.a) : []), [p]);
  const [pool, setPool] = useState<{ ch: string; used: boolean }[]>([]);
  const [built, setBuilt] = useState<number[]>([]);
  const [hint, setHint] = useState(0);
  const [score, setScore] = useState(0);
  const [state, setState] = useState<'' | 'ok' | 'bad'>('');
  useEffect(() => {
    setPool(scramble(cells).map((ch) => ({ ch, used: false })));
    setBuilt([]);
    setHint(0);
    setState('');
  }, [cells]);
  const word = built.map((i) => pool[i]?.ch).join('');
  useEffect(() => {
    if (built.length && built.length === cells.length) {
      if (word === cells.join('')) {
        setState('ok');
        setScore((s) => s + Math.max(20, 100 - hint * 30));
      } else setState('bad');
    }
  }, [built]); // eslint-disable-line react-hooks/exhaustive-deps
  const tap = (i: number) => {
    if (pool[i].used || state === 'ok') return;
    setPool(pool.map((x, j) => (j === i ? { ...x, used: true } : x)));
    setBuilt([...built, i]);
    setState('');
  };
  const back = () => {
    const i = built[built.length - 1];
    if (i === undefined) return;
    setPool(pool.map((x, j) => (j === i ? { ...x, used: false } : x)));
    setBuilt(built.slice(0, -1));
    setState('');
  };
  const done = k >= list.length;
  useEffect(() => {
    if (done && list.length) recordResult('anagram', score, list.length * 100);
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="edu-game">
      <PairsEditor pairs={pairs} onChange={setPairs} tool="anagram" />
      <div className="edu-row">
        <div className="edu-tabs">
          <button
            type="button"
            className={lvl === 'easy' ? 'is-on' : ''}
            onClick={() => (setLvl('easy'), setK(0), setScore(0))}
          >
            {L('Qisqa so‘zlar', 'Short words', 'Короткие')}
          </button>
          <button
            type="button"
            className={lvl === 'hard' ? 'is-on' : ''}
            onClick={() => (setLvl('hard'), setK(0), setScore(0))}
          >
            {L('Uzun so‘zlar', 'Long words', 'Длинные')}
          </button>
        </div>
        <Stat
          items={[
            [L('So‘z', 'Word', 'Слово'), Math.min(k + 1, list.length) + ' / ' + list.length],
            ['⭐', score],
          ]}
        />
      </div>
      {!list.length ? (
        <p className="edu-hint">
          {L(
            'Bu darajaga mos so‘z yo‘q — materialni o‘zgartiring.',
            'No words fit this level.',
            'Нет подходящих слов.',
          )}
        </p>
      ) : done ? (
        <Win
          text={L(`Tugadi! ${score} ball.`, `Done! ${score} points.`, `Готово! ${score} очков.`)}
          onAgain={() => (setK(0), setScore(0))}
        />
      ) : (
        <div className="edu-play">
          <p className="edu-clue">💡 {p.b}</p>
          <div className={'edu-anagram-built' + (state ? ' is-' + state : '')}>
            {cells.map((_, i) => (
              <span key={i}>{i < hint && !built.length ? cells[i] : pool[built[i]]?.ch || ''}</span>
            ))}
          </div>
          <div className="edu-anagram-pool">
            {pool.map((x, i) => (
              <button key={i} type="button" disabled={x.used} onClick={() => tap(i)}>
                {x.ch}
              </button>
            ))}
          </div>
          <div className="edu-row center">
            <Button variant="outline" onClick={back} disabled={!built.length || state === 'ok'}>
              ⌫
            </Button>
            <Button
              variant="outline"
              disabled={hint >= cells.length - 1 || state === 'ok'}
              onClick={() => setHint(hint + 1)}
            >
              🔤 {L('Harf ochish', 'Reveal a letter', 'Открыть букву')}
            </Button>
            {state === 'ok' ? (
              <Button onClick={() => setK(k + 1)}>{L('Keyingi', 'Next', 'Далее')} →</Button>
            ) : (
              <Button variant="outline" onClick={() => setK(k + 1)}>
                {L('O‘tkazib yuborish', 'Skip', 'Пропустить')}
              </Button>
            )}
          </div>
          {state === 'ok' && <p className="success-text">✅ {p.a}</p>}
          {state === 'bad' && (
            <p className="edu-warn">
              ❌{' '}
              {L(
                'Boshqacha tartib — ⌫ bilan tuzating',
                'Not quite — fix it with ⌫',
                'Не так — исправьте ⌫',
              )}
            </p>
          )}
          {hint > 0 && (
            <p className="edu-hint">
              {L('Boshi', 'Starts with', 'Начало')}: <b>{cells.slice(0, hint).join('')}</b>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- 11. Xotira o'yini ---------- */
export function Memory({ share }: { share?: string }) {
  const L = useL();
  const [pairs, setPairs] = usePairs(share);
  const [grid, setGrid] = useState<8 | 12 | 18>(8);
  const [teams, setTeams] = useState(0);
  const [seed, setSeed] = useState(0);
  const cards = useMemo(() => {
    const set = shuffle(pairs).slice(0, grid);
    return shuffle(
      set.flatMap((p, i) => [
        { pair: i, text: p.a, term: true },
        { pair: i, text: p.b, term: false },
      ]),
    );
  }, [pairs, grid, seed]);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<Record<number, number>>({});
  const [moves, setMoves] = useState(0);
  const [turn, setTurn] = useState(0);
  const [pts, setPts] = useState<number[]>([0, 0, 0, 0]);
  const clock = useClock(Object.keys(found).length < grid);
  useEffect(() => {
    setOpen([]);
    setFound({});
    setMoves(0);
    setTurn(0);
    setPts([0, 0, 0, 0]);
    clock.reset();
  }, [cards]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open.length !== 2) return;
    const [a, b] = open;
    if (cards[a].pair === cards[b].pair) {
      setFound((f) => ({ ...f, [cards[a].pair]: turn }));
      if (teams) setPts((p) => p.map((v, i) => (i === turn ? v + 1 : v)));
      setOpen([]);
    } else {
      const t = setTimeout(() => {
        setOpen([]);
        if (teams) setTurn((x) => (x + 1) % teams);
      }, 900);
      return () => clearTimeout(t);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = Object.keys(found).length;
  const finished = n === Math.min(grid, pairs.length);
  const best = load<Record<string, number>>('sq-edu-mem-best', {});
  useEffect(() => {
    if (!finished || teams) return;
    recordResult('memory', Math.max(10, grid * 100 - moves * 5), grid * 100);
    if (!best[grid] || moves < best[grid]) save('sq-edu-mem-best', { ...best, [grid]: moves });
  }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps
  const cols = grid === 8 ? 4 : grid === 12 ? 6 : 6;
  return (
    <div className="edu-game">
      <PairsEditor pairs={pairs} onChange={setPairs} tool="memory" />
      <div className="edu-row">
        <div className="edu-tabs">
          {([8, 12, 18] as const).map((g) => (
            <button
              key={g}
              type="button"
              className={grid === g ? 'is-on' : ''}
              onClick={() => setGrid(g)}
            >
              {g === 8 ? '4×4' : g === 12 ? '4×6' : '6×6'}
            </button>
          ))}
        </div>
        <select
          className="input"
          value={teams}
          onChange={(e) => (setTeams(+e.target.value), setSeed(seed + 1))}
          aria-label={L('Rejim', 'Mode', 'Режим')}
        >
          <option value={0}>{L('Yakka', 'Solo', 'Один')}</option>
          <option value={2}>{L('2 jamoa', '2 teams', '2 команды')}</option>
          <option value={3}>{L('3 jamoa', '3 teams', '3 команды')}</option>
          <option value={4}>{L('4 jamoa', '4 teams', '4 команды')}</option>
        </select>
        <Button size="sm" variant="outline" onClick={() => setSeed(seed + 1)}>
          <RotateCcw size={15} />
        </Button>
      </div>
      <Stat
        items={[
          [L('Juftlar', 'Pairs', 'Пары'), n + ' / ' + Math.min(grid, pairs.length)],
          [L('Yurish', 'Moves', 'Ходы'), moves],
          ['⏱', fmtTime(clock.ms)],
          ...(teams
            ? []
            : ([[L('Rekord', 'Record', 'Рекорд'), best[grid] ?? '—']] as [
                string,
                string | number,
              ][])),
        ]}
      />
      {teams > 0 && (
        <div className="edu-teambar">
          {Array.from({ length: teams }, (_, i) => (
            <span key={i} className={'team-' + i + (turn === i ? ' is-on' : '')}>
              {L('Jamoa', 'Team', 'Команда')} {i + 1}: <b>{pts[i]}</b>
            </span>
          ))}
        </div>
      )}
      {finished ? (
        <Win
          text={
            teams
              ? L('O‘yin tugadi!', 'Game over!', 'Игра окончена!') +
                ' ' +
                pts
                  .slice(0, teams)
                  .map((v, i) => i + 1 + ': ' + v)
                  .join(' · ')
              : L(
                  `${moves} ta yurishda topildi!`,
                  `Found in ${moves} moves!`,
                  `Найдено за ${moves} ходов!`,
                )
          }
          onAgain={() => setSeed(seed + 1)}
        />
      ) : (
        <div className="edu-memory" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
          {cards.map((c, i) => {
            const shown = open.includes(i) || found[c.pair] !== undefined;
            return (
              <button
                key={i}
                type="button"
                className={
                  'edu-mem-card' +
                  (shown ? ' is-open' : '') +
                  (found[c.pair] !== undefined ? ' is-found team-' + found[c.pair] : '') +
                  (c.term ? ' is-term' : '')
                }
                disabled={shown || open.length === 2}
                onClick={() => (setOpen([...open, i]), open.length === 1 && setMoves(moves + 1))}
              >
                {shown ? c.text : '✦'}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------- 12. Bo'sh joyni to'ldirish ---------- */
type Blank = { ans: string[] };
export function parseBlanks(text: string) {
  const parts: (string | Blank)[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]/g)) {
    parts.push(text.slice(last, m.index));
    parts.push({
      ans: m[1]
        .split('|')
        .map((x) => x.trim())
        .filter(Boolean),
    });
    last = (m.index || 0) + m[0].length;
  }
  parts.push(text.slice(last));
  return parts;
}
export function Blanks() {
  const L = useL();
  const [text, setText] = useState(SAMPLE_TEXT);
  const [draft, setDraft] = useState('');
  const [auto, setAuto] = useState('');
  const [edit, setEdit] = useState(false);
  const [mode, setMode] = useState<'type' | 'choose' | 'drag'>('type');
  const [vals, setVals] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    const s = load<string>('sq-edu-blanks', '');
    if (s) setText(s);
  }, []);
  const parts = useMemo(() => parseBlanks(text), [text]);
  const blanks = parts.map((p, i) => (typeof p === 'string' ? -1 : i)).filter((i) => i >= 0);
  const bank = useMemo(() => shuffle(blanks.map((i) => (parts[i] as Blank).ans[0])), [text]); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = (i: number) => (parts[i] as Blank).ans.some((a) => sameAns(a, vals[i] || ''));
  const score = blanks.filter(ok).length;
  useEffect(() => {
    setVals({});
    setChecked(false);
  }, [text, mode]);
  const used = new Set(Object.values(vals));
  const print = (answers: boolean) =>
    printHtml(
      L('Bo‘sh joyni to‘ldiring', 'Fill in the blanks', 'Заполните пропуски'),
      '<h1>' +
        L('Bo‘sh joyni to‘ldiring', 'Fill in the blanks', 'Заполните пропуски') +
        '</h1><p style="font-size:16px;line-height:2">' +
        parts
          .map((p) =>
            typeof p === 'string'
              ? escHtml(p)
              : answers
                ? '<b><u>' + escHtml(p.ans[0]) + '</u></b>'
                : '______________',
          )
          .join('') +
        '</p>' +
        (answers
          ? ''
          : '<p class="muted">' +
            L('So‘zlar', 'Words', 'Слова') +
            ': ' +
            bank.map(escHtml).join(' · ') +
            '</p>'),
    );
  return (
    <div className="edu-game">
      <div className="edu-row">
        <span className="edu-material-info">
          📦 {blanks.length} {L('ta bo‘sh joy', 'blanks', 'пропусков')}
        </span>
        <Button
          size="sm"
          variant={edit ? 'default' : 'outline'}
          onClick={() => (setDraft(text), setEdit(!edit))}
        >
          ✏️ {L('Matnni o‘zgartirish', 'Edit text', 'Изменить текст')}
        </Button>
        <div className="edu-tabs">
          {(
            [
              ['type', L('Yozish', 'Type', 'Вписать')],
              ['choose', L('Tanlash', 'Choose', 'Выбрать')],
              ['drag', L('Sudrash', 'Drag', 'Перетащить')],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={mode === m ? 'is-on' : ''}
              onClick={() => setMode(m)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="edu-check">
          <input type="checkbox" checked={hint} onChange={(e) => setHint(e.target.checked)} />{' '}
          {L('Harflar soni', 'Letter count', 'Число букв')}
        </label>
        <PrintButton onClick={() => print(false)} />
        <PrintButton
          onClick={() => print(true)}
          label={L('Javoblari bilan', 'With answers', 'С ответами')}
        />
      </div>
      {edit && (
        <div className="panel edu-bulk">
          <textarea
            className="input"
            rows={6}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <p className="edu-hint">
            {L(
              'Bo‘sh qoldiriladigan so‘zni [kvadrat qavsga] oling. Bir nechta to‘g‘ri javob: [tushum|daromad].',
              'Put words to hide in [brackets]. Several answers: [revenue|income].',
              'Скрываемое слово в [скобках]. Варианты: [а|б].',
            )}
          </p>
          <div className="edu-row">
            <input
              className="input"
              value={auto}
              onChange={(e) => setAuto(e.target.value)}
              placeholder={L(
                'Yoki kalit so‘zlar (vergul bilan) — avtomatik',
                'Or key words (comma-separated) — automatic',
                'Или ключевые слова через запятую',
              )}
            />
            <Button
              variant="outline"
              disabled={!auto.trim()}
              onClick={() => {
                let t = draft.replace(/\[([^\]|]+)(\|[^\]]*)?\]/g, '$1');
                for (const w of auto
                  .split(',')
                  .map((x) => x.trim())
                  .filter(Boolean))
                  t = t.replace(
                    new RegExp(
                      '(^|[^\\p{L}])(' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![\\p{L}])',
                      'giu',
                    ),
                    '$1[$2]',
                  );
                setDraft(t);
              }}
            >
              ⚙️ {L('Avtomatik belgilash', 'Mark automatically', 'Отметить')}
            </Button>
            <Button
              disabled={!/\[[^\]]+\]/.test(draft)}
              onClick={() => (setText(draft), save('sq-edu-blanks', draft), setEdit(false))}
            >
              {L('Qo‘llash', 'Apply', 'Применить')}
            </Button>
          </div>
        </div>
      )}
      {mode === 'drag' && (
        <div className="edu-bank">
          {bank.map((w, k) => (
            <span
              key={k}
              draggable={!used.has(w)}
              className={used.has(w) ? 'is-used' : ''}
              onDragStart={(e) => e.dataTransfer.setData('text/plain', w)}
            >
              {w}
            </span>
          ))}
        </div>
      )}
      <p className="edu-blanks">
        {parts.map((p, i) =>
          typeof p === 'string' ? (
            <span key={i}>{p}</span>
          ) : (
            <span key={i} className={'edu-blank' + (checked ? (ok(i) ? ' is-ok' : ' is-bad') : '')}>
              {mode === 'choose' ? (
                <select
                  value={vals[i] || ''}
                  onChange={(e) => setVals({ ...vals, [i]: e.target.value })}
                  aria-label={L('Bo‘sh joy', 'Blank', 'Пропуск')}
                >
                  <option value="">…</option>
                  {bank.map((w, k) => (
                    <option key={k} value={w}>
                      {w}
                    </option>
                  ))}
                </select>
              ) : mode === 'drag' ? (
                <span
                  className="edu-drop"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => (
                    e.preventDefault(),
                    setVals({ ...vals, [i]: e.dataTransfer.getData('text/plain') })
                  )}
                  onClick={() => setVals({ ...vals, [i]: '' })}
                >
                  {vals[i] || (hint ? '_'.repeat(p.ans[0].length) : '⬚⬚⬚')}
                </span>
              ) : (
                <input
                  value={vals[i] || ''}
                  onChange={(e) => setVals({ ...vals, [i]: e.target.value })}
                  size={Math.max(6, p.ans[0].length)}
                  placeholder={hint ? p.ans[0].length + ' ' + L('harf', 'letters', 'букв') : ''}
                  aria-label={L('Bo‘sh joy', 'Blank', 'Пропуск')}
                />
              )}
              {checked && !ok(i) && <small className="edu-blank-ans">{p.ans[0]}</small>}
            </span>
          ),
        )}
      </p>
      <div className="edu-row center">
        <Button
          onClick={() => {
            setChecked(true);
            recordResult('blanks', score * 100, blanks.length * 100);
          }}
        >
          {L('Tekshirish', 'Check', 'Проверить')}
        </Button>
        <Button variant="outline" onClick={() => (setVals({}), setChecked(false))}>
          <RotateCcw size={15} />
        </Button>
        {checked && (
          <b>
            {score} / {blanks.length}
          </b>
        )}
      </div>
    </div>
  );
}

/* ---------- 10. Ketma-ketlik ---------- */
export function Ordering() {
  const L = useL();
  const [seqs, setSeqs] = useState<Sequence[]>(SAMPLE_SEQUENCES);
  const [k, setK] = useState(0);
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState('');
  const seq = seqs[k % seqs.length];
  const [order, setOrder] = useState<string[]>([]);
  const [checked, setChecked] = useState(false);
  const [drag, setDrag] = useState<number | null>(null);
  useEffect(() => {
    const s = load<Sequence[] | null>('sq-edu-seq', null);
    if (s?.length) setSeqs(s);
  }, []);
  useEffect(() => {
    if (!seq) return;
    let s = shuffle(seq.steps);
    for (let t = 0; t < 10 && s.join() === seq.steps.join(); t++) s = shuffle(seq.steps);
    setOrder(s);
    setChecked(false);
  }, [seq]);
  if (!seq) return null;
  const right = order.filter((x, i) => x === seq.steps[i]).length;
  const move = (a: number, b: number) => {
    const x = order.slice();
    const [v] = x.splice(a, 1);
    x.splice(b, 0, v);
    setOrder(x);
    setChecked(false);
  };
  return (
    <div className="edu-game">
      <div className="edu-row">
        <select
          className="input"
          value={k}
          onChange={(e) => setK(+e.target.value)}
          aria-label={L('Mavzu', 'Set', 'Набор')}
        >
          {seqs.map((s, i) => (
            <option key={i} value={i}>
              {s.title}
            </option>
          ))}
        </select>
        <Button
          size="sm"
          variant="outline"
          onClick={() => (
            setText(seqs.map((s) => '# ' + s.title + '\n' + s.steps.join('\n')).join('\n\n')),
            setEdit(!edit)
          )}
        >
          ✏️ {L('Materialni o‘zgartirish', 'Edit material', 'Изменить')}
        </Button>
      </div>
      {edit && (
        <div className="panel edu-bulk">
          <textarea
            className="input"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="edu-hint">
            {L(
              'Har to‘plam «# Nomi» bilan boshlanadi, keyin qadamlar to‘g‘ri tartibda (har qatorda bittasi).',
              'Each set starts with “# Title”, then the steps in the right order.',
              'Каждый набор: «# Название», затем шаги по порядку.',
            )}
          </p>
          <Button
            onClick={() => {
              const xs = text
                .split(/^#\s*/m)
                .map((b) => lines(b))
                .filter((b) => b.length >= 3)
                .map((b) => ({ title: b[0], steps: b.slice(1, 13) }));
              if (xs.length) (setSeqs(xs), save('sq-edu-seq', xs), setK(0), setEdit(false));
            }}
          >
            {L('Qo‘llash', 'Apply', 'Применить')}
          </Button>
        </div>
      )}
      <h2 className="edu-play-q">{seq.title}</h2>
      <ol className="edu-order">
        {order.map((x, i) => (
          <li
            key={x}
            draggable
            onDragStart={() => setDrag(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => drag !== null && move(drag, i)}
            className={checked ? (x === seq.steps[i] ? 'is-ok' : 'is-bad') : ''}
          >
            <span className="edu-order-n">{i + 1}</span>
            <span className="edu-order-t">{x}</span>
            <button type="button" aria-label="↑" disabled={!i} onClick={() => move(i, i - 1)}>
              ↑
            </button>
            <button
              type="button"
              aria-label="↓"
              disabled={i === order.length - 1}
              onClick={() => move(i, i + 1)}
            >
              ↓
            </button>
          </li>
        ))}
      </ol>
      <div className="edu-row center">
        <Button
          onClick={() => (
            setChecked(true),
            recordResult('ordering', right * 100, order.length * 100)
          )}
        >
          {L('Tekshirish', 'Check', 'Проверить')}
        </Button>
        {checked && (
          <b>
            {right} / {order.length} {L('to‘g‘ri joyda', 'in place', 'на месте')}
          </b>
        )}
        {checked && right === order.length && seqs.length > 1 && (
          <Button onClick={() => setK(k + 1)}>{L('Keyingi', 'Next', 'Далее')} →</Button>
        )}
      </div>
    </div>
  );
}

/* ---------- 41. So'zlarni guruhlash ---------- */
export function Sorting() {
  const L = useL();
  const [groups, setGroups] = useState<Group[]>(SAMPLE_GROUPS);
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState('');
  const [place, setPlace] = useState<Record<string, number>>({});
  const [pick, setPick] = useState('');
  const [checked, setChecked] = useState(false);
  const [seed, setSeed] = useState(0);
  useEffect(() => {
    const s = load<Group[] | null>('sq-edu-groups', null);
    if (s?.length) setGroups(s);
  }, []);
  const items = useMemo(
    () => shuffle(groups.flatMap((g, gi) => g.items.map((t) => ({ t, gi })))),
    [groups, seed],
  );
  useEffect(() => (setPlace({}), setChecked(false)), [items]);
  const clock = useClock(!checked);
  const pool = items.filter((x) => place[x.t] === undefined);
  const right = items.filter((x) => place[x.t] === x.gi).length;
  const drop = (gi: number, t = pick) => {
    if (!t) return;
    setPlace({ ...place, [t]: gi });
    setPick('');
    setChecked(false);
  };
  return (
    <div className="edu-game">
      <div className="edu-row">
        <span className="edu-material-info">
          📦 {groups.length} {L('guruh', 'groups', 'групп')} · {items.length}{' '}
          {L('element', 'items', 'элементов')}
        </span>
        <Button
          size="sm"
          variant="outline"
          onClick={() => (
            setText(groups.map((g) => g.name + ': ' + g.items.join(', ')).join('\n')),
            setEdit(!edit)
          )}
        >
          ✏️ {L('Materialni o‘zgartirish', 'Edit material', 'Изменить')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setSeed(seed + 1)}>
          <Shuffle size={15} />
        </Button>
        <span className="edu-hint">⏱ {fmtTime(clock.ms)}</span>
      </div>
      {edit && (
        <div className="panel edu-bulk">
          <textarea
            className="input"
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="edu-hint">
            {L(
              'Har qatorda: Guruh nomi: element1, element2, …',
              'Per line: Group: item1, item2, …',
              'По строке: Группа: элемент1, элемент2, …',
            )}
          </p>
          <Button
            onClick={() => {
              const gs = lines(text)
                .map((l) => l.split(':'))
                .filter((p) => p.length >= 2)
                .map((p) => ({
                  name: p[0].trim(),
                  items: p
                    .slice(1)
                    .join(':')
                    .split(/[,;]/)
                    .map((x) => x.trim())
                    .filter(Boolean),
                }))
                .filter((g) => g.name && g.items.length);
              if (gs.length >= 2) (setGroups(gs), save('sq-edu-groups', gs), setEdit(false));
            }}
          >
            {L('Qo‘llash', 'Apply', 'Применить')}
          </Button>
        </div>
      )}
      <div className="edu-bank">
        {pool.map((x) => (
          <button
            key={x.t}
            type="button"
            draggable
            onDragStart={(e) => (e.dataTransfer.setData('text/plain', x.t), setPick(x.t))}
            className={pick === x.t ? 'is-on' : ''}
            onClick={() => setPick(pick === x.t ? '' : x.t)}
          >
            {x.t}
          </button>
        ))}
        {!pool.length && (
          <span className="edu-hint">✔ {L('Hammasi joylandi', 'All placed', 'Всё размещено')}</span>
        )}
      </div>
      <div className={'edu-sort n' + groups.length}>
        {groups.map((g, gi) => (
          <section
            key={gi}
            className={
              'edu-sort-box tone-' + ['green', 'blue', 'amber', 'pink', 'violet', 'teal'][gi % 6]
            }
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => (e.preventDefault(), drop(gi, e.dataTransfer.getData('text/plain')))}
            onClick={() => drop(gi)}
          >
            <h3>{g.name}</h3>
            <ul>
              {items
                .filter((x) => place[x.t] === gi)
                .map((x) => (
                  <li key={x.t} className={checked ? (x.gi === gi ? 'is-ok' : 'is-bad') : ''}>
                    {x.t}
                    <button
                      type="button"
                      aria-label={L('Qaytarish', 'Return', 'Вернуть')}
                      onClick={(e) => (
                        e.stopPropagation(),
                        setPlace(
                          Object.fromEntries(Object.entries(place).filter(([k]) => k !== x.t)),
                        )
                      )}
                    >
                      ×
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="edu-row center">
        <Button
          disabled={pool.length > 0}
          onClick={() => (
            setChecked(true),
            recordResult('sorting', right * 100, items.length * 100)
          )}
        >
          {L('Tekshirish', 'Check', 'Проверить')}
        </Button>
        {checked && (
          <b>
            {right} / {items.length}
          </b>
        )}
      </div>
      <p className="edu-hint">
        {L(
          'Elementni bosing (yoki sudrang), so‘ng kerakli guruh ustiga bosing.',
          'Tap (or drag) an item, then tap its group.',
          'Нажмите элемент, затем группу.',
        )}
      </p>
    </div>
  );
}

/* ---------- 44. Ta'limiy bingo ---------- */
export function Bingo({ share }: { share?: string }) {
  const L = useL();
  const [pairs, setPairs] = usePairs(share);
  const [n, setN] = useState<3 | 4 | 5>(4);
  const [mode, setMode] = useState<'card' | 'caller'>('card');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e9));
  const card = useMemo(() => shuffle(pairs, rng(seed)).slice(0, n * n), [pairs, n, seed]);
  const [marked, setMarked] = useState<number[]>([]);
  const [called, setCalled] = useState<number[]>([]);
  const callOrder = useMemo(() => shuffle(pairs.map((_, i) => i)), [pairs, seed]);
  useEffect(() => (setMarked([]), setCalled([])), [card]);
  const lineDone = () => {
    const has = (r: number, c: number) =>
      marked.includes(r * n + c) || (n % 2 === 1 && r === (n - 1) / 2 && c === (n - 1) / 2);
    for (let i = 0; i < n; i++) {
      if (Array.from({ length: n }, (_, j) => has(i, j)).every(Boolean)) return true;
      if (Array.from({ length: n }, (_, j) => has(j, i)).every(Boolean)) return true;
    }
    return (
      Array.from({ length: n }, (_, j) => has(j, j)).every(Boolean) ||
      Array.from({ length: n }, (_, j) => has(j, n - 1 - j)).every(Boolean)
    );
  };
  const bingo = mode === 'card' && lineDone();
  const enough = pairs.length >= n * n;
  return (
    <div className="edu-game">
      <PairsEditor pairs={pairs} onChange={setPairs} tool="bingo" min={9} />
      <div className="edu-row">
        <div className="edu-tabs">
          <button
            type="button"
            className={mode === 'card' ? 'is-on' : ''}
            onClick={() => setMode('card')}
          >
            🎴 {L('Mening kartochkam', 'My card', 'Моя карточка')}
          </button>
          <button
            type="button"
            className={mode === 'caller' ? 'is-on' : ''}
            onClick={() => setMode('caller')}
          >
            📣 {L('Boshlovchi (ta’rif e’lon qiladi)', 'Caller (reads meanings)', 'Ведущий')}
          </button>
        </div>
        <div className="edu-tabs">
          {([3, 4, 5] as const).map((x) => (
            <button
              key={x}
              type="button"
              className={n === x ? 'is-on' : ''}
              onClick={() => setN(x)}
            >
              {x}×{x}
            </button>
          ))}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => setSeed(Math.floor(Math.random() * 1e9))}
        >
          <Shuffle size={15} /> {L('Yangi kartochka', 'New card', 'Новая карточка')}
        </Button>
        <PrintButton
          label={L('30 ta kartochka (PDF)', '30 cards (PDF)', '30 карточек (PDF)')}
          onClick={() =>
            printHtml(
              'Bingo',
              Array.from({ length: 30 }, (_, k) => {
                const c = shuffle(pairs, rng(seed + k + 1)).slice(0, n * n);
                return (
                  '<div class="page"><h1>Bingo №' +
                  (k + 1) +
                  '</h1><table style="width:100%;table-layout:fixed">' +
                  Array.from(
                    { length: n },
                    (_, r) =>
                      '<tr>' +
                      Array.from(
                        { length: n },
                        (_, q) =>
                          '<td style="height:' +
                          (n === 5 ? 90 : 120) +
                          'px;text-align:center;font-weight:700">' +
                          (n % 2 === 1 && r === (n - 1) / 2 && q === (n - 1) / 2
                            ? '★'
                            : escHtml(c[r * n + q]?.a || '')) +
                          '</td>',
                      ).join('') +
                      '</tr>',
                  ).join('') +
                  '</table></div>'
                );
              }).join(''),
            )
          }
        />
      </div>
      {!enough && (
        <p className="edu-warn">
          ⚠️{' '}
          {L(
            `${n}×${n} uchun kamida ${n * n} ta juft kerak (hozir ${pairs.length}).`,
            `${n}×${n} needs at least ${n * n} pairs (now ${pairs.length}).`,
            `Для ${n}×${n} нужно ${n * n} пар.`,
          )}
        </p>
      )}
      {mode === 'card' && enough && (
        <>
          {bingo && (
            <Win text="BINGO! 🎉" onAgain={() => setSeed(Math.floor(Math.random() * 1e9))} />
          )}
          <div className="edu-bingo" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
            {card.map((p, i) => {
              const free = n % 2 === 1 && i === (n * n - 1) / 2;
              return (
                <button
                  key={i}
                  type="button"
                  className={marked.includes(i) || free ? 'is-on' : ''}
                  disabled={free}
                  onClick={() =>
                    setMarked(marked.includes(i) ? marked.filter((x) => x !== i) : [...marked, i])
                  }
                >
                  {free ? '★' : p.a}
                </button>
              );
            })}
          </div>
          <p className="edu-hint">
            {L(
              'Boshlovchi ta’rifni o‘qiydi — mos atamani belgilang. Qator, ustun yoki diagonal to‘lsa — BINGO!',
              'The caller reads a meaning — mark the term. A full row, column or diagonal is BINGO!',
              'Ведущий читает определение — отметьте термин. Линия — БИНГО!',
            )}
          </p>
        </>
      )}
      {mode === 'caller' && (
        <div className="edu-play">
          {called.length ? (
            <h2 className="edu-play-q big">{pairs[called[called.length - 1]]?.b}</h2>
          ) : (
            <p className="edu-hint">
              {L('«Keyingi ta’rif» ni bosing', 'Press “Next clue”', 'Нажмите «Следующее»')}
            </p>
          )}
          <div className="edu-row center">
            <Button
              disabled={called.length >= pairs.length}
              onClick={() => setCalled([...called, callOrder[called.length]])}
            >
              📣 {L('Keyingi ta’rif', 'Next clue', 'Следующее')} ({called.length}/{pairs.length})
            </Button>
          </div>
          <details>
            <summary>
              {L('E’lon qilinganlar (tekshirish uchun)', 'Called so far (to check)', 'Объявленные')}
            </summary>
            <ol>
              {called.map((i) => (
                <li key={i}>
                  {pairs[i].a} — {pairs[i].b}
                </li>
              ))}
            </ol>
          </details>
        </div>
      )}
    </div>
  );
}
