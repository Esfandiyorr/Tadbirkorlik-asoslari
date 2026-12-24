'use client';
import { useState } from 'react';
import { useApp } from './provider';
import { useCabinet } from './cabinet-feed';
import { Box, Pic, type T } from './cabinet-parts';
import { useLearnFeed } from './learn-feed';
import { adminChatPath } from './nav';
import { useShownSkin } from './skin';
import { hashOf, Lost, type Mine } from './today';
import { activityOf, type Activity as Item } from '@/lib/cabinet-activity';
import { agoText } from '@/lib/points';
import { STAGE_LABEL } from '@/lib/services';

/** So'nggi faollik: kecha nima qilgani va qayerda to'xtagani — har qatorda rasm, nomi, qisqa holati va kuni. */
const SHOWN = 5,
  MOST = 20;
const PIC: Record<Item['kind'], [string, string]> = {
  lesson: ['act-lesson', '🎓'],
  order: ['act-order', '🧾'],
  ask: ['act-ask', '❓'],
  chat: ['act-chat', '💬'],
  book: ['act-book', '📚'],
  cert: ['act-cert', '🏆'],
};

export function Activity({ mine, L }: { mine: Mine; L: T }) {
  const { data, lang } = useApp();
  const { feed } = useCabinet();
  const learn = useLearnFeed();
  const skin = useShownSkin();
  const [all, setAll] = useState(false);
  const { now } = mine.input;
  const list = activityOf({
    feed,
    places: data?.user?.closed?.includes('lessons') ? {} : learn.feed?.resume?.by,
    chatHref: adminChatPath(data),
    now,
  });
  const text = (x: Item): [string, string] => {
    if (x.kind === 'lesson')
      return [
        x.title,
        L(
          '{topic}-mavzu, {slide}-slaydda to‘xtadingiz',
          'Topic {topic}: you stopped at slide {slide}',
          'Тема {topic}: вы остановились на слайде {slide}',
          'cabinet.stopped-slide.text',
          { topic: x.topic, slide: x.slide },
        ),
      ];
    if (x.kind === 'order')
      return [
        x.title,
        L('Buyurtma', 'Order', 'Заказ', 'cabinet.order.text') +
          ' · ' +
          STAGE_LABEL[x.stage][lang === 'en' ? 1 : lang === 'ru' ? 2 : 0],
      ];
    if (x.kind === 'ask')
      return [
        x.title,
        x.reply
          ? L(
              'Savolingizga javob keldi',
              'Your question was answered',
              'На ваш вопрос ответили',
              'cabinet.question-answered.text',
            )
          : L('Dars savoli', 'Lesson question', 'Вопрос по уроку', 'cabinet.lesson-question.text'),
      ];
    if (x.kind === 'chat')
      return [
        L(
          'Administrator bilan suhbat',
          'Chat with the administrator',
          'Переписка с администратором',
          'cabinet.chat-with-administrator.aria',
        ),
        x.reply
          ? L('Javob keldi', 'Answered', 'Есть ответ', 'cabinet.answered.text')
          : L('Oxirgi xabar', 'Last message', 'Последнее сообщение', 'cabinet.last-message.text'),
      ];
    if (x.kind === 'book')
      return [
        x.title,
        x.done
          ? L(
              'Kitob o‘qib bo‘lindi',
              'Book finished',
              'Книга прочитана',
              'cabinet.book-finished.text',
            )
          : x.page
            ? L(
                'Kitob · {page}-bet',
                'Book · page {page}',
                'Книга · стр. {page}',
                'cabinet.book-page.text',
                { page: x.page },
              )
            : L('Kitob saqlandi', 'Book saved', 'Книга сохранена', 'cabinet.book-saved.text'),
      ];
    return [
      L(
        'Yakuniy test sertifikati',
        'Final test certificate',
        'Сертификат итогового теста',
        'cabinet.final-test-certificate.aria',
      ),
      L('Natija: {pct}%', 'Result: {pct}%', 'Результат: {pct}%', 'cabinet.result.text', {
        pct: x.pct,
      }),
    ];
  };
  return (
    <Box
      id="activity"
      pic="⏱️"
      title={L(
        'So‘nggi faollik',
        'Recent activity',
        'Последняя активность',
        'cabinet.recent-activity.title',
      )}
    >
      {list.length > 0 ? (
        <ul className="cb-acts-list">
          {list.slice(0, all ? MOST : SHOWN).map((x) => {
            const [title, note] = text(x);
            return (
              <li key={x.key} data-kind={x.kind}>
                <a href={hashOf(x.href)}>
                  <Pic id={PIC[x.kind][0]} icon={PIC[x.kind][1]} />
                  <span>
                    <b>{title}</b>
                    <small>{note}</small>
                  </span>
                  <time dateTime={new Date(x.at).toISOString()}>{agoText(x.at, lang, now)}</time>
                </a>
              </li>
            );
          })}
        </ul>
      ) : mine.waiting ? (
        <p className="cb-wait" aria-busy="true" />
      ) : (
        !mine.lost && (
          <p className="cb-empty">
            {L(
              'Dars ochsangiz, kitob o‘qisangiz yoki savol bersangiz, shu yerda ko‘rinadi.',
              'Lessons you open, books you read and questions you ask will appear here.',
              'Здесь появятся открытые уроки, книги и ваши вопросы.',
              'cabinet.lessons-open-books-read.empty',
            )}
          </p>
        )
      )}
      {!all && list.length > SHOWN && (
        <button type="button" className="cb-all" onClick={() => setAll(true)}>
          {L('Yana {n} ta', '{n} more', 'Ещё {n}', 'cabinet.more.text', {
            n: Math.min(list.length, MOST) - SHOWN,
          })}
        </button>
      )}
      {mine.lost && <Lost retry={mine.retry} />}
      {/* bezak: faqat ustunda bo'sh joy qolsa ko'rinadi, telefonda yuklanmaydi (app/cabinet.css) */}
      <span className="cb-desk" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={skin === 'daftar' ? '/skins/daftar/hero-neutral-560.webp' : '/cabinet/desk.svg'}
          alt=""
          width={360}
          height={230}
          loading="lazy"
          decoding="async"
        />
      </span>
    </Box>
  );
}
