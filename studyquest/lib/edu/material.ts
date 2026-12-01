/* 📦 EduMetod materiallari: bir marta yozilgan (yoki yuklangan) material ko'p vositada ishlatiladi.
   · Juftlar (atama — ta'rif): mosini topish, so'z qidirish, flesh-kartalar, anagramma, xotira, bingo, …
   · Test savollari: jonli test, millioner, zakovat, sirli qutilar, sarguzasht, biletlar, …
   Namuna materiallar — «Tadbirkorlik asoslari» kursidan; kurs savollar banki ham shu yerdan olinadi. */
import race from '../race-questions.json';
import { LIVE_PACKS } from '../live-packs';

export type Pair = { a: string; b: string };
export type MCQ = { t: string; o: string[]; c: number[]; s?: number; e?: string; tp?: string };
export type TF = { s: string; v: boolean; e?: string };

export const TOPIC_NAMES: Record<string, string> = {
  m1: 'Tadbirkorlik tafakkuri va biznes imkoniyatlar',
  m2: 'Mijoz muammosi asosida biznes g‘oya',
  m3: 'Mahsulotni kam xarajat bilan sinash',
  m4: 'Biznesni qonuniy rasmiylashtirish',
  m5: 'Soliqlar va hujjatlar',
  m6: 'Biznes-model qanday ishlaydi',
  m7: 'CRM nima?',
  m8: 'Reklama va mijozga yetkazish',
  m9: 'Biznes g‘oyani taqdim etish',
  m10: 'Savdo jarayoni va mijozlar',
  m11: 'Mahsulot narxini shakllantirish',
};

/** Kurs savollar banki (1–11-mavzular): har savolda 4 variant, bitta to'g'ri javob. */
export function courseQuestions(topic = ''): MCQ[] {
  const out: MCQ[] = [];
  for (const x of race as { t: number; q: string; a: string[]; c: number; e?: string }[])
    if (!topic || topic === 'm' + x.t)
      out.push({ t: x.q, o: x.a.slice(), c: [x.c], ...(x.e ? { e: x.e } : {}), tp: 'm' + x.t });
  for (const p of LIVE_PACKS)
    if (!topic || topic === p.tp)
      for (const q of p.questions) out.push({ t: q.t, o: [...q.o], c: [q.c], tp: p.tp });
  return out;
}
export const COURSE_TOPICS = Object.keys(TOPIC_NAMES).filter((t) => courseQuestions(t).length > 0);

export const SAMPLE_PAIRS: Pair[] = [
  {
    a: 'Tadbirkorlik',
    b: 'Foyda olish maqsadida o‘z tavakkalchiligi bilan yuritiladigan tashabbusli faoliyat',
  },
  {
    a: 'Biznes-reja',
    b: 'Maqsad, unga erishish yo‘llari va moliyaviy hisob-kitoblar yozilgan hujjat',
  },
  { a: 'Startap', b: 'Yangi g‘oyaga asoslangan va tez o‘sishga mo‘ljallangan yosh kompaniya' },
  { a: 'Investitsiya', b: 'Kelajakda daromad olish uchun kapital qo‘yish' },
  { a: 'Marketing', b: 'Mijoz ehtiyojini aniqlab, uni qondirish orqali sotuvni tashkil etish' },
  { a: 'Tannarx', b: 'Mahsulotni ishlab chiqarish va sotishga ketgan xarajatlar yig‘indisi' },
  { a: 'Foyda', b: 'Tushumdan barcha xarajatlar ayirilgandan keyin qolgan summa' },
  { a: 'Tushum', b: 'Mahsulot yoki xizmatni sotishdan kelgan jami pul' },
  {
    a: 'Zararsizlik nuqtasi',
    b: 'Tushum xarajatlarga teng bo‘lib, foyda ham, zarar ham bo‘lmagan hajm',
  },
  { a: 'Raqobat', b: 'Bir xil mijoz uchun kurashayotgan korxonalar bellashuvi' },
  { a: 'Brend', b: 'Mahsulotni boshqalardan ajratib turuvchi nom, belgi va obro‘' },
  { a: 'Kredit', b: 'Qaytarish va foiz to‘lash sharti bilan olingan qarz mablag‘' },
  { a: 'Soliq', b: 'Davlat byudjetiga to‘lanadigan majburiy va qaytarilmas to‘lov' },
  { a: 'MVP', b: 'G‘oyani sinash uchun mahsulotning eng sodda ishlaydigan varianti' },
  { a: 'Auditoriya', b: 'Mahsulot mo‘ljallangan asosiy mijozlar guruhi' },
  { a: 'Franshiza', b: 'Boshqa kompaniya brendi va tizimi ostida ishlash huquqi' },
  { a: 'Likvidlik', b: 'Aktivning tez va yo‘qotishsiz pulga aylana olishi' },
  { a: 'Dividend', b: 'Foydaning aksiyadorlarga taqsimlanadigan qismi' },
  { a: 'Inflyatsiya', b: 'Narxlar umumiy darajasining barqaror o‘sishi' },
  { a: 'Aktiv', b: 'Korxonaga tegishli va kelajakda foyda keltiradigan resurs' },
];

export const SAMPLE_TF: TF[] = [
  { s: 'Zararsizlik nuqtasida korxona foyda ham, zarar ham ko‘rmaydi.', v: true },
  { s: 'Tushum va foyda — bir xil tushuncha.', v: false, e: 'Foyda = tushum − barcha xarajatlar.' },
  {
    s: 'MVP — mahsulotning eng mukammal yakuniy varianti.',
    v: false,
    e: 'MVP — g‘oyani sinash uchun eng sodda variant.',
  },
  {
    s: 'Doimiy xarajatlar ishlab chiqarish hajmiga bog‘liq emas.',
    v: true,
    e: 'Masalan, ijara har oy bir xil.',
  },
  {
    s: 'Biznes-reja faqat bankdan kredit olish uchun kerak.',
    v: false,
    e: 'U avvalo tadbirkorning o‘zi uchun yo‘l xaritasi.',
  },
  { s: 'Raqobat mijoz uchun narx va sifatni yaxshilashi mumkin.', v: true },
  { s: 'Soliq — ixtiyoriy to‘lov.', v: false, e: 'Soliq majburiy va qaytarilmas to‘lov.' },
  { s: 'Franshiza boshqa kompaniya brendidan foydalanish huquqini beradi.', v: true },
  {
    s: 'Inflyatsiyada pulning xarid qobiliyati oshadi.',
    v: false,
    e: 'Narxlar o‘sgani uchun xarid qobiliyati pasayadi.',
  },
  { s: 'SWOT tahlilida «O» — imkoniyatlar (Opportunities).', v: true },
  { s: 'Startap odatda tez o‘sishga mo‘ljallanadi.', v: true },
  {
    s: 'Brend faqat logotipdan iborat.',
    v: false,
    e: 'Brend — nom, belgi, obro‘ va mijozdagi taassurot.',
  },
  { s: 'CRM mijozlar bilan munosabatlarni boshqarish tizimi.', v: true },
  {
    s: 'Ustama narx tannarxdan past bo‘ladi.',
    v: false,
    e: 'Ustama — tannarx ustiga qo‘shilgan qism.',
  },
];

export type Sequence = { title: string; steps: string[] };
export const SAMPLE_SEQUENCES: Sequence[] = [
  {
    title: 'Biznesni boshlash bosqichlari',
    steps: [
      'G‘oyani topish',
      'Bozor va mijozni o‘rganish',
      'Biznes-reja tuzish',
      'Mablag‘ topish',
      'Korxonani ro‘yxatdan o‘tkazish',
      'Mahsulotni sotuvga chiqarish',
    ],
  },
  {
    title: 'AIDA modeli',
    steps: ['Diqqat (Attention)', 'Qiziqish (Interest)', 'Istak (Desire)', 'Harakat (Action)'],
  },
  { title: 'Mahsulot hayot sikli', steps: ['Bozorga chiqarish', 'O‘sish', 'Yetuklik', 'Pasayish'] },
];

export type Group = { name: string; items: string[] };
export const SAMPLE_GROUPS: Group[] = [
  { name: 'Doimiy xarajatlar', items: ['Ijara', 'Qo‘riqlash', 'Hisobchi maoshi', 'Kredit foizi'] },
  {
    name: 'O‘zgaruvchan xarajatlar',
    items: ['Xomashyo', 'Qadoqlash', 'Ishbay ish haqi', 'Yetkazib berish'],
  },
  {
    name: 'Daromad',
    items: ['Sotuvdan tushum', 'Ijaraga berishdan daromad', 'Bank foizi (omonat)'],
  },
];

export const SAMPLE_TEXT =
  'Foyda — bu [tushum]dan barcha [xarajatlar] ayirilgandan keyin qolgan summa. [Zararsizlik] nuqtasida tushum xarajatlarga teng bo‘ladi. ' +
  'Startap g‘oyasini sinash uchun avval [MVP] yaratiladi. Biznes-rejada mahsulotning maqsadli [auditoriya]si aniq yoziladi. ' +
  'Davlat byudjetiga to‘lanadigan majburiy to‘lov [soliq] deyiladi.';

/* ---------- matndan o'qish ---------- */

const cleanLine = (s: string) => s.replace(/\s+/g, ' ').trim();
/** «atama — ta'rif» (yoki « - », «:», tab) qatorlaridan juftlar. */
export function parsePairs(text: string) {
  const pairs: Pair[] = [];
  let bad = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = cleanLine(raw.replace(/^\s*\d+[.)]\s*/, ''));
    if (!line) continue;
    const m = line.match(/^(.+?)\s*(?:\t|\s[—–-]\s|:\s|=\s?)\s*(.+)$/);
    if (m && m[1].length <= 80 && m[2].length >= 1)
      pairs.push({ a: cleanLine(m[1]), b: cleanLine(m[2]) });
    else bad++;
  }
  return { pairs, bad };
}
export const pairsText = (ps: Pair[]) => ps.map((p) => p.a + ' — ' + p.b).join('\n');

const OPT = /^(?:[A-Fa-f]|[А-Еа-е])[).:]\s+/;
const MARK_START = /^(?:[+*#]|✅|✔)\s*/;
const MARK_END = /\s*\*\s*$/;
/** Test savollari: HEMIS formati (++++ / ==== / #to'g'ri), yoki bo'sh qator bilan ajratilgan bloklar:
    1-qator savol, keyingilari variantlar; to'g'ri javob boshida + * # ✅ yoki oxirida *; «Javob: B» qatori ham bo'ladi. */
export function parseQuestions(text: string) {
  const src = String(text || '').replace(/\r/g, '');
  const qs: MCQ[] = [];
  let bad = 0;
  const push = (t: string, opts: string[], correct: number[]) => {
    const o = opts.map(cleanLine).filter(Boolean);
    const c = correct.filter((i) => i >= 0 && i < o.length);
    if (cleanLine(t).length < 3 || o.length < 2 || o.length > 6 || !c.length) bad++;
    else qs.push({ t: cleanLine(t), o, c: [...new Set(c)].sort() });
  };
  if (/^\s*\+{4,}\s*$/m.test(src) || /^\s*={4,}\s*$/m.test(src)) {
    for (const block of src.split(/^\s*\+{4,}\s*$/m)) {
      const parts = block
        .split(/^\s*={4,}\s*$/m)
        .map((p) => p.trim())
        .filter(Boolean);
      if (!parts.length) continue;
      const opts: string[] = [],
        c: number[] = [];
      parts.slice(1).forEach((p, i) => {
        if (/^#/.test(p)) c.push(i);
        opts.push(p.replace(/^#\s*/, ''));
      });
      push(parts[0].replace(/^\s*\d+[.)]\s*/, ''), opts, c);
    }
    return { qs, bad };
  }
  for (const block of src.split(/\n\s*\n/)) {
    const ls = block
      .split('\n')
      .map((x) => x.trim())
      .filter(Boolean);
    if (!ls.length) continue;
    let answer = -1;
    const body = ls.filter((l) => {
      const m = l.match(
        /^(?:javob|to‘g‘ri javob|to'g'ri javob|answer|ответ)\s*[:\-]\s*([A-Fa-f])\b/i,
      );
      if (m) answer = m[1].toUpperCase().charCodeAt(0) - 65;
      return !m;
    });
    const t = body[0].replace(/^\s*\d+[.)]\s*/, '');
    const opts: string[] = [],
      c: number[] = [];
    body.slice(1, 7).forEach((raw, i) => {
      let l = raw;
      if (MARK_START.test(l) || MARK_END.test(l)) c.push(i);
      l = l
        .replace(MARK_START, '')
        .replace(MARK_END, '')
        .replace(OPT, '')
        .replace(/^[-•]\s*/, '');
      opts.push(l);
    });
    if (answer >= 0) c.push(answer);
    push(t, opts, c);
  }
  return { qs, bad };
}
export const questionsText = (qs: MCQ[]) =>
  qs
    .map(
      (q, i) =>
        i + 1 + '. ' + q.t + '\n' + q.o.map((o, j) => (q.c.includes(j) ? '+ ' : '') + o).join('\n'),
    )
    .join('\n\n');

/** Testdan juftlar (savol — to'g'ri javob) va juftlardan test (noto'g'ri javoblar — boshqa ta'riflar). */
export const pairsFromQuestions = (qs: MCQ[]): Pair[] =>
  qs.filter((q) => q.c.length === 1).map((q) => ({ a: q.o[q.c[0]], b: q.t }));
export function questionsFromPairs(ps: Pair[], rnd: () => number = Math.random): MCQ[] {
  if (ps.length < 2) return [];
  return ps.map((p, i) => {
    const others = ps
      .filter((_, j) => j !== i)
      .map((x) => x.a)
      .sort(() => rnd() - 0.5)
      .slice(0, Math.min(3, ps.length - 1));
    const o = [p.a, ...others].sort(() => rnd() - 0.5);
    return { t: p.b, o, c: [o.indexOf(p.a)] };
  });
}
