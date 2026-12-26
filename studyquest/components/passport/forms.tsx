'use client';
import { useState, type FormEvent } from 'react';
import { Lock } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { Sheet } from '../admin/kit';
import { Oops, useAct, useWords, type Mine } from './common';
import { fieldWords } from '@/lib/passport-text';
import {
  EMPTY_ITEM,
  hasField,
  LANG_LEVELS,
  LIMITS,
  SKILL_LEVELS,
  type ItemData,
  type ItemKind,
  type PassportItem,
  type PassportProfile,
} from '@/lib/passport';

/* ✍️ 19: bosh qism va bitta yozuv oynasi. Majburiy maydon bitta — nomi; qolgani ixtiyoriy, bo'shi hujjatda chiqmaydi. */
export function ProfileForm({ mine, onClose }: { mine: Mine; onClose: () => void }) {
  const { toast } = useApp();
  const { L, W } = useWords();
  const act = useAct(mine);
  const [p, setP] = useState<PassportProfile>(mine.view.profile);
  // ochilgan paytdagi versiya: boshqa oynada o'zgargan bo'lsa server aytadi
  const [v, setV] = useState(mine.view.v);
  const put = (x: Partial<PassportProfile>) => setP({ ...p, ...x });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await act.run({ op: 'profile', v, data: p });
    if (!ok) return;
    setV(ok.v);
    toast(L('Saqlandi', 'Saved', 'Сохранено', 'passport.saved.message'));
    onClose();
  };
  return (
    <Sheet
      title={L('O‘zim haqimda', 'About me', 'О себе', 'passport.about-me.title')}
      closeLabel={L('Yopish', 'Close', 'Закрыть', 'passport.close.aria')}
      onClose={onClose}
    >
      <form className="pp-form" onSubmit={(e) => void save(e)}>
        <label className="ad-field">
          {L('CV’dagi ism', 'Name in the CV', 'Имя в CV', 'passport.cv-name.label')}
          <input
            value={p.name}
            maxLength={LIMITS.name}
            placeholder={mine.view.name}
            autoComplete="name"
            onChange={(e) => put({ name: e.target.value })}
          />
          <small>
            {L(
              'Bo‘sh qoldirsangiz, hisobingizdagi ism chiqadi. Sertifikatdagi ism o‘zgarmaydi.',
              'If left empty, your account name is used. The name on certificates does not change.',
              'Если оставить пустым, будет имя из аккаунта. Имя в сертификатах не изменится.',
              'passport.cv-name-explained.text',
            )}
          </small>
        </label>
        <label className="ad-field">
          {L(
            'Kasb yoki maqsad',
            'Profession or goal',
            'Профессия или цель',
            'passport.headline.label',
          )}
          <input
            value={p.headline}
            maxLength={LIMITS.headline}
            placeholder={L(
              'Masalan: sotuvchi-maslahatchi',
              'For example: sales assistant',
              'Например: продавец-консультант',
              'passport.headline.hint',
            )}
            onChange={(e) => put({ headline: e.target.value })}
          />
        </label>
        <label className="ad-field">
          {W.section.about}
          <textarea
            value={p.about}
            maxLength={LIMITS.about}
            rows={5}
            onChange={(e) => put({ about: e.target.value })}
          />
        </label>
        <p className="pp-note">
          <Lock size={16} aria-hidden="true" />
          {L(
            'Quyidagilar ixtiyoriy va yashirin turadi: har bir CV yoki havolada alohida belgilaysiz.',
            'The fields below are optional and hidden: you tick them separately for each CV or link.',
            'Поля ниже необязательны и скрыты: вы отмечаете их отдельно для каждого CV или ссылки.',
            'passport.contacts-optional.text',
          )}
        </p>
        <div className="ad-grid">
          <label className="ad-field">
            {W.contact.phone}
            <input
              type="tel"
              value={p.phone}
              maxLength={40}
              autoComplete="tel"
              onChange={(e) => put({ phone: e.target.value })}
            />
          </label>
          <label className="ad-field">
            {W.contact.email}
            <input
              type="email"
              value={p.email}
              maxLength={120}
              autoComplete="email"
              onChange={(e) => put({ email: e.target.value })}
            />
          </label>
          <label className="ad-field">
            {W.contact.place}
            <input
              value={p.place}
              maxLength={120}
              onChange={(e) => put({ place: e.target.value })}
            />
          </label>
          <label className="ad-field">
            {W.contact.link}
            <input
              value={p.link}
              maxLength={LIMITS.link}
              inputMode="url"
              onChange={(e) => put({ link: e.target.value })}
            />
          </label>
        </div>
        <Oops text={act.error} />
        <div className="ad-actions">
          <Button type="submit" disabled={act.busy}>
            {L('Saqlash', 'Save', 'Сохранить', 'passport.save-profile.button')}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export function ItemForm({
  mine,
  kind,
  item,
  onClose,
}: {
  mine: Mine;
  kind: ItemKind;
  item?: PassportItem;
  onClose: () => void;
}) {
  const { toast } = useApp();
  const { L, W } = useWords();
  const words = fieldWords(L, kind);
  const act = useAct(mine);
  const [d, setD] = useState<ItemData>(item?.data || EMPTY_ITEM);
  const put = (x: Partial<ItemData>) => setD({ ...d, ...x });
  const has = (f: Parameters<typeof hasField>[1]) => hasField(kind, f);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await act.run({
      op: 'item',
      id: item?.id ?? null,
      v: item?.v ?? 0,
      kind,
      data: { ...d, to: d.now ? '' : d.to },
    });
    if (!ok) return;
    toast(L('Saqlandi', 'Saved', 'Сохранено', 'passport.saved.message'));
    onClose();
  };
  return (
    <Sheet
      title={W.kind[kind]}
      closeLabel={L('Yopish', 'Close', 'Закрыть', 'passport.close.aria')}
      onClose={onClose}
    >
      <form className="pp-form" onSubmit={(e) => void save(e)}>
        {item?.state === 'ok' && (
          <p className="pp-note">
            <Lock size={16} aria-hidden="true" />
            {L(
              'Bu yozuv tasdiqlangan. Uni o‘zgartirsangiz, tasdiq bekor bo‘ladi va qayta yuborish kerak bo‘ladi.',
              'This entry is confirmed. Changing it removes the confirmation, and you would need to send it again.',
              'Эта запись подтверждена. Если изменить её, подтверждение снимется и нужно будет отправить снова.',
              'passport.editing-removes-confirmation.text',
            )}
          </p>
        )}
        <label className="ad-field">
          {words.title}
          <input
            required
            minLength={2}
            maxLength={LIMITS.title}
            value={d.title}
            placeholder={words.hint}
            onChange={(e) => put({ title: e.target.value })}
          />
        </label>
        {has('org') && (
          <label className="ad-field">
            {words.org}
            <input
              maxLength={LIMITS.org}
              value={d.org}
              onChange={(e) => put({ org: e.target.value })}
            />
          </label>
        )}
        {has('level') && (
          <label className="ad-field">
            {L('Daraja', 'Level', 'Уровень', 'passport.level.label')}
            <select value={d.level} onChange={(e) => put({ level: e.target.value })}>
              <option value="">
                {L('Yozilmasin', 'Leave out', 'Не указывать', 'passport.leave-out.option')}
              </option>
              {(kind === 'skill' ? SKILL_LEVELS : LANG_LEVELS).map((x) => (
                <option key={x} value={x}>
                  {W.levelText(x)}
                </option>
              ))}
            </select>
          </label>
        )}
        {(has('dates') || has('date')) && (
          <div className="pp-dates">
            <Month
              label={
                has('date')
                  ? L('Berilgan sana', 'Issued', 'Дата выдачи', 'passport.issued.label')
                  : L('Boshlangan', 'Started', 'Начало', 'passport.started.label')
              }
              value={d.from}
              onChange={(from) => put({ from })}
            />
            {has('dates') && !d.now && (
              <Month
                label={L('Tugagan', 'Finished', 'Окончание', 'passport.finished.label')}
                value={d.to}
                onChange={(to) => put({ to })}
              />
            )}
            {has('dates') && (
              <label className="pp-check">
                <input
                  type="checkbox"
                  checked={d.now}
                  onChange={(e) => put({ now: e.target.checked })}
                />
                {L(
                  'Hozir ham davom etyapti',
                  'Still ongoing',
                  'Продолжается сейчас',
                  'passport.ongoing.label',
                )}
              </label>
            )}
          </div>
        )}
        {has('text') && (
          <label className="ad-field">
            {L(
              'Qisqacha: nima qildingiz, natijasi',
              'In short: what you did and the result',
              'Кратко: что делали и результат',
              'passport.entry-text.label',
            )}
            <textarea
              rows={4}
              maxLength={LIMITS.text}
              value={d.text}
              onChange={(e) => put({ text: e.target.value })}
            />
          </label>
        )}
        {has('link') && (
          <label className="ad-field">
            {L('Havola', 'Link', 'Ссылка', 'passport.entry-link.label')}
            <input
              inputMode="url"
              maxLength={LIMITS.link}
              value={d.link}
              placeholder="https://"
              onChange={(e) => put({ link: e.target.value })}
            />
          </label>
        )}
        <Oops text={act.error} />
        <div className="ad-actions">
          <Button type="submit" disabled={act.busy || d.title.trim().length < 2}>
            {L('Saqlash', 'Save', 'Сохранить', 'passport.save-entry.button')}
          </Button>
          <Button type="button" variant="outline" onClick={onClose}>
            {L('Bekor qilish', 'Cancel', 'Отмена', 'passport.cancel.button')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
/** Oy ixtiyoriy: «2024» ham, «2024-09» ham bo'ladi. */
function Month({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  const { L } = useWords();
  const [year, setYear] = useState(value.slice(0, 4));
  const [month, setMonth] = useState(value.slice(5, 7));
  const top = new Date().getFullYear() + 8;
  const set = (y: string, m: string) => {
    setYear(y);
    setMonth(m);
    onChange(y ? (m ? `${y}-${m}` : y) : '');
  };
  return (
    <fieldset className="pp-month">
      <legend>{label}</legend>
      <select
        aria-label={L('{date}: yil', '{date}: year', '{date}: год', 'passport.year.aria', {
          date: label,
        })}
        value={year}
        onChange={(e) => set(e.target.value, e.target.value ? month : '')}
      >
        <option value="">{L('Yil', 'Year', 'Год', 'passport.year.option')}</option>
        {Array.from({ length: top - 1949 }, (_, i) => String(top - i)).map((y) => (
          <option key={y}>{y}</option>
        ))}
      </select>
      <select
        aria-label={L('{date}: oy', '{date}: month', '{date}: месяц', 'passport.month.aria', {
          date: label,
        })}
        value={month}
        disabled={!year}
        onChange={(e) => set(year, e.target.value)}
      >
        <option value="">{L('Oy', 'Month', 'Месяц', 'passport.month.option')}</option>
        {Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
    </fieldset>
  );
}
