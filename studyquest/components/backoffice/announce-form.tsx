'use client';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, Send, Users, X } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { ImagePick } from '../image-pick';
import { SitePicture } from '../site-content';
import { newsKicker } from '../announcements';
import { LoadFail, Sheet, fromLocalInput, isStale, timeText, toLocalInput } from '../admin/kit';
import type { RequestError } from '@/lib/outcome';
import { visualPath } from '@/lib/site-visuals';
import {
  AUDIENCES,
  AUDIENCE_NAME,
  LEVELS,
  LEVEL_INFO,
  USERS_MAX,
  type AnnounceAdminView,
  type AnnounceItem,
  type AnnouncePerson,
  type AnnounceReach,
  type Audience,
  type AudienceKind,
  type Level,
} from '@/lib/announce';

/* ✍️ 10: e'lon shakli — avval matn, kimga va muddat; «Ko'rib chiqish»da qanday ko'rinishi va kimlarga borishi
   (haqiqiy ro'yxatdan), nashr faqat o'sha yerdan. */
type Request = ReturnType<typeof useApp>['request'];
type Saved = AnnounceAdminView & { id?: string };

/** E'lon amali: matn va rasm bitta so'rovda (yarim saqlangan e'lon qolmaydi). */
export async function announceSend<T = Saved>(
  request: Request,
  input: Record<string, unknown>,
  image?: Blob | null,
): Promise<T> {
  const body = new FormData();
  body.set('input', JSON.stringify(input));
  if (image) body.set('file', image, 'elon.' + (image.type.split('/')[1] || 'png'));
  let r: Response;
  try {
    r = await request('/api/announcements', { method: 'POST', body });
  } catch (e) {
    if (!(e instanceof TypeError)) throw e;
    throw new Error('Internet yoki server javob bermadi. Yozganlaringiz saqlanib turibdi.');
  }
  const v = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Object.assign(
      new Error(v.error || v.issues?.[0]?.message || 'Amal bajarilmadi. Qayta urinib ko‘ring.'),
      { status: r.status, code: v.code },
    );
  return v as T;
}

export function AnnounceForm({
  item,
  view,
  onSaved,
  onReload,
  onClose,
}: {
  item: AnnounceItem | null;
  view: AnnounceAdminView;
  onSaved: (v: Saved) => void;
  onReload: () => Promise<void> | void;
  onClose: () => void;
}) {
  const { request, toast } = useApp();
  const [f, setF] = useState(() => ({
    h: item?.h || '',
    t: item?.t || '',
    link: item?.link || '',
    from: item ? toLocalInput(item.from) : '',
    until: toLocalInput(item?.until),
    level: (item?.level || 'info') as Level,
    kind: (item?.aud.kind || 'all') as AudienceKind,
    id: item?.aud.id || '',
    push: item ? !!item.push : view.pushDefault,
  }));
  const [people, setPeople] = useState<AnnouncePerson[]>([]);
  // tahrirlashda tanlanganlarning faqat id si bor — ismi serverdan olinadi
  const [ids, setIds] = useState<string[]>(item?.aud.ids || []);
  const [image, setImage] = useState<Blob | null>(null);
  const [noImage, setNoImage] = useState(false);
  const [look, setLook] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  const aud = useMemo<Audience>(
    () =>
      f.kind === 'users'
        ? { kind: 'users', ids }
        : f.kind === 'course' || f.kind === 'group'
          ? { kind: f.kind, id: f.id }
          : { kind: f.kind },
    [f.kind, f.id, ids],
  );
  const from = fromLocalInput(f.from),
    until = fromLocalInput(f.until);
  const live = item?.state === 'live' || item?.state === 'planned';
  function problem(publish: boolean) {
    if (f.h.trim().length < 2) return 'Sarlavhani yozing.';
    if (f.t.trim().length < 2) return 'Qisqa matnni yozing.';
    if (f.link.trim() && !/^(https:\/\/\S+|#[\w/-]+)$/.test(f.link.trim()))
      return 'Havola https:// yoki # bilan boshlansin.';
    if (until && until <= (from || Date.now())) return 'Tugash vaqti boshlanishidan keyin bo‘lsin.';
    if (f.kind === 'course' && !f.id) return 'Kursni tanlang.';
    if (f.kind === 'group' && !f.id) return 'Guruhni tanlang.';
    if (f.kind === 'users' && !ids.length) return 'Kamida bitta foydalanuvchini tanlang.';
    return publish && until && until <= Date.now() ? 'Tugash vaqti o‘tib ketgan.' : '';
  }
  async function save(publish: boolean) {
    const bad = problem(publish);
    if (bad) {
      setLook(false);
      return setError(bad);
    }
    setError('');
    setBusy(publish ? 'publish' : 'save');
    try {
      const v = await announceSend(
        request,
        {
          op: item ? 'edit' : 'add',
          ...(item ? { id: item.id, v: item.v } : {}),
          h: f.h.trim(),
          t: f.t.trim(),
          ...(f.link.trim() ? { link: f.link.trim() } : {}),
          ...(from ? { from } : {}),
          ...(until ? { until } : {}),
          level: f.level,
          aud,
          ...(f.push ? { push: true } : {}),
          ...(item && !publish ? {} : { publish }),
          ...(item && noImage && !image ? { noImage: true } : {}),
        },
        image,
      );
      onSaved(v);
      toast(
        !publish
          ? 'E’lon saqlandi.'
          : from && from > Date.now()
            ? `E’lon ${timeText(from)} da chiqadi.`
            : 'E’lon nashr qilindi.',
      );
      onClose();
    } catch (e) {
      setError((e as Error).message);
      if (isStale(e)) {
        toast('Bu e’lon hozirgina o‘zgargan — yangi holat yuklandi.');
        await onReload();
        onClose();
      }
    } finally {
      setBusy('');
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const bad = problem(true);
    setError(bad);
    if (!bad) setLook(true);
  };
  const shownImage = image ? '' : noImage ? '' : item?.img || '';
  if (look)
    return (
      <Sheet title="Ko‘rib chiqish" onClose={onClose} wide>
        <Look
          h={f.h.trim()}
          t={f.t.trim()}
          link={f.link.trim()}
          level={f.level}
          image={image}
          old={shownImage}
          id={item?.id || 'yangi'}
        />
        <Reach aud={aud} view={view} request={request} push={f.push} pushed={!!item?.pushed} />
        <dl className="an-facts">
          <div>
            <dt>Boshlanadi</dt>
            <dd>{from && from > Date.now() ? timeText(from) : 'Darhol'}</dd>
          </div>
          <div>
            <dt>Tugaydi</dt>
            <dd>{until ? timeText(until) : 'Muddatsiz'}</dd>
          </div>
          <div>
            <dt>Muhimligi</dt>
            <dd>{LEVEL_INFO[f.level].name}</dd>
          </div>
        </dl>
        {error && (
          <p className="error-state" role="alert">
            {error}
          </p>
        )}
        <div className="ad-actions">
          <Button variant="outline" disabled={!!busy} onClick={() => setLook(false)}>
            <ArrowLeft size={15} aria-hidden="true" /> Orqaga
          </Button>
          <Button disabled={!!busy} onClick={() => void save(true)}>
            <Send size={15} aria-hidden="true" /> {live ? 'Saqlash' : 'Nashr qilish'}
          </Button>
        </div>
      </Sheet>
    );
  return (
    <Sheet title={item ? 'E’lonni tahrirlash' : 'Yangi e’lon'} onClose={onClose} wide>
      <form className="sc-form" onSubmit={submit} noValidate>
        <label className="ad-field">
          Sarlavha
          <input
            className="input"
            maxLength={80}
            value={f.h}
            onChange={(e) => set({ h: e.target.value })}
          />
        </label>
        <label className="ad-field">
          Qisqa matn
          <textarea
            className="input"
            rows={4}
            maxLength={1500}
            value={f.t}
            onChange={(e) => set({ t: e.target.value })}
          />
        </label>
        <div className="sc-two">
          <label className="ad-field">
            Kimga
            <select
              className="input"
              value={f.kind}
              onChange={(e) => set({ kind: e.target.value as AudienceKind, id: '' })}
            >
              {AUDIENCES.map((k) => (
                <option key={k} value={k}>
                  {AUDIENCE_NAME[k]}
                </option>
              ))}
            </select>
          </label>
          {f.kind === 'course' && (
            <label className="ad-field">
              Kurs
              <select className="input" value={f.id} onChange={(e) => set({ id: e.target.value })}>
                <option value="">Tanlang</option>
                {view.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {f.kind === 'group' &&
            (view.groups ? (
              <label className="ad-field">
                Guruh nomi
                <select
                  className="input"
                  value={f.id}
                  onChange={(e) => set({ id: e.target.value })}
                >
                  <option value="">Tanlang</option>
                  {view.groups.map((g) => (
                    <option key={g.name} value={g.name}>
                      {g.name} ({g.n} talaba)
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <LoadFail text="Guruhlar ro‘yxati olinmadi" retry={() => void onReload()} />
            ))}
        </div>
        {f.kind === 'users' && (
          <PeoplePick
            request={request}
            ids={ids}
            known={people}
            onPick={(p) => {
              setIds((x) => (x.includes(p.id) || x.length >= USERS_MAX ? x : [...x, p.id]));
              setPeople((x) => (x.some((y) => y.id === p.id) ? x : [...x, p]));
            }}
            onDrop={(id) => setIds((x) => x.filter((y) => y !== id))}
          />
        )}
        <div className="sc-two an-when">
          <label className="ad-field">
            Boshlanish vaqti
            <input
              className="input"
              type="datetime-local"
              value={f.from}
              onChange={(e) => set({ from: e.target.value })}
            />
            <small>Bo‘sh bo‘lsa — darhol.</small>
          </label>
          <label className="ad-field">
            Tugash vaqti
            <input
              className="input"
              type="datetime-local"
              value={f.until}
              onChange={(e) => set({ until: e.target.value })}
            />
            <small>Tugagach e’lon o‘zi arxivga o‘tadi.</small>
          </label>
        </div>
        <fieldset className="an-levels">
          <legend>Muhimlik darajasi</legend>
          {LEVELS.map((l) => (
            <label key={l} className={f.level === l ? 'is-on' : ''}>
              <input
                type="radio"
                name="announce-level"
                value={l}
                checked={f.level === l}
                onChange={() => set({ level: l })}
              />
              <span>
                <b>{LEVEL_INFO[l].name}</b>
                <small>{LEVEL_INFO[l].text}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <label className="ad-field">
          Havola
          <input
            className="input"
            maxLength={300}
            inputMode="url"
            placeholder="https://… yoki #ranking"
            value={f.link}
            onChange={(e) => set({ link: e.target.value })}
          />
        </label>
        {item?.img && !image && !noImage && (
          <div className="an-image">
            <SitePicture
              className="lb-cover"
              imageKey={visualPath('news', item.id)}
              original={item.img}
            />
            <Button type="button" size="sm" variant="ghost" onClick={() => setNoImage(true)}>
              <X size={14} aria-hidden="true" /> Rasmni olib tashlash
            </Button>
          </div>
        )}
        <ImagePick value={image} onChange={setImage} />
        <label className="lb-check">
          <input
            type="checkbox"
            checked={f.push || !!item?.pushed}
            disabled={!!item?.pushed}
            onChange={(e) => set({ push: e.target.checked })}
          />
          {item?.pushed
            ? 'Bildirishnoma yuborilgan — qayta yuborilmaydi'
            : 'Telefonga bildirishnoma ham yuborilsin (bir marta)'}
        </label>
        {error && (
          <p className="error-state" role="alert">
            {error}
          </p>
        )}
        <div className="ad-actions">
          {!live && (
            <Button
              type="button"
              variant="outline"
              disabled={!!busy}
              onClick={() => void save(false)}
            >
              {item?.state === 'archived' ? 'Saqlash' : 'Qoralama saqlash'}
            </Button>
          )}
          <Button type="submit" disabled={!!busy}>
            <Eye size={15} aria-hidden="true" /> Ko‘rib chiqish
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

/** Talaba ko'radigan ko'rinish. */
function Look({
  h,
  t,
  link,
  level,
  image,
  old,
  id,
}: {
  h: string;
  t: string;
  link: string;
  level: Level;
  image: Blob | null;
  old: string;
  id: string;
}) {
  const url = useMemo(() => (image ? URL.createObjectURL(image) : ''), [image]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  return (
    <section className={'an-look is-' + level} aria-label="E’lon ko‘rinishi">
      <span className="news-reader-kicker">📢 {newsKicker({ level }, 'uz')}</span>
      {url ? (
        <img className="news-reader-img" src={url} alt="" />
      ) : (
        old && (
          <SitePicture
            className="news-reader-img"
            imageKey={visualPath('news', id)}
            original={old}
          />
        )
      )}
      <h3>{h}</h3>
      <p className="news-reader-text">{t}</p>
      {link && <span className="news-reader-cta">Batafsil →</span>}
    </section>
  );
}

/** Kimlarga boradi — haqiqiy ro'yxatdan; olinmasa 0 emas, xato ko'rsatiladi. */
function Reach({
  aud,
  view,
  request,
  push,
  pushed,
}: {
  aud: Audience;
  view: AnnounceAdminView;
  request: Request;
  push: boolean;
  pushed: boolean;
}) {
  const [data, setData] = useState<AnnounceReach | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      setData(await announceSend<AnnounceReach>(request, { op: 'preview', aud }));
    } catch (e) {
      setData(null);
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }, [request, aud]);
  useEffect(() => void load(), [load]);
  const name =
    aud.kind === 'course'
      ? `${AUDIENCE_NAME.course}: ${view.courses.find((c) => c.id === aud.id)?.title || ''}`
      : aud.kind === 'group'
        ? `${aud.id} guruhi`
        : AUDIENCE_NAME[aud.kind];
  return (
    <section className="an-reach" aria-label="Kimlarga boradi" aria-busy={busy}>
      <Users size={18} aria-hidden="true" />
      <div>
        <b>{name}</b>
        {error ? (
          <LoadFail detail={error} retry={() => void load()} busy={busy} />
        ) : !data ? (
          <span className="muted">Hisoblanmoqda…</span>
        ) : (
          <>
            <span>
              {data.n
                ? `Ro‘yxatda ${data.n} kishi.`
                : 'Hozircha bunday foydalanuvchi yo‘q. Keyin qo‘shilganlar ko‘radi.'}
              {data.open && ' Mehmonlar ham ko‘radi.'}
            </span>
            {!!data.names.length && (
              <small>
                {data.names.join(', ')}
                {data.n > data.names.length && ` va yana ${data.n - data.names.length} kishi`}
              </small>
            )}
            {push && !pushed && <small>Bildirishnoma: {data.devices} ta qurilma.</small>}
          </>
        )}
      </div>
    </section>
  );
}

/** Muayyan odamlarni qidirib tanlash. */
function PeoplePick({
  request,
  ids,
  known,
  onPick,
  onDrop,
}: {
  request: Request;
  ids: string[];
  known: AnnouncePerson[];
  onPick: (p: AnnouncePerson) => void;
  onDrop: (id: string) => void;
}) {
  const [q, setQ] = useState('');
  const [found, setFound] = useState<AnnouncePerson[] | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [turn, again] = useState(0);
  useEffect(() => {
    const text = q.trim();
    if (text.length < 2) {
      setFound(null);
      setError(null);
      return;
    }
    let live = true;
    const t = setTimeout(async () => {
      try {
        const r = await request('/api/announcements?view=people&q=' + encodeURIComponent(text));
        const v = await r.json();
        if (!r.ok) throw new Error(v.error);
        if (live) {
          setFound(v.people);
          setError(null);
        }
      } catch (e) {
        if (live) setError(e as RequestError);
      }
    }, 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, request, turn]);
  const label = (id: string) => known.find((p) => p.id === id)?.name || id;
  return (
    <div className="an-people">
      <label className="ad-field">
        Foydalanuvchi qidirish
        <input
          className="input"
          type="search"
          value={q}
          placeholder="Ism yoki guruh"
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      {error ? (
        <LoadFail retry={() => again(turn + 1)} />
      ) : (
        found && (
          <ul className="an-found" aria-label="Topilganlar">
            {found
              .filter((p) => !ids.includes(p.id))
              .map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onPick(p)}>
                    <b>{p.name}</b> <small>{p.group}</small>
                  </button>
                </li>
              ))}
            {!found.length && <li className="muted">Topilmadi.</li>}
          </ul>
        )
      )}
      {!!ids.length && (
        <ul className="an-chosen" aria-label="Tanlanganlar">
          {ids.map((id) => (
            <li key={id}>
              {label(id)}
              <button
                type="button"
                aria-label={'Olib tashlash: ' + label(id)}
                onClick={() => onDrop(id)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
