'use client';
import { useState, type ReactNode } from 'react';
import { FileText, IdCard, Link2 } from 'lucide-react';
import { CvTab, type CvWork } from './cv';
import { Entries } from './entries';
import { Lost, usePassport, useWords, Wait } from './common';
import { ShareTab } from './share';

/* 🪪 19: yutuqlar pasporti — #pasport (yozuvlarim), #pasport/cv (CV tayyorlash), #pasport/havola (ulashish).
   Hammasi faqat egasiga; boshqalar faqat egasi ochgan havola orqali tanlangan yozuvlarni ko'radi (public.tsx). */
export function PassportPage({ sub }: { sub: string }) {
  const { L } = useWords();
  const { data, set, error, load } = usePassport();
  // bo'limlar orasida o'tganda tayyorlanayotgan CV yo'qolmaydi
  const [work, setWork] = useState<CvWork | null>(null);
  const tab = (id: string, icon: ReactNode, name: string) => (
    <a
      href={'#pasport' + (id && '/' + id)}
      className={sub === id ? 'on' : ''}
      aria-current={sub === id ? 'page' : undefined}
    >
      {icon}
      {name}
    </a>
  );
  return (
    <div className="pp">
      <header className="page-heading pp-head">
        <div>
          <h1>
            {L(
              'Yutuqlar pasporti',
              'Achievement passport',
              'Паспорт достижений',
              'passport.passport.title',
            )}
          </h1>
          <p>
            {L(
              'Bilim, tajriba va hujjatlaringiz bitta joyda. Siz ochmaguningizcha buni faqat siz ko‘rasiz.',
              'Your knowledge, experience and documents in one place. Only you see it until you share it.',
              'Ваши знания, опыт и документы в одном месте. Пока вы не поделитесь, это видите только вы.',
              'passport.only-you-until-shared.text',
            )}
          </p>
        </div>
        <nav
          className="pp-tabs"
          aria-label={L(
            'Pasport bo‘limi',
            'Passport section',
            'Раздел паспорта',
            'passport.section.aria',
          )}
        >
          {tab(
            '',
            <IdCard size={17} aria-hidden="true" />,
            L('Yozuvlarim', 'My entries', 'Мои записи', 'passport.my-entries.link'),
          )}
          {tab(
            'cv',
            <FileText size={17} aria-hidden="true" />,
            L('CV tayyorlash', 'Make a CV', 'Создать CV', 'passport.make-cv.link'),
          )}
          {tab(
            'havola',
            <Link2 size={17} aria-hidden="true" />,
            L('Havola', 'Share link', 'Ссылка', 'passport.share-link.link'),
          )}
        </nav>
      </header>
      {!data ? (
        error ? (
          <Lost retry={() => void load()} />
        ) : (
          <Wait />
        )
      ) : sub === 'cv' ? (
        <CvTab mine={{ view: data, set, load }} work={work} setWork={setWork} />
      ) : sub === 'havola' ? (
        <ShareTab mine={{ view: data, set, load }} />
      ) : (
        <Entries mine={{ view: data, set, load }} />
      )}
    </div>
  );
}
