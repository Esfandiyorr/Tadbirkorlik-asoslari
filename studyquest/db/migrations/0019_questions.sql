-- 🧭 19 (egasining qarori, 2026-12-26): savollarni administrator boshqaradi va javoblarni o'qiydi.
-- 1) Savollar tartibi, ko'rinishi va administrator qo'shgan savollar. Tayyor savollar matni kodda (lib/answers.ts):
--    ular uchun faqat o'rni va ko'rinishi yoziladi, own bo'sh turadi.
create table passport_questions (
  id text primary key check (id ~ '^([a-z]{2,20}|q_[A-Za-z0-9_-]{8,40})$'),
  pos integer not null,
  shown boolean not null default true,
  -- {kind: one|many|text, max, other, title: {uz,en,ru}, hint, options: [{id, uz, en, ru, off}]}
  own jsonb check (own is null or jsonb_typeof(own) = 'object'),
  v integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint passport_questions_own check ((own is null) = (id !~ '^q_'))
);

-- 2) «Boshqa, o'zim yozaman» matni va rozilik. Administrator faqat rozilik berilgan javoblarni o'qiydi: rozilik
--    so'ralmasdan oldin yozilgani (bo'lsa) egasi rozi bo'lguncha unga ko'rinmaydi.
alter table passport_answers
  add column texts jsonb not null default '{}'::jsonb,
  add column consent_at timestamptz,
  add constraint passport_answers_texts check (jsonb_typeof(texts) = 'object');
create index passport_answers_agreed_idx on passport_answers (updated_at desc) where consent_at is not null;
