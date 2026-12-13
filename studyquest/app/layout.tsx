import type { Metadata, Viewport } from 'next';
import { Inter } from 'next/font/google';
import { Provider } from '@/components/provider';
import { siteSettings } from '@/lib/server/site-settings';
import './globals.css';
import './platform.css';
import './learning-ux.css';
import './unistay-ui.css';
import './auth-login.css';
import './edu.css';
import './refresh.css';
// Dizayn tizimi oxirida ulanadi: ranglar, shrift va asosiy sahifalar ko'rinishi shu yerdan boshqariladi.
import './theme.css';
import './ui.css';

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  variable: '--font-inter',
});

// 🏷 Brend (nom, tavsif, rang, belgi) administrator sozlamasidan — daqiqasiga ko'pi bilan bir marta yangilanadi.
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { brand } = await siteSettings();
  return {
    title: brand.title,
    description: brand.description,
    applicationName: brand.name,
    manifest: '/manifest.webmanifest',
    appleWebApp: { capable: true, statusBarStyle: 'default', title: brand.shortName },
    icons: brand.icon
      ? { icon: brand.icon, apple: brand.icon }
      : { icon: '/icon.svg', apple: '/apple-touch-icon.png' },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f8fa' },
    { media: '(prefers-color-scheme: dark)', color: '#0e1116' },
  ],
};

export default async function Layout({ children }: { children: React.ReactNode }) {
  const demoMode =
    process.env.STUDYQUEST_DEMO === 'true' &&
    process.env.NODE_ENV !== 'production' &&
    !process.env.VERCEL;
  const settings = await siteSettings();
  return (
    <html lang="uz" className={inter.variable} suppressHydrationWarning>
      <head>
        {/* asosiy rang (#rrggbb — tekshirilgan qiymat) */}
        <style>{`:root{--brand:${settings.brand.accent}}`}</style>
      </head>
      <body>
        <Provider demoMode={demoMode} settings={settings}>
          {children}
        </Provider>
      </body>
    </html>
  );
}
