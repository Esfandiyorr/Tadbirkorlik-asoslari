'use client';
import { useEffect } from 'react';
import { part } from './part';
import { useApp } from './provider';
import { useShownSkin } from './skin';

/* 🏠 Bosh sahifaning uch ko'rinishi: mehmon, asl va «Daftar». Faqat ko'rinadigani yuklanadi (11). */
export const GuestHome = part(() => import('./guest-home').then((m) => m.GuestHome));
export const LearnerHome = part(() => import('./learner-home').then((m) => m.LearnerHome));
export const DaftarEntry = part(() => import('./daftar-entry').then((m) => m.DaftarEntry));

/** Oldingi tashrifda ko'ringan bosh sahifa bo'lagi oldindan so'raladi (faqat ko'rinish turi saqlanadi). */
const LAST = 'sq-home-view';
const VIEWS = { mehmon: GuestHome, asl: LearnerHome, daftar: DaftarEntry };
export function preloadHome() {
  try {
    VIEWS[localStorage.getItem(LAST) as keyof typeof VIEWS]?.preload();
  } catch {}
}

/* ============================== BOSH SAHIFA ============================== */
export function Dashboard() {
  const { data, legacy } = useApp();
  // 🎨 Premium «Daftar» dizayni — server tasdiqlagan bo'lsa (yoki shu oynada ko'rib chiqilsa)
  const skin = useShownSkin();
  const view =
    !data?.user && !legacy ? 'mehmon' : skin === 'daftar' && data?.user ? 'daftar' : 'asl';
  useEffect(() => {
    try {
      localStorage.setItem(LAST, view);
    } catch {}
  }, [view]);
  if (view === 'mehmon') return <GuestHome />;
  if (view === 'daftar' && data?.user) return <DaftarEntry key={'daftar-' + data.user.id} />;
  return <LearnerHome key={data?.user?.id || legacy?.id} />;
}
