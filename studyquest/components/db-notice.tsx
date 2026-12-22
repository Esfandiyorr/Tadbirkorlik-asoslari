'use client';
import { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import { useApp } from './provider';
import { tr } from '@/lib/points';
import type { Vars } from '@/lib/cms/runtime';

/* 🛠 Asl baza ishlamay qolsa (masalan, Google uni vaqtincha to'xtatsa) — saytning eng tepasida tushunarli xabar.
   Holat /api/status orqali tekshiriladi; baza qaytsa, xabar o'zi yo'qoladi. */
export function DbNotice() {
  const { lang } = useApp(),
    L = (a: string, b: string, c: string, key?: string, vars?: Vars) =>
      tr(lang, a, b, c, key, vars);
  const [down, setDown] = useState(false);
  useEffect(() => {
    let stop = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      try {
        const r = await fetch('/api/status', { cache: 'no-store' });
        const v = r.ok ? ((await r.json()) as { db?: string }) : null;
        if (!stop) setDown(v?.db === 'down');
        if (!stop) timer = setTimeout(check, v?.db === 'down' ? 60_000 : 300_000);
      } catch {
        if (!stop) timer = setTimeout(check, 120_000);
      }
    };
    void check();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, []);
  if (!down) return null;
  return (
    <div className="db-notice" role="status">
      <Wrench size={18} aria-hidden="true" />
      <p>
        <b>
          {L(
            'Texnik ishlar olib borilmoqda.',
            'Maintenance in progress.',
            'Идут технические работы.',
            'status.maintenance-in-progress.text',
          )}
        </b>{' '}
        {L(
          'Kirish, ballar va to‘lovlar vaqtincha ishlamaydi. Tez orada hammasi tiklanadi — rahmat, sabringiz uchun!',
          'Sign-in, points and payments are temporarily unavailable. Everything will be back soon — thank you for your patience!',
          'Вход, баллы и оплаты временно недоступны. Скоро всё восстановится — спасибо за терпение!',
          'status.sign-in-points-payments.text',
        )}
      </p>
    </div>
  );
}
