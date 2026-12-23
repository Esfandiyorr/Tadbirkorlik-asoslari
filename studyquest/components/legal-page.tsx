import type { LegalDoc, LegalLang, LegalSection } from '@/lib/legal';
import { APP_NAME, LEGAL_LANGS } from '@/lib/legal';
import type { InfoPath } from '@/lib/info-pages';
import { BrandMark } from './cms/brand';
import { SiteFooter } from './site-footer';
import { socialLinks } from '@/lib/server/site-contacts';

/* 📄 Ochiq sahifalar ko'rinishi (/privacy, /delete-account, /terms, /about …) — serverda chiziladi, kirish talab
   qilinmaydi. Til — manzildagi ?lang= dan. */
const LANG_NAME: Record<LegalLang, string> = { uz: 'O‘zbekcha', ru: 'Русский', en: 'English' };
const OPEN: Record<LegalLang, string> = {
  uz: 'Platformaga o‘tish',
  ru: 'Открыть платформу',
  en: 'Open the platform',
};

/** Ochiq sahifa qobig'i: logotip, til tanlash, mazmun va saytning umumiy pastki qismi. */
export async function InfoShell({
  lang,
  path,
  wide = false,
  children,
}: {
  lang: LegalLang;
  path: InfoPath;
  wide?: boolean;
  children: React.ReactNode;
}) {
  const social = await socialLinks();
  return (
    <div className="info-shell" lang={lang}>
      <main className={'legal' + (wide ? ' is-wide' : '')}>
        <header className="legal-top">
          <a className="legal-brand" href="/">
            <BrandMark width={40} height={40} />
            <b>{APP_NAME}</b>
          </a>
          <nav className="legal-langs" aria-label="Til / Язык / Language">
            {LEGAL_LANGS.map((l) => (
              <a key={l} href={path + '?lang=' + l} aria-current={l === lang ? 'page' : undefined}>
                {LANG_NAME[l]}
              </a>
            ))}
          </nav>
          <a className="legal-open" href="/">
            {OPEN[lang]} →
          </a>
        </header>
        {children}
      </main>
      <SiteFooter lang={lang} path={path} social={social} />
    </div>
  );
}
export function DocSections({ sections }: { sections: LegalSection[] }) {
  return sections.map((s) => (
    <section key={s.h}>
      <h2>{s.h}</h2>
      {s.p?.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
      {s.ul && (
        <ul>
          {s.ul.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      )}
      {s.ol && (
        <ol>
          {s.ol.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ol>
      )}
      {s.note?.map((p, i) => (
        <p key={'n' + i}>{p}</p>
      ))}
    </section>
  ));
}
export function LegalPage({
  doc,
  lang,
  path,
}: {
  doc: LegalDoc;
  lang: LegalLang;
  path: '/privacy' | '/delete-account' | '/terms';
}) {
  return (
    <InfoShell lang={lang} path={path}>
      <article className="legal-doc">
        <h1>{doc.title}</h1>
        <p className="legal-lead">{doc.lead}</p>
        <small className="legal-date">{doc.updated}</small>
        <DocSections sections={doc.sections} />
      </article>
    </InfoShell>
  );
}
