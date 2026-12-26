import 'server-only';
import { moduleOff } from '../admin/gate';
import { standalone } from '../unistay/mode';

/* 💳 15–16.1 bo'limlari faqat mustaqil (PostgreSQL) rejimda ishlaydi va avval yopiq turadi. */
export const commerceOn = (code: string) => standalone() && !moduleOff(code);
export const financeOn = () => commerceOn('finance');
/** Chegirmalar to'lovsiz ishlamaydi. */
export const promoOn = () => financeOn() && commerceOn('promo-codes');
export const referralOn = () => financeOn() && commerceOn('referral');
/** Shu bo'limlardan bittasi yoqiq bo'lsa — qo'ng'iroqcha ularning xabarlarini ham ko'rsatadi. */
export const COMMERCE = [
  'finance',
  'order-care',
  'earnings',
  'promo-codes',
  'referral',
  'teacher-courses',
  'teacher-apply',
  'grant-ai',
  'passport',
] as const;
export const noticesOn = () => COMMERCE.some(commerceOn);
