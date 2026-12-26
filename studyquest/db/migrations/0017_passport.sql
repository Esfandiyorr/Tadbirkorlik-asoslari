-- 🪪 19: yutuqlar pasporti, CV va ulashish havolasi (modul «passport», avval yopiq).
-- Ball, sertifikat, yakunlangan kurs va yutuq bu yerga ko'chirilmaydi: ular har safar o'z joyidan o'qiladi. Shu
-- jadvallarda faqat odamning o'zi yozgani, CV tanlovlari va bitta ulashish havolasi turadi.
create table passports (
  user_id text primary key references users (id) on delete cascade,
  -- {name, headline, about, phone, email, place, link}
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  v integer not null default 0
);

create table passport_items (
  id text primary key check (id ~ '^pi_[A-Za-z0-9_-]{12,40}$'),
  user_id text not null references users (id) on delete cascade,
  kind text not null
    check (kind in ('study', 'job', 'project', 'volunteer', 'skill', 'language', 'document')),
  -- {title, org, from, to, now, text, link, level}
  data jsonb not null,
  -- {id, name, type, size}: yopiq fayllar ombori (files, purpose = 'passport'); egasi va tekshiruvchidan boshqaga berilmaydi
  file jsonb,
  -- own — o'zi kiritgan, sent — tekshirilmoqda, ok — xodim hujjati bilan solishtirgan, back — qaytarilgan
  state text not null default 'own' check (state in ('own', 'sent', 'ok', 'back')),
  note text not null default '' check (length(note) <= 500),
  sent_at timestamptz,
  checked_by text references users (id),
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0,
  -- hujjatsiz yozuv tekshiruvga tushmaydi; tasdiqdan keyin egasi faylni o'chirib tashlashi mumkin
  constraint passport_items_proof check (state <> 'sent' or (file is not null and sent_at is not null)),
  constraint passport_items_checked check (
    (state in ('ok', 'back')) = (checked_by is not null and checked_at is not null)),
  constraint passport_items_reason check (state <> 'back' or length(note) >= 5),
  -- hech kim o'z yozuvini tasdiqlamaydi
  constraint passport_items_self check (checked_by is null or checked_by <> user_id)
);
create index passport_items_user_idx on passport_items (user_id, created_at);
create index passport_items_queue_idx on passport_items (sent_at) where state = 'sent';

-- CV qoralamasi: faqat tanlov (maqsad, til, bo'limlar tartibi, yozuv belgilari). PDF saqlanmaydi.
create table passport_cvs (
  id text primary key check (id ~ '^cv_[A-Za-z0-9_-]{12,40}$'),
  user_id text not null references users (id) on delete cascade,
  title text not null check (length(title) between 1 and 80),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0
);
create index passport_cvs_user_idx on passport_cvs (user_id, created_at);

-- 🔗 ulashish havolasi. Kalitning o'zi bazada ochiq turmaydi: qidirish uchun xeshi, egasiga qayta ko'rsatish uchun
-- shifrlangani. Yopilganda shifrlangani ham o'chadi — yopilgan havolani hech kim tiklay olmaydi.
create table passport_links (
  id text primary key check (id ~ '^pl_[A-Za-z0-9_-]{12,40}$'),
  user_id text not null references users (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  token_box text,
  -- {contact, headline, sections}: ko'rinadigan yozuvlar ro'yxati; ro'yxatda yo'q narsa chiqmaydi
  data jsonb not null,
  expires_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0,
  constraint passport_links_closed check ((closed_at is null) = (token_box is not null))
);
-- bir odamda bitta ochiq havola: «Yangilash» eskisini shu zahoti yopadi
create unique index passport_links_open_key on passport_links (user_id) where closed_at is null;
