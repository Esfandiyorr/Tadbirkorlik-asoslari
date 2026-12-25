import 'server-only';
import type { Db, Purchase } from './core';

/* 🎁 Taklif mukofoti ulanish nuqtalari (16.1-6 da to'ldiriladi). */
export async function onPaid(_c: Db, _p: Purchase): Promise<void> {}
export async function onRefunded(_c: Db, _p: Purchase, _full: boolean): Promise<void> {}
