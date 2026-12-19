'use client';
import { useState } from 'react';
import { Eye, Save } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useSkin } from '../skin';
import { useL } from './common';

/* 🎨 Administrator: Premium dizaynlar modulini yopadi (standart), sinov guruhlariga yoki hamma faol Premium
   obunachiga ochadi. Yopilsa — hamma darhol asl dizaynda, talabalar tanlovi o'chirilmaydi. Server sozlamasi
   UNISTAY_MODULES=-skins bo'lsa — bu yerdan ochib bo'lmaydi. Dizayn rasmlari «Rasmlar va stikerlar»da yoki
   «Ko'rib chiqish» + «Tahrirlashni boshlash» bilan sahifaning o'zida almashtiriladi. */
export function SkinAdmin() {
  const { request, toast } = useApp();
  const L = useL();
  const { view, setPreview, reload } = useSkin();
  const config = view?.config;
  const [mode, setMode] = useState<'off' | 'pilot' | 'all' | null>(null);
  const [groups, setGroups] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!view?.staff || !config) return null;
  const m = mode ?? config.mode;
  const g = groups ?? config.groups.join(', ');
  const submit = async () => {
    setBusy(true);
    try {
      const r = await request('/api/skin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: m,
          groups:
            m === 'pilot'
              ? g
                  .split(/[,;\n]/)
                  .map((x) => x.trim())
                  .filter(Boolean)
              : [],
        }),
      });
      const v = (await r.json().catch(() => null)) as { error?: string } | null;
      if (!r.ok) throw new Error(v?.error || L('Saqlanmadi', 'Not saved', 'Не сохранено'));
      reload();
      setMode(null);
      setGroups(null);
      toast(L('Saqlandi', 'Saved', 'Сохранено'));
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const options: [typeof m, string, string][] = [
    [
      'off',
      L('Yopiq', 'Closed', 'Закрыто'),
      L(
        'Hamma asl dizaynda. Tanlovlar saqlanib qoladi.',
        'Everyone sees the original design. Choices are kept.',
        'У всех исходный дизайн. Выбор сохраняется.',
      ),
    ],
    [
      'pilot',
      L('Sinov guruhlari', 'Pilot groups', 'Пилотные группы'),
      L(
        'Faqat ko‘rsatilgan guruhlardagi faol Premium obunachilar tanlay oladi.',
        'Only active Premium subscribers in these groups can choose.',
        'Выбирать могут только активные подписчики из этих групп.',
      ),
    ],
    [
      'all',
      L('Hammaga', 'Everyone', 'Всем'),
      L(
        'Har bir faol Premium obunachi tanlay oladi. Hech kimning ko‘rinishi majburan almashmaydi.',
        'Every active Premium subscriber can choose. Nobody’s look changes by force.',
        'Выбрать может каждый активный подписчик. Ничей вид не меняется принудительно.',
      ),
    ],
  ];
  return (
    <section className="bo-card skin-admin" aria-labelledby="skin-admin-title">
      <h3 id="skin-admin-title">{L('Premium dizaynlar', 'Premium designs', 'Премиум-дизайны')}</h3>
      <fieldset className="skin-admin-modes">
        <legend className="sr-only">{L('Holat', 'Status', 'Состояние')}</legend>
        {options.map(([key, name, hint]) => (
          <label key={key} className={'skin-admin-mode' + (m === key ? ' on' : '')}>
            <input
              type="radio"
              name="skin-mode"
              value={key}
              checked={m === key}
              onChange={() => setMode(key)}
            />
            <span>
              <b>{name}</b>
              <small>{hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {m === 'pilot' && (
        <label className="skin-admin-groups">
          {L('Guruhlar (vergul bilan)', 'Groups (comma separated)', 'Группы (через запятую)')}
          <input
            className="input"
            value={g}
            onChange={(e) => setGroups(e.target.value)}
            placeholder="AP-223, MB-101"
          />
        </label>
      )}
      <div className="row-actions">
        <Button size="sm" disabled={busy} onClick={() => void submit()}>
          <Save size={15} /> {L('Saqlash', 'Save', 'Сохранить')}
        </Button>
        <Button size="sm" variant="outline" onClick={() => setPreview('daftar')}>
          <Eye size={15} />{' '}
          {L('«Daftar»ni ko‘rib chiqish', 'Preview “Notebook”', 'Просмотр «Тетради»')}
        </Button>
      </div>
      <p className="bo-hint">
        {L(
          '«Daftar» rasmlarini almashtirish: pastdagi «Rasmlar va stikerlar»da «Dizayn: Daftar» guruhidan tanlang yoki «Ko‘rib chiqish»ni bosib, «Tahrirlashni boshlash» bilan sahifaning o‘zida rasm ustiga bosing. Asl dizayn rasmlari o‘zgarmaydi.',
          'To change Notebook pictures, pick them in “Pictures and stickers” under “Design: Notebook”, or press “Preview” and then “Start editing” and click a picture on the page. Original design pictures stay the same.',
          'Картинки «Тетради» меняются в «Картинки и стикеры» (группа «Дизайн: Тетрадь») или через «Просмотр» и «Начать правку» прямо на странице. Картинки исходного дизайна не меняются.',
        )}
      </p>
    </section>
  );
}
