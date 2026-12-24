'use client';
import { useState } from 'react';
import { BadgeCheck, Eye, EyeOff } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { makerAction } from '../service-files';
import { isStale } from '../admin/kit';
import { serviceKind, type AdminMaker, type ServicesAdminView } from '@/lib/services';

/* 🧑‍🔧 14: ijrochilar sahifasini ko'rib chiqish. Sahifa ijrochi so'raganda va shu yerda ochilganda ko'rinadi;
   tajriba qatori tekshirilgandan keyin, namuna — ish egasi ruxsat bergan va shaxsiy ma'lumotdan tozalangan bo'lsa. */
const ASK = {
  wait: 'Ish egasidan javob kutilmoqda',
  yes: 'Ish egasi ruxsat bergan',
  no: 'Ish egasi ruxsat bermagan',
};
export function MakersAdmin({
  view,
  onView,
  reload,
}: {
  view: ServicesAdminView;
  onView: (v: ServicesAdminView) => void;
  reload: () => Promise<void>;
}) {
  const { request, toast } = useApp();
  const [busy, setBusy] = useState(false);
  async function send(input: Record<string, unknown>, done: string) {
    setBusy(true);
    try {
      const r = await makerAction<{ makers: AdminMaker[] }>(request, 'makers', input);
      onView({ ...view, makers: r.makers });
      toast(done);
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) await reload();
    } finally {
      setBusy(false);
    }
  }
  const kind = (id: string) =>
    view.catalog.find((k) => k.id === id)?.name[0] || serviceKind(id)?.name[0] || id;
  if (!view.makers.length)
    return (
      <p className="muted">
        Hozircha ijrochi sahifasi yo‘q. «Xizmat ijrochisi» vakolati bor xodim o‘z sahifasini
        «Bugungi ishlar → Buyurtmalar → Mening sahifam» bo‘limida to‘ldiradi.
      </p>
    );
  return (
    <ul className="ma-list">
      {view.makers.map((m) => (
        <li key={m.id} className="panel">
          <header>
            <div>
              <b>{m.name}</b>
              <small>
                {m.kinds.map(kind).join(' · ')} ·{' '}
                {m.votes ? `${m.avg} (${m.votes} ta baho)` : 'hali baho yo‘q'}
              </small>
            </div>
            <span className={'bo-pill ' + (m.ok && m.want && m.can ? 'on' : 'off')}>
              {!m.can
                ? 'Vakolati olingan'
                : !m.want
                  ? 'Ijrochi yashirgan'
                  : m.ok
                    ? 'Ochiq'
                    : 'Tasdiq kutmoqda'}
            </span>
          </header>
          {!!m.exp.length && (
            <>
              <b className="svc-sub">Tajribasi</b>
              <ul className="ma-rows">
                {m.exp.map((x) => (
                  <li key={x.id}>
                    <span>{x.text}</span>
                    <Button
                      size="sm"
                      variant={x.ok ? 'ghost' : 'outline'}
                      disabled={busy}
                      onClick={() =>
                        void send(
                          { op: 'exp', id: m.id, x: x.id, ok: !x.ok },
                          x.ok ? 'Tasdiq olib tashlandi.' : 'Tajriba tasdiqlandi.',
                        )
                      }
                    >
                      {x.ok ? (
                        <>
                          <BadgeCheck size={15} aria-hidden="true" /> Tasdiqlangan — qaytarish
                        </>
                      ) : (
                        'Tekshirdim, tasdiqlayman'
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {!!m.samples.length && (
            <>
              <b className="svc-sub">Namunalar</b>
              <ul className="ma-samples">
                {m.samples.map((s) => (
                  <li key={s.id}>
                    <a
                      href={`/api/services/sample?m=${encodeURIComponent(m.id)}&s=${s.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/services/sample?m=${encodeURIComponent(m.id)}&s=${s.id}`}
                        alt={s.title}
                        loading="lazy"
                      />
                    </a>
                    <span>
                      <b>{s.title}</b>
                      <small>
                        {kind(s.kind)} · {s.own ? 'O‘z ishi' : ASK[s.ask || 'wait']}
                      </small>
                      <Button
                        size="sm"
                        variant={s.clean ? 'ghost' : 'outline'}
                        disabled={busy || (!s.clean && !s.own && s.ask !== 'yes')}
                        onClick={() =>
                          void send(
                            { op: 'sample', id: m.id, x: s.id, ok: !s.clean },
                            s.clean ? 'Namuna yopildi.' : 'Namuna ochildi.',
                          )
                        }
                      >
                        {s.clean ? 'Yopish' : 'Shaxsiy ma’lumot yo‘q, ochaman'}
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="ad-actions">
            {m.ok ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void send({ op: 'open', id: m.id, v: m.v, ok: false }, 'Sahifa yopildi.')
                }
              >
                <EyeOff size={15} aria-hidden="true" /> Sahifani yopish
              </Button>
            ) : (
              <Button
                size="sm"
                disabled={busy || !m.want || !m.can}
                onClick={() =>
                  void send({ op: 'open', id: m.id, v: m.v, ok: true }, 'Sahifa ochildi.')
                }
              >
                <Eye size={15} aria-hidden="true" /> Sahifani ochish
              </Button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
