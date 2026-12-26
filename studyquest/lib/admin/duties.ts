/* 🧑‍💼 10: vakolatlar — asosiy rolga (talaba, o'qituvchi, administrator …) qo'shimcha beriladigan aniq vazifalar.
   Yangi rol majburan yoqilmaydi: bosh administrator kerak bo'lgan odamga kerakli vakolatni beradi, xolos.
   Tekshiruv doim serverda — lib/server/admin/duties.ts; brauzer faqat nima ko'rsatishni shu yerdan biladi. */

export const DUTIES = [
  'library',
  'executor',
  'support',
  'moderator',
  'grant-editor',
  'grant-checker',
  'grant-publisher',
  'passport-checker',
] as const;
export type Duty = (typeof DUTIES)[number];
/** Faqat shu modul yoqilganda beriladigan vakolatlar: o'chiq bo'lsa ro'yxatda ko'rinmaydi. */
export const DUTY_MODULE: Partial<Record<Duty, string>> = {
  'grant-editor': 'grant-ai',
  'grant-checker': 'grant-ai',
  'grant-publisher': 'grant-ai',
  'passport-checker': 'passport',
};

export const DUTY_INFO: Record<Duty, { title: string; text: string }> = {
  library: {
    title: 'Kutubxona mas’uli',
    text: 'Faqat kutubxona materiallari: qo‘shish, yangilash, nashr, arxiv va ular bo‘yicha xabarlar.',
  },
  executor: {
    title: 'Xizmat ijrochisi',
    text: 'Faqat o‘ziga biriktirilgan buyurtmalar: yozishma va fayllar. To‘lov va aloqa ma’lumoti ko‘rinmaydi.',
  },
  support: {
    title: 'Yordam xodimi',
    text: 'Administratorlarga kelgan savol va xabarlar hamda o‘ziga biriktirilganlari. Baho va to‘lovga kira olmaydi.',
  },
  moderator: {
    title: 'Moderator',
    text: 'Tekshiruvga yuborilgan materiallarni tasdiqlash va muammo xabarlarini ko‘rib chiqish.',
  },
  'grant-editor': {
    title: 'Grantlar: kirituvchi',
    text: 'Imkoniyatni qoralamaga yozadi va tekshiruvga yuboradi. Tekshira va nashr qila olmaydi.',
  },
  'grant-checker': {
    title: 'Grantlar: tekshiruvchi',
    text: 'Rasmiy manbani ochib solishtiradi, tasdiqlaydi yoki qaytaradi. O‘zi kiritganini tekshira olmaydi.',
  },
  'grant-publisher': {
    title: 'Grantlar: nashr qiluvchi',
    text: 'Tekshirilgan imkoniyatni saytga chiqaradi va saytdan oladi.',
  },
  'passport-checker': {
    title: 'Pasport hujjatlari: tekshiruvchi',
    text: 'Foydalanuvchi tekshiruvga yuborgan hujjatni ochib solishtiradi, tasdiqlaydi yoki sababi bilan qaytaradi. O‘zinikini tekshira olmaydi.',
  },
};

/** Vazifalar bo'limlari — «Bugungi ishlar»dagi har bir ish aynan bittasiga tegishli. */
export const SECTIONS = [
  'questions',
  'messages',
  'reports',
  'orders',
  'payments',
  'disputes',
  'payouts',
  'access',
  'courses',
  'applications',
  'accounts',
  'library',
  'files',
  'grants',
  'passport',
  'system',
  'manual',
] as const;
export type Section = (typeof SECTIONS)[number];
export const SECTION_TITLE: Record<Section, string> = {
  questions: 'Dars savollari',
  messages: 'Adminga xabarlar',
  reports: 'Muammo xabarlari',
  orders: 'Xizmat buyurtmalari',
  payments: 'To‘lovlarni tekshirish',
  disputes: 'Buyurtma bo‘yicha murojaatlar',
  payouts: 'Pul yechish so‘rovlari',
  access: 'Kursga ruxsat',
  courses: 'O‘qituvchi kurslari',
  applications: 'O‘qituvchilik arizalari',
  accounts: 'Hisoblar',
  library: 'Kutubxona',
  files: 'Muammoli fayllar',
  grants: 'Grantlar katalogi',
  passport: 'Pasport hujjatlari',
  system: 'Tizim',
  manual: 'Qo‘lda qo‘shilgan',
};

/** Kim qaysi bo'lim ishlarini ko'radi. Administrator — hammasini. «manual» — har kim faqat o'ziga biriktirilganini. */
export const DUTY_SECTIONS: Record<Duty, Section[]> = {
  library: ['library', 'files', 'reports', 'manual'],
  executor: ['orders', 'manual'],
  support: ['questions', 'messages', 'reports', 'accounts', 'manual'],
  moderator: ['library', 'reports', 'manual'],
  'grant-editor': ['grants', 'manual'],
  'grant-checker': ['grants', 'manual'],
  'grant-publisher': ['grants', 'manual'],
  'passport-checker': ['passport', 'manual'],
};
export const TEACHER_SECTIONS: Section[] = [
  'questions',
  'messages',
  'reports',
  'accounts',
  'manual',
];

/** Hamma guruhning yozishmalari: mustaqil rejimda (ownGroups) o'qituvchiga berilmaydi — administrator yoki
    «Yordam xodimi» ko'radi. */
const EVERYONE: Section[] = ['messages', 'accounts'];
export function sectionsFor(role: string, duties: Duty[], ownGroups = false): Section[] {
  if (role === 'admin') return [...SECTIONS];
  const own = new Set<Section>(
    role === 'teacher' ? TEACHER_SECTIONS.filter((s) => !ownGroups || !EVERYONE.includes(s)) : [],
  );
  for (const d of duties) for (const s of DUTY_SECTIONS[d]) own.add(s);
  return SECTIONS.filter((s) => own.has(s));
}

/** «Kelgan xabarlar» shu xodimga ochiqmi. */
export const readsInbox = (
  u: { role?: string; duties?: readonly string[] } | null | undefined,
  ownGroups = false,
) =>
  (u?.role === 'admin' || u?.role === 'teacher') &&
  sectionsFor(u.role, (u.duties || []) as Duty[], ownGroups).includes('messages');

/** Boshqaruv sahifasi kimga ochiladi. */
export const isStaffLike = (role: string | undefined, duties: readonly string[] | undefined) =>
  role === 'admin' || role === 'teacher' || !!duties?.length;

export type StaffPerson = {
  id: string;
  name: string;
  /** asosiy rol */
  role: string;
  duties: Duty[];
  chief: boolean;
  /** yozuv versiyasi — boshqa administrator o'zgartirganini bilish uchun */
  v: number;
};
export type StaffView = {
  chief: boolean;
  people: StaffPerson[];
  me: string;
};
/** Rol nomi: bosh administrator va administrator ajratiladi. */
export function roleTitle(p: Pick<StaffPerson, 'role' | 'chief'>) {
  if (p.role === 'admin') return p.chief ? 'Bosh administrator' : 'Administrator';
  const names: Record<string, string> = {
    teacher: 'O‘qituvchi',
    mentor: 'Mentor',
    executor: 'Xizmat ijrochisi',
    moderator: 'Moderator',
    partner: 'Hamkor',
    independent: 'Mustaqil foydalanuvchi',
    student: 'Foydalanuvchi',
  };
  return names[p.role] || 'Foydalanuvchi';
}
