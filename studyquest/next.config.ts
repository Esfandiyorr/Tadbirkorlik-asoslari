import type { NextConfig } from 'next';
const STATIC = 'public, max-age=86400, stale-while-revalidate=604800',
  WEEK = 'public, max-age=604800, stale-while-revalidate=2592000';
/* 🐘 Mustaqil rejim uchun yig'ish (yangi server): Firebase kodi brauzerga umuman yuklanmaydi — lib/no-firebase.ts.
   Eski (Firebase) rejimdagi yig'ishga ta'sir qilmaydi. */
const standalone =
  process.env.UNISTAY_BACKEND === 'postgres' || process.env.NEXT_OUTPUT === 'standalone';
const config: NextConfig = {
  // 🐳 UZCLOUD (Docker): NEXT_OUTPUT=standalone bilan yig'ilganda — mustaqil server.js (deploy/uzcloud/Dockerfile).
  // Vercel yig'ishiga ta'sir qilmaydi.
  ...(process.env.NEXT_OUTPUT === 'standalone' ? { output: 'standalone' as const } : {}),
  poweredByHeader: false,
  // 📎 kurs videosi va fayli 20 MB gacha: proxy.ts o'tkazadigan tana chegarasi (standart — 10 MB, ortig'ini kesib
  // tashlaydi). Undan kattasini Caddy (25 MB) va har yo'lning o'zi qaytaradi.
  experimental: { proxyClientMaxBodySize: '22mb' },
  // 🖼 16.1: tayyor ish namunasi PDF'dan serverda yasaladi. Kutubxona alohida oqimda (worker) ish papkasidagi
  // node_modules'dan ochiladi — kuzatuvchi buni ko'rmaydi, shuning uchun fayllari shu yerda aytiladi.
  // 📄 19: CV shu yerda yasaladi — PDF kutubxonasi yig'ilmaga qo'shilmasdan node_modules'dan, shriftlari assets/fonts dan
  // o'qiladi.
  serverExternalPackages: ['pdfkit'],
  outputFileTracingIncludes: {
    '/api/passport': ['assets/fonts/*', 'node_modules/pdfkit/js/data/*'],
    ...Object.fromEntries(
      ['/api/services', '/api/order-care'].map((r) => [
        r,
        [
          'node_modules/@hyzyla/pdfium/package.json',
          'node_modules/@hyzyla/pdfium/dist/index.cjs',
          'node_modules/@hyzyla/pdfium/dist/pdfium.wasm',
          'node_modules/@hyzyla/pdfium/dist/vendor/**/*',
        ],
      ]),
    ),
  },
  allowedDevOrigins: ['127.0.0.1', 'localhost'],
  turbopack: {
    root: process.cwd(),
    ...(standalone
      ? {
          resolveAlias: {
            'firebase/app': './lib/no-firebase.ts',
            'firebase/auth': './lib/no-firebase.ts',
          },
        }
      : {}),
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          {
            key: 'Content-Security-Policy',
            value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
          },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      // ⚡ Statik fayllar: Vercel odatda «max-age=0» beradi — telefon har tashrifda har bir rasmni qayta so'raydi.
      // Rasm, video, PDF: 1 kun keshdan, keyingi 7 kun fonda yangilanadi. ?v=… versiyali skriptlar — 1 yil.
      ...[
        '/art/:path*',
        '/covers/:path*',
        '/avatars/:path*',
        '/brands/:path*',
        '/legacy/fayllar/:path*',
      ].map((source) => ({
        source,
        headers: [{ key: 'Cache-Control', value: STATIC }],
      })),
      {
        source:
          '/:name(unistay-logo|unistay-wordmark|unistay-wordmark-dark|icon|icon-192|icon-512|maskable-512|apple-touch-icon|terdu-logo|premium-belgi).:ext(svg|png|webp)',
        headers: [{ key: 'Cache-Control', value: STATIC }],
      },
      // slaydlardagi rasm: har slaydda qayta so'ralmasin
      {
        source: '/legacy/:name(logo_tersu).:ext(png)',
        headers: [{ key: 'Cache-Control', value: STATIC }],
      },
      { source: '/pdfjs/:path*', headers: [{ key: 'Cache-Control', value: WEEK }] },
      {
        source:
          '/legacy/:name(demo-guard|embed|rt-auth|bridge|native-engine|live-player|pwa).:ext(js|css)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=600, stale-while-revalidate=86400' },
        ],
      },
      {
        source: '/legacy/:file*',
        has: [{ type: 'query', key: 'v' }],
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      // API javoblari odatda shaxsiy — keshlanmaydi. Istisno: ochiq va o'zi qisqa kesh belgilaydiganlar
      // (Sayt boshqaruvi: /api/site/*; e'lonlar oynasi va kirish dizayni: /api/platform?view=news|loginDesign).
      {
        source: '/api/:path((?!site/).*)',
        missing: [{ type: 'query', key: 'view', value: '(?:news|loginDesign)' }],
        headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
      },
    ];
  },
};
export default config;
