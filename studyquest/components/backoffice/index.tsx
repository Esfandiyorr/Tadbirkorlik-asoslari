'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '../ui/button';
import { AvatarAdmin } from '../avatar-admin';
import { NewsAdmin } from '../announcements';
import { PromoAdmin } from '../promo';
import { useL } from './common';
import { LiveAdmin } from './live-admin';
import { TopicQuizAdmin } from './topic-quiz-admin';
import { ContentAdmin } from './content-admin';
import { AvatarLibraryAdmin } from './avatar-library-admin';
import { VideoAdmin } from './video-admin';
import { PushAdmin } from './push-admin';
import { AppAdmin } from './app-admin';
import { LibraryAdmin } from './library-admin';
import { PremiumAdmin } from './premium-admin';
import { PaymentsAdmin } from './payments-admin';
import { CourseAccessAdmin } from './course-access-admin';
import { ServicesAdmin } from './services-admin';
import { ExamAdmin } from './exam-admin';
import { RemindersAdmin } from './reminders-admin';
import { EduAdmin } from './edu-admin';
import { DbSecurityAdmin } from './db-security-admin';
import { startEditMode } from '../site-content';

/* 🛠 Sayt boshqaruvi (administrator): saytdagi matn, rasm, avatar, test va jonli testni dasturchiga yozmasdan
   o'zgartirish uchun yagona joy. Har bir ish — alohida kartochka; ichida qisqa izoh va oddiy shakllar. */

export type BoSection =
  | 'live'
  | 'quiz'
  | 'content'
  | 'avatars'
  | 'news'
  | 'push'
  | 'promo'
  | 'video'
  | 'app'
  | 'library'
  | 'premium'
  | 'payments'
  | 'courseAccess'
  | 'services'
  | 'exam'
  | 'edu'
  | 'dbSecurity';
const KEY = 'sq-bo-section';

export function BackOffice({
  openTab,
  initialSection,
}: {
  openTab: (tab: string) => void;
  initialSection?: BoSection;
}) {
  const L = useL();
  const [section, setSection] = useState<BoSection | null>(() => {
    if (initialSection) return initialSection;
    if (typeof window === 'undefined') return null;
    try {
      return (sessionStorage.getItem(KEY) as BoSection) || null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    try {
      if (section) sessionStorage.setItem(KEY, section);
      else sessionStorage.removeItem(KEY);
    } catch {}
  }, [section]);
  const cards: {
    id: BoSection | string;
    icon: string;
    title: string;
    text: string;
    tab?: string;
    action?: () => void;
    actionLabel?: string;
  }[] = [
    {
      id: 'payments',
      icon: '💳',
      title: L('To‘lovlar', 'Payments', 'Платежи'),
      text: L(
        'Obuna, kurs, avatar va xizmat to‘lovlarini tekshiring. Chekni ko‘ring, tasdiqlang yoki rad eting.',
        'Review subscription, course, avatar and service payments. Open receipts, approve or reject.',
        'Проверяйте оплату подписок, курсов, аватаров и услуг. Просматривайте чеки, подтверждайте или отклоняйте платежи.',
      ),
    },
    {
      id: 'content',
      icon: '✏️',
      title: L('Matnlar va rasmlar', 'Texts and images', 'Тексты и картинки'),
      text: L(
        'Saytdagi matnlarni tahrirlang, logotip, katalog rasmlari va stikerlarni almashtiring.',
        'Edit site text, logos, catalog pictures and stickers.',
        'Редактируйте тексты сайта, логотипы, картинки каталога и стикеры.',
      ),
      action: startEditMode,
      actionLabel: L('✏️ Tahrirlashni boshlash', '✏️ Start editing', '✏️ Начать правку'),
    },
    {
      id: 'quiz',
      icon: '📝',
      title: L('Mavzu testlari', 'Topic tests', 'Тесты по темам'),
      text: L(
        'Mavzular oxiridagi test: savol, javoblar, to‘g‘ri javob va izohni o‘zgartirish yoki savolni boshqasiga almashtirish.',
        'The test at the end of each topic: change questions, answers, the correct answer and explanations, or replace a question.',
        'Тест в конце каждой темы: вопросы, ответы, правильный ответ и пояснения; замена вопроса.',
      ),
    },
    {
      id: 'video',
      icon: '📺',
      title: L('Mavzu videolari', 'Topic videos', 'Видео по темам'),
      text: L(
        'Mavzuga YouTube havolasini qo‘ying — talabalar videoni sayt ichidagi pleyerda ko‘radi (8-mavzuda alohida slaydda ham).',
        'Add a YouTube link to a topic — students watch it in the player on the site (in topic 8 also on its own slide).',
        'Добавьте ссылку YouTube к теме — студенты смотрят видео в плеере на сайте (в теме 8 — и на отдельном слайде).',
      ),
    },
    {
      id: 'edu',
      icon: '🎮',
      title: L('O‘yin maydoni katalogi', 'Game arena catalog', 'Каталог игровой арены'),
      text: L(
        'O‘yin maydonidagi bo‘limlar va kartochkalar: yangi bo‘lim, o‘yin yoki foydali sayt havolasini rasm va matn bilan qo‘shish, nomini o‘zgartirish, yashirish, tartiblash.',
        'Arena categories and cards: add a category, game or useful site link with a picture and text; rename, hide or reorder.',
        'Разделы и карточки арены: добавляйте раздел, игру или полезный сайт с картинкой и текстом; переименовывайте, скрывайте, сортируйте.',
      ),
    },
    {
      id: 'live',
      icon: '⚡',
      title: L('Jonli test', 'Live quiz', 'Живой тест'),
      text: L(
        'Kunlik jonli test vaqti, savollar banki, o‘yinni qo‘lda tuzish yoki to‘xtatish, natijalar.',
        'Daily live quiz time, the question bank, creating or stopping a game, results.',
        'Время ежедневного теста, банк вопросов, создание и остановка игры, результаты.',
      ),
    },
    {
      id: 'avatars',
      icon: '🎭',
      title: L('Avatarlar', 'Avatars', 'Аватары'),
      text: L(
        'Yangi avatar rasmini yuklash, nomini o‘zgartirish, yashirish; kimda qaysi avatar, sotib olish narxi va so‘rovlari.',
        'Upload new avatar pictures, rename or hide them; who has which avatar, the price and purchase requests.',
        'Загрузка новых аватаров, переименование, скрытие; у кого какой аватар, цена и заявки на покупку.',
      ),
    },
    {
      id: 'news',
      icon: '📢',
      title: L('E’lonlar', 'Announcements', 'Объявления'),
      text: L(
        'Yon menyudagi e’lonlar oynasi: yangi e’lon joylash yoki o‘chirish. Bosh sahifadagi «Eslatmalar»da nima chiqishi.',
        'The announcements box in the side menu: post or remove announcements. What the home page “Reminders” show.',
        'Блок объявлений в боковом меню: добавить или удалить объявление. Что показывают «Напоминания» на главной.',
      ),
    },
    {
      id: 'push',
      icon: '🔔',
      title: L('Bildirishnomalar', 'Notifications', 'Уведомления'),
      text: L(
        'Ilovani o‘rnatgan va saytda bildirishnomani yoqqanlarga telefon xabari yuborish; avtomatik xabarlar — o‘yin e’loni va eslatmasi, mavzu ochilishi, e’lon, video; tarix.',
        'Send phone notifications to app and browser users; automatic messages — game announcement and reminder, opened topics, announcements, videos; history.',
        'Отправка уведомлений пользователям приложения и браузера; управление автоматическими сообщениями о тесте, темах, объявлениях и видео; история.',
      ),
    },
    {
      id: 'promo',
      icon: '🛍️',
      title: L('2-e’lon oynasi (reklama)', 'Second box (offers)', '2-е окно (реклама)'),
      text: L(
        'Yon menyu pastidagi ikkinchi oyna: mahsulotlar, kurslar va grant dasturlari reklamasi — rasm, havola va muddat bilan.',
        'The second box at the bottom of the side menu: ads for products, courses and grant programmes — with a picture, link and end date.',
        'Второе окно внизу бокового меню: реклама товаров, курсов и грантов — с картинкой, ссылкой и сроком.',
      ),
    },
    {
      id: 'library',
      icon: '📚',
      title: L('Kutubxona', 'Library', 'Библиотека'),
      text: L(
        'Kitob, qo‘llanma, maqola, video va namunalar: nom, muallif, havola va muqova bilan qo‘shish; 💎 belgisi — faqat obunachilarga.',
        'Books, guides, articles, videos and templates: add with a title, author, link and cover; 💎 marks premium-only items.',
        'Книги, пособия, статьи, видео и шаблоны: название, автор, ссылка и обложка; 💎 — только подписчикам.',
      ),
    },
    {
      id: 'services',
      icon: '💼',
      title: L('Pullik xizmatlar', 'Paid services', 'Платные услуги'),
      text: L(
        'Buyurtmalar yozishma bo‘lib keladi: kim, qaysi xizmat va nima yozgani. Javob yozish, to‘lovni tasdiqlash, tayyor ishni yuklab mijozga yuborish. Yo‘nalishlar va to‘lov yo‘riqnomasi.',
        'Orders arrive as chats: who, which service and what they wrote. Reply, confirm payment, upload the finished work and send it to the client. Directions and payment instructions.',
        'Заказы приходят как переписка: кто, какая услуга и что написал. Ответ, подтверждение оплаты, загрузка готовой работы и отправка заказчику. Направления и инструкция по оплате.',
      ),
    },
    {
      id: 'exam',
      icon: '🎯',
      title: L('Yakuniy test savollari', 'Final exam questions', 'Вопросы итогового теста'),
      text: L(
        '«Yakuniy testga tayyorgarlik» bo‘limi: 15 mavzuga 30 tadan savol yuklash (Word’dan nusxa yoki .txt), ko‘rish va o‘chirish. Bo‘lim pullik xizmat sifatida sotiladi; yakuniy sinovdan o‘tganlarga sertifikat.',
        '“Final exam preparation”: upload 30 questions for each of the 15 topics (paste from Word or a .txt), view and delete them. Sold as a paid service; a certificate for passing the final exam.',
        '«Подготовка к итоговому тесту»: загрузка 30 вопросов на каждую из 15 тем (из Word или .txt), просмотр и удаление. Продаётся как платная услуга; сертификат за сдачу итогового теста.',
      ),
    },
    {
      id: 'courseAccess',
      icon: '🔑',
      title: L('Kursga ruxsat', 'Course access', 'Доступ к курсу'),
      text: L(
        'Kursga qatnashish so‘rovlari, email bo‘yicha ruxsat, narx va to‘lov yo‘riqnomasi. Har bir talabaning ruxsati — 👥 talabalar bo‘limida.',
        'Requests to join, access by email, price and payment instructions. Giving or removing a student’s access — under “Working with students”.',
        'Запросы на участие, доступ по email, цена и инструкция по оплате. Доступ студенту — в «Работе со студентами».',
      ),
    },
    {
      id: 'premium',
      icon: '💎',
      title: L('Obuna sozlamalari', 'Premium settings', 'Настройки подписки'),
      text: L(
        'Obuna uchun karta va izoh, faol obunachilar soni. Cheklar — «To‘lovlar»da, kimda obuna borligi — 👥 talabalar bo‘limida.',
        'The card and note for Premium, number of subscribers. Receipts are under “Payments”, subscribers under “Working with students”.',
        'Карта и примечание для подписки, число подписчиков. Чеки — в «Платежах», подписчики — в «Работе со студентами».',
      ),
    },
    {
      id: 'app',
      icon: '📱',
      title: L('Ilova (Play Market)', 'App (Play Market)', 'Приложение (Play Market)'),
      text: L(
        'Google Play talablari: maxfiylik siyosati ma’lumotlari, ilova imzosi (SHA-256), hisobni o‘chirish so‘rovlari va Play Console uchun havolalar.',
        'Google Play requirements: privacy policy details, app signature (SHA-256), account deletion requests and links for Play Console.',
        'Требования Google Play: данные для политики конфиденциальности, подпись приложения (SHA-256), запросы на удаление аккаунта и ссылки для Play Console.',
      ),
    },
    {
      id: 'access',
      icon: '🔓',
      title: L('Mavzular holati', 'Topic access', 'Доступ к темам'),
      text: L(
        'Qaysi mavzu ochiq, qaysi biri yopiq yoki faqat ko‘rish uchun.',
        'Which topics are open, closed or view-only.',
        'Какие темы открыты, закрыты или только для просмотра.',
      ),
      tab: 'access',
    },
    {
      id: 'academic',
      icon: '👥',
      title: L('Talabalar bilan ishlash', 'Working with students', 'Работа со студентами'),
      text: L(
        'Guruh yoki bitta talaba: bo‘limlarni ochish va yopish, kunlik mavzuga baho (reytingga 10 ballgacha), obuna kimda bor va bekor qilish, kurslarga kirish, avatar, holat, parol.',
        'A group or one student: open and close sections, daily topic grades (up to 10 points), who has Premium and cancelling it, course access, avatar, status, password.',
        'Группа или один студент: открытие и закрытие разделов, оценки за тему дня (до 10 баллов), у кого подписка и её отмена, доступ к курсу, аватар, статус, пароль.',
      ),
      tab: 'academic',
    },
    {
      id: 'dbSecurity',
      icon: '🔐',
      title: L('Baza xavfsizligi', 'Database security', 'Безопасность базы'),
      text: L(
        'Firebase qoidalarini bir tugma bilan o‘rnatish, bazadan keraksiz va begona ma’lumotni tozalash.',
        'Publish the Firebase rules with one button, clean unneeded and foreign data from the database.',
        'Установить правила Firebase одной кнопкой, очистить базу от лишних и чужих данных.',
      ),
    },
    {
      id: 'platform',
      icon: '⚙️',
      title: L('Platforma sozlamalari', 'Platform settings', 'Настройки платформы'),
      text: L(
        'Texnik ishlar rejimi, ochiq reyting va kirish qoidalari.',
        'Maintenance mode, the public leaderboard and sign-in rules.',
        'Режим обслуживания, открытый рейтинг и правила входа.',
      ),
      tab: 'platform',
    },
    {
      id: 'legacy',
      icon: '🧰',
      title: L('Qo‘shimcha (eski panel)', 'More (classic panel)', 'Ещё (классическая панель)'),
      text: L(
        'Yozuv poygasi, dizayn kutubxonasi va boshqa eski sozlamalar.',
        'Typing races, the design library and other classic settings.',
        'Гонки набора, библиотека дизайна и другие классические настройки.',
      ),
      tab: 'legacy',
    },
  ];
  const current = cards.find((c) => c.id === section);
  if (section && current) {
    let body: ReactNode = null;
    if (section === 'live') body = <LiveAdmin />;
    else if (section === 'quiz') body = <TopicQuizAdmin />;
    else if (section === 'content') body = <ContentAdmin openSection={setSection} />;
    else if (section === 'avatars') body = <AvatarsSection />;
    else if (section === 'news')
      body = (
        <>
          <NewsAdmin openCourseControls={() => setSection('live')} />
          <RemindersAdmin />
        </>
      );
    else if (section === 'push') body = <PushAdmin />;
    else if (section === 'app') body = <AppAdmin />;
    else if (section === 'library') body = <LibraryAdmin />;
    else if (section === 'premium')
      body = <PremiumAdmin openTab={openTab} openSection={setSection} />;
    else if (section === 'payments') body = <PaymentsAdmin />;
    else if (section === 'courseAccess') body = <CourseAccessAdmin openTab={openTab} />;
    else if (section === 'services') body = <ServicesAdmin />;
    else if (section === 'exam') body = <ExamAdmin />;
    else if (section === 'promo') body = <PromoAdmin />;
    else if (section === 'video') body = <VideoAdmin />;
    else if (section === 'edu') body = <EduAdmin />;
    else if (section === 'dbSecurity') body = <DbSecurityAdmin />;
    return (
      <section className="bo-section" aria-labelledby="bo-title" data-se-ui>
        <div className="bo-head">
          <Button variant="outline" size="sm" onClick={() => setSection(null)}>
            <ArrowLeft size={15} />
            {L('Sayt boshqaruvi', 'Site manager', 'Управление сайтом')}
          </Button>
          <h2 id="bo-title">
            {current.icon} {current.title}
          </h2>
        </div>
        <p className="bo-lead">{current.text}</p>
        {body}
      </section>
    );
  }
  return (
    <section className="bo-hub" aria-labelledby="bo-hub-title" data-se-ui>
      <div className="bo-hub-head">
        <h2 id="bo-hub-title">🛠 {L('Sayt boshqaruvi', 'Site manager', 'Управление сайтом')}</h2>
        <p>
          {L(
            'Saytdagi hamma narsani shu yerdan o‘zingiz o‘zgartirasiz. Kerakli kartochkani tanlang — har birida qisqa izoh bor. O‘zgarishlar talabalarga bir daqiqa ichida ko‘rinadi.',
            'Change everything on the site yourself from here. Pick a card — each has a short explanation. Students see changes within a minute.',
            'Здесь вы сами меняете всё на сайте. Выберите карточку — в каждой есть подсказка. Студенты увидят изменения в течение минуты.',
          )}
        </p>
      </div>
      {[
        {
          id: 'education',
          title: L('Ta’lim', 'Education', 'Обучение'),
          ids: ['edu', 'quiz', 'exam', 'video', 'live', 'library', 'access', 'legacy'],
        },
        {
          id: 'students',
          title: L('Talabalar', 'Students', 'Студенты'),
          ids: ['academic', 'courseAccess', 'premium', 'avatars'],
        },
        {
          id: 'site',
          title: L('Sayt va xizmatlar', 'Site and services', 'Сайт и услуги'),
          ids: [
            'payments',
            'content',
            'news',
            'push',
            'promo',
            'app',
            'services',
            'platform',
            'dbSecurity',
          ],
        },
      ].map((group) => (
        <section className="bo-category" key={group.id} aria-labelledby={'bo-' + group.id}>
          <h3 id={'bo-' + group.id}>{group.title}</h3>
          <ul className="bo-cards">
            {cards
              .filter((c) => group.ids.includes(c.id))
              .map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="bo-card-btn"
                    onClick={() => (c.tab ? openTab(c.tab) : setSection(c.id as BoSection))}
                  >
                    <span className="bo-card-icon" aria-hidden="true">
                      {c.icon}
                    </span>
                    <b>{c.title}</b>
                    <small>{c.text}</small>
                  </button>
                  {c.action && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="bo-card-action"
                      onClick={c.action}
                    >
                      {c.actionLabel}
                    </Button>
                  )}
                </li>
              ))}
          </ul>
        </section>
      ))}
    </section>
  );
}

/** Boshqa joydan (masalan, yon menyudagi e'lonlar oynasidagi «+») kerakli bo'limni ochish. */
export function openBackOffice(section: BoSection) {
  try {
    sessionStorage.setItem(KEY, section);
    sessionStorage.setItem('sq-staff-tab', 'site');
  } catch {}
}

/** Avatarlar: kutubxona (qo'shish, nom, rasm, yashirish) va kimda qaysi avatar (ruxsat, bo'shatish). */
function AvatarsSection() {
  const [rev, setRev] = useState(0);
  return (
    <>
      <AvatarLibraryAdmin onChange={() => setRev((r) => r + 1)} />
      <AvatarAdmin key={rev} />
    </>
  );
}
