import 'server-only';
import type { Actor } from '../../types';
import type { Task } from '../../admin/tasks';
import { query } from '../unistay/db';
import { financeRight, purchaseRow } from './core';
import { claimsView } from './review';
import { sumText } from './products';

/* ✅ «Bugungi ishlar» uchun moliyaviy ishlar. Faqat moliyaviy vakolati bor administratorga: boshqalarda ro'yxat bo'sh.
   Bitta xarid — bitta ish: xizmat buyurtmasi va kurs so'rovi bilan kaliti bir xil, shuning uchun ikki qator bo'lmaydi. */
type Draft = Omit<Task, 'v'>;
const DAY = 86400_000;
const late = (at: number, now: number) =>
  now - at > DAY ? `${Math.floor((now - at) / DAY)} kundan beri javob kutmoqda` : undefined;

export async function financeWork(a: Actor, now: number): Promise<Draft[]> {
  if (!(await financeRight(a))) return [];
  const [claims, refunds, extra] = await Promise.all([
    claimsView(a),
    query<{ id: string; amount: string; approved_at: Date; title: string; no: string }>(
      `select r.id, r.amount, r.approved_at, p.title, p.no from refunds r
         join purchases p on p.id = r.purchase_id where r.state = 'approved' order by r.approved_at limit 200`,
    ),
    query<Record<string, unknown>>(
      `select * from purchases where surplus_booked > held order by updated_at limit 200`,
    ),
  ]);
  return [
    ...claims.map((c): Draft => ({
      key: c.second
        ? 't:' + c.id
        : c.kind === 'service'
          ? 'o:' + c.product
          : `c:${c.product}:${c.buyer.id}`,
      section: 'payments',
      title: `${c.second ? 'Ikkinchi tushum' : 'To‘lov'}: ${c.title}`.slice(0, 160),
      detail: `${c.buyer.name} · ${sumText(c.amount)} · ${c.no}`,
      at: c.upd,
      status: c.state === 'question' ? 'Foydalanuvchi javobini kutmoqda' : 'Tekshirish kutmoqda',
      next: c.state === 'question' ? 'check' : 'approve',
      href: '#ishlar/tolov/' + c.id,
      assignable: true,
      ...(c.state === 'checking' ? { urgent: late(c.upd, now) } : {}),
    })),
    ...refunds.map((r): Draft => ({
      key: 'r:' + r.id,
      section: 'payments',
      title: `Pulni qaytarish: ${r.title}`.slice(0, 160),
      detail: `${r.no} · ${sumText(Number(r.amount))}`,
      at: r.approved_at.getTime(),
      status: 'Tasdiqlangan — bankda o‘tkazish kerak',
      next: 'check',
      href: '#admin/moliya/refunds',
      assignable: true,
      urgent: late(r.approved_at.getTime(), now),
    })),
    ...extra.map((x): Draft => {
      const p = purchaseRow(x);
      return {
        key: 'x:' + p.id,
        section: 'payments',
        title: `Ortiqcha tushum: ${p.title}`.slice(0, 160),
        detail: `${p.no} · ${sumText(p.surplus_booked - p.held)}`,
        at: p.updated_at.getTime(),
        status: 'Alohida ko‘rib chiqish kerak',
        next: 'check',
        href: '#admin/moliya/refunds',
        assignable: true,
      };
    }),
  ];
}
