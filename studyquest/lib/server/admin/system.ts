import 'server-only';
import fs from 'node:fs/promises';
import { z } from 'zod';
import type { Actor } from '../../types';
import {
  CHECKS,
  isTrouble,
  type CheckId,
  type Fact,
  type SystemCheck,
  type SystemView,
} from '../../admin/system';
import { MODULES } from '../../unistay/modules';
import { filePlace, filesConfig, probePlace } from '../../../scripts/unistay-files.mjs';
import { administrator, check } from '../auth';
import { backupView } from '../backup';
import { dbStatus } from '../db-health';
import { readErrors } from '../error-log';
import { libraryAdmin } from '../library';
import { pushSubs } from '../push';
import { quotaExceeded } from '../quota';
import { r2, r2Configured } from '../r2';
import { demo, legacyDatabaseUrl, repository } from '../repository';
import { siteGet, siteUpdate } from '../site-content';
import { standalone } from '../unistay/mode';
import { journal } from './journal';
import { moduleOff } from './gate';

/* 🩺 10: «Tizim holati». Har bir tekshiruv alohida, vaqt chegarasi bilan: bittasi yiqilsa yoki osilib qolsa — faqat
   o'shaniki «Ma'lumot olinmadi», qolganlari ko'rinadi. Hamma son haqiqiy o'lchovdan; kuzatuv bo'lmasa — «Ulanmagan»
   yoki «Qayd etilmagan» (0 yoki o'ylab topilgan qiymat emas). Kalit, manzil va xato matni ko'rsatilmaydi. */
const LIMIT = 8000;
const SLOW = 2500;
const STALE = 36 * 3600_000;
const RESTORE_OLD = 90 * 86400_000;
const RESTORE = 'restoreTest';
type RestoreRow = { at: number; ok: boolean };
type Ctx = { a: Actor; now: number };
type Found = Omit<SystemCheck, 'id' | 'title'>;
type Def = {
  title: string;
  /** shu rejimda bo'lmasa — umuman ko'rsatilmaydi */
  on?: () => boolean;
  run: (c: Ctx) => Promise<Found>;
};
const timed = async <T>(f: () => Promise<T>) => {
  const t = performance.now();
  const value = await f();
  return { value, ms: Math.max(1, Math.round(performance.now() - t)) };
};
const speed = (ms: number): Fact => ({ label: 'Javob vaqti', ms });
const hours = (ms: number) => {
  const h = Math.floor(ms / 3600_000);
  return h < 48 ? `${h} soat` : `${Math.floor(h / 24)} kun`;
};
const BACKUP = { href: '#admin/backup', label: 'Zaxira nusxalar' };

async function files(c: Ctx): Promise<Found> {
  if (standalone()) {
    const at = (() => {
      try {
        return filesConfig();
      } catch {
        return null;
      }
    })();
    if (!at)
      return {
        state: 'down',
        text: 'Fayl ombori sozlamasi chala — fayl yuklab bo‘lmaydi.',
        fix: 'Server sozlamasidagi UNISTAY_FILES_S3_* qiymatlarini to‘liq kiriting.',
      };
    if (at.kind === 'none')
      return {
        state: 'none',
        text: 'Fayllar joyi sozlanmagan — fayl yuklab bo‘lmaydi.',
        fix: 'Server sozlamasida UNISTAY_FILES_DIR papkasini ko‘rsating.',
      };
    // haqiqiy sinov: kichik fayl yoziladi, o'qiladi va o'chiriladi
    const { value, ms } = await timed(() => probePlace(filePlace(at)).catch(() => false));
    if (!value)
      return at.kind === 's3'
        ? {
            state: 'down',
            text: 'Fayl omboriga yozib yoki o‘qib bo‘lmadi.',
            fix: 'S3-mos ombor ishlayotganini, nomi va kalitini tekshiring.',
          }
        : {
            state: 'down',
            text: 'Fayllar papkasiga yozib yoki o‘qib bo‘lmadi.',
            fix: 'Serverdagi disk ulanganini va papka ruxsatini tekshiring.',
          };
    if (at.kind === 's3')
      return {
        state: 'ok',
        text: 'Fayl omboriga yozish va o‘qish sinovdan o‘tdi.',
        facts: [speed(ms)],
      };
    const disk = await fs.statfs(at.dir).catch(() => null);
    const free = disk ? disk.bavail * disk.bsize : 0,
      share = disk && disk.blocks ? disk.bavail / disk.blocks : 1;
    return {
      state: share < 0.1 ? 'warn' : 'ok',
      text: share < 0.1 ? 'Diskda joy kam qoldi.' : 'Fayl yozish va o‘qish sinovdan o‘tdi.',
      ...(share < 0.1 ? { fix: 'Keraksiz fayllarni o‘chiring yoki diskni kengaytiring.' } : {}),
      facts: [speed(ms), ...(disk ? [{ label: 'Bo‘sh joy', size: free }] : [])],
    };
  }
  if (r2Configured()) {
    const store = r2()!;
    const got = await timed(() => store.head('holat-sinovi')).catch(() => null);
    return got
      ? { state: 'ok', text: 'Fayl ombori javob beryapti.', facts: [speed(got.ms)] }
      : {
          state: 'down',
          text: 'Fayl ombori javob bermayapti. Kutubxona fayllari ochilmasligi mumkin.',
          fix: 'Cloudflare R2 hisobida ombor va kalit holatini tekshiring.',
        };
  }
  const { storage } = await libraryAdmin(c.a, c.now);
  return {
    state: 'none',
    label: 'Alohida ombor yo‘q',
    text: 'Kutubxona fayllari asosiy bazada saqlanadi.',
    fix: `Bitta fayl ${Math.round(storage.max / 1048576)} MB dan oshsa, alohida fayl ombori ulash kerak bo‘ladi.`,
    facts: [
      { label: 'Band joy', size: storage.used },
      ...(storage.limit ? [{ label: 'Chegara', size: storage.limit }] : []),
    ],
  };
}

async function backup({ a, now }: Ctx): Promise<Found> {
  const facts = (at: number, size?: number | null): Fact[] => [
    { label: 'Oxirgi muvaffaqiyatli zaxira', at },
    ...(size ? [{ label: 'Hajmi', size }] : []),
  ];
  const setup: Found = {
    state: 'warn',
    label: 'Sozlanmagan',
    text: 'Avtomatik zaxira sozlanmagan. Baza buzilsa, ma’lumotni tiklab bo‘lmaydi.',
    fix: '«Zaxira nusxalar» bo‘limidagi qadamlarni bajaring.',
    to: BACKUP,
  };
  if (standalone()) {
    const { backupsView } = await import('../unistay/backups');
    const v = await backupsView(a);
    const to = { href: '#zaxiralar', label: 'Zaxiralar' };
    const f = v.lastOk?.finishedAt ? facts(v.lastOk.finishedAt, v.lastOk.size) : undefined;
    if (v.state === 'off') return { ...setup, to };
    if (v.state === 'ok') return { state: 'ok', text: 'Zaxira o‘z vaqtida olingan.', facts: f, to };
    return {
      state: v.lastOk ? 'warn' : 'down',
      text:
        v.state === 'failed'
          ? 'Oxirgi zaxira urinishi muvaffaqiyatsiz tugagan.'
          : v.lastOk?.finishedAt
            ? `Oxirgi to‘liq zaxira ${hours(now - v.lastOk.finishedAt)} oldin olingan.`
            : 'To‘liq zaxira hali yo‘q.',
      fix: '«Zaxiralar» bo‘limida sababini ko‘ring va «Hozir zaxiralash»ni bosing.',
      facts: f,
      to,
    };
  }
  if (demo())
    return { state: 'none', label: 'Demo', text: 'Demo muhitda zaxira yaratilmaydi.', to: BACKUP };
  const v = await backupView(a);
  if (!v.config.blob || !v.config.key) return setup;
  if (v.error)
    return {
      state: 'unknown',
      text: 'Zaxiralar ro‘yxatini olib bo‘lmadi.',
      fix: 'Birozdan keyin qayta tekshiring.',
      to: BACKUP,
    };
  const last = v.lastFull;
  if (!last)
    return {
      state: 'down',
      text: 'To‘liq zaxira hali yo‘q.',
      fix: '«Zaxira nusxalar» bo‘limida «Hozir zaxiralash»ni bosing.',
      to: BACKUP,
    };
  const partial = (v.backups[0]?.at || 0) > last.at;
  const old = now - last.at > STALE;
  return {
    state: old || partial ? 'warn' : 'ok',
    text: old
      ? `Oxirgi to‘liq zaxira ${hours(now - last.at)} oldin olingan.`
      : partial
        ? 'Oxirgi urinishda zaxira qisman olingan.'
        : 'Zaxira o‘z vaqtida olingan.',
    ...(old || partial
      ? { fix: '«Zaxira nusxalar» bo‘limida sababini ko‘ring va qaytadan zaxiralang.' }
      : {}),
    facts: facts(last.at, last.size),
    to: BACKUP,
  };
}

async function restore({ a, now }: Ctx): Promise<Found> {
  let got: { at: number; ok: boolean; ms?: number | null } | null;
  if (standalone()) {
    const { backupsView } = await import('../unistay/backups');
    const r = (await backupsView(a)).restore;
    got = r ? { at: r.at, ok: r.status === 'ok', ms: r.ms } : null;
  } else got = await siteGet<RestoreRow>(RESTORE);
  if (!got?.at)
    return {
      state: 'none',
      label: 'Qayd etilmagan',
      text: 'Zaxirani tiklash hali sinab ko‘rilmagan.',
      fix: 'Oyda bir marta zaxirani alohida sinov bazasiga tiklab ko‘ring. Haqiqiy bazaga tegmang.',
    };
  const old = now - got.at > RESTORE_OLD;
  return {
    state: !got.ok ? 'down' : old ? 'warn' : 'ok',
    label: !got.ok ? 'O‘tmadi' : old ? 'Eskirgan' : 'O‘tgan',
    text: !got.ok
      ? 'Oxirgi tiklash sinovi muvaffaqiyatsiz tugagan — zaxiraga ishonib bo‘lmaydi.'
      : old
        ? `Oxirgi tiklash sinoviga ${hours(now - got.at)} bo‘ldi.`
        : 'Zaxiradan tiklash sinovdan o‘tgan.',
    ...(got.ok && !old
      ? {}
      : { fix: 'Yangi zaxira oling va sinov bazasida qayta tiklab ko‘ring.' }),
    facts: [
      { label: 'Sinov vaqti', at: got.at },
      ...(got.ms ? [{ label: 'Davomiyligi', ms: got.ms }] : []),
    ],
  };
}

const DEFS: Record<CheckId, Def> = {
  server: {
    title: 'Server',
    async run() {
      const version = (
        process.env.VERCEL_GIT_COMMIT_SHA ||
        process.env.UNISTAY_VERSION ||
        ''
      ).slice(0, 7);
      return {
        state: 'ok',
        text: 'Sayt serveri javob beryapti.',
        facts: [
          ...(version ? [{ label: 'Versiya', text: version }] : []),
          ...(standalone()
            ? [{ label: 'Uzluksiz ishlayapti', text: hours(process.uptime() * 1000) }]
            : []),
        ],
      };
    },
  },
  database: {
    title: 'Ma’lumotlar bazasi',
    async run() {
      const down: Found = {
        state: 'down',
        text: 'Baza javob bermayapti. Ballar, savollar va e’lonlar vaqtincha ochilmaydi.',
        fix: standalone()
          ? 'Serverda PostgreSQL ishlayotganini tekshiring.'
          : 'Firebase konsolida loyiha to‘xtatilmaganini tekshiring.',
      };
      if (standalone()) {
        const { health } = await import('../unistay/health');
        const { value: h, ms } = await timed(health);
        if (h.db === 'down') return down;
        const wait = h.migrations === 'pending';
        return {
          state: wait ? 'warn' : ms > SLOW ? 'warn' : 'ok',
          text: wait
            ? 'Baza ishlayapti, lekin tuzilmasi yangilanmagan.'
            : ms > SLOW
              ? 'Baza sekin javob beryapti.'
              : 'Baza javob beryapti.',
          ...(wait ? { fix: 'Yangilanish (migratsiya) qadamini bajaring.' } : {}),
          facts: [speed(ms)],
        };
      }
      const s = await dbStatus(demo() ? undefined : legacyDatabaseUrl());
      if (s === 'down') return down;
      if (s === 'unknown' && !demo())
        return {
          state: 'unknown',
          text: 'Baza holatini aniqlab bo‘lmadi.',
          fix: 'Birozdan keyin qayta tekshiring.',
        };
      const { ms } = await timed(() => siteGet(RESTORE));
      return {
        state: ms > SLOW ? 'warn' : 'ok',
        text: ms > SLOW ? 'Baza sekin javob beryapti.' : 'Baza javob beryapti.',
        facts: [speed(ms)],
      };
    },
  },
  accounts: {
    title: 'Hisoblar bazasi',
    on: () => !standalone(),
    async run({ a }) {
      try {
        const { ms } = await timed(async () => (await repository()).get('users', a.id));
        return { state: 'ok', text: 'Kirish va hisoblar ishlayapti.', facts: [speed(ms)] };
      } catch (e) {
        return quotaExceeded(e)
          ? {
              state: 'down',
              text: 'Bazaning kunlik bepul chegarasi tugagan. Darslar ochiladi, boshqaruv amallari ishlamaydi.',
              fix: 'Chegara har kuni yangilanadi. Tez-tez takrorlansa, tarifni oshirish kerak.',
            }
          : {
              state: 'down',
              text: 'Hisoblar bazasi javob bermayapti. Yangi kirishlar ishlamasligi mumkin.',
              fix: 'Firebase konsolida Firestore holatini tekshiring.',
            };
      }
    },
  },
  files: { title: 'Fayl ombori', run: files },
  backup: { title: 'Zaxira nusxa', run: backup },
  restore: { title: 'Tiklash sinovi', run: restore },
  errors: {
    title: 'Muhim xatolar',
    async run({ now }) {
      const list = await readErrors(now, now - 86400_000);
      const n = list.reduce((s, x) => s + x.n, 0);
      return n
        ? {
            state: 'warn',
            label: `${n} ta xato`,
            text: `Oxirgi 24 soatda ${n} marta server xatosi qayd etildi.`,
            fix: 'Quyidagi ro‘yxatni dasturchiga yuboring. Xato takrorlanmasa, chora shart emas.',
            facts: [{ label: 'Oxirgisi', at: list[0].last }],
          }
        : {
            state: 'ok',
            label: 'Xato yo‘q',
            text: 'Oxirgi 24 soatda server xatosi qayd etilmagan.',
          };
    },
  },
  push: {
    title: 'Bildirishnomalar',
    async run() {
      const [key, subs] = await Promise.all([siteGet<{ pub?: string }>('push/vapid'), pushSubs()]);
      const n = Object.keys(subs).length;
      return key?.pub
        ? {
            state: 'ok',
            text: 'Bildirishnoma yuborish tayyor.',
            facts: [{ label: 'Ulangan qurilmalar', text: String(n) }],
          }
        : {
            state: 'none',
            label: 'Hali ishlatilmagan',
            text: 'Hech kim bildirishnomani yoqmagan.',
            to: { href: '#admin/push', label: 'Bildirishnomalar' },
          };
    },
  },
  mail: {
    title: 'E-pochta',
    on: standalone,
    async run() {
      const { mailEnabled } = await import('../unistay/mail');
      return mailEnabled()
        ? { state: 'ok', label: 'Sozlangan', text: 'Parolni e-pochta orqali tiklash yoqilgan.' }
        : {
            state: 'none',
            text: 'E-pochta xizmati ulanmagan. Parolni tiklash havolasini xodim beradi.',
            fix: 'Pochta xizmatini ulash uchun server sozlamasi kerak.',
          };
    },
  },
  worker: {
    title: 'Fon ishlari',
    on: standalone,
    async run() {
      const { query } = await import('../unistay/db');
      const [r] = await query<{ last: Date | null; late: string; bad: string }>(
        `select max(done_at) as last,
           count(*) filter (where done_at is null and failed_at is null and run_at < now() - interval '15 minutes') as late,
           count(*) filter (where failed_at > now() - interval '7 days') as bad
         from jobs`,
      );
      const late = Number(r?.late || 0),
        bad = Number(r?.bad || 0);
      return {
        state: late ? 'down' : bad ? 'warn' : 'ok',
        text: late
          ? `${late} ta fon ishi navbatda qolib ketgan (zaxira, tozalash).`
          : bad
            ? `Oxirgi 7 kunda ${bad} ta fon ishi bajarilmagan.`
            : 'Fon ishlari o‘z vaqtida bajarilyapti.',
        ...(late
          ? { fix: 'Serverda «worker» xizmatini qayta ishga tushiring.' }
          : bad
            ? { fix: 'Server jurnalida «worker» xatolarini ko‘ring.' }
            : {}),
        ...(r?.last ? { facts: [{ label: 'Oxirgi bajarilgan ish', at: r.last.getTime() }] } : {}),
      };
    },
  },
  scan: {
    title: 'Fayllarni virusga tekshirish',
    async run() {
      if (!process.env.UNISTAY_CLAMAV)
        return {
          state: 'none',
          text: 'Antivirus ulanmagan. Fayl turi va tarkibi baribir tekshiriladi.',
        };
      const { antivirusScan } = await import('../unistay/file-check');
      const r = await antivirusScan(Buffer.from('holat sinovi')).catch(() => null);
      return r === 'clean'
        ? { state: 'ok', text: 'Yuklangan fayllar tekshirilyapti.' }
        : {
            state: 'down',
            text: 'Antivirus javob bermayapti — yangi fayl qabul qilinmaydi.',
            fix: 'Serverda ClamAV xizmatini qayta ishga tushiring.',
          };
    },
  },
  modules: {
    title: 'Bo‘limlar',
    async run() {
      const off = MODULES.filter((m) => moduleOff(m.code)).map((m) => m.title);
      return off.length
        ? {
            state: 'none',
            label: `${off.length} tasi o‘chirilgan`,
            text:
              off.slice(0, 12).join(', ') +
              (off.length > 12 ? ` va yana ${off.length - 12} ta` : '') +
              '.',
            fix: 'Bular ataylab o‘chirilgan. Yoqish — server sozlamasidan.',
          }
        : { state: 'ok', label: 'Hammasi yoqilgan', text: 'O‘chirilgan bo‘lim yo‘q.' };
    },
  },
};

async function one(id: CheckId, c: Ctx, limit = LIMIT): Promise<SystemCheck> {
  const { title, run } = DEFS[id];
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const found = await Promise.race([
      run(c),
      new Promise<never>((_, no) => {
        timer = setTimeout(() => no(new Error('timeout')), limit);
      }),
    ]);
    return { id, title, ...found };
  } catch {
    return {
      id,
      title,
      state: 'unknown',
      text: 'Tekshirib bo‘lmadi: xizmat o‘z vaqtida javob bermadi.',
      fix: 'Qayta tekshiring. Takrorlansa, dasturchiga xabar bering.',
    };
  } finally {
    clearTimeout(timer);
  }
}
const active = () => CHECKS.filter((id) => DEFS[id].on?.() ?? true);

export async function systemView(a: Actor, now = Date.now(), limit = LIMIT): Promise<SystemView> {
  administrator(a);
  const c = { a, now };
  const [errors, ...checks] = await Promise.all([
    Promise.race([
      readErrors(now).catch(() => null),
      new Promise<null>((r) => setTimeout(() => r(null), limit).unref?.()),
    ]),
    ...active().map((id) => one(id, c, limit)),
  ]);
  return { checks, errors, manualRestore: !standalone(), now };
}
/** Bitta tekshiruvni qayta bajarish («Qayta tekshirish»). */
export async function systemCheck(a: Actor, id: string, now = Date.now()): Promise<SystemCheck> {
  administrator(a);
  const known = active().find((x) => x === id);
  check(known, 404, 'Bunday tekshiruv yo‘q.');
  return one(known!, { a, now });
}
const input = z.object({ op: z.literal('restore'), ok: z.boolean() }).strict();
/** Administrator tiklash sinovini o'zi o'tkazib, natijasini qayd etadi (avtomatik sinov yo'q rejimda). */
export async function systemAct(a: Actor, raw: unknown, now = Date.now()) {
  administrator(a);
  const v = input.parse(raw);
  check(!standalone(), 400, 'Bu rejimda tiklash sinovi avtomatik qayd etiladi.');
  await siteUpdate({ [RESTORE]: { at: now, ok: v.ok } });
  await journal(a, 'system', 'system:restore', v.ok ? 'ok' : 'fail', [], now);
  return systemCheck(a, 'restore', now);
}

/* ---------- «Bugungi ishlar» uchun ---------- */
const WATCH: CheckId[] = [
  'database',
  'accounts',
  'files',
  'backup',
  'restore',
  'errors',
  'worker',
  'scan',
];
const KEEP = 5 * 60_000;
let last: { at: number; list: Promise<SystemCheck[]> } | null = null;
/** E'tibor kerak bo'lgan tekshiruvlar. Panel har ochilganda qayta o'lchanmaydi (5 daqiqa eslab qolinadi). */
export async function systemWork(a: Actor, now = Date.now()) {
  administrator(a);
  const list = active().filter((id) => WATCH.includes(id));
  if (demo() || !last || now - last.at > KEEP)
    last = { at: now, list: Promise.all(list.map((id) => one(id, { a, now }, 4000))) };
  return (await last.list).filter((x) => isTrouble(x.state));
}
