'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Maximize2, Play, Plus, ThumbsUp, Trash2, Users } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../nav';
import { Button } from '../ui/button';
import { rt, type ArenaMe } from '../arena-online';
import {
  closeRoom,
  createRoom,
  hostLoad,
  hostSave,
  putWithClock,
  roomPath,
  usePoll,
  useBase,
  SV,
  type RoomKind,
  type RoomMeta,
} from './room';
import {
  downloadCsv,
  normAns,
  printHtml,
  escHtml,
  ShareBox,
  siteUrl,
  svgToPng,
  uid,
  useL,
  fmtTime,
  shuffle,
} from './ui';
import { InvitePeers } from './invite';

/* ⚡ Jonli auditoriya vositalari: so'rovnoma, so'zlar buluti, savol-javob, doska (aqliy hujum va metodlar),
   exit ticket, sinxron taymer, o'zaro baholash. Har birida: sozlash → xona (PIN, havola, QR, taklif) →
   boshlovchi ekrani; ishtirokchi telefondan PIN bilan kiradi (hisob shart emas). */

type Votes = Record<string, unknown>;
const T = (L: ReturnType<typeof useL>) => ({
  close: L('Xonani yopish', 'Close the room', 'Закрыть комнату'),
  full: L('To‘liq ekran', 'Full screen', 'Во весь экран'),
});
function fullscreen(el: HTMLElement | null) {
  if (!el) return;
  if (document.fullscreenElement) void document.exitFullscreen();
  else void el.requestFullscreen?.().catch(() => {});
}

/** Xona ochish tugmasi (sozlashdan keyin). */
export function useOpenRoom(me: ArenaMe | null) {
  const { toast, data, setLogin } = useApp();
  const L = useL();
  const base = useBase();
  const [busy, setBusy] = useState(false);
  async function open(
    kind: RoomKind,
    title: string,
    setup: unknown,
    extra: Partial<RoomMeta> = {},
    st: Record<string, unknown> = { ph: 'lobby' },
  ) {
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
    setBusy(true);
    try {
      const { pin } = await createRoom(
        base,
        { k: kind, t: title, h: me.id, hn: (me.name + ' ' + me.surname).trim(), ...extra },
        st,
      );
      hostSave(pin, { setup });
      navigate('arena/h/' + kind + '/' + pin);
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
  return { open, busy, signedIn: !!me };
}

/** Boshlovchi sahifasining umumiy qismi: PIN, havola/QR, ishtirokchilar soni, taklif, yopish. */
function HostFrame({
  pin,
  me,
  title,
  kind,
  children,
  side,
}: {
  pin: string;
  me: ArenaMe | null;
  title: string;
  kind: RoomKind;
  children: React.ReactNode;
  side?: React.ReactNode;
}) {
  const L = useL();
  const base = useBase();
  const players = usePoll<Record<string, unknown>>(base, roomPath(pin, 'p'), 4000);
  const [showJoin, setShowJoin] = useState(true);
  const stage = useRef<HTMLDivElement>(null);
  const link = siteUrl('arena/j/' + pin);
  return (
    <div className="edu-host">
      <div className="edu-host-bar">
        <Button
          variant="ghost"
          onClick={() => navigate('arena/t/' + (kind === 'board' ? 'brainstorm' : kind))}
        >
          <ArrowLeft size={18} /> {L('Orqaga', 'Back', 'Назад')}
        </Button>
        <b className="edu-host-title">{title}</b>
        <button type="button" className="edu-pin-badge" onClick={() => setShowJoin(!showJoin)}>
          PIN <b>{pin.slice(0, 3) + ' ' + pin.slice(3)}</b>
        </button>
        <span className="edu-host-count">
          <Users size={16} /> {Object.keys(players.data || {}).length}
        </span>
        <Button variant="outline" size="sm" onClick={() => fullscreen(stage.current)}>
          <Maximize2 size={15} /> {T(L).full}
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            if (
              !confirm(
                L(
                  'Xona yopilsinmi? Ishtirokchilar boshqa javob yubora olmaydi.',
                  'Close the room?',
                  'Закрыть комнату?',
                ),
              )
            )
              return;
            void closeRoom(base, pin);
            hostSave(pin, null);
            navigate('arena');
          }}
        >
          {T(L).close}
        </Button>
      </div>
      {showJoin && (
        <div className="edu-joinstrip panel">
          <div>
            <p>
              {L('Qo‘shilish:', 'Join at:', 'Вход:')} <b>{location.host}</b> →{' '}
              {L('O‘yin maydoni', 'Game arena', 'Арена')} → PIN
            </p>
            <div className="edu-bigpin">{pin.slice(0, 3) + ' ' + pin.slice(3)}</div>
          </div>
          <ShareBox url={link} title={title + ' — PIN ' + pin} />
        </div>
      )}
      <div className="edu-host-grid">
        <div ref={stage} className="edu-stage">
          {children}
        </div>
        {(side || me) && (
          <aside className="edu-host-side">
            {side}
            {me && showJoin && <InvitePeers me={me} pin={pin} title={title} kind={kind} />}
          </aside>
        )}
      </div>
    </div>
  );
}

/* ======================= 📊 31. Jonli so'rovnoma ======================= */
export type PollType = 'single' | 'multi' | 'yesno' | 'scale' | 'stars' | 'rank' | 'open';
export type PollItem = { ty: PollType; q: string; o: string[] };
const POLL_TYPES: { id: PollType; uz: string; en: string; ru: string }[] = [
  { id: 'single', uz: 'Bitta javob', en: 'Single choice', ru: 'Один ответ' },
  { id: 'multi', uz: 'Bir nechta javob', en: 'Multiple choice', ru: 'Несколько ответов' },
  { id: 'yesno', uz: 'Ha / Yo‘q', en: 'Yes / No', ru: 'Да / Нет' },
  { id: 'scale', uz: '1–10 baho', en: 'Scale 1–10', ru: 'Шкала 1–10' },
  { id: 'stars', uz: 'Yulduzcha (1–5)', en: 'Stars (1–5)', ru: 'Звёзды (1–5)' },
  { id: 'rank', uz: 'Saralash', en: 'Ranking', ru: 'Ранжирование' },
  { id: 'open', uz: 'Ochiq javob', en: 'Open answer', ru: 'Открытый ответ' },
];
const needsOptions = (t: PollType) => t === 'single' || t === 'multi' || t === 'rank';

export function PollSetup({ me }: { me: ArenaMe | null }) {
  const L = useL();
  const { open, busy } = useOpenRoom(me);
  const [title, setTitle] = useState('');
  const [items, setItems] = useState<PollItem[]>([
    {
      ty: 'single',
      q: 'Bugungi mavzu siz uchun qanchalik foydali bo‘ldi?',
      o: ['Juda foydali', 'Foydali', 'O‘rtacha', 'Foydasiz'],
    },
  ]);
  const [anon, setAnon] = useState(true);
  const upd = (i: number, p: Partial<PollItem>) =>
    setItems(items.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const ok =
    items.length > 0 &&
    items.every(
      (x) =>
        x.q.trim().length > 2 && (!needsOptions(x.ty) || x.o.filter((o) => o.trim()).length >= 2),
    );
  return (
    <div className="edu-setup">
      <input
        className="input edu-title-input"
        placeholder={L('So‘rovnoma nomi', 'Poll title', 'Название опроса')}
        value={title}
        maxLength={80}
        onChange={(e) => setTitle(e.target.value)}
      />
      <ol className="edu-qlist">
        {items.map((x, i) => (
          <li key={i} className="panel">
            <div className="edu-q-top">
              <b>{i + 1}</b>
              <input
                className="input"
                placeholder={L('Savol', 'Question', 'Вопрос')}
                value={x.q}
                maxLength={200}
                onChange={(e) => upd(i, { q: e.target.value })}
              />
              <select
                value={x.ty}
                onChange={(e) => upd(i, { ty: e.target.value as PollType })}
                aria-label={L('Turi', 'Type', 'Тип')}
              >
                {POLL_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {L(t.uz, t.en, t.ru)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                onClick={() => setItems(items.filter((_, j) => j !== i))}
              >
                <Trash2 size={15} />
              </button>
            </div>
            {needsOptions(x.ty) && (
              <div className="edu-opts">
                {x.o.map((o, j) => (
                  <label key={j} className={'edu-opt c' + j}>
                    <input
                      className="input"
                      value={o}
                      maxLength={80}
                      placeholder={L('Variant', 'Option', 'Вариант') + ' ' + (j + 1)}
                      onChange={(e) =>
                        upd(i, { o: x.o.map((v, k) => (k === j ? e.target.value : v)) })
                      }
                    />
                    {x.o.length > 2 && (
                      <button
                        type="button"
                        onClick={() => upd(i, { o: x.o.filter((_, k) => k !== j) })}
                      >
                        ×
                      </button>
                    )}
                  </label>
                ))}
                {x.o.length < 8 && (
                  <button
                    type="button"
                    className="edu-addopt"
                    onClick={() => upd(i, { o: [...x.o, ''] })}
                  >
                    + {L('variant', 'option', 'вариант')}
                  </button>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      <div className="edu-row">
        <Button
          variant="outline"
          onClick={() => setItems([...items, { ty: 'single', q: '', o: ['', ''] }])}
        >
          <Plus size={15} /> {L('Savol qo‘shish', 'Add question', 'Добавить вопрос')}
        </Button>
        <label className="edu-check">
          <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />{' '}
          {L('Anonim (ism so‘ralmaydi)', 'Anonymous', 'Анонимно')}
        </label>
        <Button
          disabled={!ok || busy}
          onClick={() => {
            const clean = items.map((x) => ({
              ...x,
              q: x.q.trim(),
              o: needsOptions(x.ty) ? x.o.map((o) => o.trim()).filter(Boolean) : [],
            }));
            // birinchi savol xona ochilishi bilan telefonlarga chiqadi
            void open(
              'poll',
              title.trim() || L('So‘rovnoma', 'Poll', 'Опрос'),
              { items: clean },
              { anon },
              { i: 0, open: true, show: false, it: clean[0] },
            );
          }}
        >
          <Play size={16} /> {L('Xona ochish', 'Open a room', 'Открыть комнату')}
        </Button>
      </div>
    </div>
  );
}
const pollOptions = (it: PollItem) =>
  it.ty === 'yesno'
    ? ['Ha', 'Yo‘q']
    : it.ty === 'scale'
      ? Array.from({ length: 10 }, (_, i) => String(i + 1))
      : it.ty === 'stars'
        ? ['1', '2', '3', '4', '5']
        : it.o;
/** Ovozlarni hisoblash (rank — Borda: 1-o'rin eng ko'p ball). */
export function pollResults(it: PollItem, votes: Votes) {
  const opts = pollOptions(it);
  const counts = opts.map(() => 0);
  const texts: string[] = [];
  let n = 0,
    sum = 0;
  for (const v of Object.values(votes || {})) {
    if (v === null || v === undefined) continue;
    n++;
    if (it.ty === 'open') {
      if (typeof v === 'string' && v.trim()) texts.push(v.trim().slice(0, 300));
    } else if (it.ty === 'multi' && Array.isArray(v))
      v.forEach((j) => typeof j === 'number' && j < counts.length && counts[j]++);
    else if (it.ty === 'rank' && Array.isArray(v))
      v.forEach(
        (j, pos) => typeof j === 'number' && j < counts.length && (counts[j] += opts.length - pos),
      );
    else if (typeof v === 'number' && v >= 0 && v < counts.length) {
      counts[v]++;
      sum += v + 1;
    }
  }
  return {
    opts,
    counts,
    texts,
    n,
    avg: n && (it.ty === 'scale' || it.ty === 'stars') ? sum / n : 0,
  };
}
function Bars({ opts, counts, rank }: { opts: string[]; counts: number[]; rank?: boolean }) {
  const max = Math.max(1, ...counts);
  const total = Math.max(
    1,
    counts.reduce((a, b) => a + b, 0),
  );
  const order = rank
    ? opts.map((_, i) => i).sort((a, b) => counts[b] - counts[a])
    : opts.map((_, i) => i);
  return (
    <ul className="edu-bars">
      {order.map((i, k) => (
        <li key={i} className={'c' + (i % 6)}>
          <span className="edu-bars-label">
            {rank ? k + 1 + '. ' : ''}
            {opts[i]}
          </span>
          <span className="edu-bars-track">
            <i style={{ width: (100 * counts[i]) / max + '%' }} />
          </span>
          <b>{rank ? counts[i] : Math.round((100 * counts[i]) / total) + '% · ' + counts[i]}</b>
        </li>
      ))}
    </ul>
  );
}
export function HostPoll({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const L = useL();
  const base = useBase();
  const setup = useMemo(() => hostLoad<{ setup: { items: PollItem[] } }>(pin)?.setup, [pin]);
  const st = usePoll<{ i: number; open: boolean; show: boolean; res?: unknown }>(
    base,
    roomPath(pin, 'st'),
    3000,
  );
  const i = st.data?.i ?? 0;
  const votes = usePoll<Votes>(base, roomPath(pin, 'v', String(i)), 1500);
  const items = setup?.items || [];
  const it = items[i];
  const r = it ? pollResults(it, votes.data || {}) : null;
  const [hid, setHid] = useState<Record<string, boolean>>({});
  const setSt = async (p: Partial<{ i: number; open: boolean; show: boolean }>) => {
    const next = { i, open: st.data?.open ?? true, show: st.data?.show ?? false, ...p };
    const item = items[next.i];
    await rt(base, 'PUT', roomPath(pin, 'st'), {
      ...next,
      it: item,
      ...(next.show && r && next.i === i ? { res: { counts: r.counts, avg: r.avg, n: r.n } } : {}),
    });
    st.refresh();
  };
  // natijalar ochiq bo'lsa — ishtirokchilar ham ko'rsin (har o'zgarishda)
  const resKey = r ? r.counts.join(',') + '|' + r.n : '';
  useEffect(() => {
    if (st.data?.show && r)
      void rt(base, 'PATCH', roomPath(pin, 'st'), {
        res: { counts: r.counts, avg: r.avg, n: r.n },
      }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resKey, st.data?.show]);
  if (!setup) return <NotHost pin={pin} />;
  const exportAll = async () => {
    const rows: (string | number)[][] = [
      [
        L('Savol', 'Question', 'Вопрос'),
        L('Variant', 'Option', 'Вариант'),
        L('Ovozlar', 'Votes', 'Голоса'),
      ],
    ];
    for (let k = 0; k < items.length; k++) {
      const v = (await rt<Votes>(base, 'GET', roomPath(pin, 'v', String(k)))) || {};
      const x = pollResults(items[k], v);
      if (items[k].ty === 'open') x.texts.forEach((t) => rows.push([items[k].q, t, 1]));
      else x.opts.forEach((o, j) => rows.push([items[k].q, o, x.counts[j]]));
    }
    downloadCsv('sorovnoma-' + pin + '.csv', rows);
  };
  return (
    <HostFrame pin={pin} me={me} title={'📊 ' + L('So‘rovnoma', 'Poll', 'Опрос')} kind="poll">
      {it && r && (
        <>
          <div className="edu-play-bar">
            <span>
              {i + 1} / {items.length}
            </span>
            <span>
              {st.data?.open === false
                ? '🔒 ' + L('Ovoz berish yopiq', 'Voting closed', 'Голосование закрыто')
                : '🟢 ' + L('Ovoz berish ochiq', 'Voting open', 'Голосование открыто')}
            </span>
            <span>🗳 {r.n}</span>
          </div>
          <h2 className="edu-play-q big">{it.q}</h2>
          {it.ty === 'open' ? (
            <ul className="edu-open-list">
              {r.texts.map((t, k) =>
                hid[k] ? null : (
                  <li key={k}>
                    {t}
                    <button
                      type="button"
                      aria-label={L('Yashirish', 'Hide', 'Скрыть')}
                      onClick={() => setHid({ ...hid, [k]: true })}
                    >
                      ×
                    </button>
                  </li>
                ),
              )}
              {!r.texts.length && (
                <p className="edu-hint">
                  {L('Javoblar kutilmoqda…', 'Waiting for answers…', 'Ждём ответы…')}
                </p>
              )}
            </ul>
          ) : (
            <>
              {(it.ty === 'scale' || it.ty === 'stars') && r.n > 0 && (
                <p className="edu-avg">
                  {L('O‘rtacha', 'Average', 'Среднее')}: <b>{r.avg.toFixed(1)}</b>{' '}
                  {it.ty === 'stars' ? '★' : '/ 10'}
                </p>
              )}
              <Bars opts={r.opts} counts={r.counts} rank={it.ty === 'rank'} />
            </>
          )}
          <div className="edu-row center">
            <Button
              variant="outline"
              disabled={!i}
              onClick={() => void setSt({ i: i - 1, open: true, show: false })}
            >
              ← {L('Oldingi', 'Previous', 'Назад')}
            </Button>
            <Button
              variant="outline"
              onClick={() => void setSt({ open: !(st.data?.open ?? true) })}
            >
              {st.data?.open === false
                ? '🔓 ' + L('Ochish', 'Open voting', 'Открыть')
                : '🔒 ' + L('Yopish', 'Close voting', 'Закрыть')}
            </Button>
            <Button variant="outline" onClick={() => void setSt({ show: !st.data?.show })}>
              {st.data?.show
                ? '🙈 ' + L('Natijani yashirish', 'Hide results', 'Скрыть итоги')
                : '👁 ' + L('Natijani ko‘rsatish', 'Show results', 'Показать итоги')}
            </Button>
            <Button
              disabled={i + 1 >= items.length}
              onClick={() => void setSt({ i: i + 1, open: true, show: false })}
            >
              {L('Keyingi', 'Next', 'Далее')} →
            </Button>
            <Button variant="outline" onClick={() => void exportAll()}>
              📊 Excel
            </Button>
          </div>
        </>
      )}
    </HostFrame>
  );
}
export function PlayPoll({ pin, pid }: { pin: string; pid: string }) {
  const L = useL();
  const base = useBase();
  const st = usePoll<{
    i: number;
    open: boolean;
    show: boolean;
    it?: PollItem;
    res?: { counts: number[]; avg: number; n: number };
  }>(base, roomPath(pin, 'st'), 1500);
  const [sent, setSent] = useState<Record<number, boolean>>({});
  const [sel, setSel] = useState<number[]>([]);
  const [text, setText] = useState('');
  const [order, setOrder] = useState<number[]>([]);
  const s = st.data;
  const it = s?.it;
  const i = s?.i ?? 0;
  useEffect(() => {
    setSel([]);
    setText('');
    setOrder(it ? pollOptions(it).map((_, k) => k) : []);
  }, [i, it?.q]);
  if (!st.loaded || !it) return <Waiting />;
  const opts = pollOptions(it);
  const send = async (v: unknown) => {
    setSent({ ...sent, [i]: true });
    await rt(base, 'PUT', roomPath(pin, 'v', String(i), pid), v).catch(() =>
      setSent({ ...sent, [i]: false }),
    );
  };
  return (
    <div className="edu-play">
      <h2 className="edu-play-q">{it.q}</h2>
      {s?.show && s.res ? (
        <>
          {(it.ty === 'scale' || it.ty === 'stars') && (
            <p className="edu-avg">
              {L('O‘rtacha', 'Average', 'Среднее')}: <b>{s.res.avg.toFixed(1)}</b>
            </p>
          )}
          {it.ty !== 'open' && <Bars opts={opts} counts={s.res.counts} rank={it.ty === 'rank'} />}
        </>
      ) : sent[i] ? (
        <Done text={L('Ovozingiz qabul qilindi!', 'Your vote is in!', 'Ваш голос принят!')} />
      ) : !s?.open ? (
        <Done
          icon="🔒"
          text={L('Ovoz berish yopilgan', 'Voting is closed', 'Голосование закрыто')}
        />
      ) : it.ty === 'open' ? (
        <form
          className="edu-form"
          onSubmit={(e) => (
            e.preventDefault(),
            text.trim() && void send(text.trim().slice(0, 300))
          )}
        >
          <textarea
            className="input"
            rows={3}
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={L('Javobingiz…', 'Your answer…', 'Ваш ответ…')}
          />
          <Button disabled={!text.trim()}>{L('Yuborish', 'Send', 'Отправить')}</Button>
        </form>
      ) : it.ty === 'rank' ? (
        <div className="edu-form">
          <ol className="edu-rank">
            {order.map((k, pos) => (
              <li key={k}>
                <span>
                  {pos + 1}. {opts[k]}
                </span>
                <button
                  type="button"
                  disabled={!pos}
                  aria-label="↑"
                  onClick={() => setOrder(moveItem(order, pos, pos - 1))}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={pos === order.length - 1}
                  aria-label="↓"
                  onClick={() => setOrder(moveItem(order, pos, pos + 1))}
                >
                  ↓
                </button>
              </li>
            ))}
          </ol>
          <Button onClick={() => void send(order)}>{L('Yuborish', 'Send', 'Отправить')}</Button>
        </div>
      ) : (
        <div className={'edu-vote ' + it.ty}>
          {opts.map((o, k) => (
            <button
              key={k}
              type="button"
              className={'edu-ans c' + (k % 6) + (sel.includes(k) ? ' is-picked' : '')}
              aria-pressed={sel.includes(k)}
              onClick={() =>
                it.ty === 'multi'
                  ? setSel(sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k])
                  : void send(k)
              }
            >
              <span className="edu-ans-text">{it.ty === 'stars' ? '★'.repeat(k + 1) : o}</span>
            </button>
          ))}
          {it.ty === 'multi' && (
            <Button disabled={!sel.length} onClick={() => void send(sel.slice().sort())}>
              {L('Yuborish', 'Send', 'Отправить')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
const moveItem = <X,>(a: X[], from: number, to: number) => {
  const x = a.slice();
  const [v] = x.splice(from, 1);
  x.splice(to, 0, v);
  return x;
};
function Waiting() {
  const L = useL();
  return (
    <div className="edu-wait">
      <span className="edu-wait-ic" aria-hidden="true">
        ⏳
      </span>
      <p>{L('Boshlovchi kutilmoqda…', 'Waiting for the host…', 'Ждём ведущего…')}</p>
    </div>
  );
}
function Done({ text, icon = '✅' }: { text: string; icon?: string }) {
  return (
    <div className="edu-wait">
      <span className="edu-wait-ic" aria-hidden="true">
        {icon}
      </span>
      <p>{text}</p>
    </div>
  );
}
function NotHost({ pin }: { pin: string }) {
  const L = useL();
  return (
    <div className="panel edu-final">
      <p>
        {L(
          'Bu xona boshqa qurilmada boshqariladi yoki muddati tugagan.',
          'This room is run from another device or has expired.',
          'Эта комната управляется с другого устройства.',
        )}
      </p>
      <Button onClick={() => navigate('arena/j/' + pin)}>
        {L('Ishtirokchi sifatida kirish', 'Join as a player', 'Войти как участник')}
      </Button>
    </div>
  );
}

/* ======================= ☁️ 32. So'zlar buluti ======================= */
const STOP = new Set([
  'va',
  'bu',
  'u',
  'bilan',
  'uchun',
  'ham',
  'esa',
  'the',
  'a',
  'and',
  'и',
  'в',
]);
export function cloudWords(
  all: Record<string, unknown>,
  merge: Record<string, string> = {},
  hidden: string[] = [],
) {
  const freq = new Map<string, { w: string; n: number }>();
  for (const v of Object.values(all || {})) {
    const ws = Array.isArray(v) ? v : [v];
    for (const raw of ws) {
      if (typeof raw !== 'string') continue;
      const w0 = raw.replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!w0) continue;
      let k = normAns(w0);
      if (merge[k]) k = merge[k];
      if (!k || STOP.has(k) || hidden.includes(k)) continue;
      const cur = freq.get(k);
      if (cur) cur.n++;
      else freq.set(k, { w: merge[normAns(w0)] ? k : w0.toLowerCase(), n: 1 });
    }
  }
  return [...freq.entries()].map(([k, v]) => ({ k, w: v.w, n: v.n })).sort((a, b) => b.n - a.n);
}
/** Spiral bo'yicha joylashtirish (so'z kengligi taxminan). */
function layoutCloud(words: { k: string; w: string; n: number }[], W = 900, H = 520) {
  const max = Math.max(1, ...words.map((w) => w.n));
  const placed: {
    k: string;
    w: string;
    n: number;
    x: number;
    y: number;
    s: number;
    bw: number;
    bh: number;
    c: number;
  }[] = [];
  const hit = (a: { x: number; y: number; bw: number; bh: number }) =>
    placed.some(
      (b) => Math.abs(a.x - b.x) * 2 < a.bw + b.bw + 6 && Math.abs(a.y - b.y) * 2 < a.bh + b.bh + 2,
    );
  words.slice(0, 80).forEach((w, idx) => {
    const s = Math.round(16 + 52 * Math.sqrt(w.n / max));
    const bw = w.w.length * s * 0.58 + 8,
      bh = s * 1.05;
    for (let t = 0; t < 2400; t += 1) {
      const a = t * 0.18,
        r = 2.2 * a;
      const box = { x: W / 2 + r * Math.cos(a) * 1.6, y: H / 2 + r * Math.sin(a), bw, bh };
      if (
        box.x - bw / 2 < 4 ||
        box.x + bw / 2 > W - 4 ||
        box.y - bh / 2 < 4 ||
        box.y + bh / 2 > H - 4
      )
        continue;
      if (!hit(box)) {
        placed.push({ ...w, ...box, s, c: idx % 6 });
        break;
      }
    }
  });
  return placed;
}
export function CloudSvg({
  words,
  onPick,
  svgRef,
}: {
  words: { k: string; w: string; n: number }[];
  onPick?: (k: string) => void;
  svgRef?: React.Ref<SVGSVGElement>;
}) {
  const placed = useMemo(() => layoutCloud(words), [words]);
  const COLORS = ['#7c3aed', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444', '#6366f1'];
  return (
    <svg
      ref={svgRef}
      className="edu-cloud"
      viewBox="0 0 900 520"
      role="img"
      aria-label="Word cloud"
    >
      {placed.map((p) => (
        <text
          key={p.k}
          x={p.x}
          y={p.y}
          fontSize={p.s}
          fill={COLORS[p.c]}
          fontWeight={700}
          textAnchor="middle"
          dominantBaseline="central"
          style={{ cursor: onPick ? 'pointer' : undefined }}
          onClick={() => onPick?.(p.k)}
        >
          {p.w}
          <title>{p.w + ' — ' + p.n}</title>
        </text>
      ))}
    </svg>
  );
}
export function CloudSetup({ me }: { me: ArenaMe | null }) {
  const L = useL();
  const { open, busy } = useOpenRoom(me);
  const [q, setQ] = useState('Tadbirkorlik so‘zini eshitganda nima yodingizga keladi?');
  const [max, setMax] = useState(3);
  return (
    <div className="edu-setup panel">
      <label className="edu-field">
        {L('Savol yoki mavzu', 'Question or topic', 'Вопрос или тема')}
        <input className="input" value={q} maxLength={160} onChange={(e) => setQ(e.target.value)} />
      </label>
      <label className="edu-field">
        {L('Har kim nechta so‘z yuboradi', 'Words per person', 'Слов на человека')}
        <select className="input" value={max} onChange={(e) => setMax(+e.target.value)}>
          {[1, 2, 3, 5].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <Button
        disabled={q.trim().length < 3 || busy}
        onClick={() =>
          void open(
            'cloud',
            '☁️ ' + q.trim(),
            { q: q.trim(), max },
            { anon: true },
            { q: q.trim(), max, open: true },
          )
        }
      >
        <Play size={16} /> {L('Xona ochish', 'Open a room', 'Открыть комнату')}
      </Button>
    </div>
  );
}
export function HostCloud({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const L = useL();
  const base = useBase();
  const setup = useMemo(() => hostLoad<{ setup: { q: string; max: number } }>(pin)?.setup, [pin]);
  const st = usePoll<{ q: string; open: boolean; hid?: string[]; mg?: Record<string, string> }>(
    base,
    roomPath(pin, 'st'),
    4000,
  );
  const words = usePoll<Record<string, unknown>>(base, roomPath(pin, 'w'), 2000);
  const [pick, setPick] = useState<string[]>([]);
  const svg = useRef<SVGSVGElement>(null);
  const hid = st.data?.hid || [],
    mg = st.data?.mg || {};
  const list = cloudWords(words.data || {}, mg, hid);
  const patch = async (p: Record<string, unknown>) => {
    await rt(base, 'PATCH', roomPath(pin, 'st'), p);
    st.refresh();
  };
  if (!setup) return <NotHost pin={pin} />;
  return (
    <HostFrame pin={pin} me={me} title={'☁️ ' + setup.q} kind="cloud">
      <h2 className="edu-play-q big">{setup.q}</h2>
      {list.length ? (
        <CloudSvg
          words={list}
          svgRef={svg}
          onPick={(k) =>
            setPick(pick.includes(k) ? pick.filter((x) => x !== k) : [...pick, k].slice(-2))
          }
        />
      ) : (
        <Waiting />
      )}
      <p className="edu-hint">
        {L(
          'So‘zni bosib tanlang: bittasini yashirish yoki ikkitasini bitta so‘zga birlashtirish mumkin.',
          'Tap a word to pick it: hide one or merge two into one.',
          'Нажмите на слово: скрыть одно или объединить два.',
        )}{' '}
        {pick.length > 0 && <b>{pick.join(' + ')}</b>}
      </p>
      <div className="edu-row center">
        <Button
          variant="outline"
          disabled={pick.length !== 1}
          onClick={() => (void patch({ hid: [...hid, pick[0]] }), setPick([]))}
        >
          🙈 {L('Yashirish', 'Hide', 'Скрыть')}
        </Button>
        <Button
          variant="outline"
          disabled={pick.length !== 2}
          onClick={() => (void patch({ mg: { ...mg, [pick[1]]: pick[0] } }), setPick([]))}
        >
          🔗 {L('Birlashtirish', 'Merge', 'Объединить')}
        </Button>
        <Button variant="outline" onClick={() => void patch({ open: !(st.data?.open ?? true) })}>
          {st.data?.open === false
            ? '🔓 ' + L('Ochish', 'Open', 'Открыть')
            : '🔒 ' + L('Yopish', 'Close', 'Закрыть')}
        </Button>
        <Button
          variant="outline"
          disabled={!list.length}
          onClick={() => svg.current && void svgToPng(svg.current, 'sozlar-buluti.png')}
        >
          🖼 PNG
        </Button>
        <Button
          variant="outline"
          disabled={!list.length}
          onClick={() =>
            downloadCsv('sozlar-' + pin + '.csv', [
              [L('So‘z', 'Word', 'Слово'), L('Soni', 'Count', 'Кол-во')],
              ...list.map((w) => [w.w, w.n]),
            ])
          }
        >
          📊 Excel
        </Button>
      </div>
    </HostFrame>
  );
}
export function PlayCloud({ pin, pid }: { pin: string; pid: string }) {
  const L = useL();
  const base = useBase();
  const st = usePoll<{ q: string; max: number; open: boolean }>(base, roomPath(pin, 'st'), 3000);
  const [ws, setWs] = useState<string[]>([]);
  const [w, setW] = useState('');
  const max = st.data?.max || 3;
  if (!st.loaded) return <Waiting />;
  const add = async () => {
    const v = w.trim().slice(0, 40);
    if (!v || ws.length >= max) return;
    const next = [...ws, v];
    setWs(next);
    setW('');
    await rt(base, 'PUT', roomPath(pin, 'w', pid), next).catch(() => setWs(ws));
  };
  return (
    <div className="edu-play">
      <h2 className="edu-play-q">{st.data?.q}</h2>
      {st.data?.open === false ? (
        <Done icon="🔒" text={L('Qabul yopilgan', 'Closed', 'Закрыто')} />
      ) : ws.length >= max ? (
        <Done
          text={L(
            'Rahmat! So‘zlaringiz ekranda.',
            'Thanks! Your words are on screen.',
            'Спасибо! Ваши слова на экране.',
          )}
        />
      ) : (
        <form className="edu-form" onSubmit={(e) => (e.preventDefault(), void add())}>
          <input
            className="input"
            maxLength={40}
            value={w}
            onChange={(e) => setW(e.target.value)}
            placeholder={L('Bir yoki ikki so‘z', 'One or two words', 'Одно-два слова')}
          />
          <Button disabled={!w.trim()}>
            {L('Yuborish', 'Send', 'Отправить')} ({ws.length + 1}/{max})
          </Button>
        </form>
      )}
      {ws.length > 0 && (
        <ul className="edu-chips">
          {ws.map((x, k) => (
            <li key={k}>{x}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ======================= 🙋 33. Jonli savol-javob ======================= */
type QA = { t: string; n?: string; pid?: string; at?: number; up?: Record<string, number> };
const QA_ST = ['new', 'now', 'done', 'hide'] as const;
export function QASetup({ me }: { me: ArenaMe | null }) {
  const L = useL();
  const { open, busy } = useOpenRoom(me);
  const [t, setT] = useState('');
  return (
    <div className="edu-setup panel">
      <label className="edu-field">
        {L(
          'Mavzu (ma’ruza, seminar yoki tadbir nomi)',
          'Topic (lecture, seminar or event)',
          'Тема (лекция, семинар)',
        )}
        <input
          className="input"
          value={t}
          maxLength={120}
          placeholder="Narx strategiyalari — savollar"
          onChange={(e) => setT(e.target.value)}
        />
      </label>
      <Button
        disabled={t.trim().length < 3 || busy}
        onClick={() =>
          void open('qa', '🙋 ' + t.trim(), { t: t.trim() }, { anon: true }, { show: '' })
        }
      >
        <Play size={16} /> {L('Xona ochish', 'Open a room', 'Открыть комнату')}
      </Button>
    </div>
  );
}
function qaList(all: Record<string, QA>, status: Record<string, string> = {}) {
  return Object.entries(all || {})
    .filter(([, x]) => x?.t)
    .map(([id, x]) => ({ id, ...x, votes: Object.keys(x.up || {}).length, s: status[id] || 'new' }))
    .sort((a, b) => b.votes - a.votes || (a.at || 0) - (b.at || 0));
}
export function HostQA({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const L = useL();
  const base = useBase();
  const setup = useMemo(() => hostLoad<{ setup: { t: string } }>(pin)?.setup, [pin]);
  const st = usePoll<{ show?: string; s?: Record<string, string> }>(
    base,
    roomPath(pin, 'st'),
    4000,
  );
  const qs = usePoll<Record<string, QA>>(base, roomPath(pin, 'q'), 2000);
  const [tab, setTab] = useState<(typeof QA_ST)[number]>('new');
  const list = qaList(qs.data || {}, st.data?.s);
  const shown = list.find((x) => x.id === st.data?.show);
  const setStatus = async (id: string, s: string) => {
    await rt(base, 'PUT', roomPath(pin, 'st', 's', id), s);
    st.refresh();
  };
  if (!setup) return <NotHost pin={pin} />;
  const label = {
    new: L('Yangi', 'New', 'Новые'),
    now: L('Javob berilmoqda', 'Answering', 'Отвечаем'),
    done: L('Javob berildi', 'Answered', 'Отвечено'),
    hide: L('Yashirilgan', 'Hidden', 'Скрытые'),
  };
  return (
    <HostFrame pin={pin} me={me} title={'🙋 ' + setup.t} kind="qa">
      {shown && (
        <div className="edu-qa-big">
          <p>{shown.t}</p>
          <small>
            {shown.n || L('Anonim', 'Anonymous', 'Аноним')} · 👍 {shown.votes}
          </small>
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              void rt(base, 'PATCH', roomPath(pin, 'st'), { show: '' }).then(st.refresh)
            }
          >
            {L('Ekrandan olish', 'Remove from screen', 'Убрать с экрана')}
          </Button>
        </div>
      )}
      <div className="edu-tabs" role="tablist">
        {QA_ST.map((s) => (
          <button
            key={s}
            type="button"
            role="tab"
            aria-selected={tab === s}
            className={tab === s ? 'is-on' : ''}
            onClick={() => setTab(s)}
          >
            {label[s]} ({list.filter((x) => x.s === s).length})
          </button>
        ))}
      </div>
      <ul className="edu-qa-list">
        {list
          .filter((x) => x.s === tab)
          .map((x) => (
            <li key={x.id}>
              <span className="edu-qa-votes">👍 {x.votes}</span>
              <span className="edu-qa-text">
                {x.t}
                <small>{x.n || L('Anonim', 'Anonymous', 'Аноним')}</small>
              </span>
              <span className="edu-row">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    void rt(base, 'PATCH', roomPath(pin, 'st'), { show: x.id }).then(() =>
                      setStatus(x.id, 'now'),
                    )
                  }
                >
                  📺
                </Button>
                {x.s !== 'done' && (
                  <Button size="sm" variant="outline" onClick={() => void setStatus(x.id, 'done')}>
                    ✔
                  </Button>
                )}
                {x.s !== 'hide' ? (
                  <Button size="sm" variant="outline" onClick={() => void setStatus(x.id, 'hide')}>
                    🙈
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => void setStatus(x.id, 'new')}>
                    ↩
                  </Button>
                )}
              </span>
            </li>
          ))}
      </ul>
      <div className="edu-row center">
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv('savollar-' + pin + '.csv', [
              [
                L('Savol', 'Question', 'Вопрос'),
                L('Muallif', 'Author', 'Автор'),
                L('Ovoz', 'Votes', 'Голоса'),
                L('Holat', 'Status', 'Статус'),
              ],
              ...list.map((x) => [
                x.t,
                x.n || '',
                x.votes,
                label[x.s as keyof typeof label] || x.s,
              ]),
            ])
          }
        >
          📊 Excel
        </Button>
      </div>
    </HostFrame>
  );
}
export function PlayQA({ pin, pid, name }: { pin: string; pid: string; name: string }) {
  const L = useL();
  const base = useBase();
  const qs = usePoll<Record<string, QA>>(base, roomPath(pin, 'q'), 2500);
  const st = usePoll<{ s?: Record<string, string> }>(base, roomPath(pin, 'st'), 5000);
  const [t, setT] = useState('');
  const [anon, setAnon] = useState(false);
  const list = qaList(qs.data || {}, st.data?.s).filter((x) => x.s !== 'hide');
  return (
    <div className="edu-play">
      <form
        className="edu-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = t.trim().slice(0, 300);
          if (v.length < 3) return;
          setT('');
          await rt(base, 'PUT', roomPath(pin, 'q', 'q' + uid(8)), {
            t: v,
            n: anon ? '' : name,
            pid,
            at: SV,
          }).catch(() => setT(v));
          qs.refresh();
        }}
      >
        <textarea
          className="input"
          rows={3}
          maxLength={300}
          value={t}
          onChange={(e) => setT(e.target.value)}
          placeholder={L('Savolingizni yozing…', 'Type your question…', 'Ваш вопрос…')}
        />
        <label className="edu-check">
          <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />{' '}
          {L('Anonim yuborish', 'Send anonymously', 'Анонимно')}
        </label>
        <Button disabled={t.trim().length < 3}>{L('Yuborish', 'Send', 'Отправить')}</Button>
      </form>
      <ul className="edu-qa-list">
        {list.map((x) => {
          const mine = !!x.up?.[pid];
          return (
            <li key={x.id} className={x.s === 'done' ? 'is-done' : ''}>
              <button
                type="button"
                className={'edu-qa-up' + (mine ? ' is-on' : '')}
                aria-pressed={mine}
                onClick={() =>
                  void rt(
                    base,
                    mine ? 'DELETE' : 'PUT',
                    roomPath(pin, 'q', x.id, 'up', pid),
                    mine ? undefined : 1,
                  ).then(qs.refresh)
                }
              >
                <ThumbsUp size={15} /> {x.votes}
              </button>
              <span className="edu-qa-text">
                {x.t}
                <small>
                  {x.n || L('Anonim', 'Anonymous', 'Аноним')}
                  {x.s === 'done'
                    ? ' · ✔ ' + L('javob berildi', 'answered', 'отвечено')
                    : x.s === 'now'
                      ? ' · 🎙 ' + L('hozir', 'now', 'сейчас')
                      : ''}
                </small>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ======================= 🧱 Doska: aqliy hujum va metodlar (jonli) ======================= */
export type BoardSection = { id: string; t: string; c: string; hint?: string };
export const BOARD_TEMPLATES: Record<string, { t: string; secs: BoardSection[] }> = {
  brainstorm: { t: 'Aqliy hujum', secs: [{ id: 'g', t: 'G‘oyalar', c: 'amber' }] },
  swot: {
    t: 'SWOT tahlil',
    secs: [
      { id: 's', t: 'S — Kuchli tomonlar', c: 'green', hint: 'Bizda nima yaxshi?' },
      { id: 'w', t: 'W — Zaif tomonlar', c: 'red', hint: 'Nimani yaxshilash kerak?' },
      { id: 'o', t: 'O — Imkoniyatlar', c: 'blue', hint: 'Tashqarida qanday imkoniyat bor?' },
      { id: 't', t: 'T — Xavflar', c: 'orange', hint: 'Nima xalaqit berishi mumkin?' },
    ],
  },
  bbb: {
    t: 'BBB (Bilaman — Bilishni xohlayman — Bilib oldim)',
    secs: [
      { id: 'k', t: 'Bilaman', c: 'blue' },
      { id: 'w', t: 'Bilishni xohlayman', c: 'amber' },
      { id: 'l', t: 'Bilib oldim', c: 'green' },
    ],
  },
  fsmu: {
    t: 'FSMU',
    secs: [
      { id: 'f', t: 'F — Fikringiz', c: 'violet' },
      { id: 's', t: 'S — Sababi', c: 'blue' },
      { id: 'm', t: 'M — Misol / dalil', c: 'green' },
      { id: 'u', t: 'U — Umumlashtirish', c: 'amber' },
    ],
  },
  tchart: {
    t: 'T-jadval',
    secs: [
      { id: 'a', t: 'Afzalliklar', c: 'green' },
      { id: 'b', t: 'Kamchiliklar', c: 'red' },
    ],
  },
  hats: {
    t: 'Olti fikrlash qalpog‘i',
    secs: [
      { id: 'white', t: '⚪ Oq — faktlar', c: 'slate' },
      { id: 'red', t: '🔴 Qizil — his-tuyg‘u', c: 'red' },
      { id: 'black', t: '⚫ Qora — xavflar', c: 'slate' },
      { id: 'yellow', t: '🟡 Sariq — foyda', c: 'amber' },
      { id: 'green', t: '🟢 Yashil — g‘oyalar', c: 'green' },
      { id: 'blue', t: '🔵 Ko‘k — xulosa', c: 'blue' },
    ],
  },
  scamper: {
    t: 'SCAMPER',
    secs: 'S Almashtirish|C Birlashtirish|A Moslashtirish|M O‘zgartirish|P Boshqa maqsadda|E Olib tashlash|R Teskari / qayta tartib'
      .split('|')
      .map((x, i) => ({
        id: 'k' + i,
        t: x,
        c: ['violet', 'blue', 'green', 'amber', 'orange', 'red', 'teal'][i],
      })),
  },
};
type Note = {
  t: string;
  s: string;
  n?: string;
  pid?: string;
  at?: number;
  up?: Record<string, number>;
};
export function BoardSetup({ me, tpl = 'brainstorm' }: { me: ArenaMe | null; tpl?: string }) {
  const L = useL();
  const { open, busy } = useOpenRoom(me);
  const base = BOARD_TEMPLATES[tpl] || BOARD_TEMPLATES.brainstorm;
  const [q, setQ] = useState('');
  const [secs, setSecs] = useState(base.secs.map((s) => s.t).join('\n'));
  const [anon, setAnon] = useState(false);
  return (
    <div className="edu-setup panel">
      <label className="edu-field">
        {L('Muammo, savol yoki mavzu', 'Problem, question or topic', 'Проблема, вопрос или тема')}
        <input
          className="input"
          value={q}
          maxLength={160}
          placeholder={
            tpl === 'swot'
              ? 'Kampus yonidagi qahvaxona'
              : 'Talabalar uchun qanday xizmat ochsa bo‘ladi?'
          }
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <label className="edu-field">
        {L(
          'Bo‘limlar (har qatorda bittasi)',
          'Columns (one per line)',
          'Колонки (по одной в строке)',
        )}
        <textarea
          className="input"
          rows={Math.min(7, base.secs.length + 1)}
          value={secs}
          onChange={(e) => setSecs(e.target.value)}
        />
      </label>
      <label className="edu-check">
        <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />{' '}
        {L('Anonim ishtirok', 'Anonymous', 'Анонимно')}
      </label>
      <Button
        disabled={q.trim().length < 3 || busy}
        onClick={() => {
          const list = secs
            .split('\n')
            .map((x) => x.trim())
            .filter(Boolean)
            .slice(0, 8);
          const sections = (list.length ? list : ['G‘oyalar']).map((t, i) => ({
            id: base.secs[i]?.id || 'k' + i,
            t,
            c:
              base.secs[i]?.c ||
              ['violet', 'blue', 'green', 'amber', 'orange', 'red', 'teal', 'slate'][i],
          }));
          void open(
            'board',
            base.t + ': ' + q.trim(),
            { q: q.trim(), tpl },
            { anon, m: tpl },
            { q: q.trim(), secs: sections, ph: 'collect' },
          );
        }}
      >
        <Play size={16} /> {L('Jonli doska ochish', 'Open a live board', 'Открыть живую доску')}
      </Button>
    </div>
  );
}
export function HostBoard({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const L = useL();
  const base = useBase();
  const setup = useMemo(() => hostLoad<{ setup: { q: string } }>(pin)?.setup, [pin]);
  const st = usePoll<{ q: string; secs: BoardSection[]; ph: 'collect' | 'vote' | 'closed' }>(
    base,
    roomPath(pin, 'st'),
    4000,
  );
  const notes = usePoll<Record<string, Note>>(base, roomPath(pin, 'b'), 2000);
  if (!setup) return <NotHost pin={pin} />;
  const secs = st.data?.secs || [];
  const list = Object.entries(notes.data || {}).filter(([, n]) => n?.t);
  const ph = st.data?.ph || 'collect';
  const setPh = (p: string) =>
    void rt(base, 'PATCH', roomPath(pin, 'st'), { ph: p }).then(st.refresh);
  return (
    <HostFrame pin={pin} me={me} title={'💡 ' + setup.q} kind="board">
      <h2 className="edu-play-q">{st.data?.q}</h2>
      <div className="edu-row center">
        {(['collect', 'vote', 'closed'] as const).map((p) => (
          <Button
            key={p}
            size="sm"
            variant={ph === p ? 'default' : 'outline'}
            onClick={() => setPh(p)}
          >
            {p === 'collect'
              ? '✍️ ' + L('G‘oya yig‘ish', 'Collect ideas', 'Сбор идей')
              : p === 'vote'
                ? '🗳 ' + L('Ovoz berish', 'Voting', 'Голосование')
                : '🔒 ' + L('Yakunlash', 'Close', 'Завершить')}
          </Button>
        ))}
      </div>
      <BoardColumns
        secs={secs}
        notes={list}
        onDelete={(id) => void rt(base, 'DELETE', roomPath(pin, 'b', id)).then(notes.refresh)}
        onMove={(id, s) =>
          void rt(base, 'PATCH', roomPath(pin, 'b', id), { s }).then(notes.refresh)
        }
      />
      <div className="edu-row center">
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv('doska-' + pin + '.csv', [
              [
                L('Bo‘lim', 'Column', 'Колонка'),
                L('G‘oya', 'Idea', 'Идея'),
                L('Muallif', 'Author', 'Автор'),
                L('Ovoz', 'Votes', 'Голоса'),
              ],
              ...list.map(([, n]) => [
                secs.find((s) => s.id === n.s)?.t || '',
                n.t,
                n.n || '',
                Object.keys(n.up || {}).length,
              ]),
            ])
          }
        >
          📊 Excel
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            printBoard(
              st.data?.q || '',
              secs,
              list.map(([, n]) => n),
            )
          }
        >
          🖨 PDF
        </Button>
      </div>
    </HostFrame>
  );
}
export function printBoard(
  title: string,
  secs: BoardSection[],
  notes: { t: string; s: string; n?: string; up?: Record<string, number> }[],
) {
  printHtml(
    title,
    '<h1>' +
      escHtml(title) +
      '</h1>' +
      secs
        .map(
          (s) =>
            '<h2>' +
            escHtml(s.t) +
            '</h2><ul>' +
            notes
              .filter((n) => n.s === s.id)
              .sort((a, b) => Object.keys(b.up || {}).length - Object.keys(a.up || {}).length)
              .map(
                (n) =>
                  '<li>' +
                  escHtml(n.t) +
                  (n.n ? ' <span class="muted">— ' + escHtml(n.n) + '</span>' : '') +
                  (Object.keys(n.up || {}).length
                    ? ' (👍 ' + Object.keys(n.up || {}).length + ')'
                    : '') +
                  '</li>',
              )
              .join('') +
            '</ul>',
        )
        .join(''),
  );
}
export function BoardColumns({
  secs,
  notes,
  onDelete,
  onMove,
  onVote,
  pid,
}: {
  secs: BoardSection[];
  notes: [string, Note][];
  onDelete?: (id: string) => void;
  onMove?: (id: string, s: string) => void;
  onVote?: (id: string, on: boolean) => void;
  pid?: string;
}) {
  const L = useL();
  return (
    <div className={'edu-board n' + secs.length}>
      {secs.map((s) => (
        <section
          key={s.id}
          className={'edu-board-col tone-' + s.c}
          onDragOver={(e) => onMove && e.preventDefault()}
          onDrop={(e) => {
            const id = e.dataTransfer.getData('text/note');
            if (id && onMove) onMove(id, s.id);
          }}
        >
          <h3>{s.t}</h3>
          {s.hint && <small className="edu-hint">{s.hint}</small>}
          <ul>
            {notes
              .filter(([, n]) => n.s === s.id)
              .sort(
                ([, a], [, b]) =>
                  Object.keys(b.up || {}).length - Object.keys(a.up || {}).length ||
                  (a.at || 0) - (b.at || 0),
              )
              .map(([id, n]) => {
                const votes = Object.keys(n.up || {}).length,
                  mine = !!(pid && n.up?.[pid]);
                return (
                  <li
                    key={id}
                    className="edu-note"
                    draggable={!!onMove}
                    onDragStart={(e) => e.dataTransfer.setData('text/note', id)}
                  >
                    <p>{n.t}</p>
                    <small>{n.n || ''}</small>
                    <span className="edu-note-tools">
                      {onVote ? (
                        <button
                          type="button"
                          className={mine ? 'is-on' : ''}
                          aria-pressed={mine}
                          onClick={() => onVote(id, !mine)}
                        >
                          👍 {votes}
                        </button>
                      ) : (
                        votes > 0 && <b>👍 {votes}</b>
                      )}
                      {onMove && secs.length > 1 && (
                        <select
                          aria-label={L('Bo‘limga o‘tkazish', 'Move', 'Переместить')}
                          value={n.s}
                          onChange={(e) => onMove(id, e.target.value)}
                        >
                          {secs.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.t.slice(0, 18)}
                            </option>
                          ))}
                        </select>
                      )}
                      {onDelete && (
                        <button
                          type="button"
                          aria-label={L('O‘chirish', 'Delete', 'Удалить')}
                          onClick={() => onDelete(id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
export function PlayBoard({ pin, pid, name }: { pin: string; pid: string; name: string }) {
  const L = useL();
  const base = useBase();
  const st = usePoll<{ q: string; secs: BoardSection[]; ph: string }>(
    base,
    roomPath(pin, 'st'),
    3000,
  );
  const notes = usePoll<Record<string, Note>>(base, roomPath(pin, 'b'), 2500);
  const [t, setT] = useState('');
  const [s, setS] = useState('');
  const secs = st.data?.secs || [];
  useEffect(() => {
    if (!s && secs[0]) setS(secs[0].id);
  }, [secs, s]);
  if (!st.loaded) return <Waiting />;
  const ph = st.data?.ph || 'collect';
  const list = Object.entries(notes.data || {}).filter(([, n]) => n?.t);
  const myVotes = list.filter(([, n]) => n.up?.[pid]).length;
  return (
    <div className="edu-play">
      <h2 className="edu-play-q">{st.data?.q}</h2>
      {ph === 'collect' && (
        <form
          className="edu-form"
          onSubmit={async (e) => {
            e.preventDefault();
            const v = t.trim().slice(0, 200);
            if (!v) return;
            setT('');
            await rt(base, 'PUT', roomPath(pin, 'b', 'n' + uid(8)), {
              t: v,
              s: s || secs[0]?.id || 'g',
              n: name,
              pid,
              at: SV,
            }).catch(() => setT(v));
            notes.refresh();
          }}
        >
          {secs.length > 1 && (
            <select
              className="input"
              value={s}
              onChange={(e) => setS(e.target.value)}
              aria-label={L('Bo‘lim', 'Column', 'Колонка')}
            >
              {secs.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.t}
                </option>
              ))}
            </select>
          )}
          <textarea
            className="input"
            rows={2}
            maxLength={200}
            value={t}
            onChange={(e) => setT(e.target.value)}
            placeholder={L('Fikringiz…', 'Your idea…', 'Ваша идея…')}
          />
          <Button disabled={!t.trim()}>
            {L('Stiker qo‘shish', 'Add a note', 'Добавить стикер')}
          </Button>
        </form>
      )}
      {ph === 'vote' && (
        <p className="edu-hint">
          🗳{' '}
          {L(
            'Eng yaxshi g‘oyalarga ovoz bering (3 tagacha)',
            'Vote for the best ideas (up to 3)',
            'Голосуйте за лучшие идеи (до 3)',
          )}{' '}
          — {myVotes}/3
        </p>
      )}
      {ph === 'closed' && (
        <p className="edu-hint">🔒 {L('Doska yopildi', 'The board is closed', 'Доска закрыта')}</p>
      )}
      <BoardColumns
        secs={secs}
        notes={list}
        pid={pid}
        onVote={
          ph === 'vote'
            ? (id, on) =>
                on && myVotes >= 3
                  ? undefined
                  : void rt(
                      base,
                      on ? 'PUT' : 'DELETE',
                      roomPath(pin, 'b', id, 'up', pid),
                      on ? 1 : undefined,
                    ).then(notes.refresh)
            : undefined
        }
        onDelete={
          ph === 'collect'
            ? (id) =>
                list.find(([k, n]) => k === id && n.pid === pid) &&
                void rt(base, 'DELETE', roomPath(pin, 'b', id)).then(notes.refresh)
            : undefined
        }
      />
    </div>
  );
}

/* ======================= 🚪 37. Exit ticket ======================= */
const EXIT_Q = [
  'Bugun nimani o‘rgandingiz?',
  'Qaysi mavzu tushunarsiz bo‘lib qoldi?',
  'O‘rgangan bilimingizni qayerda qo‘llaysiz?',
];
export function ExitSetup({ me }: { me: ArenaMe | null }) {
  const L = useL();
  const { open, busy } = useOpenRoom(me);
  const [topic, setTopic] = useState('');
  const [qs, setQs] = useState(EXIT_Q.join('\n'));
  const [anon, setAnon] = useState(true);
  return (
    <div className="edu-setup panel">
      <label className="edu-field">
        {L('Dars mavzusi', 'Lesson topic', 'Тема урока')}
        <input
          className="input"
          value={topic}
          maxLength={120}
          placeholder="11-mavzu: Mahsulot narxini shakllantirish"
          onChange={(e) => setTopic(e.target.value)}
        />
      </label>
      <label className="edu-field">
        {L(
          'Savollar (har qatorda bittasi; «Qanchalik tushundingiz? 1–5» o‘zi qo‘shiladi)',
          'Questions (one per line; “How well did you understand? 1–5” is added)',
          'Вопросы (по одному в строке; шкала 1–5 добавится)',
        )}
        <textarea className="input" rows={4} value={qs} onChange={(e) => setQs(e.target.value)} />
      </label>
      <label className="edu-check">
        <input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />{' '}
        {L('Anonim', 'Anonymous', 'Анонимно')}
      </label>
      <Button
        disabled={topic.trim().length < 3 || busy}
        onClick={() =>
          void open(
            'exit',
            '🚪 ' + topic.trim(),
            { topic: topic.trim() },
            { anon },
            {
              topic: topic.trim(),
              qs: qs
                .split('\n')
                .map((x) => x.trim())
                .filter(Boolean)
                .slice(0, 5),
              open: true,
            },
          )
        }
      >
        <Play size={16} /> {L('Xona ochish', 'Open a room', 'Открыть комнату')}
      </Button>
    </div>
  );
}
type ExitAns = { u?: number; a?: string[]; n?: string };
export function HostExit({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const L = useL();
  const base = useBase();
  const setup = useMemo(() => hostLoad<{ setup: { topic: string } }>(pin)?.setup, [pin]);
  const st = usePoll<{ topic: string; qs: string[]; open: boolean }>(
    base,
    roomPath(pin, 'st'),
    5000,
  );
  const ans = usePoll<Record<string, ExitAns>>(base, roomPath(pin, 'x'), 2500);
  if (!setup) return <NotHost pin={pin} />;
  const rows = Object.values(ans.data || {}).filter((x) => x && typeof x.u === 'number');
  const dist = [1, 2, 3, 4, 5].map((v) => rows.filter((r) => r.u === v).length);
  const avg = rows.length ? rows.reduce((a, r) => a + (r.u || 0), 0) / rows.length : 0;
  const qs = st.data?.qs || [];
  return (
    <HostFrame pin={pin} me={me} title={'🚪 ' + setup.topic} kind="exit">
      <div className="edu-exit-sum">
        <div>
          <b>{rows.length}</b>
          <small>{L('javob', 'answers', 'ответов')}</small>
        </div>
        <div>
          <b>{avg ? avg.toFixed(1) : '—'}</b>
          <small>{L('tushunish (1–5)', 'understanding (1–5)', 'понимание (1–5)')}</small>
        </div>
        <div>
          <b>
            {rows.length
              ? Math.round((100 * rows.filter((r) => (r.u || 0) <= 2).length) / rows.length) + '%'
              : '—'}
          </b>
          <small>{L('qiynalganlar', 'struggling', 'испытывают трудности')}</small>
        </div>
      </div>
      <Bars opts={['1 😟', '2', '3', '4', '5 🤩']} counts={dist} />
      {qs.map((q, k) => (
        <details key={k} className="edu-exit-q" open={k === 1}>
          <summary>
            {q} ({rows.filter((r) => r.a?.[k]).length})
          </summary>
          <ul className="edu-open-list">
            {rows
              .filter((r) => r.a?.[k])
              .map((r, j) => (
                <li key={j}>
                  {r.a![k]}
                  {r.n && <small> — {r.n}</small>}
                </li>
              ))}
          </ul>
        </details>
      ))}
      <div className="edu-row center">
        <Button
          variant="outline"
          onClick={() =>
            void rt(base, 'PATCH', roomPath(pin, 'st'), { open: !(st.data?.open ?? true) }).then(
              st.refresh,
            )
          }
        >
          {st.data?.open === false
            ? '🔓 ' + L('Ochish', 'Open', 'Открыть')
            : '🔒 ' + L('Qabulni yopish', 'Stop answers', 'Закрыть приём')}
        </Button>
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv('exit-ticket-' + pin + '.csv', [
              [L('Ism', 'Name', 'Имя'), L('Tushunish', 'Understanding', 'Понимание'), ...qs],
              ...rows.map((r) => [r.n || '', r.u || '', ...qs.map((_, k) => r.a?.[k] || '')]),
            ])
          }
        >
          📊 Excel
        </Button>
      </div>
    </HostFrame>
  );
}
export function PlayExit({
  pin,
  pid,
  name,
  anon,
}: {
  pin: string;
  pid: string;
  name: string;
  anon?: boolean;
}) {
  const L = useL();
  const base = useBase();
  const st = usePoll<{ topic: string; qs: string[]; open: boolean }>(
    base,
    roomPath(pin, 'st'),
    5000,
  );
  const [u, setU] = useState(0);
  const [a, setA] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  if (!st.loaded) return <Waiting />;
  if (done)
    return (
      <Done
        text={L(
          'Rahmat! Javobingiz o‘qituvchiga yetdi.',
          'Thanks! Your answers reached the teacher.',
          'Спасибо! Ответы отправлены.',
        )}
      />
    );
  if (st.data?.open === false)
    return <Done icon="🔒" text={L('Qabul yopilgan', 'Closed', 'Закрыто')} />;
  const qs = st.data?.qs || [];
  return (
    <form
      className="edu-play edu-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!u) return;
        await rt(base, 'PUT', roomPath(pin, 'x', pid), {
          u,
          a: qs.map((_, k) => (a[k] || '').trim().slice(0, 300)),
          ...(anon ? {} : { n: name }),
        });
        setDone(true);
      }}
    >
      <h2 className="edu-play-q">{st.data?.topic}</h2>
      <p>
        {L(
          'Mavzuni qanchalik yaxshi tushundingiz?',
          'How well did you understand the topic?',
          'Насколько вы поняли тему?',
        )}
      </p>
      <div className="edu-scale">
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            type="button"
            className={u === v ? 'is-on' : ''}
            aria-pressed={u === v}
            onClick={() => setU(v)}
          >
            {['😟', '🙁', '😐', '🙂', '🤩'][v - 1]}
            <small>{v}</small>
          </button>
        ))}
      </div>
      {qs.map((q, k) => (
        <label key={k} className="edu-field">
          {q}
          <textarea
            className="input"
            rows={2}
            maxLength={300}
            value={a[k] || ''}
            onChange={(e) => setA(Object.assign([...a], { [k]: e.target.value }))}
          />
        </label>
      ))}
      <Button disabled={!u}>{L('Yuborish', 'Send', 'Отправить')}</Button>
    </form>
  );
}

/* ======================= ⏱️ 39. Taymer (yakka va sinxron) ======================= */
type TimerMode = 'down' | 'up' | 'pomo' | 'interval';
type TimerState = {
  mode: TimerMode;
  dur: number;
  brk: number;
  rounds: number;
  run: boolean;
  at?: number;
  acc: number;
  label?: string;
};
function beep() {
  try {
    const C =
      (
        window as unknown as {
          AudioContext: typeof AudioContext;
          webkitAudioContext?: typeof AudioContext;
        }
      ).AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new C();
    [0, 0.35, 0.7].forEach((t) => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.25, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.3);
      o.start(ctx.currentTime + t);
      o.stop(ctx.currentTime + t + 0.32);
    });
  } catch {}
}
/** Taymer holatidan hozirgi ko'rinish: qolgan/o'tgan vaqt, bosqich (ish/tanaffus), tugaganmi. */
export function timerView(s: TimerState, now: number) {
  const el = s.acc + (s.run && s.at ? now - s.at : 0);
  if (s.mode === 'up') return { ms: el, total: 0, phase: '', done: false };
  if (s.mode === 'down')
    return { ms: Math.max(0, s.dur - el), total: s.dur, phase: '', done: el >= s.dur };
  const cyc = s.dur + s.brk;
  const k = Math.floor(el / cyc);
  if (k >= s.rounds) return { ms: 0, total: s.dur, phase: 'end', done: true };
  const inCyc = el - k * cyc;
  return inCyc < s.dur
    ? { ms: s.dur - inCyc, total: s.dur, phase: 'work:' + (k + 1), done: false }
    : { ms: cyc - inCyc, total: s.brk, phase: 'break:' + (k + 1), done: false };
}
export function TimerTool({ me }: { me: ArenaMe | null }) {
  const L = useL();
  const { open, busy } = useOpenRoom(me);
  const [s, setS] = useState<TimerState>({
    mode: 'down',
    dur: 5 * 60000,
    brk: 5 * 60000,
    rounds: 4,
    run: false,
    acc: 0,
  });
  return (
    <div>
      <TimerFace s={s} setS={setS} />
      <div className="edu-row center">
        <Button
          variant="outline"
          disabled={busy}
          onClick={() =>
            void open(
              'timer',
              '⏱️ ' + L('Taymer', 'Timer', 'Таймер'),
              { s },
              { anon: true },
              { ...s, run: false, acc: 0 },
            )
          }
        >
          📱{' '}
          {L(
            'Qatnashchilar telefonida ham ko‘rsatish (PIN)',
            'Show on participants’ phones too (PIN)',
            'Показать на телефонах (PIN)',
          )}
        </Button>
      </div>
    </div>
  );
}
function TimerFace({
  s,
  setS,
  now: nowProp,
  readOnly,
}: {
  s: TimerState;
  setS?: (s: TimerState) => void;
  now?: () => number;
  readOnly?: boolean;
}) {
  const L = useL();
  const box = useRef<HTMLDivElement>(null);
  const clock = nowProp || Date.now;
  const [now, setNow] = useState(() => clock());
  const rang = useRef(false);
  useEffect(() => {
    const t = setInterval(() => setNow(clock()), 200);
    return () => clearInterval(t);
  }, [clock]);
  const v = timerView(s, now);
  useEffect(() => {
    if (v.done && s.run && !rang.current) {
      rang.current = true;
      beep();
    }
    if (!v.done) rang.current = false;
  }, [v.done, s.run]);
  const pct = v.total ? 1 - v.ms / v.total : 0;
  const set = (p: Partial<TimerState>) => setS?.({ ...s, ...p });
  const startStop = () =>
    s.run
      ? set({ run: false, acc: s.acc + (now - (s.at || now)), at: undefined })
      : set({ run: true, at: clock() });
  const presets: [TimerMode, string, Partial<TimerState>][] = [
    ['down', L('Ortga sanash', 'Countdown', 'Обратный отсчёт'), { dur: 5 * 60000 }],
    ['up', L('Sekundomer', 'Stopwatch', 'Секундомер'), {}],
    ['pomo', 'Pomodoro 25/5', { dur: 25 * 60000, brk: 5 * 60000, rounds: 4 }],
    ['interval', L('Interval', 'Intervals', 'Интервалы'), { dur: 60000, brk: 20000, rounds: 8 }],
  ];
  const phase = v.phase.startsWith('work')
    ? '💼 ' + L('Ish', 'Work', 'Работа') + ' ' + v.phase.split(':')[1]
    : v.phase.startsWith('break')
      ? '☕ ' + L('Tanaffus', 'Break', 'Перерыв')
      : v.phase === 'end'
        ? '🏁'
        : '';
  return (
    <div ref={box} className={'edu-timer' + (v.done && s.mode !== 'up' ? ' is-done' : '')}>
      {!readOnly && (
        <div className="edu-tabs">
          {presets.map(([m, label, p]) => (
            <button
              key={m}
              type="button"
              className={s.mode === m ? 'is-on' : ''}
              onClick={() => setS?.({ ...s, ...p, mode: m, run: false, acc: 0, at: undefined })}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div className="edu-timer-ring" style={{ ['--p' as string]: String(pct) }}>
        <div>
          {phase && <small>{phase}</small>}
          <b>{fmtTime(v.ms)}</b>
          {s.label && <small>{s.label}</small>}
        </div>
      </div>
      {!readOnly && (
        <>
          {(s.mode === 'down' || s.mode === 'pomo' || s.mode === 'interval') && !s.run && (
            <div className="edu-row center">
              <label className="edu-inline">
                {s.mode === 'down'
                  ? L('Daqiqa', 'Minutes', 'Минуты')
                  : L('Ish (daq.)', 'Work (min)', 'Работа (мин)')}
                <input
                  className="input"
                  type="number"
                  min={0.25}
                  max={180}
                  step={0.25}
                  value={s.dur / 60000}
                  onChange={(e) => set({ dur: Math.max(15000, +e.target.value * 60000), acc: 0 })}
                />
              </label>
              {s.mode !== 'down' && (
                <>
                  <label className="edu-inline">
                    {L('Tanaffus (daq.)', 'Break (min)', 'Перерыв (мин)')}
                    <input
                      className="input"
                      type="number"
                      min={0.25}
                      max={60}
                      step={0.25}
                      value={s.brk / 60000}
                      onChange={(e) =>
                        set({ brk: Math.max(5000, +e.target.value * 60000), acc: 0 })
                      }
                    />
                  </label>
                  <label className="edu-inline">
                    {L('Raund', 'Rounds', 'Раунды')}
                    <input
                      className="input"
                      type="number"
                      min={1}
                      max={20}
                      value={s.rounds}
                      onChange={(e) =>
                        set({ rounds: Math.max(1, Math.min(20, +e.target.value)), acc: 0 })
                      }
                    />
                  </label>
                </>
              )}
              {s.mode === 'down' &&
                [1, 3, 5, 10, 15, 20].map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant="outline"
                    onClick={() => set({ dur: m * 60000, acc: 0 })}
                  >
                    {m}′
                  </Button>
                ))}
            </div>
          )}
          <div className="edu-row center">
            <Button size="lg" onClick={startStop}>
              {s.run ? '⏸ ' + L('Pauza', 'Pause', 'Пауза') : '▶ ' + L('Boshlash', 'Start', 'Старт')}
            </Button>
            <Button
              size="lg"
              variant="outline"
              onClick={() => set({ run: false, acc: 0, at: undefined })}
            >
              ↺ {L('Qayta', 'Reset', 'Сброс')}
            </Button>
            {s.mode === 'down' && (
              <Button size="lg" variant="outline" onClick={() => set({ dur: s.dur + 60000 })}>
                +1′
              </Button>
            )}
            <Button size="lg" variant="outline" onClick={() => fullscreen(box.current)}>
              <Maximize2 size={16} />
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
export function HostTimer({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const base = useBase();
  const setup = useMemo(() => hostLoad<{ setup: { s: TimerState } }>(pin)?.setup, [pin]);
  const st = usePoll<TimerState>(base, roomPath(pin, 'st'), 5000);
  const skew = useRef(0);
  const [local, setLocal] = useState<TimerState | null>(null);
  useEffect(() => {
    if (!local && st.data) setLocal(st.data);
  }, [st.data, local]);
  if (!setup) return <NotHost pin={pin} />;
  const s = local || setup.s;
  const clock = () => Date.now() + skew.current;
  return (
    <HostFrame pin={pin} me={me} title="⏱️ Taymer" kind="timer">
      <TimerFace
        s={s}
        now={clock}
        setS={async (next) => {
          setLocal(next);
          // boshlash vaqti — server vaqti bilan (telefonlarda ham aynan bir xil)
          const body = { ...next, at: next.run ? SV : null };
          const { v, skew: k } = await putWithClock<TimerState>(
            base,
            roomPath(pin, 'st'),
            body,
          ).catch(() => ({ v: null, skew: skew.current }));
          skew.current = k;
          if (v) setLocal(v);
        }}
      />
    </HostFrame>
  );
}
export function PlayTimer({ pin, skew }: { pin: string; skew: number }) {
  const base = useBase();
  const st = usePoll<TimerState>(base, roomPath(pin, 'st'), 1500);
  if (!st.data) return <Waiting />;
  return <TimerFace s={st.data} readOnly now={() => Date.now() + skew} />;
}

/* ======================= 🤝 40. O'zaro baholash ======================= */
type PeerSetup = { task: string; crit: { t: string; m: number }[]; k: number };
type Work = { t: string; n: string };
type Grade = { s: number[]; c?: string };
export function PeerSetupForm({ me }: { me: ArenaMe | null }) {
  const L = useL();
  const { open, busy } = useOpenRoom(me);
  const [task, setTask] = useState('');
  const [crit, setCrit] = useState(
    'G‘oyaning yangiligi | 5\nHisob-kitoblar to‘g‘riligi | 5\nTaqdimot sifati | 5',
  );
  const [k, setK] = useState(2);
  const parsed = crit
    .split('\n')
    .map((l) => l.split('|'))
    .filter((p) => p[0]?.trim())
    .map((p) => ({
      t: p[0].trim().slice(0, 80),
      m: Math.max(1, Math.min(100, Math.round(+p[1] || 5))),
    }))
    .slice(0, 8);
  return (
    <div className="edu-setup panel">
      <label className="edu-field">
        {L('Topshiriq', 'Task', 'Задание')}
        <textarea
          className="input"
          rows={2}
          value={task}
          maxLength={300}
          placeholder="Biznes g‘oyangizni 5 gapda yozing va narxini asoslang"
          onChange={(e) => setTask(e.target.value)}
        />
      </label>
      <label className="edu-field">
        {L(
          'Mezonlar: «nomi | maksimal ball» (har qatorda)',
          'Criteria: “name | max points” per line',
          'Критерии: «название | макс. балл»',
        )}
        <textarea
          className="input"
          rows={4}
          value={crit}
          onChange={(e) => setCrit(e.target.value)}
        />
      </label>
      <label className="edu-field">
        {L('Har ishni nechta qatnashchi baholaydi', 'Reviewers per work', 'Сколько рецензентов')}
        <select className="input" value={k} onChange={(e) => setK(+e.target.value)}>
          {[1, 2, 3].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <Button
        disabled={task.trim().length < 5 || !parsed.length || busy}
        onClick={() =>
          void open(
            'peer',
            '🤝 ' + task.trim().slice(0, 60),
            { task: task.trim(), crit: parsed, k } satisfies PeerSetup,
            {},
            { ph: 'submit', task: task.trim(), crit: parsed },
          )
        }
      >
        <Play size={16} /> {L('Xona ochish', 'Open a room', 'Открыть комнату')}
      </Button>
    </div>
  );
}
/** Har bir ishga k ta tasodifiy baholovchi (o'zinikini emas), yuklama teng taqsimlanadi. */
export function assignReviewers(authors: string[], k: number, rnd: () => number = Math.random) {
  const out: Record<string, string[]> = {};
  if (authors.length < 2) return out;
  const kk = Math.min(k, authors.length - 1);
  const order = shuffle(authors, rnd);
  order.forEach((a, i) => {
    for (let j = 1; j <= kk; j++) {
      const r = order[(i + j) % order.length];
      (out[r] ||= []).push(a);
    }
  });
  return out;
}
export function HostPeer({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const L = useL();
  const base = useBase();
  const setup = useMemo(() => hostLoad<{ setup: PeerSetup }>(pin)?.setup, [pin]);
  const st = usePoll<{ ph: string; as?: Record<string, string[]> }>(
    base,
    roomPath(pin, 'st'),
    4000,
  );
  const works = usePoll<Record<string, Work>>(base, roomPath(pin, 'w'), 2500);
  const grades = usePoll<Record<string, Record<string, Grade>>>(base, roomPath(pin, 'g'), 3000);
  const [fin, setFin] = useState<Record<string, number>>({});
  if (!setup) return <NotHost pin={pin} />;
  const ws = works.data || {};
  const max = setup.crit.reduce((a, c) => a + c.m, 0);
  const ph = st.data?.ph || 'submit';
  const rows = Object.entries(ws).map(([a, w]) => {
    const gs = Object.values(grades.data?.[a] || {});
    const totals = gs.map((g) => (g.s || []).reduce((x, y) => x + (+y || 0), 0));
    const avg = totals.length ? totals.reduce((x, y) => x + y, 0) / totals.length : 0;
    const spread = totals.length > 1 ? Math.max(...totals) - Math.min(...totals) : 0;
    return {
      a,
      w,
      n: totals.length,
      avg,
      spread,
      comments: gs.map((g) => g.c).filter(Boolean) as string[],
    };
  });
  return (
    <HostFrame pin={pin} me={me} title={'🤝 ' + setup.task.slice(0, 60)} kind="peer">
      <p className="edu-play-q">{setup.task}</p>
      <div className="edu-row center">
        <span className="edu-hint">
          📝 {Object.keys(ws).length} {L('ta ish', 'works', 'работ')}
        </span>
        {ph === 'submit' && (
          <Button
            disabled={Object.keys(ws).length < 2}
            onClick={() =>
              void rt(base, 'PUT', roomPath(pin, 'st'), {
                ph: 'review',
                task: setup.task,
                crit: setup.crit,
                as: assignReviewers(Object.keys(ws), setup.k),
              }).then(st.refresh)
            }
          >
            🔀{' '}
            {L(
              'Ishlarni taqsimlash va baholashni boshlash',
              'Distribute and start reviewing',
              'Распределить и начать оценку',
            )}
          </Button>
        )}
        {ph === 'review' && (
          <Button
            variant="outline"
            onClick={() =>
              void rt(base, 'PATCH', roomPath(pin, 'st'), { ph: 'done' }).then(st.refresh)
            }
          >
            🔒 {L('Baholashni yakunlash', 'Finish reviewing', 'Завершить оценку')}
          </Button>
        )}
      </div>
      <table className="edu-table">
        <thead>
          <tr>
            <th>{L('Muallif', 'Author', 'Автор')}</th>
            <th>{L('Ish', 'Work', 'Работа')}</th>
            <th>{L('Baholar', 'Reviews', 'Оценок')}</th>
            <th>{L('O‘rtacha', 'Average', 'Среднее')}</th>
            <th>{L('Yakuniy (o‘qituvchi)', 'Final (teacher)', 'Итог (преподаватель)')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.a} className={r.spread > max * 0.3 ? 'is-warn' : ''}>
              <td>{r.w.n}</td>
              <td>
                {r.w.t.slice(0, 160)}
                {r.comments.length > 0 && (
                  <small className="edu-hint"> 💬 {r.comments.join(' · ').slice(0, 200)}</small>
                )}
              </td>
              <td>{r.n}</td>
              <td>
                {r.n ? r.avg.toFixed(1) : '—'} / {max}
                {r.spread > max * 0.3 && (
                  <small
                    title={L(
                      'Baholar keskin farq qiladi',
                      'Reviews differ a lot',
                      'Оценки сильно расходятся',
                    )}
                  >
                    {' '}
                    ⚠️
                  </small>
                )}
              </td>
              <td>
                <input
                  className="input"
                  type="number"
                  min={0}
                  max={max}
                  value={fin[r.a] ?? (r.n ? Math.round(r.avg) : '')}
                  onChange={(e) => setFin({ ...fin, [r.a]: +e.target.value })}
                  style={{ width: 80 }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="edu-row center">
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv('ozaro-baholash-' + pin + '.csv', [
              [
                L('Muallif', 'Author', 'Автор'),
                L('Ish', 'Work', 'Работа'),
                L('Baholar soni', 'Reviews', 'Оценок'),
                L('O‘rtacha', 'Average', 'Среднее'),
                L('Yakuniy', 'Final', 'Итог'),
                L('Izohlar', 'Comments', 'Комментарии'),
              ],
              ...rows.map((r) => [
                r.w.n,
                r.w.t,
                r.n,
                r.avg.toFixed(1),
                fin[r.a] ?? Math.round(r.avg),
                r.comments.join(' | '),
              ]),
            ])
          }
        >
          📊 Excel
        </Button>
      </div>
    </HostFrame>
  );
}
export function PlayPeer({ pin, pid, name }: { pin: string; pid: string; name: string }) {
  const L = useL();
  const base = useBase();
  const st = usePoll<{
    ph: string;
    task: string;
    crit: { t: string; m: number }[];
    as?: Record<string, string[]>;
  }>(base, roomPath(pin, 'st'), 3000);
  const [text, setText] = useState('');
  const [mine, setMine] = useState(false);
  const [works, setWorks] = useState<Record<string, Work>>({});
  const [g, setG] = useState<Record<string, Grade>>({});
  const [done, setDone] = useState<Record<string, boolean>>({});
  const ph = st.data?.ph || 'submit';
  const todo = st.data?.as?.[pid] || [];
  useEffect(() => {
    if (ph !== 'review' || !todo.length) return;
    void Promise.all(
      todo.map((a) => rt<Work>(base, 'GET', roomPath(pin, 'w', a)).then((w) => [a, w] as const)),
    ).then((xs) => setWorks(Object.fromEntries(xs.filter(([, w]) => w)) as Record<string, Work>));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ph, todo.join(',')]);
  if (!st.loaded) return <Waiting />;
  const crit = st.data?.crit || [];
  if (ph === 'submit')
    return mine ? (
      <Done
        text={L(
          'Ishingiz yuborildi. Baholash boshlanishini kuting.',
          'Work sent. Wait for reviewing to start.',
          'Работа отправлена. Ждите оценки.',
        )}
      />
    ) : (
      <form
        className="edu-play edu-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (text.trim().length < 3) return;
          await rt(base, 'PUT', roomPath(pin, 'w', pid), {
            t: text.trim().slice(0, 2000),
            n: name,
          });
          setMine(true);
        }}
      >
        <h2 className="edu-play-q">{st.data?.task}</h2>
        <textarea
          className="input"
          rows={6}
          maxLength={2000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={L(
            'Ishingiz matni yoki havolasi…',
            'Your work or a link…',
            'Ваша работа или ссылка…',
          )}
        />
        <Button disabled={text.trim().length < 3}>{L('Yuborish', 'Send', 'Отправить')}</Button>
      </form>
    );
  if (ph === 'review')
    return (
      <div className="edu-play">
        <h2 className="edu-play-q">
          {L(
            'Kursdoshlaringiz ishini baholang',
            'Review your classmates’ work',
            'Оцените работы однокурсников',
          )}
        </h2>
        {!todo.length && (
          <p className="edu-hint">
            {L(
              'Sizga ish tushmadi (ish yubormagansiz).',
              'No work was assigned to you.',
              'Вам не досталось работ.',
            )}
          </p>
        )}
        {todo.map((a, idx) =>
          done[a] ? (
            <p key={a} className="success-text">
              ✅ {L('Ish', 'Work', 'Работа')} {idx + 1} {L('baholandi', 'reviewed', 'оценена')}
            </p>
          ) : (
            <form
              key={a}
              className="panel edu-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const gr = g[a] || { s: crit.map(() => 0) };
                await rt(base, 'PUT', roomPath(pin, 'g', a, pid), {
                  s: crit.map((c, k) => Math.max(0, Math.min(c.m, +(gr.s[k] || 0)))),
                  c: (gr.c || '').slice(0, 300),
                });
                setDone({ ...done, [a]: true });
              }}
            >
              <b>
                {L('Ish', 'Work', 'Работа')} {idx + 1} ({L('anonim', 'anonymous', 'анонимно')})
              </b>
              <p className="edu-work">{works[a]?.t || '…'}</p>
              {crit.map((c, k) => (
                <label key={k} className="edu-inline">
                  {c.t} (0–{c.m})
                  <input
                    className="input"
                    type="number"
                    min={0}
                    max={c.m}
                    value={g[a]?.s[k] ?? ''}
                    onChange={(e) =>
                      setG({
                        ...g,
                        [a]: {
                          ...(g[a] || { s: crit.map(() => 0) }),
                          s: Object.assign([...(g[a]?.s || crit.map(() => 0))], {
                            [k]: +e.target.value,
                          }),
                        },
                      })
                    }
                  />
                </label>
              ))}
              <textarea
                className="input"
                rows={2}
                maxLength={300}
                placeholder={L('Izoh (ixtiyoriy)', 'Comment (optional)', 'Комментарий')}
                value={g[a]?.c || ''}
                onChange={(e) =>
                  setG({ ...g, [a]: { ...(g[a] || { s: crit.map(() => 0) }), c: e.target.value } })
                }
              />
              <Button>{L('Bahoni yuborish', 'Send review', 'Отправить оценку')}</Button>
            </form>
          ),
        )}
      </div>
    );
  return (
    <Done icon="🔒" text={L('Baholash yakunlandi', 'Reviewing is over', 'Оценка завершена')} />
  );
}
