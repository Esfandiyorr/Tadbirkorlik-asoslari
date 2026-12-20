'use client';
import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { useL } from './common';
import { LEARN_PART_INFO, type LearnConfig, type LearnMode, type LearnPart } from '@/lib/learn';

/* 📚 08: administrator — dars ichidagi yangi bo'limlarni (Savol berish, Xatolarim daftari) yopadi (standart), sinov
   guruhlariga yoki hammaga ochadi. Yopilsa — menyu, «Bugun» kartasi va API darhol yopiladi, yozuvlar o'chirilmaydi.
   Server sozlamasi UNISTAY_MODULES=-lesson-questions / -mistakes bo'lsa — bu yerdan ochib bo'lmaydi. */
export function LearnAdmin() {
  const { request, toast } = useApp();
  const L = useL();
  const [config, setConfig] = useState<LearnConfig | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try {
      const r = await request('/api/learn');
      const v = await r.json();
      if (!r.ok) throw new Error(v.error || 'Yuklanmadi');
      setConfig(v.config || null);
      setError(v.config ? '' : 'Sozlama faqat administratorga ko‘rinadi.');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [request]);
  useEffect(() => {
    void load();
  }, [load]);
  if (error) return <p className="error-state">{error}</p>;
  if (!config) return <div className="skeleton h-64" />;
  return (
    <>
      {(Object.keys(LEARN_PART_INFO) as LearnPart[]).map((p) => (
        <PartCard
          key={p}
          part={p}
          value={config[p]}
          onSaved={(c) => {
            setConfig(c);
            toast(L('Saqlandi', 'Saved', 'Сохранено'));
          }}
          request={request}
        />
      ))}
      <p className="bo-hint">
        Darhol ortga qaytarish: «Yopiq»ni tanlab saqlang — bo‘lim menyudan, «Bugun» sahifasidan va
        to‘g‘ridan-to‘g‘ri havola hamda API orqali ham yopiladi. Yozilgan savollar o‘chirilmaydi.
      </p>
    </>
  );
}

function PartCard({
  part,
  value,
  onSaved,
  request,
}: {
  part: LearnPart;
  value: { mode: LearnMode; groups: string[] };
  onSaved: (c: LearnConfig) => void;
  request: (u: string, i?: RequestInit) => Promise<Response>;
}) {
  const { toast } = useApp();
  const [mode, setMode] = useState<LearnMode>(value.mode);
  const [groups, setGroups] = useState(value.groups.join(', '));
  const [busy, setBusy] = useState(false);
  const info = LEARN_PART_INFO[part];
  const submit = async () => {
    setBusy(true);
    try {
      const r = await request('/api/learn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          part,
          mode,
          groups:
            mode === 'pilot'
              ? groups
                  .split(/[,;\n]/)
                  .map((x) => x.trim())
                  .filter(Boolean)
              : [],
        }),
      });
      const v = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(v.error || 'Saqlanmadi');
      onSaved(v.config);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const options: [LearnMode, string, string][] = [
    ['off', 'Yopiq', 'Hech kimga ko‘rinmaydi (standart).'],
    ['pilot', 'Sinov guruhlari', 'Faqat ko‘rsatilgan guruhlardagi talabalar va xodimlar.'],
    ['all', 'Hammaga', 'Barcha talabalar va mustaqil o‘quvchilar.'],
  ];
  return (
    <section
      className="bo-card skin-admin learn-admin"
      aria-labelledby={'learn-' + part}
      data-part={part}
    >
      <h3 id={'learn-' + part}>{info.title}</h3>
      <p className="bo-hint">{info.about}</p>
      <fieldset className="skin-admin-modes">
        <legend className="skin-admin-legend">Holat</legend>
        {options.map(([key, name, hint]) => (
          <label key={key} className={'skin-admin-mode' + (mode === key ? ' on' : '')}>
            <input
              type="radio"
              name={'learn-mode-' + part}
              value={key}
              checked={mode === key}
              onChange={() => setMode(key)}
            />
            <span>
              <b>{name}</b>
              <small>{hint}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {mode === 'pilot' && (
        <label className="skin-admin-groups">
          Guruhlar (vergul bilan)
          <input
            className="input"
            value={groups}
            onChange={(e) => setGroups(e.target.value)}
            placeholder="AP-223, MB-101"
          />
        </label>
      )}
      <div className="row-actions">
        <Button size="sm" disabled={busy} onClick={() => void submit()}>
          <Save size={15} /> Saqlash
        </Button>
      </div>
    </section>
  );
}
