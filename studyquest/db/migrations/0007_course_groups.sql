-- 🙋 Mustaqil rejim: istalgan odam o'zi ro'yxatdan o'tadi (oddiy foydalanuvchi), asosiy kursni o'qimoqchi bo'lsa
-- kurs ichida guruhini tanlaydi yoki «Guruhim yo'q» deydi. Tanlagan zahoti darslar ochiladi.
-- Guruh so'rovi o'qituvchi (yoki administrator) tasdiqlagach users.group_id ga yoziladi: shundan keyingina
-- foydalanuvchi guruh ro'yxati, guruh reytingi va o'qituvchi jurnalida ko'rinadi.
-- Kursda tanlanadigan guruhlar — groups.data.selectable = true (administrator belgilaydi).
create table course_members (
  user_id text primary key references users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  -- tasdiq kutayotgan guruh; tasdiqlansa yoki rad etilsa — null
  group_request text references groups (id) on update cascade on delete set null,
  requested_at timestamptz
);
create index course_members_request_idx on course_members (group_request)
  where group_request is not null;
