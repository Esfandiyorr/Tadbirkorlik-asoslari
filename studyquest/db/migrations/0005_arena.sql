-- UniStay mustaqil asosi: 5-versiya — Arena «Jonli test» xonalari (09-topshiriq).
-- Turlari: klassik, Jamoaviy poyga, Brendni top. Hamma qaror serverda: vaqt, ball, jamoalar. Har bir javob —
-- alohida qator (foydalanuvchi + xona + savol bo'yicha bittadan ortiq bo'lmaydi), shuning uchun ikki qurilmadan yoki
-- qayta yuborilgan javob ikki marta hisoblanmaydi. Arena bali (arena_points) XP va rasmiy bahodan alohida.
-- Shaxsiy ma'lumot: ichki foydalanuvchi id si va o'yindagi taxallus; telefon, e-pochta yozilmaydi.
-- Kod: lib/server/arena/pg-store.ts.

create table arena_rooms (
  id text primary key check (id ~ '^r[a-f0-9]{16}$'),
  -- vaqtinchalik kod: faqat ochiq xonalar orasida noyob (pastdagi indeks), xona tugagach bo'shaydi
  code text not null check (code ~ '^[1-9][0-9]{5}$'),
  owner_id text not null check (length(owner_id) between 1 and 200),
  -- xodim ochgan xona — Arena bali beriladi; talaba ochgan xona — faqat xona ichidagi natija
  official boolean not null,
  status text not null check (status in ('lobby', 'question', 'done', 'closed')),
  -- sozlamalar, savollar (to'g'ri javob bilan — faqat serverda), jamoalar, raundlar
  data jsonb not null,
  v integer not null default 0 check (v >= 0),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz
);
create unique index arena_rooms_live_code on arena_rooms (code) where status in ('lobby', 'question');
create index arena_rooms_owner_idx on arena_rooms (owner_id, created_at desc);

create table arena_players (
  room_id text not null references arena_rooms (id) on delete cascade,
  user_id text not null check (length(user_id) between 1 and 200),
  nick text not null check (length(nick) between 1 and 40),
  -- server uchun: guruh (yopiq xona va «Xatolarim daftari» uchun) va rol; mijozga chiqmaydi
  class_id text not null default '',
  role text not null default 'student',
  joined_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  primary key (room_id, user_id)
);
create index arena_players_user_idx on arena_players (user_id, joined_at desc);

create table arena_answers (
  room_id text not null references arena_rooms (id) on delete cascade,
  user_id text not null,
  qi smallint not null check (qi between 0 and 99),
  choice smallint not null check (choice between 0 and 9),
  ok boolean not null,
  points integer not null check (points between 0 and 1000),
  -- savol ochilgandan javob serverga yetguncha (ms)
  ms integer not null check (ms >= 0),
  at timestamptz not null default now(),
  primary key (room_id, user_id, qi)
);

-- Arena bali: har xona uchun bir marta (yakunlash qayta bosilsa ham ikki marta yozilmaydi)
create table arena_points (
  user_id text not null,
  room_id text not null references arena_rooms (id) on delete cascade,
  points integer not null check (points >= 0),
  at timestamptz not null default now(),
  primary key (user_id, room_id)
);

-- O'qituvchi (yoki talaba) o'zi tuzgan savollar to'plami
create table arena_sets (
  owner_id text not null,
  id text not null check (id ~ '^s[a-f0-9]{12}$'),
  title text not null check (length(title) between 1 and 120),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (owner_id, id)
);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    -- berilgan ball o'zgartirilmaydi va o'chirilmaydi (xona o'chirilsa — birga)
    revoke update, truncate on arena_points from unistay_app;
    revoke update, truncate on arena_answers from unistay_app;
  end if;
end
$$;
