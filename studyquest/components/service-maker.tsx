'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BadgeCheck, Star, X } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { tr } from '@/lib/points';
import { serviceKind, type Maker, type MakerPage, type ServiceCard } from '@/lib/services';
import type { Vars } from '@/lib/cms/runtime';

/* 🧑‍🔧 14: ijrochining ochiq sahifasi — yo'nalishi, tekshirilgan tajribasi, baholar soni va egasi ruxsat bergan
   namunalar. Baho yo'q bo'lsa — «Hali baho yo'q» (soxta raqam ko'rsatilmaydi). */
const useL = () => {
  const { lang } = useApp();
  return {
    lang,
    L: (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
      tr(lang, uz, en, ru, key, vars),
  };
};
export function MakerVotes({ m }: { m: Pick<Maker, 'votes' | 'avg'> }) {
  const { L } = useL();
  return (
    <span className="sm-votes">
      <Star size={14} aria-hidden="true" />
      {m.votes
        ? L(
            '{avg} · {n} ta baho',
            '{avg} · {n} ratings',
            '{avg} · оценок: {n}',
            'services.maker-votes.text',
            {
              avg: m.avg || 0,
              n: m.votes,
            },
          )
        : L('Hali baho yo‘q', 'No ratings yet', 'Оценок пока нет', 'services.maker-no-votes.text')}
    </span>
  );
}
const names = (kinds: string[], catalog: ServiceCard[], lang: 'uz' | 'en' | 'ru') =>
  kinds.flatMap((id) => {
    const n = catalog.find((k) => k.id === id)?.name || serviceKind(id)?.name;
    return n ? [tr(lang, ...n)] : [];
  });

/** Shu xizmatni bajaradigan ochiq ijrochilar (buyurtma oynasida va katalog ostida). */
export function MakerList({
  makers,
  catalog,
  onOpen,
  title,
}: {
  makers: Maker[];
  catalog: ServiceCard[];
  onOpen: (id: string) => void;
  title: string;
}) {
  const { lang } = useL();
  if (!makers.length) return null;
  return (
    <section className="sm-list" aria-label={title}>
      <h3>{title}</h3>
      <ul>
        {makers.map((m) => (
          <li key={m.id}>
            <button type="button" onClick={() => onOpen(m.id)}>
              <span className="sm-face" aria-hidden="true">
                {m.name.trim().slice(0, 1).toUpperCase()}
              </span>
              <span>
                <b>{m.name}</b>
                <small>{names(m.kinds, catalog, lang).slice(0, 3).join(' · ')}</small>
                <MakerVotes m={m} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MakerSheet({
  id,
  catalog,
  onClose,
}: {
  id: string;
  catalog: ServiceCard[];
  onClose: () => void;
}) {
  const { request } = useApp();
  const { lang, L } = useL();
  const [page, setPage] = useState<MakerPage | null>(null);
  const [error, setError] = useState('');
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const r = await request('/api/services?maker=' + encodeURIComponent(id)),
          v = await r.json();
        if (!r.ok) throw new Error(v.error);
        if (live) {
          setPage(v);
          setError('');
        }
      } catch (e) {
        if (live) setError((e as Error).message);
      }
    })();
    return () => {
      live = false;
    };
  }, [id, request, turn]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', key, true);
    return () => window.removeEventListener('keydown', key, true);
  }, [onClose]);
  return createPortal(
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="panel svc-form sm-page"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sm-h"
      >
        <button
          type="button"
          className="av-close"
          autoFocus
          aria-label={L('Yopish', 'Close', 'Закрыть', 'services.close-2.aria')}
          onClick={onClose}
        >
          <X size={20} />
        </button>
        <h2 id="sm-h">
          {page?.name || L('Ijrochi', 'Specialist', 'Исполнитель', 'services.maker.title')}
        </h2>
        {error ? (
          <div className="error-state" role="alert">
            <p>
              {L(
                'Ma’lumot olinmadi',
                'Could not load',
                'Не удалось загрузить',
                'services.maker-failed.text',
              )}
              {': '}
              {error}
            </p>
            <Button size="sm" variant="outline" onClick={() => setTurn(turn + 1)}>
              {L('Qayta urinish', 'Try again', 'Повторить', 'services.maker-retry.button')}
            </Button>
          </div>
        ) : !page ? (
          <div className="skeleton" style={{ height: 160 }} />
        ) : (
          <>
            <MakerVotes m={page} />
            <section>
              <h3>{L('Yo‘nalishi', 'Areas', 'Направления', 'services.maker-areas.title')}</h3>
              <ul className="sm-tags">
                {names(page.kinds, catalog, lang).map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </section>
            {!!page.exp.length && (
              <section>
                <h3>
                  {L(
                    'Tasdiqlangan tajribasi',
                    'Verified experience',
                    'Подтверждённый опыт',
                    'services.maker-experience.title',
                  )}
                </h3>
                <ul className="sm-exp">
                  {page.exp.map((x) => (
                    <li key={x}>
                      <BadgeCheck size={16} aria-hidden="true" /> {x}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!!page.samples.length && (
              <section>
                <h3>
                  {L(
                    'Ish namunalari',
                    'Work samples',
                    'Примеры работ',
                    'services.maker-samples.title',
                  )}
                </h3>
                <ul className="sm-samples">
                  {page.samples.map((s) => (
                    <li key={s.id}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={`/api/services/sample?m=${encodeURIComponent(page.id)}&s=${s.id}`}
                        alt={s.title}
                        loading="lazy"
                      />
                      <span>{s.title}</span>
                    </li>
                  ))}
                </ul>
                <small className="muted">
                  {L(
                    'Namunalar ish egasining ruxsati bilan ko‘rsatilgan.',
                    'Samples are shown with the owners’ permission.',
                    'Примеры показаны с разрешения владельцев.',
                    'services.maker-samples-permission.text',
                  )}
                </small>
              </section>
            )}
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
