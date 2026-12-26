'use client';
import { useState } from 'react';
import { Bell, BookmarkCheck, FileCheck2, Info } from 'lucide-react';
import { useApp } from '../provider';
import { GRANTS_API, Lost, MatchBadge, useGrantData, Wait } from './common';
import { KIND_ICON, useNames, whenText } from './names';
import { dateText } from '@/lib/points';
import type { SavedGrant } from '@/lib/grants';

/* 🔖 17: saqlangan imkoniyatlar — muddati yaqini oldin, topshirilgani va tugagani oxirida. */
export function SavedGrants() {
  const { L } = useNames();
  const { data, error, load } = useGrantData<{ list: SavedGrant[] }>(GRANTS_API + '?view=saved');
  const [now] = useState(() => Date.now());
  if (!data) return error ? <Lost retry={() => void load()} /> : <Wait />;
  if (!data.list.length)
    return (
      <section className="panel gr-empty">
        <BookmarkCheck size={30} aria-hidden="true" />
        <h2>
          {L(
            'Hali hech narsa saqlanmagan',
            'Nothing saved yet',
            'Пока ничего не сохранено',
            'grants.nothing-saved-yet.title',
          )}
        </h2>
        <p>
          {L(
            'Katalogdan imkoniyatni ochib, «Saqlash»ni bosing. Muddati va hujjatlari shu yerda turadi.',
            'Open an opportunity and press Save. Its deadline and documents stay here.',
            'Откройте возможность и нажмите «Сохранить». Срок и документы будут здесь.',
            'grants.open-opportunity-press-save.text',
          )}
        </p>
        <a className="gr-link" href="#grantlar">
          {L(
            'Katalogni ochish',
            'Open the catalogue',
            'Открыть каталог',
            'grants.open-catalogue.link',
          )}
        </a>
      </section>
    );
  return (
    <ul className="gr-saved">
      {data.list.map((x) => (
        <Row key={x.id} x={x} now={now} />
      ))}
    </ul>
  );
}
function Row({ x, now }: { x: SavedGrant; now: number }) {
  const { lang } = useApp();
  const { L, N } = useNames();
  const Icon = KIND_ICON[x.kind];
  const w = whenText(x.deadline, lang, now);
  const state =
    x.place === 'archive'
      ? L('Qabul tugagan', 'Closed', 'Приём закрыт', 'grants.closed.text')
      : x.place === 'recheck'
        ? L(
            'Manba qayta tekshirilmoqda',
            'Source being rechecked',
            'Источник перепроверяется',
            'grants.source-rechecked.text',
          )
        : x.place === 'hidden'
          ? L(
              'Katalogdan olingan',
              'Removed from the catalogue',
              'Снято с каталога',
              'grants.removed-from-catalogue.text',
            )
          : '';
  return (
    <li>
      <a
        href={'#grantlar/' + x.id}
        data-kind={x.kind}
        data-off={state || x.sentOn ? true : undefined}
      >
        <span className="gr-dot">
          <Icon size={20} aria-hidden="true" />
        </span>
        <span className="gr-row">
          <b>{x.title}</b>
          <small>
            {N.kind[x.kind]} · {x.org}
          </small>
          <span className="gr-meta">
            {x.docs.all > 0 && (
              <span>
                <FileCheck2 size={15} aria-hidden="true" />
                {L(
                  'Hujjat: {have}/{all}',
                  'Documents: {have}/{all}',
                  'Документы: {have}/{all}',
                  'grants.documents-ready.text',
                  x.docs,
                )}
              </span>
            )}
            {x.remind.length > 0 && !x.sentOn && x.place === 'live' && (
              <span>
                <Bell size={15} aria-hidden="true" />
                {L(
                  'Eslatma: {days} kun oldin',
                  'Reminder: {days} days before',
                  'Напоминание: за {days} дн.',
                  'grants.reminder-days-before.text',
                  {
                    days: x.remind.join(', '),
                  },
                )}
              </span>
            )}
            {x.changed.length > 0 && (
              <span className="is-new">
                <Info size={15} aria-hidden="true" />
                {L(
                  'O‘zgargan: {what}',
                  'Changed: {what}',
                  'Изменилось: {what}',
                  'grants.changed.text',
                  {
                    what: x.changed.map((c) => N.change[c]).join(', '),
                  },
                )}
              </span>
            )}
            {x.match && !x.sentOn && x.place === 'live' && <MatchBadge state={x.match} />}
          </span>
        </span>
        <span
          className={
            'gr-when' + (!state && !x.sentOn && w.days !== null && w.days <= 7 ? ' is-soon' : '')
          }
        >
          {x.sentOn ? (
            <>
              <b>{L('Topshirilgan', 'Applied', 'Подано', 'grants.applied.text')}</b>
              <small>{dateText(Date.parse(x.sentOn + 'T07:00:00Z'), lang)}</small>
            </>
          ) : (
            <>
              <b>{state || w.main}</b>
              {!state && w.left && <small>{w.left}</small>}
            </>
          )}
        </span>
      </a>
    </li>
  );
}
