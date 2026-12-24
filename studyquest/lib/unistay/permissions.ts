/* 🛡 UniStay rol va ruxsat jadvali (03-topshiriq). Qoida: faqat jadvalda ANIQ yozilgan amal ochiq, qolgani yopiq.
   Qamrov (scope) ma'lumotning qaysi qismiga ruxsat borligini bildiradi:
     public   — hamma uchun ochiq ma'lumot (katalog);
     own      — faqat o'zining yozuvi;
     group    — o'zi + o'ziga biriktirilgan guruhlar talabalari (group_staff jadvali, har so'rovda bazadan);
     assigned — faqat o'ziga vakolat berilgan obyekt (ijrochi — o'z buyurtmasi, mentor — o'z shogirdi);
     all      — hammasi (faqat administrator).
   Qamrovni amalda tekshirish — lib/server/unistay/access.ts. Hujjat ko'rinishi — docs/unistay/ROLES.md
   (sinov ikkisining bir xilligini tekshiradi). */
import type { Role } from './modules';

export type Resource =
  | 'catalog'
  | 'profile'
  | 'sessions'
  | 'grades'
  | 'files'
  | 'orders'
  | 'students'
  | 'groups'
  | 'roles'
  | 'invites'
  | 'corrections'
  | 'deletion'
  | 'ranking'
  | 'audit'
  | 'backups'
  | 'imports';
export type Action = 'read' | 'create' | 'update' | 'delete';
export type Scope = 'public' | 'own' | 'group' | 'assigned' | 'all';
type Grants = Partial<Record<Resource, Partial<Record<Action, Scope>>>>;

export const ROLES: Role[] = [
  'guest',
  'independent',
  'student',
  'teacher',
  'mentor',
  'executor',
  'partner',
  'moderator',
  'admin',
];
/** Ikki bosqichli kirish majburiy bo'lgan xodim rollari. */
export const STAFF_ROLES: Role[] = ['teacher', 'mentor', 'executor', 'moderator', 'admin'];
export const isStaffRole = (role: string) => (STAFF_ROLES as string[]).includes(role);

export const RESOURCE_TITLES: Record<Resource, string> = {
  catalog: 'Kurslar katalogi',
  profile: 'Profil',
  sessions: 'Kirish seanslari',
  grades: 'Baho, ball, urinish',
  files: 'Shaxsiy fayllar',
  orders: 'Xizmat buyurtmalari',
  students: 'Foydalanuvchilar ro‘yxati',
  groups: 'Guruhlar',
  roles: 'Rollar',
  invites: 'Taklif va tiklash havolasi',
  corrections: 'Tuzatishlar jurnali',
  deletion: 'Hisobni o‘chirish so‘rovi',
  ranking: 'Reyting',
  audit: 'Audit jurnali',
  backups: 'Zaxiralar',
  imports: 'Eski akkauntlar importi',
};
export const ROLE_TITLES: Record<Role, string> = {
  guest: 'Mehmon',
  independent: 'Mustaqil foydalanuvchi',
  student: 'Foydalanuvchi',
  teacher: 'O‘qituvchi',
  mentor: 'Mentor',
  executor: 'Ijrochi',
  partner: 'Hamkor',
  moderator: 'Moderator',
  admin: 'Administrator',
};

/** Har bir tizimga kirgan foydalanuvchining o'z hisobi bilan ishlashi. */
const self: Grants = {
  catalog: { read: 'public' },
  profile: { read: 'own', update: 'own' },
  sessions: { read: 'own', delete: 'own' },
  grades: { read: 'own' },
  files: { read: 'own', create: 'own', delete: 'own' },
  deletion: { read: 'own', create: 'own', delete: 'own' },
};
const learner: Grants = {
  ...self,
  orders: { read: 'own', create: 'own' },
  ranking: { read: 'group' },
};

export const PERMISSIONS: Record<Role, Grants> = {
  guest: { catalog: { read: 'public' } },
  independent: learner,
  student: learner,
  teacher: {
    ...self,
    students: { read: 'group', create: 'group' },
    grades: { read: 'group', update: 'group' },
    files: { ...self.files, read: 'group' },
    groups: { read: 'group' },
    invites: { create: 'group' },
    corrections: { read: 'group' },
    ranking: { read: 'group' },
  },
  mentor: { ...self, students: { read: 'assigned' }, grades: { read: 'assigned' } },
  executor: {
    ...self,
    orders: { read: 'assigned', update: 'assigned' },
    files: { ...self.files, read: 'assigned' },
  },
  partner: self,
  moderator: { ...self, ranking: { read: 'all' } },
  admin: {
    catalog: { read: 'public', create: 'all', update: 'all', delete: 'all' },
    profile: { read: 'all', update: 'all' },
    sessions: { read: 'all', delete: 'all' },
    grades: { read: 'all', update: 'all' },
    files: { read: 'all', create: 'own', delete: 'all' },
    orders: { read: 'all', update: 'all' },
    students: { read: 'all', create: 'all', update: 'all' },
    groups: { read: 'all', create: 'all', update: 'all', delete: 'all' },
    roles: { read: 'all', update: 'all' },
    invites: { create: 'all' },
    corrections: { read: 'all' },
    deletion: { read: 'all', create: 'own', update: 'all', delete: 'own' },
    ranking: { read: 'all' },
    audit: { read: 'all' },
    // ko'rish va «hozir zaxiralash»; arxivni yuklab olish — qo'shimcha parol + 2FA kodi va audit
    backups: { read: 'all', create: 'all' },
    // 05: eski (Firebase) akkaunt va ballar — yuklash, moslash, sinov; yozish va bekor qilish — parol + 2FA kodi
    imports: { read: 'all', create: 'all', update: 'all', delete: 'all' },
  },
};

/** Rol shu resursga shu amalni qila oladimi — qamrov yoki null (yopiq). Notanish rol — mehmon. */
export function allows(role: string, resource: Resource, action: Action): Scope | null {
  const grants = PERMISSIONS[(ROLES as string[]).includes(role) ? (role as Role) : 'guest'];
  return grants[resource]?.[action] ?? null;
}

/** Jadval qatorlari (hujjat va sinov uchun): rol → resurs → «amal: qamrov». */
export function matrixRows() {
  const actions: Action[] = ['read', 'create', 'update', 'delete'];
  return (Object.keys(RESOURCE_TITLES) as Resource[]).map((resource) => ({
    resource,
    cells: ROLES.map((role) =>
      actions
        .map((action) => {
          const s = allows(role, resource, action);
          return s ? action + ':' + s : '';
        })
        .filter(Boolean)
        .join(' '),
    ),
  }));
}
