import type { Metadata, Viewport } from 'next';
import { Provider } from '@/components/provider';
import './globals.css';
import './platform.css';
import './learning-ux.css';
import './unistay-ui.css';
import './auth-login.css';
import './edu.css';
import './arena.css';
import './arena-hub.css';
import './motion.css';
import './refresh.css';
import './cabinet.css';
import './skins.css';
import './daftar-icons.css';
import './cms-fonts.css';
import './cms-theme.css';
import './admin-desk.css';
import './services-deal.css';
import './menu.css';
import './site-footer.css';
import './search.css';
import './pay.css';
import './courses.css';
import './care.css';
import './join.css';
import './grants.css';
import './passport.css';
export const metadata: Metadata = {
  title: 'Unistay',
  description:
    'Unistay — o‘quv va xizmatlar platformasi: kurslar, jonli test va o‘yinlar, foydalanuvchilar bir-biriga xizmat ko‘rsatib pul ishlaydigan bozor.',
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Unistay' },
  // ?v — belgi almashganda oshiriladi: brauzer eski nusxani ko'rsatib turmasin
  icons: { icon: '/icon.svg?v=2', apple: '/apple-touch-icon.png?v=2' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#7c3aed' };
/* ⚡ 11: mustaqil rejimda hisob ma'lumoti va tanlangan dizayn sahifa bilan bir vaqtda so'raladi — kod yuklanib
   bo'lishini kutmasdan (sekin internetda bir necha yuz millisoniya). Javob faqat shu oynada, xotirada turadi:
   umumiy keshga yozilmaydi (no-store). Oldindan ko'rish oynasida (iframe) ishlamaydi — components/early-data.ts. */
const EARLY = `(function(){try{if(window.parent!==window)return;var f=function(u){return fetch(u,{credentials:'same-origin',cache:'no-store'}).catch(function(){return null})};window.__sqEarly={at:Date.now(),platform:f('/api/platform'),skin:f('/api/skin')}}catch(e){}})()`;
export default function Layout({ children }: { children: React.ReactNode }) {
  const standaloneMode = process.env.UNISTAY_BACKEND === 'postgres';
  const demoMode =
    !standaloneMode &&
    process.env.STUDYQUEST_DEMO === 'true' &&
    process.env.NODE_ENV !== 'production' &&
    !process.env.VERCEL;
  return (
    <html lang="uz" suppressHydrationWarning>
      <body>
        {standaloneMode && <script dangerouslySetInnerHTML={{ __html: EARLY }} />}
        <Provider demoMode={demoMode} standaloneMode={standaloneMode}>
          {children}
        </Provider>
      </body>
    </html>
  );
}
