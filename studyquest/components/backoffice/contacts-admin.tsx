'use client';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  ImagePlus,
  Pencil,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { SocialIcon } from '../social-icon';
import { shrink } from '../site-content';
import { TravelLink } from '../travel-link';
import { TRAVEL_STYLES, type TravelLinkState, type TravelStyle } from '@/lib/travel-link';
import {
  NO_CONTACTS,
  SOCIAL,
  SOCIALS,
  initials,
  socialUrl,
  teamText,
  type SiteContacts,
  type SocialId,
  type TeamMember,
} from '@/lib/site-contacts';
import type { ContactsAdminView } from '@/lib/server/site-contacts';
import { useAdminView, useL } from './common';

/* 🔗 Sayt boshqaruvi → Aloqa va jamoa: pastki qismdagi ijtimoiy tarmoqlar, «Biz bilan aloqa» sahifasi va
   «Bizning jamoa» sahifasidagi odamlar (rasm, ism, lavozim, nima vazifa qilishi), menyudagi «Travel» tugmasi.
   Kiritilmagan narsa saytda ko'rinmaydi. Tekshiruv va saqlash — serverda (lib/server/site-contacts.ts). */
export function ContactsAdmin() {
  const L = useL();
  const view = useAdminView<ContactsAdminView>('siteContacts', 'siteContacts');
  const [tab, setTab] = useState<'team' | 'contacts' | 'travel'>('team');
  if (!view.data)
    return view.error ? (
      <div className="bo-card" role="alert">
        <p className="error-state">{view.error}</p>
        <div className="bo-actions">
          <Button size="sm" onClick={() => void view.load()}>
            {L('Qayta urinish', 'Try again', 'Повторить')}
          </Button>
        </div>
      </div>
    ) : (
      <div className="skeleton h-64" />
    );
  return (
    <div className="bo-live bo-contacts">
      <div className="bo-subtabs" role="tablist">
        {(
          [
            ['team', L('Bizning jamoa', 'Our team', 'Наша команда')],
            ['contacts', L('Aloqa va tarmoqlar', 'Contacts and networks', 'Контакты и соцсети')],
            ['travel', L('Travel tugmasi', 'Travel button', 'Кнопка Travel')],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'is-on' : ''}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 'team' ? (
        <Team {...view} team={view.data.team} />
      ) : tab === 'contacts' ? (
        <Contacts {...view} now={view.data.contacts} />
      ) : (
        <Travel {...view} now={view.data.travel} />
      )}
    </div>
  );
}
type View = ReturnType<typeof useAdminView<ContactsAdminView>>;

/** ✈️ Menyudagi turfirma saytiga havola: yoqish-o'chirish va uchta tayyor ko'rinishdan biri. */
function Travel({ now, act, busy }: View & { now: TravelLinkState }) {
  const L = useL();
  const { refresh } = useApp();
  const wait = busy === 'travel';
  // belgi bosilgan zahoti o'zgaradi; saqlanmasa avvalgi holatga qaytadi
  const [f, setF] = useState(now);
  useEffect(() => setF(now), [now]);
  const save = (v: TravelLinkState) => {
    setF(v);
    void act({ op: 'travel', ...v }, 'travel', L('Saqlandi', 'Saved', 'Сохранено'))
      .then(() => refresh())
      .catch(() => setF(now));
  };
  const name: Record<TravelStyle, string> = {
    sunset: L('Quyosh botishi', 'Sunset', 'Закат'),
    sky: L('Osmon', 'Sky', 'Небо'),
    sun: L('Quyosh', 'Sun', 'Солнце'),
  };
  return (
    <div className="bo-form">
      <h3>
        {L('Menyudagi «Travel» tugmasi', 'The “Travel” menu button', 'Кнопка «Travel» в меню')}
      </h3>
      <p className="bo-hint">
        {L(
          'Turfirma saytini (travel.unistay.uz) yangi oynada ochadi. Yoqishdan oldin o‘sha sayt ishlayotganini tekshiring.',
          'Opens the travel site (travel.unistay.uz) in a new window. Check that the site works before you turn this on.',
          'Открывает сайт турфирмы (travel.unistay.uz) в новом окне. Перед включением проверьте, что он работает.',
        )}
      </p>
      <label className="travel-admin-on">
        <input
          type="checkbox"
          checked={f.on}
          disabled={wait}
          onChange={(e) => save({ ...f, on: e.target.checked })}
        />
        {L('Menyuda ko‘rsatish', 'Show in the menu', 'Показывать в меню')}
      </label>
      <fieldset className="travel-admin-looks" disabled={wait}>
        <legend>{L('Ko‘rinishi', 'Look', 'Вид')}</legend>
        {TRAVEL_STYLES.map((id) => (
          <div key={id} className={f.style === id ? 'is-on' : ''}>
            <label>
              <input
                type="radio"
                name="travel-look"
                checked={f.style === id}
                onChange={() => save({ ...f, style: id })}
              />
              {name[id]}
            </label>
            <span className="travel-admin-sample" inert>
              <TravelLink look={id} />
              <TravelLink look={id} mini />
            </span>
          </div>
        ))}
      </fieldset>
    </div>
  );
}

const HINT: Record<SocialId, string> = {
  telegram: 't.me/kanal_nomi',
  instagram: 'instagram.com/nom',
  youtube: 'youtube.com/@kanal',
  x: 'x.com/nom',
  facebook: 'facebook.com/sahifa',
};
function Contacts({ now, act, busy }: View & { now: SiteContacts }) {
  const L = useL();
  const [f, setF] = useState<SiteContacts>(NO_CONTACTS);
  useEffect(() => setF({ ...now, links: { ...now.links } }), [now]);
  const bad = SOCIALS.filter((id) => socialUrl(id, f.links[id] || '') === null);
  const save = (e: FormEvent) => {
    e.preventDefault();
    void act(
      {
        op: 'contacts',
        links: Object.fromEntries(
          SOCIALS.map((id) => [id, (f.links[id] || '').trim()]).filter(([, v]) => v),
        ),
        email: f.email.trim(),
        phone: f.phone.trim(),
        address: f.address.trim(),
        hours: f.hours.trim(),
      },
      'contacts',
      L('Saqlandi', 'Saved', 'Сохранено'),
    ).catch(() => {});
  };
  const field = (
    key: 'email' | 'phone' | 'address' | 'hours',
    name: string,
    placeholder: string,
    max: number,
    type = 'text',
  ) => (
    <label>
      {name}
      <input
        className="input"
        type={type}
        maxLength={max}
        value={f[key]}
        placeholder={placeholder}
        onChange={(e) => setF({ ...f, [key]: e.target.value })}
      />
    </label>
  );
  return (
    <form className="bo-form" onSubmit={save}>
      <h3>{L('Ijtimoiy tarmoqlar', 'Social networks', 'Социальные сети')}</h3>
      <p className="bo-hint">
        {L(
          'Havolani yoki @nomni yozing. Bo‘sh qoldirilgan tarmoq belgisi saytda ko‘rinmaydi.',
          'Enter a link or an @name. A network left empty is not shown on the site.',
          'Укажите ссылку или @имя. Значок пустой соцсети на сайте не показывается.',
        )}
      </p>
      <div className="contacts-links">
        {SOCIALS.map((id) => (
          <label key={id} className={bad.includes(id) ? 'is-bad' : ''}>
            <span>
              <SocialIcon id={id} size={18} /> {SOCIAL[id].name}
            </span>
            <input
              className="input"
              maxLength={200}
              value={f.links[id] || ''}
              placeholder={HINT[id]}
              aria-invalid={bad.includes(id) || undefined}
              onChange={(e) => setF({ ...f, links: { ...f.links, [id]: e.target.value } })}
            />
            {bad.includes(id) && (
              <small role="alert">
                {L(
                  `${SOCIAL[id].hosts[0]} manzilini yozing`,
                  `Enter a ${SOCIAL[id].hosts[0]} address`,
                  `Укажите адрес ${SOCIAL[id].hosts[0]}`,
                )}
              </small>
            )}
          </label>
        ))}
      </div>
      <h3>{L('«Biz bilan aloqa» sahifasi', '“Contact us” page', 'Страница «Связаться с нами»')}</h3>
      <p className="bo-hint">
        {L(
          'Bular hammaga ko‘rinadi. Shaxsiy raqam yoki email o‘rniga ish uchun ochilganini yozgan ma’qul.',
          'Everyone can see these. A work number or email is better than a personal one.',
          'Это видят все. Лучше указать рабочий номер и email, а не личные.',
        )}
      </p>
      <div className="bo-row">
        {field('email', 'Email', 'aloqa@…', 120, 'email')}
        {field('phone', L('Telefon', 'Phone', 'Телефон'), '+998 …', 40, 'tel')}
      </div>
      <div className="bo-row">
        {field(
          'address',
          L('Manzil', 'Address', 'Адрес'),
          L('Shahar, ko‘cha, uy', 'City, street, building', 'Город, улица, дом'),
          200,
        )}
        {field(
          'hours',
          L('Ish vaqti', 'Working hours', 'Часы работы'),
          L('Dushanba–juma, 9:00–18:00', 'Mon–Fri, 9:00–18:00', 'Пн–Пт, 9:00–18:00'),
          120,
        )}
      </div>
      <div className="bo-actions">
        <Button type="submit" disabled={!!busy || bad.length > 0}>
          <Save size={16} /> {L('Saqlash', 'Save', 'Сохранить')}
        </Button>
        <Button asChild variant="outline">
          <a href="/contact" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} /> {L('Sahifani ko‘rish', 'View the page', 'Открыть страницу')}
          </a>
        </Button>
      </div>
    </form>
  );
}

type Draft = {
  id?: string;
  name: string;
  role: string;
  roleEn: string;
  roleRu: string;
  text: string;
  textEn: string;
  textRu: string;
};
const EMPTY: Draft = {
  name: '',
  role: '',
  roleEn: '',
  roleRu: '',
  text: '',
  textEn: '',
  textRu: '',
};
const draftOf = (m: TeamMember): Draft => ({
  id: m.id,
  name: m.name,
  role: m.role.uz,
  roleEn: m.role.en || '',
  roleRu: m.role.ru || '',
  text: m.text?.uz || '',
  textEn: m.text?.en || '',
  textRu: m.text?.ru || '',
});
function Team({ team, act, busy, setData }: View & { team: TeamMember[] }) {
  const L = useL();
  const { request, toast, lang } = useApp();
  const [f, setF] = useState<Draft | null>(null),
    [photo, setPhoto] = useState<Blob | null>(null),
    // rasm kichraytirilayotganda saqlanmaydi: aks holda odam rasmsiz qo'shilib qolardi
    [reading, setReading] = useState(false),
    [saving, setSaving] = useState(false);
  const form = useRef<HTMLFormElement>(null),
    pick = useRef(0);
  const old = f?.id ? team.find((m) => m.id === f.id) : undefined;
  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  // forma yopilsa yoki boshqa odam ochilsa, tayyorlanayotgan eski rasm unga o'tib qolmaydi
  const forget = () => {
    pick.current++;
    setPhoto(null);
    setReading(false);
  };
  const open = (d: Draft) => {
    setF(d);
    forget();
    requestAnimationFrame(() => {
      form.current?.scrollIntoView({ block: 'nearest' });
      form.current?.querySelector<HTMLInputElement>('input[name=name]')?.focus();
    });
  };
  const close = () => {
    setF(null);
    forget();
  };
  async function save(e: FormEvent) {
    e.preventDefault();
    if (!f) return;
    setSaving(true);
    try {
      const v = (await act(
        {
          op: 'member',
          ...(f.id ? { id: f.id } : {}),
          name: f.name.trim(),
          role: { uz: f.role.trim(), en: f.roleEn.trim(), ru: f.roleRu.trim() },
          text: { uz: f.text.trim(), en: f.textEn.trim(), ru: f.textRu.trim() },
        },
        'member',
      )) as ContactsAdminView & { id: string };
      if (photo) {
        // odam saqlandi — rasm yuklanmasa, forma shu odam bilan ochiq qoladi (ikkinchi nusxa qo'shilmaydi)
        setF({ ...f, id: v.id });
        const body = new FormData();
        body.set('id', v.id);
        body.set('file', photo, 'jamoa.' + (photo.type.split('/')[1] || 'png'));
        const r = await request('/api/site/team', { method: 'POST', body }),
          x = await r.json();
        if (!r.ok)
          throw new Error(
            x.error || L('Rasm yuklanmadi', 'Picture not uploaded', 'Фото не загружено'),
          );
        setData(x);
      }
      toast(L('Saqlandi', 'Saved', 'Сохранено'));
      close();
    } catch (err) {
      if (photo) toast((err as Error).message);
    } finally {
      setSaving(false);
    }
  }
  const run = (input: unknown, done?: string) => void act(input, 'team', done).catch(() => {});
  const wait = saving || !!busy;
  const shown = preview || old?.img || '';
  return (
    <>
      <div className="bo-actions">
        <Button type="button" onClick={() => open(EMPTY)} disabled={wait}>
          <Plus size={16} /> {L('Odam qo‘shish', 'Add a person', 'Добавить человека')}
        </Button>
        <Button asChild variant="outline">
          <a href="/team" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} /> {L('Sahifani ko‘rish', 'View the page', 'Открыть страницу')}
          </a>
        </Button>
      </div>
      {f && (
        <form ref={form} className="bo-form team-form" onSubmit={(e) => void save(e)}>
          <h3>
            {f.id
              ? L('Tahrirlash', 'Edit', 'Изменить')
              : L('Yangi jamoa a’zosi', 'New team member', 'Новый участник')}
          </h3>
          <div className="team-form-in">
            <div className="team-form-photo">
              <label>
                {shown ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shown} alt="" />
                ) : (
                  <span>
                    <ImagePlus size={26} aria-hidden="true" />
                  </span>
                )}
                <b>
                  {shown
                    ? L('Rasmni almashtirish', 'Change picture', 'Сменить фото')
                    : L('Rasm tanlash', 'Choose a picture', 'Выбрать фото')}
                </b>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label={L('Rasm', 'Picture', 'Фото')}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    const turn = ++pick.current;
                    setReading(true);
                    try {
                      const small = await shrink(file, 900);
                      if (turn === pick.current) setPhoto(small);
                    } catch (err) {
                      if (turn === pick.current) toast((err as Error).message);
                    } finally {
                      if (turn === pick.current) setReading(false);
                    }
                  }}
                />
              </label>
              {photo ? (
                <button type="button" onClick={() => setPhoto(null)}>
                  {L('Tanlovni bekor qilish', 'Undo the choice', 'Отменить выбор')}
                </button>
              ) : (
                old?.img && (
                  <button
                    type="button"
                    disabled={wait}
                    onClick={() =>
                      run(
                        { op: 'photoRemove', id: old.id },
                        L('Rasm olib tashlandi', 'Picture removed', 'Фото убрано'),
                      )
                    }
                  >
                    {L('Rasmni olib tashlash', 'Remove picture', 'Убрать фото')}
                  </button>
                )
              )}
            </div>
            <div className="team-form-fields">
              <label>
                {L('Ism va familiya', 'Full name', 'Имя и фамилия')}
                <input
                  className="input"
                  name="name"
                  required
                  minLength={2}
                  maxLength={80}
                  value={f.name}
                  onChange={(e) => setF({ ...f, name: e.target.value })}
                />
              </label>
              <label>
                {L('Lavozimi', 'Position', 'Должность')}
                <input
                  className="input"
                  name="role"
                  required
                  minLength={2}
                  maxLength={80}
                  value={f.role}
                  placeholder={L('Fan o‘qituvchisi', 'Fan o‘qituvchisi', 'Fan o‘qituvchisi')}
                  onChange={(e) => setF({ ...f, role: e.target.value })}
                />
              </label>
              <label>
                {L('Nima vazifa qiladi', 'What they do', 'Чем занимается')}
                <textarea
                  className="input"
                  name="text"
                  rows={3}
                  maxLength={600}
                  value={f.text}
                  placeholder={L(
                    'Darslarni tayyorlaydi va qatnashchilar savoliga javob beradi.',
                    'Darslarni tayyorlaydi va qatnashchilar savoliga javob beradi.',
                    'Darslarni tayyorlaydi va qatnashchilar savoliga javob beradi.',
                  )}
                  onChange={(e) => setF({ ...f, text: e.target.value })}
                />
              </label>
              <details>
                <summary>
                  {L(
                    'Ruscha va inglizcha matn (ixtiyoriy)',
                    'Russian and English text (optional)',
                    'Текст на русском и английском (необязательно)',
                  )}
                </summary>
                <p className="bo-hint">
                  {L(
                    'Bo‘sh qoldirilsa, o‘zbekcha matn ko‘rinadi.',
                    'If left empty, the Uzbek text is shown.',
                    'Если оставить пустым, показывается узбекский текст.',
                  )}
                </p>
                {(
                  [
                    ['roleRu', 'textRu', 'Русский'],
                    ['roleEn', 'textEn', 'English'],
                  ] as const
                ).map(([role, text, name]) => (
                  <fieldset key={role}>
                    <legend>{name}</legend>
                    <input
                      className="input"
                      maxLength={80}
                      value={f[role]}
                      aria-label={name + ': ' + L('lavozimi', 'position', 'должность')}
                      placeholder={L('Lavozimi', 'Position', 'Должность')}
                      onChange={(e) => setF({ ...f, [role]: e.target.value })}
                    />
                    <textarea
                      className="input"
                      rows={2}
                      maxLength={600}
                      value={f[text]}
                      aria-label={name + ': ' + L('vazifasi', 'what they do', 'чем занимается')}
                      placeholder={L('Nima vazifa qiladi', 'What they do', 'Чем занимается')}
                      onChange={(e) => setF({ ...f, [text]: e.target.value })}
                    />
                  </fieldset>
                ))}
              </details>
            </div>
          </div>
          <div className="bo-actions">
            <Button type="submit" disabled={wait || reading} aria-busy={reading}>
              <Save size={16} />{' '}
              {reading
                ? L('Rasm tayyorlanmoqda…', 'Preparing the picture…', 'Фото готовится…')
                : L('Saqlash', 'Save', 'Сохранить')}
            </Button>
            <Button type="button" variant="ghost" onClick={close} disabled={saving}>
              {L('Bekor qilish', 'Cancel', 'Отмена')}
            </Button>
          </div>
        </form>
      )}
      {!team.length && !f && (
        <p className="bo-hint">
          {L(
            'Hali hech kim qo‘shilmagan. Birinchi odamni qo‘shsangiz, «Bizning jamoa» sahifasida ko‘rinadi.',
            'Nobody has been added yet. The first person you add will appear on the “Our team” page.',
            'Пока никого нет. Добавьте первого человека, и он появится на странице «Наша команда».',
          )}
        </p>
      )}
      <ul className="team-admin-list">
        {team.map((m, i) => (
          <li key={m.id}>
            {m.img ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={m.img} alt="" />
            ) : (
              <span aria-hidden="true">{initials(m.name)}</span>
            )}
            <div>
              <b>{m.name}</b>
              <small>{teamText(m.role, lang)}</small>
            </div>
            <div className="team-admin-tools">
              <button
                type="button"
                disabled={wait || i === 0}
                aria-label={m.name + ': ' + L('yuqoriga', 'move up', 'выше')}
                onClick={() => run({ op: 'move', id: m.id, dir: 'up' })}
              >
                <ArrowUp size={17} />
              </button>
              <button
                type="button"
                disabled={wait || i === team.length - 1}
                aria-label={m.name + ': ' + L('pastga', 'move down', 'ниже')}
                onClick={() => run({ op: 'move', id: m.id, dir: 'down' })}
              >
                <ArrowDown size={17} />
              </button>
              <button
                type="button"
                disabled={wait}
                aria-label={m.name + ': ' + L('tahrirlash', 'edit', 'изменить')}
                onClick={() => open(draftOf(m))}
              >
                <Pencil size={17} />
              </button>
              <button
                type="button"
                className="is-danger"
                disabled={wait}
                aria-label={m.name + ': ' + L('o‘chirish', 'delete', 'удалить')}
                onClick={() => {
                  if (
                    !window.confirm(
                      L(
                        `${m.name} jamoa sahifasidan olib tashlansinmi?`,
                        `Remove ${m.name} from the team page?`,
                        `Убрать ${m.name} со страницы команды?`,
                      ),
                    )
                  )
                    return;
                  if (f?.id === m.id) close();
                  run({ op: 'remove', id: m.id }, L('Olib tashlandi', 'Removed', 'Удалено'));
                }}
              >
                <Trash2 size={17} />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
