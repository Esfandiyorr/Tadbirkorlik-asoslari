import type { Metadata } from 'next';
import { AboutPage } from '@/components/info-pages';
import { INFO_META } from '@/lib/info-pages';
import { legalLang } from '@/lib/legal';
import { aboutCourses } from '@/lib/about-courses';

/* ℹ️ Loyiha haqida — ochiq sahifa, ?lang=uz|ru|en. */
export const metadata: Metadata = {
  title: INFO_META['/about'][0] + ' · Unistay',
  description: INFO_META['/about'][1],
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return <AboutPage lang={legalLang((await searchParams).lang)} courses={aboutCourses()} />;
}
