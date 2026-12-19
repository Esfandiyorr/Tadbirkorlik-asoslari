-- UniStay mustaqil asosi: 2-versiya — akkauntlar va talaba maxfiyligi (03-topshiriq).
-- O'qituvchi guruhlari, bir martalik havolalar (taklif, tiklash, e-pochta), xodimlar uchun ikki bosqichli kirish,
-- sabab va mas'ul bilan tuzatishlar jurnali, hisobni o'chirish so'rovlari. Ruxsat jadvali: lib/unistay/permissions.ts.

-- Tasdiqlangan e-pochta: faqat shu manzilga parol tiklash xati yuboriladi.
alter table users
  add column email text check (email is null or (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200)),
  add column email_verified_at timestamptz;
create unique index users_email_key on users (email) where email is not null;

-- Seanslar: brauzerga ko'rsatiladigan alohida id (xesh emas), qurilma nomi, ikkinchi bosqich holati.
alter table sessions
  add column public_id uuid not null default gen_random_uuid(),
  add column device text not null default '' check (length(device) <= 80),
  add column mfa_pending boolean not null default false,
  add column mfa_at timestamptz;
create unique index sessions_public_id_key on sessions (public_id);

-- O'qituvchi (va boshqa xodim) qaysi guruhga biriktirilgan. Ruxsat har so'rovda shu jadvaldan olinadi:
-- biriktirish olib tashlansa yoki talaba guruhi o'zgarsa, eski ruxsat darhol tugaydi.
create table group_staff (
  group_id text not null check (length(group_id) between 1 and 140),
  user_id text not null references users (id) on delete cascade,
  created_by text,
  created_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_staff_user_idx on group_staff (user_id);

-- Bir martalik havolalar: invite — birinchi parol, reset — parolni tiklash, email — manzilni tasdiqlash.
-- Havoladagi tasodifiy kalitning faqat SHA-256 xeshi saqlanadi. Bir marta ishlatiladi, muddati cheklangan.
create table auth_tokens (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  kind text not null check (kind in ('invite', 'reset', 'email')),
  user_id text not null references users (id) on delete cascade,
  email text check (email is null or email = lower(email)),
  created_by text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  check (expires_at > created_at)
);
create index auth_tokens_user_idx on auth_tokens (user_id, kind) where used_at is null;

-- Ikki bosqichli kirish (TOTP, RFC 6238). Maxfiy kalit shifrlangan holda (AES-256-GCM, kalit — muhitda).
create table user_mfa (
  user_id text primary key references users (id) on delete cascade,
  secret_enc text not null,
  enabled_at timestamptz,
  -- qayta ishlatishga qarshi: oxirgi qabul qilingan 30 soniyalik qadam
  last_step bigint not null default 0,
  created_at timestamptz not null default now()
);
-- Zaxira kodlar (telefon yo'qolsa): faqat xeshi, har biri bir marta.
create table mfa_recovery_codes (
  user_id text not null references users (id) on delete cascade,
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  used_at timestamptz,
  primary key (user_id, code_hash)
);

-- Tuzatishlar jurnali: rol, guruh, baho va ball o'zgarishi — kim, qachon, nima uchun. Faqat qo'shiladi.
create table corrections (
  id bigint generated always as identity primary key,
  user_id text not null,
  field text not null check (field in ('role', 'group', 'score', 'points', 'status')),
  target text not null default '',
  old_value jsonb,
  new_value jsonb,
  reason text not null check (length(btrim(reason)) between 5 and 500),
  actor_id text not null,
  at timestamptz not null default now()
);
create index corrections_user_idx on corrections (user_id, at);

-- Hisobni o'chirish so'rovlari. Admin tasdiqlagach: shaxsiy ma'lumot o'chadi, baholar ismsiz qoladi.
create table deletion_requests (
  id bigint generated always as identity primary key,
  user_id text not null references users (id) on delete cascade,
  status text not null default 'open' check (status in ('open', 'cancelled', 'done', 'rejected')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text,
  note text check (note is null or length(note) <= 500)
);
create unique index deletion_requests_open_key on deletion_requests (user_id) where status = 'open';

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke update, delete, truncate on corrections from unistay_app;
  end if;
end
$$;
