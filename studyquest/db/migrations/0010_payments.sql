-- 💳 15: bitta xarid — bitta buyurtma raqami — bitta hisob (modul «finance»).
-- Pul hamma joyda eng kichik birlikda (tiyin, 1 so'm = 100) butun son. Bazaviy qoidalar:
--   • bitta bank yoki provayder operatsiyasi faqat bitta tushum bo'ladi (ledger_op_key);
--   • bitta odamda bitta mahsulot uchun bitta amaldagi xarid (purchases_active_key);
--   • qaytarilgan va qaytarish uchun band qilingan pul olingan puldan oshmaydi (purchases_back);
--   • ledger, decision_log va share_rules faqat qo'shiladi — ilova roli ularni o'zgartira ham, o'chira ham olmaydi.

create table finance_settings (
  id boolean primary key default true check (id),
  bank boolean not null default true,
  click boolean not null default false,
  payme boolean not null default false,
  -- muddatlar va boshqa sozlamalar (lib/commerce/settings.ts tekshiradi)
  data jsonb not null default '{}'::jsonb,
  v integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by text references users (id)
);
insert into finance_settings default values;

-- moliyaviy vakolat berilgan administratorlar (bosh administratorda doim bor)
create table finance_admins (
  user_id text primary key references users (id) on delete cascade,
  granted_by text references users (id),
  created_at timestamptz not null default now()
);

-- har qaror: kim, qachon, nima uchun; id — ichki yozuv raqami. Karta, chek, telefon yoki ism yozilmaydi.
create table decision_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id text references users (id),
  action text not null check (action ~ '^[a-z][a-z0-9_.]{1,63}$'),
  target text not null default '',
  reason text not null default '' check (length(reason) <= 500),
  data jsonb not null default '{}'::jsonb
);
create index decision_log_target_idx on decision_log (target, id);

-- pul qabul qilinadigan rekvizit: har o'zgarish — yangi qator, amalda faqat bittasi
create table pay_requisites (
  id bigint generated always as identity primary key,
  receiver text not null check (length(receiver) between 3 and 120),
  card text not null default '' check (card ~ '^([0-9]{16})?$'),
  account text not null default '' check (account ~ '^([0-9]{20})?$'),
  bank text not null default '' check (length(bank) <= 120),
  mfo text not null default '' check (mfo ~ '^([0-9]{5})?$'),
  inn text not null default '' check (inn ~ '^([0-9]{9}|[0-9]{14})?$'),
  note text not null default '' check (length(note) <= 300),
  created_by text references users (id),
  created_at timestamptz not null default now(),
  retired_at timestamptz,
  check (card <> '' or account <> '')
);
create unique index pay_requisites_active_key on pay_requisites ((true)) where retired_at is null;

-- ulush qoidalari: bps — sotuvchi (o'qituvchi yoki ijrochi) ulushi, 1% = 100; null — qoida olib tashlangan.
-- Har o'zgarish yangi qator; xaridga qaysi qator ishlagani yoziladi (purchases.rule_id).
create table share_rules (
  id bigint generated always as identity primary key,
  scope text not null check (scope in ('course', 'person', 'platform')),
  kind text not null check (kind in ('course', 'service')),
  ref text not null default '' check (length(ref) <= 140),
  bps integer check (bps between 0 and 10000),
  discount_by text not null default 'shared' check (discount_by in ('shared', 'platform', 'payee')),
  valid_from timestamptz not null default now(),
  reason text not null check (length(reason) between 3 and 500),
  created_by text references users (id),
  created_at timestamptz not null default now(),
  check ((scope = 'platform') = (ref = '')),
  check (scope <> 'course' or kind = 'course')
);
create index share_rules_ref_idx on share_rules (kind, scope, ref, valid_from desc, id desc);

create table purchases (
  id text primary key check (id ~ '^p_[A-Za-z0-9_-]{12,40}$'),
  -- odamga ko'rinadigan raqam (bank izohiga yoziladi)
  no text not null unique check (no ~ '^US-[0-9A-Z]{8}$'),
  user_id text not null references users (id),
  kind text not null check (kind in ('course', 'service')),
  product text not null check (length(product) between 1 and 200),
  -- hisobot va chegirma qoidalari uchun: kurs id si yoki xizmat turi
  item text not null default '' check (length(item) <= 80),
  title text not null check (length(title) between 1 and 200),
  currency text not null default 'UZS' check (currency = 'UZS'),
  -- qabul qilingan shartlar: asl narx, chegirma, to'lanadigan summa
  list_amount bigint not null check (list_amount > 0),
  discount bigint not null default 0 check (discount >= 0),
  amount bigint not null check (amount > 0),
  disc_kind text check (disc_kind in ('promo', 'bonus')),
  disc_ref text,
  -- sotuvchi va shu paytdagi ulush qoidasi; payee_full — to'liq to'langanda sotuvchiga tegadigan summa
  payee_id text references users (id),
  payee_kind text check (payee_kind in ('teacher', 'executor')),
  payee_bps integer not null default 0 check (payee_bps between 0 and 10000),
  payee_full bigint not null default 0 check (payee_full >= 0),
  discount_by text not null default 'shared' check (discount_by in ('shared', 'platform', 'payee')),
  rule_id bigint references share_rules (id),
  state text not null default 'open' check (state in ('open', 'paid', 'refunded', 'cancelled')),
  -- pul: jami kelgan, jami qaytarilgan, qaytarish uchun band; payee_booked va surplus_booked — hisobga yozilgani
  received bigint not null default 0 check (received >= 0),
  returned bigint not null default 0 check (returned >= 0),
  held bigint not null default 0 check (held >= 0),
  payee_booked bigint not null default 0 check (payee_booked >= 0),
  surplus_booked bigint not null default 0 check (surplus_booked >= 0),
  -- shu xarid bergan kirish huquqi (qo'lda berilgan va guruh imtiyozidan alohida)
  access boolean not null default false,
  -- narx (va chegirma) shu vaqtgacha saqlanadi; to'lov xabari kelsa qarorgacha saqlanadi
  price_until timestamptz not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0,
  constraint purchases_sum check (amount = list_amount - discount),
  constraint purchases_share check (payee_full <= amount),
  constraint purchases_back check (returned + held <= received),
  check ((payee_id is null) = (payee_kind is null)),
  check (payee_id is not null or payee_full = 0),
  check ((disc_kind is null) = (discount = 0))
);
-- faol (ochiq yoki to'langan) xarid bitta: takroriy bosish o'sha buyurtmani ochadi
create unique index purchases_active_key on purchases (user_id, kind, product)
  where state in ('open', 'paid');
create index purchases_product_idx on purchases (kind, product);
create index purchases_payee_idx on purchases (payee_id) where payee_id is not null;
create index purchases_access_idx on purchases (user_id, product) where access;

-- «To'lov qildim» xabari. payer — kartaning bankda ko'rinadigan egasi (boshqa odam bo'lishi mumkin).
create table pay_claims (
  id text primary key check (id ~ '^c_[A-Za-z0-9_-]{12,40}$'),
  purchase_id text not null references purchases (id),
  user_id text not null references users (id),
  payer text not null default '' check (length(payer) <= 120),
  amount bigint not null check (amount > 0),
  paid_at timestamptz not null,
  op_no text not null default '' check (length(op_no) <= 60),
  receipt text references files (id) on delete set null,
  state text not null default 'checking'
    check (state in ('checking', 'question', 'rejected', 'approved')),
  -- savol va javoblar: [{by: 'admin' | 'user', text, at}]
  thread jsonb not null default '[]'::jsonb,
  reason text not null default '' check (length(reason) <= 500),
  -- narx muddati o'tgach yuborilgan
  late boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text references users (id),
  v integer not null default 0
);
-- bitta xaridda bitta ochiq so'rov: takroriy bosish yangisini yaratmaydi
create unique index pay_claims_open_key on pay_claims (purchase_id)
  where state in ('checking', 'question');
create index pay_claims_queue_idx on pay_claims (updated_at) where state in ('checking', 'question');
create index pay_claims_user_idx on pay_claims (user_id);

create table refunds (
  id text primary key check (id ~ '^r_[A-Za-z0-9_-]{12,40}$'),
  purchase_id text not null references purchases (id),
  case_id text,
  amount bigint not null check (amount > 0),
  -- approved — «Qaytarish tasdiqlandi», done — «Pul qaytarildi» (bankda tekshirilgach)
  state text not null default 'approved' check (state in ('approved', 'done', 'cancelled')),
  reason text not null check (length(reason) between 3 and 500),
  -- to'liq bajarilgach shu xaridning kirish huquqi qoladimi
  keep_access boolean not null default false,
  approved_by text references users (id),
  approved_at timestamptz not null default now(),
  done_by text references users (id),
  done_at timestamptz,
  v integer not null default 0
);
create index refunds_purchase_idx on refunds (purchase_id);

-- 📒 umumiy hisob: faqat tasdiqlangan pul. Qaytarish va provayder haqi — manfiy qator, asl tushum o'zgarmaydi.
create table ledger (
  id bigint generated always as identity primary key,
  kind text not null
    check (kind in ('income', 'refund', 'adjust', 'fee', 'fee_back', 'expense')),
  method text not null check (method in ('bank', 'click', 'payme', 'system')),
  -- bank yoki provayderdagi takrorlanmas operatsiya raqami
  op_ref text check (op_ref is null or length(op_ref) between 3 and 80),
  op_at timestamptz not null,
  -- Toshkent vaqti bo'yicha kun
  day date generated always as ((op_at at time zone 'Asia/Tashkent')::date) stored,
  purchase_id text references purchases (id),
  claim_id text references pay_claims (id),
  refund_id text references refunds (id),
  payee_id text references users (id),
  payee_kind text,
  amount bigint not null,
  payee_share bigint not null default 0,
  platform_share bigint not null default 0,
  surplus bigint not null default 0,
  decision_id bigint references decision_log (id),
  note text not null default '' check (length(note) <= 300),
  created_at timestamptz not null default now(),
  constraint ledger_sum check (amount = payee_share + platform_share + surplus),
  constraint ledger_sign check (
    case kind
      when 'income' then amount > 0
      when 'fee_back' then amount > 0
      when 'adjust' then amount = 0
      else amount < 0
    end
  ),
  check (kind = 'adjust' or op_ref is not null),
  check (kind = 'expense' or purchase_id is not null)
);
create unique index ledger_op_key on ledger (kind, method, op_ref) where op_ref is not null;
create unique index ledger_refund_key on ledger (refund_id) where refund_id is not null;
create unique index ledger_claim_key on ledger (claim_id) where claim_id is not null;
create index ledger_day_idx on ledger (day);
create index ledger_purchase_idx on ledger (purchase_id);
create index ledger_payee_idx on ledger (payee_id) where payee_id is not null;

-- Click va Payme tranzaksiyalari (modullar «pay-click» va «pay-payme», shartnomagacha faqat mahalliy taqlid)
create table provider_tx (
  provider text not null check (provider in ('click', 'payme')),
  tx_id text not null check (length(tx_id) between 1 and 80),
  prepare_id bigint generated always as identity unique,
  purchase_id text not null references purchases (id),
  amount bigint not null check (amount > 0),
  state text not null check (state in ('created', 'performed', 'cancelled')),
  reason integer,
  provider_time bigint not null default 0,
  created_at timestamptz not null default now(),
  performed_at timestamptz,
  cancelled_at timestamptz,
  ledger_id bigint references ledger (id),
  primary key (provider, tx_id)
);
create index provider_tx_purchase_idx on provider_tx (purchase_id);

-- 🔔 bildirishnoma navbati: qaror bilan bitta tranzaksiyada yoziladi, telefonga keyin yuboriladi
create table notices (
  id bigint generated always as identity primary key,
  key text not null unique check (length(key) between 3 and 200),
  user_id text not null references users (id) on delete cascade,
  title text not null check (length(title) between 1 and 120),
  body text not null default '' check (length(body) <= 300),
  url text not null default '/' check (url ~ '^/[^/]?' and length(url) <= 300),
  created_at timestamptz not null default now(),
  pushed_at timestamptz,
  read_at timestamptz
);
create index notices_user_idx on notices (user_id, id desc);
create index notices_queue_idx on notices (id) where pushed_at is null;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke update, delete, truncate on ledger, decision_log, share_rules from unistay_app;
    revoke delete, truncate on purchases, pay_requisites, finance_settings from unistay_app;
    revoke insert on finance_settings from unistay_app;
  end if;
end
$$;
