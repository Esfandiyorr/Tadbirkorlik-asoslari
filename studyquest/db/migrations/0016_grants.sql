-- 🌍 17: Grantlar katalogi (modul «grant-ai», avval yopiq).
-- Har yozuvning ikki nusxasi bor: data — xodimlar ishlayotgan nusxa, pub — saytda ko'rinayotgan, tekshirilgan nusxa.
-- Tahrir ommaga darhol chiqmaydi: qoralama → manba tekshiruvi → nashr. Noma'lum sana taxmin qilinmaydi: data ichida
-- «unknown» bo'lib turadi, deadline_at esa bo'sh qoladi.
create table grants (
  id text primary key check (id ~ '^g_[A-Za-z0-9_-]{12,40}$'),
  data jsonb not null,
  -- ishchi nusxa bosqichi: done — nashr qilingan nusxa bilan bir xil
  stage text not null default 'draft' check (stage in ('draft', 'review', 'checked', 'done')),
  -- namuna: hech qachon ommaga chiqmaydi
  sample boolean not null default false,
  -- tekshiruvchi qaytargan sabab (kirituvchiga)
  note text not null default '' check (length(note) <= 500),
  created_by text references users (id),
  edited_by text references users (id),
  edited_at timestamptz not null default now(),
  checked_by text references users (id),
  checked_at timestamptz,
  -- administrator o'zi kiritgan yozuvni o'zi tekshirgan (alohida tasdiq bilan)
  self_checked boolean not null default false,
  -- saytdagi nusxa
  place text not null default 'none' check (place in ('none', 'live', 'recheck', 'hidden', 'archive')),
  pub jsonb,
  rev integer not null default 0 check (rev >= 0),
  pub_by text references users (id),
  pub_at timestamptz,
  -- saytdagi nusxaning manbasi oxirgi marta qachon ochib ko'rilgan
  pub_checked_at timestamptz,
  -- qabul tugaydigan aniq payt; null — doimiy qabul yoki sana noma'lum
  deadline_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0,
  constraint grants_sample check (not (sample and pub is not null)),
  constraint grants_place check ((place = 'none') = (pub is null)),
  -- manbasi tekshirilmagan yozuv nashrga tayyor bo'la olmaydi
  constraint grants_checked check (
    (stage in ('checked', 'done')) = (checked_at is not null and checked_by is not null)),
  constraint grants_self check (stage not in ('checked', 'done') or checked_by <> edited_by or self_checked),
  constraint grants_pub check (pub is null or (pub_at is not null and pub_checked_at is not null and rev > 0))
);
create index grants_live_idx on grants (deadline_at) where place = 'live';
create index grants_work_idx on grants (updated_at desc);

-- 🔖 foydalanuvchi saqlagan imkoniyat: hujjatlar belgisi, shaxsiy qoralama va eslatma. Faqat egasi ko'radi.
create table grant_saves (
  user_id text not null references users (id) on delete cascade,
  grant_id text not null references grants (id) on delete cascade,
  -- {have: [hujjat kaliti], own: [{id, title, done}], draft: matn, answers: {shart: true | false}}
  data jsonb not null default '{}'::jsonb,
  -- muddatdan necha kun oldin eslatilsin; bo'sh — eslatma yo'q
  remind integer[] not null default '{}' check (remind <@ array[1, 3, 7, 14, 30]),
  remind_at timestamptz,
  -- «O'zim yubordim» belgisi: sayt arizani yubormaydi va tekshirmaydi
  sent_on date,
  -- foydalanuvchi ko'rgan nashr raqami: farq bo'lsa «e'lon yangilandi» deyiladi
  seen_rev integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0,
  primary key (user_id, grant_id)
);
create index grant_saves_grant_idx on grant_saves (grant_id);

-- 🧭 moslashtirish uchun ma'lumot: faqat rozilik bilan va faqat to'rt narsa — bosqich, yo'nalish, GPA, til.
-- Rozilik qaytarib olinsa qator o'chiriladi.
create table grant_profiles (
  user_id text primary key references users (id) on delete cascade,
  data jsonb not null,
  consent_at timestamptz not null,
  updated_at timestamptz not null default now(),
  v integer not null default 0
);
