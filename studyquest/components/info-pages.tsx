import {
  AlertCircle,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Clock,
  Code2,
  Download,
  Gamepad2,
  GraduationCap,
  HelpCircle,
  LibraryBig,
  LifeBuoy,
  Mail,
  MapPin,
  MessageCircle,
  PenLine,
  Phone,
  ShieldCheck,
  Smartphone,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react';
import {
  ABOUT,
  BRAND,
  BRAND_COLORS,
  CONTACT,
  PARTNERS,
  TEAM,
  type InfoCard,
  type InfoIcon,
  type InfoPath,
} from '@/lib/info-pages';
import type { LegalLang } from '@/lib/legal';
import {
  SOCIAL,
  SOCIALS,
  initials,
  teamText,
  telHref,
  type SiteContacts,
  type TeamMember,
} from '@/lib/site-contacts';
import { DocSections, InfoShell } from './legal-page';
import { SocialIcon } from './social-icon';

/* ℹ️ Ochiq ma'lumot sahifalari: loyiha, jamoa, aloqa, brend, hamkorlik. Matni — lib/info-pages.ts; aloqa va jamoa —
   administrator kiritgani (lib/server/site-contacts.ts). Ombor javob bermasa bo'sh ro'yxat emas, xato ko'rsatiladi. */
const ICON: Record<InfoIcon, LucideIcon> = {
  book: BookOpen,
  game: Gamepad2,
  library: LibraryBig,
  award: Award,
  phone: Smartphone,
  chat: MessageCircle,
  teacher: GraduationCap,
  shield: ShieldCheck,
  people: Users,
  support: LifeBuoy,
  work: Briefcase,
  school: Building2,
  pen: PenLine,
  store: Store,
  code: Code2,
  question: HelpCircle,
  alert: AlertCircle,
};
const Icon = ({ id }: { id: InfoIcon }) => {
  const I = ICON[id];
  return (
    <span className="info-ic" aria-hidden="true">
      <I size={22} />
    </span>
  );
};
const Cards = ({ cards }: { cards: InfoCard[] }) => (
  <ul className="info-cards">
    {cards.map((c) => (
      <li key={c.h}>
        <Icon id={c.icon} />
        <h3>{c.h}</h3>
        <p>{c.p}</p>
      </li>
    ))}
  </ul>
);
const Head = ({ title, lead }: { title: string; lead: string }) => (
  <>
    <h1>{title}</h1>
    <p className="legal-lead">{lead}</p>
  </>
);
const link = (to: InfoPath, lang: LegalLang) => to + '?lang=' + lang;

export type AboutCourse = { id: string; title: string; topics: number };
export function AboutPage({ lang, courses }: { lang: LegalLang; courses: AboutCourse[] }) {
  const d = ABOUT[lang];
  return (
    <InfoShell lang={lang} path="/about" wide>
      <article className="legal-doc">
        <Head title={d.title} lead={d.lead} />
        <h2>{d.cardsTitle}</h2>
        <Cards cards={d.cards} />
        {courses.length > 0 && (
          <section>
            <h2>{d.courses}</h2>
            <ul className="info-courses">
              {courses.map((c) => (
                <li key={c.id}>
                  <a href={'/#course/' + c.id}>
                    <b>{c.title}</b>
                    <small>{d.topics(c.topics)}</small>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        <DocSections sections={d.sections} />
      </article>
    </InfoShell>
  );
}

/** team = null — ro'yxat olinmadi. */
export function TeamPage({ lang, team }: { lang: LegalLang; team: TeamMember[] | null }) {
  const d = TEAM[lang];
  return (
    <InfoShell lang={lang} path="/team" wide>
      <article className="legal-doc">
        <Head title={d.title} lead={d.lead} />
        <h2>{d.members}</h2>
        {team === null ? (
          <p className="info-note" role="alert">
            {d.failed} <a href={link('/team', lang)}>{d.retry}</a>
          </p>
        ) : !team.length ? (
          <p className="info-note">{d.empty}</p>
        ) : (
          <ul className="team-grid">
            {team.map((m, i) => (
              <li key={m.id} className="team-card" data-tone={i % 4}>
                <div className="team-photo">
                  {m.img ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.img} alt={m.name} loading={i < 3 ? 'eager' : 'lazy'} />
                  ) : (
                    <span aria-hidden="true">{initials(m.name)}</span>
                  )}
                </div>
                <div className="team-body">
                  <h3>{m.name}</h3>
                  <b>{teamText(m.role, lang)}</b>
                  {m.text && <p>{teamText(m.text, lang)}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
        <section>
          <h2>{d.rolesTitle}</h2>
          <p>{d.rolesLead}</p>
          <Cards cards={d.roles} />
        </section>
        <section className="info-cta">
          <div>
            <h2>{d.join}</h2>
            <p>{d.joinText}</p>
          </div>
          <a className="info-button" href={link('/contact', lang)}>
            {d.joinCta}
          </a>
        </section>
      </article>
    </InfoShell>
  );
}

/** contacts = null — ma'lumot olinmadi: sayt ichidagi yo'llar baribir ko'rinadi. */
export function ContactPage({
  lang,
  contacts,
}: {
  lang: LegalLang;
  contacts: SiteContacts | null;
}) {
  const d = CONTACT[lang];
  const social = SOCIALS.filter((id) => contacts?.links[id]);
  const rows = (
    [
      [Mail, d.email, contacts?.email, contacts?.email && 'mailto:' + contacts.email],
      [Phone, d.phone, contacts?.phone, contacts?.phone && telHref(contacts.phone)],
      [MapPin, d.address, contacts?.address, ''],
      [Clock, d.hours, contacts?.hours, ''],
    ] as [LucideIcon, string, string | undefined, string | undefined][]
  ).filter(([, , v]) => v);
  return (
    <InfoShell lang={lang} path="/contact" wide>
      <article className="legal-doc">
        <Head title={d.title} lead={d.lead} />
        {rows.length > 0 && (
          <section>
            <h2>{d.direct}</h2>
            <dl className="contact-rows">
              {rows.map(([I, name, value, href]) => (
                <div key={name}>
                  <span className="info-ic" aria-hidden="true">
                    <I size={20} />
                  </span>
                  <dt>{name}</dt>
                  <dd>{href ? <a href={href}>{value}</a> : value}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {social.length > 0 && (
          <section>
            <h2>{d.social}</h2>
            <ul className="contact-social">
              {social.map((id) => (
                <li key={id}>
                  <a href={contacts!.links[id]} target="_blank" rel="noopener noreferrer">
                    <SocialIcon id={id} /> {SOCIAL[id].name}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!rows.length && !social.length && <p className="info-note">{d.none}</p>}
        <h2>{d.inside}</h2>
        <ul className="info-cards">
          {d.ways.map((w) => (
            <li key={w.h}>
              <Icon id={w.icon} />
              <h3>{w.h}</h3>
              <p>{w.p}</p>
              <a className="info-more" href={w.href}>
                {w.cta} →
              </a>
            </li>
          ))}
        </ul>
        <p className="info-note">{d.privacy}</p>
      </article>
    </InfoShell>
  );
}

export function BrandPage({ lang }: { lang: LegalLang }) {
  const d = BRAND[lang];
  const logos = [
    ['light', '/unistay-wordmark.svg', d.logoNames.light],
    ['dark', '/unistay-wordmark-dark.svg', d.logoNames.dark],
    ['mark', '/unistay-logo.svg', d.logoNames.mark],
  ] as const;
  return (
    <InfoShell lang={lang} path="/brand" wide>
      <article className="legal-doc">
        <Head title={d.title} lead={d.lead} />
        <h2>{d.logos}</h2>
        <ul className="brand-logos">
          {logos.map(([kind, src, name]) => (
            <li key={kind}>
              <div className={'brand-stage is-' + kind}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={name} />
              </div>
              <b>{name}</b>
              <a className="info-more" href={src} download>
                <Download size={16} aria-hidden="true" /> {d.download}
              </a>
            </li>
          ))}
        </ul>
        <h2>{d.colors}</h2>
        <ul className="brand-colors">
          {(Object.keys(BRAND_COLORS) as (keyof typeof BRAND_COLORS)[]).map((k) => (
            <li key={k}>
              <span style={{ background: BRAND_COLORS[k] }} aria-hidden="true" />
              <b>{d.colorNames[k]}</b>
              <code>{BRAND_COLORS[k]}</code>
            </li>
          ))}
        </ul>
        <DocSections sections={d.sections} />
      </article>
    </InfoShell>
  );
}

export function PartnersPage({ lang }: { lang: LegalLang }) {
  const d = PARTNERS[lang];
  return (
    <InfoShell lang={lang} path="/partners" wide>
      <article className="legal-doc">
        <Head title={d.title} lead={d.lead} />
        <h2>{d.cardsTitle}</h2>
        <Cards cards={d.cards} />
        <DocSections sections={d.sections} />
        <p className="info-next">
          <a className="info-button" href={link('/contact', lang)}>
            {d.cta}
          </a>
        </p>
      </article>
    </InfoShell>
  );
}
