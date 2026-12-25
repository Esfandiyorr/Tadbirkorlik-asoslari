-- 🏷 16.1-4: promokodlar (modul «promo-codes») va 🎁 16.1-6: do'stni taklif qilish (modul «referral»).
-- Bazaviy qoidalar:
--   • limitdagi har joy raqamli: bitta joyni ikki xaridor ololmaydi (promo_uses_slot_key);
--   • bitta odam o'z chegarasidan ortiq ishlatmaydi (promo_uses_nth_key), bitta xaridda bitta promokod;
--   • yangi hisob faqat bitta taklifga bog'lanadi (referrals — birlamchi kalit friend_id);
--   • bitta do'stning xaridi uchun bitta mukofot (bonuses.friend_id va bonuses.source takrorlanmaydi).
-- Do'stning ismi, to'lovi va xaridi taklif qilgan odamga berilmaydi — bu jadvallarda ism ham, summa ham yo'q.

create table promo_codes (
  id text primary key check (id ~ '^k_[A-Za-z0-9_-]{12,40}$'),
  code text not null unique check (code ~ '^[A-Z0-9][A-Z0-9_-]{2,23}$'),
  -- chegirma: 1% = 100
  bps integer not null check (bps between 100 and 9900),
  starts_at timestamptz not null,
  ends_at timestamptz,
  -- jami va bitta odamga; null — cheklanmagan
  max_uses integer check (max_uses between 1 and 1000000),
  per_user integer not null default 1 check (per_user between 1 and 1000),
  -- faqat birinchi pullik xaridga
  first_only boolean not null default false,
  -- null — hammasi, bo'sh ro'yxat — bittasi ham emas
  courses text[],
  services text[],
  -- bo'sh — guruh sharti yo'q; aks holda faqat shu guruhlarda tasdiqlanganlarga
  groups text[] not null default '{}',
  -- chegirmani kim ko'taradi; null — sotuv qoidasidagidek (share_rules.discount_by)
  discount_by text check (discount_by in ('shared', 'platform', 'payee')),
  live boolean not null default true,
  note text not null default '' check (length(note) <= 300),
  created_by text references users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- navbat uchun: joy olayotgan har kim shu qatorni yangilaydi
  taken_at timestamptz,
  v integer not null default 0,
  check (ends_at is null or ends_at > starts_at)
);

-- held — joy vaqtincha band, used — to'lov tasdiqlangan, released — bo'shagan
create table promo_uses (
  id bigint generated always as identity primary key,
  promo_id text not null references promo_codes (id),
  user_id text not null references users (id),
  purchase_id text not null references purchases (id),
  bps integer not null check (bps between 100 and 9900),
  -- umumiy limitdagi va shu odamdagi joy raqami; null — administrator qarori bilan limitdan tashqari
  slot integer check (slot > 0),
  nth integer check (nth > 0),
  state text not null default 'held' check (state in ('held', 'used', 'released')),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create unique index promo_uses_slot_key on promo_uses (promo_id, slot)
  where state <> 'released' and slot is not null;
create unique index promo_uses_nth_key on promo_uses (promo_id, user_id, nth)
  where state <> 'released' and nth is not null;
create unique index promo_uses_purchase_key on promo_uses (purchase_id) where state <> 'released';
create index promo_uses_promo_idx on promo_uses (promo_id, state);
create index promo_uses_user_idx on promo_uses (user_id);

-- har foydalanuvchining havolasi: tasodifiy belgi, ism yoki raqam yo'q
create table referral_links (
  user_id text primary key references users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-Za-z0-9]{10,20}$'),
  created_at timestamptz not null default now()
);
create table referrals (
  friend_id text primary key references users (id) on delete cascade,
  inviter_id text not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint referrals_self check (friend_id <> inviter_id)
);
create index referrals_inviter_idx on referrals (inviter_id, created_at);

-- shaxsiy bir martalik chegirma. Shartlar mukofot paydo bo'lgan paytda nusxalanadi: keyin sozlama o'zgarsa ham shu qoladi.
create table bonuses (
  id text primary key check (id ~ '^b_[A-Za-z0-9_-]{12,40}$'),
  user_id text not null references users (id),
  friend_id text not null unique references users (id),
  -- do'stning birinchi mos xaridi
  source text not null unique references purchases (id),
  bps integer not null check (bps between 100 and 9900),
  kinds text[] not null check (cardinality(kinds) > 0),
  discount_by text not null check (discount_by in ('shared', 'platform', 'payee')),
  min_amount bigint not null default 0 check (min_amount >= 0),
  days integer not null check (days between 1 and 365),
  -- waiting — qaytarish davri kutilmoqda, review — administrator tekshiradi, held — xaridga band
  state text not null check (state in ('waiting', 'review', 'active', 'held', 'used', 'cancelled')),
  -- nima uchun tekshiruvga tushgan (qoida nomlari, shaxsiy ma'lumotsiz)
  flags text[] not null default '{}',
  wait_until timestamptz not null,
  expires_at timestamptz,
  -- bonus ishlatilgan (yoki band qilingan) xarid
  purchase_id text references purchases (id),
  -- band yoki ishlatilgan paytda do'st xaridi qaytarilgan: bo'shasa bekor bo'ladi, ishlatilgan bo'lsa ko'rib chiqiladi
  revoked boolean not null default false,
  reason text not null default '' check (length(reason) <= 300),
  decided_by text references users (id),
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0,
  constraint bonuses_self check (user_id <> friend_id),
  check ((state in ('held', 'used')) = (purchase_id is not null)),
  check (state not in ('active', 'held', 'used') or expires_at is not null)
);
create unique index bonuses_purchase_key on bonuses (purchase_id) where purchase_id is not null;
create index bonuses_user_idx on bonuses (user_id, created_at desc);
create index bonuses_wait_idx on bonuses (wait_until) where state = 'waiting';

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke delete, truncate on promo_codes, promo_uses, bonuses from unistay_app;
  end if;
end
$$;
