import type { Vars } from './cms/runtime';
import {
  type ContactKey,
  type CvLang,
  type FillStep,
  type ItemKind,
  type Purpose,
  type SectionKey,
  type ShownState,
} from './passport';

/* 🪪 19: pasport va CV'dagi nomlar. Sahifa (brauzer) ham, PDF (server) ham shu yerdan oladi, shuning uchun
   administrator «Dizayn va kontent»da o'zgartirgan matn ikkalasida bir xil chiqadi. */
export type Say = (uz: string, en: string, ru: string, key: string, vars?: Vars) => string;

export function passportWords(L: Say) {
  const section: Record<SectionKey, string> = {
    about: L('Men haqimda', 'About me', 'О себе', 'passport.section-about.title'),
    study: L('Ta’lim', 'Education', 'Образование', 'passport.section-study.title'),
    job: L('Ish tajribasi', 'Work experience', 'Опыт работы', 'passport.section-job.title'),
    project: L('Loyihalar', 'Projects', 'Проекты', 'passport.section-project.title'),
    volunteer: L(
      'Volontyorlik',
      'Volunteering',
      'Волонтёрство',
      'passport.section-volunteer.title',
    ),
    skill: L('Ko‘nikmalar', 'Skills', 'Навыки', 'passport.section-skill.title'),
    language: L('Tillar', 'Languages', 'Языки', 'passport.section-language.title'),
    document: L(
      'Boshqa hujjatlar',
      'Other documents',
      'Другие документы',
      'passport.section-document.title',
    ),
    cert: L('Sertifikatlar', 'Certificates', 'Сертификаты', 'passport.section-cert.title'),
    course: L(
      'Yakunlangan kurslar',
      'Completed courses',
      'Пройденные курсы',
      'passport.section-course.title',
    ),
    award: L('Yutuqlar', 'Achievements', 'Достижения', 'passport.section-award.title'),
  };
  const kind: Record<ItemKind, string> = {
    study: L('Ta’lim', 'Education', 'Образование', 'passport.kind-study.label'),
    job: L('Ish tajribasi', 'Work experience', 'Опыт работы', 'passport.kind-job.label'),
    project: L('Loyiha', 'Project', 'Проект', 'passport.kind-project.label'),
    volunteer: L('Volontyorlik', 'Volunteering', 'Волонтёрство', 'passport.kind-volunteer.label'),
    skill: L('Ko‘nikma', 'Skill', 'Навык', 'passport.kind-skill.label'),
    language: L('Til', 'Language', 'Язык', 'passport.kind-language.label'),
    document: L(
      'Tashqi hujjat',
      'Outside document',
      'Внешний документ',
      'passport.kind-document.label',
    ),
  };
  const level: Record<string, string> = {
    basic: L('boshlang‘ich', 'basic', 'начальный', 'passport.level-basic.text'),
    good: L('yaxshi', 'good', 'хороший', 'passport.level-good.text'),
    strong: L('kuchli', 'strong', 'сильный', 'passport.level-strong.text'),
    native: L('ona tili', 'native', 'родной', 'passport.level-native.text'),
  };
  const contact: Record<ContactKey, string> = {
    phone: L('Telefon', 'Phone', 'Телефон', 'passport.contact-phone.label'),
    email: L('E-pochta', 'Email', 'Эл. почта', 'passport.contact-email.label'),
    place: L(
      'Shahar yoki manzil',
      'City or address',
      'Город или адрес',
      'passport.contact-place.label',
    ),
    link: L(
      'Havola (sayt, LinkedIn…)',
      'Link (site, LinkedIn…)',
      'Ссылка (сайт, LinkedIn…)',
      'passport.contact-link.label',
    ),
  };
  /** uch xil yozuv: hech qachon aralashmaydi */
  const state: Record<ShownState, string> = {
    ok: L(
      'UniStay tasdiqlagan',
      'Confirmed by UniStay',
      'Подтверждено UniStay',
      'passport.state-ok.text',
    ),
    sent: L('Tekshirilmoqda', 'Being checked', 'На проверке', 'passport.state-sent.text'),
    own: L('O‘zi kiritgan', 'Self-reported', 'Указано владельцем', 'passport.state-own.text'),
  };
  return {
    L,
    section,
    kind,
    contact,
    state,
    levelText: (v: string) => level[v] || v,
    now: L('hozirgacha', 'present', 'по настоящее время', 'passport.until-now.text'),
    certNo: (no: string) =>
      L(
        'Sertifikat № {no}',
        'Certificate No. {no}',
        'Сертификат № {no}',
        'passport.cert-number.text',
        { no },
      ),
    courseDone: L(
      'UniStay kursi to‘liq o‘qilgan',
      'UniStay course completed in full',
      'Курс UniStay пройден полностью',
      'passport.course-done.text',
    ),
    /** hujjat oxiridagi izoh: belgi nimani bildiradi */
    footMixed: L(
      '«UniStay tasdiqlagan» belgisi bor yozuvlarni UniStay tekshirgan. Belgisi yo‘q yozuvlarni egasining o‘zi kiritgan.',
      'Entries marked “Confirmed by UniStay” were checked by UniStay. Unmarked entries were provided by the owner.',
      'Записи с отметкой «Подтверждено UniStay» проверены UniStay. Записи без отметки указаны владельцем.',
      'passport.foot-mixed.text',
    ),
    footOwn: L(
      'Yozuvlarni egasining o‘zi kiritgan, UniStay ularni tekshirmagan.',
      'The entries were provided by the owner and were not checked by UniStay.',
      'Записи указаны владельцем, UniStay их не проверял.',
      'passport.foot-own.text',
    ),
  };
}
export type PassportWords = ReturnType<typeof passportWords>;

export function purposeWords(L: Say): Record<Purpose, { title: string; text: string }> {
  return {
    job: {
      title: L('Ish uchun', 'For a job', 'Для работы', 'passport.purpose-job.title'),
      text: L(
        'Avval tajriba va ko‘nikmalar',
        'Experience and skills first',
        'Сначала опыт и навыки',
        'passport.purpose-job.text',
      ),
    },
    grant: {
      title: L('Grant uchun', 'For a grant', 'Для гранта', 'passport.purpose-grant.title'),
      text: L(
        'Avval ta’lim, loyiha va volontyorlik',
        'Education, projects and volunteering first',
        'Сначала образование, проекты и волонтёрство',
        'passport.purpose-grant.text',
      ),
    },
    portfolio: {
      title: L(
        'Umumiy portfolio',
        'General portfolio',
        'Общее портфолио',
        'passport.purpose-portfolio.title',
      ),
      text: L(
        'Avval loyihalar',
        'Projects first',
        'Сначала проекты',
        'passport.purpose-portfolio.text',
      ),
    },
  };
}
export const CV_LANG_NAME: Record<CvLang, string> = {
  uz: 'O‘zbekcha (lotin)',
  'uz-cyrl': 'Ўзбекча (кирилл)',
  ru: 'Русский',
  en: 'English',
};

/** «Yana nima qo'shsa bo'ladi»: to'ldirish foizining bajarilmagan bandlari. */
export const fillWords = (L: Say): Record<FillStep, string> => ({
  about: L(
    'Qisqacha o‘zingiz haqingizda yozing',
    'Write briefly about yourself',
    'Коротко напишите о себе',
    'passport.fill-about.text',
  ),
  contact: L(
    'Aloqa uchun ma’lumot qo‘shing',
    'Add a way to contact you',
    'Добавьте контакт для связи',
    'passport.fill-contact.text',
  ),
  study: L(
    'Ta’limingizni yozing',
    'Add your education',
    'Укажите образование',
    'passport.fill-study.text',
  ),
  practice: L(
    'Ish, loyiha yoki volontyorlikni qo‘shing',
    'Add a job, project or volunteering',
    'Добавьте работу, проект или волонтёрство',
    'passport.fill-practice.text',
  ),
  skills: L(
    'Kamida 3 ta ko‘nikma yozing',
    'Add at least 3 skills',
    'Укажите хотя бы 3 навыка',
    'passport.fill-skills.text',
  ),
  language: L(
    'Biladigan tillaringizni yozing',
    'Add the languages you know',
    'Укажите языки',
    'passport.fill-language.text',
  ),
  proof: L(
    'Sertifikat yoki hujjat qo‘shing',
    'Add a certificate or document',
    'Добавьте сертификат или документ',
    'passport.fill-proof.text',
  ),
});

/** Yozuv turiga qarab maydon nomlari va misollar. */
export function fieldWords(L: Say, k: ItemKind): { title: string; org: string; hint: string } {
  switch (k) {
    case 'study':
      return {
        title: L(
          'Yo‘nalish yoki daraja',
          'Field or degree',
          'Направление или степень',
          'passport.study-title.label',
        ),
        org: L(
          'O‘quv yurti',
          'School or university',
          'Учебное заведение',
          'passport.study-org.label',
        ),
        hint: L(
          'Masalan: iqtisodiyot, bakalavr',
          'For example: economics, bachelor’s',
          'Например: экономика, бакалавр',
          'passport.study-title.hint',
        ),
      };
    case 'job':
      return {
        title: L('Lavozim', 'Position', 'Должность', 'passport.job-title.label'),
        org: L('Tashkilot', 'Company', 'Организация', 'passport.job-org.label'),
        hint: L(
          'Masalan: sotuvchi-maslahatchi',
          'For example: sales assistant',
          'Например: продавец-консультант',
          'passport.job-title.hint',
        ),
      };
    case 'project':
      return {
        title: L('Loyiha nomi', 'Project name', 'Название проекта', 'passport.project-title.label'),
        org: L(
          'Jamoa yoki tashkilot',
          'Team or organisation',
          'Команда или организация',
          'passport.project-org.label',
        ),
        hint: L(
          'Masalan: maktab uchun onlayn do‘kon',
          'For example: online shop for a school',
          'Например: интернет-магазин для школы',
          'passport.project-title.hint',
        ),
      };
    case 'volunteer':
      return {
        title: L(
          'Nima qilgansiz',
          'What you did',
          'Что вы делали',
          'passport.volunteer-title.label',
        ),
        org: L(
          'Tashkilot yoki tadbir',
          'Organisation or event',
          'Организация или мероприятие',
          'passport.volunteer-org.label',
        ),
        hint: L(
          'Masalan: tadbirda tarjimon',
          'For example: interpreter at an event',
          'Например: переводчик на мероприятии',
          'passport.volunteer-title.hint',
        ),
      };
    case 'skill':
      return {
        title: L('Ko‘nikma', 'Skill', 'Навык', 'passport.skill-title.label'),
        org: '',
        hint: L(
          'Masalan: Excel',
          'For example: Excel',
          'Например: Excel',
          'passport.skill-title.hint',
        ),
      };
    case 'language':
      return {
        title: L('Til', 'Language', 'Язык', 'passport.language-title.label'),
        org: '',
        hint: L(
          'Masalan: ingliz tili',
          'For example: English',
          'Например: английский',
          'passport.language-title.hint',
        ),
      };
    default:
      return {
        title: L(
          'Hujjat nomi',
          'Document name',
          'Название документа',
          'passport.document-title.label',
        ),
        org: L('Kim bergan', 'Issued by', 'Кем выдан', 'passport.document-org.label'),
        hint: L(
          'Masalan: IELTS sertifikati',
          'For example: IELTS certificate',
          'Например: сертификат IELTS',
          'passport.document-title.hint',
        ),
      };
  }
}
