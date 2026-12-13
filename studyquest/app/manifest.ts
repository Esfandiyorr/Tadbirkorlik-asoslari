import type { MetadataRoute } from 'next';
import { siteSettings } from '@/lib/server/site-settings';

/* 📱 Telefon ilovasi (PWA) ma'lumoti: nom, tavsif, rang va belgilar «Brending» sozlamasidan olinadi.
   Manzil o'zgarmaydi (/manifest.webmanifest) — o'rnatilgan ilovalar va Play Market ilovasi shu manzilni o'qiydi. */
export const revalidate = 60;

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { brand } = await siteSettings();
  const icons: MetadataRoute.Manifest['icons'] = brand.icon
    ? [
        { src: brand.icon, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: brand.icon, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ]
    : [
        { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ];
  return {
    name: brand.name,
    short_name: brand.shortName,
    description: brand.description,
    id: '/',
    lang: 'uz',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    categories: ['education'],
    background_color: '#f7f8fa',
    theme_color: brand.accent,
    shortcuts: [
      { name: 'Kurslar', url: '/#courses' },
      { name: 'Kutubxona', url: '/#library' },
      { name: 'Arena', url: '/#arena' },
    ],
    icons,
  };
}
