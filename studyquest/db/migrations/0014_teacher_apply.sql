-- 🎓 16.1-7: «O'qituvchi bo'lish» arizasi (modul «teacher-apply», avval yopiq).
-- Ro'yxatdan o'tgan har kim yuboradi; kurs, guruh yoki Premium talab qilinmaydi. Hujjatlar — yopiq fayllar ombori
-- (files, purpose = 'apply'); shu jadvalda faqat ularning ro'yxati turadi. Ariza hech kimga o'zi huquq bermaydi:
-- o'qituvchi vakolatini faqat administrator tasdig'i qo'shadi.
create table teacher_applications (
  id text primary key check (id ~ '^t_[A-Za-z0-9_-]{12,40}$'),
  user_id text not null references users (id),
  state text not null default 'draft'
    check (state in ('draft', 'sent', 'question', 'approved', 'rejected', 'withdrawn')),
  -- {specialty, experience, years, direction, lesson, link}
  data jsonb not null default '{}'::jsonb,
  -- [{id, kind: diploma | certificate | lesson, name, type, size}]
  files jsonb not null default '[]'::jsonb,
  -- savol-javob: [{by: admin | me, text, at}]
  thread jsonb not null default '[]'::jsonb,
  -- rad etish sababi yoki tasdiqdagi izoh (ariza egasiga ko'rinadi)
  answer text not null default '' check (length(answer) <= 1000),
  -- yuborish paytida ko'rsatilgan va rozilik olingan saqlash muddati (kun)
  doc_days integer check (doc_days between 1 and 3650),
  -- hujjatlar shu paytda o'chiriladi (qaror + doc_days); qaror chiqmaguncha — null
  docs_until timestamptz,
  sent_at timestamptz,
  decided_at timestamptz,
  decided_by text references users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  v integer not null default 0,
  check (state in ('draft', 'withdrawn') or (sent_at is not null and doc_days is not null)),
  check ((state in ('approved', 'rejected')) = (decided_by is not null)),
  check (state <> 'rejected' or length(answer) >= 3),
  -- hech kim o'z arizasi bo'yicha qaror chiqarmaydi
  constraint applications_self check (decided_by is null or decided_by <> user_id)
);
-- bitta odamda bitta ochiq ariza: ikki marta bosish ikkinchisini ochmaydi
create unique index applications_open_key on teacher_applications (user_id)
  where state in ('draft', 'sent', 'question');
create index applications_queue_idx on teacher_applications (updated_at)
  where state in ('sent', 'question');
create index applications_user_idx on teacher_applications (user_id, created_at desc);
create index applications_docs_idx on teacher_applications (docs_until)
  where docs_until is not null and files <> '[]'::jsonb;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'unistay_app') then
    revoke delete, truncate on teacher_applications from unistay_app;
  end if;
end
$$;
