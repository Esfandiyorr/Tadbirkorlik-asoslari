-- 📚 16: kursga yozilish — «foydalanuvchi va kurs» juftligi bo'yicha yagona; guruh so'rovi — butun sayt uchun bitta.
-- Avval course_members user_id bo'yicha yagona edi (faqat asosiy kurs). Mavjud qatnashuv va kutayotgan so'rovlar
-- saqlanadi, tasdiqlangan guruhi bor o'quvchilarga asosiy kurs yozuvi qo'shiladi (ular avval ham shu kursda edi).

-- Kutayotgan guruh so'rovi: odamda ko'pi bilan bitta. course_id — so'rov qaysi kurs ichida yuborilgani.
create table group_requests (
  user_id text primary key references users (id) on delete cascade,
  group_id text not null references groups (id) on update cascade on delete cascade,
  course_id text not null check (course_id ~ '^[A-Za-z0-9_-]{1,40}$'),
  requested_at timestamptz not null default now()
);
create index group_requests_group_idx on group_requests (group_id);
insert into group_requests (user_id, group_id, course_id, requested_at)
  select user_id, group_request, 'tad-asoslari', coalesce(requested_at, joined_at)
    from course_members where group_request is not null;

alter table course_members add column course_id text;
-- true — shu kursda o'z guruhi bilan o'qiydi (guruh tasdiqlangach jurnal va reytingda ko'rinadi);
-- false — «Guruhim yo'q»; null — hali tanlamagan (masalan, pullik kursni endigina sotib olgan)
alter table course_members add column with_group boolean;
update course_members set course_id = 'tad-asoslari', with_group = (group_request is not null);
insert into course_members (user_id, joined_at) select id, created_at from users
  where group_id is not null and status <> 'deleted'
  on conflict (user_id) do nothing;
update course_members m set course_id = 'tad-asoslari', with_group = true
  from users u where u.id = m.user_id and u.group_id is not null;
alter table course_members alter column course_id set not null;
alter table course_members add check (course_id ~ '^[A-Za-z0-9_-]{1,40}$');
alter table course_members drop constraint course_members_pkey;
alter table course_members add primary key (user_id, course_id);
alter table course_members drop column group_request;
alter table course_members drop column requested_at;
create index course_members_course_idx on course_members (course_id);

-- O'qituvchi kursi: tahrirdagi qoralama. Saytdagi (nashrdagi) nusxa alohida: qoralama o'zgarsa u buzilmaydi.
create table course_works (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{2,39}$'),
  -- muallif; hisobi o'chirilsa kurs qoladi (o'quvchilar va xaridorlar uchun)
  owner_id text references users (id) on delete set null,
  title text not null default '',
  -- draft — yozilmoqda, review — administrator ko'rmoqda, returned — izoh bilan qaytgan, approved — nashrga tayyor
  state text not null default 'draft' check (state in ('draft', 'review', 'returned', 'approved')),
  draft jsonb not null default '{}'::jsonb,
  -- ikki oynada tahrirlansa eski nusxa yangisini bosib ketmaydi
  rev integer not null default 1 check (rev > 0),
  live_version integer,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index course_works_owner_idx on course_works (owner_id, updated_at);

-- Ko'rib chiqishga yuborilgan har bir nusxa o'zgarmaydi: administrator aynan shuni ko'radi, tasdiqlaydi va chiqaradi.
create table course_versions (
  course_id text not null references course_works (id) on delete cascade,
  version integer not null check (version > 0),
  data jsonb not null,
  state text not null default 'review'
    check (state in ('review', 'withdrawn', 'returned', 'approved', 'live', 'replaced')),
  -- administrator izohi (qaytarganda) — muallif ko'radi
  note text not null default '',
  submitted_at timestamptz not null default now(),
  decided_by text references users (id) on delete set null,
  decided_at timestamptz,
  published_at timestamptz,
  primary key (course_id, version)
);
create unique index course_versions_live_key on course_versions (course_id) where state = 'live';
create unique index course_versions_open_key on course_versions (course_id)
  where state in ('review', 'approved');

-- Kurs fayllari (muqova, material, rasm, video). Fayl yopiq omborda; kim ochishi har so'rovda tekshiriladi.
create table course_files (
  id text primary key references files (id) on delete cascade,
  course_id text not null references course_works (id) on delete cascade,
  kind text not null check (kind in ('cover', 'file', 'video')),
  name text not null default '',
  created_at timestamptz not null default now()
);
create index course_files_course_idx on course_files (course_id, created_at);

-- Kursga baho va sharh: kursni o'qiyotgan odamdan bitta (keyin o'zgartirsa bo'ladi). Muallifga ism ko'rsatilmaydi.
create table course_reviews (
  course_id text not null check (course_id ~ '^[A-Za-z0-9_-]{1,40}$'),
  user_id text not null references users (id) on delete cascade,
  stars integer not null check (stars between 1 and 5),
  body text not null default '' check (length(body) <= 600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (course_id, user_id)
);
