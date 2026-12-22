'use client';
import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { tr } from '@/lib/points';
import { useApp } from '../provider';
import { Button } from '../ui/button';
import { leaveSafe, safeMode } from './live';

/* 🛟 Xavfsiz (standart) ko'rinish yoqilganda: foydalanuvchi buni bilsin va bir bosishda chiqa olsin. */
export function SafeBar() {
  const { lang } = useApp();
  const [on, setOn] = useState(false);
  useEffect(() => setOn(safeMode()), []);
  if (!on) return null;
  return (
    <div className="skin-preview-bar" role="status">
      <span>
        <ShieldCheck size={16} aria-hidden="true" />{' '}
        {tr(lang, 'Standart ko‘rinish yoqilgan', 'Standard look is on', 'Включён стандартный вид')}
      </span>
      <Button size="sm" variant="outline" onClick={leaveSafe}>
        {tr(lang, 'Odatdagi ko‘rinish', 'Back to normal', 'Обычный вид')}
      </Button>
    </div>
  );
}
