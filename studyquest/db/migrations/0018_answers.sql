-- 🧭 19 (egasining qarori, 2026-12-26): foydalanuvchi hujjat yuklamaydi, savollarga javob beradi.
-- 1) Hujjat bilan tekshirish olib tashlandi. Modul hali hech qayerda yoqilmagan: bu ustunlarda ma'lumot yo'q.
drop index if exists passport_items_queue_idx;
alter table passport_items
  drop constraint passport_items_proof,
  drop constraint passport_items_checked,
  drop constraint passport_items_reason,
  drop constraint passport_items_self,
  drop column file,
  drop column state,
  drop column note,
  drop column sent_at,
  drop column checked_by,
  drop column checked_at;

-- 2) «Men haqimda» savollariga javoblar. Faqat egasi ko'radi: CV'ga, havolaga va xodimlar sahifasiga chiqmaydi.
create table passport_answers (
  user_id text primary key references users (id) on delete cascade,
  -- {savol kaliti: javob}; javob berilmagan savol yozilmaydi (lib/answers.ts)
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
