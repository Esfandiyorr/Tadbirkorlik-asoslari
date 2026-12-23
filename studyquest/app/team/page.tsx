import type { Metadata } from 'next';
import { TeamPage } from '@/components/info-pages';
import { INFO_META } from '@/lib/info-pages';
import { legalLang } from '@/lib/legal';
import { siteContacts } from '@/lib/server/site-contacts';

/* 👥 Bizning jamoa — ochiq sahifa. Odamlarni administrator «Sayt boshqaruvi → Aloqa va jamoa»da qo'shadi. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: INFO_META['/team'][0] + ' · Unistay',
  description: INFO_META['/team'][1],
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [q, found] = await Promise.all([searchParams, siteContacts().catch(() => null)]);
  return <TeamPage lang={legalLang(q.lang)} team={found && found.team} />;
}
