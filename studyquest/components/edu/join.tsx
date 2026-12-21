'use client';
import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../provider';
import { navigate } from '../dashboard';
import { Button } from '../ui/button';
import { rt, type ArenaMe } from '../arena-online';
import {
  hostLoad,
  playerId,
  putWithClock,
  roomPath,
  useBase,
  SV,
  PIN_RE,
  type RoomMeta,
} from './room';
import { useL } from './ui';
import { oldGamesOpen } from '@/lib/arena/closed';
import { HostQuiz, PlayQuiz, TEAM_NAMES } from './live-quiz';
import {
  HostBoard,
  HostCloud,
  HostExit,
  HostPeer,
  HostPoll,
  HostQA,
  HostTimer,
  PlayBoard,
  PlayCloud,
  PlayExit,
  PlayPeer,
  PlayPoll,
  PlayQA,
  PlayTimer,
} from './live-tools';
import { Whiteboard } from './whiteboard';

/* 🔑 PIN bilan jonli xonaga kirish (hisob shart emas): ism (anonim xonada — so'ralmaydi), jamoa tanlash,
   so'ng xona turiga qarab ishtirokchi ekrani. Sahifa yangilansa — o'sha o'yinchi bo'lib davom etadi. */

const KIND_ICON: Record<string, string> = {
  quiz: '⚡',
  poll: '📊',
  cloud: '☁️',
  qa: '🙋',
  board: '💡',
  exit: '🚪',
  timer: '⏱️',
  peer: '🤝',
  whiteboard: '🖊️',
};

export function JoinRoom({ pin, me }: { pin: string; me: ArenaMe | null }) {
  const { data, legacy } = useApp();
  const L = useL();
  const base = useBase();
  const [meta, setMeta] = useState<RoomMeta | null | undefined>(undefined);
  const [name, setName] = useState('');
  const [team, setTeam] = useState(0);
  const [joined, setJoined] = useState<{ pid: string; n: string; skew: number } | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const isHost = typeof window !== 'undefined' && !!hostLoad(pin);
  useEffect(() => {
    const n = me
      ? (me.name + ' ' + me.surname).trim()
      : data?.user?.name || [legacy?.name, legacy?.surname].filter(Boolean).join(' ');
    if (n && !name) setName(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, data?.user?.name, legacy?.name]);
  useEffect(() => {
    if (!base || !PIN_RE.test(pin)) return;
    let live = true;
    rt<RoomMeta>(base, 'GET', roomPath(pin, 'meta'))
      .then((m) => live && setMeta(m))
      .catch(
        () =>
          live &&
          setErr(L('Ulanib bo‘lmadi — internetni tekshiring', 'Could not connect', 'Нет связи')),
      );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, pin]);
  // avval kirgan bo'lsa — qayta kiritish so'ralmaydi
  useEffect(() => {
    if (!meta || joined) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem('sq-edu-j-' + pin) || 'null');
      if (saved?.n) void join(saved.n, saved.tm || 0);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta]);
  async function join(n: string, tm: number) {
    if (!meta || busy) return;
    setBusy(true);
    setErr('');
    try {
      const pid = playerId(pin);
      const nm = meta.anon ? '' : n.replace(/\s+/g, ' ').trim().slice(0, 40);
      const { skew } = await putWithClock<{ at?: number }>(base, roomPath(pin, 'p', pid), {
        n: nm || L('Anonim', 'Anonymous', 'Аноним'),
        ...(meta.teams?.length ? { tm } : {}),
        at: SV,
      });
      try {
        sessionStorage.setItem('sq-edu-j-' + pin, JSON.stringify({ n: nm, tm }));
      } catch {}
      setJoined({ pid, n: nm, skew });
    } catch {
      setErr(
        L(
          'Kirib bo‘lmadi — qayta urinib ko‘ring',
          'Could not join — try again',
          'Не удалось войти',
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  const back = (
    <Button variant="ghost" onClick={() => navigate(oldGamesOpen() ? 'arena' : 'arena/vositalar')}>
      <ArrowLeft size={18} />{' '}
      {oldGamesOpen()
        ? L('O‘yin maydoni', 'Game arena', 'Игровая арена')
        : L('Dars vositalari', 'Class tools', 'Инструменты урока')}
    </Button>
  );
  if (!PIN_RE.test(pin) || meta === null || err)
    return (
      <div className="edu-joinbox panel">
        {back}
        <span className="edu-wait-ic" aria-hidden="true">
          🔎
        </span>
        <h2>
          {err ||
            L(
              'Bunday PIN-kodli o‘yin topilmadi',
              'No game with this PIN',
              'Игра с таким PIN не найдена',
            )}
        </h2>
        <p className="edu-hint">
          {L(
            'Raqamlarni tekshirib, qayta kiriting.',
            'Check the digits and try again.',
            'Проверьте цифры.',
          )}
        </p>
        <PinForm />
      </div>
    );
  if (meta === undefined) return <div className="skeleton h-40" />;
  // 🔒 09: eski PIN'li jonli test yopilgan — Arena'dagi yangi «Jonli test» ishlatiladi (lib/arena/closed.ts)
  if (meta.closed || (meta.k === 'quiz' && !oldGamesOpen()))
    return (
      <div className="edu-joinbox panel">
        {back}
        <span className="edu-wait-ic" aria-hidden="true">
          🏁
        </span>
        <h2>{L('Bu xona yopilgan', 'This room is closed', 'Комната закрыта')}</h2>
      </div>
    );
  if (!joined)
    return (
      <div className="edu-joinbox panel">
        {back}
        <span className="edu-wait-ic" aria-hidden="true">
          {KIND_ICON[meta.k] || '🎮'}
        </span>
        <h2>{meta.t}</h2>
        <p className="edu-hint">
          {L('Boshlovchi', 'Host', 'Ведущий')}: {meta.hn}
        </p>
        {isHost && (
          <Button variant="secondary" onClick={() => navigate('arena/h/' + meta.k + '/' + pin)}>
            🎤 {L('Boshqaruv paneliga qaytish', 'Back to the host panel', 'К панели ведущего')}
          </Button>
        )}
        <form
          className="edu-form"
          onSubmit={(e) => {
            e.preventDefault();
            void join(name, team);
          }}
        >
          {!meta.anon && (
            <input
              className="input"
              required
              minLength={2}
              maxLength={40}
              placeholder={L('Ismingiz', 'Your name', 'Ваше имя')}
              aria-label={L('Ismingiz', 'Your name', 'Ваше имя')}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          )}
          {!!meta.teams?.length && (
            <div className="edu-teams" role="radiogroup" aria-label={L('Jamoa', 'Team', 'Команда')}>
              {meta.teams.map((t, k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={team === k}
                  className={'team-' + k + (team === k ? ' is-on' : '')}
                  onClick={() => setTeam(k)}
                >
                  {t || TEAM_NAMES[k]}
                </button>
              ))}
            </div>
          )}
          <Button size="lg" disabled={busy || (!meta.anon && name.trim().length < 2)}>
            {busy ? '…' : L('Kirish', 'Join', 'Войти')}
          </Button>
          {meta.anon && (
            <p className="edu-hint">
              🕶{' '}
              {L(
                'Bu xona anonim — ismingiz ko‘rinmaydi.',
                'This room is anonymous.',
                'Комната анонимная.',
              )}
            </p>
          )}
        </form>
      </div>
    );
  const p = { pin, pid: joined.pid, name: joined.n };
  return (
    <div className="edu-joined">
      <div className="edu-joined-bar">
        {back}
        <b>{meta.t}</b>
        <span className="edu-pin-badge">PIN {pin}</span>
      </div>
      {meta.k === 'quiz' && <PlayQuiz pin={pin} pid={joined.pid} meta={meta} skew={joined.skew} />}
      {meta.k === 'poll' && <PlayPoll {...p} />}
      {meta.k === 'cloud' && <PlayCloud {...p} />}
      {meta.k === 'qa' && <PlayQA {...p} />}
      {meta.k === 'board' && <PlayBoard {...p} />}
      {meta.k === 'exit' && <PlayExit {...p} anon={meta.anon} />}
      {meta.k === 'timer' && <PlayTimer pin={pin} skew={joined.skew} />}
      {meta.k === 'peer' && <PlayPeer {...p} />}
      {meta.k === 'whiteboard' && <Whiteboard pin={pin} pid={joined.pid} name={joined.n} />}
    </div>
  );
}

export function PinForm() {
  const L = useL();
  const [pin, setPin] = useState('');
  return (
    <form
      className="edu-pin big"
      onSubmit={(e) => {
        e.preventDefault();
        if (PIN_RE.test(pin)) navigate('arena/j/' + pin);
      }}
    >
      <input
        inputMode="numeric"
        maxLength={6}
        placeholder="PIN"
        aria-label={L('O‘yin PIN-kodi', 'Game PIN', 'PIN-код игры')}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
      />
      <button type="submit" disabled={pin.length !== 6}>
        {L('Kirish', 'Join', 'Войти')}
      </button>
    </form>
  );
}

/** Boshlovchi ekrani: arena/h/<turi>/<PIN>. */
export function HostRoom({ kind, pin, me }: { kind: string; pin: string; me: ArenaMe | null }) {
  if (!PIN_RE.test(pin)) return <PinForm />;
  if (kind === 'quiz') return <HostQuiz pin={pin} me={me} />;
  if (kind === 'poll') return <HostPoll pin={pin} me={me} />;
  if (kind === 'cloud') return <HostCloud pin={pin} me={me} />;
  if (kind === 'qa') return <HostQA pin={pin} me={me} />;
  if (kind === 'board') return <HostBoard pin={pin} me={me} />;
  if (kind === 'exit') return <HostExit pin={pin} me={me} />;
  if (kind === 'timer') return <HostTimer pin={pin} me={me} />;
  if (kind === 'peer') return <HostPeer pin={pin} me={me} />;
  if (kind === 'whiteboard')
    return (
      <Whiteboard pin={pin} pid={me?.id || 'host'} name={me ? me.name : 'Host'} host me={me} />
    );
  return <PinForm />;
}
