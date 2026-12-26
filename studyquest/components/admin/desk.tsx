'use client';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlarmClock,
  ArrowRight,
  BookCheck,
  CalendarCheck,
  CalendarClock,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileWarning,
  Library,
  Megaphone,
  MessageCircle,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Search,
  ServerCrash,
  ShoppingBag,
  Trash2,
  TriangleAlert,
  UserRoundCheck,
  type LucideIcon,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { StaffActivity } from '../staff-activity';
import { SECTION_TITLE, type Section } from '@/lib/admin/duties';
import {
  BUCKETS,
  BUCKET_TITLE,
  NEXT_LABEL,
  TILES,
  TILE_INFO,
  bucketOf,
  countOf,
  dayEnd,
  pageOf,
  pickTasks,
  tileValue,
  topTask,
  type Bucket,
  type ListId,
  type Task,
  type TaskFilter,
  type TaskPerson,
  type TaskSort,
  type TasksView,
  type Tile,
} from '@/lib/admin/tasks';
import {
  Confirm,
  LoadFail,
  Pager,
  Sheet,
  fromLocalInput,
  isStale,
  timeText,
  toLocalInput,
  useAdminData,
} from './kit';

/* ✅ 10: «Bugungi ishlar» — xodim kirganda birinchi ochiladigan sahifa: kim, qaysi kun, eng muhim ish, shoshilinchlar,
   ko'rsatkichlar (har biri o'z ro'yxatini ochadi) va hamma ishlar. Sonlar va ro'yxat bitta qoidadan
   (lib/admin/tasks.ts), manba javob bermasa 0 emas, «Ma'lumot olinmadi» chiqadi. */
const DAY = 86400_000;
const TILE_ICON: Record<Tile, LucideIcon> = {
  today: CalendarCheck,
  overdue: AlarmClock,
  unanswered: MessageCircle,
  orders: ShoppingBag,
  submissions: ClipboardCheck,
  review: BookCheck,
  files: FileWarning,
  errors: ServerCrash,
};
const MONTHS = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];
const WEEK = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'];
const local = (t: number) => new Date(t + 5 * 3600_000);
const dateText = (t: number) => {
  const d = local(t);
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}, ${WEEK[d.getUTCDay()]}`;
};
const dayText = (t: number) => {
  const d = local(t);
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}`;
};
const greeting = (t: number) => {
  const h = local(t).getUTCHours();
  return h < 5 ? 'Xayrli tun' : h < 11 ? 'Xayrli tong' : h < 18 ? 'Xayrli kun' : 'Xayrli kech';
};
const newRid = () => {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => x.toString(36).padStart(2, '0')).join('');
};

type Dialog =
  | { kind: 'form'; task?: Task }
  | { kind: 'assign'; tasks: Task[] }
  | { kind: 'later'; tasks: Task[] }
  | { kind: 'done'; tasks: Task[] }
  | { kind: 'remove'; task: Task };

/** Ish ochilib qaytilganda tanlangan ro'yxat va filtr joyida tursin (sahifa yangilanguncha). */
let kept: { filter: TaskFilter; page: number } | null = null;

export function DeskHome({ onOff }: { onOff?: () => void }) {
  const { toast } = useApp();
  const { data, setData, error, busy, setBusy, load, send } =
    useAdminData<TasksView>('/api/admin/tasks');
  const [filter, setFilter] = useState<TaskFilter>(
    kept?.filter || { list: 'open', section: '', who: '', q: '', sort: 'main' },
  );
  const [page, setPage] = useState(kept?.page || 1);
  const [picked, setPicked] = useState<string[]>([]);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [tick, setTick] = useState(0);
  const listRef = useRef<HTMLElement>(null);
  const loadedAt = useRef(0);
  // server soati: qurilma vaqti noto'g'ri bo'lsa ham kun va muddat to'g'ri hisoblanadi
  const shift = useRef(0);
  useEffect(() => {
    if (!data) return;
    loadedAt.current = Date.now();
    shift.current = data.now - Date.now();
    setTick((n) => n + 1);
  }, [data]);
  const now = useMemo(() => Date.now() + shift.current, [tick, data]);
  useEffect(() => {
    kept = { filter, page };
  }, [filter, page]);
  // bo'lim o'chirilgan (UNISTAY_MODULES=-admin-tasks) — panel eski ko'rinishiga qaytadi
  const off = (error as { code?: string } | null)?.code === 'MODULE_DISABLED';
  useEffect(() => {
    if (off) onOff?.();
  }, [off, onOff]);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    const back = () => {
      if (document.visibilityState === 'visible' && Date.now() - loadedAt.current > 60_000)
        void load();
    };
    document.addEventListener('visibilitychange', back);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', back);
    };
  }, [load]);

  const choose = useCallback((patch: Partial<TaskFilter>, jump = false) => {
    setFilter((f) => ({ ...f, ...patch }));
    setPage(1);
    setPicked([]);
    if (jump)
      requestAnimationFrame(() => {
        const el = listRef.current;
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
  }, []);
  async function act(body: { op: string; [k: string]: unknown }, done: string) {
    setBusy(body.op);
    try {
      const v = await send<TasksView>('/api/admin/tasks', body);
      setData(v);
      setPicked([]);
      setDialog(null);
      toast(
        v.skipped?.length ? `${v.skipped.length} ta ish o‘zgarmadi: ${v.skipped[0].error}` : done,
      );
      return true;
    } catch (e) {
      toast((e as Error).message);
      // boshqa xodim ulgurib o'zgartirgan — yangi holat ko'rsatiladi
      if (isStale(e)) {
        setDialog(null);
        await load();
      }
      return false;
    } finally {
      setBusy('');
    }
  }

  if (off && onOff) return null;
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={busy === 'load'} />
    ) : (
      <div className="dk" aria-busy="true">
        <div className="skeleton h-40" />
        <div className="skeleton h-64" />
      </div>
    );
  const { tasks, failed, sections, me } = data;
  const top = topTask(tasks, now);
  const urgent = pickTasks(tasks, { list: 'urgent' }, me.id, now).filter((t) => t.key !== top?.key);
  const tiles = TILES.filter((t) => {
    const s = TILE_INFO[t].sections;
    if (t === 'submissions') return me.admin || sections.includes('questions');
    return s === 'all' || s.some((x) => sections.includes(x));
  });
  const shown = pickTasks(tasks, filter, me.id, now);
  const p = pageOf(shown, page);
  const chosen = tasks.filter((t) => picked.includes(t.key));
  const items = (list: Task[]) =>
    list.map((t) => ({
      key: t.key,
      v: t.v,
      ...(t.key.startsWith('q:') ? { was: t.who || '' } : {}),
    }));
  const listTitle =
    filter.list === 'open'
      ? 'Ochiq ishlar'
      : filter.list in BUCKET_TITLE && filter.list !== 'today'
        ? BUCKET_TITLE[filter.list as Bucket]
        : filter.list in TILE_INFO
          ? TILE_INFO[filter.list as Tile].title
          : '';
  const filtered = !!(filter.q || filter.section || filter.who);

  return (
    <div className="dk">
      <header className="dk-head">
        <div>
          <p className="dk-date">
            {dateText(now)}
            <button
              type="button"
              className="ad-icon"
              aria-label="Yangilash"
              title="Yangilash"
              disabled={busy === 'load'}
              onClick={() => void load()}
            >
              <RotateCw size={17} />
            </button>
          </p>
          <h1>
            {greeting(now)}, {me.name}
          </h1>
        </div>
        <div className="dk-quick" role="group" aria-label="Tezkor amallar">
          <Button onClick={() => setDialog({ kind: 'form' })}>
            <Plus size={17} /> Vazifa qo‘shish
          </Button>
          {me.admin && (
            <>
              <Button variant="outline" asChild>
                <a href="#admin/news">
                  <Megaphone size={17} /> E’lon yozish
                </a>
              </Button>
              <Button variant="outline" asChild>
                <a href="#admin/library">
                  <Library size={17} /> Material qo‘shish
                </a>
              </Button>
            </>
          )}
        </div>
      </header>

      {error && (
        <LoadFail text="Ro‘yxat yangilanmadi" detail={error.message} retry={load} busy={!!busy} />
      )}
      {failed.length > 0 && (
        <LoadFail
          detail={failed.map((s) => SECTION_TITLE[s]).join(', ')}
          retry={load}
          busy={busy === 'load'}
        />
      )}

      <div className={'dk-focus' + (urgent.length ? ' has-side' : '')}>
        <section className={'dk-top' + (top ? ' is-' + bucketOf(top, now) : '')}>
          {top ? (
            <>
              <p className="dk-kicker">
                Eng muhim ish <Chip b={bucketOf(top, now)} />
              </p>
              <h2>{top.title}</h2>
              <p className="dk-sub">
                {[top.detail, top.urgent, dueLine(top, now)].filter(Boolean).join(' · ')}
              </p>
              <div className="ad-actions">
                <NextButton t={top} onDone={(t) => setDialog({ kind: 'done', tasks: [t] })} big />
                <Button
                  variant="outline"
                  onClick={() => setDialog({ kind: 'later', tasks: [top] })}
                >
                  <CalendarClock size={17} /> Keyinga rejalashtirish
                </Button>
              </div>
            </>
          ) : (
            <>
              <p className="dk-kicker">Eng muhim ish</p>
              <h2>{failed.length ? 'Ba’zi bo‘limlar olinmadi' : 'Bugunga ochiq ish yo‘q'}</h2>
              <p className="dk-sub">
                {failed.length
                  ? 'Yuqoridagi «Qayta urinish»ni bosing.'
                  : 'Yangi savol, buyurtma yoki so‘rov kelsa shu yerda chiqadi.'}
              </p>
            </>
          )}
        </section>
        {urgent.length > 0 && (
          <section className="dk-urgent" aria-labelledby="dk-urgent-h">
            <h2 id="dk-urgent-h">
              <TriangleAlert size={18} aria-hidden="true" /> Shoshilinch
            </h2>
            <ul>
              {urgent.slice(0, 3).map((t) => (
                <li key={t.key}>
                  <a
                    href={t.href || '#ishlar'}
                    onClick={(e) => {
                      if (t.href) return;
                      e.preventDefault();
                      choose({ list: 'urgent' }, true);
                    }}
                  >
                    <span>
                      <b>{t.title}</b>
                      <small>{[t.detail, t.urgent].filter(Boolean).join(' · ')}</small>
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
            {urgent.length > 3 && (
              <button
                type="button"
                className="dk-more"
                onClick={() => choose({ list: 'urgent' }, true)}
              >
                Hammasi: {urgent.length + (top && bucketOf(top, now) === 'urgent' ? 1 : 0)} ta
              </button>
            )}
          </section>
        )}
      </div>

      <ul className="dk-tiles" aria-label="Ko‘rsatkichlar">
        {tiles.map((id) => {
          const Icon = TILE_ICON[id];
          const none = id === 'submissions';
          const v = none ? { n: null, partial: false } : tileValue(tasks, id, failed, now);
          return (
            <li key={id}>
              <button
                type="button"
                data-tile={id}
                className={
                  'dk-tile' +
                  (v.n && (id === 'overdue' || id === 'errors' || id === 'files')
                    ? ' is-alert'
                    : '')
                }
                aria-pressed={filter.list === id}
                onClick={() => choose({ list: id, section: '', who: '', q: '' }, true)}
              >
                <Icon size={20} aria-hidden="true" />
                {v.n === null ? (
                  <strong className="is-none">{none ? 'Hali yo‘q' : 'Ma’lumot olinmadi'}</strong>
                ) : (
                  <strong>
                    {v.n}
                    {v.partial && <small> dan ko‘p bo‘lishi mumkin</small>}
                  </strong>
                )}
                <span>{TILE_INFO[id].title}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <section className="dk-list" ref={listRef} tabIndex={-1} aria-labelledby="dk-list-h">
        <div className="dk-tabs" role="group" aria-label="Toifalar">
          {(['open', ...BUCKETS] as ListId[]).map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={filter.list === b}
              onClick={() => choose({ list: b })}
            >
              {b === 'open' ? 'Hammasi' : BUCKET_TITLE[b as Bucket]}
              <em>{countOf(tasks, b, now)}</em>
            </button>
          ))}
        </div>
        <h2 id="dk-list-h">
          {listTitle || BUCKET_TITLE.today}{' '}
          {filter.list !== 'submissions' && <span className="muted">— {shown.length} ta</span>}
        </h2>
        {filter.list === 'submissions' ? (
          <p className="dk-empty">
            Foydalanuvchilar topshiriq yuklaydigan bo‘lim hali yaratilmagan, shuning uchun bu yerda
            son ko‘rsatilmaydi. Bo‘lim ochilgach, tekshirilmagan ishlar shu ro‘yxatga tushadi.
          </p>
        ) : (
          <>
            <div className="ad-filters">
              <label className="dk-search">
                <span className="sr-only">Vazifalardan qidirish</span>
                <Search size={17} aria-hidden="true" />
                <input
                  type="search"
                  value={filter.q}
                  placeholder="Nomi yoki foydalanuvchi bo‘yicha qidiring"
                  onChange={(e) => choose({ q: e.target.value })}
                />
              </label>
              <label>
                <span className="sr-only">Bo‘lim</span>
                <select
                  value={filter.section}
                  onChange={(e) => choose({ section: e.target.value as Section | '' })}
                >
                  <option value="">Barcha bo‘limlar</option>
                  {sections.map((s) => (
                    <option key={s} value={s}>
                      {SECTION_TITLE[s]}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="sr-only">Mas’ul</span>
                <select
                  value={filter.who}
                  onChange={(e) => choose({ who: e.target.value as TaskFilter['who'] })}
                >
                  <option value="">Barcha mas’ullar</option>
                  <option value="me">Menga biriktirilgan</option>
                  <option value="none">Biriktirilmagan</option>
                </select>
              </label>
              <label>
                <span className="sr-only">Saralash</span>
                <select
                  value={filter.sort}
                  onChange={(e) => choose({ sort: e.target.value as TaskSort })}
                >
                  <option value="main">Muhimi oldin</option>
                  <option value="due">Muddati yaqini oldin</option>
                  <option value="new">Yangisi oldin</option>
                  <option value="old">Eskisi oldin</option>
                </select>
              </label>
            </div>
            {chosen.length > 0 && (
              <div className="dk-bulk" role="status">
                <b>{chosen.length} ta tanlandi</b>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDialog({ kind: 'assign', tasks: chosen })}
                >
                  <UserRoundCheck size={15} /> Biriktirish
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDialog({ kind: 'later', tasks: chosen })}
                >
                  <CalendarClock size={15} /> Keyinga
                </Button>
                {chosen.some((t) => t.closable && !t.doneAt) && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setDialog({
                        kind: 'done',
                        tasks: chosen.filter((t) => t.closable && !t.doneAt),
                      })
                    }
                  >
                    <Check size={15} /> Bajarildi
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setPicked([])}>
                  Tanlovni bekor qilish
                </Button>
              </div>
            )}
            {!p.items.length ? (
              <p className="dk-empty">
                {filtered
                  ? 'Bu filtr bo‘yicha ish topilmadi.'
                  : failed.length
                    ? 'Olingan bo‘limlarda ish yo‘q. Olinmagan bo‘limlar uchun «Qayta urinish»ni bosing.'
                    : 'Bu ro‘yxatda ish yo‘q.'}
                {filtered && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => choose({ q: '', section: '', who: '' })}
                  >
                    Filtrni tozalash
                  </Button>
                )}
              </p>
            ) : (
              <ul className="dk-rows">
                {p.items.map((t) => (
                  <Row
                    key={t.key}
                    t={t}
                    now={now}
                    checked={picked.includes(t.key)}
                    onPick={(on) =>
                      setPicked((x) => (on ? [...x, t.key] : x.filter((k) => k !== t.key)))
                    }
                    open={setDialog}
                    reopen={() =>
                      void act({ op: 'reopen', items: items([t]) }, 'Vazifa qayta ochildi')
                    }
                    busy={!!busy}
                    admin={me.admin}
                  />
                ))}
              </ul>
            )}
            <Pager page={p.page} pages={p.pages} total={p.total} onPage={setPage} />
          </>
        )}
      </section>

      {!!data.deadlines?.length && (
        <section className="dk-deadlines">
          <h2>Mavzular muddati</h2>
          <ul>
            {data.deadlines.map((d) => (
              <li key={d.id}>
                <span>{d.title}</span>
                <time>{timeText(d.due)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
      {(me.admin || sections.includes('questions')) && data.deadlines !== undefined && <Activity />}
      {me.admin && <Desks sections={sections} />}

      {dialog?.kind === 'form' && (
        <TaskForm
          view={data}
          task={dialog.task}
          busy={!!busy}
          onClose={() => setDialog(null)}
          onSave={act}
        />
      )}
      {dialog?.kind === 'assign' && (
        <AssignSheet
          tasks={dialog.tasks}
          people={data.people}
          me={me}
          busy={!!busy}
          onClose={() => setDialog(null)}
          onYes={(to, name) =>
            void act(
              { op: 'assign', items: items(dialog.tasks), to },
              to ? `${name}ga biriktirildi` : 'Biriktirish olib tashlandi',
            )
          }
        />
      )}
      {dialog?.kind === 'later' && (
        <LaterSheet
          tasks={dialog.tasks}
          now={now}
          busy={!!busy}
          onClose={() => setDialog(null)}
          onYes={(until) =>
            void act(
              { op: 'later', items: items(dialog.tasks), until },
              until ? `${dayText(until)}ga rejalashtirildi` : 'Reja bekor qilindi',
            )
          }
        />
      )}
      {dialog?.kind === 'done' && (
        <Confirm
          title="Bajarildi deb belgilash"
          text={
            dialog.tasks.length === 1
              ? `«${dialog.tasks[0].title}» bajarilganlar ro‘yxatiga o‘tadi. Kerak bo‘lsa qayta ochiladi.`
              : 'Tanlangan ishlar bajarilganlar ro‘yxatiga o‘tadi. Kerak bo‘lsa qayta ochiladi.'
          }
          count={dialog.tasks.length > 1 ? dialog.tasks.length : undefined}
          yes="Bajarildi"
          busy={!!busy}
          onClose={() => setDialog(null)}
          onYes={() =>
            void act({ op: 'done', items: items(dialog.tasks) }, 'Bajarilganlarga o‘tkazildi')
          }
        />
      )}
      {dialog?.kind === 'remove' && (
        <Confirm
          title="Vazifani o‘chirish"
          text={`«${dialog.task.title}» butunlay o‘chadi. Buni qaytarib bo‘lmaydi.`}
          count={1}
          yes="O‘chirish"
          danger
          busy={!!busy}
          onClose={() => setDialog(null)}
          onYes={() =>
            void act({ op: 'remove', key: dialog.task.key, v: dialog.task.v }, 'Vazifa o‘chirildi')
          }
        />
      )}
    </div>
  );
}

/** Jurnal faqat o'qituvchi va administratorga ochiq (server ham shunday tekshiradi). */
function Activity() {
  const { data } = useApp();
  return data?.user?.role === 'admin' || data?.user?.role === 'teacher' ? <StaffActivity /> : null;
}

function Chip({ b }: { b: Bucket }) {
  return <span className={'dk-chip is-' + b}>{BUCKET_TITLE[b]}</span>;
}
function dueLine(t: Task, now: number) {
  if (t.doneAt) return `Bajarildi: ${timeText(t.doneAt)}${t.doneBy ? ' · ' + t.doneBy : ''}`;
  if (t.snooze && t.snooze > now) return `Reja: ${dayText(t.snooze)}`;
  if (t.due) return `Muddat: ${timeText(t.due)}`;
  return 'Muddatsiz';
}
function NextButton({ t, onDone, big }: { t: Task; onDone: (t: Task) => void; big?: boolean }) {
  const size = big ? undefined : 'sm';
  if (t.doneAt)
    return t.href ? (
      <Button size="sm" variant="ghost" asChild>
        <a href={t.href}>Ochish</a>
      </Button>
    ) : null;
  if (t.next === 'done')
    return (
      <>
        {t.href && (
          <Button size={size} variant="outline" asChild>
            <a href={t.href}>Ochish</a>
          </Button>
        )}
        <Button size={size} onClick={() => onDone(t)}>
          <Check size={16} /> Bajarildi
        </Button>
      </>
    );
  return (
    <Button size={size} asChild>
      <a className="dk-next" href={t.href}>
        {NEXT_LABEL[t.next]} <ArrowRight size={16} aria-hidden="true" />
      </a>
    </Button>
  );
}

function Row({
  t,
  now,
  checked,
  onPick,
  open,
  reopen,
  busy,
  admin,
}: {
  t: Task;
  now: number;
  checked: boolean;
  onPick: (on: boolean) => void;
  open: (d: Dialog) => void;
  reopen: () => void;
  busy: boolean;
  admin: boolean;
}) {
  const b = bucketOf(t, now);
  const edit = !!t.manual && (admin || t.manual.mine);
  return (
    <li className={'dk-row is-' + b}>
      <label className="dk-pick">
        <input
          type="checkbox"
          checked={checked}
          disabled={!!t.doneAt}
          onChange={(e) => onPick(e.target.checked)}
        />
        <span className="sr-only">{t.title} — tanlash</span>
      </label>
      <div className="dk-main">
        <b>{t.title}</b>
        {(t.detail || t.manual?.text) && <p>{t.detail || t.manual?.text}</p>}
        <p className="dk-meta">
          <Chip b={b} />
          <span>{SECTION_TITLE[t.section]}</span>
          <span>{t.status}</span>
        </p>
      </div>
      <dl className="dk-facts">
        <div>
          <dt>Mas’ul</dt>
          <dd>{t.whoName || 'Biriktirilmagan'}</dd>
        </div>
        <div>
          <dt>{t.urgent && b === 'urgent' ? 'Sabab' : 'Muddat'}</dt>
          <dd>{t.urgent && b === 'urgent' ? t.urgent : dueLine(t, now).replace('Muddat: ', '')}</dd>
        </div>
      </dl>
      <div className="dk-acts">
        <NextButton t={t} onDone={(x) => open({ kind: 'done', tasks: [x] })} />
        {!t.doneAt && (
          <>
            {t.closable && t.next !== 'done' && (
              <IconAct
                icon={Check}
                label="Bajarildi"
                disabled={busy}
                onClick={() => open({ kind: 'done', tasks: [t] })}
              />
            )}
            {t.assignable && (
              <IconAct
                icon={UserRoundCheck}
                label="Biriktirish"
                disabled={busy}
                onClick={() => open({ kind: 'assign', tasks: [t] })}
              />
            )}
            <IconAct
              icon={CalendarClock}
              label="Keyinga rejalashtirish"
              disabled={busy}
              onClick={() => open({ kind: 'later', tasks: [t] })}
            />
          </>
        )}
        {t.doneAt && t.v > 0 && (
          <IconAct icon={RotateCcw} label="Qayta ochish" disabled={busy} onClick={reopen} />
        )}
        {edit && (
          <>
            {!t.doneAt && (
              <IconAct
                icon={Pencil}
                label="Tahrirlash"
                disabled={busy}
                onClick={() => open({ kind: 'form', task: t })}
              />
            )}
            <IconAct
              icon={Trash2}
              label="O‘chirish"
              disabled={busy}
              onClick={() => open({ kind: 'remove', task: t })}
            />
          </>
        )}
      </div>
    </li>
  );
}
function IconAct({
  icon: Icon,
  label,
  onClick,
  disabled,
}: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="ad-icon"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={18} />
    </button>
  );
}

function AssignSheet({
  tasks,
  people,
  me,
  busy,
  onYes,
  onClose,
}: {
  tasks: Task[];
  people: TaskPerson[];
  me: TasksView['me'];
  busy: boolean;
  onYes: (to: string, name: string) => void;
  onClose: () => void;
}) {
  const [to, setTo] = useState(tasks.length === 1 ? tasks[0].who || '' : '');
  // hamma tanlangan ishga vakolati bor xodimlargina; o'qituvchi savolni istalganiga, qolganini o'ziga oladi
  const fit = people.filter(
    (p) =>
      tasks.every((t) => t.manual || p.sections.includes(t.section)) &&
      (me.admin || p.id === me.id || tasks.every((t) => t.key.startsWith('q:'))),
  );
  return (
    <Sheet title="Biriktirish" onClose={onClose}>
      <p className="ad-text">
        {tasks.length === 1 ? tasks[0].title : `Ta’sir qiladigan ishlar: ${tasks.length} ta`}
      </p>
      <label className="ad-field">
        Mas’ul xodim
        <select value={to} onChange={(e) => setTo(e.target.value)}>
          <option value="">Biriktirilmagan (umumiy)</option>
          {fit.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — {p.role}
            </option>
          ))}
        </select>
        <small>
          {people.length
            ? 'Ro‘yxatda faqat shu bo‘limga vakolati bor xodimlar.'
            : 'Xodimlar ro‘yxati olinmadi. Oynani yopib, sahifani yangilang.'}
        </small>
      </label>
      <div className="ad-actions">
        <Button disabled={busy} onClick={() => onYes(to, fit.find((p) => p.id === to)?.name || '')}>
          Biriktirish
        </Button>
        <Button variant="outline" onClick={onClose}>
          Bekor qilish
        </Button>
      </div>
    </Sheet>
  );
}

function LaterSheet({
  tasks,
  now,
  busy,
  onYes,
  onClose,
}: {
  tasks: Task[];
  now: number;
  busy: boolean;
  onYes: (until: number | null) => void;
  onClose: () => void;
}) {
  const [date, setDate] = useState('');
  const day = local(now).getUTCDay();
  const monday = now + ((8 - day) % 7 || 7) * DAY;
  const min = toLocalInput(now + DAY)!.slice(0, 10);
  const planned = tasks.some((t) => t.snooze && t.snooze > now);
  return (
    <Sheet title="Keyinga rejalashtirish" onClose={onClose}>
      <p className="ad-text">
        {tasks.length === 1 ? tasks[0].title : `Ta’sir qiladigan ishlar: ${tasks.length} ta`}
      </p>
      <div className="ad-actions" role="group" aria-label="Kunni tanlash">
        <Button variant="outline" disabled={busy} onClick={() => onYes(now + DAY)}>
          Ertaga
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => onYes(now + 3 * DAY)}>
          3 kundan keyin
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => onYes(monday)}>
          Dushanba kuni
        </Button>
      </div>
      <form
        className="ad-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (date) onYes(fromLocalInput(date + 'T00:00')!);
        }}
      >
        <label className="ad-field">
          Boshqa kun
          <input type="date" min={min} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <Button type="submit" disabled={busy || !date || date < min}>
          Rejalashtirish
        </Button>
      </form>
      {planned && (
        <Button variant="ghost" disabled={busy} onClick={() => onYes(null)}>
          Rejani bekor qilish
        </Button>
      )}
    </Sheet>
  );
}

function TaskForm({
  view,
  task,
  busy,
  onSave,
  onClose,
}: {
  view: TasksView;
  task?: Task;
  busy: boolean;
  onSave: (body: { op: string; [k: string]: unknown }, done: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(task?.title || '');
  const [text, setText] = useState(task?.manual?.text || '');
  const [section, setSection] = useState<Section>(task?.section || 'manual');
  const [due, setDue] = useState(toLocalInput(task?.due));
  const [urgent, setUrgent] = useState(!!task?.urgent);
  const [who, setWho] = useState(task?.who || (view.me.admin ? '' : view.me.id));
  const [rid] = useState(newRid);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 3 || busy) return;
    const body = {
      title: title.trim(),
      text: text.trim() || undefined,
      section,
      due: fromLocalInput(due) ?? null,
      urgent,
      who,
    };
    void (task
      ? onSave({ op: 'edit', key: task.key, v: task.v, ...body, href: task.href }, 'Saqlandi')
      : onSave({ op: 'add', rid, ...body }, 'Vazifa qo‘shildi'));
  };
  const today = toLocalInput(dayEnd(view.now));
  return (
    <Sheet title={task ? 'Vazifani tahrirlash' : 'Yangi vazifa'} onClose={onClose}>
      <form className="dk-form" onSubmit={submit}>
        <label className="ad-field">
          Vazifa nomi
          <input
            autoFocus
            maxLength={160}
            value={title}
            placeholder="Masalan: 3-mavzu testini tekshirish"
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="ad-field">
          Izoh
          <textarea maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="ad-grid">
          <label className="ad-field">
            Muddat
            <input type="datetime-local" value={due} onChange={(e) => setDue(e.target.value)} />
            <small>
              Bo‘sh qolsa — muddatsiz.{' '}
              <button type="button" className="dk-more" onClick={() => setDue(today)}>
                Bugun oxirigacha
              </button>
            </small>
          </label>
          <label className="ad-field">
            Bo‘lim
            <select value={section} onChange={(e) => setSection(e.target.value as Section)}>
              {view.sections.map((s) => (
                <option key={s} value={s}>
                  {s === 'manual' ? 'Umumiy' : SECTION_TITLE[s]}
                </option>
              ))}
            </select>
          </label>
          {view.me.admin && (
            <label className="ad-field">
              Mas’ul
              <select value={who} onChange={(e) => setWho(e.target.value)}>
                <option value="">Biriktirilmagan</option>
                {view.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.role}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
        <label className="dk-check">
          <input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />
          Shoshilinch
        </label>
        <div className="ad-actions">
          <Button type="submit" disabled={busy || title.trim().length < 3}>
            <CheckCircle2 size={17} /> {task ? 'Saqlash' : 'Qo‘shish'}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            Bekor qilish
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** 📂 16.1: navbat bo'sh bo'lsa ham ochiladigan bo'limlar — yopilgan yozuvlar va sozlamasi shu yerda. */
const DESKS: { need: Section; href: string; module?: string }[] = [
  { need: 'disputes', href: '#ishlar/murojaat' },
  { need: 'payouts', href: '#ishlar/yechish' },
  { need: 'applications', href: '#ishlar/ariza' },
  { need: 'grants', href: '#ishlar/grantlar', module: 'grant-ai' },
  { need: 'about', href: '#ishlar/men-haqimda', module: 'passport' },
];
function Desks({ sections }: { sections: Section[] }) {
  const { data } = useApp();
  const list = DESKS.filter(
    (d) => sections.includes(d.need) && (!d.module || !!data?.enabledModules?.includes(d.module)),
  );
  if (!list.length) return null;
  return (
    <nav className="dk-desks" aria-label="Bo‘limlar">
      {list.map((d) => (
        <a key={d.need} href={d.href}>
          {SECTION_TITLE[d.need]}
        </a>
      ))}
    </nav>
  );
}
