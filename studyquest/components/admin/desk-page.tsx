'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowLeft, ListChecks } from 'lucide-react';
import { useApp } from '../provider';
import { SupportInbox } from '../support-chat';
import { AccountHelpAdmin } from '../account-help';
import { isStaffLike, sectionsFor, type Section } from '@/lib/admin/duties';
import { LibraryAdmin } from '../backoffice/library-admin';
import { ServicesAdmin } from '../backoffice/services-admin';
import { DeskHome } from './desk';
import { SystemStatus } from './system-status';
import { WorkOrders } from './work-orders';

/* 🗂 10: #ishlar — «Bugungi ishlar» va undan ochiladigan ish joylari. Administrator va o'qituvchidan tashqari faqat
   vakolat berilgan xodimga ochiladi va faqat o'z bo'limlari ko'rinadi. Bu yerdagi tekshiruv — ko'rinish uchun,
   ma'lumotni server beradi (lib/server/admin/duties.ts). */
type Place = {
  id: string;
  need: Section;
  title: string;
  body: (id: string, admin: boolean) => ReactNode;
};
const PLACES: Place[] = [
  {
    id: 'xabarlar',
    need: 'messages',
    title: 'Adminga xabarlar',
    body: (id) => <SupportInbox initial={id || undefined} />,
  },
  { id: 'yordam', need: 'accounts', title: 'Kirish yordami', body: () => <AccountHelpAdmin /> },
  {
    id: 'buyurtma',
    need: 'orders',
    title: 'Xizmat buyurtmalari',
    body: (id, admin) =>
      admin ? <ServicesAdmin key={id} initial={id} /> : <WorkOrders initial={id} />,
  },
  {
    id: 'kutubxona',
    need: 'library',
    title: 'Kutubxona materiallari',
    body: (id) => <LibraryAdmin initial={id} />,
  },
  { id: 'tizim', need: 'system', title: 'Tizim holati', body: () => <SystemStatus /> },
];
export function DeskPage({ sub }: { sub: string }) {
  const { data } = useApp();
  const user = data?.user;
  if (!user || !isStaffLike(user.role, user.duties))
    return (
      <section className="panel feature-closed" role="status">
        <span aria-hidden="true">🔒</span>
        <h1>Bu bo‘limga ruxsat yo‘q</h1>
      </section>
    );
  const [id, ...rest] = sub.split('/');
  const mine = sectionsFor(user.role, user.duties || [], !!data?.enabledModules);
  const place = PLACES.find((p) => p.id === id && mine.includes(p.need));
  if (!place) return <DeskHome />;
  return (
    <div className="dk">
      <a className="ask-back" href={user.role === 'admin' ? '#admin' : '#ishlar'}>
        <ArrowLeft size={16} /> Bugungi ishlar
      </a>
      <h1 className="dk-place">{place.title}</h1>
      {place.body(rest.join('/'), user.role === 'admin')}
    </div>
  );
}

/** Menyu bandi: vakolatli xodimga (administrator va o'qituvchining o'z paneli bor). */
export function DeskNavLink({ active }: { active: boolean }) {
  const { data } = useApp();
  const u = data?.user;
  if (!u?.duties?.length || u.role === 'admin' || u.role === 'teacher') return null;
  return (
    <a className={active ? 'active' : ''} href="#ishlar">
      <ListChecks size={19} />
      Bugungi ishlar
    </a>
  );
}

/** Administrator kirganda birinchi bo'lib «Bugungi ishlar» chiqadi: hozirgina kirgan bo'lsa yoki sayt manzilsiz (ilova
    belgisidan, tadbirkorlik-asoslari.uz) ochilsa. Aniq sahifa so'ralgan bo'lsa (#home, #library, …) — o'sha ochiladi. */
export function useDeskFirst(who: 'loading' | 'out' | 'admin' | 'other') {
  const start = useRef<string | null>(null);
  const wasOut = useRef(false);
  const done = useRef(false);
  useEffect(() => {
    if (start.current === null) start.current = location.hash;
    if (who === 'loading') return;
    if (who === 'out') {
      wasOut.current = true;
      done.current = false;
      return;
    }
    if (done.current) return;
    done.current = true;
    if (who !== 'admin') return;
    const here = /^#?(home|login|courses)?$/.test(location.hash);
    if (here && (wasOut.current || !start.current)) location.hash = 'admin';
  }, [who]);
}
