'use client';
import { useState, type ReactNode } from 'react';
import { FileText, IdCard, Link2, MessageCircleQuestion } from 'lucide-react';
import { CvTab, type CvWork } from './cv';
import { Entries } from './entries';
import { Lost, usePassport, useWords, Wait } from './common';
import { Questions } from './questions';
import { ShareTab } from './share';

/* 🪪 19: «Men haqimda va CV» — #pasport (savollar), #pasport/yozuvlar (tajriba, ta'lim, ko'nikma), #pasport/cv (CV
   tayyorlash), #pasport/havola (ulashish). Yozuv, CV va havola faqat egasiga;
   savollarga javoblarni egasi roziligi bilan administrator ham o'qiydi (components/admin/about.tsx). Boshqalar faqat egasi
   ochgan havola orqali tanlangan yozuvlarni ko'radi (public.tsx). */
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
              'Men haqimda va CV',
              'About me and CV',
              'Обо мне и CV',
              'passport.about-me-cv.title',
            )}
          </h1>
          <p>
            {L(
              'Savollarga javob bering, tajribangizni yozing va CV tuzing. Hech narsa yuklash shart emas.',
              'Answer the questions, add your experience and make a CV. Nothing to upload.',
              'Ответьте на вопросы, добавьте опыт и создайте CV. Загружать ничего не нужно.',
              'passport.about-me-cv.text',
            )}
          </p>
        </div>
        <nav
          className="pp-tabs"
          aria-label={L(
            'Bo‘lim qismlari',
            'Parts of this section',
            'Части раздела',
            'passport.section.aria',
          )}
        >
          {tab(
            '',
            <MessageCircleQuestion size={17} aria-hidden="true" />,
            L('Savollar', 'Questions', 'Вопросы', 'passport.questions.link'),
          )}
          {tab(
            'yozuvlar',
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
      ) : sub === 'yozuvlar' ? (
        <Entries mine={{ view: data, set, load }} />
      ) : (
        <Questions mine={{ view: data, set, load }} />
      )}
    </div>
  );
}
