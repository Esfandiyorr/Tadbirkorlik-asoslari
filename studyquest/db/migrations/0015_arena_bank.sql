-- 📚 Arena: «Savollar blankasi» (modul «question-bank», avval yopiq).
-- arena_sets (0005) kengaytiriladi: yo'nalish, muqova, kutubxonaga qo'yilgani, muallif ko'rsatgan nom, necha marta
-- o'yin ochilgani va moderator yashirgani. Mavjud blankalar shaxsiyligicha qoladi (shared = false).
-- Rasmlar — yopiq fayllar ombori (files, purpose = 'arena'); shu yerda faqat fayl id si turadi.
-- To'g'ri javoblar data ichida, faqat serverda.
alter table arena_sets
  add column category text not null default 'other' check (category ~ '^[a-z]{2,16}$'),
  add column cover text check (cover ~ '^[A-Za-z0-9_-]{20,40}$'),
  add column shared boolean not null default false,
  add column author text not null default '' check (length(author) <= 40),
  -- o'qituvchi yoki administrator tuzgan (saqlangan paytdagi rol)
  add column staff boolean not null default false,
  add column uses integer not null default 0 check (uses >= 0),
  -- yashirilgan: sababi egasiga ko'rinadi, kim va qachon — xodimlar jurnalida
  add column hidden text check (length(hidden) between 1 and 300);

-- kutubxonada blanka faqat id bo'yicha ochiladi (egasi mijozga chiqmaydi)
create unique index arena_sets_id_key on arena_sets (id);
create index arena_sets_shared_idx on arena_sets (updated_at desc) where shared;

-- savolida rasm bor xonalar: rasm faqat hech bir xonada ishlatilmagan bo'lsa o'chiriladi
create index arena_rooms_pics_idx on arena_rooms using gin ((data -> 'pics')) where data ? 'pics';
