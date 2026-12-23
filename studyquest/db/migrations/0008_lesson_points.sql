-- 🏅 Mustaqil rejim: taqdimotli darslar bali (mavzu = 100: slaydlar 30, faol vaqt 20, test 50).
-- Qoida avvalgidek — dars dvigateli (rt-engine.js) o'zgarmagan; ballni server o'zi qayta hisoblaydi
-- (lib/unistay/lesson-score.ts, lib/server/unistay/lesson-points.ts).
-- data — mavzu yozuvi: sl (ko'rilgan slaydlar), ac (to'g'ri javoblar), nw, tm (qurilma → soniya), qa (urinishlar),
-- qx/fx (o'qituvchi bergan qo'shimcha urinish), f (birinchi ochilgan vaqt).
create table lesson_points (
  user_id text not null references users (id) on delete cascade deferrable initially deferred,
  lesson_id text not null check (lesson_id ~ '^m([1-9]|1[0-5])$'),
  data jsonb not null default '{}'::jsonb,
  points numeric(4, 1) not null default 0 check (points between 0 and 100),
  -- o'qituvchining amaliy bahosi (1–5, har biri +2 ball)
  manual smallint not null default 0 check (manual between 0 and 5),
  -- faol vaqt hisobining oxirgi nuqtasi: vaqt bali haqiqiy o'tgan vaqtdan tez o'smaydi
  seen_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);
-- kunlik va haftalik reyting: shu kuni (Toshkent vaqti) qo'shilgan ball
create table lesson_point_days (
  user_id text not null references users (id) on delete cascade deferrable initially deferred,
  day date not null,
  points numeric(6, 1) not null default 0,
  primary key (user_id, day)
);
create index lesson_point_days_day_idx on lesson_point_days (day);
