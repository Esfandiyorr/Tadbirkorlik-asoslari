'use client';
import { useState } from 'react';
import { ExternalLink, Eye, LockKeyhole, PencilLine } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { FileList } from '../services';
import { PayPanel } from '../pay/panel';
import { useL } from '../courses/parts';
import { sendOrderFile, servicesAct } from '../service-files';
import { HelpButton } from './help';
import { WorkViewer, type FixAsk } from './viewer';
import { stamp } from '@/lib/commerce/time';
import { money, toTiyin } from '@/lib/commerce/money';
import { FILE_ACCEPT, FILE_MAX, type ServiceOrder, type ServicesView } from '@/lib/services';

/* 📦 16.1-1: «Buyurtmalarim»dagi tayyor ish qismi — versiya, kelishilgan narx, to'langan qism, qoldiq va holatga
   qarab bitta asosiy tugma: namunani ko'rish → qolgan summani to'lash → asl faylni yuklab olish. */
const seenKey = (o: ServiceOrder) => 'us-seen-' + o.id;
const readSeen = (o: ServiceOrder) => {
  try {
    return Number(localStorage.getItem(seenKey(o))) || 0;
  } catch {
    return 0;
  }
};
export function WorkBox({
  order: o,
  pays,
  quiet,
  canCancel,
  onView,
}: {
  order: ServiceOrder;
  /** yagona to'lov oynasi shu buyurtmada ochiladi */
  pays: boolean;
  /** kartada boshqa javob kutilyapti — bu yerdagi tugmalar ikkinchi darajali */
  quiet?: boolean;
  canCancel?: boolean;
  onView: (v: ServicesView) => void;
}) {
  const { lang, request, toast } = useApp();
  const L = useL();
  const [mode, setMode] = useState<'' | 'view' | 'fix'>('');
  const [seen, setSeen] = useState(() => readSeen(o));
  const [busy, setBusy] = useState(false);
  const w = o.work;
  const key = o.uk + '/' + o.id;
  const total = o.bill ? o.bill.amount : o.total && o.agreedAt ? toTiyin(o.total) : 0;
  const paid = o.bill ? o.bill.received - o.bill.returned : o.payOk ? toTiyin(o.budget || 0) : 0;
  const rest = Math.max(0, total - paid);
  const outs = o.files.filter((f) => f.side === 'out');
  const now = outs.filter((f) => !w?.n || f.ver === w.n),
    before = outs.filter((f) => w?.n && f.ver !== w.n);
  // 🔁 shu versiyaga tuzatish so'ralgan, yangisi hali kelmagan
  const asked = w && o.status !== 'review' ? o.marks?.filter((m) => m.at > w.at).at(-1) : undefined;
  const canFix = o.status === 'review' && !o.fixAsk && !!w;
  // namuna hali ko'rilmagan — asosiy tugma «Namunani ko'rish», ko'rilgach — to'lov
  const fresh = !!w && !o.dl && !!w.pages.length && seen < w.n;
  const open = (to: 'view' | 'fix') => {
    setMode(to);
    if (!w) return;
    setSeen(w.n);
    try {
      localStorage.setItem(seenKey(o), String(w.n));
    } catch {}
  };
  async function ask(v: FixAsk) {
    if (v.file && v.file.size > FILE_MAX.in)
      return toast(
        L(
          'Fayl 10 MB dan oshmasin.',
          'Max 10 MB.',
          'Не больше 10 МБ.',
          'services.max-10-mb-2.message',
        ),
      );
    setBusy(true);
    try {
      let view = (
        await servicesAct<{ view: ServicesView }>(request, 'me', {
          op: 'revise',
          id: o.id,
          text: v.text,
          mark: v.mark,
        })
      ).view;
      if (v.file)
        try {
          await sendOrderFile(request, 'me', key, { id: o.id }, v.file);
          const r = await request('/api/services');
          if (r.ok) view = await r.json();
        } catch (e) {
          toast(
            L(
              'So‘rov yuborildi, lekin fayl yuklanmadi. «Buyurtma tafsilotlari»dan qo‘shing.',
              'The request was sent, but the file was not. Add it in “Order details”.',
              'Запрос отправлен, но файл не загрузился. Добавьте его в «Деталях заказа».',
              'services.request-was-sent-but.message',
            ) +
              ' ' +
              (e as Error).message,
          );
        }
      setMode('');
      onView(view);
      toast(
        L(
          'Tuzatish so‘raldi.',
          'Changes requested.',
          'Правка запрошена.',
          'services.changes-requested.message',
        ),
      );
    } catch (e) {
      toast((e as Error).message);
      if ((e as { code?: string }).code === 'STALE') {
        await reload();
        setMode('');
      }
    } finally {
      setBusy(false);
    }
  }
  const reload = async () => {
    const r = await request('/api/services').catch(() => null);
    if (r?.ok) onView(await r.json());
  };
  const help = (
    <HelpButton
      kind="service"
      product={key}
      brief={o.help}
      onFix={canFix ? () => open('fix') : undefined}
      canCancel={canCancel}
      onChanged={() => void reload()}
    />
  );
  // bekor qilingan buyurtma: faqat pul olingan bo'lsa yordam kerak
  if (o.status === 'cancel') return paid > 0 || o.help ? help : null;
  if (!w && !total && !pays) return help;
  return (
    <>
      <section
        className={'cr-box' + (o.dl && w ? ' is-open' : '')}
        aria-label={L('Tayyor ish', 'The work', 'Готовая работа', 'services.work.aria')}
      >
        <dl className="cr-facts">
          {w && (
            <div>
              <dt>{L('Versiya', 'Version', 'Версия', 'services.version.label')}</dt>
              <dd>
                {w.n || 1} <small>{stamp(w.at)}</small>
              </dd>
            </div>
          )}
          <div>
            <dt>
              {L(
                'Kelishilgan narx',
                'Agreed price',
                'Согласованная цена',
                'services.agreed-price.label',
              )}
            </dt>
            <dd>
              {total
                ? money(total, lang)
                : L(
                    'Hali kelishilmagan',
                    'Not agreed yet',
                    'Ещё не согласована',
                    'services.not-agreed-yet.text',
                  )}
            </dd>
          </div>
          {!!total && (
            <>
              <div>
                <dt>{L('To‘langan', 'Paid', 'Оплачено', 'services.paid.label')}</dt>
                <dd>{money(paid, lang)}</dd>
              </div>
              <div className={rest && !o.dl ? 'is-rest' : ''}>
                <dt>{L('Qoldi', 'Left to pay', 'Осталось', 'services.left-pay.label')}</dt>
                <dd>{money(o.dl && !paid ? 0 : rest, lang)}</dd>
              </div>
            </>
          )}
        </dl>
        {w?.note && <p className="cr-note">{w.note}</p>}
        {asked && (
          <p className="cr-asked" role="status">
            <PencilLine size={16} aria-hidden="true" />
            <span>
              <b>
                {L(
                  'Tuzatish so‘ralgan. Yangi versiya kelguncha shu versiya ko‘rinadi.',
                  'Changes requested. You see this version until the new one arrives.',
                  'Правка запрошена. Пока не придёт новая версия, видна эта.',
                  'services.changes-requested-wait.text',
                )}
              </b>
              {asked.text}
            </span>
          </p>
        )}
        {w && (
          <div className="cr-main">
            {!!w.pages.length && (
              <Button
                variant={fresh && !quiet ? 'default' : 'outline'}
                onClick={() => open('view')}
              >
                <Eye size={17} aria-hidden="true" />
                {L(
                  'Namunani ko‘rish',
                  'See the preview',
                  'Посмотреть образец',
                  'services.see-preview.button',
                )}
              </Button>
            )}
            {canFix && (
              <Button variant="outline" onClick={() => open('fix')}>
                <PencilLine size={17} aria-hidden="true" />
                {L(
                  'Tuzatish so‘rash',
                  'Ask for changes',
                  'Попросить правки',
                  'services.ask-for-changes-3.button',
                )}
              </Button>
            )}
          </div>
        )}
        {pays && !o.payOk && (
          <PayPanel kind="service" product={key} rest={!!w} soft={fresh || quiet} />
        )}
        {w && !o.dl && (
          <p className="cr-lock">
            <LockKeyhole size={15} aria-hidden="true" />
            {!total
              ? L(
                  'Narx hali kelishilmagan. Asl fayl narx kelishilib, to‘lov tasdiqlangach ochiladi.',
                  'The price is not agreed yet. The original opens once it is agreed and paid.',
                  'Цена ещё не согласована. Оригинал откроется после согласования и оплаты.',
                  'services.price-not-agreed-yet.text',
                )
              : w.link && !w.files.length
                ? L(
                    'Natija havolasi to‘lov to‘liq tasdiqlangach ochiladi.',
                    'The result link opens once the payment is fully confirmed.',
                    'Ссылка на результат откроется после полного подтверждения оплаты.',
                    'services.result-link-opens-once.text',
                  )
                : L(
                    'Asl fayl to‘lov to‘liq tasdiqlangach shu yerda ochiladi.',
                    'The original opens here once the payment is fully confirmed.',
                    'Оригинал откроется здесь после полного подтверждения оплаты.',
                    'services.original-opens-here-once.text',
                  )}
          </p>
        )}
        {!!now.length && (
          <FileList
            big
            files={now}
            o={key}
            word={L(
              'Asl faylni yuklab olish',
              'Download the original',
              'Скачать оригинал',
              'services.download-original.text',
            )}
          />
        )}
        {o.link && o.dl && (
          <a className="svc-link" href={o.link} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} aria-hidden="true" />{' '}
            {L(
              'Natija havolasini ochish',
              'Open the result link',
              'Открыть ссылку на результат',
              'services.open-result-link.label',
            )}
          </a>
        )}
        {!!before.length && (
          <details className="svc-details">
            <summary>
              {L(
                'Oldingi versiyalar',
                'Earlier versions',
                'Предыдущие версии',
                'services.earlier-versions.button',
              )}{' '}
              · {before.length}
            </summary>
            <FileList files={before} o={key} />
          </details>
        )}
        {mode && w && (
          <WorkViewer
            order={o}
            work={w}
            fixing={mode === 'fix'}
            busy={busy}
            accept={FILE_ACCEPT}
            onFixing={canFix ? (on) => setMode(on ? 'fix' : 'view') : undefined}
            onSend={(v) => void ask(v)}
            onClose={() => setMode('')}
          />
        )}
      </section>
      {help}
    </>
  );
}
