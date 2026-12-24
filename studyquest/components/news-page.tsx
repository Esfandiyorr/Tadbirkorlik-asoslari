'use client';
import { useEffect } from 'react';
import { Newspaper, RefreshCw } from 'lucide-react';
import { useApp } from './provider';
import { Button } from './ui/button';
import { newsKicker, refreshNews, useNews } from './announcements';
import { SitePicture } from './site-content';
import { dueText, tr } from '@/lib/points';
import { visualPath } from '@/lib/site-visuals';

/* 📰 «So'nggi yangiliklar» (#yangiliklar) — administrator joylagan e'lonlar bitta sahifada. Kirish shart emas:
   mehmonga hammaga atalganlari, kirgan odamga o'ziga atalganlari ham chiqadi (components/announcements.tsx). */
export function NewsPage({ focus = '' }: { focus?: string }) {
  const { lang } = useApp();
  const { data, failed, now } = useNews();
  // 🔎 13: #yangiliklar/<id> — qidiruvdan kelingan e'lon ko'rinadigan joyga suriladi va ajratib ko'rsatiladi
  const target = !!focus && !!data?.news.some((x) => x.id === focus);
  useEffect(() => {
    if (!target) return;
    const el = document.getElementById('elon-' + focus);
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
  }, [target, focus]);
  const L = (uz: string, en: string, ru: string, key: string) => tr(lang, uz, en, ru, key);
  const list = data?.news || [];
  return (
    <div className="news-page">
      <header className="page-heading">
        <div>
          <h1>
            {L('So‘nggi yangiliklar', 'Latest news', 'Последние новости', 'news.latest-news.title')}
          </h1>
          <p>
            {L(
              'Kurslar, sinovlar va sayt haqidagi e’lonlar.',
              'Announcements about courses, tests and the site.',
              'Объявления о курсах, тестах и сайте.',
              'news.latest-news.text',
            )}
          </p>
        </div>
      </header>
      {failed ? (
        <section className="panel news-page-note" role="alert">
          <RefreshCw size={26} aria-hidden="true" />
          <div>
            <b>
              {L('Ma’lumot olinmadi', 'Could not load', 'Данные не получены', 'news.failed.title')}
            </b>
            <p>
              {L(
                'Internetni tekshiring va qayta urinib ko‘ring.',
                'Check your connection and try again.',
                'Проверьте интернет и попробуйте ещё раз.',
                'news.failed.text',
              )}
            </p>
          </div>
          <Button size="sm" onClick={() => void refreshNews()}>
            {L('Qayta urinish', 'Try again', 'Повторить', 'news.retry.button')}
          </Button>
        </section>
      ) : !data ? (
        <div className="skeleton h-64" />
      ) : !list.length ? (
        <section className="panel news-page-note">
          <Newspaper size={26} aria-hidden="true" />
          <div>
            <b>
              {L(
                'Hozircha yangilik yo‘q',
                'No news yet',
                'Пока новостей нет',
                'news.no-news-page.title',
              )}
            </b>
            <p>
              {L(
                'Yangi e’lon chiqsa, shu yerda ko‘rinadi.',
                'New announcements will appear here.',
                'Новые объявления появятся здесь.',
                'news.no-news-page.text',
              )}
            </p>
          </div>
        </section>
      ) : (
        <div className="news-page-list">
          {list.map((x) => (
            <article
              key={x.id}
              id={'elon-' + x.id}
              tabIndex={-1}
              className={'panel news-card' + (x.id === focus ? ' is-target' : '')}
            >
              <SitePicture
                className="news-card-img"
                imageKey={visualPath('news', x.id)}
                original={x.img}
              />
              <div className="news-card-body">
                <small>
                  {x.level && x.level !== 'info' && <b>{newsKicker(x, lang)} · </b>}
                  <time dateTime={new Date(x.at).toISOString()}>
                    {dueText(x.at, lang, now()).date}
                  </time>
                </small>
                {x.h && <h2>{x.h}</h2>}
                <p>{x.t}</p>
                {x.link && (
                  <a
                    className="news-reader-cta"
                    href={x.link}
                    {...(/^https?:/.test(x.link)
                      ? { target: '_blank', rel: 'noopener noreferrer' }
                      : {})}
                  >
                    {L('Batafsil', 'Learn more', 'Подробнее', 'news.learn-more-4.label')} →
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
