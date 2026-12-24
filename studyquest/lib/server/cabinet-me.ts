import 'server-only';
import type { CabinetMe } from '../cabinet';
import type { Actor } from '../types';
import { check } from './auth';
import { query } from './unistay/db';

/* 🗂 Kabinet tepasidagi shaxsiy ma'lumot (faqat mustaqil rejim, faqat egasiga): ro'yxatdan o'tgan vaqti, logini,
   tasdiqlangan e-pochtasi va profil rasmi bor-yo'qligi. Rasmning o'zi — portrait.ts. */
export const PORTRAIT = 'portrait';

/** O'z profil rasmlari (odatda bitta), eng yangisi birinchi. */
export const portraitsOf = (a: Actor) =>
  query<{ id: string }>(
    `select id from files where owner_id = $1 and purpose = $2 and deleted_at is null
      order by created_at desc`,
    [a.id, PORTRAIT],
  );

export async function aboutMe(a: Actor): Promise<CabinetMe> {
  const [[u], [photo]] = await Promise.all([
    query<{ login: string | null; email: string | null; ok: boolean; created_at: Date }>(
      `select login, email, email_verified_at is not null as ok, created_at from users where id = $1`,
      [a.id],
    ),
    portraitsOf(a),
  ]);
  check(u, 404, 'Topilmadi.');
  return {
    since: new Date(u!.created_at).getTime(),
    ...(u!.login ? { login: u!.login } : {}),
    // tasdiqlanmagan manzil hisobniki emas — ko'rsatilmaydi
    ...(u!.email && u!.ok ? { email: u!.email } : {}),
    ...(photo ? { photo: photo.id } : {}),
  };
}
