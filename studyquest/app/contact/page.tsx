import type { Metadata } from 'next';
import { ContactPage } from '@/components/info-pages';
import { INFO_META } from '@/lib/info-pages';
import { legalLang } from '@/lib/legal';
import { siteContacts } from '@/lib/server/site-contacts';

/* ✉️ Biz bilan aloqa — ochiq sahifa. Aloqa ma'lumotini administrator «Aloqa va jamoa» bo'limida kiritadi. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: INFO_META['/contact'][0] + ' · Unistay',
  description: INFO_META['/contact'][1],
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const [q, found] = await Promise.all([searchParams, siteContacts().catch(() => null)]);
  return <ContactPage lang={legalLang(q.lang)} contacts={found && found.contacts} />;
}
