-- UniStay mustaqil asosi: 1-versiya.
-- Asosiy o'quv yo'li (talaba → dars → test → natija) uchun jadvallar va noyoblik qoidalari.
-- Ilova qatori (row) `data` ustunida to'liq saqlanadi; alohida ustunlar — qidiruv, bog'lanish va noyoblik uchun.
-- Vaqt ustunlari timestamptz; ilova ichidagi millisekund qiymatlari `data` da o'zgarmay qoladi.

create table roles (
  code text primary key check (code ~ '^[a-z][a-z0-9_]{1,31}$'),
  title text not null,
  staff boolean not null default false,
  position integer not null unique
);

insert into roles (code, title, staff, position) values
  ('guest', 'Mehmon', false, 0),
  ('independent', 'Mustaqil foydalanuvchi', false, 1),
  ('student', 'Talaba', false, 2),
  ('teacher', 'O‘qituvchi', true, 3),
  ('mentor', 'Mentor', true, 4),
  ('executor', 'Ijrochi', true, 5),
  ('partner', 'Hamkor', false, 6),
  ('moderator', 'Moderator', true, 7),
  ('admin', 'Administrator', true, 8);

create table groups (
  id text primary key check (length(id) between 1 and 140),
  title text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table users (
  id text primary key check (length(id) between 1 and 140),
  -- kirish nomi (Student ID yoki e-pochta) — kichik harfda, takrorlanmaydi
  login text check (login is null or (login = lower(login) and length(login) between 3 and 120)),
  display_name text not null default '',
  role text not null default 'student' references roles (code),
  group_id text,
  learner_type text check (learner_type is null or learner_type in ('university', 'independent')),
  status text not null default 'active' check (status in ('active', 'blocked', 'deleted')),
  -- parol xeshi faqat shu ustunda; `data` ga hech qachon yozilmaydi
  password_hash text,
  password_changed_at timestamptz,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index users_login_key on users (login) where login is not null;
create index users_group_idx on users (group_id) where group_id is not null;
create index users_role_idx on users (role);

-- Tashqi hisob bog'lanishi: eski Firebase UID, eski talaba ID, keyinroq Google va boshqalar.
create table external_identities (
  id bigint generated always as identity primary key,
  user_id text not null references users (id) on delete cascade deferrable initially deferred,
  provider text not null check (provider ~ '^[a-z][a-z0-9_.-]{1,31}$'),
  subject text not null check (length(subject) between 1 and 200),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, subject),
  unique (user_id, provider)
);

create table lessons (
  id text primary key check (length(id) between 1 and 140),
  course_id text not null,
  module_id text,
  title text not null default '',
  position integer not null default 0,
  published boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create index lessons_course_idx on lessons (course_id, position);

create table enrollments (
  id text primary key,
  user_id text not null references users (id) on delete cascade deferrable initially deferred,
  course_id text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, course_id)
);

create table progress (
  id text primary key,
  user_id text not null references users (id) on delete cascade deferrable initially deferred,
  lesson_id text not null,
  course_id text,
  completed boolean not null default false,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create table attempts (
  id text primary key,
  user_id text not null references users (id) on delete cascade deferrable initially deferred,
  quiz_id text not null,
  course_id text,
  started_at timestamptz not null,
  submitted_at timestamptz,
  score integer check (score is null or score between 0 and 100),
  passed boolean,
  data jsonb not null default '{}'::jsonb
);
create index attempts_user_quiz_idx on attempts (user_id, quiz_id, started_at);

-- Ball hodisalari: bir talaba bir manba uchun bir turdagi ballni faqat bir marta oladi.
create table point_events (
  id text primary key,
  user_id text not null references users (id) on delete cascade deferrable initially deferred,
  course_id text,
  kind text not null check (kind ~ '^[a-z][a-z0-9_]{1,31}$'),
  target text not null,
  points integer not null check (points between 0 and 10000),
  created_at timestamptz not null default now(),
  data jsonb not null default '{}'::jsonb,
  unique (user_id, kind, target)
);
create index point_events_user_idx on point_events (user_id, created_at);

-- Kirish seanslari: brauzerdagi tasodifiy kalitning faqat SHA-256 xeshi saqlanadi.
create table sessions (
  id text primary key check (id ~ '^[0-9a-f]{64}$'),
  user_id text not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index sessions_user_idx on sessions (user_id) where revoked_at is null;

-- Audit: kim, qachon, qaysi amal, qaysi obyekt. Shaxsiy ma'lumot (ism, parol, telefon) yozilmaydi.
create table audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id text,
  action text not null check (action ~ '^[a-z][a-z0-9_.:-]{1,63}$'),
  target text,
  meta jsonb not null default '{}'::jsonb
);
create index audit_log_at_idx on audit_log (at);
create index audit_log_actor_idx on audit_log (actor_id, at) where actor_id is not null;

-- Hali alohida jadvali bo'lmagan modul yozuvlari (katalog, sozlamalar, yutuqlar...).
create table documents (
  collection text not null check (collection ~ '^[A-Za-z][A-Za-z0-9_]{0,63}$'),
  id text not null check (length(id) between 1 and 300),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (collection, id)
);

-- Navbat vazifalari (Vercel Cron o'rniga): ishchi jarayon FOR UPDATE SKIP LOCKED bilan oladi.
create table jobs (
  id bigint generated always as identity primary key,
  kind text not null check (kind ~ '^[a-z][a-z0-9_.:-]{1,63}$'),
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text unique,
  run_at timestamptz not null default now(),
  attempts integer not null default 0,
  max_attempts integer not null default 5 check (max_attempts between 1 and 50),
  locked_at timestamptz,
  locked_by text,
  done_at timestamptz,
  failed_at timestamptz,
  last_error text
);
create index jobs_due_idx on jobs (run_at) where done_at is null and failed_at is null;

-- Yopiq fayl omborining ro'yxati: fayl o'zi diskda (yoki obyekt omborida), bu yerda — egasi va nazorat summasi.
create table files (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{8,80}$'),
  owner_id text references users (id) on delete set null,
  purpose text not null check (purpose ~ '^[a-z][a-z0-9_-]{1,31}$'),
  content_type text not null,
  size bigint not null check (size >= 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index files_owner_idx on files (owner_id) where deleted_at is null;

-- Ilova roli (unistay_app): audit yozuvini faqat qo'shadi va o'qiydi; rollar ro'yxati va migratsiya jurnalini
-- faqat o'qiydi (ular migratsiya bilan o'zgaradi).
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke update, delete, truncate on audit_log from unistay_app;
    revoke insert, update, delete, truncate on roles from unistay_app;
    revoke insert, update, delete, truncate on schema_migrations from unistay_app;
  end if;
end
$$;
