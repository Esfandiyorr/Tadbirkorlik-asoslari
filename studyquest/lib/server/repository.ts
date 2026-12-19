import 'server-only';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getApps, initializeApp, cert, applicationDefault } from 'firebase-admin/app';
import { getFirestore, FieldValue, FieldPath } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { getDatabase, ServerValue } from 'firebase-admin/database';
import { getStorage } from 'firebase-admin/storage';
import { QuotaGate } from './quota';
import { guardDb } from './db-health';
import { standalone, ModuleDisabled } from './unistay/mode';
import { disabledLegacyDb } from './unistay/legacy-stub';
import { course, modules, lessons, quiz, settings, badges, demoUsers, catalog } from '../seed';
export type Row = Record<string, any>; // Repository boundary; service schemas validate every external input.
export interface Tx {
  get(collection: string, id: string): Promise<Row | null>;
  list(collection: string): Promise<Row[]>;
  set(collection: string, id: string, value: Row): void;
  delete(collection: string, id: string): void;
}
export interface Repository {
  get(c: string, id: string): Promise<Row | null>;
  list(c: string): Promise<Row[]>;
  find(c: string, field: string, value: string): Promise<Row[]>;
  transaction<T>(f: (tx: Tx) => Promise<T>): Promise<T>;
}
/* 🧭 Rejimlar: standalone() — mustaqil (PostgreSQL, UZCLOUD); demo() — mahalliy namuna; configured() — Firebase.
   Mustaqil rejim yoqilgan bo'lsa qolgan ikkisi o'chiq hisoblanadi. */
export const demo = () =>
  !standalone() &&
  process.env.STUDYQUEST_DEMO === 'true' &&
  process.env.NODE_ENV !== 'production' &&
  !process.env.VERCEL;
export const configured = () =>
  !standalone() &&
  !!(
    process.env.FIREBASE_PROJECT_ID &&
    ((process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY) ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS)
  );
export function legacyDatabaseUrl() {
  return (
    process.env.FIREBASE_DATABASE_URL ||
    (process.env.FIREBASE_PROJECT_ID === catalog.projectId ? catalog.databaseURL : undefined)
  );
}
export function adminApp() {
  if (standalone()) throw new ModuleDisabled('firebase');
  if (!configured()) throw new Error('SETUP_REQUIRED');
  return (
    getApps()[0] ||
    initializeApp({
      credential: process.env.FIREBASE_CLIENT_EMAIL
        ? cert({
            projectId: process.env.FIREBASE_PROJECT_ID,
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
            privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
          })
        : applicationDefault(),
      projectId: process.env.FIREBASE_PROJECT_ID,
      databaseURL: legacyDatabaseUrl(),
      storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
    })
  );
}
export const authAdmin = () => getAuth(adminApp());
/** Asl baza — himoyalangan: baza to'xtatilgan bo'lsa so'rovlar kutib qolmaydi (lib/server/db-health.ts). */
export const legacyDb = () =>
  standalone()
    ? (disabledLegacyDb() as ReturnType<typeof guardDb>)
    : guardDb(getDatabase(adminApp()), legacyDatabaseUrl());
export const bucket = () => getStorage(adminApp()).bucket();
type State = Record<string, Record<string, Row>>;
export function initialState(): State {
  const s: State = {};
  for (const c of [
    'users',
    'subjects',
    'courses',
    'modules',
    'lessons',
    'presentations',
    'quizzes',
    'quizKeys',
    'quizAttempts',
    'enrollments',
    'progress',
    'xpTransactions',
    'achievements',
    'userAchievements',
    'leaderboards',
    'classes',
    'challenges',
    'notifications',
    'settings',
    'authLinks',
  ])
    s[c] = {};
  s.courses[course.id] = course;
  s.subjects.business = { id: 'business', title: 'Biznes va tadbirkorlik' };
  for (const x of modules) s.modules[x.id] = x;
  for (const x of lessons) s.lessons[x.id] = x;
  const { questions, ...meta } = quiz;
  s.quizzes[quiz.id] = meta;
  s.quizKeys[quiz.id] = { id: quiz.id, questions };
  s.settings.platform = settings;
  for (const x of badges) s.achievements[x.id] = x;
  for (const x of demoUsers) s.users[x.id] = x;
  s.classes['AP-223'] = { id: 'AP-223', title: 'AP-223' };
  s.challenges.daily = { id: 'daily', kind: 'pass-quiz', target: 1 };
  return s;
}
export class MemoryRepository implements Repository {
  state: State;
  private queue: Promise<unknown> = Promise.resolve();
  constructor(state = initialState()) {
    this.state = state;
  }
  async get(c: string, id: string): Promise<Row | null> {
    const row = this.state[c]?.[id];
    return row ? structuredClone({ ...row, id }) : null;
  }
  async list(c: string): Promise<Row[]> {
    return structuredClone(
      Object.entries(this.state[c] || {}).map(([id, row]) => ({ ...row, id })),
    );
  }
  async find(c: string, field: string, value: string): Promise<Row[]> {
    return structuredClone(
      Object.entries(this.state[c] || {})
        .filter(([, row]) => row[field] === value)
        .map(([id, row]) => ({ ...row, id })),
    );
  }
  protected async persist() {}
  async transaction<T>(f: (tx: Tx) => Promise<T>): Promise<T> {
    const run = this.queue.then(async () => {
      const next = structuredClone(this.state);
      const tx: Tx = {
        get: async (c, id) => (next[c]?.[id] ? structuredClone({ ...next[c][id], id }) : null),
        list: async (c) =>
          structuredClone(Object.entries(next[c] || {}).map(([id, row]) => ({ ...row, id }))),
        set: (c, id, v) => {
          (next[c] ??= {})[id] = JSON.parse(JSON.stringify(v));
        },
        delete: (c, id) => {
          delete next[c]?.[id];
        },
      };
      const result = await f(tx);
      const old = this.state;
      this.state = next;
      try {
        await this.persist();
      } catch (e) {
        this.state = old;
        throw e;
      }
      return result;
    });
    this.queue = run.catch(() => {});
    return run;
  }
}
class FileRepository extends MemoryRepository {
  static file = path.join(process.cwd(), '.studyquest-demo/data.json');
  static async open() {
    let state;
    try {
      state = JSON.parse(await fs.readFile(this.file, 'utf8'));
    } catch {
      state = initialState();
    }
    return new FileRepository(state);
  }
  protected async persist() {
    await fs.mkdir(path.dirname(FileRepository.file), { recursive: true });
    const temp = FileRepository.file + '.tmp';
    await fs.writeFile(temp, JSON.stringify(this.state));
    await fs.rename(temp, FileRepository.file);
  }
}
/** Kam o'zgaradigan katalog to'plamlari: uzoq keshlanadi, o'zgarganda versiya belgisi bilan yangilanadi. */
const CATALOG = [
  'subjects',
  'courses',
  'modules',
  'lessons',
  'quizzes',
  'settings',
  'achievements',
];
class FirebaseRepository implements Repository {
  db = getFirestore(adminApp());
  gate = new QuotaGate();
  catalog = new Map<string, { version: number; expires: number; value: Promise<Row[]> }>();
  private stamp: { at: number; value: Promise<number> } | null = null;
  /** Katalog versiyasi — asl bazada meta/catalogVersion (o'qituvchi kurs/dars/testni o'zgartirganda yangilanadi).
      Har server nusxasi uni 30 soniyada bir tekshiradi; o'qib bo'lmasa -1 (eski 5 daqiqalik qoida). */
  private catalogVersion(): Promise<number> {
    if (this.stamp && Date.now() - this.stamp.at < 30000) return this.stamp.value;
    const value = legacyDb()
      .ref('meta/catalogVersion')
      .get()
      .then((s) => Number(s.val()) || 0)
      .catch(() => -1);
    this.stamp = { at: Date.now(), value };
    return value;
  }
  private async bumpCatalog() {
    this.stamp = null;
    await legacyDb()
      .ref('meta/catalogVersion')
      .set(ServerValue.TIMESTAMP)
      .catch(() => {});
  }
  async get(c: string, id: string): Promise<Row | null> {
    const d = await this.gate.read(() => this.db.collection(c).doc(id).get());
    return d.exists ? { ...d.data(), id: d.id } : null;
  }
  async list(c: string): Promise<Row[]> {
    if (!CATALOG.includes(c)) return this.readRows(c);
    const version = await this.catalogVersion(),
      old = this.catalog.get(c);
    if (old && old.expires > Date.now() && (version === -1 || old.version === version))
      return structuredClone(await old.value);
    const value = this.readRows(c);
    // Kurslar/darslar kam o'zgaradi: 6 soat keshlanadi, o'zgartirilsa versiya belgisi orqali barcha nusxalarda
    // 30 soniya ichida yangilanadi — Firestore kunlik bepul o'qish kvotasini tejaydi.
    this.catalog.set(c, {
      version,
      expires: Date.now() + (version === -1 ? 300000 : 6 * 3600000),
      value,
    });
    try {
      return structuredClone(await value);
    } catch (error) {
      this.catalog.delete(c);
      throw error;
    }
  }
  async find(c: string, field: string, value: string): Promise<Row[]> {
    return this.readRows(c, { field, value });
  }
  private async readRows(c: string, filter?: { field: string; value: string }): Promise<Row[]> {
    const rows: Row[] = [];
    let cursor: string | undefined;
    while (true) {
      const collection = this.db.collection(c);
      const source = filter ? collection.where(filter.field, '==', filter.value) : collection;
      const base = source.orderBy(FieldPath.documentId()).limit(500);
      const q = await this.gate.read(() => (cursor ? base.startAfter(cursor) : base).get());
      rows.push(...q.docs.map((d) => ({ ...d.data(), id: d.id })));
      if (q.size < 500) return rows;
      cursor = q.docs[q.docs.length - 1].id;
    }
  }
  async transaction<T>(f: (tx: Tx) => Promise<T>) {
    const touched = new Set<string>();
    const result = await this.gate.run(() =>
      this.db.runTransaction(async (t) => {
        touched.clear();
        const writes: (() => void)[] = [],
          pending = new Map<string, Row | null>();
        const tx: Tx = {
          get: async (c, id) => {
            const key = c + '/' + id;
            if (pending.has(key)) return structuredClone(pending.get(key)!);
            const d = await t.get(this.db.collection(c).doc(id));
            return d.exists ? { ...d.data(), id: d.id } : null;
          },
          list: async (c) =>
            (await t.get(this.db.collection(c).limit(1000))).docs.map((d) => ({
              ...d.data(),
              id: d.id,
            })),
          set: (c, id, v) => {
            pending.set(c + '/' + id, structuredClone(v));
            writes.push(() => {
              t.set(this.db.collection(c).doc(id), JSON.parse(JSON.stringify(v)));
              this.catalog.delete(c);
              if (CATALOG.includes(c)) touched.add(c);
            });
          },
          delete: (c, id) => {
            pending.set(c + '/' + id, null);
            writes.push(() => {
              t.delete(this.db.collection(c).doc(id));
              this.catalog.delete(c);
              if (CATALOG.includes(c)) touched.add(c);
            });
          },
        };
        const result = await f(tx);
        writes.forEach((w) => w());
        return result;
      }),
    );
    // Katalog o'zgardi — boshqa server nusxalari ham keshni yangilasin.
    if (touched.size) await this.bumpCatalog();
    return result;
  }
}
const globalRepo = globalThis as unknown as { studyquestRepository?: Promise<Repository> };
export async function repository() {
  if (standalone()) {
    // 🐘 mustaqil rejim: PostgreSQL. Baza vaqtincha javob bermasa keyingi so'rov qayta urinadi.
    const opened = (globalRepo.studyquestRepository ??= import('./unistay/pg-repository').then(
      ({ PostgresRepository }) => PostgresRepository.open(initialState()),
    ));
    opened.catch(() => {
      if (globalRepo.studyquestRepository === opened) globalRepo.studyquestRepository = undefined;
    });
    return opened;
  }
  if (!globalRepo.studyquestRepository)
    globalRepo.studyquestRepository = demo()
      ? FileRepository.open()
      : Promise.resolve(new FirebaseRepository());
  return globalRepo.studyquestRepository;
}
export { FieldValue };
