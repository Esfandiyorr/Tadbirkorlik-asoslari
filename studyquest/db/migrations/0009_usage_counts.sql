-- 📈 Foydalanish statistikasi (modul «usage-stats»): faqat jamlangan sonlar.
-- Kunlik hisoblagich: qaysi yo'lning qaysi bosqichiga nechta tashrif yetdi va nechtasida texnik xato chiqdi.
-- Jadvalda odam, login, IP, matn, kitob yoki kurs nomi YO'Q — bitta odamni ajratib bo'lmaydi.
create table usage_counts (
  -- Toshkent vaqti bo'yicha kun
  day date not null,
  path text not null check (path in ('service', 'book', 'lesson', 'site')),
  step text not null check (step ~ '^[a-z]{2,10}$'),
  kind text not null check (kind in ('step', 'error')),
  n integer not null default 0 check (n >= 0),
  primary key (day, path, step, kind)
);
