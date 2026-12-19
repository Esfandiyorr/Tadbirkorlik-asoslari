-- UniStay mustaqil asosi: 3-versiya — zaxira jurnali (04-topshiriq).
-- Har kunlik zaxira (scripts/unistay-backup.mjs, ishchi «backup.daily») shu yerga yoziladi: qachon boshlandi va
-- tugadi, natija, arxiv nomi, hajmi, SHA-256, har manbaning holati, xato matni, nusxa ikkinchi joyga
-- ko'chirildimi va oxirgi tiklash sinovi. Shaxsiy ma'lumot va kalit yozilmaydi.

create table backup_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ok', 'partial', 'failed')),
  -- kim boshladi: null — jadval bo'yicha (ishchi), aks holda administrator id si
  started_by text,
  archive text check (archive is null or archive ~ '^unistay-[0-9]{8}-[0-9]{6}(-qisman)?\.usb2$'),
  size bigint check (size is null or size >= 0),
  sha256 text check (sha256 is null or sha256 ~ '^[0-9a-f]{64}$'),
  -- { tables: { nom: { rows, sha256 } }, files: { count, bytes, missing }, rows }
  sources jsonb not null default '{}'::jsonb,
  -- ikkinchi joyga nusxa: ok — ko'chirildi va SHA-256 mos; failed — ko'chmadi; off — sozlanmagan
  copy text check (copy is null or copy in ('ok', 'failed', 'off')),
  error text check (error is null or length(error) <= 500),
  restore_tested_at timestamptz,
  restore_ms integer check (restore_ms is null or restore_ms >= 0),
  restore_status text check (restore_status is null or restore_status in ('ok', 'failed')),
  alerted_at timestamptz
);
create index backup_runs_started_idx on backup_runs (started_at desc);
create unique index backup_runs_archive_key on backup_runs (archive) where archive is not null;
