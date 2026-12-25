'use client';
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, PackageOpen, Play, Send, Upload } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Chat, FileList } from '../services';
import { sendOrderFile, servicesAct } from '../service-files';
import { StageBadge, StageNow, StageTrack, Terms, orderKind } from '../order-stage';
import { MoveState, Notes } from '../backoffice/order-desk';
import { PartyCases, usePartyCases } from '../care/party-cases';
import { StaffWorks } from '../care/staff-works';
import { MyMakerPage } from './my-maker';
import { LoadFail, isStale, timeText, useAdminData } from './kit';
import {
  FILES_PER_ORDER,
  FILE_ACCEPT,
  FILE_MAX,
  type WorkOrder,
  type WorkView,
} from '@/lib/services';

/* 🧑‍🔧 10: xizmat ijrochisining ish joyi (#ishlar/buyurtma) — faqat o'ziga biriktirilgan buyurtmalar.
   To'lov, chek va buyurtmachining aloqa ma'lumoti serverdan kelmaydi. */
export function WorkOrders({ initial = '' }: { initial?: string }) {
  const [tab, setTab] = useState<'orders' | 'page'>('orders');
  return (
    <>
      <div className="bo-subtabs" role="tablist">
        {(
          [
            ['orders', 'Buyurtmalar'],
            ['page', 'Mening sahifam'],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-on' : ''}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 'orders' ? <WorkList initial={initial} /> : <MyMakerPage />}
    </>
  );
}

function WorkList({ initial }: { initial: string }) {
  const { data, setData, error, busy, load } = useAdminData<WorkView>('/api/services?work=1');
  const [open, setOpen] = useState(initial);
  useEffect(() => setOpen(initial), [initial]);
  if (error)
    return <LoadFail detail={error.message} retry={() => void load()} busy={busy === 'load'} />;
  if (!data) return <div className="skeleton" style={{ height: 180 }} />;
  const current = data.orders.find((o) => o.uk + '/' + o.id === open);
  if (current)
    return (
      <WorkPane
        key={open}
        order={current}
        onBack={() => {
          setOpen('');
          if (initial) location.hash = 'ishlar/buyurtma';
        }}
        onData={setData}
        reload={load}
      />
    );
  if (!data.orders.length)
    return (
      <div className="dk-empty">
        <PackageOpen size={26} aria-hidden="true" />
        <b>Sizga biriktirilgan buyurtma yo‘q</b>
        <p>Administrator buyurtma biriktirsa, bildirishnoma keladi va shu yerda chiqadi.</p>
      </div>
    );
  return (
    <ul className="wo-list">
      {data.orders.map((o) => (
        <li key={o.uk + o.id}>
          <button type="button" onClick={() => setOpen(o.uk + '/' + o.id)}>
            <span>
              <b>{o.title}</b>
              <small>
                {orderKind('uz', o)} · {o.name}
                {o.ready || o.due ? ` · muddat ${o.ready || o.due}` : ''}
              </small>
            </span>
            <StageBadge stage={o.stage} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function WorkPane({
  order: o,
  onBack,
  onData,
  reload,
}: {
  order: WorkOrder;
  onBack: () => void;
  onData: (v: WorkView) => void;
  reload: () => Promise<void>;
}) {
  const { request, toast } = useApp();
  const [busy, setBusy] = useState('');
  const [progress, setProgress] = useState('');
  const [link, setLink] = useState(o.link || '');
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);
  async function act(input: Record<string, unknown>, key: string, done?: string) {
    setBusy(key);
    try {
      const r = await servicesAct<{ work: WorkView }>(request, 'work', {
        uk: o.uk,
        id: o.id,
        ...input,
      });
      onData(r.work);
      if (done) toast(done);
      return true;
    } catch (e) {
      toast((e as Error).message);
      if (isStale(e)) await reload();
      return false;
    } finally {
      setBusy('');
    }
  }
  async function upload(list: FileList | null) {
    const files = Array.from(list || []);
    if (!files.length) return;
    setBusy('upload');
    try {
      for (const [i, f] of files.entries()) {
        if (f.size > FILE_MAX.out) {
          toast('Fayl 30 MB dan oshmasin: ' + f.name);
          continue;
        }
        await sendOrderFile(request, 'work', o.uk + '/' + o.id, { uk: o.uk, id: o.id }, f, (x) =>
          setProgress(`${i + 1}/${files.length} · ${Math.round(x * 100)}%`),
        );
      }
    } catch (e) {
      toast((e as Error).message);
    } finally {
      await reload();
      setBusy('');
      setProgress('');
    }
  }
  const ins = o.files.filter((f) => f.side === 'in'),
    outs = o.files.filter((f) => f.side === 'out');
  const mine = o.stage === 'accepted' || o.stage === 'work';
  const key = o.uk + '/' + o.id;
  return (
    <article className="wo panel" aria-labelledby="wo-h">
      <button type="button" className="ask-back" onClick={onBack}>
        <ArrowLeft size={16} /> Buyurtmalarim
      </button>
      <header>
        <h2 id="wo-h" ref={head} tabIndex={-1}>
          {o.title}
        </h2>
        <p className="muted">
          {orderKind('uz', o)} · {o.name}
          {o.group ? ` (${o.group})` : ''} · {timeText(o.at)}
          {o.ready || o.due ? ` · muddat ${o.ready || o.due}` : ''}
          {o.fixes !== undefined ? ` · tuzatish ${o.fixUsed || 0}/${o.fixes}` : ''}
        </p>
      </header>
      <StageTrack stage={o.stage} />
      <StageNow stage={o.stage} />
      {o.terms && (
        <Terms
          hidePrice
          price={o.terms.price}
          days={o.terms.days}
          result={o.terms.result}
          dir={o.terms.dir}
        />
      )}
      {o.care && <OrderCases product={key} />}
      <MoveState order={o} act={act} busy={!!busy} />
      <Chat
        msgs={o.msgs}
        me="team"
        open
        lead={{
          head: orderKind('uz', o) + ' · ' + o.title,
          text: o.text,
          at: o.at,
          extra: ins.length ? <FileList files={ins} o={key} /> : undefined,
        }}
        send={
          o.status === 'work' || o.status === 'review'
            ? (text) => act({ op: 'msg', text }, 'msg')
            : undefined
        }
      />
      {o.status !== 'done' && (
        <section className="svc-deliver" aria-label="Tayyor ish">
          <b className="svc-sub">Tayyor ish</b>
          {outs.length ? (
            <FileList
              files={outs}
              o={key}
              remove={
                mine
                  ? async (f) => {
                      await act({ op: 'unfile', fid: f.id }, 'unfile');
                    }
                  : undefined
              }
            />
          ) : (
            <p className="muted">Hali fayl yuklanmagan.</p>
          )}
          {mine && outs.length < FILES_PER_ORDER.out && (
            <label className="svc-attach-btn is-small">
              <Upload size={15} /> {progress || 'Fayl yuklash'}
              <input
                type="file"
                multiple
                accept={FILE_ACCEPT}
                disabled={!!busy}
                onChange={(e) => {
                  void upload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          )}
          {mine && (
            <form
              className="svc-msg-form"
              onSubmit={(e) => {
                e.preventDefault();
                void act({ op: 'link', link: link.trim() }, 'link', 'Saqlandi.');
              }}
            >
              <input
                className="input"
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://…"
                aria-label="Natija havolasi"
              />
              <Button type="submit" size="sm" variant="outline" disabled={!!busy}>
                Saqlash
              </Button>
            </form>
          )}
          {o.link && (
            <a className="svc-link" href={o.link} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={14} /> {o.link}
            </a>
          )}
          <div className="od-row">
            {o.stage === 'accepted' && (
              <Button
                size="sm"
                variant={o.care && o.files.length ? 'outline' : 'default'}
                disabled={!!busy}
                onClick={() => void act({ op: 'start' }, 'start', 'Ish boshlandi.')}
              >
                <Play size={14} aria-hidden="true" /> Ishni boshlash
              </Button>
            )}
            {mine && !o.care && (
              <Button
                size="sm"
                variant={o.stage === 'accepted' ? 'outline' : 'default'}
                disabled={!!busy || !(outs.length || o.link)}
                onClick={() =>
                  void act({ op: 'submit' }, 'submit', 'Administratorga tekshirishga yuborildi.')
                }
              >
                <Send size={14} aria-hidden="true" /> Tekshirishga yuborish
              </Button>
            )}
          </div>
          {o.care && (
            <StaffWorks
              order={o}
              who="exec"
              can={mine}
              onDone={(v) => onData(v as WorkView)}
              reload={reload}
            />
          )}
          {!mine && o.status === 'work' && (
            <p className="muted">
              {o.stage === 'check'
                ? 'Administrator ishni tekshiryapti.'
                : 'Administrator buyurtmani qabul qilgach ishni boshlaysiz.'}
            </p>
          )}
        </section>
      )}
      <Notes notes={o.notes} act={act} busy={!!busy} />
    </article>
  );
}
/** 🛟 Shu buyurtma bo'yicha administrator savoli yoki qarori (bo'lsa). */
function OrderCases({ product }: { product: string }) {
  const { cases, setCases } = usePartyCases();
  const mine = cases?.filter((c) => c.product === product);
  return mine?.length ? <PartyCases cases={mine} onCases={setCases} /> : null;
}
