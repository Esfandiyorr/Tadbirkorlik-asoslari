import 'server-only';
import { moduleOff } from '../../admin/gate';

/* 🔌 Click va Payme: har biri alohida ulanish, ikkalasi umumiy hisobga (book.ts) yozadi. Uchta shart birga bo'lgandagina
   ishlaydi: modul (UNISTAY_MODULES=+pay-click yoki +pay-payme), serverdagi maxfiy kalit va administrator yoqqan
   tugma. Shartnomagacha hammasi yopiq, faqat mahalliy taqlid bilan sinaladi (scripts/pay-simulator.mjs). */
export type Provider = 'click' | 'payme';
export const clickKeys = () => ({
  service: process.env.UNISTAY_CLICK_SERVICE_ID || '',
  merchant: process.env.UNISTAY_CLICK_MERCHANT_ID || '',
  secret: process.env.UNISTAY_CLICK_SECRET || '',
});
export const paymeKeys = () => ({
  merchant: process.env.UNISTAY_PAYME_MERCHANT_ID || '',
  key: process.env.UNISTAY_PAYME_KEY || '',
});
export function providersReady(p: Provider) {
  if (moduleOff('pay-' + p)) return false;
  if (p === 'click') {
    const k = clickKeys();
    return !!(k.service && k.merchant && k.secret);
  }
  const k = paymeKeys();
  return !!(k.merchant && k.key);
}
/** To'lov sahifasiga havola: faqat rasmiy manzil, ichida summa va buyurtma raqami — shaxsiy ma'lumot yo'q. */
export function checkoutUrl(p: Provider, no: string, amount: number, back: string) {
  if (p === 'click') {
    const k = clickKeys();
    const q = new URLSearchParams({
      service_id: k.service,
      merchant_id: k.merchant,
      amount: (amount / 100).toFixed(2),
      transaction_param: no,
      return_url: back,
    });
    return 'https://my.click.uz/services/pay?' + q;
  }
  const line = `m=${paymeKeys().merchant};ac.order=${no};a=${amount};c=${back}`;
  return 'https://checkout.paycom.uz/' + Buffer.from(line).toString('base64');
}
