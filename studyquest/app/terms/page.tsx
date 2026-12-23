import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal-page';
import { INFO_META, termsDoc } from '@/lib/info-pages';
import { legalLang } from '@/lib/legal';
import { appInfo } from '@/lib/server/app-store';

/* 📜 Foydalanish shartlari — ochiq sahifa. Mas'ul nomi «Sayt boshqaruvi → Ilova»dagi «Operator»dan olinadi. */
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: INFO_META['/terms'][0] + ' · Unistay',
  description: INFO_META['/terms'][1],
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const lang = legalLang((await searchParams).lang);
  return <LegalPage doc={termsDoc(lang, (await appInfo()).operator)} lang={lang} path="/terms" />;
}
