'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import { Button } from '../ui/button';
import type { ArenaMe } from '../arena-online';
import { BOARD_TEMPLATES, BoardSetup, printBoard, type BoardSection } from './live-tools';
import {
  downloadCsv,
  downloadSvg,
  escHtml,
  fmtTime,
  lines,
  load,
  printHtml,
  PrintButton,
  save,
  shuffle,
  svgToPng,
  uid,
  useL,
} from './ui';

/* 🧠 Pedagogik metodlar (EduMetod 13–30): har biri — interaktiv ish maydoni (yakka, shu brauzerda saqlanadi) va
   «📖 Qanday o'tkaziladi» qo'llanmasi; doskali metodlar (SWOT, BBB, FSMU, T-jadval, olti qalpoq, SCAMPER) jonli
   rejimda ham ishlaydi — talabalar telefondan stiker qo'shadi va ovoz beradi. */

/* ---------- doskali metodlar (yakka rejim + jonli tugmasi) ---------- */
type LNote = { id: string; t: string; s: string; up: number; star?: boolean; r?: number[] };
export function LocalBoard({
  tpl,
  me,
  rate,
}: {
  tpl: string;
  me: ArenaMe | null;
  rate?: string[];
}) {
  const L = useL();
  const base = BOARD_TEMPLATES[tpl];
  const key = 'sq-edu-board-' + tpl;
  const [topic, setTopic] = useState('');
  const [secs, setSecs] = useState<BoardSection[]>(base.secs);
  const [notes, setNotes] = useState<LNote[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [live, setLive] = useState(false);
  useEffect(() => {
    const s = load<{ topic: string; secs: BoardSection[]; notes: LNote[] } | null>(key, null);
    if (s)
      (setTopic(s.topic || ''),
        setSecs(s.secs?.length ? s.secs : base.secs),
        setNotes(s.notes || []));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => save(key, { topic, secs, notes }), [key, topic, secs, notes]);
  const add = (s: string) => {
    const t = (draft[s] || '').trim();
    if (!t) return;
    setNotes([...notes, { id: uid(6), t: t.slice(0, 200), s, up: 0 }]);
    setDraft({ ...draft, [s]: '' });
  };
  const score = (n: LNote) => (n.r || []).reduce((a, b) => a + b, 0);
  if (live) return <BoardSetup me={me} tpl={tpl} />;
  return (
    <div className="edu-method">
      <div className="edu-row">
        <input
          className="input edu-title-input"
          placeholder={L('Mavzu / tahlil obyekti', 'Topic / subject', 'Тема / объект')}
          value={topic}
          maxLength={120}
          onChange={(e) => setTopic(e.target.value)}
        />
        <Button variant="outline" onClick={() => setLive(true)}>
          <Users size={15} />{' '}
          {L(
            'Jonli (qatnashchilar telefondan)',
            'Live (participants’ phones)',
            'Онлайн (с телефонов)',
          )}
        </Button>
        <PrintButton
          onClick={() =>
            printBoard(
              topic || base.t,
              secs,
              notes.map((n) => ({
                t: n.t + (rate ? ' [' + score(n) + ']' : ''),
                s: n.s,
                up: Object.fromEntries(Array.from({ length: n.up }, (_, i) => ['v' + i, 1])),
              })),
            )
          }
        />
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            downloadCsv(tpl + '.csv', [
              [
                L('Bo‘lim', 'Section', 'Раздел'),
                L('Fikr', 'Note', 'Заметка'),
                L('Ovoz', 'Votes', 'Голоса'),
                ...(rate || []),
              ],
              ...notes.map((n) => [
                secs.find((s) => s.id === n.s)?.t || '',
                n.t,
                n.up,
                ...(n.r || []),
              ]),
            ])
          }
        >
          📊 Excel
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            confirm(L('Hammasi tozalansinmi?', 'Clear everything?', 'Очистить всё?')) &&
            setNotes([])
          }
        >
          🧹
        </Button>
      </div>
      <div className={'edu-board n' + secs.length + (tpl === 'swot' ? ' is-swot' : '')}>
        {secs.map((s) => (
          <section key={s.id} className={'edu-board-col tone-' + s.c}>
            <input
              className="edu-col-title"
              value={s.t}
              onChange={(e) =>
                setSecs(secs.map((x) => (x.id === s.id ? { ...x, t: e.target.value } : x)))
              }
              aria-label={L('Ustun nomi', 'Column name', 'Название')}
            />
            {s.hint && <small className="edu-hint">{s.hint}</small>}
            <ul>
              {notes
                .filter((n) => n.s === s.id)
                .sort((a, b) => (rate ? score(b) - score(a) : b.up - a.up))
                .map((n) => (
                  <li key={n.id} className={'edu-note' + (n.star ? ' is-star' : '')}>
                    <p>{n.t}</p>
                    {rate && (
                      <span className="edu-rates">
                        {rate.map((r, k) => (
                          <label key={r}>
                            {r}
                            <select
                              value={n.r?.[k] || 0}
                              onChange={(e) =>
                                setNotes(
                                  notes.map((x) =>
                                    x.id === n.id
                                      ? {
                                          ...x,
                                          r: Object.assign([...(x.r || rate.map(() => 0))], {
                                            [k]: +e.target.value,
                                          }),
                                        }
                                      : x,
                                  ),
                                )
                              }
                            >
                              {[0, 1, 2, 3, 4, 5].map((v) => (
                                <option key={v}>{v}</option>
                              ))}
                            </select>
                          </label>
                        ))}
                        <b>Σ {score(n)}</b>
                      </span>
                    )}
                    <span className="edu-note-tools">
                      <button
                        type="button"
                        onClick={() =>
                          setNotes(notes.map((x) => (x.id === n.id ? { ...x, up: x.up + 1 } : x)))
                        }
                      >
                        👍 {n.up}
                      </button>
                      <button
                        type="button"
                        aria-pressed={!!n.star}
                        onClick={() =>
                          setNotes(notes.map((x) => (x.id === n.id ? { ...x, star: !x.star } : x)))
                        }
                      >
                        {n.star ? '⭐' : '☆'}
                      </button>
                      {secs.length > 1 && (
                        <select
                          aria-label={L('Ko‘chirish', 'Move', 'Переместить')}
                          value={n.s}
                          onChange={(e) =>
                            setNotes(
                              notes.map((x) => (x.id === n.id ? { ...x, s: e.target.value } : x)),
                            )
                          }
                        >
                          {secs.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.t.slice(0, 16)}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                        onClick={() => setNotes(notes.filter((x) => x.id !== n.id))}
                      >
                        <Trash2 size={13} />
                      </button>
                    </span>
                  </li>
                ))}
            </ul>
            <form className="edu-note-add" onSubmit={(e) => (e.preventDefault(), add(s.id))}>
              <input
                className="input"
                placeholder={L('+ fikr qo‘shish', '+ add a note', '+ добавить')}
                value={draft[s.id] || ''}
                maxLength={200}
                onChange={(e) => setDraft({ ...draft, [s.id]: e.target.value })}
              />
            </form>
          </section>
        ))}
      </div>
      {tpl === 'swot' && notes.length > 0 && (
        <div className="panel edu-swot-out">
          <b>🧭 {L('Strategik xulosa', 'Strategic summary', 'Стратегический вывод')}</b>
          <p>
            <b>SO:</b>{' '}
            {L(
              'Kuchli tomonlardan foydalanib imkoniyatni egallash',
              'Use strengths to seize opportunities',
              'Использовать сильные стороны',
            )}{' '}
            —{' '}
            {[...notes.filter((n) => n.s === 's'), ...notes.filter((n) => n.s === 'o')]
              .filter((n) => n.star || n.up)
              .map((n) => n.t)
              .slice(0, 4)
              .join('; ') || '…'}
          </p>
          <p>
            <b>WT:</b>{' '}
            {L(
              'Zaif tomon va xavflarni kamaytirish',
              'Reduce weaknesses and threats',
              'Снизить слабости и угрозы',
            )}{' '}
            —{' '}
            {[...notes.filter((n) => n.s === 'w'), ...notes.filter((n) => n.s === 't')]
              .filter((n) => n.star || n.up)
              .map((n) => n.t)
              .slice(0, 4)
              .join('; ') || '…'}
          </p>
          <small className="edu-hint">
            {L(
              'Xulosaga ⭐ yoki 👍 olgan fikrlar kiradi.',
              'Starred or voted notes appear here.',
              'Сюда попадают отмеченные идеи.',
            )}
          </small>
        </div>
      )}
    </div>
  );
}

/* ---------- 14. Klaster va 15. Aqliy xarita (daraxt → radial yoki daraxt ko'rinish) ---------- */
type Node = { id: string; t: string; kids: Node[]; c?: number; fold?: boolean };
const NODE_COLORS = [
  '#8b5cf6',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#ec4899',
  '#6366f1',
  '#14b8a6',
];
function outlineToTree(text: string, root: string): Node {
  const top: Node = { id: 'r', t: root, kids: [] };
  const stack: { d: number; n: Node }[] = [{ d: -1, n: top }];
  lines(text.replace(/\t/g, '  ')).forEach(() => {});
  text.split(/\r?\n/).forEach((raw) => {
    if (!raw.trim()) return;
    const d = Math.floor((raw.match(/^\s*/)?.[0].replace(/\t/g, '  ').length || 0) / 2);
    const n: Node = { id: uid(5), t: raw.trim().replace(/^[-*•]\s*/, ''), kids: [] };
    while (stack.length > 1 && stack[stack.length - 1].d >= d) stack.pop();
    stack[stack.length - 1].n.kids.push(n);
    stack.push({ d, n });
  });
  return top;
}
function depth(n: Node, folded: Set<string>): number {
  return !n.kids.length || folded.has(n.id)
    ? 0
    : 1 + Math.max(...n.kids.map((k) => depth(k, folded)));
}
function count(n: Node): number {
  return 1 + n.kids.reduce((a, k) => a + count(k), 0);
}
function leaves(n: Node, folded: Set<string>): number {
  return !n.kids.length || folded.has(n.id) ? 1 : n.kids.reduce((a, k) => a + leaves(k, folded), 0);
}
export function MindMap({ kind }: { kind: 'cluster' | 'mindmap' }) {
  const L = useL();
  const key = 'sq-edu-map-' + kind;
  const [root, setRoot] = useState('Biznes-reja');
  const [text, setText] = useState(
    'Mahsulot\n  Muammo\n  Yechim\nBozor\n  Mijozlar\n  Raqobatchilar\nMoliya\n  Xarajatlar\n  Daromad\n  Zararsizlik nuqtasi\nJamoa\n  Rollar\nMarketing\n  Kanallar\n  Narx',
  );
  const [layout, setLayout] = useState<'radial' | 'tree'>(kind === 'cluster' ? 'radial' : 'tree');
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [q, setQ] = useState('');
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const s = load<{ root: string; text: string } | null>(key, null);
    if (s) (setRoot(s.root), setText(s.text));
  }, [key]);
  useEffect(() => save(key, { root, text }), [key, root, text]);
  const tree = useMemo(() => outlineToTree(text, root), [text, root]);
  // daraxtdagi tugunlar uchun barqaror id: matndagi o'rni bo'yicha
  const W = 1000,
    H = 640;
  const items: {
    x: number;
    y: number;
    t: string;
    d: number;
    c: number;
    id: string;
    px?: number;
    py?: number;
    hasKids: boolean;
  }[] = [];
  if (layout === 'radial') {
    const total = Math.max(1, leaves(tree, folded));
    let acc = 0;
    const place = (n: Node, d: number, c: number, px?: number, py?: number) => {
      const lv = leaves(n, folded);
      const a = ((acc + lv / 2) / total) * Math.PI * 2 - Math.PI / 2;
      const r = d === 0 ? 0 : 120 + (d - 1) * 130;
      const x = W / 2 + r * Math.cos(a) * 1.25,
        y = H / 2 + r * Math.sin(a);
      items.push({ x, y, t: n.t, d, c, id: n.id, px, py, hasKids: n.kids.length > 0 });
      if (!n.kids.length || folded.has(n.id)) acc += 1;
      else n.kids.forEach((k, i) => place(k, d + 1, d === 0 ? i : c, x, y));
    };
    place(tree, 0, 0);
  } else {
    const total = Math.max(1, leaves(tree, folded));
    let acc = 0;
    const place = (n: Node, d: number, c: number, px?: number, py?: number) => {
      const lv = leaves(n, folded);
      const y = 30 + ((acc + lv / 2) / total) * (H - 60);
      const x = 100 + d * ((W - 220) / Math.max(1, depth(tree, folded)));
      items.push({ x, y, t: n.t, d, c, id: n.id, px, py, hasKids: n.kids.length > 0 });
      if (!n.kids.length || folded.has(n.id)) acc += 1;
      else n.kids.forEach((k, i) => place(k, d + 1, d === 0 ? i : c, x, y));
    };
    place(tree, 0, 0);
  }
  const hit = q.trim().toLowerCase();
  return (
    <div className="edu-method">
      <div className="edu-map-grid">
        <div className="edu-form">
          <label className="edu-field">
            {L('Markaziy mavzu', 'Central topic', 'Центральная тема')}
            <input
              className="input"
              value={root}
              maxLength={60}
              onChange={(e) => setRoot(e.target.value)}
            />
          </label>
          <label className="edu-field">
            {L(
              'Tarmoqlar (har qatorda; ichkariga 2 bo‘sh joy — kichik tarmoq)',
              'Branches (one per line; indent 2 spaces for a sub-branch)',
              'Ветви (по строке; отступ 2 пробела — подветвь)',
            )}
            <textarea
              className="input mono"
              rows={14}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <small className="edu-hint">
            {count(tree) - 1} {L('ta tugun', 'nodes', 'узлов')}
          </small>
        </div>
        <div>
          <div className="edu-row">
            <div className="edu-tabs">
              <button
                type="button"
                className={layout === 'radial' ? 'is-on' : ''}
                onClick={() => setLayout('radial')}
              >
                {L('Radial', 'Radial', 'Радиально')}
              </button>
              <button
                type="button"
                className={layout === 'tree' ? 'is-on' : ''}
                onClick={() => setLayout('tree')}
              >
                {L('Daraxt', 'Tree', 'Дерево')}
              </button>
            </div>
            <input
              className="input"
              placeholder={L('Qidiruv…', 'Search…', 'Поиск…')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ maxWidth: 160 }}
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => svg.current && void svgToPng(svg.current, kind + '.png')}
            >
              🖼 PNG
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => svg.current && downloadSvg(svg.current, kind + '.svg')}
            >
              SVG
            </Button>
          </div>
          <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="edu-map" role="img" aria-label={root}>
            <rect width={W} height={H} fill="#fff" />
            {items.map((n) =>
              n.px !== undefined ? (
                <path
                  key={'l' + n.id}
                  d={
                    layout === 'tree'
                      ? `M${n.px + 70},${n.py} C${(n.px + n.x) / 2 + 30},${n.py} ${(n.px + n.x) / 2},${n.y} ${n.x - 70},${n.y}`
                      : `M${n.px},${n.py} L${n.x},${n.y}`
                  }
                  stroke={NODE_COLORS[n.c % NODE_COLORS.length]}
                  strokeWidth={Math.max(1.5, 5 - n.d)}
                  fill="none"
                  opacity={0.7}
                />
              ) : null,
            )}
            {items.map((n) => {
              const w = Math.min(190, Math.max(80, n.t.length * (n.d ? 8.5 : 10.5) + 24)),
                h = n.d === 0 ? 52 : 38;
              const col = n.d === 0 ? '#4c1d95' : NODE_COLORS[n.c % NODE_COLORS.length];
              const isHit = hit && n.t.toLowerCase().includes(hit);
              return (
                <g
                  key={n.id}
                  onClick={() =>
                    n.hasKids &&
                    n.d > 0 &&
                    setFolded((f) => {
                      const x = new Set(f);
                      if (x.has(n.id)) x.delete(n.id);
                      else x.add(n.id);
                      return x;
                    })
                  }
                  style={{ cursor: n.hasKids && n.d > 0 ? 'pointer' : 'default' }}
                >
                  <rect
                    x={n.x - w / 2}
                    y={n.y - h / 2}
                    width={w}
                    height={h}
                    rx={kind === 'cluster' ? h / 2 : 8}
                    fill={n.d <= 1 ? col : '#fff'}
                    stroke={isHit ? '#f59e0b' : col}
                    strokeWidth={isHit ? 4 : 2}
                  />
                  <text
                    x={n.x}
                    y={n.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={n.d === 0 ? 19 : n.d === 1 ? 15 : 14}
                    fontWeight={n.d <= 1 ? 700 : 500}
                    fill={n.d <= 1 ? '#fff' : '#1f2937'}
                  >
                    {n.t.length > 22 ? n.t.slice(0, 21) + '…' : n.t}
                    {folded.has(n.id) ? ' ⊕' : ''}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="edu-hint">
            {L(
              'Tarmoqni bosib yopish/ochish mumkin.',
              'Click a branch to fold or unfold it.',
              'Нажмите ветвь, чтобы свернуть.',
            )}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- 16. Venn diagrammasi ---------- */
type VItem = { t: string; r: string };
const REGIONS2 = ['A', 'B', 'AB'];
const REGIONS3 = ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'];
export function Venn() {
  const L = useL();
  const [names, setNames] = useState(['MChJ', 'YaTT', '']);
  const [items, setItems] = useState<VItem[]>([
    { t: 'Ustav kapitali kerak', r: 'A' },
    { t: 'Bir kishi ochishi mumkin', r: 'AB' },
    { t: 'Soliq to‘laydi', r: 'AB' },
    { t: 'Qarz uchun shaxsiy mol-mulk bilan javob beradi', r: 'B' },
    { t: 'Bir nechta ta’sischi bo‘lishi mumkin', r: 'A' },
    { t: 'Ro‘yxatdan o‘tkaziladi', r: 'AB' },
  ]);
  const [placed, setPlaced] = useState<Record<number, string>>({});
  const [mode, setMode] = useState<'edit' | 'play'>('play');
  const [pick, setPick] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const svg = useRef<SVGSVGElement>(null);
  const three = !!names[2].trim();
  const regs = three ? REGIONS3 : REGIONS2;
  useEffect(() => {
    const s = load<{ names: string[]; items: VItem[] } | null>('sq-edu-venn', null);
    if (s) (setNames(s.names), setItems(s.items));
  }, []);
  useEffect(() => save('sq-edu-venn', { names, items }), [names, items]);
  const label = (r: string) =>
    r
      .split('')
      .map((c) => names['ABC'.indexOf(c)] || c)
      .join(' ∩ ');
  // hududlar markazi (taxminan)
  const C = three
    ? {
        A: [300, 190],
        B: [500, 190],
        C: [400, 360],
        AB: [400, 165],
        AC: [330, 300],
        BC: [470, 300],
        ABC: [400, 255],
      }
    : { A: [270, 230], B: [530, 230], AB: [400, 230] };
  const order = useMemo(() => shuffle(items.map((_, i) => i)), [items, mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const right = items.filter((x, i) => placed[i] === x.r).length;
  return (
    <div className="edu-method">
      <div className="edu-row">
        <div className="edu-tabs">
          <button
            type="button"
            className={mode === 'play' ? 'is-on' : ''}
            onClick={() => (setMode('play'), setPlaced({}), setChecked(false))}
          >
            ▶ {L('Joylashtirish', 'Place items', 'Разместить')}
          </button>
          <button
            type="button"
            className={mode === 'edit' ? 'is-on' : ''}
            onClick={() => setMode('edit')}
          >
            ✏️ {L('Tayyorlash', 'Prepare', 'Подготовить')}
          </button>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => svg.current && void svgToPng(svg.current, 'venn.png')}
        >
          🖼 PNG
        </Button>
      </div>
      {mode === 'edit' && (
        <div className="panel edu-form">
          <div className="edu-row">
            {names.map((n, i) => (
              <input
                key={i}
                className="input"
                placeholder={
                  i === 2
                    ? L('3-tushuncha (ixtiyoriy)', '3rd idea (optional)', '3-е (необяз.)')
                    : 'ABC'[i]
                }
                value={n}
                maxLength={30}
                onChange={(e) => setNames(names.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ))}
          </div>
          {items.map((it, i) => (
            <div key={i} className="edu-row">
              <input
                className="input"
                value={it.t}
                maxLength={80}
                onChange={(e) =>
                  setItems(items.map((x, j) => (j === i ? { ...x, t: e.target.value } : x)))
                }
              />
              <select
                className="input"
                value={it.r}
                onChange={(e) =>
                  setItems(items.map((x, j) => (j === i ? { ...x, r: e.target.value } : x)))
                }
                aria-label={L('To‘g‘ri hudud', 'Right region', 'Верная область')}
              >
                {regs.map((r) => (
                  <option key={r} value={r}>
                    {label(r)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                onClick={() => setItems(items.filter((_, j) => j !== i))}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={() => setItems([...items, { t: '', r: 'AB' }])}
          >
            <Plus size={14} /> {L('Xususiyat', 'Feature', 'Признак')}
          </Button>
        </div>
      )}
      {mode === 'play' && (
        <div className="edu-bank">
          {order
            .filter((i) => placed[i] === undefined && items[i].t)
            .map((i) => (
              <button
                key={i}
                type="button"
                className={pick === i ? 'is-on' : ''}
                onClick={() => setPick(pick === i ? null : i)}
              >
                {items[i].t}
              </button>
            ))}
        </div>
      )}
      <svg ref={svg} viewBox="0 0 800 480" className="edu-venn" role="img" aria-label="Venn">
        <rect width={800} height={480} fill="#fff" />
        {three ? (
          <>
            <circle cx={330} cy={200} r={160} className="v-a" />
            <circle cx={470} cy={200} r={160} className="v-b" />
            <circle cx={400} cy={320} r={160} className="v-c" />
          </>
        ) : (
          <>
            <circle cx={320} cy={240} r={200} className="v-a" />
            <circle cx={480} cy={240} r={200} className="v-b" />
          </>
        )}
        <text x={three ? 200 : 150} y={40} className="v-name">
          {names[0]}
        </text>
        <text x={three ? 560 : 600} y={40} className="v-name">
          {names[1]}
        </text>
        {three && (
          <text x={400} y={470} className="v-name" textAnchor="middle">
            {names[2]}
          </text>
        )}
        {regs.map((r) => {
          const [x, y] = (C as Record<string, number[]>)[r];
          const here = items.map((it, i) => ({ it, i })).filter(({ i }) => placed[i] === r);
          return (
            <g
              key={r}
              onClick={() =>
                pick !== null &&
                (setPlaced({ ...placed, [pick]: r }), setPick(null), setChecked(false))
              }
              style={{ cursor: pick !== null ? 'copy' : 'default' }}
            >
              <circle
                cx={x}
                cy={y}
                r={three ? 38 : 70}
                fill={pick !== null ? '#7c3aed22' : 'transparent'}
              />
              {here.map(({ it, i }, k) => (
                <text
                  key={i}
                  x={x}
                  y={y - (here.length - 1) * 9 + k * 18}
                  textAnchor="middle"
                  fontSize={12}
                  fontWeight={600}
                  fill={checked ? (it.r === r ? '#15803d' : '#b91c1c') : '#1f2937'}
                  onClick={(e) => (
                    e.stopPropagation(),
                    setPlaced(
                      Object.fromEntries(Object.entries(placed).filter(([kk]) => +kk !== i)),
                    )
                  )}
                >
                  {(checked ? (it.r === r ? '✓ ' : '✗ ') : '') +
                    (it.t.length > 26 ? it.t.slice(0, 25) + '…' : it.t)}
                </text>
              ))}
            </g>
          );
        })}
      </svg>
      {mode === 'play' && (
        <div className="edu-row center">
          <Button
            onClick={() => setChecked(true)}
            disabled={Object.keys(placed).length < items.filter((x) => x.t).length}
          >
            {L('Tekshirish', 'Check', 'Проверить')}
          </Button>
          {checked && (
            <b>
              {right} / {items.length}
            </b>
          )}
          <span className="edu-hint">
            {L(
              'Xususiyatni tanlang va diagrammadagi hududni bosing.',
              'Pick a feature, then click a region.',
              'Выберите признак и нажмите область.',
            )}
          </span>
        </div>
      )}
    </div>
  );
}

/* ---------- 17. Baliq skeleti ---------- */
const SIX_M = ['Odamlar', 'Usul', 'Uskunalar', 'Material', 'O‘lchov', 'Muhit'];
export function Fishbone() {
  const L = useL();
  const [problem, setProblem] = useState('Oylik sotuv 30% kamaydi');
  const [cats, setCats] = useState<
    { t: string; causes: { t: string; ev?: string; star?: boolean }[] }[]
  >(SIX_M.map((t) => ({ t, causes: [] })));
  const [add, setAdd] = useState<Record<number, string>>({});
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const s = load<{ problem: string; cats: typeof cats } | null>('sq-edu-fish', null);
    if (s) (setProblem(s.problem), setCats(s.cats));
  }, []);
  useEffect(() => save('sq-edu-fish', { problem, cats }), [problem, cats]);
  const W = 1000,
    H = 520,
    top = cats.slice(0, Math.ceil(cats.length / 2)),
    bot = cats.slice(Math.ceil(cats.length / 2));
  const boneX = (i: number, n: number) => 140 + ((i + 0.5) * 620) / Math.max(1, n);
  return (
    <div className="edu-method">
      <div className="edu-row">
        <input
          className="input edu-title-input"
          value={problem}
          maxLength={80}
          onChange={(e) => setProblem(e.target.value)}
          aria-label={L('Muammo', 'Problem', 'Проблема')}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => svg.current && void svgToPng(svg.current, 'baliq-skeleti.png')}
        >
          🖼 PNG
        </Button>
        <PrintButton
          onClick={() =>
            printHtml(
              problem,
              '<h1>🐟 ' +
                escHtml(problem) +
                '</h1>' +
                cats
                  .map(
                    (c) =>
                      '<h2>' +
                      escHtml(c.t) +
                      '</h2><ul>' +
                      c.causes
                        .map(
                          (x) =>
                            '<li>' +
                            (x.star ? '⭐ ' : '') +
                            escHtml(x.t) +
                            (x.ev ? ' <span class="muted">(' + escHtml(x.ev) + ')</span>' : '') +
                            '</li>',
                        )
                        .join('') +
                      '</ul>',
                  )
                  .join(''),
            )
          }
        />
      </div>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} className="edu-fish" role="img" aria-label={problem}>
        <rect width={W} height={H} fill="#fff" />
        <line x1={60} y1={H / 2} x2={800} y2={H / 2} stroke="#334155" strokeWidth={5} />
        <path d={`M800,${H / 2 - 70} L980,${H / 2} L800,${H / 2 + 70} Z`} fill="#7c3aed" />
        <foreignObject x={808} y={H / 2 - 50} width={150} height={100}>
          <div className="edu-fish-head">{problem}</div>
        </foreignObject>
        {[top, bot].map((row, ri) =>
          row.map((c, i) => {
            const x = boneX(i, row.length),
              y0 = ri === 0 ? 40 : H - 40;
            return (
              <g key={ri + '-' + i}>
                <line x1={x - 60} y1={y0} x2={x + 40} y2={H / 2} stroke="#64748b" strokeWidth={3} />
                <text
                  x={x - 60}
                  y={ri === 0 ? y0 - 10 : y0 + 22}
                  fontWeight={700}
                  fontSize={15}
                  fill="#4c1d95"
                  textAnchor="middle"
                >
                  {c.t}
                </text>
                {c.causes.slice(0, 5).map((cs, k) => {
                  const t = (k + 1) / 6;
                  const px = x - 60 + 100 * t,
                    py = y0 + (H / 2 - y0) * t;
                  return (
                    <g key={k}>
                      <line
                        x1={px}
                        y1={py}
                        x2={px - 70}
                        y2={py}
                        stroke="#94a3b8"
                        strokeWidth={1.5}
                      />
                      <text
                        x={px - 74}
                        y={py + 4}
                        fontSize={11}
                        textAnchor="end"
                        fill={cs.star ? '#b45309' : '#334155'}
                        fontWeight={cs.star ? 700 : 400}
                      >
                        {(cs.star ? '⭐' : '') +
                          (cs.t.length > 22 ? cs.t.slice(0, 21) + '…' : cs.t)}
                      </text>
                    </g>
                  );
                })}
              </g>
            );
          }),
        )}
      </svg>
      <div className="edu-fish-cats">
        {cats.map((c, i) => (
          <section key={i} className="panel">
            <input
              className="edu-col-title"
              value={c.t}
              onChange={(e) =>
                setCats(cats.map((x, j) => (j === i ? { ...x, t: e.target.value } : x)))
              }
            />
            <ul>
              {c.causes.map((cs, k) => (
                <li key={k}>
                  <button
                    type="button"
                    aria-pressed={!!cs.star}
                    onClick={() =>
                      setCats(
                        cats.map((x, j) =>
                          j === i
                            ? {
                                ...x,
                                causes: x.causes.map((y, q) =>
                                  q === k ? { ...y, star: !y.star } : y,
                                ),
                              }
                            : x,
                        ),
                      )
                    }
                  >
                    {cs.star ? '⭐' : '☆'}
                  </button>
                  <span>{cs.t}</span>
                  <input
                    className="input"
                    placeholder={L('dalil', 'evidence', 'доказательство')}
                    value={cs.ev || ''}
                    onChange={(e) =>
                      setCats(
                        cats.map((x, j) =>
                          j === i
                            ? {
                                ...x,
                                causes: x.causes.map((y, q) =>
                                  q === k ? { ...y, ev: e.target.value } : y,
                                ),
                              }
                            : x,
                        ),
                      )
                    }
                  />
                  <button
                    type="button"
                    aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                    onClick={() =>
                      setCats(
                        cats.map((x, j) =>
                          j === i ? { ...x, causes: x.causes.filter((_, q) => q !== k) } : x,
                        ),
                      )
                    }
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <form
              onSubmit={(e) => (
                e.preventDefault(),
                (add[i] || '').trim() &&
                  (setCats(
                    cats.map((x, j) =>
                      j === i
                        ? { ...x, causes: [...x.causes, { t: add[i].trim().slice(0, 80) }] }
                        : x,
                    ),
                  ),
                  setAdd({ ...add, [i]: '' }))
              )}
            >
              <input
                className="input"
                placeholder={L('+ sabab', '+ cause', '+ причина')}
                value={add[i] || ''}
                onChange={(e) => setAdd({ ...add, [i]: e.target.value })}
              />
            </form>
          </section>
        ))}
      </div>
    </div>
  );
}

/* ---------- 21. Keys-stadi ---------- */
type Case = {
  title: string;
  tag: string;
  situation: string;
  problem: string;
  people: string;
  data: string;
  questions: string[];
  options: string[];
  task: string;
  criteria: string[];
  model: string;
};
const CASES: Case[] = [
  {
    title: '«Somsa Express»: narxni oshirish kerakmi?',
    tag: 'O‘quv keysi (to‘qima vaziyat)',
    situation:
      'Talaba Aziz universitet yonida somsa do‘koni ochdi. Bir dona somsa 4 000 so‘m, kuniga o‘rtacha 300 dona sotiladi. Un va go‘sht narxi oxirgi 3 oyda 25% oshdi.',
    problem:
      'Foyda kamaymoqda: narxni oshirsa mijozlar raqobatchiga ketishi mumkin, oshirmasa — zarar.',
    people:
      'Aziz (egasi), talabalar (asosiy mijozlar), qo‘shni kafe (raqobatchi), yetkazib beruvchi.',
    data: 'Bir dona tannarx: 2 900 so‘m (avval 2 300). Oylik ijara 6 mln, ish haqi 9 mln. Raqobatchida somsa 4 500 so‘m.',
    questions: [
      'Hozirgi oylik foyda qancha?',
      'Zararsizlik nuqtasi necha dona?',
      'Narxni 4 500 qilsa, savdo 15% kamaysa nima bo‘ladi?',
    ],
    options: [
      'Narxni 4 500 ga oshirish',
      'Somsani kichraytirib, narxni saqlash',
      'Kombo (somsa + choy) taklif qilish',
      'Yetkazib beruvchini almashtirish',
    ],
    task: 'Bitta strategiyani tanlang va raqamlar bilan asoslang.',
    criteria: [
      'Hisob-kitob to‘g‘riligi',
      'Mijozni hisobga olish',
      'Muqobillarni solishtirish',
      'Xulosaning aniqligi',
    ],
    model:
      'Oylik foyda ≈ (4 000 − 2 900) × 300 × 30 − 15 mln = −5,1 mln (zarar). 4 500 so‘mda 255 dona/kun bilan ≈ +2,9 mln. Kombo taklif o‘rtacha chekni oshiradi — narxni bosqichma-bosqich oshirish + kombo eng kam xavfli.',
  },
  {
    title: '«EduBox»: startapga investor kerakmi?',
    tag: 'O‘quv keysi (to‘qima vaziyat)',
    situation:
      'Uch talaba maktab o‘quvchilari uchun onlayn repetitorlik platformasini ishga tushirdi: 6 oyda 400 foydalanuvchi, 60 tasi pullik (oyiga 99 000 so‘m).',
    problem:
      'Investor 200 mln so‘m taklif qilmoqda, evaziga kompaniyaning 40% ulushini so‘ramoqda.',
    people: 'Asoschilar, investor, o‘qituvchilar, ota-onalar.',
    data: 'Oylik xarajat 7 mln so‘m. Mijozni jalb qilish narxi (CAC) 120 000 so‘m, mijoz o‘rtacha 5 oy qoladi.',
    questions: [
      'Mijozning umrbod qiymati (LTV) qancha?',
      'LTV/CAC nisbati yaxshimi?',
      '40% ulush adolatlimi?',
    ],
    options: [
      'Taklifni qabul qilish',
      'Kamroq ulush uchun muzokara',
      'Grant yoki akseleratorga topshirish',
      'O‘z daromadi hisobiga sekin o‘sish',
    ],
    task: 'Asoschilarga yozma tavsiya tayyorlang.',
    criteria: ['Moliyaviy tahlil', 'Xavflarni ko‘rish', 'Muqobil manbalar', 'Asoslash'],
    model:
      'LTV ≈ 99 000 × 5 = 495 000; LTV/CAC ≈ 4,1 — yaxshi. Hozirgi oylik tushum ≈ 5,9 mln. 200 mln ga 40% — kompaniya ≈ 500 mln deb baholangan; muzokara (25–30%) yoki akselerator granti bilan boshlash maqsadga muvofiq.',
  },
];
export function CaseStudy() {
  const L = useL();
  const [k, setK] = useState(0);
  const [ans, setAns] = useState<Record<string, string>>({});
  const [show, setShow] = useState(false);
  const c = CASES[k];
  useEffect(() => setAns(load('sq-edu-case-' + k, {})), [k]);
  useEffect(() => save('sq-edu-case-' + k, ans), [k, ans]);
  return (
    <div className="edu-method">
      <div className="edu-row">
        <select
          className="input"
          value={k}
          onChange={(e) => (setK(+e.target.value), setShow(false))}
        >
          {CASES.map((x, i) => (
            <option key={i} value={i}>
              {x.title}
            </option>
          ))}
        </select>
        <PrintButton
          onClick={() =>
            printHtml(
              c.title,
              '<h1>' +
                escHtml(c.title) +
                '</h1><p class="muted">' +
                escHtml(c.tag) +
                '</p>' +
                (
                  [
                    ['Vaziyat', c.situation],
                    ['Asosiy muammo', c.problem],
                    ['Ishtirokchilar', c.people],
                    ['Raqamlar', c.data],
                  ] as [string, string][]
                )
                  .map(([h, t]) => '<h2>' + h + '</h2><p>' + escHtml(t) + '</p>')
                  .join('') +
                '<h2>Savollar</h2><ol>' +
                c.questions.map((q) => '<li>' + escHtml(q) + '<br><br></li>').join('') +
                '</ol><h2>Muqobil yechimlar</h2><ul>' +
                c.options.map((o) => '<li>' + escHtml(o) + '</li>').join('') +
                '</ul><h2>Topshiriq</h2><p>' +
                escHtml(c.task) +
                '</p><h2>Baholash mezonlari</h2><ul>' +
                c.criteria.map((o) => '<li>' + escHtml(o) + '</li>').join('') +
                '</ul>',
            )
          }
        />
      </div>
      <article className="edu-case panel">
        <span className="edu-tag">{c.tag}</span>
        <h2>{c.title}</h2>
        {(
          [
            ['📍 ' + L('Vaziyat', 'Situation', 'Ситуация'), c.situation],
            ['❗ ' + L('Asosiy muammo', 'Main problem', 'Проблема'), c.problem],
            ['👥 ' + L('Ishtirokchilar', 'People', 'Участники'), c.people],
            ['📊 ' + L('Ma’lumotlar', 'Data', 'Данные'), c.data],
          ] as [string, string][]
        ).map(([h, t]) => (
          <section key={h}>
            <h3>{h}</h3>
            <p>{t}</p>
          </section>
        ))}
        <h3>❓ {L('Tahliliy savollar', 'Questions', 'Вопросы')}</h3>
        {c.questions.map((q, i) => (
          <label key={i} className="edu-field">
            {i + 1}. {q}
            <textarea
              className="input"
              rows={2}
              value={ans['q' + i] || ''}
              onChange={(e) => setAns({ ...ans, ['q' + i]: e.target.value })}
            />
          </label>
        ))}
        <h3>🔀 {L('Muqobil yechimlar', 'Options', 'Варианты')}</h3>
        <div className="edu-opts-pick">
          {c.options.map((o, i) => (
            <label key={i} className={'edu-check' + (ans.pick === String(i) ? ' is-on' : '')}>
              <input
                type="radio"
                name="case-pick"
                checked={ans.pick === String(i)}
                onChange={() => setAns({ ...ans, pick: String(i) })}
              />{' '}
              {o}
            </label>
          ))}
        </div>
        <label className="edu-field">
          ✅ {c.task}
          <textarea
            className="input"
            rows={4}
            value={ans.decision || ''}
            onChange={(e) => setAns({ ...ans, decision: e.target.value })}
          />
        </label>
        <p className="edu-hint">
          📏 {L('Baholash', 'Criteria', 'Критерии')}: {c.criteria.join(' · ')}
        </p>
        <Button variant="outline" onClick={() => setShow(!show)}>
          👁{' '}
          {L(
            'O‘qituvchi uchun namunaviy yechim',
            'Model answer (for the teacher)',
            'Образец решения',
          )}
        </Button>
        {show && <p className="edu-answer">{c.model}</p>}
      </article>
    </div>
  );
}

/* ---------- 22. Debat ---------- */
const ROUNDS = [
  { t: 'Tarafdor: kirish nutqi', s: 120, side: 0 },
  { t: 'Qarshi: kirish nutqi', s: 120, side: 1 },
  { t: 'Tarafdor: raddiya', s: 120, side: 0 },
  { t: 'Qarshi: raddiya', s: 120, side: 1 },
  { t: 'Qarshi: yakuniy nutq', s: 60, side: 1 },
  { t: 'Tarafdor: yakuniy nutq', s: 60, side: 0 },
];
const DEBATE_CRIT = [
  'Argument sifati',
  'Dalillar',
  'Mantiq',
  'Nutq madaniyati',
  'Jamoaviy ishtirok',
];
export function Debate() {
  const L = useL();
  const [topic, setTopic] = useState('Talaba o‘qish davomida biznes boshlashi kerak');
  const [args, setArgs] = useState<string[][]>([[], []]);
  const [add, setAdd] = useState(['', '']);
  const [r, setR] = useState(0);
  const [run, setRun] = useState(false);
  const [left, setLeft] = useState(ROUNDS[0].s);
  const [score, setScore] = useState<number[][]>([
    DEBATE_CRIT.map(() => 3),
    DEBATE_CRIT.map(() => 3),
  ]);
  const [votes, setVotes] = useState([0, 0]);
  const [log, setLog] = useState<string[]>([]);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setLeft((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [run]);
  useEffect(() => {
    if (!left && run) {
      setRun(false);
      setLog((l) => [...l, '⏰ ' + ROUNDS[r].t]);
    }
  }, [left, run, r]);
  const total = (i: number) => score[i].reduce((a, b) => a + b, 0);
  const sides = [L('Tarafdorlar', 'Pro', 'За'), L('Qarshilar', 'Con', 'Против')];
  return (
    <div className="edu-method">
      <input
        className="input edu-title-input"
        value={topic}
        maxLength={140}
        onChange={(e) => setTopic(e.target.value)}
        aria-label={L('Tezis', 'Motion', 'Тезис')}
      />
      <div className="edu-debate-timer panel">
        <div>
          <small>
            {r + 1}/{ROUNDS.length}
          </small>
          <b>{ROUNDS[r].t}</b>
        </div>
        <span className={'edu-timer-pill big' + (left <= 15 ? ' is-low' : '')}>
          {fmtTime(left * 1000)}
        </span>
        <div className="edu-row">
          <Button onClick={() => setRun(!run)}>{run ? '⏸' : '▶'}</Button>
          <Button
            variant="outline"
            disabled={r === 0}
            onClick={() => (setR(r - 1), setLeft(ROUNDS[r - 1].s), setRun(false))}
          >
            ←
          </Button>
          <Button
            variant="outline"
            disabled={r >= ROUNDS.length - 1}
            onClick={() => (
              setLog((l) => [...l, '✔ ' + ROUNDS[r].t]),
              setR(r + 1),
              setLeft(ROUNDS[r + 1].s),
              setRun(false)
            )}
          >
            →
          </Button>
        </div>
      </div>
      <div className="edu-two">
        {[0, 1].map((i) => (
          <section key={i} className={'panel edu-side side-' + i}>
            <h3>
              {i === 0 ? '👍' : '👎'} {sides[i]}
            </h3>
            <ol>
              {args[i].map((a, k) => (
                <li key={k}>{a}</li>
              ))}
            </ol>
            <form
              onSubmit={(e) => (
                e.preventDefault(),
                add[i].trim() &&
                  (setArgs(args.map((x, j) => (j === i ? [...x, add[i].trim()] : x))),
                  setAdd(add.map((x, j) => (j === i ? '' : x))))
              )}
            >
              <input
                className="input"
                placeholder={L('+ argument', '+ argument', '+ аргумент')}
                value={add[i]}
                onChange={(e) => setAdd(add.map((x, j) => (j === i ? e.target.value : x)))}
              />
            </form>
            <h4>⚖️ {L('Hakam bahosi', 'Judge score', 'Оценка судьи')} (1–5)</h4>
            {DEBATE_CRIT.map((c, k) => (
              <label key={c} className="edu-inline">
                {c}
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={score[i][k]}
                  onChange={(e) =>
                    setScore(
                      score.map((s, j) =>
                        j === i ? s.map((v, q) => (q === k ? +e.target.value : v)) : s,
                      ),
                    )
                  }
                />
                <b>{score[i][k]}</b>
              </label>
            ))}
            <p>
              Σ <b>{total(i)}</b> / {DEBATE_CRIT.length * 5} · 🙋{' '}
              {L('Zal ovozi', 'Audience', 'Зал')}: <b>{votes[i]}</b>{' '}
              <button
                type="button"
                className="edu-addopt"
                onClick={() => setVotes(votes.map((v, j) => (j === i ? v + 1 : v)))}
              >
                +1
              </button>
            </p>
          </section>
        ))}
      </div>
      <div className="edu-row center">
        <PrintButton
          label={L('Debat protokoli', 'Debate record', 'Протокол')}
          onClick={() =>
            printHtml(
              'Debat',
              '<h1>⚖️ ' +
                escHtml(topic) +
                '</h1>' +
                [0, 1]
                  .map(
                    (i) =>
                      '<h2>' +
                      sides[i] +
                      ' — ' +
                      total(i) +
                      ' ball, zal: ' +
                      votes[i] +
                      '</h2><ol>' +
                      args[i].map((a) => '<li>' + escHtml(a) + '</li>').join('') +
                      '</ol><table>' +
                      DEBATE_CRIT.map(
                        (c, k) => '<tr><td>' + c + '</td><td>' + score[i][k] + '</td></tr>',
                      ).join('') +
                      '</table>',
                  )
                  .join('') +
                '<h2>Jarayon</h2><ul>' +
                log.map((x) => '<li>' + escHtml(x) + '</li>').join('') +
                '</ul>',
            )
          }
        />
      </div>
    </div>
  );
}

/* ---------- 24. Sinkveyn ---------- */
const CINQ = [
  { n: 1, uz: 'Ot (mavzu)', en: 'Noun (topic)', ru: 'Существительное' },
  { n: 2, uz: 'Ikkita sifat', en: 'Two adjectives', ru: 'Два прилагательных' },
  { n: 3, uz: 'Uchta fe’l', en: 'Three verbs', ru: 'Три глагола' },
  { n: 4, uz: '4 so‘zli fikr', en: 'A four-word line', ru: 'Фраза из 4 слов' },
  { n: 1, uz: 'Xulosa (1 so‘z)', en: 'Summary (1 word)', ru: 'Итог (1 слово)' },
];
export function Cinquain() {
  const L = useL();
  const [rows, setRows] = useState([
    'Tadbirkor',
    'Tashabbuskor, jasur',
    'Izlanadi, yaratadi, tavakkal qiladi',
    'Muammoni imkoniyatga aylantiradi',
    'Yaratuvchi',
  ]);
  const [gallery, setGallery] = useState<{ rows: string[]; at: number; likes: number }[]>([]);
  useEffect(() => setGallery(load('sq-edu-cinq', [])), []);
  const words = (s: string) => s.split(/[\s,]+/).filter(Boolean).length;
  const ok = rows.every((r, i) => words(r) === CINQ[i].n);
  const card = useRef<SVGSVGElement>(null);
  return (
    <div className="edu-method">
      <div className="edu-two">
        <div className="edu-form">
          {CINQ.map((c, i) => (
            <label key={i} className="edu-field">
              {i + 1}. {L(c.uz, c.en, c.ru)}{' '}
              <small className={words(rows[i]) === c.n ? 'success-text' : 'edu-warn'}>
                ({words(rows[i])}/{c.n})
              </small>
              <input
                className="input"
                value={rows[i]}
                maxLength={80}
                onChange={(e) => setRows(rows.map((x, j) => (j === i ? e.target.value : x)))}
              />
            </label>
          ))}
          <div className="edu-row">
            <Button
              disabled={!ok}
              onClick={() => {
                const g = [{ rows, at: Date.now(), likes: 0 }, ...gallery].slice(0, 40);
                setGallery(g);
                save('sq-edu-cinq', g);
              }}
            >
              🖼 {L('Galereyaga qo‘shish', 'Add to gallery', 'В галерею')}
            </Button>
            <Button
              variant="outline"
              onClick={() => card.current && void svgToPng(card.current, 'sinkveyn.png')}
            >
              PNG
            </Button>
          </div>
          {!ok && (
            <p className="edu-hint">
              {L(
                'So‘zlar soni 1–2–3–4–1 bo‘lishi kerak (o‘qituvchi grammatikani alohida tekshiradi).',
                'Word counts must be 1–2–3–4–1 (the teacher checks grammar).',
                'Число слов 1–2–3–4–1.',
              )}
            </p>
          )}
        </div>
        <svg
          ref={card}
          viewBox="0 0 500 340"
          className="edu-cinq-card"
          role="img"
          aria-label={rows[0]}
        >
          <defs>
            <linearGradient id="cq" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7c3aed" />
              <stop offset="1" stopColor="#ec4899" />
            </linearGradient>
          </defs>
          <rect width={500} height={340} rx={24} fill="url(#cq)" />
          {rows.map((r, i) => (
            <text
              key={i}
              x={250}
              y={70 + i * 55}
              textAnchor="middle"
              fill="#fff"
              fontSize={i === 0 || i === 4 ? 30 : 21}
              fontWeight={i === 0 || i === 4 ? 800 : 500}
            >
              {r}
            </text>
          ))}
        </svg>
      </div>
      {gallery.length > 0 && (
        <>
          <h3>🖼 {L('Galereya', 'Gallery', 'Галерея')}</h3>
          <ul className="edu-gallery">
            {gallery.map((g, i) => (
              <li key={g.at}>
                {g.rows.map((r, k) => (
                  <p key={k} className={k === 0 || k === 4 ? 'b' : ''}>
                    {r}
                  </p>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const n = gallery.map((x, j) => (j === i ? { ...x, likes: x.likes + 1 } : x));
                    setGallery(n);
                    save('sq-edu-cinq', n);
                  }}
                >
                  ❤️ {g.likes}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/* ---------- 26. INSERT ---------- */
const MARKS = [
  { k: 'V', uz: 'Bilardim', c: 'blue' },
  { k: '+', uz: 'Yangi ma’lumot', c: 'green' },
  { k: '−', uz: 'Fikrimga zid', c: 'red' },
  { k: '?', uz: 'Tushunmadim', c: 'amber' },
];
export function Insert() {
  const L = useL();
  const [text, setText] = useState(
    'Narx — mahsulot qiymatining pul ko‘rinishi. Narxni belgilashda tannarx, raqobatchilar narxi va mijozning to‘lashga tayyorligi hisobga olinadi. Ustama usulida tannarxga foiz qo‘shiladi. Psixologik narxda 9 bilan tugaydigan raqamlar ishlatiladi. Narxni pasaytirish har doim savdoni oshiradi. Qiymatga asoslangan narx mijoz uchun foydaga qarab belgilanadi.',
  );
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [cur, setCur] = useState('+');
  const [edit, setEdit] = useState(false);
  const sents = useMemo(
    () =>
      text
        .match(/[^.!?]+[.!?]+|[^.!?]+$/g)
        ?.map((s) => s.trim())
        .filter(Boolean) || [],
    [text],
  );
  useEffect(() => setMarks({}), [text]);
  return (
    <div className="edu-method">
      <div className="edu-row">
        {MARKS.map((m) => (
          <button
            key={m.k}
            type="button"
            className={'edu-mark tone-' + m.c + (cur === m.k ? ' is-on' : '')}
            onClick={() => setCur(m.k)}
          >
            <b>{m.k}</b> {m.uz}
          </button>
        ))}
        <Button size="sm" variant="outline" onClick={() => setEdit(!edit)}>
          ✏️ {L('Matnni almashtirish', 'Change text', 'Сменить текст')}
        </Button>
      </div>
      {edit && (
        <textarea
          className="input"
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      )}
      <p className="edu-insert">
        {sents.map((s, i) => (
          <span
            key={i}
            className={marks[i] ? 'is-' + MARKS.find((m) => m.k === marks[i])!.c : ''}
            onClick={() => setMarks({ ...marks, [i]: marks[i] === cur ? '' : cur })}
          >
            {marks[i] && <sup>{marks[i]}</sup>}
            {s}{' '}
          </span>
        ))}
      </p>
      <p className="edu-hint">
        {L(
          'Belgini tanlang va gapni bosing.',
          'Pick a mark and click a sentence.',
          'Выберите знак и нажмите на предложение.',
        )}
      </p>
      <table className="edu-table">
        <thead>
          <tr>
            {MARKS.map((m) => (
              <th key={m.k}>
                {m.k} {m.uz} ({Object.values(marks).filter((x) => x === m.k).length})
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {MARKS.map((m) => (
              <td key={m.k}>
                <ul>
                  {sents
                    .filter((_, i) => marks[i] === m.k)
                    .map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                </ul>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
      <div className="edu-row">
        <PrintButton
          onClick={() =>
            printHtml(
              'INSERT',
              '<h1>INSERT</h1><table style="width:100%"><tr>' +
                MARKS.map((m) => '<th>' + m.k + ' ' + m.uz + '</th>').join('') +
                '</tr><tr>' +
                MARKS.map(
                  (m) =>
                    '<td><ul>' +
                    sents
                      .filter((_, i) => marks[i] === m.k)
                      .map((s) => '<li>' + escHtml(s) + '</li>')
                      .join('') +
                    '</ul></td>',
                ).join('') +
                '</tr></table>',
            )
          }
        />
      </div>
    </div>
  );
}

/* ---------- 27. Bumerang ---------- */
export function Boomerang() {
  const L = useL();
  const [parts, setParts] = useState(
    'Narxga ta’sir qiluvchi omillar\nNarx belgilash usullari\nPsixologik narx\nChegirmalar',
  );
  const [names, setNames] = useState('');
  const [plan, setPlan] = useState<{ home: string[][]; expert: string[][] } | null>(null);
  const [phase, setPhase] = useState(0);
  const PH = [
    { t: L('O‘z qismini o‘rganish', 'Study your part', 'Изучение своей части'), m: 10 },
    { t: L('Ekspert guruhida muhokama', 'Expert group discussion', 'Экспертные группы'), m: 10 },
    { t: L('Uy guruhida tushuntirish', 'Teach your home group', 'Объяснение в группе'), m: 15 },
    { t: L('Yakuniy test', 'Final quiz', 'Итоговый тест'), m: 5 },
  ];
  const [left, setLeft] = useState(PH[0].m * 60);
  const [run, setRun] = useState(false);
  useEffect(() => setNames(load('sq-edu-names', '')), []);
  useEffect(() => {
    if (!run) return;
    const t = setInterval(() => setLeft((x) => (x > 0 ? x - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [run]);
  const make = () => {
    const ps = lines(parts),
      ns = shuffle(lines(names).map((n) => n.split('|')[0].trim()));
    const k = ps.length;
    const homes: string[][] = [];
    for (let i = 0; i < ns.length; i += k) homes.push(ns.slice(i, i + k));
    const expert: string[][] = ps.map((_, j) => homes.map((h) => h[j]).filter(Boolean));
    setPlan({ home: homes, expert });
  };
  const ps = lines(parts);
  return (
    <div className="edu-method">
      <div className="edu-two">
        <label className="edu-field">
          {L('Mavzu qismlari (har qatorda bittasi)', 'Topic parts (one per line)', 'Части темы')}
          <textarea
            className="input"
            rows={5}
            value={parts}
            onChange={(e) => setParts(e.target.value)}
          />
        </label>
        <label className="edu-field">
          {L('Qatnashchilar ro‘yxati', 'Participants', 'Участники')}
          <textarea
            className="input"
            rows={5}
            value={names}
            onChange={(e) => setNames(e.target.value)}
          />
        </label>
      </div>
      <Button disabled={lines(parts).length < 2 || lines(names).length < 2} onClick={make}>
        🔀 {L('Guruhlarni tuzish', 'Build groups', 'Сформировать группы')}
      </Button>
      {plan && (
        <>
          <div className="edu-groups">
            {plan.home.map((g, i) => (
              <section key={i} className="edu-group tone-blue">
                <h3>
                  🏠 {L('Uy guruhi', 'Home group', 'Домашняя группа')} {i + 1}
                </h3>
                <ol>
                  {g.map((n, j) => (
                    <li key={j}>
                      {n} — <small>{ps[j]}</small>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
          <div className="edu-groups">
            {plan.expert.map((g, j) => (
              <section key={j} className="edu-group tone-amber">
                <h3>🎓 {ps[j]}</h3>
                <ol>
                  {g.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
          <div className="edu-debate-timer panel">
            <div>
              <small>
                {phase + 1}/{PH.length}
              </small>
              <b>{PH[phase].t}</b>
            </div>
            <span className="edu-timer-pill big">{fmtTime(left * 1000)}</span>
            <div className="edu-row">
              <Button onClick={() => setRun(!run)}>{run ? '⏸' : '▶'}</Button>
              <Button
                variant="outline"
                disabled={phase >= PH.length - 1}
                onClick={() => (setPhase(phase + 1), setLeft(PH[phase + 1].m * 60), setRun(false))}
              >
                →
              </Button>
            </div>
          </div>
          <PrintButton
            onClick={() =>
              printHtml(
                'Bumerang',
                '<h1>🪃 Bumerang</h1>' +
                  plan.home
                    .map(
                      (g, i) =>
                        '<h2>Uy guruhi ' +
                        (i + 1) +
                        '</h2><ol>' +
                        g
                          .map(
                            (n, j) => '<li>' + escHtml(n) + ' — ' + escHtml(ps[j] || '') + '</li>',
                          )
                          .join('') +
                        '</ol>',
                    )
                    .join('') +
                  plan.expert
                    .map(
                      (g, j) =>
                        '<h2>Ekspert: ' +
                        escHtml(ps[j]) +
                        '</h2><p>' +
                        g.map(escHtml).join(', ') +
                        '</p>',
                    )
                    .join(''),
              )
            }
          />
        </>
      )}
    </div>
  );
}

/* ---------- 29. Besh marta «Nega?» ---------- */
export function FiveWhys() {
  const L = useL();
  const [problem, setProblem] = useState('Mijozlar qayta xarid qilmayapti');
  const [chain, setChain] = useState<{ a: string; ev: string }[]>([{ a: '', ev: '' }]);
  const [root, setRoot] = useState(-1);
  const [fix, setFix] = useState({ t: '', who: '', when: '' });
  useEffect(() => {
    const s = load<{ problem: string; chain: typeof chain; root: number; fix: typeof fix } | null>(
      'sq-edu-whys',
      null,
    );
    if (s) (setProblem(s.problem), setChain(s.chain), setRoot(s.root), setFix(s.fix));
  }, []);
  useEffect(() => save('sq-edu-whys', { problem, chain, root, fix }), [problem, chain, root, fix]);
  return (
    <div className="edu-method">
      <input
        className="input edu-title-input"
        value={problem}
        maxLength={120}
        onChange={(e) => setProblem(e.target.value)}
        aria-label={L('Muammo', 'Problem', 'Проблема')}
      />
      <ol className="edu-whys">
        {chain.map((c, i) => (
          <li key={i} className={root === i ? 'is-root' : ''}>
            <b>
              {L('Nega?', 'Why?', 'Почему?')} ({i + 1}) —{' '}
              {i === 0 ? problem : chain[i - 1].a || '…'}
            </b>
            <input
              className="input"
              placeholder={L('Chunki…', 'Because…', 'Потому что…')}
              value={c.a}
              onChange={(e) =>
                setChain(chain.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)))
              }
            />
            <input
              className="input"
              placeholder={L('Dalil (raqam, kuzatuv)', 'Evidence', 'Доказательство')}
              value={c.ev}
              onChange={(e) =>
                setChain(chain.map((x, j) => (j === i ? { ...x, ev: e.target.value } : x)))
              }
            />
            <span className="edu-row">
              <button
                type="button"
                className="edu-addopt"
                onClick={() => setRoot(root === i ? -1 : i)}
              >
                🌱{' '}
                {root === i
                  ? L('Ildiz sabab ✔', 'Root cause ✔', 'Корень ✔')
                  : L('Ildiz sabab', 'Root cause', 'Корень')}
              </button>
              {chain.length > 1 && (
                <button
                  type="button"
                  className="edu-addopt"
                  onClick={() => setChain(chain.filter((_, j) => j !== i))}
                >
                  ×
                </button>
              )}
            </span>
          </li>
        ))}
      </ol>
      {chain.length < 9 && (
        <Button variant="outline" onClick={() => setChain([...chain, { a: '', ev: '' }])}>
          + {L('Yana «Nega?»', 'Another “Why?”', 'Ещё «Почему?»')}
        </Button>
      )}
      <div className="panel edu-form">
        <b>🛠 {L('Yechim rejasi', 'Action plan', 'План действий')}</b>
        <input
          className="input"
          placeholder={L('Yechim', 'Solution', 'Решение')}
          value={fix.t}
          onChange={(e) => setFix({ ...fix, t: e.target.value })}
        />
        <div className="edu-row">
          <input
            className="input"
            placeholder={L('Mas’ul', 'Owner', 'Ответственный')}
            value={fix.who}
            onChange={(e) => setFix({ ...fix, who: e.target.value })}
          />
          <input
            className="input"
            type="date"
            value={fix.when}
            onChange={(e) => setFix({ ...fix, when: e.target.value })}
            aria-label={L('Muddat', 'Deadline', 'Срок')}
          />
        </div>
      </div>
      <PrintButton
        onClick={() =>
          printHtml(
            '5 Nega',
            '<h1>❓ ' +
              escHtml(problem) +
              '</h1><ol>' +
              chain
                .map(
                  (c, i) =>
                    '<li>' +
                    (root === i ? '🌱 <b>' : '') +
                    escHtml(c.a) +
                    (root === i ? '</b>' : '') +
                    (c.ev ? ' <span class="muted">(' + escHtml(c.ev) + ')</span>' : '') +
                    '</li>',
                )
                .join('') +
              '</ol><h2>Yechim</h2><p>' +
              escHtml(fix.t) +
              '<br>Mas’ul: ' +
              escHtml(fix.who) +
              ' · Muddat: ' +
              escHtml(fix.when) +
              '</p>',
          )
        }
      />
    </div>
  );
}

/* ---------- 30. Rolli o'yin ---------- */
type Role = { n: string; goal: string; secret: string };
const SCENES: { t: string; s: string; roles: Role[]; crit: string[] }[] = [
  {
    t: 'Narx bo‘yicha muzokara',
    s: 'Kafe egasi yetkazib beruvchidan non narxini kamaytirishni so‘ramoqda. Yetkazib beruvchining xarajatlari oshgan.',
    roles: [
      {
        n: 'Kafe egasi',
        goal: 'Narxni 10% kamaytirish',
        secret:
          'Boshqa yetkazib beruvchi 8% arzon taklif qilgan, lekin sifatiga ishonchingiz yo‘q.',
      },
      {
        n: 'Yetkazib beruvchi',
        goal: 'Mijozni yo‘qotmaslik va zarar ko‘rmaslik',
        secret: 'Agar buyurtma hajmi 20% oshsa, 5% chegirma bera olasiz.',
      },
      {
        n: 'Kuzatuvchi',
        goal: 'Muzokarani baholash',
        secret: 'Kim birinchi bo‘lib aniq taklif berganini yozib boring.',
      },
    ],
    crit: ['Maqsadga erishish', 'Dalillar', 'Muloqot madaniyati', 'Kelishuvga kelish'],
  },
  {
    t: 'Norozi mijoz',
    s: 'Mijoz internet do‘kondan olgan telefoni 3 kunda buzilganidan norozi va pulini qaytarishni talab qilmoqda.',
    roles: [
      {
        n: 'Mijoz',
        goal: 'Pulni qaytarib olish yoki yangi telefon',
        secret: 'Telefon suvga tushgan, lekin buni aytmadingiz.',
      },
      {
        n: 'Do‘kon menejeri',
        goal: 'Mijozni saqlab qolish, qonunga rioya qilish',
        secret: 'Kafolat suv tegishini qoplamaydi; servis tekshiruvi 3 kun oladi.',
      },
      {
        n: 'Servis ustasi',
        goal: 'Holatni xolis aniqlash',
        secret: 'Ichida namlik izi borligini sezasiz.',
      },
    ],
    crit: ['Empatiya', 'Qonunni bilish', 'Muammoni hal qilish', 'Xotirjamlik'],
  },
];
export function RolePlay() {
  const L = useL();
  const [k, setK] = useState(0);
  const [names, setNames] = useState('');
  const [deal, setDeal] = useState<{ n: string; r: Role }[]>([]);
  const [open, setOpen] = useState(-1);
  const [mins, setMins] = useState(7);
  const [left, setLeft] = useState(0);
  const sc = SCENES[k];
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return (
    <div className="edu-method">
      <div className="edu-row">
        <select className="input" value={k} onChange={(e) => (setK(+e.target.value), setDeal([]))}>
          {SCENES.map((s, i) => (
            <option key={i} value={i}>
              {s.t}
            </option>
          ))}
        </select>
        <PrintButton
          label={L('Rol kartalari', 'Role cards', 'Карточки ролей')}
          onClick={() =>
            printHtml(
              sc.t,
              sc.roles
                .map(
                  (r) =>
                    '<div class="page"><h1>🎭 ' +
                    escHtml(r.n) +
                    '</h1><p><b>Vaziyat:</b> ' +
                    escHtml(sc.s) +
                    '</p><p><b>Maqsad:</b> ' +
                    escHtml(r.goal) +
                    '</p><p><b>🔒 Maxfiy:</b> ' +
                    escHtml(r.secret) +
                    '</p></div>',
                )
                .join(''),
            )
          }
        />
      </div>
      <p className="panel">📍 {sc.s}</p>
      <label className="edu-field">
        {L('Ishtirokchilar (har qatorda bittasi)', 'Participants (one per line)', 'Участники')}
        <textarea
          className="input"
          rows={3}
          value={names}
          onChange={(e) => setNames(e.target.value)}
          placeholder={'Ali\nMadina\nJasur'}
        />
      </label>
      <div className="edu-row">
        <Button
          disabled={lines(names).length < 2}
          onClick={() => (
            setDeal(shuffle(lines(names)).map((n, i) => ({ n, r: sc.roles[i % sc.roles.length] }))),
            setOpen(-1)
          )}
        >
          🎲 {L('Rollarni tasodifiy taqsimlash', 'Assign roles randomly', 'Распределить роли')}
        </Button>
        <select className="input" value={mins} onChange={(e) => setMins(+e.target.value)}>
          {[3, 5, 7, 10, 15].map((m) => (
            <option key={m} value={m}>
              {m} {L('daqiqa', 'min', 'мин')}
            </option>
          ))}
        </select>
        <Button variant="outline" onClick={() => setLeft(mins * 60)}>
          ⏱ {left ? fmtTime(left * 1000) : L('Sahnani boshlash', 'Start the scene', 'Начать сцену')}
        </Button>
      </div>
      {deal.length > 0 && (
        <ul className="edu-roles">
          {deal.map((d, i) => (
            <li key={i}>
              <b>{d.n}</b>
              {open === i ? (
                <div className="panel">
                  <p>
                    🎭 <b>{d.r.n}</b> — {d.r.goal}
                  </p>
                  <p>🔒 {d.r.secret}</p>
                  <Button size="sm" variant="outline" onClick={() => setOpen(-1)}>
                    {L('Yashirish', 'Hide', 'Скрыть')}
                  </Button>
                </div>
              ) : (
                <Button size="sm" variant="outline" onClick={() => setOpen(i)}>
                  👁 {L('Faqat o‘zim ko‘raman', 'Only I look', 'Смотрю только я')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="edu-hint">
        📏 {L('Baholash', 'Criteria', 'Критерии')}: {sc.crit.join(' · ')}
      </p>
    </div>
  );
}

/* ---------- 25. T-jadval va 28. SCAMPER (doskali metodlar ustida) ---------- */
export const SCAMPER_RATE = ['Yangilik', 'Amaliylik', 'Arzonlik', 'Foyda'];
export function MethodBoard({ id, me }: { id: string; me: ArenaMe | null }) {
  const tpl = id === 'hats' ? 'hats' : id === 'scamper' ? 'scamper' : id;
  return <LocalBoard tpl={tpl} me={me} rate={id === 'scamper' ? SCAMPER_RATE : undefined} />;
}
export { BOARD_TEMPLATES };
