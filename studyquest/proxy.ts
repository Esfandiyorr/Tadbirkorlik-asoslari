import { NextRequest, NextResponse } from 'next/server';
import { accessCookie, maintenanceData, validAccess } from './lib/server/admin-access';
import { sitePolicy } from './lib/server/site-policy';
import {
  lessonAccessCookie,
  lessonAssetTopic,
  validLessonAccess,
} from './lib/server/course-assets';
import { standalone, moduleDisabledMessage } from './lib/server/unistay/mode';
import { standaloneApiAllowed, standalonePageAllowed } from './lib/unistay/modules';
import { GAME_CLOSED, closedGameApi, closedGamePage, oldGamesOpen } from './lib/arena/closed';

const privateHeaders = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };

function normalizedPath(pathname: string) {
  const path = decodeURIComponent(pathname).replace(/\\/g, '/').replace(/\/+/g, '/');
  return new URL(path, 'https://local.invalid').pathname;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** So'rov boshqa saytdan kelganmi (faqat brauzer yuboradigan sarlavhalar bo'yicha; protokol emas, host taqqoslanadi —
 *  ilova Caddy ortida http bilan ishlaydi). */
function crossSite(req: NextRequest) {
  const site = req.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return true;
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).host !== (req.headers.get('host') || req.nextUrl.host);
  } catch {
    return true;
  }
}

export async function proxy(req: NextRequest) {
  let path: string;
  let image = '';
  try {
    path = normalizedPath(req.nextUrl.pathname);
    const url = req.nextUrl.searchParams.get('url');
    if (path === '/_next/image' && url?.startsWith('/')) image = normalizedPath(url);
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  // 🧩 mustaqil (UZCLOUD) rejim: faqat yoqilgan modullarning API va sahifalari (lib/unistay/modules.ts)
  if (standalone()) {
    const api = path === '/api' || path.startsWith('/api/');
    if (api ? !standaloneApiAllowed(path) : !standalonePageAllowed(path))
      return api
        ? NextResponse.json(
            { error: moduleDisabledMessage, code: 'MODULE_DISABLED' },
            { status: 404, headers: privateHeaders },
          )
        : new NextResponse(moduleDisabledMessage, { status: 404, headers: privateHeaders });
    // 🛡 CSRF: ma'lumotni o'zgartiruvchi API so'rovi faqat shu saytning o'z sahifasidan (cookie SameSite=Strict
    // ham shu). Brauzer boshqa saytdan yuborsa Origin yoki Sec-Fetch-Site buni ko'rsatadi.
    if (api && !SAFE_METHODS.has(req.method) && crossSite(req))
      return NextResponse.json(
        { error: 'So‘rov manbasi noto‘g‘ri', code: 'CSRF' },
        { status: 403, headers: privateHeaders },
      );
  }
  // 🔒 09: eski o'yinlar yopilgan — sahifalari Arena'ga, yozuv so'rovlari rad etiladi (natijalarni o'qish ochiq)
  if (!oldGamesOpen()) {
    const page = closedGamePage(path);
    if (page && req.method === 'GET')
      return NextResponse.redirect(new URL('/#arena/yopiq/' + page, req.url), {
        status: 307,
        headers: privateHeaders,
      });
    if (closedGameApi(path, req.method))
      return NextResponse.json(
        { error: GAME_CLOSED, code: 'GAME_CLOSED' },
        { status: 410, headers: privateHeaders },
      );
  }
  if (path === '/api/admin-access') return NextResponse.next();
  // 🩺 texnik ishlar paytida ham holat tekshiruvi ochiq: aks holda Docker va Caddy sog'lom serverni nosoz deb
  // hisoblaydi va sayt (texnik ishlar xabari ham) umuman ochilmaydi. Javobda maxfiy ma'lumot yo'q.
  if (path === '/api/health') return NextResponse.next();
  const protectedPath =
    path === '/legacy' ||
    path.startsWith('/legacy/') ||
    path.startsWith('/api/') ||
    image.includes('/legacy/');
  const owner = validAccess(req.cookies.get(accessCookie)?.value);
  if (protectedPath && (await sitePolicy()).maintenance && !owner) {
    if (path === '/api/platform' && req.method === 'GET' && !req.nextUrl.searchParams.has('view'))
      return NextResponse.json(maintenanceData(), { headers: privateHeaders });
    return NextResponse.json(
      {
        error: 'Platforma vaqtincha yopiq. Faqat administrator kirishi mumkin.',
        code: 'ADMIN_ONLY',
      },
      { status: 403, headers: privateHeaders },
    );
  }
  const topic = lessonAssetTopic(path) || lessonAssetTopic(image);
  if (!topic) return NextResponse.next();
  if (!owner && !validLessonAccess(topic, req.cookies.get(lessonAccessCookie(topic))?.value)) {
    // Eski (nusxalangan) dars havolasi brauzerda to'g'ridan-to'g'ri ochilsa — saytdagi o'sha darsga: ruxsati bo'lsa
    // dars ochiladi, bo'lmasa kurs sahifasi ruxsat so'rashni tushuntiradi. Sayt ichidagi oyna (iframe), PDF va video
    // avvalgidek faqat ruxsat bilan.
    const dest = req.headers.get('sec-fetch-dest');
    const page =
      path.endsWith('.html') &&
      (dest === 'document' || (!dest && (req.headers.get('accept') || '').includes('text/html')));
    if (page && req.method === 'GET')
      return NextResponse.redirect(new URL('/#lesson/' + topic, req.url), {
        status: 307,
        headers: privateHeaders,
      });
    return new NextResponse('Darsga ruxsat talab qilinadi.', {
      status: 403,
      headers: privateHeaders,
    });
  }
  return NextResponse.next({ headers: privateHeaders });
}
