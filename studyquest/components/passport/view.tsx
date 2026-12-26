'use client';
import { ExternalLink } from 'lucide-react';
import { useApp } from '../provider';
import { StateMark, useWords } from './common';
import {
  dayDot,
  periodText,
  type Portfolio,
  type ShownEntry,
  type ShownSection,
} from '@/lib/passport';

/* 👀 19: boshqalar ko'radigan nusxa — egasining «oldindan ko'rish»i ham, ochiq havola ham aynan shu ko'rinish. */
export function PortfolioView({ p }: { p: Portfolio }) {
  const { W } = useWords();
  const all = p.sections.flatMap((s) => s.entries || []);
  return (
    <article className="pf">
      <header>
        <h2>{p.name}</h2>
        {p.headline && <p className="pf-head">{p.headline}</p>}
        {p.contacts.length > 0 && (
          <ul className="pf-contacts">
            {p.contacts.map((c) => (
              <li key={c.kind}>
                <span>{W.contact[c.kind]}:</span>{' '}
                {c.kind === 'link' ? <Out url={c.text} /> : <b>{c.text}</b>}
              </li>
            ))}
          </ul>
        )}
      </header>
      {p.sections.map((s) => (
        <Section key={s.key} s={s} />
      ))}
      {all.length > 0 && (
        <footer>{all.some((e) => e.state === 'ok') ? W.footMixed : W.footOwn}</footer>
      )}
    </article>
  );
}
const Out = ({ url }: { url: string }) => (
  <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc">
    {url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}
    <ExternalLink size={14} aria-hidden="true" />
  </a>
);
function Section({ s }: { s: ShownSection }) {
  const { lang } = useApp();
  const { W } = useWords();
  const name = (t: ShownEntry['title']) =>
    typeof t === 'string' ? t : t[lang === 'en' ? 1 : lang === 'ru' ? 2 : 0];
  const short = s.key === 'skill' || s.key === 'language' || s.key === 'award';
  return (
    <section>
      <h3>{W.section[s.key]}</h3>
      {s.text && <p className="pf-text">{s.text}</p>}
      {short ? (
        <>
          <ul className="pf-tags">
            {s.entries?.map((e, i) => (
              <li key={i}>
                {name(e.title)}
                {e.level && <small> — {W.levelText(e.level)}</small>}
                {s.key !== 'award' && e.state !== 'own' && <StateMark state={e.state} />}
              </li>
            ))}
          </ul>
          {s.key === 'award' && <StateMark state="ok" />}
        </>
      ) : (
        !!s.entries?.length && (
          <ul className="pf-list">
            {s.entries.map((e, i) => {
              const when = e.cert ? dayDot(e.cert.at) : periodText(e, W.now);
              return (
                <li key={i}>
                  <div>
                    <b>{name(e.title)}</b>
                    {when && <time>{when}</time>}
                  </div>
                  {e.org && <span>{e.org}</span>}
                  {s.key === 'course' && <span>{W.courseDone}</span>}
                  {e.cert && <a href={'#sertifikat/' + e.cert.no}>{W.certNo(e.cert.no)}</a>}
                  {e.text && <p className="pf-text">{e.text}</p>}
                  {e.link && <Out url={e.link} />}
                  <StateMark state={e.state} />
                </li>
              );
            })}
          </ul>
        )
      )}
    </section>
  );
}
