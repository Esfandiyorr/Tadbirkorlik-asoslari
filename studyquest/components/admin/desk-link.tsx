'use client';
import { useEffect, useRef } from 'react';
import { ListChecks } from 'lucide-react';
import { useApp } from '../provider';

/** Menyu bandi: vakolatli xodimga (administrator va o'qituvchining o'z paneli bor). */
export function DeskNavLink({ active }: { active: boolean }) {
  const { data } = useApp();
  const u = data?.user;
  if (!u?.duties?.length || u.role === 'admin' || u.role === 'teacher') return null;
  return (
    <a className={active ? 'active' : ''} href="#ishlar">
      <ListChecks size={19} />
      Bugungi ishlar
    </a>
  );
}

/** Administrator kirganda birinchi bo'lib «Bugungi ishlar» chiqadi: hozirgina kirgan bo'lsa yoki sayt manzilsiz (ilova
    belgisidan, tadbirkorlik-asoslari.uz) ochilsa. Aniq sahifa so'ralgan bo'lsa (#home, #library, …) — o'sha ochiladi. */
export function useDeskFirst(who: 'loading' | 'out' | 'admin' | 'other') {
  const start = useRef<string | null>(null);
  const wasOut = useRef(false);
  const done = useRef(false);
  useEffect(() => {
    if (start.current === null) start.current = location.hash;
    if (who === 'loading') return;
    if (who === 'out') {
      wasOut.current = true;
      done.current = false;
      return;
    }
    if (done.current) return;
    done.current = true;
    if (who !== 'admin') return;
    const here = /^#?(home|login|courses)?$/.test(location.hash);
    if (here && (wasOut.current || !start.current)) location.hash = 'admin';
  }, [who]);
}
