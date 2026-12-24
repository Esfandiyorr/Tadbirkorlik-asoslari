'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Laptop, Monitor, Moon, RefreshCw, Smartphone, Sun, Tablet, X } from 'lucide-react';
import { Button } from '../../ui/button';
import { useSkin, type SkinView } from '../../skin';
import { PAGES } from '@/lib/cms/registry';
import { BASE_SPEC, type ThemeBase, type ThemeSpec } from '@/lib/cms/theme';
import {
  ANY,
  itemId,
  liveImage,
  type ImageValue,
  type ItemRef,
  type ItemValue,
  type LayoutValue,
  type LiveImage,
  type LiveLayer,
  type LivePlan,
  type PublicCms,
  type ShownDesign,
} from '@/lib/cms/types';
import type { Data, Lang } from '@/lib/types';
import { PREVIEW_PARAM } from '../preview-gate';
import { useDesk, type Desk } from '../desk';
import { Seg } from './bits';
import { SAMPLE_ID, VIEWERS, samplePlatform, sampleView, type Viewer } from './sample';

/* 👁 Haqiqiy sayt — telefon, planshet, noutbuk yoki katta ekran o'lchamidagi oynada, sun'iy foydalanuvchi bilan.
   Oyna serverga hech narsa yubormaydi: o'qish so'rovlariga shu fayl javob beradi, yozish so'rovlari rad etiladi
   (components/cms/preview-gate.ts). Qoralama va saqlanmagan o'zgarishlar ham shu yerda ko'rinadi. */
const DEVICES = [
  { id: 'phone', name: 'Telefon', icon: Smartphone, w: 390, h: 844 },
  { id: 'tablet', name: 'Planshet', icon: Tablet, w: 820, h: 1180 },
  { id: 'laptop', name: 'Noutbuk', icon: Laptop, w: 1280, h: 800 },
  { id: 'wide', name: 'Katta ekran', icon: Monitor, w: 1920, h: 1080 },
] as const;
type Device = (typeof DEVICES)[number]['id'];
/** Serverga yozilmagan (faqat shu oynadagi) o'zgarish. */
export type LocalChange = ItemRef & { value: ItemValue; shown?: LiveImage | null };
export type PreviewProps = {
  /** ko'rib chiqiladigan dizayn */
  design?: string;
  /** konstruktordagi hali saqlanmagan sozlama (faqat yaratilgan dizayn uchun) */
  spec?: ThemeSpec;
  changes?: LocalChange[];
  /** mavsumiy ko'rinish sinovi */
  plan?: LivePlan | null;
  hash?: string;
};

/** Nashr + qoralama + saqlanmagan o'zgarishlar: bitta qatlamga. */
export function layerOf(desk: Desk, design: string, changes: LocalChange[] = []): LiveLayer {
  const all = new Map<string, LocalChange>();
  for (const x of desk.items.values()) if (x.design === design) all.set(itemId(x), x);
  for (const x of desk.drafts.values()) if (x.design === design) all.set(itemId(x), x);
  for (const x of changes) if (x.design === design) all.set(itemId(x), x);
  const out: LiveLayer = { texts: {}, images: {} };
  for (const x of all.values()) {
    if (x.kind === 'text') (out.texts[x.lang as Lang] ??= {})[x.key] = x.value as string | null;
    else if (x.kind === 'image') {
      const img = x.shown !== undefined ? x.shown : liveImage(x.value as ImageValue | null);
      if (img) out.images[x.key] = img;
    } else if (x.value) out.layout = x.value as LayoutValue;
  }
  return out;
}

/** Oyna uchun alohida xotira: administratorning brauzerdagi sozlamalariga tegilmaydi. */
function memoryStorage(seed: Record<string, string>): Storage {
  const m = new Map(Object.entries(seed));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k: string) => m.get(k) ?? null,
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
  };
}
const json = (v: unknown, status = 200) =>
  new Response(JSON.stringify(v), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
const BLOCKED = 'Bu — oldindan ko‘rish oynasi: amal bajarilmaydi va hech narsa saqlanmaydi.';
let openData: Promise<Data> | null = null;
/** Hammaga ochiq javob: hisobsiz so'raladi (cookie ham, kalit ham yuborilmaydi). */
const openGet = (path: string) => fetch(path, { credentials: 'omit', cache: 'no-store' });
const openPlatform = () =>
  (openData ??= openGet('/api/platform')
    .then(async (r) => {
      if (!r.ok) throw new Error('Ma’lumot olinmadi');
      return (await r.json()) as Data;
    })
    .catch((e) => {
      openData = null;
      throw e;
    }));

type Now = Required<Pick<PreviewProps, 'design' | 'changes'>> &
  Pick<PreviewProps, 'spec' | 'plan'> & {
    desk: Desk;
    who: Viewer;
    dark: boolean;
    lang: Lang;
    art: SkinView['art'];
    hero: string | null;
  };
function customDesign(n: Now): ShownDesign | null {
  if (!n.design.startsWith('d-')) return null;
  const t = n.desk.themes?.themes.find((x) => x.id === n.design);
  const spec = n.spec || t?.spec;
  if (!spec) return null;
  return {
    id: n.design,
    n: 0,
    name: t?.name || '',
    spec,
    layer: layerOf(n.desk, n.design, n.changes),
  };
}
async function answer(n: Now, url: URL): Promise<Response> {
  const path = url.pathname,
    view = url.searchParams.get('view');
  const custom = customDesign(n);
  const season = n.plan
    ? { ...n.plan, theme: null, layer: null, on: n.plan.mode === 'default' }
    : null;
  if (path === '/api/site/cms') {
    const pub: PublicCms = {
      rev: Date.now(),
      layers: {
        [ANY]: layerOf(n.desk, ANY, n.changes),
        asl: layerOf(n.desk, 'asl', n.changes),
        daftar: layerOf(n.desk, 'daftar', n.changes),
      },
      season:
        n.who === 'guest' && custom
          ? {
              ...(n.plan || {
                id: 'namuna',
                title: '',
                start: 0,
                end: 0,
                banner: {},
                art: null,
              }),
              design: custom.id,
              mode: 'default',
              theme: { ...custom, desc: '', cover: null, access: { mode: 'all' }, at: 0 },
              layer: custom.layer,
            }
          : null,
    };
    return json(pub);
  }
  if (path === '/api/skin') {
    if (n.who === 'guest') return json({ error: 'Kiring' }, 401);
    const v: SkinView = {
      v: 1,
      uid: SAMPLE_ID,
      module: true,
      open: true,
      free: false,
      premium: { active: n.who === 'premium', until: 0 },
      staff: false,
      skins: ['asl', 'daftar'],
      choice: n.design,
      skin: custom ? custom.spec.base : n.design === 'daftar' ? 'daftar' : 'asl',
      hero: n.hero,
      hint: false,
      art: n.art,
      designs: [],
      design: custom,
      season,
    };
    return json(v);
  }
  if (path === '/api/platform' && !view) return json(samplePlatform(await openPlatform(), n.who));
  if (path === '/api/site/content' || path === '/api/status' || path === '/api/site/edu')
    return openGet(path + url.search);
  const premium = n.who === 'premium' || n.who === 'teacher';
  if (path === '/api/platform' && view === 'library') {
    const r = await openGet(path + url.search);
    if (!r.ok || n.who === 'guest') return r;
    return json({
      ...((await r.json()) as object),
      premium: { active: premium, until: 0, staff: false },
      mine: { books: {}, days: {}, fav: {} },
    });
  }
  if (path === '/api/services' && !url.searchParams.has('admin') && !url.searchParams.has('work')) {
    const r = await openGet('/api/services');
    if (!r.ok || n.who === 'guest') return r;
    return json({ ...((await r.json()) as object), signedIn: true, balance: 0, orders: [] });
  }
  const v = n.who === 'guest' && path !== '/api/platform' ? undefined : sampleView(url, n.who);
  return v === undefined ? json({ error: BLOCKED }, 403) : json(v);
}

/** Sahifa ichidagi oyna: tayyor o'lcham va foydalanuvchi bilan. */
export function PreviewFrame({
  device,
  who,
  dark,
  lang,
  hero,
  design = 'asl',
  spec,
  changes = NONE,
  plan = null,
  hash = '#home',
  title = 'Oldindan ko‘rish',
}: PreviewProps & {
  device: Device;
  who: Viewer;
  dark: boolean;
  lang: Lang;
  hero: string | null;
  title?: string;
}) {
  const desk = useDesk();
  const { view } = useSkin();
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const now = useRef<Now>(null as unknown as Now);
  now.current = {
    desk,
    who,
    dark,
    lang,
    hero,
    design,
    spec,
    changes,
    plan,
    art: view?.art || null,
  };
  const d = DEVICES.find((x) => x.id === device)!;
  // foydalanuvchi turi yoki til almashsa — oyna yangidan ochiladi; rang, matn va rasm o'zgarsa — faqat yangilanadi
  const key = [who, lang, dark ? 1 : 0].join('-');
  const ready = !!desk.state && !!desk.themes;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const src = useMemo(() => `/?${PREVIEW_PARAM}=1&t=${key}${hash}`, [key]);
  // avval so'rovlarni to'sadigan qism o'rnatiladi, oyna shundan keyingina ochiladi
  const [armed, setArmed] = useState(false);
  const [state, setState] = useState<'wait' | 'open' | 'broken'>('wait');
  const [again, setAgain] = useState(0);
  // himoya o'rnatilgani ko'rinmaguncha oyna yopiq turadi (sekin qurilmada kod sahifadan keyin yuklanishi mumkin);
  // uzoq kutilsa — haqiqiy sahifa ko'rsatilmaydi, qayta urinish taklif qilinadi
  useEffect(() => {
    if (!ready || !armed) return;
    setState('wait');
    const from = Date.now();
    const t = setInterval(() => {
      const on = !!frame.current?.contentWindow?.__sqPreviewed;
      if (on || Date.now() - from > 25_000) {
        clearInterval(t);
        setState(on ? 'open' : 'broken');
      }
    }, 80);
    return () => clearInterval(t);
  }, [key, ready, armed, again]);
  useEffect(() => {
    install(now);
    setArmed(true);
    return () => {
      delete window.__sqPreview;
      setArmed(false);
    };
  }, []);
  useEffect(() => {
    const w = frame.current?.contentWindow;
    if (w && w.location.hash !== hash) w.location.hash = hash;
  }, [hash]);
  const stamp = JSON.stringify([
    design,
    spec,
    plan,
    changes.map((x) => [itemId(x), x.value]),
    hero,
  ]);
  useEffect(() => {
    const t = setTimeout(() => {
      const w = frame.current?.contentWindow;
      w?.dispatchEvent(new Event('sq-cms'));
      w?.dispatchEvent(new Event('sq-skin-reload'));
    }, 120);
    return () => clearTimeout(t);
  }, [stamp, desk.state, desk.themes]);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth,
        h = Math.min(innerHeight * 0.74, 860);
      if (w) setScale(Math.min(1, w / d.w, Math.max(h / d.h, 0.2)));
    };
    fit();
    const o = new ResizeObserver(fit);
    o.observe(el);
    return () => o.disconnect();
  }, [d]);
  return (
    <div className="st-frame" ref={box} data-device={device}>
      <div className="st-frame-in" style={{ width: d.w * scale, height: d.h * scale }}>
        {state === 'broken' && (
          <div className="error-state">
            <p>Ko‘rish oynasi ochilmadi.</p>
            <Button size="sm" variant="outline" onClick={() => setAgain((n) => n + 1)}>
              Qayta urinish
            </Button>
          </div>
        )}
        {state === 'wait' && <div className="skeleton st-frame-wait" />}
        {ready && armed && state !== 'broken' && (
          <iframe
            key={key + again}
            ref={frame}
            title={title}
            src={src}
            aria-busy={state === 'wait'}
            style={{
              width: d.w,
              height: d.h,
              transform: `scale(${scale})`,
              visibility: state === 'open' ? 'visible' : 'hidden',
            }}
          />
        )}
      </div>
    </div>
  );
}
const NONE: LocalChange[] = [];
function install(now: { current: Now }) {
  window.__sqPreview = (win) => {
    const w = win as Window & typeof globalThis;
    const store = memoryStorage({
      'sq-lang': now.current.lang,
      'sq-theme': now.current.dark ? 'dark' : 'light',
    });
    Object.defineProperty(w, 'localStorage', { value: store, configurable: true });
    Object.defineProperty(w, 'sessionStorage', { value: memoryStorage({}), configurable: true });
    w.fetch = async (input, init) => {
      const url = new URL(
        typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
        location.origin,
      );
      const method = (init?.method || (input as Request).method || 'GET').toUpperCase();
      if (url.origin !== location.origin || (method !== 'GET' && method !== 'HEAD'))
        return json({ error: BLOCKED }, 403);
      if (!url.pathname.startsWith('/api/')) return fetch(url, { credentials: 'omit' });
      try {
        return await answer(now.current, url);
      } catch {
        return json({ error: 'Ma’lumot olinmadi. Qayta urining.' }, 503);
      }
    };
    // tarmoqqa boshqa yo'l bilan ham chiqilmaydi
    const none = class {
      constructor() {
        throw new Error(BLOCKED);
      }
    };
    for (const k of ['WebSocket', 'EventSource', 'XMLHttpRequest'])
      Object.defineProperty(w, k, { value: none, configurable: true });
    w.navigator.sendBeacon = () => false;
    w.open = () => null;
    w.addEventListener(
      'click',
      (e) => {
        const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
        if (!a) return;
        const to = new URL(a.href, w.location.href);
        const same = to.origin === w.location.origin && to.pathname === w.location.pathname;
        // boshqa sahifa va tashqi havolalar oynadan tashqariga olib chiqmaydi
        if (!same || a.target === '_blank' || a.hasAttribute('download')) e.preventDefault();
      },
      true,
    );
    w.addEventListener(
      'submit',
      (e) => (e.target as HTMLFormElement).action !== w.location.href && e.preventDefault(),
    );
  };
}

/** Ochiladigan sahifalar: bir manzilda bir nechta guruh bo'lsa — birinchisi. */
const PLACES = [
  ...new Map(
    Object.entries(PAGES)
      .filter(([id]) => !['common', 'brand', 'menu', 'guest', 'register'].includes(id))
      .map(([, [name, h]]) => [h, name] as const)
      .reverse(),
  ),
].reverse();

/** To'liq ko'rish paneli: qurilma, foydalanuvchi, rejim, dizayn va sahifa tanlovi bilan. */
export function PreviewPanel({
  bar,
  onClose,
  fixedDesign,
  ...p
}: PreviewProps & { bar?: ReactNode; onClose?: () => void; fixedDesign?: boolean }) {
  const desk = useDesk();
  const [device, setDevice] = useState<Device>(() =>
    typeof innerWidth === 'number' && innerWidth < 760 ? 'phone' : 'laptop',
  );
  const [who, setWho] = useState<Viewer>('student');
  const [dark, setDark] = useState(false);
  const [lang, setLang] = useState<Lang>('uz');
  const [design, setDesign] = useState(p.design || 'asl');
  const [hash, setHash] = useState(p.hash || '#home');
  const [hero, setHero] = useState('neutral');
  const [again, setAgain] = useState(0);
  const base: ThemeBase =
    p.spec?.base ||
    desk.themes?.themes.find((x) => x.id === design)?.spec.base ||
    (design === 'daftar' ? 'daftar' : BASE_SPEC.asl.base);
  const close = useCallback(() => onClose?.(), [onClose]);
  return (
    <div className="st-preview">
      <div className="st-preview-bar">
        <Seg
          label="Qurilma"
          value={device}
          onChange={setDevice}
          options={DEVICES.map((x) => ({
            id: x.id,
            name: (
              <>
                <x.icon size={16} aria-hidden="true" /> <span>{x.name}</span>
              </>
            ),
          }))}
        />
        <Seg
          label="Rejim"
          value={dark ? 'dark' : 'light'}
          onChange={(v) => setDark(v === 'dark')}
          options={[
            {
              id: 'light',
              name: (
                <>
                  <Sun size={16} aria-hidden="true" /> <span>Yorug‘</span>
                </>
              ),
            },
            {
              id: 'dark',
              name: (
                <>
                  <Moon size={16} aria-hidden="true" /> <span>Qorong‘i</span>
                </>
              ),
            },
          ]}
        />
        <label>
          <span>Kim ko‘radi</span>
          <select value={who} onChange={(e) => setWho(e.target.value as Viewer)}>
            {VIEWERS.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        {!fixedDesign && (
          <label>
            <span>Dizayn</span>
            <select value={design} onChange={(e) => setDesign(e.target.value)}>
              {desk.themes?.builtins.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
              {desk.themes?.themes
                .filter((x) => x.status !== 'archived')
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        <label>
          <span>Sahifa</span>
          <select value={hash} onChange={(e) => setHash(e.target.value)}>
            {!PLACES.some(([h]) => h === hash) && <option value={hash}>Shu sahifa</option>}
            {PLACES.map(([h, name]) => (
              <option key={h} value={h}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {base === 'daftar' && who !== 'guest' && (
          <label>
            <span>Bosh sahifa illustratsiyasi</span>
            <select value={hero} onChange={(e) => setHero(e.target.value)}>
              <option value="neutral">Neytral</option>
              <option value="boy">Yigit</option>
              <option value="girl">Qiz</option>
            </select>
          </label>
        )}
        <label>
          <span>Til</span>
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="uz">O‘zbekcha</option>
            <option value="ru">Ruscha</option>
            <option value="en">Inglizcha</option>
          </select>
        </label>
        <Button size="sm" variant="ghost" onClick={() => setAgain(again + 1)}>
          <RefreshCw size={15} />
          Yangilash
        </Button>
        {bar}
        {onClose && (
          <Button size="sm" variant="outline" onClick={close}>
            <X size={16} />
            Yopish
          </Button>
        )}
      </div>
      <PreviewFrame
        key={again}
        {...p}
        {...{ device, who, dark, lang, design: fixedDesign ? p.design : design, hash }}
        hero={hero}
      />
      <p className="bo-hint">
        Namuna foydalanuvchi va namuna natijalar ko‘rsatilyapti. Bu oynada to‘lov, buyurtma,
        imtihon, ball va profil o‘zgarmaydi.
      </p>
    </div>
  );
}
