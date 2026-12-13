import type { Metadata } from 'next';
import { RaceGame } from '@/components/race-game';
import { siteSettings } from '@/lib/server/site-settings';
import '../race.css';

/* 🏁 Jamoaviy poyga — ochiq sahifa: talabalar havola orqali kirmasdan ham o'ynaydi (components/race-game.tsx). */
export async function generateMetadata(): Promise<Metadata> {
  const { brand } = await siteSettings();
  return {
    title: 'Jamoaviy poyga · ' + brand.name,
    description:
      '1–10-mavzulardan aralash savollar: ikki jamoa, ikki mashina — eng tez javob bergan jamoa yutadi.',
  };
}
export default function Page() {
  return <RaceGame />;
}
