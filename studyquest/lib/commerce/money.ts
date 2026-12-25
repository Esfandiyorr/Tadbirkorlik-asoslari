/* 💰 Pul hisobi (15, 16.1): hamma summa tiyinda (1 so'm = 100), butun son. Foiz — bps (1% = 100, 100% = 10000).
   Ulush yig'indisi har doim asosga teng: sotuvchi ulushi pastga yaxlitlanadi, qolgani platformaga. Qisman to'lov va
   qaytarishda har qator «shu paytgacha bo'lishi kerak bo'lgan ulush»ning farqi — yaxlitlash xatosi yig'ilib qolmaydi. */
export const TIYIN = 100;
export const BPS = 10000;
/** Bitta to'lov chegarasi: 1 000 so'm … 1 milliard so'm. */
export const SUM_MIN = 1000;
export const SUM_MAX = 1_000_000_000;

export const toTiyin = (sum: number) => Math.round(sum * TIYIN);
export const toSum = (t: number) => t / TIYIN;

const groups = (n: string) => n.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
/** 8000050 → «80 000,50 so‘m»; tiyin bo'lmasa — «80 000 so‘m». */
export function money(t: number, lang = 'uz') {
  const abs = Math.abs(Math.round(t));
  const whole = groups(String(Math.floor(abs / TIYIN))),
    part = abs % TIYIN;
  return (
    (t < 0 ? '−' : '') +
    whole +
    (part ? ',' + String(part).padStart(2, '0') : '') +
    (lang === 'ru' ? ' сум' : lang === 'en' ? ' UZS' : ' so‘m')
  );
}
/** Katta sonlarda ham aniq: ⌊a·b/c⌋. */
export const mulDiv = (a: number, b: number, c: number) =>
  Number((BigInt(a) * BigInt(b)) / BigInt(c));

export const DISCOUNT_BY = ['shared', 'platform', 'payee'] as const;
/** Chegirmani kim ko'taradi: ikkalasi (chegirmadan keyingi summa bo'linadi), platforma yoki sotuvchi. */
export type DiscountBy = (typeof DISCOUNT_BY)[number];

/** To'liq to'langanda sotuvchiga tegadigan summa. */
export function payeeFull(list: number, amount: number, bps: number, by: DiscountBy = 'shared') {
  const ofList = mulDiv(list, bps, BPS);
  if (by === 'platform') return Math.min(amount, ofList);
  if (by === 'payee') return Math.min(amount, Math.max(0, ofList - (list - amount)));
  return mulDiv(amount, bps, BPS);
}
export type Split = { payee: number; platform: number; surplus: number };
/** Shu paytgacha hisobda turgan sof pul (kelgan − qaytarilgan) qanday bo'linadi. */
export function splitNet(net: number, p: { amount: number; payeeFull: number }): Split {
  const counted = Math.min(Math.max(net, 0), p.amount);
  const payee = mulDiv(counted, p.payeeFull, p.amount);
  return { payee, platform: counted - payee, surplus: Math.max(0, net - counted) };
}
/** Foizli chegirma: pastga yaxlitlanadi, to'lanadigan summa butun so'm bo'lib qoladi. */
export function percentOff(list: number, percent: number) {
  const off = mulDiv(list, Math.round(percent * 100), BPS);
  return off - (off % TIYIN);
}
/** «20%» / «12,5%». */
export const bpsText = (bps: number) => String(bps / 100).replace('.', ',') + '%';
