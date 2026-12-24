'use client';
import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, PackageCheck, PartyPopper, X } from 'lucide-react';
import { useApp } from '../provider';
import { useSkin } from '../skin';
import { StageBadge } from '../order-stage';
import { useNews, type NewsItem } from '../announcements';
import { Guard } from '../part';
import { NewsItemReader } from '../parts';
import { newsCards } from '../home-reminders';
import { tr } from '@/lib/points';
import { cleanBlocks, type BlockId } from '@/lib/cms/theme';
import { isActive, type ServiceOrder } from '@/lib/services';
import type { Season } from '@/lib/cms/types';
import { useCmsImage, useCmsLayout, useCmsPublic, useCmsSeason } from './live';
import { CmsImg, CmsSlot } from './picture';

/* 🧩 10.3: bosh sahifa bo'limlari tartibi. Dizaynda tartib belgilanmagan bo'lsa (null) — sahifa avvalgidek chiziladi.
   Belgilangan bo'lsa — shu ro'yxatdagi tayyor komponentlar aytilgan tartibda: HTML yoki kod qabul qilinmaydi.
   Yashirilgan bo'limning ma'lumoti o'chmaydi; majburiy bo'limlar (vazifalar, davom etish, eslatmalar, e'lonlar)
   yashirilmaydi — buni server ham tekshiradi (lib/cms/theme.ts LOCKED_BLOCKS). */
export function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const m = window.matchMedia(query);
    const f = () => setOn(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [query]);
  return on;
}
/** Ko'rsatiladigan bo'limlar tartibi; null — dizaynning o'z joylashuvi. */
export function useArrangement(): BlockId[] | null {
  const layout = useCmsLayout();
  const phone = useMedia('(max-width: 760px)');
  if (!layout) return null;
  const list = cleanBlocks(phone && layout.mobile ? layout.mobile : layout.desktop);
  return list.order.filter((x) => !list.hidden.includes(x));
}
type Row = 'hero' | 'cards' | 'links' | 'full';
/** Yonma-yon kelgan bir turdagi bo'limlar bitta qatorga yig'iladi (matn+rasm, kartochkalar, tezkor havolalar). */
export function Arranged({
  order,
  row,
  blocks,
  wrap,
}: {
  order: BlockId[];
  row: Partial<Record<BlockId, Row>>;
  blocks: Partial<Record<BlockId, ReactNode>>;
  wrap?: Partial<Record<Row, (children: ReactNode) => ReactNode>>;
}) {
  const groups: { row: Row; ids: BlockId[] }[] = [];
  for (const id of order) {
    if (!blocks[id]) continue;
    const r = row[id] || 'full',
      last = groups[groups.length - 1];
    if (last && last.row === r && r !== 'full') last.ids.push(id);
    else groups.push({ row: r, ids: [id] });
  }
  return (
    <div className="cms-arranged">
      {groups.map((g) => {
        const inner = g.ids.map((id) => (
          <div key={id} className={'cms-block is-' + id} data-cms-block={id}>
            <Guard quiet>{blocks[id]}</Guard>
          </div>
        ));
        return (
          <div
            key={g.ids[0]}
            className={'cms-row is-' + g.row + (g.ids.length < 2 ? ' is-one' : '')}
          >
            {wrap?.[g.row]
              ? wrap[g.row]!(inner)
              : inner.map((x) => <Fragment key={x.key}>{x}</Fragment>)}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- 🖼 banner va mavsumiy ko'rinish ---------- */
export function HomeBannerArt() {
  const img = useCmsImage('home.banner');
  const [broken, setBroken] = useState('');
  if (!img || broken === img.src) return null;
  return (
    <div className="cms-banner" data-cms-slot="home.banner">
      <CmsImg
        img={img}
        sizes="(max-width: 1240px) 96vw, 1240px"
        priority
        onError={() => setBroken(img.src)}
      />
    </div>
  );
}
/** Mavsumiy ko'rinish (Navro'z, Yangi yil …): matnli banner, maxsus rasm va o'zi yoqish/o'chirish tugmasi. */
export function SeasonBanner() {
  const { lang, data, toast } = useApp();
  const mine = useCmsSeason();
  const pub = useCmsPublic();
  const { setSeason } = useSkin();
  const [closed, setClosed] = useState('');
  const [busy, setBusy] = useState(false);
  const signedIn = !!data?.user;
  const season: (Omit<Season, 'theme'> & { on?: boolean }) | null | undefined = signedIn
    ? mine
    : pub.season;
  if (!season || closed === season.id) return null;
  const text = season.banner[lang] || season.banner.uz || season.title;
  const flip = async (on: boolean) => {
    setBusy(true);
    try {
      await setSeason(season.id, on);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={'cms-season' + (season.art ? ' has-art' : '')} role="note">
      {season.art ? (
        <CmsImg img={season.art} className="cms-season-art" sizes="140px" />
      ) : (
        <PartyPopper size={26} aria-hidden="true" />
      )}
      <p>{text}</p>
      {signedIn && (
        <button
          type="button"
          className="cms-season-go"
          disabled={busy}
          onClick={() => void flip(!mine?.on)}
        >
          {mine?.on
            ? tr(lang, 'Odatdagi ko‘rinish', 'Usual look', 'Обычный вид', 'home.season-off.button')
            : tr(
                lang,
                'Bayram ko‘rinishini yoqish',
                'Try the holiday look',
                'Включить праздничный вид',
                'home.season-on.button',
              )}
        </button>
      )}
      <button
        type="button"
        className="cms-season-x"
        aria-label={tr(lang, 'Yopish', 'Close', 'Закрыть', 'home.season-close.aria')}
        onClick={() => setClosed(season.id)}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
}
/** Hamma dizaynda bosh sahifaning eng tepasida. Nashr qilinmagan bo'lsa — hech narsa chizilmaydi. */
export function HomeTop() {
  return (
    <>
      <SeasonBanner />
      <HomeBannerArt />
    </>
  );
}

/** Talaba illustratsiyasi (asl ko'rinishda): administrator rasm qo'ygan bo'lsa chiqadi. */
export function PlacedHero() {
  return (
    <div className="cms-hero-art">
      <CmsSlot slot="home.hero.neutral" sizes="(max-width: 760px) 92vw, 480px" />
    </div>
  );
}

/* ---------- 📣 e'lonlar va buyurtmalar bo'limi ---------- */
export function HomeNews() {
  const { lang } = useApp();
  const { data: news } = useNews();
  const [reading, setReading] = useState<NewsItem | null>(null);
  const cards = newsCards(news?.news, setReading);
  const items = [...cards.first, ...cards.rest];
  return (
    <section className="panel cms-card">
      <h2>{tr(lang, 'E’lonlar', 'Announcements', 'Объявления', 'home.announcements-2.title')}</h2>
      {items.length ? (
        <ul className="cms-list">
          {items.map((x) => (
            <li key={x.key}>
              <button type="button" aria-haspopup="dialog" onClick={x.go}>
                <span>{x.title}</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          {tr(
            lang,
            'Hozircha e’lon yo‘q.',
            'No announcements yet.',
            'Пока объявлений нет.',
            'home.no-announcements-yet-2.empty',
          )}
        </p>
      )}
      {reading && <NewsItemReader item={reading} onClose={() => setReading(null)} />}
    </section>
  );
}
/** Tugallanmagan buyurtmalar (haqiqiy holati bilan). Ma'lumot olinmasa — «0» emas, aniq xabar va «Qayta urinish». */
export function HomeOrders() {
  const { lang, request, data } = useApp();
  const [orders, setOrders] = useState<ServiceOrder[] | null>(null),
    [failed, setFailed] = useState(false),
    [again, setAgain] = useState(0);
  const uid = data?.user?.id || '';
  const on = !!uid && !!data?.servicesShown && !data?.user?.closed?.includes('services');
  useEffect(() => {
    if (!on) return;
    let stop = false;
    setFailed(false);
    request('/api/services')
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const v = (await r.json()) as { orders?: ServiceOrder[] };
        if (!stop) setOrders((v.orders || []).filter((x) => isActive(x.status)));
      })
      .catch(() => !stop && setFailed(true));
    return () => {
      stop = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, uid, again]);
  if (!on) return null;
  return (
    <section className="panel cms-card">
      <h2>{tr(lang, 'Buyurtmalarim', 'My orders', 'Мои заказы', 'home.my-orders.title')}</h2>
      {failed ? (
        <p className="cms-failed" role="alert">
          {tr(
            lang,
            'Ma’lumot olinmadi.',
            'Could not load.',
            'Не удалось загрузить.',
            'home.orders-failed.error',
          )}{' '}
          <button type="button" onClick={() => setAgain(again + 1)}>
            {tr(lang, 'Qayta urinish', 'Try again', 'Повторить', 'home.orders-retry.button')}
          </button>
        </p>
      ) : !orders ? (
        <div className="loading-line" aria-hidden="true" />
      ) : orders.length ? (
        <ul className="cms-list">
          {orders.slice(0, 4).map((o) => (
            <li key={o.id}>
              <a href="#services/mine">
                <span>{o.title}</span>
                {o.stage && <StageBadge stage={o.stage} />}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          <PackageCheck size={18} aria-hidden="true" />{' '}
          {tr(
            lang,
            'Ochiq buyurtmangiz yo‘q.',
            'You have no open orders.',
            'Открытых заказов нет.',
            'home.no-open-orders.empty',
          )}
        </p>
      )}
    </section>
  );
}
