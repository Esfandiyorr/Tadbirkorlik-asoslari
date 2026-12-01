'use client';
import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Eraser,
  MousePointer2,
  Pencil,
  Redo2,
  Square,
  StickyNote,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
  Circle,
  MoveUpRight,
  Users,
} from 'lucide-react';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import { rt, type ArenaMe } from '../arena-online';
import { roomPath, usePoll, useBase, hostSave, closeRoom } from './room';
import { load, save, svgToPng, uid, useL, ShareBox, siteUrl } from './ui';
import { InvitePeers } from './invite';
import { useOpenRoom } from './live-tools';

/* 🖊️ 36. Hamkorlik doskasi: stikerlar, erkin chizish, to'rtburchak, doira, strelka, matn; ranglar, kattalashtirish,
   bekor qilish/qaytarish (o'z amallari), metod shablonlari (SWOT, Venn, Klaster, Baliq skeleti, T-jadval, BBB).
   Yakka rejimda — shu brauzerda saqlanadi; jonli rejimda (PIN) hamma bitta doskada ishlaydi:
   arena/edu/<PIN>/e/<element> — har element alohida yoziladi, shuning uchun bir vaqtda chizish to'qnashmaydi. */

type El = {
  k: 'note' | 'path' | 'rect' | 'ellipse' | 'arrow' | 'text';
  x: number;
  y: number;
  w?: number;
  h?: number;
  c: string;
  t?: string;
  p?: string;
  by?: string;
  z: number;
};
type Tool = 'select' | 'note' | 'path' | 'rect' | 'ellipse' | 'arrow' | 'text' | 'erase';
const COLORS = ['#fde68a', '#bbf7d0', '#bfdbfe', '#fbcfe8', '#ddd6fe', '#fecaca'];
const INKS = ['#1f2937', '#7c3aed', '#2563eb', '#16a34a', '#dc2626', '#ea580c'];
const W = 1600,
  H = 1000;
export const TEMPLATES: Record<string, { uz: string; svg: React.ReactNode }> = {
  none: { uz: 'Bo‘sh', svg: null },
  swot: {
    uz: 'SWOT',
    svg: (
      <g className="wb-tpl">
        <line x1={W / 2} y1={60} x2={W / 2} y2={H - 20} />
        <line x1={20} y1={H / 2 + 20} x2={W - 20} y2={H / 2 + 20} />
        <text x={40} y={100}>
          S — Kuchli tomonlar
        </text>
        <text x={W / 2 + 20} y={100}>
          W — Zaif tomonlar
        </text>
        <text x={40} y={H / 2 + 60}>
          O — Imkoniyatlar
        </text>
        <text x={W / 2 + 20} y={H / 2 + 60}>
          T — Xavflar
        </text>
      </g>
    ),
  },
  venn: {
    uz: 'Venn',
    svg: (
      <g className="wb-tpl">
        <circle cx={W / 2 - 170} cy={H / 2} r={320} />
        <circle cx={W / 2 + 170} cy={H / 2} r={320} />
        <text x={W / 2 - 430} y={180}>
          A
        </text>
        <text x={W / 2 + 400} y={180}>
          B
        </text>
        <text x={W / 2 - 40} y={180}>
          A ∩ B
        </text>
      </g>
    ),
  },
  cluster: {
    uz: 'Klaster',
    svg: (
      <g className="wb-tpl">
        <ellipse cx={W / 2} cy={H / 2} rx={170} ry={90} />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const a = (i / 6) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={W / 2 + Math.cos(a) * 175}
              y1={H / 2 + Math.sin(a) * 95}
              x2={W / 2 + Math.cos(a) * 420}
              y2={H / 2 + Math.sin(a) * 330}
            />
          );
        })}
        <text x={W / 2 - 50} y={H / 2 + 8}>
          Mavzu
        </text>
      </g>
    ),
  },
  fishbone: {
    uz: 'Baliq skeleti',
    svg: (
      <g className="wb-tpl">
        <line x1={120} y1={H / 2} x2={W - 260} y2={H / 2} />
        <polygon points={`${W - 260},${H / 2 - 90} ${W - 40},${H / 2} ${W - 260},${H / 2 + 90}`} />
        {[0, 1, 2].map((i) => (
          <g key={i}>
            <line x1={260 + i * 380} y1={140} x2={420 + i * 380} y2={H / 2} />
            <line x1={260 + i * 380} y1={H - 140} x2={420 + i * 380} y2={H / 2} />
          </g>
        ))}
        <text x={W - 240} y={H / 2 + 8}>
          Muammo
        </text>
      </g>
    ),
  },
  tchart: {
    uz: 'T-jadval',
    svg: (
      <g className="wb-tpl">
        <line x1={60} y1={150} x2={W - 60} y2={150} />
        <line x1={W / 2} y1={60} x2={W / 2} y2={H - 30} />
        <text x={W / 4 - 60} y={120}>
          Afzalliklar
        </text>
        <text x={(3 * W) / 4 - 70} y={120}>
          Kamchiliklar
        </text>
      </g>
    ),
  },
  kwl: {
    uz: 'BBB',
    svg: (
      <g className="wb-tpl">
        <line x1={W / 3} y1={60} x2={W / 3} y2={H - 30} />
        <line x1={(2 * W) / 3} y1={60} x2={(2 * W) / 3} y2={H - 30} />
        <text x={W / 6 - 50} y={110}>
          Bilaman
        </text>
        <text x={W / 2 - 120} y={110}>
          Bilishni xohlayman
        </text>
        <text x={(5 * W) / 6 - 70} y={110}>
          Bilib oldim
        </text>
      </g>
    ),
  },
};

export function Whiteboard({
  pin,
  pid = 'me',
  name = '',
  host,
  me,
}: {
  pin?: string;
  pid?: string;
  name?: string;
  host?: boolean;
  me?: ArenaMe | null;
}) {
  const L = useL();
  const base = useBase();
  const live = !!pin;
  const remote = usePoll<Record<string, El>>(base, live ? roomPath(pin!, 'e') : null, 1500);
  const st = usePoll<{ tpl?: string; lock?: boolean }>(
    base,
    live ? roomPath(pin!, 'st') : null,
    4000,
  );
  const [els, setEls] = useState<Record<string, El>>({});
  const [tpl, setTpl] = useState('none');
  const [tool, setTool] = useState<Tool>('note');
  const [color, setColor] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [sel, setSel] = useState('');
  const [edit, setEdit] = useState<{ id: string; t: string } | null>(null);
  const draft = useRef<{
    id: string;
    el: El;
    sx: number;
    sy: number;
    ox?: number;
    oy?: number;
  } | null>(null);
  const [, force] = useState(0);
  const undo = useRef<{ id: string; before: El | null; after: El | null }[]>([]);
  const redo = useRef<typeof undo.current>([]);
  const svg = useRef<SVGSVGElement>(null);
  const { open, busy } = useOpenRoom(me || null);
  const locked = live && !host && !!st.data?.lock;
  // yakka rejim: shu brauzerda
  useEffect(() => {
    if (live) return;
    const v = load<{ els: Record<string, El>; tpl: string }>('sq-edu-wb', { els: {}, tpl: 'none' });
    setEls(v.els || {});
    setTpl(v.tpl || 'none');
  }, [live]);
  useEffect(() => {
    if (!live) save('sq-edu-wb', { els, tpl });
  }, [els, tpl, live]);
  // jonli rejim: bazadagi holat + hali yozilmagan o'z o'zgarishlarim
  const pending = useRef<Record<string, El | null>>({});
  useEffect(() => {
    if (!live || !remote.data) return;
    const next = { ...(remote.data || {}) };
    for (const [id, v] of Object.entries(pending.current)) {
      if (v === null) delete next[id];
      else next[id] = v;
    }
    setEls(next);
  }, [remote.data, live]);
  useEffect(() => {
    if (live && st.data?.tpl) setTpl(st.data.tpl);
  }, [st.data?.tpl, live]);
  const write = async (id: string, v: El | null, record = true) => {
    if (record) {
      undo.current.push({ id, before: els[id] || null, after: v });
      redo.current = [];
    }
    setEls((cur) => {
      const n = { ...cur };
      if (v) n[id] = v;
      else delete n[id];
      return n;
    });
    if (!live) return;
    pending.current[id] = v;
    try {
      await rt(base, v ? 'PUT' : 'DELETE', roomPath(pin!, 'e', id), v || undefined);
    } finally {
      delete pending.current[id];
    }
  };
  const pt = (e: React.PointerEvent) => {
    const m = svg.current!.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return { x: Math.round(p.x), y: Math.round(p.y) };
  };
  const ink = tool === 'note' ? COLORS[color] : INKS[color];
  function down(e: React.PointerEvent) {
    if (locked) return;
    const { x, y } = pt(e);
    const target = (e.target as Element).closest('[data-id]')?.getAttribute('data-id') || '';
    if (tool === 'erase') {
      if (target) void write(target, null);
      return;
    }
    if (tool === 'select') {
      setSel(target);
      if (target && els[target])
        draft.current = {
          id: target,
          el: els[target],
          sx: x,
          sy: y,
          ox: els[target].x,
          oy: els[target].y,
        };
      (e.target as Element).setPointerCapture?.(e.pointerId);
      return;
    }
    const id = 'e' + uid(8);
    const z = Date.now();
    if (tool === 'note' || tool === 'text') {
      const el: El =
        tool === 'note'
          ? { k: 'note', x: x - 90, y: y - 60, w: 180, h: 120, c: ink, t: '', by: pid, z }
          : { k: 'text', x, y, c: ink, t: '', by: pid, z };
      void write(id, el);
      setEdit({ id, t: '' });
      setTool('select');
      setSel(id);
      return;
    }
    draft.current = {
      id,
      el: {
        k: tool,
        x,
        y,
        w: 0,
        h: 0,
        c: ink,
        by: pid,
        z,
        ...(tool === 'path' ? { p: x + ',' + y } : {}),
      },
      sx: x,
      sy: y,
    };
    (e.target as Element).setPointerCapture?.(e.pointerId);
    force((n) => n + 1);
  }
  function move(e: React.PointerEvent) {
    const d = draft.current;
    if (!d) return;
    const { x, y } = pt(e);
    if (tool === 'select') {
      d.el = { ...d.el, x: (d.ox || 0) + x - d.sx, y: (d.oy || 0) + y - d.sy };
      setEls((cur) => ({ ...cur, [d.id]: d.el }));
      return;
    }
    if (d.el.k === 'path') d.el = { ...d.el, p: d.el.p + ' ' + x + ',' + y };
    else d.el = { ...d.el, w: x - d.sx, h: y - d.sy };
    force((n) => n + 1);
  }
  function up() {
    const d = draft.current;
    draft.current = null;
    if (!d) return;
    if (tool === 'select') {
      if (d.el.x !== d.ox || d.el.y !== d.oy) {
        undo.current.push({ id: d.id, before: { ...d.el, x: d.ox!, y: d.oy! }, after: d.el });
        void write(d.id, d.el, false);
      }
      return;
    }
    const big =
      d.el.k === 'path'
        ? (d.el.p || '').split(' ').length > 2
        : Math.abs(d.el.w || 0) + Math.abs(d.el.h || 0) > 8;
    if (big) void write(d.id, d.el);
    force((n) => n + 1);
  }
  const doUndo = (from: typeof undo, to: typeof undo) => {
    const op = from.current.pop();
    if (!op) return;
    to.current.push({ id: op.id, before: op.after, after: op.before });
    void write(op.id, op.before, false);
  };
  const list = Object.entries(els).sort((a, b) => a[1].z - b[1].z);
  const all =
    draft.current && tool !== 'select'
      ? [...list, [draft.current.id, draft.current.el] as [string, El]]
      : list;
  const tools: [Tool, React.ReactNode, string][] = [
    [
      'select',
      <MousePointer2 key="s" size={17} />,
      L('Tanlash va surish', 'Select and move', 'Выбор и перемещение'),
    ],
    ['note', <StickyNote key="n" size={17} />, L('Stiker', 'Sticky note', 'Стикер')],
    ['path', <Pencil key="p" size={17} />, L('Qalam', 'Pen', 'Карандаш')],
    ['rect', <Square key="r" size={17} />, L('To‘rtburchak', 'Rectangle', 'Прямоугольник')],
    ['ellipse', <Circle key="c" size={17} />, L('Doira', 'Ellipse', 'Эллипс')],
    ['arrow', <MoveUpRight key="a" size={17} />, L('Strelka', 'Arrow', 'Стрелка')],
    ['text', <Type key="t" size={17} />, L('Matn', 'Text', 'Текст')],
    ['erase', <Eraser key="e" size={17} />, L('O‘chirg‘ich', 'Eraser', 'Ластик')],
  ];
  return (
    <div className="edu-wb">
      {live && host && (
        <div className="edu-host-bar">
          <Button variant="ghost" onClick={() => navigate('arena/t/whiteboard')}>
            <ArrowLeft size={18} /> {L('Orqaga', 'Back', 'Назад')}
          </Button>
          <b className="edu-host-title">🖊️ {L('Jonli doska', 'Live board', 'Живая доска')}</b>
          <span className="edu-pin-badge">PIN {pin}</span>
          <label className="edu-check">
            <input
              type="checkbox"
              checked={!!st.data?.lock}
              onChange={(e) =>
                void rt(base, 'PATCH', roomPath(pin!, 'st'), { lock: e.target.checked }).then(
                  st.refresh,
                )
              }
            />{' '}
            🔒 {L('Faqat men tahrirlayman', 'Only I can edit', 'Только я редактирую')}
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void closeRoom(base, pin!);
              hostSave(pin!, null);
              navigate('arena/t/whiteboard');
            }}
          >
            {L('Xonani yopish', 'Close the room', 'Закрыть комнату')}
          </Button>
        </div>
      )}
      <div className="edu-wb-bar" role="toolbar" aria-label={L('Asboblar', 'Tools', 'Инструменты')}>
        {tools.map(([id, icon, label]) => (
          <button
            key={id}
            type="button"
            className={tool === id ? 'is-on' : ''}
            aria-pressed={tool === id}
            title={label}
            aria-label={label}
            disabled={locked}
            onClick={() => setTool(id)}
          >
            {icon}
          </button>
        ))}
        <span className="edu-wb-sep" />
        {(tool === 'note' ? COLORS : INKS).map((c, i) => (
          <button
            key={c}
            type="button"
            className={'edu-wb-color' + (color === i ? ' is-on' : '')}
            style={{ background: c }}
            aria-label={L('Rang', 'Colour', 'Цвет') + ' ' + (i + 1)}
            onClick={() => setColor(i)}
          />
        ))}
        <span className="edu-wb-sep" />
        <button
          type="button"
          title="Undo"
          aria-label="Undo"
          disabled={locked}
          onClick={() => doUndo(undo, redo)}
        >
          <Undo2 size={17} />
        </button>
        <button
          type="button"
          title="Redo"
          aria-label="Redo"
          disabled={locked}
          onClick={() => doUndo(redo, undo)}
        >
          <Redo2 size={17} />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          onClick={() => setZoom(Math.max(0.5, zoom - 0.25))}
        >
          <ZoomOut size={17} />
        </button>
        <span className="edu-wb-zoom">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          aria-label="Zoom in"
          onClick={() => setZoom(Math.min(2.5, zoom + 0.25))}
        >
          <ZoomIn size={17} />
        </button>
        <span className="edu-wb-sep" />
        <select
          aria-label={L('Shablon', 'Template', 'Шаблон')}
          value={tpl}
          disabled={live && !host}
          onChange={(e) => {
            setTpl(e.target.value);
            if (live) void rt(base, 'PATCH', roomPath(pin!, 'st'), { tpl: e.target.value });
          }}
        >
          {Object.entries(TEMPLATES).map(([k, v]) => (
            <option key={k} value={k}>
              {v.uz}
            </option>
          ))}
        </select>
        <button
          type="button"
          title="PNG"
          onClick={() => svg.current && void svgToPng(svg.current, 'doska.png', 1)}
        >
          🖼
        </button>
        {(!live || host) && (
          <button
            type="button"
            title={L('Hammasini tozalash', 'Clear all', 'Очистить')}
            onClick={() => {
              if (!confirm(L('Doska tozalansinmi?', 'Clear the board?', 'Очистить доску?'))) return;
              if (live) void rt(base, 'DELETE', roomPath(pin!, 'e')).then(remote.refresh);
              setEls({});
              undo.current = [];
            }}
          >
            🧹
          </button>
        )}
        {!live && (
          <Button
            size="sm"
            disabled={busy}
            onClick={() =>
              void open(
                'whiteboard',
                '🖊️ ' + L('Hamkorlik doskasi', 'Whiteboard', 'Доска'),
                {},
                {},
                { tpl },
              )
            }
          >
            <Users size={15} /> {L('Jonli doska (PIN)', 'Live board (PIN)', 'Живая доска (PIN)')}
          </Button>
        )}
      </div>
      {locked && (
        <p className="edu-hint">
          🔒{' '}
          {L(
            'Boshlovchi doskani qulfladi — faqat ko‘rish mumkin.',
            'The host locked the board.',
            'Ведущий закрыл доску.',
          )}
        </p>
      )}
      <div className="edu-wb-scroll">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: W * zoom * 0.75, height: H * zoom * 0.75 }}
          className={'edu-wb-svg tool-' + tool}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
        >
          <defs>
            <marker
              id="wb-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" fill="context-stroke" />
            </marker>
          </defs>
          <rect x={0} y={0} width={W} height={H} fill="#fff" />
          {TEMPLATES[tpl]?.svg}
          {all.map(([id, el]) => (
            <ElView
              key={id}
              id={id}
              el={el}
              sel={sel === id}
              onEdit={() =>
                !locked && (el.k === 'note' || el.k === 'text') && setEdit({ id, t: el.t || '' })
              }
            />
          ))}
        </svg>
      </div>
      {edit && (
        <form
          className="edu-wb-edit panel"
          onSubmit={(e) => {
            e.preventDefault();
            const el = els[edit.id];
            if (el)
              void write(
                edit.id,
                edit.t.trim() || el.k === 'note' ? { ...el, t: edit.t.slice(0, 200) } : null,
              );
            setEdit(null);
          }}
        >
          <textarea
            className="input"
            autoFocus
            rows={3}
            maxLength={200}
            value={edit.t}
            onChange={(e) => setEdit({ ...edit, t: e.target.value })}
            placeholder={L('Matn…', 'Text…', 'Текст…')}
          />
          <div className="edu-row">
            <Button>{L('Saqlash', 'Save', 'Сохранить')}</Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => (void write(edit.id, null), setEdit(null))}
            >
              {L('O‘chirish', 'Delete', 'Удалить')}
            </Button>
          </div>
        </form>
      )}
      {live && host && me && (
        <div className="edu-host-grid">
          <ShareBox url={siteUrl('arena/j/' + pin)} title={'🖊️ Doska — PIN ' + pin} />
          <InvitePeers
            me={me}
            pin={pin!}
            title={L('Hamkorlik doskasi', 'Whiteboard', 'Доска')}
            kind="whiteboard"
          />
        </div>
      )}
    </div>
  );
}

function ElView({ id, el, sel, onEdit }: { id: string; el: El; sel: boolean; onEdit: () => void }) {
  const common = { 'data-id': id, className: sel ? 'is-sel' : '' };
  if (el.k === 'note')
    return (
      <g {...common} onDoubleClick={onEdit}>
        <rect x={el.x} y={el.y} width={el.w} height={el.h} rx={8} fill={el.c} stroke="#0002" />
        <foreignObject
          x={el.x + 8}
          y={el.y + 8}
          width={(el.w || 180) - 16}
          height={(el.h || 120) - 16}
        >
          <div className="edu-wb-note">{el.t || '✏️'}</div>
        </foreignObject>
      </g>
    );
  if (el.k === 'text')
    return (
      <text
        {...common}
        x={el.x}
        y={el.y}
        fill={el.c}
        fontSize={30}
        fontWeight={600}
        onDoubleClick={onEdit}
      >
        {el.t || '…'}
      </text>
    );
  if (el.k === 'path')
    return (
      <polyline
        {...common}
        points={el.p}
        fill="none"
        stroke={el.c}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    );
  const x = Math.min(el.x, el.x + (el.w || 0)),
    y = Math.min(el.y, el.y + (el.h || 0)),
    w = Math.abs(el.w || 0),
    h = Math.abs(el.h || 0);
  if (el.k === 'rect')
    return (
      <rect
        {...common}
        x={x}
        y={y}
        width={w}
        height={h}
        rx={6}
        fill="none"
        stroke={el.c}
        strokeWidth={4}
      />
    );
  if (el.k === 'ellipse')
    return (
      <ellipse
        {...common}
        cx={x + w / 2}
        cy={y + h / 2}
        rx={w / 2}
        ry={h / 2}
        fill="none"
        stroke={el.c}
        strokeWidth={4}
      />
    );
  return (
    <line
      {...common}
      x1={el.x}
      y1={el.y}
      x2={el.x + (el.w || 0)}
      y2={el.y + (el.h || 0)}
      stroke={el.c}
      strokeWidth={4}
      markerEnd="url(#wb-arrow)"
    />
  );
}
