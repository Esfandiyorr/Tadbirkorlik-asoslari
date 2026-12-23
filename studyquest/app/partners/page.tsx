import type { Metadata } from 'next';
import { PartnersPage } from '@/components/info-pages';
import { INFO_META } from '@/lib/info-pages';
import { legalLang } from '@/lib/legal';

export const metadata: Metadata = {
  title: INFO_META['/partners'][0] + ' · Unistay',
  description: INFO_META['/partners'][1],
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return <PartnersPage lang={legalLang((await searchParams).lang)} />;
}
