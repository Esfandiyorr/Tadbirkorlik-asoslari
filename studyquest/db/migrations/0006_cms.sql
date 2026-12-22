-- 🧩 10.1–10.3: kontent boshqaruvi va dizaynlar.
-- cms_records — har yozuv alohida qator (nashr qilingan elementlar, qoralamalar, dizaynlar, rejalar, rasmlar
-- ro'yxati, sozlama va saytga beriladigan tayyor nashr). Rasm baytlari files jadvali va fayl omborida.
-- cms_history — o'zgarishlar tarixi: ilova faqat qo'shadi, o'zgartira yoki o'chira olmaydi.
create table cms_records (
  coll text not null check (coll in ('items', 'drafts', 'themes', 'plans', 'media', 'main')),
  id text not null check (length(id) between 1 and 300),
  data jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (coll, id)
);
-- takroriy rasmni topish va «qayerda ishlatilgan» so'rovlari uchun
create index cms_records_media_idx on cms_records ((data #>> '{value,media}')) where coll in ('items', 'drafts');

create table cms_history (
  seq bigint generated always as identity primary key,
  id text not null unique check (length(id) between 1 and 80),
  at timestamptz not null default now(),
  by_id text not null default '',
  by_name text not null default '',
  action text not null check (length(action) between 1 and 40),
  kind text not null check (length(kind) between 1 and 40),
  key text not null default '',
  page text not null default '',
  lang text not null default '',
  design text not null default '',
  rev integer not null default 0,
  old jsonb,
  new jsonb,
  note text not null default ''
);
create index cms_history_key_idx on cms_history (key, seq desc);
create index cms_history_page_idx on cms_history (page, seq desc);
create index cms_history_kind_idx on cms_history (kind, seq desc);
create index cms_history_rev_idx on cms_history (rev);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke update, delete, truncate on cms_history from unistay_app;
    revoke truncate on cms_records from unistay_app;
  end if;
end
$$;
