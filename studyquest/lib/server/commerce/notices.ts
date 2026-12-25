import 'server-only';
import type { Actor } from '../../types';
import { sendPush } from '../push';
import { later } from '../background';
import { query } from '../unistay/db';
import { rowsOf, type Db } from './core';

/* 🔔 Bildirishnoma navbati (notices). Qaror bilan bitta tranzaksiyada yoziladi: qaror saqlanmasa xabar ham yo'q,
   saqlansa — xabar yo'qolmaydi. key takrorlanmaydi, shuning uchun bitta qaror ikki marta xabar bermaydi. Saytdagi
   qo'ng'iroqchada darhol ko'rinadi, telefonga — keyin (flushNotices). Matnda ism, karta va chek ma'lumoti bo'lmaydi. */
export async function notice(
  c: Db,
  n: { key: string; to: string; title: string; body?: string; url: string },
) {
  await c.query(
    `insert into notices (key, user_id, title, body, url) values ($1, $2, $3, $4, $5)
     on conflict (key) do nothing`,
    [n.key.slice(0, 200), n.to, n.title.slice(0, 120), (n.body || '').slice(0, 300), n.url],
  );
}
/** Telefonga yuborish: har xabar bir marta (belgi yuborishdan oldin qo'yiladi). */
export async function flushNotices(limit = 50) {
  const rows = await query<{
    id: string;
    user_id: string;
    title: string;
    body: string;
    url: string;
  }>(
    `update notices n set pushed_at = now()
       from (select id from notices where pushed_at is null order by id for update skip locked limit $1) x
      where n.id = x.id
      returning n.id, n.user_id, n.title, n.body, n.url`,
    [limit],
  );
  for (const r of rows)
    await sendPush(
      { t: r.title, b: r.body, u: r.url, g: 'notice-' + r.id },
      (s) => s.uid === r.user_id,
    ).catch(() => {});
  return rows.length;
}
export const pushLater = () => later(() => flushNotices());

export type NoticeRow = { id: string; title: string; body: string; url: string; at: number };
export async function myNotices(a: Actor): Promise<{ list: NoticeRow[]; fresh: number }> {
  const rows = await query<{
    id: string;
    title: string;
    body: string;
    url: string;
    created_at: Date;
    read_at: Date | null;
  }>(
    `select id, title, body, url, created_at, read_at from notices
      where user_id = $1 and created_at > now() - interval '60 days' order by id desc limit 20`,
    [a.id],
  );
  return {
    list: rows.map((r) => ({
      id: String(r.id),
      title: r.title,
      body: r.body,
      url: r.url,
      at: new Date(r.created_at).getTime(),
    })),
    fresh: rows.filter((r) => !r.read_at).length,
  };
}
export const readNotices = (a: Actor) =>
  query('update notices set read_at = now() where user_id = $1 and read_at is null', [a.id]);

/** Moliyaviy vakolati bor administratorlar (navbatga yozish uchun). */
export const financePeople = async (c: Db, chiefs: string[]) => [
  ...new Set([
    ...chiefs,
    ...(await rowsOf<{ user_id: string }>(c, 'select user_id from finance_admins')).map(
      (r) => r.user_id,
    ),
  ]),
];
