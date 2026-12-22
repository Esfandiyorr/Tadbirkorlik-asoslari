'use client';
import { Link2 } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { tr } from '@/lib/points';
import { firebaseAuth } from '@/lib/firebase-client';
import { GLINK_OPEN } from './auth-panel';
import type { Vars } from '@/lib/cms/runtime';

/* 🔗 Profil: Google orqali kirgan (yangi hisobdagi) talaba eski ism-familiya profilini shu Google hisobiga ulaydi.
   Ulash kirish oynasida bo'ladi (components/auth-panel.tsx → «Talabamisiz?» qadami). */
export function GoogleLinkCard() {
  const { data, lang, holdLogin } = useApp();
  const u = data?.user;
  const google = firebaseAuth()?.currentUser?.providerData.some(
    (p) => p.providerId === 'google.com',
  );
  if (!u || u.role !== 'student' || u.id.startsWith('legacy_') || !google) return null;
  const L = (uz: string, en: string, ru: string, key?: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  return (
    <section className="panel profile-card">
      <h2>
        <Link2 size={18} aria-hidden="true" />{' '}
        {L(
          'Eski profilni ulash',
          'Link your old profile',
          'Привязать старый профиль',
          'cabinet.link-old-profile.title',
        )}
      </h2>
      <p className="muted">
        {L(
          'Avval ism-familiya va parol bilan kirganmisiz? O‘sha profilni shu Google hisobiga ulang — ballaringiz va guruhingiz qaytadi, keyin Google bilan kirganingizda doim o‘sha profil ochiladi.',
          'Did you use to sign in with your name and password? Link that profile to this Google account — your points and group come back, and Google sign-in will always open it.',
          'Раньше входили по имени и паролю? Привяжите тот профиль к этому Google-аккаунту — баллы и группа вернутся, а вход через Google будет открывать его.',
          'cabinet.did-use-sign-in.text',
        )}
      </p>
      <Button
        variant="outline"
        onClick={() => {
          try {
            sessionStorage.setItem(GLINK_OPEN, '1');
          } catch {}
          holdLogin(true);
          location.hash = 'login';
        }}
      >
        {L(
          'Profilimni ulash',
          'Link my profile',
          'Привязать профиль',
          'cabinet.link-my-profile.button',
        )}
      </Button>
    </section>
  );
}
