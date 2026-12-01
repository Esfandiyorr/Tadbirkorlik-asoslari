'use client';
import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Avatar } from '../leaderboard';
import { rt, type ArenaMe } from '../arena-online';
import { sendRoomInvite, useBase, type RoomKind } from './room';
import { useL } from './ui';

/* 👥 Jonli xonaga kursdoshlarni taklif qilish: «Hozir arenada onlayn» ro'yxati (arena/on) — taklif arena/einv ga
   yoziladi, kursdosh «O'yin maydoni»da turgan bo'lsa, unga qabul qilish oynasi chiqadi. */
type Peer = { id: string; n?: string; s?: string; g?: string; st?: string; at?: number };

export function InvitePeers({
  me,
  pin,
  title,
  kind,
}: {
  me: ArenaMe;
  pin: string;
  title: string;
  kind: RoomKind;
}) {
  const { toast } = useApp();
  const L = useL();
  const base = useBase();
  const [peers, setPeers] = useState<Peer[] | null>(null);
  const [sent, setSent] = useState<Record<string, boolean>>({});
  const [q, setQ] = useState('');
  useEffect(() => {
    if (!base) return;
    let live = true,
      timer: ReturnType<typeof setTimeout>;
    const run = async () => {
      try {
        const [v, clock] = await Promise.all([
          rt<Record<string, Peer>>(base, 'GET', 'on'),
          rt<number>(base, 'PUT', 'edu/' + pin + '/clock', { '.sv': 'timestamp' }).catch(
            () => null,
          ),
        ]);
        const now = typeof clock === 'number' ? clock : Date.now();
        if (live)
          setPeers(
            Object.entries(v || {})
              .map(([id, x]) => ({ ...x, id }))
              .filter((x) => x.id !== me.id && typeof x.at === 'number' && now - x.at < 45000),
          );
      } catch {}
      if (live) timer = setTimeout(run, 6000);
    };
    void run();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [base, me.id, pin]);
  const name = (p: Peer) => [p.n, p.s].filter(Boolean).join(' ') || '—';
  const list = (peers || [])
    .filter(
      (p) =>
        !q ||
        name(p).toLowerCase().includes(q.toLowerCase()) ||
        (p.g || '').toLowerCase().includes(q.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(b.g === me.group) - Number(a.g === me.group) || name(a).localeCompare(name(b)),
    )
    .slice(0, 40);
  return (
    <section className="panel edu-invite" aria-labelledby="edu-invite-h">
      <h2 id="edu-invite-h">
        <span className="live-dot" aria-hidden="true" />{' '}
        {L('Kursdoshlarni taklif qilish', 'Invite classmates', 'Пригласить однокурсников')}
      </h2>
      <p className="edu-hint">
        {L(
          '«O‘yin maydoni»ni ochib turgan kursdoshlar shu yerda. Taklif yuboring — ularda qabul qilish oynasi chiqadi.',
          'Classmates who have the Game arena open are listed here. Send an invite — they get an accept window.',
          'Здесь однокурсники, у которых открыта арена. Отправьте приглашение — у них появится окно.',
        )}
      </p>
      {(peers?.length || 0) > 6 && (
        <input
          className="input"
          placeholder={L('Ism yoki guruh…', 'Name or group…', 'Имя или группа…')}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      )}
      {!peers ? (
        <div className="skeleton h-12" />
      ) : !list.length ? (
        <p className="edu-hint">
          {L(
            'Hozir onlayn kursdosh yo‘q — havolani Telegram guruhingizga yuboring.',
            'Nobody is online now — send the link to your Telegram group.',
            'Сейчас никого нет онлайн — отправьте ссылку в Telegram.',
          )}
        </p>
      ) : (
        <ul className="edu-invite-list">
          {list.map((p) => (
            <li key={p.id}>
              <Avatar e={{ id: p.id, name: name(p) }} size={34} />
              <span>
                <b>{name(p)}</b>
                <small>{p.g || ''}</small>
              </span>
              <Button
                size="sm"
                variant={sent[p.id] ? 'secondary' : 'outline'}
                disabled={sent[p.id]}
                onClick={async () => {
                  try {
                    await sendRoomInvite(base, p.id, me, pin, title, kind);
                    setSent((x) => ({ ...x, [p.id]: true }));
                  } catch {
                    toast(L('Taklif yuborilmadi', 'Invite failed', 'Не отправлено'));
                  }
                }}
              >
                <Send size={14} />{' '}
                {sent[p.id]
                  ? L('Yuborildi', 'Sent', 'Отправлено')
                  : L('Taklif', 'Invite', 'Пригласить')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
