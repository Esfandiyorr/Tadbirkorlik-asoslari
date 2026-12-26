'use client';
import { type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../provider';
import { SupportInbox } from '../support-chat';
import { AccountHelpAdmin } from '../account-help';
import { isStaffLike, sectionsFor, type Section } from '@/lib/admin/duties';
import { LibraryAdmin } from '../backoffice/library-admin';
import { ServicesAdmin } from '../backoffice/services-admin';
import { DeskHome } from './desk';
import { AboutDesk } from './about';
import { ApplicationsDesk } from './applications';
import { GrantsDesk } from './grants';
import { CasesDesk } from './cases';
import { ClaimsDesk } from './finance/claims';
import { PayoutsDesk } from './payouts';
import { SystemStatus } from './system-status';
import { UsageStats } from './usage-stats';
import { WorkOrders } from './work-orders';

/* 🗂 10: #ishlar — «Bugungi ishlar» va undan ochiladigan ish joylari. Administrator va o'qituvchidan tashqari faqat
   vakolat berilgan xodimga ochiladi va faqat o'z bo'limlari ko'rinadi. Bu yerdagi tekshiruv — ko'rinish uchun,
   ma'lumotni server beradi (lib/server/admin/duties.ts). */
type Place = {
  id: string;
  need: Section;
  /** faqat shu modul yoqilgan bo'lsa ochiladi */
  module?: string;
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
  {
    // 💳 15: bildirishnoma va «Bugungi ishlar»dan ochiladi; vakolatni server tekshiradi
    id: 'tolov',
    need: 'payments',
    module: 'finance',
    title: 'To‘lovlarni tekshirish',
    body: (id) => <ClaimsDesk key={id} initial={id} />,
  },
  {
    // 🛟 16.1: nizo va pul qaytarish so'rovlari
    id: 'murojaat',
    need: 'disputes',
    module: 'order-care',
    title: 'Buyurtma bo‘yicha murojaatlar',
    body: (id) => <CasesDesk key={id} initial={id} />,
  },
  {
    id: 'yechish',
    need: 'payouts',
    module: 'earnings',
    title: 'Pul yechish so‘rovlari',
    body: (id) => <PayoutsDesk key={id} initial={id} />,
  },
  {
    // 🎓 16.1: «O'qituvchi bo'lish» arizalari
    id: 'ariza',
    need: 'applications',
    module: 'teacher-apply',
    title: 'O‘qituvchilik arizalari',
    body: (id) => <ApplicationsDesk key={id} initial={id} />,
  },
  {
    // 🌍 17: grantlar katalogini yuritish — kiritish, manbani tekshirish, nashr
    id: 'grantlar',
    need: 'grants',
    module: 'grant-ai',
    title: 'Grantlar katalogi',
    body: (id) => <GrantsDesk key={id} initial={id} />,
  },
  {
    // 🧭 19: «Men haqimda» savollarini boshqarish va javoblarni o'qish — faqat administrator
    id: 'men-haqimda',
    need: 'about',
    module: 'passport',
    title: 'Men haqimda: savol va javoblar',
    body: (id) => <AboutDesk sub={id} />,
  },
  { id: 'tizim', need: 'system', title: 'Tizim holati', body: () => <SystemStatus /> },
  {
    id: 'foydalanish',
    need: 'system',
    module: 'usage-stats',
    title: 'Foydalanish statistikasi',
    body: () => <UsageStats />,
  },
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
  const place = PLACES.find(
    (p) =>
      p.id === id &&
      mine.includes(p.need) &&
      (!p.module || !!data?.enabledModules?.includes(p.module)),
  );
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
