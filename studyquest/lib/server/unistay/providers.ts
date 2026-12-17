import 'server-only';
import { ModuleDisabled } from './mode';

/* 🔌 To'lov va sun'iy intellekt — aniq interfeys ortida. 02-bosqichda ikkalasi ham O'CHIRILGAN: hech qanday
   tashqi xizmatga so'rov yuborilmaydi, kalit talab qilinmaydi. Haqiqiy provayder (Click/Payme yoki AI xizmati)
   keyingi topshiriqlarda shu interfeysning yangi amaliyoti sifatida, foydalanuvchi tasdig'idan keyin ulanadi.
   Majburiy o'qish hech qachon to'lovga bog'lanmaydi. */

export type Money = { amount: number; currency: 'UZS' };
export interface PaymentProvider {
  readonly name: string;
  readonly enabled: boolean;
  createInvoice(input: { orderId: string; userId: string; total: Money }): Promise<{ url: string }>;
  verifyCallback(headers: Headers, body: string): Promise<{ orderId: string; paid: boolean }>;
}
export interface AiProvider {
  readonly name: string;
  readonly enabled: boolean;
  /** faqat yordamchi matn — baho qo'ymaydi va talaba o'rniga ish yozmaydi */
  complete(input: { purpose: string; prompt: string; userId: string }): Promise<{ text: string }>;
}

const off = (module: string) => () => Promise.reject(new ModuleDisabled(module));

export const disabledPayments: PaymentProvider = {
  name: 'disabled',
  enabled: false,
  createInvoice: off('payments'),
  verifyCallback: off('payments'),
};
export const disabledAi: AiProvider = {
  name: 'disabled',
  enabled: false,
  complete: off('ai'),
};

export const payments = (): PaymentProvider => disabledPayments;
export const ai = (): AiProvider => disabledAi;
