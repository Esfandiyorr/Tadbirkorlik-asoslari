/* 11-topshiriq o'lchovi (laboratoriya). Faqat mahalliy sinov serveri va sun'iy hisoblar bilan ishlating.
     TEZ_STATE=seanslar.json node olchov-11.cjs <manzil> <tarmoq> <sahifalar|hammasi> <necha marta> [chiqish.json]
   Tarmoq: sekin (150 ms, 1,6 Mbit/s), 4g (60 ms, 9 Mbit/s), kabel (kompyuter, 20 ms, 40 Mbit/s).
   «sovuq» — bo'sh kesh, «takror» — o'sha brauzerda ikkinchi ochilish. O'rtacha — mediana. */
const { chromium } = require('playwright');
const fs = require('fs');
const [, , BASE, net, which, times, out] = process.argv;
const N = Number(times || 3);
const state = JSON.parse(fs.readFileSync(process.env.TEZ_STATE, 'utf8'));
const NET = { sekin: [150, 1.6e6 / 8, 4], '4g': [60, 9e6 / 8, 4], kabel: [20, 40e6 / 8, 1] };
/* nomi: [hisob, manzil, mazmun ko'rindi deb hisoblanadigan element, bosib ko'riladigan element] */
const PAGES = {
  kirish: [null, '/#login', '#us-login', '#us-login'],
  'bugun-asl': ['tez.odam', '/#home', '.hb-name', '.theme-switch, .icon-button, header button'],
  'bugun-daftar': ['tez.daftar', '/#home', '.dh-hello', 'header button'],
  kurslar: ['tez.odam', '/#courses', '.course-card', 'header button'],
  dars: ['tez.odam', '/#lesson/m1', '.native-document h1', '.reader-toolbar button >> nth=-1'],
  kutubxona: ['tez.odam', '/#library', '.lib-spot, .lib-card', '.lib-search input'],
  xizmat: ['tez.odam', '/#services', '.svc-grid > *', '.lib-search input'],
  'bugungi-ishlar': ['tez.admin', '/#ishlar', '.dk-tile', '.dk-tile'],
};
const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
const observe = () => {
  const w = window;
  w.__m = { lcp: 0, el: '', cls: 0, tbt: 0, inp: 0 };
  const on = (type, f, o) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(f)).observe({ type, buffered: true, ...o });
    } catch {}
  };
  on('largest-contentful-paint', (e) => {
    w.__m.lcp = e.startTime;
    w.__m.el = String(e.element?.className || e.element?.tagName || e.url || '?').slice(0, 40);
  });
  on('layout-shift', (e) => e.hadRecentInput || (w.__m.cls += e.value));
  on('longtask', (e) => (w.__m.tbt += e.duration - 50));
  on('event', (e) => e.interactionId && (w.__m.inp = Math.max(w.__m.inp, e.duration)), { durationThreshold: 16 });
};
async function open(context, url, sel, press) {
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  const [latency, speed, cpu] = NET[net];
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency, downloadThroughput: speed, uploadThroughput: speed / 2 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
  const kind = {}, size = {}, api = [], cached = new Set();
  cdp.on('Network.requestServedFromCache', (e) => cached.add(e.requestId));
  cdp.on('Network.responseReceived', (e) => {
    kind[e.requestId] = /^(Fetch|XHR)$/.test(e.type) ? 'api' : e.type;
    if (e.response.fromDiskCache) cached.add(e.requestId);
    if (e.response.url.includes('/api/')) api.push(new URL(e.response.url).pathname + new URL(e.response.url).search + ' ' + e.response.status);
  });
  let js = 0;
  cdp.on('Network.dataReceived', (e) => kind[e.requestId] === 'Script' && (js += e.dataLength));
  cdp.on('Network.loadingFinished', (e) => {
    if (cached.has(e.requestId)) return;
    const s = (size[kind[e.requestId] || '?'] ||= [0, 0]);
    s[0]++;
    s[1] += e.encodedDataLength;
  });
  await page.addInitScript(observe);
  await page.goto(BASE + url, { waitUntil: 'commit' });
  await page.locator(sel).first().waitFor({ timeout: 60000 });
  const ready = await page.evaluate(() => performance.now());
  // tarmoq tinchiguncha (yoki 6 s): keyin keladigan rasm va sakrash ham hisobga kiradi
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {});
  await page.waitForTimeout(700);
  const m = await page.evaluate(() => ({ ...window.__m }));
  await page.locator(press).first().click({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(400);
  const inp = await page.evaluate(() => window.__m.inp);
  await page.close();
  const sum = (i) => Object.values(size).reduce((s, v) => s + v[i], 0);
  return { ready, lcp: m.lcp, el: m.el, cls: m.cls, tbt: m.tbt, inp, req: sum(0), kb: sum(1) / 1024, js: (size.Script?.[1] || 0) / 1024, jsRaw: js / 1024, css: (size.Stylesheet?.[1] || 0) / 1024, img: (size.Image?.[1] || 0) / 1024, api };
}
(async () => {
  const browser = await chromium.launch();
  const all = {};
  for (const name of which === 'hammasi' ? Object.keys(PAGES) : which.split(',')) {
    const [who, url, sel, press] = PAGES[name];
    const rows = { sovuq: [], takror: [] };
    for (let n = 0; n < N; n++) {
      const context = await browser.newContext(
        net === 'kabel' ? { viewport: { width: 1366, height: 768 } } : { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
      );
      if (who) await context.addCookies(state[who]);
      for (const k of ['sovuq', 'takror']) rows[k].push(await open(context, url, sel, press));
      await context.close();
    }
    for (const k of ['sovuq', 'takror']) {
      const g = (f) => med(rows[k].map((r) => r[f]));
      const r = { ready: +(g('ready') / 1000).toFixed(2), lcp: +(g('lcp') / 1000).toFixed(2), el: rows[k][0].el, cls: +g('cls').toFixed(3), inp: g('inp'), tbt: Math.round(g('tbt')), req: g('req'), kb: Math.round(g('kb')), js: Math.round(g('js')), jsRaw: Math.round(g('jsRaw')), css: Math.round(g('css')), img: Math.round(g('img')) };
      (all[name] ||= {})[k] = r;
      console.log(`${net} ${name} ${k}: ochildi ${r.ready}s | LCP ${r.lcp}s [${r.el}] | CLS ${r.cls} | INP ${r.inp} | TBT ${r.tbt} | ${r.req} so'rov ${r.kb} KB | JS ${r.js} KB (ochilgani ${r.jsRaw}) | CSS ${r.css} | rasm ${r.img}`);
    }
    const c = {};
    rows.sovuq[0].api.forEach((x) => (c[x] = (c[x] || 0) + 1));
    all[name].api = c;
  }
  await browser.close();
  if (out) fs.writeFileSync(out, JSON.stringify(all, null, 1));
})().catch((e) => { console.error(String(e).slice(0, 600)); process.exit(1); });
