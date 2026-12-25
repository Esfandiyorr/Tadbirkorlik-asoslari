-- 🛟 16.1-2/3: buyurtma bo'yicha yordam (murojaat, tuzatish, pul qaytarish so'rovi) va ulushni yechish.
-- Modullar: «order-care» va «earnings» (avval yopiq). Tayyor ish versiyalari va namunasi — buyurtma yozuvining o'zida.

-- asked — ochiq so'rovlarda bahsli turgan pul: qaytarilgan, qaytarishga band va bahsli summa olingan puldan oshmaydi
alter table purchases add column asked bigint not null default 0 check (asked >= 0);
alter table purchases drop constraint purchases_back;
alter table purchases add constraint purchases_back check (returned + held + asked <= received);

create table order_cases (
  id text primary key check (id ~ '^k_[A-Za-z0-9_-]{12,40}$'),
  -- pul olinmagan buyurtmada xarid bo'lmasligi mumkin
  purchase_id text references purchases (id),
  kind text not null check (kind in ('course', 'service')),
  product text not null check (length(product) between 1 and 200),
  title text not null check (length(title) between 1 and 200),
  user_id text not null references users (id),
  type text not null check (type in ('help', 'refund')),
  topic text not null check (topic ~ '^[a-z]{3,20}$'),
  body text not null check (length(body) between 3 and 1500),
  -- shu xariddagi bahsli summa: faqat shuncha ulushni yechish vaqtincha to'xtaydi
  amount bigint not null default 0 check (amount >= 0),
  state text not null default 'open' check (state in ('open', 'question', 'closed')),
  -- savol kimdan javob kutyapti
  waits text not null default '' check (waits in ('', 'buyer', 'exec')),
  outcome text check (outcome in ('refund', 'revise', 'answer', 'rejected', 'withdrawn')),
  -- qarorning ikkala tomonga ko'rinadigan izohi
  answer text not null default '' check (length(answer) <= 500),
  -- [{by: buyer | exec | admin, to?: buyer | exec, text, at}]
  thread jsonb not null default '[]'::jsonb,
  -- dalillar (yopiq fayllar): [{id, name, type, size}]
  files jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text references users (id),
  v integer not null default 0,
  check ((state = 'closed') = (outcome is not null)),
  check ((state = 'question') = (waits <> '')),
  check (type <> 'refund' or amount > 0),
  check (amount = 0 or purchase_id is not null),
  -- hech kim o'z murojaati bo'yicha qaror chiqarmaydi (o'zi qaytarib olishi — qaror emas)
  check (decided_by is null or decided_by <> user_id or outcome = 'withdrawn')
);
-- bitta buyurtmada bitta ochiq murojaat: ikki marta bosish ikkinchisini ochmaydi
create unique index order_cases_open_key on order_cases (user_id, kind, product)
  where state <> 'closed';
create index order_cases_queue_idx on order_cases (updated_at) where state <> 'closed';
create index order_cases_product_idx on order_cases (kind, product);
create index order_cases_purchase_idx on order_cases (purchase_id) where purchase_id is not null;
alter table refunds
  add constraint refunds_case_fk foreign key (case_id) references order_cases (id);

-- ulush o'tkaziladigan hisob: shifrlangan (sealed), ekranda va ro'yxatlarda faqat oxirgi raqamlari (hint)
create table payee_accounts (
  user_id text primary key references users (id) on delete cascade,
  sealed text not null check (length(sealed) between 10 and 2000),
  hint text not null check (length(hint) between 1 and 80),
  updated_at timestamptz not null default now(),
  v integer not null default 0
);

-- 💸 pul yechish: so'rov yuborilgan zahoti summa band (asked), rad etilsa bo'shaydi, o'tkazilgani bir marta yoziladi.
-- Bu yozuv ledger'ga xarajat bo'lib tushmaydi: ulush tushumdan allaqachon ajratilgan.
create table payouts (
  id text primary key check (id ~ '^w_[A-Za-z0-9_-]{12,40}$'),
  user_id text not null references users (id),
  amount bigint not null check (amount > 0),
  state text not null default 'asked' check (state in ('asked', 'paid', 'rejected', 'cancelled')),
  -- so'rov paytidagi hisob nusxasi: keyin o'zgartirilsa ham shu so'rov o'sha hisobga o'tkaziladi
  sealed text not null default '',
  hint text not null default '',
  reason text not null default '' check (length(reason) <= 500),
  op_ref text check (op_ref is null or length(op_ref) between 3 and 80),
  op_at timestamptz,
  asked_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text references users (id),
  v integer not null default 0,
  check ((state = 'paid') = (op_ref is not null and op_at is not null)),
  check (state <> 'rejected' or length(reason) >= 3),
  check (decided_by is null or decided_by <> user_id or state = 'cancelled')
);
create unique index payouts_open_key on payouts (user_id) where state = 'asked';
create unique index payouts_op_key on payouts (op_ref) where op_ref is not null;
create index payouts_user_idx on payouts (user_id, asked_at desc);

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke delete, truncate on order_cases, payouts from unistay_app;
  end if;
end
$$;
