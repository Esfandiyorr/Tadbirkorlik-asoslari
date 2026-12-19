-- UniStay mustaqil asosi: 4-versiya — eski (Firebase) akkaunt va ballarni nazorat bilan import qilish (05-topshiriq).
-- Tartib: eksport fayli → har manba alohida oraliq jadvalga → moslash (Student ID, tasdiqlangan eski ID, reyestr) →
-- administrator nizolarni hal qiladi → yozuvsiz sinov → parol + 2FA bilan tasdiq → kichik tranzaksiyalarda yozish
-- (uzilsa davom etadi) → kerak bo'lsa AYNAN shu partiya bekor qilinadi. Yangi tizimda keyin yozilgan natijalar
-- (point_events, attempts) hech qachon o'zgartirilmaydi. Kod: lib/server/unistay/legacy-import.ts.

-- Universitet reyestri: doimiy Student ID, rasmiy ism va guruh (administrator CSV bilan yuklaydi).
create table student_registry (
  student_id text primary key
    check (student_id = lower(student_id) and student_id ~ '^[a-z0-9][a-z0-9._-]{2,63}$'),
  full_name text not null check (length(btrim(full_name)) between 2 and 200),
  group_id text check (group_id is null or length(group_id) between 1 and 140),
  updated_at timestamptz not null default now()
);

-- Partiya: bitta yuklangan eksport fayli.
create table import_batches (
  id bigint generated always as identity primary key,
  file_sha256 text not null check (file_sha256 ~ '^[0-9a-f]{64}$'),
  file_size bigint not null check (file_size >= 0),
  origin text not null check (origin in ('firebase', 'demo', 'synthetic')),
  exported_at timestamptz,
  -- eksport paytida hamma manba to'liq o'qilganmi (04-02: sources)
  export_complete boolean not null,
  -- har manba: eksportdagi holat va oraliq jadvalga olingan yozuvlar soni hamda SHA-256
  sources jsonb not null default '{}'::jsonb,
  status text not null default 'staged'
    check (status in ('staged', 'applying', 'applied', 'rolling_back', 'rolled_back')),
  -- yozuvsiz sinov natijasi va uning izi; tasdiq aynan shu izga beriladi
  plan jsonb,
  plan_sha256 text check (plan_sha256 is null or plan_sha256 ~ '^[0-9a-f]{64}$'),
  planned_at timestamptz,
  approved_sha256 text check (approved_sha256 is null or approved_sha256 ~ '^[0-9a-f]{64}$'),
  approved_by text,
  approved_at timestamptz,
  -- yozilgandan keyingi solishtirish: guruh kesimida hisoblar, ball va fayl nazorat summasi
  report jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  rolled_back_by text,
  rolled_back_at timestamptz,
  error text check (error is null or length(error) <= 500)
);
-- bir faylni ikki marta yuklash yangi partiya yaratmaydi (bekor qilingani bundan mustasno)
create unique index import_batches_file_key on import_batches (file_sha256) where status <> 'rolled_back';

-- Yuklanayotgan fayl bo'laklari (brauzer faylni 4 MB lik qismlarda yuboradi). Yuklash tugagach o'chiriladi.
create table import_uploads (
  upload_id uuid not null,
  part integer not null check (part between 0 and 9999),
  data bytea not null,
  created_by text not null,
  created_at timestamptz not null default now(),
  primary key (upload_id, part)
);

-- Asl eksport: egasining OCHIQ kaliti (UNISTAY_BACKUP_PUBLIC_KEY, X25519) bilan shifrlangan, 1 MiB bo'laklarda.
-- Yopiq kalit serverda yo'q — ochish faqat egasida (scripts/unistay-import-open.mjs).
create table import_originals (
  batch_id bigint not null references import_batches (id) on delete cascade,
  part integer not null check (part >= 0),
  data bytea not null,
  primary key (batch_id, part)
);

-- Oraliq jadvallar: har manba alohida. record — eksportdagi yozuv (parol, PIN, token izlarisiz), sha256 — izi.
-- RTDB: students/<sid> (talaba yozuvi), site/examRuns/<foydalanuvchi> (yakuniy sinovlar), site/examCerts/<id>
-- (sertifikatlar). Talaba yozuvidan kirish bilan bog'liq maydonlar (pwSalt, pk, authVersion …) olinmaydi.
create table import_rtdb (
  batch_id bigint not null references import_batches (id) on delete cascade,
  section text not null check (section in ('students', 'examRuns', 'examCerts')),
  key text not null check (key ~ '^[A-Za-z0-9_-]{1,140}$'),
  record jsonb not null,
  -- faqat students: priv/<sid>/email — talaba o'zi yozgan, tasdiqlanmagan
  email text,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  primary key (batch_id, section, key)
);
create table import_fs_docs (
  batch_id bigint not null references import_batches (id) on delete cascade,
  collection text not null check (collection ~ '^[A-Za-z][A-Za-z0-9_]{0,63}$'),
  doc_id text not null check (length(doc_id) between 1 and 300),
  record jsonb not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  primary key (batch_id, collection, doc_id)
);
create table import_auth_accounts (
  batch_id bigint not null references import_batches (id) on delete cascade,
  uid text not null check (length(uid) between 1 and 128),
  record jsonb not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  primary key (batch_id, uid)
);
-- Talabaga tegishli fayllar (asl bazada base64): to'lov cheklari.
create table import_files (
  batch_id bigint not null references import_batches (id) on delete cascade,
  file_key text not null check (length(file_key) between 1 and 400),
  section text not null,
  -- fayl egasi: eski platformadagi foydalanuvchi id (legacy_<sid> yoki Google uid); bilinmasa — null
  actor text,
  content_type text not null,
  size integer not null check (size >= 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  data bytea not null,
  primary key (batch_id, file_key)
);

-- Moslash natijasi va administrator qarori: har eski foydalanuvchi (legacy_<sid> yoki Google uid) uchun bitta qator.
create table import_matches (
  batch_id bigint not null references import_batches (id) on delete cascade,
  actor text not null check (length(actor) between 1 and 140),
  outcome text not null check (outcome in ('linked', 'candidate', 'new', 'conflict', 'duplicate')),
  reasons text[] not null default '{}',
  -- nima asosida bog'landi: legacy_id (tasdiqlangan eski ID), email (tasdiqlangan pochta), registry (reyestr)
  evidence text check (evidence is null or evidence in ('legacy_id', 'email', 'registry')),
  target_user text,
  target_student_id text,
  -- [{ studentId, userId, name, group }]
  candidates jsonb not null default '[]'::jsonb,
  decision text check (decision is null or decision in ('link', 'create', 'skip')),
  decision_student_id text,
  decision_user text,
  decision_login text,
  decided_by text,
  decided_at timestamptz,
  applied_at timestamptz,
  applied_user text,
  primary key (batch_id, actor)
);

-- Partiya yozgan har narsa: aynan shu partiyani bekor qilish uchun. Faqat qo'shiladi.
create table import_writes (
  id bigint generated always as identity primary key,
  batch_id bigint not null references import_batches (id),
  actor text not null,
  kind text not null check (kind in ('user', 'identity', 'account', 'score', 'file')),
  ref text not null,
  created_at timestamptz not null default now()
);
create index import_writes_batch_idx on import_writes (batch_id, actor);

-- Eski tarix: hisobga bog'langan eski yozuv. total — eksportdagi umumiy ball (yo'q bo'lsa null, NOL EMAS);
-- u tarkibiy ballarga qo'shilmaydi, faqat solishtiriladi (total_check).
create table legacy_accounts (
  user_id text not null references users (id) on delete cascade,
  actor text not null unique,
  batch_id bigint not null references import_batches (id),
  group_id text,
  learner_type text,
  legacy_status text,
  registered_at timestamptz,
  total numeric(10, 1),
  total_check text not null check (total_check in ('match', 'mismatch', 'missing', 'none')),
  components numeric(10, 1) not null default 0,
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  imported_at timestamptz not null default now(),
  primary key (user_id, actor)
);

-- Eski ballar — turi bo'yicha alohida: akademik (mavzu bali), mashq (test urinishi, yakuniy sinov), XP,
-- qo'lda baho (o'qituvchi bahosi, topshiriq bali) va sertifikat. Bir xil topshiriq = kurs, mavzu, urinish, manba,
-- manba id si va baholash qoidasi; u bir marta yoziladi. value null — qiymat eksportda yo'q (nol emas).
create table legacy_scores (
  id bigint generated always as identity primary key,
  batch_id bigint not null references import_batches (id),
  user_id text not null references users (id) on delete cascade,
  kind text not null check (kind in ('academic', 'practice', 'xp', 'manual', 'certificate')),
  course_id text not null,
  topic text not null default '',
  attempt integer not null default 0 check (attempt >= 0),
  source text not null,
  source_id text not null,
  rule text not null,
  value numeric(10, 1),
  max numeric(10, 1),
  at timestamptz,
  data jsonb not null default '{}'::jsonb,
  unique (user_id, kind, course_id, topic, attempt, source, source_id, rule)
);
create index legacy_scores_user_idx on legacy_scores (user_id, kind);
create index legacy_scores_batch_idx on legacy_scores (batch_id);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke update, delete, truncate on import_writes from unistay_app;
  end if;
end
$$;
