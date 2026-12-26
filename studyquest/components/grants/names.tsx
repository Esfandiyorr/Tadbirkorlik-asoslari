'use client';
import { useMemo } from 'react';
import { BriefcaseBusiness, GraduationCap, Repeat2, Sun, type LucideIcon } from 'lucide-react';
import { useL } from '../courses/parts';
import { dateText, tr } from '@/lib/points';
import type { Vars } from '@/lib/cms/runtime';
import { countryName } from '@/lib/countries';
import type { Lang } from '@/lib/types';
import {
  type GrantData,
  ANY,
  daysTo,
  deadlineAt,
  tashkentOf,
  TESTS,
  type Change,
  type Cover,
  type Deadline,
  type DocKind,
  type Fund,
  type GrantKind,
  type LangCode,
  type LangNeed,
  type Level,
  type StudyField,
} from '@/lib/grants';

/* 🌍 17: grantlar bo'limining nomlari va muddat matnlari — foydalanuvchi sahifasi ham, boshqaruv ham shundan oladi. */
export type L = ReturnType<typeof useL>;
export const KIND_ICON: Record<GrantKind, LucideIcon> = {
  grant: GraduationCap,
  summer: Sun,
  exchange: Repeat2,
  internship: BriefcaseBusiness,
};

export function grantNames(L: L) {
  const kind: Record<GrantKind, string> = {
    grant: L('Grant', 'Grant', 'Грант', 'grants.grant.text'),
    summer: L('Yozgi maktab', 'Summer school', 'Летняя школа', 'grants.summer-school.text'),
    exchange: L('Almashinuv', 'Exchange', 'Обмен', 'grants.exchange.text'),
    internship: L('Stajirovka', 'Internship', 'Стажировка', 'grants.internship.text'),
  };
  const level: Record<Level, string> = {
    school: L('Maktab o‘quvchisi', 'School pupil', 'Школьник', 'grants.school-pupil.text'),
    college: L(
      'Kollej yoki texnikum o‘quvchisi',
      'College student',
      'Учащийся колледжа',
      'grants.college-student.text',
    ),
    bachelor: L(
      'Bakalavriatda o‘qiydigan',
      'Bachelor’s student',
      'Учится в бакалавриате',
      'grants.bachelors-student.text',
    ),
    'bachelor-done': L(
      'Bakalavr diplomi bor',
      'Bachelor’s degree',
      'Есть диплом бакалавра',
      'grants.bachelors-degree.text',
    ),
    master: L(
      'Magistraturada o‘qiydigan',
      'Master’s student',
      'Учится в магистратуре',
      'grants.masters-student.text',
    ),
    'master-done': L(
      'Magistr diplomi bor',
      'Master’s degree',
      'Есть диплом магистра',
      'grants.masters-degree.text',
    ),
    phd: L('Doktorantura', 'Doctoral student', 'Докторантура', 'grants.doctoral-student.text'),
    work: L('Ishlaydigan', 'Working', 'Работает', 'grants.working.text'),
  };
  const field: Record<StudyField, string> = {
    business: L(
      'Biznes va iqtisodiyot',
      'Business and economics',
      'Бизнес и экономика',
      'grants.business-economics.text',
    ),
    it: L('Axborot texnologiyalari', 'IT', 'Информационные технологии', 'grants.it.text'),
    engineering: L('Muhandislik', 'Engineering', 'Инженерия', 'grants.engineering.text'),
    science: L(
      'Tabiiy fanlar va matematika',
      'Science and maths',
      'Естественные науки и математика',
      'grants.science-maths.text',
    ),
    medicine: L('Tibbiyot', 'Medicine', 'Медицина', 'grants.medicine.text'),
    social: L(
      'Ijtimoiy fanlar',
      'Social sciences',
      'Социальные науки',
      'grants.social-sciences.text',
    ),
    humanities: L(
      'Tillar va gumanitar fanlar',
      'Languages and humanities',
      'Языки и гуманитарные науки',
      'grants.languages-humanities.text',
    ),
    education: L('Pedagogika', 'Education', 'Педагогика', 'grants.education.text'),
    arts: L('San’at va dizayn', 'Arts and design', 'Искусство и дизайн', 'grants.arts-design.text'),
    law: L('Huquq', 'Law', 'Право', 'grants.law.text'),
    agro: L('Qishloq xo‘jaligi', 'Agriculture', 'Сельское хозяйство', 'grants.agriculture.text'),
    tourism: L(
      'Turizm va mehmondo‘stlik',
      'Tourism and hospitality',
      'Туризм и гостеприимство',
      'grants.tourism-hospitality.text',
    ),
  };
  const lang: Record<LangCode, string> = {
    en: L('Ingliz tili', 'English', 'Английский', 'grants.english.text'),
    de: L('Nemis tili', 'German', 'Немецкий', 'grants.german.text'),
    fr: L('Fransuz tili', 'French', 'Французский', 'grants.french.text'),
    ru: L('Rus tili', 'Russian', 'Русский', 'grants.russian.text'),
    ko: L('Koreys tili', 'Korean', 'Корейский', 'grants.korean.text'),
    ja: L('Yapon tili', 'Japanese', 'Японский', 'grants.japanese.text'),
    zh: L('Xitoy tili', 'Chinese', 'Китайский', 'grants.chinese.text'),
    tr: L('Turk tili', 'Turkish', 'Турецкий', 'grants.turkish.text'),
    ar: L('Arab tili', 'Arabic', 'Арабский', 'grants.arabic.text'),
    es: L('Ispan tili', 'Spanish', 'Испанский', 'grants.spanish.text'),
    it: L('Italyan tili', 'Italian', 'Итальянский', 'grants.italian.text'),
  };
  const fund: Record<Fund, string> = {
    full: L(
      'To‘liq qoplanadi',
      'Fully funded',
      'Полностью оплачивается',
      'grants.fully-funded.text',
    ),
    part: L(
      'Qisman qoplanadi',
      'Partly funded',
      'Частично оплачивается',
      'grants.partly-funded.text',
    ),
    none: L('Mablag‘ berilmaydi', 'Not funded', 'Без финансирования', 'grants.not-funded.text'),
    unknown: L(
      'Mablag‘i manbada yozilmagan',
      'Funding not stated',
      'Финансирование не указано',
      'grants.funding-not-stated.text',
    ),
  };
  const cover: Record<Cover, string> = {
    tuition: L('O‘qish puli', 'Tuition', 'Обучение', 'grants.tuition.text'),
    living: L('Oylik stipendiya', 'Living allowance', 'Стипендия', 'grants.living-allowance.text'),
    travel: L('Yo‘l xarajati', 'Travel', 'Проезд', 'grants.travel.text'),
    housing: L('Turar joy', 'Housing', 'Проживание', 'grants.housing.text'),
    insurance: L('Sug‘urta', 'Insurance', 'Страховка', 'grants.insurance.text'),
    visa: L('Viza', 'Visa', 'Виза', 'grants.visa.text'),
    materials: L(
      'O‘quv materiallari',
      'Study materials',
      'Учебные материалы',
      'grants.materials.text',
    ),
  };
  const doc: Record<DocKind, string> = {
    passport: L('Pasport nusxasi', 'Passport copy', 'Копия паспорта', 'grants.passport-copy.text'),
    cv: L('CV (rezyume)', 'CV', 'Резюме (CV)', 'grants.cv.text'),
    letter: L(
      'Motivatsion xat',
      'Motivation letter',
      'Мотивационное письмо',
      'grants.motivation-letter.text',
    ),
    transcript: L('Baholar varaqasi', 'Transcript', 'Выписка оценок', 'grants.transcript.text'),
    diploma: L('Diplom yoki attestat', 'Diploma', 'Диплом или аттестат', 'grants.diploma.text'),
    recommendation: L(
      'Tavsiyanoma',
      'Recommendation letter',
      'Рекомендательное письмо',
      'grants.recommendation-letter.text',
    ),
    language: L(
      'Til sertifikati',
      'Language certificate',
      'Языковой сертификат',
      'grants.language-certificate.text',
    ),
    photo: L('Fotosurat', 'Photo', 'Фотография', 'grants.photo.text'),
    plan: L(
      'O‘qish yoki tadqiqot rejasi',
      'Study or research plan',
      'План обучения или исследования',
      'grants.study-research-plan.text',
    ),
    portfolio: L('Portfolio', 'Portfolio', 'Портфолио', 'grants.portfolio.text'),
    medical: L(
      'Tibbiy ma’lumotnoma',
      'Medical certificate',
      'Медицинская справка',
      'grants.medical-certificate.text',
    ),
    form: L(
      'To‘ldirilgan ariza shakli',
      'Application form',
      'Заполненная анкета',
      'grants.application-form.text',
    ),
    invitation: L(
      'Taklifnoma',
      'Invitation letter',
      'Приглашение',
      'grants.invitation-letter.text',
    ),
    other: L('Boshqa hujjat', 'Other document', 'Другой документ', 'grants.other-document.text'),
  };
  const change: Record<Change, string> = {
    deadline: L('muddat', 'deadline', 'срок', 'grants.changed-deadline.text'),
    needs: L('talablar', 'requirements', 'требования', 'grants.changed-requirements.text'),
    money: L('mablag‘', 'funding', 'финансирование', 'grants.changed-funding.text'),
    docs: L('hujjatlar', 'documents', 'документы', 'grants.changed-documents.text'),
    url: L('rasmiy havola', 'official link', 'официальная ссылка', 'grants.changed-link.text'),
    about: L('tavsif', 'description', 'описание', 'grants.changed-description.text'),
  };
  return { kind, level, field, lang, fund, cover, doc, change };
}
export type Names = ReturnType<typeof grantNames>;
export function useNames() {
  const L = useL();
  return { L, N: useMemo(() => grantNames(L), [L]) };
}

/** Hujjat nomi: tahririyat aniq nom yozgan bo'lsa — o'sha. */
export const docName = (N: Names, d: { k: DocKind; n: string }) =>
  d.k === 'other' ? d.n : d.n ? N.doc[d.k] + ' — ' + d.n : N.doc[d.k];
export const gpaText = (min: number, scale: string) =>
  String(min).replace('.', ',') + (scale ? ' / ' + scale : '');
export function langNeedText(N: Names, L: L, x: LangNeed) {
  const list = [
    ...(x.level ? [x.level] : []),
    ...x.tests.map((t) => TESTS[t.t].name + ' ' + String(t.min).replace('.', ',')),
  ];
  return (
    N.lang[x.lang] +
    ': ' +
    (list.join(L(' yoki ', ' or ', ' или ', 'grants.or.text')) ||
      L(
        'daraja yozilmagan',
        'level not stated',
        'уровень не указан',
        'grants.level-not-stated.text',
      ))
  );
}
export const countriesText = (codes: string[], lang: Lang, L: L, max = 3) =>
  codes.length
    ? codes
        .slice(0, max)
        .map((c) => countryName(c, lang))
        .join(', ') +
      (codes.length > max
        ? ' ' +
          L('va yana {n} ta', 'and {n} more', 'и ещё {n}', 'grants.more.text', {
            n: codes.length - max,
          })
        : '')
    : L(
        'Davlat yozilmagan',
        'Country not stated',
        'Страна не указана',
        'grants.country-not-stated.text',
      );
/** «Qisman qoplanadi: o'qish puli, oylik stipendiya. Izoh» */
export const fundText = (N: Names, g: Pick<GrantData, 'fund' | 'cover' | 'fundNote'>) =>
  [
    [N.fund[g.fund], g.cover.map((c) => N.cover[c].toLowerCase()).join(', ')]
      .filter(Boolean)
      .join(': '),
    g.fundNote,
  ]
    .filter(Boolean)
    .join('. ');
export const someText = (codes: string[], names: Record<string, string>, all: string) =>
  codes.includes(ANY)
    ? all
    : codes
        .map((c) => names[c])
        .filter(Boolean)
        .join(', ');

/* ---------- 🕰 muddat ---------- */
/** 'Europe/Berlin' → «Berlin (GMT+1)»; qisqa vaqt farqi o'sha kunning yozgi vaqtini hisobga oladi. */
export function zoneText(tz: string, at: number, lang: Lang) {
  if (tz === 'UTC') return 'UTC';
  if (tz === 'Etc/GMT+12')
    return tr(
      lang,
      'dunyo bo‘yicha (AoE)',
      'anywhere on Earth (AoE)',
      'по всему миру (AoE)',
      'grants.anywhere-earth.text',
    );
  if (tz === 'Asia/Tashkent')
    return tr(lang, 'Toshkent vaqti', 'Tashkent time', 'по Ташкенту', 'grants.tashkent-time.text');
  const shift = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
    .formatToParts(at)
    .find((p) => p.type === 'timeZoneName')?.value;
  return tz.split('/').pop()!.replace(/_/g, ' ') + (shift ? ` (${shift})` : '');
}
const noon = (day: string) => Date.parse(day + 'T07:00:00Z');
export type When = {
  /** asosiy qator: sana (va soat) */
  main: string;
  /** mintaqa va Toshkent vaqti; manbada yozilmagani ham shu yerda aytiladi */
  more: string[];
  left: string;
  days: number | null;
};
export function whenText(d: Deadline, lang: Lang, now: number): When {
  const L = (uz: string, en: string, ru: string, key: string, vars?: Vars) =>
    tr(lang, uz, en, ru, key, vars);
  if (d.state === 'rolling')
    return {
      main: L('Doim ochiq', 'Always open', 'Приём постоянный', 'grants.always-open.text'),
      more: [],
      left: '',
      days: null,
    };
  const at = deadlineAt(d),
    days = daysTo(d, now);
  if (at === null || days === null)
    return {
      main: L(
        'Muddati noma’lum',
        'Deadline unknown',
        'Срок неизвестен',
        'grants.deadline-unknown.text',
      ),
      more: [
        L(
          'Manbada aniq sana yozilmagan. Rasmiy sahifadan tekshiring.',
          'The source gives no exact date. Check the official page.',
          'В источнике нет точной даты. Проверьте официальную страницу.',
          'grants.source-gives-no-date.text',
        ),
      ],
      left: '',
      days: null,
    };
  const more: string[] = [];
  if (!d.time)
    more.push(
      L(
        'Soati manbada yozilmagan',
        'The source gives no time',
        'Время в источнике не указано',
        'grants.no-time.text',
      ),
    );
  if (d.tz) more.push(zoneText(d.tz, at, lang));
  else
    more.push(
      L(
        'Vaqt mintaqasi yozilmagan: bir kun oldin topshirgan ma’qul',
        'Time zone not stated: better to apply a day early',
        'Часовой пояс не указан: лучше подать на день раньше',
        'grants.no-time-zone.text',
      ),
    );
  if (d.time && d.tz && d.tz !== 'Asia/Tashkent') {
    const t = tashkentOf(at);
    more.push(
      L(
        'Toshkentda: {when}',
        'In Tashkent: {when}',
        'По Ташкенту: {when}',
        'grants.in-tashkent.text',
        {
          when: (t.day === d.day ? '' : dateText(noon(t.day), lang) + ', ') + t.time,
        },
      ),
    );
  }
  return {
    main: dateText(noon(d.day), lang) + (d.time ? ', ' + d.time : ''),
    more,
    left:
      days < 0 || at <= now
        ? L('Qabul tugagan', 'Closed', 'Приём закрыт', 'grants.closed.text')
        : days === 0
          ? L(
              'Bugun oxirgi kun',
              'Last day today',
              'Сегодня последний день',
              'grants.last-day-today.text',
            )
          : L(
              '{days} kun qoldi',
              '{days} days left',
              'Осталось дней: {days}',
              'grants.days-left.text',
              {
                days,
              },
            ),
    days,
  };
}
