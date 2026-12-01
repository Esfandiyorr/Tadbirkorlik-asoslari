/* 🧪 Test generatori va 🎫 imtihon biletlari — qoidalar asosida (sun'iy intellektsiz), seed bilan takrorlanadigan.
   Manba: kurs savollar banki yoki foydalanuvchi matni («atama — ta'rif» qatorlari, «X — bu Y» gaplari,
   raqamlangan bosqichlar). Hisob-kitobli va vaziyatli savollar shablondan tasodifiy sonlar bilan yasaladi. */
import { rng } from './wordsearch';
import { SAMPLE_SEQUENCES, type MCQ, type Pair } from './material';

export type GenType =
  'single' | 'multi' | 'tf' | 'open' | 'match' | 'order' | 'blank' | 'situation' | 'calc' | 'image';
export type GenQ = {
  ty: GenType;
  t: string;
  o?: string[];
  c?: number[];
  a?: string;
  pairs?: Pair[];
  e?: string;
  bloom: string;
  img?: string;
};
const BLOOM: Record<GenType, string> = {
  single: 'Bilish',
  multi: 'Tushunish',
  tf: 'Bilish',
  open: 'Tushunish',
  match: 'Tushunish',
  order: 'Tahlil',
  blank: 'Bilish',
  situation: 'Baholash',
  calc: 'Qo‘llash',
  image: 'Tahlil',
};

function shuf<T>(a: T[], r: () => number) {
  const x = a.slice();
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[‘’ʻʼ`']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
const fmt = (n: number) => Math.round(n).toLocaleString('ru-RU').replace(/ /g, ' ');

/** Matndan juftlar: «X — Y», «X: Y» qatorlari va «X — bu Y» / «X deb … aytiladi» gaplari. */
export function textPairs(text: string): Pair[] {
  const out: Pair[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const l = raw.trim().replace(/^\d+[.)]\s*/, '');
    const m = l.match(/^([^—–:\-]{2,60}?)\s*(?:—|–|:|\s-\s)\s*(?:bu\s+)?(.{8,240})$/);
    if (m) out.push({ a: m[1].trim(), b: m[2].trim().replace(/\.$/, '') });
  }
  for (const s of text.split(/(?<=[.!?])\s+/)) {
    const m = s.match(/^([A-ZА-ЯЎҚҒҲ‘’ʻ'][^—–.]{1,50}?)\s+—\s+bu\s+(.{8,220}?)[.!?]?$/);
    if (m && !out.some((p) => norm(p.a) === norm(m[1])))
      out.push({ a: m[1].trim(), b: m[2].trim() });
  }
  const seen = new Set<string>();
  return out.filter((p) => !seen.has(norm(p.a)) && (seen.add(norm(p.a)), true));
}
function textSteps(text: string): string[] | null {
  const steps = text
    .split(/\r?\n/)
    .map((l) => l.trim().match(/^(\d+)[.)]\s+(.{3,120})$/))
    .filter(Boolean)
    .map((m) => m![2]);
  return steps.length >= 3 ? steps.slice(0, 8) : null;
}
function sentences(text: string) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 25 && s.length <= 260);
}

/* ---------- hisob-kitobli va vaziyatli shablonlar ---------- */
function calcQ(r: () => number): GenQ {
  const k = Math.floor(r() * 5);
  const pick = (a: number, b: number, step = 1) =>
    a + Math.floor(r() * ((b - a) / step + 1)) * step;
  let t = '',
    ans = 0,
    wrong: number[] = [],
    e = '',
    unit = ' so‘m';
  if (k === 0) {
    const cost = pick(8, 30) * 1000,
      pct = pick(10, 50, 5);
    ans = cost * (1 + pct / 100);
    t = `Mahsulot tannarxi ${fmt(cost)} so‘m, ustama ${pct}%. Sotuv narxi qancha?`;
    wrong = [cost * (pct / 100), cost * (1 - pct / 100), cost + pct * 100];
    e = `Narx = tannarx × (1 + ustama) = ${fmt(cost)} × ${1 + pct / 100}`;
  } else if (k === 1) {
    const fixed = pick(10, 60) * 1000000,
      price = pick(30, 90) * 1000,
      vc = price - pick(10, 25) * 1000;
    ans = Math.ceil(fixed / (price - vc));
    unit = ' dona';
    t = `Doimiy xarajat ${fmt(fixed)} so‘m, narx ${fmt(price)} so‘m, o‘zgaruvchan xarajat ${fmt(vc)} so‘m. Zararsizlik nuqtasi necha dona?`;
    wrong = [
      Math.ceil(fixed / price),
      Math.ceil(fixed / vc),
      Math.ceil((fixed / (price - vc)) * 1.5),
    ];
    e = 'Doimiy xarajat ÷ (narx − o‘zgaruvchan xarajat)';
  } else if (k === 2) {
    const rev = pick(50, 150) * 1000000,
      cost = rev - pick(5, 40) * 1000000;
    ans = Math.round(((rev - cost) / rev) * 100);
    unit = '%';
    t = `Oylik tushum ${fmt(rev)} so‘m, jami xarajat ${fmt(cost)} so‘m. Foyda marjasi necha foiz?`;
    wrong = [Math.round(((rev - cost) / cost) * 100), Math.round((cost / rev) * 100), ans + 10];
    e = 'Marja = (tushum − xarajat) ÷ tushum × 100';
  } else if (k === 3) {
    const inv = pick(20, 100) * 1000000,
      gain = pick(5, 40) * 1000000;
    ans = Math.round((gain / inv) * 100);
    unit = '%';
    t = `${fmt(inv)} so‘m investitsiya bir yilda ${fmt(gain)} so‘m sof foyda keltirdi. ROI necha foiz?`;
    wrong = [Math.round(((inv + gain) / inv) * 100), Math.round((inv / gain) * 10), ans * 2];
    e = 'ROI = sof foyda ÷ investitsiya × 100';
  } else {
    const loan = pick(10, 50) * 1000000,
      rate = pick(18, 28),
      months = pick(6, 24, 6);
    ans = loan * (1 + (rate / 100) * (months / 12));
    t = `${fmt(loan)} so‘m kredit yillik ${rate}% oddiy foiz bilan ${months} oyga olindi. Jami qancha qaytariladi?`;
    wrong = [
      loan * (1 + rate / 100),
      loan + (loan * rate) / 100 / 12,
      loan * (1 + (rate / 100) * (months / 12)) * 1.1,
    ];
    e = 'Jami = kredit × (1 + yillik foiz × oy ÷ 12)';
  }
  const opts = [
    ...new Set([ans, ...wrong.map((w) => Math.round(w))].map((v) => fmt(v) + unit)),
  ].slice(0, 4);
  while (opts.length < 4) opts.push(fmt(ans * (1.2 + opts.length / 10)) + unit);
  const o = shuf(opts, r);
  return { ty: 'calc', t, o, c: [o.indexOf(fmt(ans) + unit)], e, bloom: BLOOM.calc };
}
function situationQ(r: () => number): GenQ {
  const all: { t: string; right: string; wrong: string[]; e: string }[] = [
    {
      t: 'Kafe narxni 10% oshirdi, savdo hajmi 4% kamaydi. Tushum qanday o‘zgaradi?',
      right: 'Taxminan 5,6% oshadi',
      wrong: ['10% oshadi', '4% kamayadi', 'O‘zgarmaydi'],
      e: '1,10 × 0,96 = 1,056',
    },
    {
      t: 'Yangi startapda pul 2 oyga yetadi, mijozlar soni o‘smayapti. Eng to‘g‘ri birinchi qadam qaysi?',
      right: 'Mijozlar bilan suhbatlashib, muammoni qayta tekshirish',
      wrong: [
        'Reklamaga hamma pulni sarflash',
        'Narxni ikki baravar oshirish',
        'Yangi ofis ijaraga olish',
      ],
      e: 'Avval mijoz muammosini tasdiqlash kerak (MVP mantiqi).',
    },
    {
      t: 'Raqobatchi narxni 20% tushirdi. Sizning mahsulotingiz sifatliroq. Nima qilish kerak?',
      right: 'Qiymatni tushuntirish va sodiq mijozlarga bonus berish',
      wrong: ['Narxni 30% tushirish', 'Sotuvni to‘xtatish', 'Raqobatchi ustidan shikoyat yozish'],
      e: 'Sifat ustunligini kommunikatsiya qilish — narx urushidan yaxshiroq.',
    },
    {
      t: 'Do‘konda tovar zaxirasi 3 oydan beri sotilmay turibdi. Qaysi qaror pul oqimini tezroq yaxshilaydi?',
      right: 'Chegirma bilan sotib, pulni aylanishga qaytarish',
      wrong: ['Yana ko‘proq tovar olish', 'Hech narsa qilmaslik', 'Narxni oshirish'],
      e: 'Muzlagan zaxira — muzlagan pul.',
    },
  ];
  const s = all[Math.floor(r() * all.length)];
  const o = shuf([s.right, ...s.wrong], r);
  return { ty: 'situation', t: s.t, o, c: [o.indexOf(s.right)], e: s.e, bloom: BLOOM.situation };
}
function imageQ(r: () => number): GenQ {
  const months = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyun'];
  const vals = months.map(() => 20 + Math.floor(r() * 80));
  const max = vals.indexOf(Math.max(...vals));
  const bars = vals
    .map(
      (v, i) =>
        `<rect x="${30 + i * 60}" y="${170 - v * 1.4}" width="40" height="${v * 1.4}" fill="#7c3aed"/><text x="${50 + i * 60}" y="190" font-size="13" text-anchor="middle">${months[i]}</text><text x="${50 + i * 60}" y="${164 - v * 1.4}" font-size="11" text-anchor="middle">${v}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="#fff"/>${bars}<line x1="20" y1="170" x2="390" y2="170" stroke="#333"/></svg>`;
  const o = shuf(
    months.slice(0, 4).includes(months[max])
      ? months.slice(0, 4)
      : [months[max], ...months.filter((m) => m !== months[max]).slice(0, 3)],
    r,
  );
  return {
    ty: 'image',
    t: 'Diagrammaga qarang (sotuv, mln so‘m). Qaysi oyda sotuv eng yuqori bo‘lgan?',
    o,
    c: [o.indexOf(months[max])],
    img: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
    bloom: BLOOM.image,
  };
}

/** Test tuzish. bank — kurs savollari (MCQ); text — foydalanuvchi matni. */
export function generateTests({
  text,
  bank,
  types,
  n,
  seed,
}: {
  text: string;
  bank: MCQ[];
  types: GenType[];
  n: number;
  seed: number;
}) {
  const r = rng(seed);
  const pairs = [
    ...textPairs(text),
    ...bank
      .filter((q) => q.c.length === 1 && q.o[q.c[0]].length <= 60)
      .map((q) => ({ a: q.o[q.c[0]], b: q.t })),
  ];
  const sents = sentences(text);
  const steps = textSteps(text);
  const single = shuf(
    bank.filter((q) => q.c.length === 1),
    r,
  );
  const out: GenQ[] = [];
  const warnings: string[] = [];
  const used = new Set<string>();
  const push = (q: GenQ | null) => {
    if (!q || used.has(norm(q.t))) return false;
    used.add(norm(q.t));
    out.push(q);
    return true;
  };
  const gen: Record<GenType, (i: number) => GenQ | null> = {
    single: (i) => {
      const q = single[i % Math.max(1, single.length)];
      if (q && i < single.length) {
        const o = shuf(q.o, r);
        return {
          ty: 'single',
          t: q.t,
          o,
          c: [o.indexOf(q.o[q.c[0]])],
          e: q.e,
          bloom: BLOOM.single,
        };
      }
      const p = pairs[i % Math.max(1, pairs.length)];
      if (!p || pairs.length < 4) return null;
      const o = shuf(
        [
          p.a,
          ...shuf(
            pairs.filter((x) => x !== p).map((x) => x.a),
            r,
          ).slice(0, 3),
        ],
        r,
      );
      return {
        ty: 'single',
        t: `«${p.b}» — bu qaysi tushuncha?`,
        o,
        c: [o.indexOf(p.a)],
        bloom: BLOOM.single,
      };
    },
    multi: () => {
      if (pairs.length < 4) return null;
      const ps = shuf(pairs, r).slice(0, 4);
      const wrongDef = (k: number) => ps[(k + 1) % ps.length].b;
      const opts = ps.map((p, k) => (k < 2 ? `${p.a} — ${p.b}` : `${p.a} — ${wrongDef(k)}`));
      const o = shuf(opts, r);
      return {
        ty: 'multi',
        t: 'Qaysi ta’riflar to‘g‘ri? (bir nechta javob)',
        o,
        c: [o.indexOf(opts[0]), o.indexOf(opts[1])].sort(),
        bloom: BLOOM.multi,
      };
    },
    tf: () => {
      if (pairs.length >= 3) {
        const p = pairs[Math.floor(r() * pairs.length)];
        const truth = r() < 0.5;
        const other = shuf(
          pairs.filter((x) => x !== p),
          r,
        )[0];
        const s = truth ? `${p.a} — ${p.b}.` : `${other.a} — ${p.b}.`;
        return {
          ty: 'tf',
          t: s,
          o: ['To‘g‘ri', 'Noto‘g‘ri'],
          c: [truth ? 0 : 1],
          e: truth ? '' : `${p.b} — bu ${p.a}.`,
          bloom: BLOOM.tf,
        };
      }
      return null;
    },
    open: () => {
      const p = pairs[Math.floor(r() * Math.max(1, pairs.length))];
      return p
        ? {
            ty: 'open',
            t: `${p.a} nima? Ta’rif bering va misol keltiring.`,
            a: p.b,
            bloom: BLOOM.open,
          }
        : null;
    },
    match: () => {
      if (pairs.length < 4) return null;
      const ps = shuf(pairs, r).slice(0, 4);
      return {
        ty: 'match',
        t: 'Atamalarni ta’riflari bilan moslang.',
        pairs: ps,
        bloom: BLOOM.match,
      };
    },
    order: () => {
      const seq = steps || SAMPLE_SEQUENCES[Math.floor(r() * SAMPLE_SEQUENCES.length)].steps;
      return {
        ty: 'order',
        t: 'To‘g‘ri tartibga keltiring: ' + shuf(seq, r).join(' · '),
        a: seq.join(' → '),
        bloom: BLOOM.order,
      };
    },
    blank: () => {
      for (const s of shuf(sents, r)) {
        const p = pairs.find((x) => x.a.length >= 3 && s.toLowerCase().includes(x.a.toLowerCase()));
        if (p) {
          const re = new RegExp(p.a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
          return { ty: 'blank', t: s.replace(re, '________'), a: p.a, bloom: BLOOM.blank };
        }
      }
      const q = bank.find(
        (x) =>
          x.e &&
          x.c.length === 1 &&
          x.e.toLowerCase().includes(x.o[x.c[0]].toLowerCase().slice(0, 12)) &&
          !used.has(norm(x.e)),
      );
      if (q?.e) {
        const ansText = q.o[q.c[0]];
        const re = new RegExp(ansText.slice(0, 40).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        if (re.test(q.e))
          return { ty: 'blank', t: q.e.replace(re, '________'), a: ansText, bloom: BLOOM.blank };
      }
      return null;
    },
    situation: () => situationQ(r),
    calc: () => calcQ(r),
    image: () => imageQ(r),
  };
  let guard = 0;
  for (let i = 0; out.length < n && guard < n * 12; i++, guard++) {
    const ty = types[i % types.length];
    push(gen[ty](Math.floor(i / types.length)));
  }
  if (out.length < n)
    warnings.push(`${n} ta o‘rniga ${out.length} ta savol tuzildi — manba yetarli emas.`);
  for (const q of out)
    if (q.o && q.c && q.c.length === 1) {
      const right = q.o[q.c[0]].length,
        others = q.o.filter((_, j) => j !== q.c![0]),
        avg = others.reduce((a, o) => a + o.length, 0) / Math.max(1, others.length);
      if (avg && right > avg * 1.8 && right > 25) {
        warnings.push('Ba’zi savollarda to‘g‘ri javob boshqalaridan ancha uzun — tahrirlang.');
        break;
      }
    }
  return { qs: out, warnings };
}

const gesc = (s: string) => s.replace(/([~=#{}:\\])/g, '\\$1');
/** Moodle GIFT formati. */
export function giftExport(qs: GenQ[]) {
  return qs
    .map((q, i) => {
      const head = `::Q${i + 1}:: `;
      if (
        (q.ty === 'single' || q.ty === 'calc' || q.ty === 'situation' || q.ty === 'image') &&
        q.o &&
        q.c
      )
        return (
          head +
          gesc(q.t) +
          ' {' +
          q.o.map((o, j) => (q.c!.includes(j) ? '=' : '~') + gesc(o)).join(' ') +
          '}'
        );
      if (q.ty === 'multi' && q.o && q.c) {
        const w = Math.round(100 / q.c.length);
        return (
          head +
          gesc(q.t) +
          ' {' +
          q.o.map((o, j) => (q.c!.includes(j) ? `~%${w}%` : '~%-100%') + gesc(o)).join(' ') +
          '}'
        );
      }
      if (q.ty === 'tf' && q.c) return head + gesc(q.t) + (q.c[0] === 0 ? ' {T}' : ' {F}');
      if (q.ty === 'match' && q.pairs)
        return (
          head +
          gesc(q.t) +
          ' {' +
          q.pairs.map((p) => '=' + gesc(p.a) + ' -> ' + gesc(p.b)).join(' ') +
          '}'
        );
      if (q.ty === 'blank' && q.a)
        return head + gesc(q.t).replace('________', '{=' + gesc(q.a) + '}');
      return head + gesc(q.t) + ' {}';
    })
    .join('\n\n');
}

/** Imtihon biletlari: har bankdan biletga `per[i]` ta savol; savollar teng ishlatiladi, murakkablik ilon tartibida
    taqsimlanadi (biletlar og'irligi teng bo'ladi), bitta biletda bir savol takrorlanmaydi. */
export function makeTickets(
  banks: { t: string; d: number }[][],
  n: number,
  per: number[],
  seed: number,
) {
  const r = rng(seed);
  const tickets: { t: string; d: number }[][] = Array.from({ length: n }, () => []);
  banks.forEach((bank, bi) => {
    const k = per[bi] || 0;
    if (!k || !bank.length) return;
    const need = n * k;
    const seq: { t: string; d: number }[] = [];
    while (seq.length < need) seq.push(...shuf(bank, r).sort((a, b) => b.d - a.d));
    let p = 0;
    for (let round = 0; round < k; round++)
      for (let j = 0; j < n; j++) {
        const ti = round % 2 === 0 ? j : n - 1 - j;
        let q = seq[p];
        // shu biletda bor bo'lsa — keyingisi bilan almashtiramiz
        for (
          let s = p + 1;
          s < seq.length && tickets[ti].some((x) => x.t === q.t) && bank.length > k;
          s++
        ) {
          [seq[p], seq[s]] = [seq[s], seq[p]];
          q = seq[p];
        }
        tickets[ti].push(q);
        p++;
      }
  });
  return tickets;
}
