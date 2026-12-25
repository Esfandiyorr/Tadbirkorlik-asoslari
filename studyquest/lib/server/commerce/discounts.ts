import 'server-only';
import type { Actor } from '../../types';
import type { PayStatus } from '../../commerce/types';
import type { Product } from './products';
import type { Db, Purchase } from './core';

/* 🏷 Chegirma ulanish nuqtalari (promokod va shaxsiy bonus — 16.1-4/6 da to'ldiriladi). */
export type Discount = { kind: 'promo' | 'bonus'; ref: string; off: number };
export type DiscountPick = { code?: string; bonus?: string };

export async function reserveDiscount(
  _c: Db,
  _a: Actor,
  _p: Product,
  _purchase: string,
  _list: number,
  _pick: DiscountPick,
  _until: Date,
): Promise<Discount | null> {
  return null;
}
export async function releaseDiscount(_c: Db, _purchase: string): Promise<void> {}
export async function settleDiscount(_c: Db, _p: Purchase, _honor: boolean): Promise<void> {}
export async function discountInfo(_a: Actor, _kind: string): Promise<Partial<PayStatus>> {
  return {};
}
export async function discountLabel(_p: Purchase): Promise<string> {
  return '';
}
