'use client';
import { useEffect, useState } from 'react';
import { Download, Smartphone, Check } from 'lucide-react';
import { Button } from './ui/button';
import { useApp } from './provider';
import { tr } from '@/lib/points';
type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};
export function InstallApp({
  prompt,
  onInstalled,
}: {
  prompt: InstallPrompt | null;
  onInstalled: () => void;
}) {
  const { lang, toast } = useApp(),
    [installed, setInstalled] = useState(false),
    [ios, setIos] = useState(false);
  useEffect(() => {
    const update = () =>
      setInstalled(
        matchMedia('(display-mode: standalone)').matches ||
          !!(navigator as Navigator & { standalone?: boolean }).standalone,
      );
    update();
    setIos(
      /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    );
    window.addEventListener('appinstalled', update);
    return () => window.removeEventListener('appinstalled', update);
  }, []);
  async function install() {
    if (!prompt) {
      toast(
        ios
          ? tr(
              lang,
              'Safari → Ulashish → Bosh ekranga qo‘shish',
              'Safari → Share → Add to Home Screen',
              'Safari → Поделиться → На экран «Домой»',
              'app.safari-share-add-home.message',
            )
          : tr(
              lang,
              'Brauzer menyusi → Ilovani o‘rnatish',
              'Browser menu → Install app',
              'Меню браузера → Установить приложение',
              'app.browser-menu-install-app.message',
            ),
      );
      return;
    }
    await prompt.prompt();
    const result = await prompt.userChoice;
    if (result.outcome === 'accepted') {
      setInstalled(true);
      onInstalled();
    }
  }
  return (
    <section className="install-page panel">
      <img
        loading="lazy"
        decoding="async"
        src="/icon-192.png"
        width={88}
        height={88}
        alt="Unistay"
      />
      <span className="eyebrow">TERDU</span>
      <h1>
        {tr(lang, 'Unistay ilovasi', 'Unistay app', 'Приложение Unistay', 'app.unistay-app.title')}
      </h1>
      <p>
        {tr(
          lang,
          'Darslar, akademik ballar va o‘yin maydoni — telefoningiz bosh ekranida.',
          'Lessons, academic scores and the game arena on your home screen.',
          'Уроки, учебные баллы и игровая арена — на главном экране телефона.',
          'app.lessons-academic-scores-game.text',
        )}
      </p>
      <Button onClick={install} disabled={installed}>
        {installed ? <Check size={18} /> : <Download size={18} />}{' '}
        {installed
          ? tr(
              lang,
              'Ilova o‘rnatilgan',
              'App installed',
              'Приложение установлено',
              'app.app-installed.button',
            )
          : tr(
              lang,
              'Ilovani o‘rnatish',
              'Install app',
              'Установить приложение',
              'app.install-app.button',
            )}
      </Button>
      <div className="install-instructions">
        <Smartphone size={26} />
        <h2>
          {ios
            ? 'iPhone / iPad'
            : tr(
                lang,
                'Android / kompyuter',
                'Android / computer',
                'Android / компьютер',
                'app.android-computer.title',
              )}
        </h2>
        <p>
          {ios
            ? tr(
                lang,
                'Safari brauzerida Ulashish tugmasi → Bosh ekranga qo‘shish → Qo‘shish.',
                'In Safari: Share → Add to Home Screen → Add.',
                'В Safari: Поделиться → На экран «Домой» → Добавить.',
                'app.in-safari-share-add.text',
              )
            : tr(
                lang,
                'Chrome yoki Edge menyusidan “Ilovani o‘rnatish” yoki “Bosh ekranga qo‘shish” ni tanlang.',
                'In the Chrome or Edge menu choose “Install app” or “Add to Home screen”.',
                'В меню Chrome или Edge выберите «Установить приложение» или «Добавить на главный экран».',
                'app.in-chrome-edge-menu.text',
              )}
        </p>
        <p className="muted">
          {tr(
            lang,
            'Mavjud hisobingiz va ballaringiz saqlanadi. Darslar, reyting va musobaqalar uchun internet kerak.',
            'Your existing account and points are preserved. Lessons, rankings and competitions require an internet connection.',
            'Ваш аккаунт и баллы сохраняются. Для уроков, рейтинга и соревнований нужен интернет.',
            'app.existing-account-points-preserved.text',
          )}
        </p>
        <p className="muted">
          <a href={'/privacy?lang=' + lang} target="_blank" rel="noopener">
            {tr(
              lang,
              'Maxfiylik siyosati',
              'Privacy Policy',
              'Политика конфиденциальности',
              'app.privacy-policy.label',
            )}
          </a>
          {' · '}
          <a href={'/delete-account?lang=' + lang} target="_blank" rel="noopener">
            {tr(
              lang,
              'Hisobni o‘chirish',
              'Delete account',
              'Удаление аккаунта',
              'app.delete-account.label',
            )}
          </a>
        </p>
      </div>
    </section>
  );
}
