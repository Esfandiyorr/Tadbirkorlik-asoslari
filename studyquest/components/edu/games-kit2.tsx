'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, RotateCcw, Shuffle, Upload } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { courseQuestions, TOPIC_NAMES, COURSE_TOPICS, type MCQ } from '@/lib/edu/material';
import { rng, wordCells } from '@/lib/edu/wordsearch';
import { QuestionSource } from './material-ui';
import { AnswerGrid, Podium } from './live-quiz';
import {
  downloadCsv,
  escHtml,
  fmtTime,
  lines,
  load,
  printHtml,
  PrintButton,
  recordResult,
  sameAns,
  save,
  shuffle,
  useL,
  decodeShare,
  encodeShare,
  ShareBox,
  siteUrl,
} from './ui';
import { shrink } from '../site-content';
import { parseYouTube } from '@/lib/youtube';
const youtubeId = (u: string) => parseYouTube(u)?.id || '';

/* 🎡 G'ildirak, 🏆 Zakovat, 💰 Millioner, 🎁 Sirli qutilar, 🔐 Sarguzasht, 🎯 Tasodifiy talaba, 👥 Guruhlar,
   📍 Rasmga belgilash, 🎬 Interaktiv video — hammasi proyektor uchun katta va telefonda ham qulay. */

const COLORS = [
  '#8b5cf6',
  '#0ea5e9',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#6366f1',
  '#ec4899',
  '#14b8a6',
];
function fs(el: HTMLElement | null) {
  if (!el) return;
  if (document.fullscreenElement) void document.exitFullscreen();
  else void el.requestFullscreen?.().catch(() => {});
}
function tick() {
  try {
    const C =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new C();
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.value = 1200;
    o.connect(g);
    g.connect(ctx.destination);
    g.gain.setValueAtTime(0.08, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    o.start();
    o.stop(ctx.currentTime + 0.06);
  } catch {}
}

/* ---------- 6. Tasodifiy g'ildirak ---------- */
export function Wheel() {
  const L = useL();
  const [text, setText] = useState('Ali\nMadina\nJasur\nDilnoza\nBobur\nSevara\nAziz\nNilufar');
  const [removed, setRemoved] = useState<string[]>([]);
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [autoRemove, setAutoRemove] = useState(true);
  const [dur, setDur] = useState(5);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const s = load<string>('sq-edu-wheel', '');
    if (s) setText(s);
  }, []);
  const items = lines(text)
    .filter((x) => !removed.includes(x))
    .slice(0, 60);
  const n = items.length;
  const seg = 360 / Math.max(1, n);
  function spin() {
    if (n < 2 || spinning) return;
    setWinner('');
    const pick = Math.floor(Math.random() * n);
    // ko'rsatkich tepada (0°): tanlangan bo'lak markazi tepaga kelsin
    const target = 360 * (5 + Math.floor(Math.random() * 3)) + (360 - (pick * seg + seg / 2));
    const next = rot - (rot % 360) + target;
    setRot(next);
    setSpinning(true);
    let k = 0;
    const ticks = setInterval(() => (k++ < dur * 6 ? tick() : clearInterval(ticks)), 160);
    setTimeout(() => {
      clearInterval(ticks);
      setSpinning(false);
      setWinner(items[pick]);
      setHistory((h) => [items[pick], ...h].slice(0, 30));
      if (autoRemove) setRemoved((r) => [...r, items[pick]]);
    }, dur * 1000);
  }
  const R = 200;
  return (
    <div className="edu-game" ref={box}>
      <div className="edu-wheel-wrap">
        <div className="edu-wheel">
          <span className="edu-wheel-pointer" aria-hidden="true">
            ▼
          </span>
          <svg
            viewBox="-210 -210 420 420"
            style={{
              transform: `rotate(${rot}deg)`,
              transition: spinning ? `transform ${dur}s cubic-bezier(.17,.67,.12,1)` : 'none',
            }}
            role="img"
            aria-label={L('G‘ildirak', 'Wheel', 'Колесо')}
          >
            {items.map((it, i) => {
              const a0 = ((i * seg - 90) * Math.PI) / 180,
                a1 = (((i + 1) * seg - 90) * Math.PI) / 180;
              const mid = (i + 0.5) * seg - 90;
              const large = seg > 180 ? 1 : 0;
              return (
                <g key={it + i}>
                  <path
                    d={
                      n === 1
                        ? `M0,-${R}A${R},${R} 0 1 1 -0.1,-${R}Z`
                        : `M0,0 L${R * Math.cos(a0)},${R * Math.sin(a0)} A${R},${R} 0 ${large} 1 ${R * Math.cos(a1)},${R * Math.sin(a1)} Z`
                    }
                    fill={COLORS[i % COLORS.length]}
                    stroke="#fff"
                    strokeWidth={2}
                  />
                  <text
                    transform={`rotate(${mid}) translate(${R * 0.6},0)`}
                    fill="#fff"
                    fontSize={n > 20 ? 10 : n > 12 ? 13 : 16}
                    fontWeight={700}
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {it.length > 18 ? it.slice(0, 17) + '…' : it}
                  </text>
                </g>
              );
            })}
            <circle r={26} fill="#fff" stroke="#e5e7eb" strokeWidth={3} />
          </svg>
          <button
            type="button"
            className="edu-wheel-go"
            onClick={spin}
            disabled={spinning || n < 2}
          >
            {L('Aylantir', 'Spin', 'Крутить')}
          </button>
        </div>
        {winner && (
          <div className="edu-wheel-win" role="status">
            🎉 <b>{winner}</b>
          </div>
        )}
      </div>
      <div className="edu-row center">
        <label className="edu-check">
          <input
            type="checkbox"
            checked={autoRemove}
            onChange={(e) => setAutoRemove(e.target.checked)}
          />{' '}
          {L('Chiqqanini olib tashlash', 'Remove the winner', 'Убирать выпавшее')}
        </label>
        <select
          className="input"
          value={dur}
          onChange={(e) => setDur(+e.target.value)}
          aria-label={L('Davomiyligi', 'Duration', 'Длительность')}
        >
          {[3, 5, 8].map((d) => (
            <option key={d} value={d}>
              {d} {L('soniya', 's', 'сек')}
            </option>
          ))}
        </select>
        <Button
          variant="outline"
          size="sm"
          disabled={!removed.length}
          onClick={() => setRemoved([])}
        >
          <RotateCcw size={15} /> {L('Qaytarish', 'Restore all', 'Вернуть все')} ({removed.length})
        </Button>
        <Button variant="outline" size="sm" onClick={() => fs(box.current)}>
          <Maximize2 size={15} />
        </Button>
      </div>
      <div className="edu-two">
        <label className="edu-field">
          {L(
            'Ismlar, savollar yoki mavzular (har qatorda bittasi)',
            'Names, questions or topics (one per line)',
            'Имена, вопросы или темы (по строке)',
          )}
          <textarea
            className="input"
            rows={8}
            value={text}
            onChange={(e) => (setText(e.target.value), save('sq-edu-wheel', e.target.value))}
          />
          <span className="edu-row">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setText(
                  COURSE_TOPICS.map((t) => t.slice(1) + '-mavzu: ' + TOPIC_NAMES[t]).join('\n'),
                )
              }
            >
              📚 {L('Kurs mavzulari', 'Course topics', 'Темы курса')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setText(
                  shuffle(courseQuestions())
                    .slice(0, 12)
                    .map((q) => q.t)
                    .join('\n'),
                )
              }
            >
              ❓ {L('Kurs savollari', 'Course questions', 'Вопросы курса')}
            </Button>
          </span>
        </label>
        <div>
          <b>🕘 {L('Tarix', 'History', 'История')}</b>
          <ol className="edu-history">
            {history.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

/* ---------- 9. Zakovat (Jeopardy) ---------- */
type JCat = { name: string; qs: { q: string; a: string }[] };
function defaultBoard(): JCat[] {
  return COURSE_TOPICS.slice(0, 5).map((t) => ({
    name: TOPIC_NAMES[t].split(' ').slice(0, 3).join(' '),
    qs: shuffle(courseQuestions(t))
      .slice(0, 5)
      .map((q) => ({ q: q.t, a: q.o[q.c[0]] })),
  }));
}
export function Jeopardy() {
  const L = useL();
  const [board, setBoard] = useState<JCat[]>([]);
  const [teams, setTeams] = useState<{ n: string; s: number }[]>([
    { n: 'Qizillar', s: 0 },
    { n: 'Ko‘klar', s: 0 },
    { n: 'Sariqlar', s: 0 },
  ]);
  const [used, setUsed] = useState<string[]>([]);
  const [open, setOpen] = useState<{ c: number; i: number } | null>(null);
  const [show, setShow] = useState(false);
  const [left, setLeft] = useState(30);
  const [edit, setEdit] = useState(false);
  const [text, setText] = useState('');
  const [final, setFinal] = useState<{
    q: string;
    a: string;
    bets: number[];
    on: boolean;
    show: boolean;
  } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const s = load<JCat[] | null>('sq-edu-jeop', null);
    setBoard(s?.length ? s : defaultBoard());
  }, []);
  useEffect(() => {
    if (!open || show) return;
    setLeft(30);
    const t = setInterval(() => setLeft((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [open, show]);
  const award = (ti: number, v: number) =>
    setTeams(teams.map((t, i) => (i === ti ? { ...t, s: t.s + v } : t)));
  const q = open ? board[open.c]?.qs[open.i] : null;
  const value = open ? (open.i + 1) * 100 : 0;
  const allUsed =
    board.length > 0 && used.length >= board.reduce((a, c) => a + Math.min(5, c.qs.length), 0);
  return (
    <div className="edu-game" ref={box}>
      <div className="edu-row">
        <Button
          size="sm"
          variant="outline"
          onClick={() => (
            setText(
              board
                .map((c) => '# ' + c.name + '\n' + c.qs.map((x) => x.q + ' = ' + x.a).join('\n'))
                .join('\n\n'),
            ),
            setEdit(!edit)
          )}
        >
          ✏️ {L('Savollarni o‘zgartirish', 'Edit questions', 'Изменить вопросы')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => (setBoard(defaultBoard()), setUsed([]))}>
          <Shuffle size={15} />{' '}
          {L('Kurs savollaridan yangi', 'New from the course', 'Новые из курса')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => fs(box.current)}>
          <Maximize2 size={15} />
        </Button>
        <PrintButton
          onClick={() =>
            printHtml(
              'Zakovat',
              board
                .map(
                  (c) =>
                    '<h2>' +
                    escHtml(c.name) +
                    '</h2><ol>' +
                    c.qs
                      .map(
                        (x, i) =>
                          '<li>[' +
                          (i + 1) * 100 +
                          '] ' +
                          escHtml(x.q) +
                          ' — <b>' +
                          escHtml(x.a) +
                          '</b></li>',
                      )
                      .join('') +
                    '</ol>',
                )
                .join(''),
            )
          }
          label={L('Savollar va javoblar', 'Q&A sheet', 'Вопросы и ответы')}
        />
      </div>
      {edit && (
        <div className="panel edu-bulk">
          <textarea
            className="input"
            rows={12}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <p className="edu-hint">
            {L(
              'Har bo‘lim «# Nomi» bilan boshlanadi; keyin 5 qator: «savol = javob» (100 dan 500 gacha).',
              'Each category starts with “# Name”, then 5 lines “question = answer” (100 to 500).',
              'Каждая тема: «# Название», затем 5 строк «вопрос = ответ».',
            )}
          </p>
          <Button
            onClick={() => {
              const cs = text
                .split(/^#\s*/m)
                .map((b) => lines(b))
                .filter((b) => b.length >= 2)
                .map((b) => ({
                  name: b[0],
                  qs: b
                    .slice(1, 6)
                    .map((l) => ({
                      q: l.split('=')[0].trim(),
                      a: l.split('=').slice(1).join('=').trim(),
                    }))
                    .filter((x) => x.q && x.a),
                }))
                .filter((c) => c.qs.length)
                .slice(0, 6);
              if (cs.length >= 2)
                (setBoard(cs), save('sq-edu-jeop', cs), setUsed([]), setEdit(false));
            }}
          >
            {L('Qo‘llash', 'Apply', 'Применить')}
          </Button>
        </div>
      )}
      <div className="edu-teams-edit">
        {teams.map((t, i) => (
          <span key={i} className={'team-' + i}>
            <input
              value={t.n}
              maxLength={20}
              onChange={(e) =>
                setTeams(teams.map((x, j) => (j === i ? { ...x, n: e.target.value } : x)))
              }
              aria-label={L('Jamoa nomi', 'Team name', 'Название')}
            />
            <b>{t.s}</b>
            <button type="button" aria-label="+100" onClick={() => award(i, 100)}>
              +
            </button>
            <button type="button" aria-label="-100" onClick={() => award(i, -100)}>
              −
            </button>
          </span>
        ))}
        {teams.length < 8 && (
          <button
            type="button"
            className="edu-addopt"
            onClick={() =>
              setTeams([
                ...teams,
                { n: L('Jamoa', 'Team', 'Команда') + ' ' + (teams.length + 1), s: 0 },
              ])
            }
          >
            + {L('jamoa', 'team', 'команда')}
          </button>
        )}
        {teams.length > 2 && (
          <button type="button" className="edu-addopt" onClick={() => setTeams(teams.slice(0, -1))}>
            − {L('jamoa', 'team', 'команда')}
          </button>
        )}
      </div>
      <div className="edu-jeop" style={{ gridTemplateColumns: `repeat(${board.length}, 1fr)` }}>
        {board.map((c, ci) => (
          <div key={ci} className="edu-jeop-col">
            <h3>{c.name}</h3>
            {c.qs.slice(0, 5).map((_, i) => {
              const id = ci + '-' + i;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={used.includes(id)}
                  onClick={() => (setOpen({ c: ci, i }), setShow(false))}
                >
                  {used.includes(id) ? '' : (i + 1) * 100}
                </button>
              );
            })}
          </div>
        ))}
      </div>
      {open && q && (
        <div className="edu-modal" role="dialog" aria-modal="true">
          <div className="edu-modal-box">
            <small>
              {board[open.c].name} · {value}
            </small>
            <h2 className="edu-play-q big">{q.q}</h2>
            {!show ? (
              <div className="edu-row center">
                <span className={'edu-timer-pill big' + (left <= 5 ? ' is-low' : '')}>{left}</span>
                <Button onClick={() => setShow(true)}>
                  👁 {L('Javobni ko‘rsatish', 'Show the answer', 'Показать ответ')}
                </Button>
              </div>
            ) : (
              <>
                <p className="edu-answer">✅ {q.a}</p>
                <p className="edu-hint">
                  {L(
                    'Qaysi jamoa to‘g‘ri javob berdi?',
                    'Which team was right?',
                    'Какая команда ответила?',
                  )}
                </p>
                <div className="edu-row center">
                  {teams.map((t, i) => (
                    <Button
                      key={i}
                      variant="outline"
                      onClick={() => (
                        award(i, value),
                        setUsed([...used, open.c + '-' + open.i]),
                        setOpen(null)
                      )}
                    >
                      {t.n} +{value}
                    </Button>
                  ))}
                  <Button
                    variant="ghost"
                    onClick={() => (setUsed([...used, open.c + '-' + open.i]), setOpen(null))}
                  >
                    {L('Hech kim', 'Nobody', 'Никто')}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {allUsed && !final && (
        <div className="edu-row center">
          <Button
            onClick={() => {
              const x = shuffle(courseQuestions())[0];
              setFinal({ q: x.t, a: x.o[x.c[0]], bets: teams.map(() => 0), on: true, show: false });
            }}
          >
            🏁 {L('Final savoli (stavka bilan)', 'Final question (wager)', 'Финал со ставкой')}
          </Button>
        </div>
      )}
      {final && (
        <div className="panel edu-final">
          <h2>🏁 {L('Final', 'Final', 'Финал')}</h2>
          {teams.map((t, i) => (
            <label key={i} className="edu-inline">
              {t.n} — {L('stavka', 'wager', 'ставка')} (0–{Math.max(0, t.s)})
              <input
                className="input"
                type="number"
                min={0}
                max={Math.max(0, t.s)}
                value={final.bets[i]}
                onChange={(e) =>
                  setFinal({
                    ...final,
                    bets: final.bets.map((b, j) =>
                      j === i ? Math.max(0, Math.min(Math.max(0, t.s), +e.target.value)) : b,
                    ),
                  })
                }
              />
            </label>
          ))}
          <h3 className="edu-play-q">{final.q}</h3>
          {!final.show ? (
            <Button onClick={() => setFinal({ ...final, show: true })}>
              👁 {L('Javob', 'Answer', 'Ответ')}
            </Button>
          ) : (
            <>
              <p className="edu-answer">✅ {final.a}</p>
              <div className="edu-row center">
                {teams.map((t, i) => (
                  <span key={i} className="edu-row">
                    {t.n}:
                    <Button size="sm" variant="outline" onClick={() => award(i, final.bets[i])}>
                      ✔ +{final.bets[i]}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => award(i, -final.bets[i])}>
                      ✖ −{final.bets[i]}
                    </Button>
                  </span>
                ))}
              </div>
              <Podium
                rows={[...teams].sort((a, b) => b.s - a.s).map((t) => ({ n: t.n, s: t.s }))}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- 43. Millioner o'yini ---------- */
const LADDER = [
  100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000,
];
const SAFE = [4, 9];
export function Millionaire() {
  const L = useL();
  const [bank, setBank] = useState<MCQ[]>([]);
  useEffect(
    () => setBank(shuffle(courseQuestions()).filter((q) => q.o.length === 4 && q.c.length === 1)),
    [],
  );
  const [k, setK] = useState(0);
  const [qs, setQs] = useState<MCQ[]>([]);
  const [hide, setHide] = useState<number[]>([]);
  const [life, setLife] = useState({ fifty: true, swap: true, aud: true });
  const [aud, setAud] = useState<number[] | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [over, setOver] = useState<'' | 'lost' | 'won' | 'walk'>('');
  useEffect(() => {
    setQs(bank.slice(0, 16));
    setK(0);
    setHide([]);
    setLife({ fifty: true, swap: true, aud: true });
    setAud(null);
    setPicked(null);
    setOver('');
  }, [bank]);
  const q = qs[k];
  const safeWin =
    SAFE.filter((s) => s < k)
      .map((s) => LADDER[s])
      .pop() || 0;
  const prize =
    over === 'won'
      ? LADDER[14]
      : over === 'walk'
        ? k
          ? LADDER[k - 1]
          : 0
        : over === 'lost'
          ? safeWin
          : 0;
  useEffect(() => {
    if (over) recordResult('millionaire', prize, 1000000);
  }, [over]); // eslint-disable-line react-hooks/exhaustive-deps
  function pick(j: number) {
    if (picked !== null || !q) return;
    setPicked(j);
    setTimeout(() => {
      if (j === q.c[0]) {
        if (k === 14) setOver('won');
        else {
          setK(k + 1);
          setHide([]);
          setAud(null);
          setPicked(null);
        }
      } else setOver('lost');
    }, 1400);
  }
  return (
    <div className="edu-game edu-mill">
      <QuestionSource
        value={bank}
        onChange={(x) => setBank(shuffle(x).filter((q) => q.c.length === 1 && q.o.length >= 3))}
        min={15}
      />
      <div className="edu-mill-grid">
        <div>
          {over ? (
            <div className="edu-win">
              <span aria-hidden="true">
                {over === 'won' ? '🏆' : over === 'walk' ? '🚶' : '💥'}
              </span>
              <p>
                {over === 'won'
                  ? L('MILLIONER! 🎉', 'MILLIONAIRE! 🎉', 'МИЛЛИОНЕР! 🎉')
                  : over === 'lost' && q
                    ? L('To‘g‘ri javob', 'Right answer', 'Верный ответ') + ': ' + q.o[q.c[0]]
                    : ''}
              </p>
              <p>
                {L('Yutuq', 'Prize', 'Выигрыш')}:{' '}
                <b>
                  {prize.toLocaleString('ru-RU')} {L('ball', 'points', 'очков')}
                </b>
              </p>
              <Button onClick={() => setBank(shuffle(bank))}>
                <RotateCcw size={15} /> {L('Yangi o‘yin', 'New game', 'Новая игра')}
              </Button>
            </div>
          ) : (
            q && (
              <>
                <div className="edu-row center">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!life.fifty}
                    onClick={() => (
                      setLife({ ...life, fifty: false }),
                      setHide(
                        shuffle([0, 1, 2, 3].filter((j) => j !== q.c[0] && j < q.o.length)).slice(
                          0,
                          2,
                        ),
                      )
                    )}
                  >
                    50:50
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!life.swap || qs.length < 16}
                    onClick={() => (
                      setLife({ ...life, swap: false }),
                      setQs(qs.map((x, i) => (i === k ? qs[15] : x))),
                      setHide([])
                    )}
                  >
                    🔄 {L('Savolni almashtirish', 'Swap question', 'Заменить')}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!life.aud}
                    onClick={() => (setLife({ ...life, aud: false }), setAud(q.o.map(() => 0)))}
                  >
                    👥 {L('Zal yordami', 'Ask the audience', 'Помощь зала')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setOver('walk')}>
                    🚶 {L('Pulni olib ketish', 'Walk away', 'Забрать')}
                  </Button>
                </div>
                <h2 className="edu-play-q big">{q.t}</h2>
                <div className="edu-answers n4">
                  {q.o.map((o, j) =>
                    hide.includes(j) ? (
                      <span key={j} />
                    ) : (
                      <button
                        key={j}
                        type="button"
                        className={
                          'edu-ans mill' +
                          (picked === j
                            ? j === q.c[0]
                              ? ' is-right'
                              : ' is-picked is-wrong'
                            : '') +
                          (picked !== null && j === q.c[0] ? ' is-right' : '')
                        }
                        onClick={() => pick(j)}
                      >
                        <span className="edu-ans-shape">{'ABCD'[j]}</span>
                        <span className="edu-ans-text">{o}</span>
                      </button>
                    ),
                  )}
                </div>
                {aud && (
                  <div className="panel">
                    <p className="edu-hint">
                      {L(
                        'Zaldan qo‘l ko‘tarishni so‘rang va sonlarni kiriting:',
                        'Ask the room to raise hands and enter the counts:',
                        'Попросите зал поднять руки и введите числа:',
                      )}
                    </p>
                    <div className="edu-row">
                      {q.o.map((_, j) => (
                        <label key={j} className="edu-inline">
                          {'ABCD'[j]}
                          <input
                            className="input"
                            type="number"
                            min={0}
                            value={aud[j]}
                            onChange={(e) =>
                              setAud(
                                aud.map((v, i) => (i === j ? Math.max(0, +e.target.value) : v)),
                              )
                            }
                            style={{ width: 70 }}
                          />
                        </label>
                      ))}
                    </div>
                    <div className="edu-aud">
                      {aud.map((v, j) => (
                        <span key={j}>
                          <i style={{ height: (100 * v) / Math.max(1, ...aud) + '%' }} />
                          {'ABCD'[j]}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )
          )}
        </div>
        <ol className="edu-ladder" reversed>
          {LADDER.map((v, i) => i)
            .reverse()
            .map((i) => (
              <li
                key={i}
                className={
                  (i === k && !over ? 'is-on ' : '') +
                  (SAFE.includes(i) ? 'is-safe ' : '') +
                  (i < k ? 'is-done' : '')
                }
              >
                <span>{i + 1}</span> {LADDER[i].toLocaleString('ru-RU')}
              </li>
            ))}
        </ol>
      </div>
      <p className="edu-hint">
        {L(
          'O‘quv o‘yini: hech qanday pul tikilmaydi va berilmaydi — faqat ball.',
          'A learning game: no real money — points only.',
          'Учебная игра: без денег — только очки.',
        )}
      </p>
    </div>
  );
}

/* ---------- 45. Sirli qutilar ---------- */
type BoxItem = { k: 'q'; q: MCQ } | { k: 'bonus'; v: number } | { k: 'task'; t: string };
const TASKS = [
  '30 soniyada 3 ta biznes g‘oya ayting',
  'Mahsulotingizni 1 gapda reklama qiling',
  'Kursdoshingizga savol bering',
  'Tadbirkorlik bilan bog‘liq 5 ta so‘z ayting',
];
export function Boxes() {
  const L = useL();
  const [bank, setBank] = useState<MCQ[]>([]);
  const [count, setCount] = useState(12);
  const [seed, setSeed] = useState(0);
  const [teams, setTeams] = useState([0, 0]);
  const [turn, setTurn] = useState(0);
  const [opened, setOpened] = useState<number[]>([]);
  const [cur, setCur] = useState<number | null>(null);
  const [reveal, setReveal] = useState<number[] | undefined>();
  useEffect(() => setBank(shuffle(courseQuestions()).filter((q) => q.c.length === 1)), []);
  const boxes = useMemo<BoxItem[]>(() => {
    const r = rng(seed + 7);
    const qs = shuffle(bank, r).slice(0, count);
    return shuffle(
      Array.from({ length: count }, (_, i): BoxItem =>
        i % 6 === 2
          ? { k: 'bonus', v: [200, -100, 300, 100][i % 4] }
          : i % 6 === 5
            ? { k: 'task', t: TASKS[i % TASKS.length] }
            : { k: 'q', q: qs[i] || qs[0] },
      ),
      r,
    );
  }, [bank, count, seed]);
  useEffect(() => (setOpened([]), setTeams(teams.map(() => 0)), setTurn(0)), [boxes]); // eslint-disable-line react-hooks/exhaustive-deps
  const award = (v: number) => {
    setTeams(teams.map((s, i) => (i === turn ? s + v : s)));
  };
  const close = () => {
    setCur(null);
    setReveal(undefined);
    setTurn((turn + 1) % teams.length);
  };
  const b = cur !== null ? boxes[cur] : null;
  return (
    <div className="edu-game">
      <QuestionSource value={bank} onChange={setBank} />
      <div className="edu-row">
        <select
          className="input"
          value={count}
          onChange={(e) => setCount(+e.target.value)}
          aria-label={L('Qutilar soni', 'Boxes', 'Коробок')}
        >
          {[6, 9, 12, 16, 20, 24, 30].map((n) => (
            <option key={n} value={n}>
              {n} {L('ta quti', 'boxes', 'коробок')}
            </option>
          ))}
        </select>
        <select
          className="input"
          value={teams.length}
          onChange={(e) => setTeams(Array(+e.target.value).fill(0))}
          aria-label={L('Jamoalar', 'Teams', 'Команды')}
        >
          {[1, 2, 3, 4].map((n) => (
            <option key={n} value={n}>
              {n === 1 ? L('Yakka', 'Solo', 'Один') : n + ' ' + L('jamoa', 'teams', 'команды')}
            </option>
          ))}
        </select>
        <Button size="sm" variant="outline" onClick={() => setSeed(seed + 1)}>
          <Shuffle size={15} /> {L('Aralashtirish', 'Shuffle', 'Перемешать')}
        </Button>
      </div>
      <div className="edu-teambar">
        {teams.map((s, i) => (
          <span key={i} className={'team-' + i + (turn === i ? ' is-on' : '')}>
            {teams.length > 1 ? L('Jamoa', 'Team', 'Команда') + ' ' + (i + 1) : '⭐'}: <b>{s}</b>
          </span>
        ))}
      </div>
      <div className="edu-boxes">
        {boxes.map((_, i) => (
          <button
            key={i}
            type="button"
            className={'edu-box' + (opened.includes(i) ? ' is-open' : '')}
            disabled={opened.includes(i)}
            onClick={() => (setOpened([...opened, i]), setCur(i))}
          >
            {opened.includes(i) ? '✓' : i + 1}
          </button>
        ))}
      </div>
      {b && (
        <div className="edu-modal" role="dialog" aria-modal="true">
          <div className="edu-modal-box">
            {b.k === 'bonus' ? (
              <>
                <h2 className="edu-play-q big">
                  {b.v > 0 ? '🎁 ' + L('Bonus', 'Bonus', 'Бонус') + ' +' + b.v : '💣 ' + b.v}
                </h2>
                <Button onClick={() => (award(b.v), close())}>OK</Button>
              </>
            ) : b.k === 'task' ? (
              <>
                <h2 className="edu-play-q big">🎯 {b.t}</h2>
                <div className="edu-row center">
                  <Button onClick={() => (award(150), close())}>✔ +150</Button>
                  <Button variant="outline" onClick={close}>
                    ✖ 0
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h2 className="edu-play-q">{b.q.t}</h2>
                <AnswerGrid
                  options={b.q.o}
                  reveal={reveal}
                  disabled={!!reveal}
                  onPick={(c) => (setReveal(b.q.c), c[0] === b.q.c[0] && award(100))}
                />
                {reveal && (
                  <Button onClick={close}>
                    {L('Keyingi navbat', 'Next turn', 'Следующий ход')} →
                  </Button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- 46. Ta'limiy sarguzasht (Escape room) ---------- */
type Room =
  | { k: 'mcq'; q: MCQ }
  | { k: 'anagram'; word: string; clue: string }
  | { k: 'code'; q: string; a: string };
export function Escape() {
  const L = useL();
  const [seed, setSeed] = useState(1);
  const [mins, setMins] = useState(10);
  const rooms = useMemo<Room[]>(() => {
    const r = rng(seed);
    const qs = shuffle(courseQuestions(), r).filter((q) => q.c.length === 1);
    const terms = shuffle(
      qs.filter(
        (q) =>
          wordCells(q.o[q.c[0]]).length >= 4 &&
          wordCells(q.o[q.c[0]]).length <= 9 &&
          !/\s/.test(q.o[q.c[0]]),
      ),
      r,
    );
    const price = 5000 + Math.floor(r() * 10) * 1000,
      cost = 2000 + Math.floor(r() * 3) * 1000,
      fixed = (price - cost) * (20 + Math.floor(r() * 30));
    return [
      { k: 'mcq', q: qs[0] },
      terms[0]
        ? { k: 'anagram', word: terms[0].o[terms[0].c[0]], clue: terms[0].t }
        : { k: 'mcq', q: qs[3] },
      { k: 'mcq', q: qs[1] },
      {
        k: 'code',
        q: `Narx ${price} so‘m, o‘zgaruvchan xarajat ${cost} so‘m, doimiy xarajat ${fixed} so‘m. Zararsizlik nuqtasi necha dona? (seyf kodi)`,
        a: String(fixed / (price - cost)),
      },
      { k: 'mcq', q: qs[2] },
    ];
  }, [seed]);
  const [k, setK] = useState(0);
  const [t0, setT0] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [input, setInput] = useState('');
  const [wrong, setWrong] = useState(0);
  const [penalty, setPenalty] = useState(0);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!t0 || k >= rooms.length) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [t0, k, rooms.length]);
  const left = t0 ? mins * 60000 - (now - t0) - penalty : mins * 60000;
  const lost = t0 > 0 && left <= 0 && k < rooms.length;
  const won = k >= rooms.length;
  useEffect(() => {
    if (won && t0) recordResult('escape', Math.max(0, Math.round(left / 1000)), mins * 60);
  }, [won]); // eslint-disable-line react-hooks/exhaustive-deps
  const room = rooms[k];
  const solve = (ok: boolean) => {
    if (ok) {
      setK(k + 1);
      setInput('');
      setHint(false);
    } else {
      setWrong(wrong + 1);
      setPenalty(penalty + 15000);
    }
  };
  if (!t0)
    return (
      <div className="edu-game edu-escape">
        <div className="edu-escape-intro">
          <span aria-hidden="true">🔐</span>
          <h2>
            {L(
              'Biznes-inkubator xonasidan qoching!',
              'Escape the business incubator!',
              'Выберитесь из бизнес-инкубатора!',
            )}
          </h2>
          <p>
            {L(
              '5 ta eshik: har birini ochish uchun kurs bo‘yicha jumboqni yeching. Xato javob — 15 soniya jarima.',
              '5 doors: solve a course puzzle to open each. A wrong answer costs 15 seconds.',
              '5 дверей: решите задачу, чтобы открыть каждую. Ошибка — 15 секунд штрафа.',
            )}
          </p>
          <div className="edu-row center">
            <select className="input" value={mins} onChange={(e) => setMins(+e.target.value)}>
              {[5, 10, 15].map((m) => (
                <option key={m} value={m}>
                  {m} {L('daqiqa', 'minutes', 'минут')}
                </option>
              ))}
            </select>
            <Button size="lg" onClick={() => (setT0(Date.now()), setNow(Date.now()))}>
              ▶ {L('Boshlash', 'Start', 'Начать')}
            </Button>
          </div>
        </div>
      </div>
    );
  return (
    <div className="edu-game edu-escape">
      <div className="edu-escape-doors">
        {rooms.map((_, i) => (
          <span key={i} className={i < k ? 'is-open' : i === k ? 'is-on' : ''}>
            {i < k ? '🚪' : '🔒'}
          </span>
        ))}
        <span className={'edu-timer-pill' + (left < 60000 ? ' is-low' : '')}>
          ⏱ {fmtTime(Math.max(0, left))}
        </span>
      </div>
      {won ? (
        <div className="edu-win">
          <span aria-hidden="true">🏆</span>
          <p>
            {L(
              `Qochdingiz! Qolgan vaqt: ${fmtTime(left)}`,
              `You escaped! Time left: ${fmtTime(left)}`,
              `Вы выбрались! Осталось: ${fmtTime(left)}`,
            )}
          </p>
          <Button
            onClick={() => (setSeed(seed + 1), setK(0), setT0(0), setPenalty(0), setWrong(0))}
          >
            <RotateCcw size={15} /> {L('Yangi sarguzasht', 'New adventure', 'Новый квест')}
          </Button>
        </div>
      ) : lost ? (
        <div className="edu-win">
          <span aria-hidden="true">⌛</span>
          <p>{L('Vaqt tugadi! Yana urinib ko‘ring.', 'Time is up! Try again.', 'Время вышло!')}</p>
          <Button onClick={() => (setSeed(seed + 1), setK(0), setT0(0), setPenalty(0))}>
            {L('Qayta', 'Again', 'Ещё раз')}
          </Button>
        </div>
      ) : room?.k === 'mcq' ? (
        <div className="edu-play">
          <h2 className="edu-play-q">
            {k + 1}-{L('eshik', 'door', 'дверь')}: {room.q.t}
          </h2>
          <AnswerGrid
            key={k + '-' + wrong}
            options={room.q.o}
            onPick={(c) => solve(c[0] === room.q.c[0])}
          />
        </div>
      ) : room?.k === 'anagram' ? (
        <form
          className="edu-play edu-form"
          onSubmit={(e) => (e.preventDefault(), solve(sameAns(input, room.word)))}
        >
          <h2 className="edu-play-q">
            {k + 1}-{L('eshik', 'door', 'дверь')}:{' '}
            {L('Harflardan so‘z tuzing', 'Unscramble the word', 'Составьте слово')}
          </h2>
          <p className="edu-anagram-show">
            {shuffle(wordCells(room.word), rng(seed + k)).join(' ')}
          </p>
          {hint && <p className="edu-clue">💡 {room.clue}</p>}
          <input
            className="input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoFocus
          />
          <div className="edu-row">
            <Button>{L('Ochish', 'Unlock', 'Открыть')}</Button>
            <Button
              type="button"
              variant="outline"
              disabled={hint}
              onClick={() => (setHint(true), setPenalty(penalty + 20000))}
            >
              💡 {L('Yordam (−20 s)', 'Hint (−20 s)', 'Подсказка (−20 с)')}
            </Button>
          </div>
        </form>
      ) : room?.k === 'code' ? (
        <form
          className="edu-play edu-form"
          onSubmit={(e) => (e.preventDefault(), solve(input.replace(/\s/g, '') === room.a))}
        >
          <h2 className="edu-play-q">
            {k + 1}-{L('eshik', 'door', 'дверь')} 🔢: {room.q}
          </h2>
          {hint && (
            <p className="edu-clue">
              💡{' '}
              {L(
                'Doimiy xarajat ÷ (narx − o‘zgaruvchan xarajat)',
                'Fixed ÷ (price − variable)',
                'Постоянные ÷ (цена − переменные)',
              )}
            </p>
          )}
          <input
            className="input"
            inputMode="numeric"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            autoFocus
          />
          <div className="edu-row">
            <Button>{L('Ochish', 'Unlock', 'Открыть')}</Button>
            <Button
              type="button"
              variant="outline"
              disabled={hint}
              onClick={() => (setHint(true), setPenalty(penalty + 20000))}
            >
              💡 {L('Formula (−20 s)', 'Formula (−20 s)', 'Формула (−20 с)')}
            </Button>
          </div>
        </form>
      ) : null}
      {wrong > 0 && !won && (
        <p className="edu-hint">
          ❌ {wrong} · −{wrong * 15}s
        </p>
      )}
    </div>
  );
}

/* ---------- 47. Tasodifiy talaba ---------- */
export function Picker() {
  const L = useL();
  const [text, setText] = useState('');
  const [out, setOut] = useState<string[]>([]);
  const [shown, setShown] = useState('');
  const [rolling, setRolling] = useState(false);
  const [count, setCount] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [remove, setRemove] = useState(true);
  const file = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      setText(
        load(
          'sq-edu-names',
          'Ali Valiyev\nMadina Ergasheva\nJasur Karimov\nDilnoza Rahimova\nBobur Toshmatov\nSevara Aliyeva',
        ),
      ),
    [],
  );
  const names = lines(text).filter((x) => !out.includes(x));
  function go() {
    if (!names.length || rolling) return;
    setRolling(true);
    setPicked([]);
    // adolatli tanlash: crypto tasodifi, hamma uchun teng ehtimol
    const pool = names.slice();
    const sel: string[] = [];
    for (let i = 0; i < Math.min(count, pool.length); i++) {
      const j = crypto.getRandomValues(new Uint32Array(1))[0] % pool.length;
      sel.push(pool.splice(j, 1)[0]);
    }
    let n = 0;
    const steps = 22;
    const run = () => {
      setShown(names[Math.floor(Math.random() * names.length)]);
      tick();
      if (++n < steps) setTimeout(run, 40 + n * n * 0.6);
      else {
        setShown(sel[0]);
        setPicked(sel);
        setRolling(false);
        setHistory((h) => [...sel, ...h].slice(0, 50));
        if (remove) setOut((o) => [...o, ...sel]);
      }
    };
    run();
  }
  return (
    <div className="edu-game" ref={box}>
      <div className={'edu-picker' + (rolling ? ' is-rolling' : '')}>
        <span className="edu-picker-name">{shown || '🎯'}</span>
        {picked.length > 1 && <p>{picked.join(' · ')}</p>}
      </div>
      <div className="edu-row center">
        <Button size="lg" disabled={rolling || !names.length} onClick={go}>
          🎲 {L('Tanlash', 'Pick', 'Выбрать')}
        </Button>
        <select
          className="input"
          value={count}
          onChange={(e) => setCount(+e.target.value)}
          aria-label={L('Nechta', 'How many', 'Сколько')}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} {L('kishi', 'people', 'чел.')}
            </option>
          ))}
        </select>
        <label className="edu-check">
          <input type="checkbox" checked={remove} onChange={(e) => setRemove(e.target.checked)} />{' '}
          {L('Tanlanganni vaqtincha chiqarish', 'Remove picked for now', 'Убирать выбранных')}
        </label>
        <Button variant="outline" size="sm" disabled={!out.length} onClick={() => setOut([])}>
          <RotateCcw size={15} /> {L('Hammasini qaytarish', 'Restore all', 'Вернуть всех')} (
          {out.length})
        </Button>
        <Button variant="outline" size="sm" onClick={() => fs(box.current)}>
          <Maximize2 size={15} />
        </Button>
      </div>
      <div className="edu-two">
        <label className="edu-field">
          {L(
            'Ro‘yxat (har qatorda bitta ism) — saqlanadi',
            'List (one name per line) — saved',
            'Список (по имени в строке) — сохраняется',
          )}
          <textarea
            className="input"
            rows={8}
            value={text}
            onChange={(e) => (setText(e.target.value), save('sq-edu-names', e.target.value))}
          />
          <span className="edu-row">
            <Button size="sm" variant="outline" onClick={() => file.current?.click()}>
              <Upload size={15} /> Excel (CSV) / TXT
            </Button>
          </span>
          <input
            ref={file}
            type="file"
            accept=".csv,.txt,text/plain,text/csv"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (!f) return;
              const t = (await f.text())
                .split(/\r?\n/)
                .map((l) =>
                  l
                    .split(/[;,\t]/)[0]
                    .replace(/^"|"$/g, '')
                    .trim(),
                )
                .filter(Boolean)
                .join('\n');
              setText(t);
              save('sq-edu-names', t);
            }}
          />
        </label>
        <div>
          <b>🕘 {L('Tanlanganlar', 'Picked', 'Выбранные')}</b>
          <ol className="edu-history">
            {history.map((h, i) => (
              <li key={i}>{h}</li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

/* ---------- 35. Tasodifiy guruhlar ---------- */
export function makeGroups(
  people: { n: string; lvl?: number }[],
  groups: number,
  balanced: boolean,
) {
  const g = Math.max(1, Math.min(groups, people.length));
  const out: { n: string; lvl?: number }[][] = Array.from({ length: g }, () => []);
  const list = balanced
    ? shuffle(people).sort((a, b) => (b.lvl || 0) - (a.lvl || 0))
    : shuffle(people);
  // ilon tartibi: kuchlilar guruhlarga teng tarqaladi
  list.forEach((p, i) => {
    const round = Math.floor(i / g),
      pos = i % g;
    out[round % 2 === 0 ? pos : g - 1 - pos].push(p);
  });
  return out;
}
const GROUP_NAMES = [
  'Burgutlar',
  'Lochinlar',
  'Yulduzlar',
  'Startapchilar',
  'Investorlar',
  'Innovatorlar',
  'Liderlar',
  'Ixtirochilar',
  'Strateglar',
  'Marketologlar',
];
export function RandomGroups() {
  const L = useL();
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'count' | 'size'>('count');
  const [num, setNum] = useState(4);
  const [balanced, setBalanced] = useState(false);
  const [res, setRes] = useState<{ n: string; lvl?: number }[][]>([]);
  const [drag, setDrag] = useState<{ g: number; i: number } | null>(null);
  useEffect(
    () =>
      setText(
        load(
          'sq-edu-names',
          'Ali Valiyev | 3\nMadina Ergasheva | 5\nJasur Karimov | 2\nDilnoza Rahimova | 4\nBobur Toshmatov | 1\nSevara Aliyeva | 5\nAziz Qodirov | 3\nNilufar Saidova | 2',
        ),
      ),
    [],
  );
  const people = lines(text).map((l) => {
    const [n, lvl] = l.split('|').map((x) => x.trim());
    return { n, ...(lvl && !isNaN(+lvl) ? { lvl: +lvl } : {}) };
  });
  const make = () =>
    setRes(
      makeGroups(
        people,
        mode === 'count' ? num : Math.ceil(people.length / Math.max(1, num)),
        balanced,
      ),
    );
  return (
    <div className="edu-game">
      <div className="edu-two">
        <label className="edu-field">
          {L(
            'Qatnashchilar (har qatorda bittasi; daraja ixtiyoriy: «Ism | 1–5»)',
            'Participants (one per line; optional level “Name | 1–5”)',
            'Участники (по строке; уровень «Имя | 1–5»)',
          )}
          <textarea
            className="input"
            rows={9}
            value={text}
            onChange={(e) => (setText(e.target.value), save('sq-edu-names', e.target.value))}
          />
        </label>
        <div className="edu-form">
          <div className="edu-tabs">
            <button
              type="button"
              className={mode === 'count' ? 'is-on' : ''}
              onClick={() => setMode('count')}
            >
              {L('Guruhlar soni', 'Number of groups', 'Число групп')}
            </button>
            <button
              type="button"
              className={mode === 'size' ? 'is-on' : ''}
              onClick={() => setMode('size')}
            >
              {L('Guruhda necha kishi', 'People per group', 'Человек в группе')}
            </button>
          </div>
          <input
            className="input"
            type="number"
            min={1}
            max={30}
            value={num}
            onChange={(e) => setNum(Math.max(1, +e.target.value))}
          />
          <label className="edu-check">
            <input
              type="checkbox"
              checked={balanced}
              onChange={(e) => setBalanced(e.target.checked)}
            />{' '}
            {L('Bilim darajasi bo‘yicha muvozanat', 'Balance by level', 'Баланс по уровню')}
          </label>
          <Button onClick={make} disabled={people.length < 2}>
            <Shuffle size={15} /> {L('Guruhlarga bo‘lish', 'Make groups', 'Разделить')}
          </Button>
        </div>
      </div>
      {res.length > 0 && (
        <>
          <div className="edu-groups">
            {res.map((g, gi) => (
              <section
                key={gi}
                className={
                  'edu-group tone-' +
                  [
                    'violet',
                    'blue',
                    'green',
                    'amber',
                    'pink',
                    'teal',
                    'orange',
                    'red',
                    'slate',
                    'indigo',
                  ][gi % 10]
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (!drag || drag.g === gi) return;
                  const x = res.map((a) => a.slice());
                  const [p] = x[drag.g].splice(drag.i, 1);
                  x[gi].push(p);
                  setRes(x);
                  setDrag(null);
                }}
              >
                <h3>
                  {GROUP_NAMES[gi % GROUP_NAMES.length]} <small>({g.length})</small>
                </h3>
                <ol>
                  {g.map((p, i) => (
                    <li key={p.n + i} draggable onDragStart={() => setDrag({ g: gi, i })}>
                      {i === 0 ? '👑 ' : ''}
                      {p.n}
                      {p.lvl ? <small> · {p.lvl}</small> : null}
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
          <div className="edu-row center">
            <Button variant="outline" onClick={make}>
              <Shuffle size={15} /> {L('Qayta aralashtirish', 'Reshuffle', 'Перемешать')}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv('guruhlar.csv', [
                  [
                    L('Guruh', 'Group', 'Группа'),
                    L('Qatnashchi', 'Participant', 'Участник'),
                    L('Sardor', 'Leader', 'Лидер'),
                  ],
                  ...res.flatMap((g, gi) =>
                    g.map((p, i) => [
                      GROUP_NAMES[gi % GROUP_NAMES.length],
                      p.n,
                      i === 0 ? '✔' : '',
                    ]),
                  ),
                ])
              }
            >
              📊 Excel
            </Button>
            <PrintButton
              onClick={() =>
                printHtml(
                  L('Guruhlar', 'Groups', 'Группы'),
                  res
                    .map(
                      (g, gi) =>
                        '<h2>' +
                        GROUP_NAMES[gi % GROUP_NAMES.length] +
                        '</h2><ol>' +
                        g
                          .map((p, i) => '<li>' + (i === 0 ? '👑 ' : '') + escHtml(p.n) + '</li>')
                          .join('') +
                        '</ol>',
                    )
                    .join(''),
                )
              }
            />
          </div>
          <p className="edu-hint">
            👑 —{' '}
            {L(
              'guruh sardori. Qatnashchini boshqa guruhga sudrab o‘tkazish mumkin.',
              'group leader. Drag a participant to move them.',
              'лидер группы. Перетаскивайте участников.',
            )}
          </p>
        </>
      )}
    </div>
  );
}

/* ---------- 42. Rasm ustida belgilash ---------- */
type Spot = { x: number; y: number; t: string };
export function LabelDiagram() {
  const { toast } = useApp();
  const L = useL();
  const [img, setImg] = useState('');
  const [spots, setSpots] = useState<Spot[]>([]);
  const [mode, setMode] = useState<'edit' | 'play'>('edit');
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [pick, setPick] = useState('');
  const [checked, setChecked] = useState(false);
  const [zoom, setZoom] = useState(1);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const s = load<{ img: string; spots: Spot[] } | null>('sq-edu-label', null);
    if (s?.img) (setImg(s.img), setSpots(s.spots || []));
  }, []);
  const persist = (i: string, s: Spot[]) => save('sq-edu-label', { img: i, spots: s });
  const bank = useMemo(() => shuffle(spots.map((s) => s.t)), [spots, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const placed = new Set(Object.values(answers));
  const right = spots.filter((s, i) => sameAns(answers[i] || '', s.t)).length;
  return (
    <div className="edu-game">
      <div className="edu-row">
        <Button size="sm" variant="outline" onClick={() => file.current?.click()}>
          <Upload size={15} /> {L('Rasm yuklash', 'Upload a picture', 'Загрузить картинку')}
        </Button>
        <div className="edu-tabs">
          <button
            type="button"
            className={mode === 'edit' ? 'is-on' : ''}
            onClick={() => setMode('edit')}
          >
            ✏️ {L('Nuqtalarni belgilash', 'Mark points', 'Отметить точки')}
          </button>
          <button
            type="button"
            className={mode === 'play' ? 'is-on' : ''}
            disabled={spots.length < 2}
            onClick={() => (setMode('play'), setAnswers({}), setChecked(false))}
          >
            ▶ {L('O‘ynash', 'Play', 'Играть')}
          </button>
        </div>
        <Button size="sm" variant="outline" onClick={() => setZoom(Math.min(2, zoom + 0.25))}>
          +
        </Button>
        <Button size="sm" variant="outline" onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}>
          −
        </Button>
        <input
          ref={file}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const b = await shrink(f, 1200);
              const url = await new Promise<string>((ok) => {
                const r = new FileReader();
                r.onload = () => ok(String(r.result));
                r.readAsDataURL(b);
              });
              setImg(url);
              setSpots([]);
              persist(url, []);
            } catch (err) {
              toast(String((err as Error).message || err));
            }
          }}
        />
      </div>
      {!img ? (
        <div className="edu-empty">
          <span aria-hidden="true">🖼️</span>
          <b>{L('Rasm yuklang', 'Upload a picture', 'Загрузите картинку')}</b>
          <small>
            {L(
              'Masalan: biznes-model kanvasi, xarita, mahsulot sxemasi. Keyin rasm ustiga bosib nuqta va nomini qo‘ying.',
              'E.g. a business model canvas, a map or a product diagram. Then click the picture to add points.',
              'Например: канва бизнес-модели, карта, схема. Затем нажмите на картинку.',
            )}
          </small>
        </div>
      ) : (
        <div className="edu-label-wrap">
          <div
            className="edu-label-img"
            style={{ width: 100 * zoom + '%' }}
            onClick={(e) => {
              const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
              const x = ((e.clientX - r.left) / r.width) * 100,
                y = ((e.clientY - r.top) / r.height) * 100;
              if (mode === 'edit') {
                if ((e.target as HTMLElement).closest('.edu-spot')) return;
                const t = prompt(
                  L('Bu nuqtaning nomi:', 'Name of this point:', 'Название точки:'),
                )?.trim();
                if (t) {
                  const s = [...spots, { x, y, t: t.slice(0, 60) }];
                  setSpots(s);
                  persist(img, s);
                }
              }
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img loading="lazy" decoding="async" src={img} alt="" />
            {spots.map((s, i) => (
              <button
                key={i}
                type="button"
                className={
                  'edu-spot' +
                  (checked ? (sameAns(answers[i] || '', s.t) ? ' is-ok' : ' is-bad') : '')
                }
                style={{ left: s.x + '%', top: s.y + '%' }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (mode === 'edit') {
                    if (
                      confirm(
                        L('Nuqta o‘chirilsinmi?', 'Delete this point?', 'Удалить точку?') +
                          ' — ' +
                          s.t,
                      )
                    ) {
                      const n = spots.filter((_, j) => j !== i);
                      setSpots(n);
                      persist(img, n);
                    }
                  } else if (pick) {
                    setAnswers({ ...answers, [i]: pick });
                    setPick('');
                    setChecked(false);
                  } else if (answers[i])
                    setAnswers(
                      Object.fromEntries(Object.entries(answers).filter(([k]) => +k !== i)),
                    );
                }}
              >
                <span>{i + 1}</span>
                {(mode === 'edit' || answers[i]) && <em>{mode === 'edit' ? s.t : answers[i]}</em>}
              </button>
            ))}
          </div>
          {mode === 'play' && (
            <div className="edu-form">
              <div className="edu-bank">
                {bank.map((t, k) => (
                  <button
                    key={k}
                    type="button"
                    disabled={placed.has(t)}
                    className={pick === t ? 'is-on' : ''}
                    onClick={() => setPick(pick === t ? '' : t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <p className="edu-hint">
                {L(
                  'Nomni tanlang, so‘ng rasmdagi raqamli nuqtani bosing.',
                  'Pick a label, then click its numbered point.',
                  'Выберите подпись и нажмите точку.',
                )}
              </p>
              <div className="edu-row">
                <Button
                  onClick={() => (
                    setChecked(true),
                    recordResult('label', right * 100, spots.length * 100)
                  )}
                >
                  {L('Tekshirish', 'Check', 'Проверить')}
                </Button>
                {checked && (
                  <b>
                    {right} / {spots.length}
                  </b>
                )}
              </div>
            </div>
          )}
          {mode === 'edit' && (
            <p className="edu-hint">
              {L(
                'Rasm ustiga bosing — nuqta va nomi qo‘shiladi. Nuqtani bosib o‘chirish mumkin. Rasm shu brauzerda saqlanadi.',
                'Click the picture to add a point. Click a point to delete it. Saved in this browser.',
                'Нажмите на картинку — добавится точка. Сохраняется в браузере.',
              )}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- 48. Interaktiv video dars ---------- */
type VQ = { at: number; q: string; o: string[]; c: number; e?: string };
type VLesson = { url: string; qs: VQ[] };
const SAMPLE_VIDEO: VLesson = { url: '', qs: [] };
declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement, opts: unknown) => YTPlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}
type YTPlayer = {
  getCurrentTime: () => number;
  pauseVideo: () => void;
  playVideo: () => void;
  destroy: () => void;
  getDuration: () => number;
};
function loadYT() {
  return new Promise<void>((ok) => {
    if (window.YT?.Player) return ok();
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => (prev?.(), ok());
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(s);
    }
  });
}
const parseTime = (s: string) => {
  const p = s.split(':').map(Number);
  return p.length === 2
    ? p[0] * 60 + p[1]
    : p.length === 3
      ? p[0] * 3600 + p[1] * 60 + p[2]
      : +s || 0;
};
export function InteractiveVideo({ share }: { share?: string }) {
  const { toast } = useApp();
  const L = useL();
  const [lesson, setLesson] = useState<VLesson>(SAMPLE_VIDEO);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'edit' | 'play'>('edit');
  const [link, setLink] = useState('');
  useEffect(() => {
    const s = load<VLesson | null>('sq-edu-video', null);
    if (s?.url) (setLesson(s), setText(vtext(s.qs)));
  }, []);
  useEffect(() => {
    if (!share) return;
    void decodeShare<VLesson>(share).then((v) => {
      if (v?.url) (setLesson(v), setText(vtext(v.qs)), setMode('play'));
    });
  }, [share]);
  const vtext = (qs: VQ[]) =>
    qs
      .map(
        (q) =>
          Math.floor(q.at / 60) +
          ':' +
          String(q.at % 60).padStart(2, '0') +
          ' ' +
          q.q +
          '\n' +
          q.o.map((o, j) => (j === q.c ? '+ ' : '') + o).join('\n'),
      )
      .join('\n\n');
  const apply = () => {
    const qs: VQ[] = [];
    for (const b of text.split(/\n\s*\n/)) {
      const ls = lines(b);
      const m = ls[0]?.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s+(.+)$/);
      if (!m) continue;
      let c = -1;
      const o = ls.slice(1, 5).map((x, j) => {
        if (/^\+/.test(x)) c = j;
        return x.replace(/^\+\s*/, '');
      });
      if (o.length >= 2 && c >= 0) qs.push({ at: parseTime(m[1]), q: m[2], o, c });
    }
    const v = { ...lesson, qs: qs.sort((a, b) => a.at - b.at) };
    setLesson(v);
    save('sq-edu-video', v);
    toast('✅ ' + qs.length + ' ' + L('ta savol', 'questions', 'вопросов'));
  };
  const id = youtubeId(lesson.url);
  return (
    <div className="edu-game">
      <div className="edu-row">
        <div className="edu-tabs">
          <button
            type="button"
            className={mode === 'edit' ? 'is-on' : ''}
            onClick={() => setMode('edit')}
          >
            ✏️ {L('Tayyorlash', 'Prepare', 'Подготовка')}
          </button>
          <button
            type="button"
            className={mode === 'play' ? 'is-on' : ''}
            disabled={!id || !lesson.qs.length}
            onClick={() => setMode('play')}
          >
            ▶ {L('Ko‘rish', 'Watch', 'Смотреть')}
          </button>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!id}
          onClick={async () =>
            setLink(link ? '' : siteUrl('arena/t/video~' + (await encodeShare(lesson))))
          }
        >
          🔗 {L('Ulashish', 'Share', 'Поделиться')}
        </Button>
      </div>
      {link && <ShareBox url={link} title="🎬 Video dars" qr={link.length < 1800} />}
      {mode === 'edit' ? (
        <div className="edu-form">
          <label className="edu-field">
            YouTube {L('havolasi', 'link', 'ссылка')}
            <input
              className="input"
              value={lesson.url}
              placeholder="https://www.youtube.com/watch?v=…"
              onChange={(e) => setLesson({ ...lesson, url: e.target.value.trim() })}
            />
          </label>
          {lesson.url && !id && (
            <p className="edu-warn">
              ⚠️ {L('YouTube havolasi noto‘g‘ri', 'Not a YouTube link', 'Неверная ссылка YouTube')}
            </p>
          )}
          <label className="edu-field">
            {L(
              'Savollar: «daqiqa:soniya savol», keyin variantlar (to‘g‘risi oldida +)',
              'Questions: “mm:ss question”, then options (+ before the right one)',
              'Вопросы: «мм:сс вопрос», затем варианты (+ перед верным)',
            )}
            <textarea
              className="input"
              rows={10}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={
                '1:30 Videoda qaysi xarajat turi aytildi?\n+ Doimiy\nO‘zgaruvchan\nSoliq\n\n3:05 Foyda qanday hisoblanadi?\n+ Tushum − xarajat\nTushum + xarajat'
              }
            />
          </label>
          <Button onClick={apply} disabled={!id}>
            💾 {L('Saqlash', 'Save', 'Сохранить')}
          </Button>
          <p className="edu-hint">
            {L(
              'Faqat ruxsat etilgan (ochiq) YouTube videolaridan foydalaning — mualliflik huquqiga rioya qiling.',
              'Only use public YouTube videos you may share — respect copyright.',
              'Используйте только открытые видео — соблюдайте авторские права.',
            )}
          </p>
        </div>
      ) : (
        id && <VideoPlayer id={id} qs={lesson.qs} />
      )}
    </div>
  );
}
function VideoPlayer({ id, qs }: { id: string; qs: VQ[] }) {
  const L = useL();
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YTPlayer | null>(null);
  const [ask, setAsk] = useState<number | null>(null);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [res, setRes] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true,
      timer: ReturnType<typeof setInterval>;
    void loadYT().then(() => {
      if (!live || !host.current || !window.YT) return;
      const el = document.createElement('div');
      host.current.appendChild(el);
      player.current = new window.YT.Player(el, {
        videoId: id,
        width: '100%',
        height: '100%',
        playerVars: { rel: 0, modestbranding: 1 },
      });
      timer = setInterval(() => {
        const t = player.current?.getCurrentTime?.() || 0;
        const k = qs.findIndex((q, i) => !doneRef.current[i] && t >= q.at && t < q.at + 2.5);
        if (k >= 0 && askRef.current === null) {
          player.current?.pauseVideo();
          setAsk(k);
          askRef.current = k;
        }
      }, 300);
    });
    return () => {
      live = false;
      clearInterval(timer);
      player.current?.destroy?.();
    };
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const doneRef = useRef(done);
  doneRef.current = done;
  const askRef = useRef<number | null>(null);
  const q = ask !== null ? qs[ask] : null;
  const score = Object.values(done).filter(Boolean).length;
  return (
    <div className="edu-video">
      <div className="edu-video-frame" ref={host} />
      {q && (
        <div className="edu-video-q">
          <h3>❓ {q.q}</h3>
          <AnswerGrid
            options={q.o}
            reveal={res === null ? undefined : [q.c]}
            disabled={res !== null}
            onPick={(c) => setRes(c[0] === q.c)}
          />
          {res !== null && (
            <Button
              onClick={() => {
                setDone({ ...done, [ask!]: res });
                setAsk(null);
                askRef.current = null;
                setRes(null);
                player.current?.playVideo();
              }}
            >
              ▶ {L('Davom etish', 'Continue', 'Продолжить')}
            </Button>
          )}
        </div>
      )}
      <p className="edu-hint">
        {L('Javob berilgan', 'Answered', 'Отвечено')}: {Object.keys(done).length} / {qs.length} · ✅{' '}
        {score}
      </p>
    </div>
  );
}
