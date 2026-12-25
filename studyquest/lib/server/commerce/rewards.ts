import 'server-only';
import type { Db, Purchase } from './core';
import { friendPaid, friendRefunded } from './referral';

/* 🎁 Pul yozilgandan keyin taklif mukofotiga ta'siri. Shu tranzaksiyaning o'zida: xarid tasdiqlanmasa mukofot ham yo'q. */
export const onPaid = (c: Db, p: Purchase): Promise<void> => friendPaid(c, p);
export const onRefunded = (c: Db, p: Purchase, full: boolean): Promise<void> =>
  friendRefunded(c, p, full);
