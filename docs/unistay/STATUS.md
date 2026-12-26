# UniStay — ish holati

Har bosqichdan keyin yangilanadi. Holatlar:

- **sinovdan o‘tdi**;
- **kod bor, tekshirilmagan**;
- **qisman**;
- **yo‘q**;
- **rejada**.

Batafsil dalillar `AUDIT.md` da. UZCLOUD serverini o‘rnatish va qayta ishga tushirish — `UZCLOUD.md` da.

Oxirgi yangilanish: 2026-12-26, 19 kengaydi: «Men haqimda» savollarini administrator boshqaradi va javoblarni rozilik bilan o‘qiydi, yozma javoblar qo‘shildi (pastda, «19 — qismlar bo‘yicha»), faqat ishchi tarmoqda. Oldingi: 2026-12-26, 19-topshiriq qayta ishlandi: hujjat yuklash o‘rniga «Men haqimda» savollari; CV (PDF) va ulashish havolasi qoldi (pastda, «19 — qismlar bo‘yicha»), faqat ishchi tarmoqda. Oldingi: 2026-12-26, 17-topshiriq: grantlar katalogi, moslik, hujjatlar rejasi va eslatma (pastda, «17 — qismlar bo‘yicha»), faqat ishchi tarmoqda. Oldingi: 2026-12-26, Arena yangilandi: o‘yin kartalari, profil paneli, «Savollar blankasi» kutubxonasi, rasmli savollar (pastda, «Arena — savollar blankasi»), server tarmog‘ida (`d589ee4`). Oldingi: 2026-12-26, 14, 15, 16 va 16.1-topshiriqlar: xizmatlar, to‘lov va moliya, o‘qituvchi kurslari, promokod, taklif, o‘qituvchilik arizasi (pastda, «14», «15», «16» va «16.1 — qismlar bo‘yicha»). Egasining «Ha» javobi bilan `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shildi (`8ad1077`, 2026-12-26). Serverdagi yangilash buyrug‘ini egasi bajaradi, yangi modullar sukutda yopiq. Oldingi: 2026-12-25, kabinet qayta taxlandi va profil rasmi qo‘shildi (pastda, «Jurnal»), ishchi tarmoqda, serverga chiqarilmagan. Oldingi: 13-topshiriq: bitta aqlli qidiruv, modul `smart-search`, sukutda yopiq (pastda, «13 — qismlar bo‘yicha»). Egasining roziligi bilan `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shildi. 12, «Travel» va 13 2026-12-25 da serverga o‘rnatildi. Oldingi: 12-topshiriq va menyudagi «Travel» tugmasi egasining «ha» javobi bilan `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shildi. 11, 12 va «Travel» serverga bitta buyruq bilan birga o‘rnatiladi, buyruqni egasi bajaradi («Jurnal»da). 12-topshiriq: «Bugun» kartasi va «Kabinet», modul `my-cabinet`, sukutda yopiq (pastda, «12 — qismlar bo‘yicha»). Oldingi: 11-topshiriq: sekin internetda tezlashtirish, «Foydalanish statistikasi», «foydalanuvchi» matnlari va pilot varaqasi (`a56b811`, egasining roziligi bilan `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shildi, serverda yangilash buyrug‘ini egasi bajaradi; pastda, «11 — qismlar bo‘yicha»). Oldingi: bosh sahifadagi uchta ko‘rsatkich odamga moslashadigan qilindi (`claude/bold-hypatia-4zksoh` tarmog‘ida, serverda yangilash buyrug‘ini egasi bajaradi). Oldingi: pastki qism va ma’lumot sahifalari, «Bizning jamoa», menyu joyini tanlash (2026-12-23, `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shilgan). Undan oldin: eski dvigateldan ochiq Firebase qoidalari matni olib tashlandi va saytga chiqarildi. 10.1–10.3 ham jonli saytda (yopiq sinov holatida): «Dizayn va kontent» bo‘limi, sahifaning o‘zidagi muharrir va dizayn konstruktori. 40 ta qabul sinovi pastda. Firebase RTDB o‘chiq ekan, bo‘limga jonli saytda kirib bo‘lmaydi.

## Joriy holat

- **Jonli sayt:** www.tadbirkorlik-asoslari.uz, kod `562b75d` («texnik ishlar» yo‘lagi olindi, 2026-12-23, egasining «chiqar» buyrug‘i bilan). Undan oldin `4c7631b` (ochiq qoidalar matnini olib tashlash, 2026-12-23), `1d8649c` (10.1–10.3, 2026-12-22) va `9e4d00e` (10 va ikki kichik tuzatish).
  - Firebase RTDB o‘chirilgan (423), shuning uchun kirish, ball va buyurtmalar jonli saytda ishlamaydi.
  - `/api/status` → `{"db":"down"}`. Saytning o‘zida umumiy xabar chiqmaydi (egasining qarori, 2026-12-23).
- **Ishchi tarmoq:** `ccr-a3ebe7bf-3dsoqf`. Pastki qism, «Bizning jamoa», menyu joyi, rasmni ikki marta bosish (`00a32cc`) va bosh sahifadagi ko‘rsatkichlar (`fe321c9`) egasining «ha» javobi bilan `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shilgan. Bular `unistay.uz` da ko‘rinadi (2026-12-24 da tekshirildi). 11 (`a56b811`), 12 (`cc9c222`) va «Travel» (`78de189`) ham 2026-12-24 da shu tarmoqqa qo‘shildi, serverda yangilash buyrug‘ini egasi bajaradi; 11 ning kodi `70dd546` bilan saytga chiqqan, 12 va «Travel» uchun buyruq hali bajarilmagan.
- **Saytga chiqarilgan yangi ish:** «texnik ishlar» yo‘lagi va dizayn muharriri tuzatishi (`4c7631b` → `562b75d`, 4 commit). Undan oldin qoidalar matni tuzatishi (`1d8649c` → `4c7631b`, 3 commit). Undan oldin 10.1–10.3 (`9e4d00e` → `1d8649c`, 10 commit). Undan oldin 10 (`2f8bd44` → `ffd90a3`, 12 commit, 09 holat yozuvi bilan). Undan oldin 09 (`7b4fe62` → `2f8bd44`) va 08 (`c35dc10` → `7b4fe62`, 8 commit: 08-1 … 08-6, holat yozuvi va CI vaqt chegarasi). Undan oldin 07 (`bbd7e34` → `6595e43`, 4 commit, 05–06 holat yozuvlari bilan) va xabar (toast) tuzatishi (`6595e43` → `c35dc10`). Undan oldin 05–06 (`a1fd816` → `bbd7e34`) va 01–04 (`8dc6ff0` → `a1fd816`). Vercel yangi deployment yaratdi; bosh sahifa (telefon va kompyuter), yangi AVIF muqovalar va `/api/status` tekshirildi. Keyingi chiqarish ham faqat egasining «saytga chiqar» buyrug‘i bilan.
  - Jonli sayt Firebase rejimida qoladi. Mustaqil rejim kodi u yerda ishga tushmaydi (`UNISTAY_BACKEND` qo‘yilmagan).
- **Mustaqil (UZCLOUD) rejim:** kod bor, mahalliy sinovdan o‘tdi. **`unistay.uz` 2026-12-23 dan shu serverda** (kod `5d27944`, tarmoq `claude/bold-hypatia-4zksoh`). `tadbirkorlik-asoslari.uz` hali Vercel’da, Firebase rejimida.
  - Egasining qarori (2026-12-23): eski Firebase ma’lumotlari ko‘chirilmaydi, hamma yangidan ro‘yxatdan o‘tadi.
- **Akkauntlar va maxfiylik (03):** mustaqil rejimda; qabul sinovi mahalliy o‘tdi. E-pochta xizmati ulanmagan (egasining tasdig‘i kerak).
- **Uzilish, zaxira va tiklash (04):** mahalliy sinovlar o‘tdi; Firebase rejimidagi qismlari (01, 02) jonli saytda. Zaxiraning serverdan tashqari nusxasi va pochta ogohlantirishi — egasining qarori.
- **Eski akkauntlar importi (05):** mustaqil rejimda; sun’iy eksportda sinovdan o‘tdi, modul o‘chiq. Haqiqiy Firebase eksporti olinmagan (RTDB o‘chirilgan). Haqiqiy import — egasining tasdig‘i bilan.
- **Premium dizaynlar (06):** «Daftar» dizayni va «Dizaynlar» sozlamasi. Mahalliy sinovdan o‘tdi, kod jonli saytda. Firebase RTDB o‘chiq ekan, administrator kira olmaydi va sozlama saqlanmaydi, shuning uchun hamma asl dizaynni ko‘radi. Modul sukut bo‘yicha yopiq — administrator «Matnlar va rasmlar» bo‘limida sinov guruhlariga yoki hammaga ochadi, xohlasa Premiumsiz hamma foydalanuvchiga ham, va qaysi dizayn ko‘rsatilishini o‘zi belgilaydi. Asl dizayn o‘zgarmadi.
- **Rasmlar, ikonkalar va animatsiyalar (07):** kod jonli saytda. Mahalliy sinovdan o‘tdi (demo va mustaqil rejim). Firebase RTDB o‘chiq ekan, jonli saytda hamma asl dizaynni ko‘radi va rasmlar kutubxonasi ishlamaydi (06 kabi). Hammasi «Daftar» dizayni ichida, asl dizayn o‘zgarmadi. Qo‘llanma — `RASMLAR.md`.

## Topshiriqlar

| # | Topshiriq | Holat | Izoh |
|---|---|---|---|
| 01 | Mavjud kod va mahsulot auditi | **bajarildi** | `AUDIT.md`, dastlabki rasmlar `baseline/`, CI tuzatishi |
| 02 | UZCLOUD uchun mustaqil asos | **qisman** | Qabul sinovi mahalliy o‘tdi (pastda). Docker obrazi va HTTPS haqiqiy serverda tekshirilmagan. Tarif tekshirilmagan |
| 03 | Akkauntlar va talaba maxfiyligi | **qisman** | Mustaqil rejimda qabul sinovi mahalliy o‘tdi (A va B, pastda). Haqiqiy serverda tekshirilmagan. E-pochta xizmati ulanmagan. Sinovlardagi haqiqiy ism (23 fayl) — alohida qadam |
| 04 | Uzilish, zaxira va tiklash | **qisman** | Mahalliy sinovlar o‘tdi (pastda): Google uzilishi, 4,5 MB dan katta eksport, buzilgan arxiv, bo‘sh bazaga tiklash (0,4 s). Haqiqiy serverda mashq qilinmagan. Ikkinchi nusxa boshqa diskda emas, pochta ulanmagan |
| 05 | Eski akkauntlar va ballarni birlashtirish | **qisman** | Sun’iy eksportda qabul sinovi mahalliy o‘tdi (pastda). Haqiqiy eksport yo‘q (RTDB o‘chirilgan). Haqiqiy import — egasining tasdig‘i bilan |
| 06 | Shaxsiy bosh sahifa va Premium dizaynlar kutubxonasi | **qisman** | «Daftar» dizayni mahalliy sinovdan o‘tdi (pastda), kod jonli saytda, modul yopiq. Talaba o‘z rasmini kutubxonadan tanlab qo‘yishi 07 da qo‘shildi (saytga chiqarilmagan). `tender-dijkstra` dizayni ishlatilmadi |
| 07 | Rasmlar, illustratsiyalar, ikonkalar va animatsiyalar | **qisman** | Mahalliy sinovdan o‘tdi (pastda): bosib turib surish, rasm tanlash, rasmlar kutubxonasi, 75 ikonka, 15 muqova, animatsiyalar. Haqiqiy telefon va Safari’da sinalmagan. Sekin 4G’da LCP me’yordan yuqori. Kod jonli saytda (2026-12-20); RTDB o‘chiq ekan, u yerda ishga tushmaydi |
| 08 | Dars, imtihon va aloqa | **qisman** | Barcha qismlar (08-1 … 08-6) mahalliy sinovdan o‘tdi: demo va PostgreSQL, to‘liq brauzer to‘plami, ekran rasmlari `screenshots-08/` (pastda, «08 — qismlar bo‘yicha»). 08-2, 08-3 va 08-4 standart yopiq. Kod jonli saytda (2026-12-21). RTDB o‘chiq ekan, u yerda kirish, imtihon, savol va «Davom etish» ishlamaydi. Firebase rejimida jonli bazada va haqiqiy telefonda tekshirilmagan |
| 09 | Arena faqat ta’lim uchun | **qisman** | Barcha qismlar (09-1 … 09-6) mahalliy sinovdan o‘tdi: demo va PostgreSQL, to‘liq brauzer to‘plami, ekran rasmlari `screenshots-09/` (pastda, «09 — qismlar bo‘yicha»). Arena standart yopiq — administrator yoqadi. Eski o‘yinlar yopildi, natijalari saqlangan. Kod jonli saytda (2026-12-21): u yerda kunlik jonli test va poyga to‘xtadi. RTDB o‘chiq, shuning uchun Arena jonli saytda ochilsa ham ishlamaydi; jonli bazada, haqiqiy sinfda va haqiqiy telefonlarda sinalmagan |
| 10 | Bugungi ishlar va kutubxona | **qisman** | Barcha qismlar (10-1 … 10-9) mahalliy sinovdan o‘tdi: demo va PostgreSQL, to‘liq brauzer to‘plami, ekran rasmlari `screenshots-10/` (pastda, «10 — qismlar bo‘yicha»). Kod jonli saytda (2026-12-22), lekin RTDB o‘chiq ekan u yerda ishlamaydi. Haqiqiy baza, haqiqiy telefon va haqiqiy bildirishnoma bilan tekshirilmagan |
| 10.1–10.3 | Kontent boshqaruvi, vizual muharrir, dizayn konstruktori | **qisman** | Uchala qism mahalliy sinovdan o‘tdi (pastda, 40 ta qabul sinovi): demo va PostgreSQL, to‘liq brauzer to‘plami, ekran rasmlari `screenshots-10x/`, yo‘riqnoma `DIZAYN-KONTENT.md`. Kod jonli saytda, yopiq sinov holatida; Firebase RTDB o‘chiq bo‘lgani uchun u yerda bo‘limga kirib bo‘lmaydi va sinalmagan. Haqiqiy telefon, Safari, UZCLOUD serveri va uning fayl omborida sinalmagan |
| 11 | Tezlik va birinchi pilot | **qisman** | Kod va mahalliy sinovlar tayyor (pastda, «11 — qismlar bo‘yicha»). Sekin 4G’da sahifalar 6,7–7,4 s o‘rniga 3,2–3,7 s, dars 9,6 s o‘rniga 5,6 s; LCP ≤ 2,5 s maqsadi birinchi ochilishda bajarilmadi. Haqiqiy p75, haqiqiy telefon, Safari va server tekshirilmagan. Pilot o‘tkazilmagan: ishtirokchi va sanani egasi belgilaydi |
| 12 | Shaxsiy kabinet va «Bugun» | **qisman** | Kod va mahalliy sinovlar tayyor (pastda, «12 — qismlar bo‘yicha»), modul `my-cabinet` sukutda yopiq. Haqiqiy telefon, Safari va UZCLOUD serverida tekshirilmagan. Kod 2026-12-24 da server tarmog‘iga qo‘shildi, serverga 11 bilan birga bitta buyruq bilan o‘rnatiladi. Kabinetning yangi ko‘rinishi va profil rasmi (2026-12-25) ham serverda |
| 13 | Bitta aqlli qidiruv | **qisman** | Kod va mahalliy sinovlar tayyor (pastda, «13 — qismlar bo‘yicha»), modul `smart-search` sukutda yopiq. Haqiqiy telefon, Safari va UZCLOUD serverida tekshirilmagan. Kod server tarmog‘iga qo‘shildi, serverga 12 va «Travel» bilan birga bitta buyruq bilan o‘rnatiladi |
| 14 | Professional xizmatlar | **qisman** | Kod va mahalliy sinovlar tayyor (pastda, «14 — qismlar bo‘yicha»). Narx va muddatlarni egasi tasdiqlashi kerak: tasdiqlanmagan xizmatda «Narx kelishiladi» chiqadi. Serverda (`8ad1077`, 2026-12-26 da egasi yangilagan, `schema` 14); modullari yoqilgani tasdiqlanmagan |
| 15 | To‘lov, hisobot, Click va Payme | **qisman** | Bank o‘tkazmasi bilan to‘liq yo‘l va mahalliy sinovlar tayyor (pastda, «15 — qismlar bo‘yicha»), modul `finance` sukutda yopiq. Click va Payme faqat taqlid bilan sinalgan: shartnoma va kalit yo‘q. Haqiqiy bank tushumi, haqiqiy telefon va UZCLOUD serverida qo‘lda tekshirilmagan. Serverda (`8ad1077`, 2026-12-26 da egasi yangilagan, `schema` 14); modullari yoqilgani tasdiqlanmagan |
| 16 | O‘qituvchi kurslari, yagona guruh va sotuv | **qisman** | Kod va mahalliy sinovlar tayyor (pastda, «16 — qismlar bo‘yicha»), modul `teacher-courses` sukutda yopiq. Kimga o‘qituvchi vakolati berilishi va ulushni egasi tasdiqlaydi. Haqiqiy telefon va UZCLOUD serverida qo‘lda tekshirilmagan. Serverda (`8ad1077`, 2026-12-26 da egasi yangilagan, `schema` 14); modullari yoqilgani tasdiqlanmagan |
| 16.1 | Namuna, nizo, promokod, taklif, ariza, sinov darsi va ulushlar | **qisman** | To‘qqiz bandning hammasi mahalliy sinovdan o‘tdi, oltita qabul holati bajarildi (pastda, «16.1 — qismlar bo‘yicha»). Yetti yangi modul sukutda yopiq. Narx, foiz va muddatlarni egasi tasdiqlashi kerak. Haqiqiy pul, haqiqiy telefon va UZCLOUD serverida qo‘lda tekshirilmagan. Serverda (`8ad1077`, 2026-12-26 da egasi yangilagan, `schema` 14); modullari yoqilgani tasdiqlanmagan |
| — | Arena: savollar blankasi (egasining xabari, 17 dan oldin) | **qisman** | Kod va mahalliy sinovlar tayyor (pastda, «Arena — savollar blankasi»), modul `question-bank` sukutda yopiq. Haqiqiy telefon, Safari, UZCLOUD serveri va haqiqiy odamlar bilan tekshirilmagan. Server tarmog‘ida (`d589ee4`), egasi yangilash buyrug‘ini berishi kerak |
| 17 | Grantlar katalogi va Grant AI | **qisman** | Katalog, moslik, reja va eslatma mahalliy sinovdan o‘tdi (pastda, «17 — qismlar bo‘yicha»), modul `grant-ai` sukutda yopiq. AI ulanmagan. Katalog bo‘sh: uni administrator yuritadi (egasining qarori, 2026-12-26). Haqiqiy telefon va UZCLOUD serverida tekshirilmagan. Serverga chiqarilmagan |
| 18 | Mentorlik va bron | yo‘q | |
| 19 | Men haqimda va CV (promptda «Yutuqlar pasporti») | **qisman** | Savollar va ularning administrator bo‘limi, yozuvlar, CV (PDF), yopiq havola va sertifikat tekshiruvi mahalliy sinovdan o‘tdi (pastda, «19 — qismlar bo‘yicha»), modul `passport` sukutda yopiq. Haqiqiy telefon va UZCLOUD serverida tekshirilmagan. Serverga chiqarilmagan |
| 20 | Talabalar bozori | yo‘q | |
| 21 | Termiz chegirmalari | yo‘q | |
| 22 | O‘zbekcha AI va ovoz | yo‘q | |
| 23 | Life AI | yo‘q | |
| 24 | Internetsiz dars | qisman | Faqat oflayn sahifa va eski darslarda `sw.js` |
| 25 | Sinov, UZCLOUD va reliz | har relizda | |

## 02 — qismlar bo‘yicha

| Qism | Holat | Dalil |
|---|---|---|
| Mustaqil rejim (`UNISTAY_BACKEND=postgres`): Firebase, Vercel Cron/Blob, Google kalitlarisiz ishlaydi | **sinovdan o‘tdi** | Brauzer qabul sinovi: faqat `127.0.0.1` ga so‘rov ketadi |
| PostgreSQL migratsiyalari (`db/migrations`, versiya va nazorat summasi) | **sinovdan o‘tdi** | Bo‘sh bazadan migratsiya; takroriy ishga tushirish hech narsa qilmaydi |
| Yagona qoidalar: foydalanuvchi, tashqi kirish, guruh a’zoligi, progress, urinish, ball | **sinovdan o‘tdi** | Integratsiya sinovi: takroriy yozuv rad etiladi |
| Bazada eng kam huquq (`unistay_app`) | **sinovdan o‘tdi** | Jadval yarata olmaydi, audit jurnalini o‘zgartira olmaydi. Rollar skripti toza klasterda tekshirildi |
| Login: Argon2id parol, HttpOnly cookie, urinishlar cheklovi, chiqish | **sinovdan o‘tdi** | 401 / 403 / 429 / sessiyani bekor qilish sinovlari |
| Talaba → dars → test → qayta kirish: natija saqlanadi | **sinovdan o‘tdi** | Brauzerda: server to‘xtatilib qayta ishga tushirildi, natija (100%) qoldi |
| Yopiq modullar: menyu, to‘g‘ridan-to‘g‘ri havola va API | **sinovdan o‘tdi** | API → `404 MODULE_DISABLED`, `/poyga` → 404, menyuda ko‘rinmaydi |
| Modullar ro‘yxati (kod, rol, holat) | **sinovdan o‘tdi** | Sinov har bir API yo‘li va harakat ro‘yxatda ekanini tekshiradi |
| Fayl ombori, navbat (worker), to‘lov va AI interfeyslari | **sinovdan o‘tdi** (fayl ombori, navbat); to‘lov va AI — **yopiq** | Integratsiya sinovi. To‘lov va AI ulanmagan, so‘rov rad etiladi |
| Foydalanuvchi yaratish skripti (`unistay-user.mjs`) | **sinovdan o‘tdi** | Parol ekranga va jurnalga chiqmaydi |
| `/api/health` sog‘lik tekshiruvi | **sinovdan o‘tdi** | Baza va migratsiya versiyasini ko‘rsatadi |
| Docker obrazi (`deploy/uzcloud/Dockerfile`) | **kod bor, tekshirilmagan** | Bu muhitda Docker ishlamaydi. Xuddi shu yig‘ish buyrug‘i Docker’siz o‘tdi |
| `compose.yaml`, Caddy (HTTPS), `.env.example` | **qisman** | `docker compose config` tekshirildi; maxfiy qiymatlarsiz ishga tushmaydi. HTTPS faqat haqiqiy domenda tekshiriladi |
| Qayta ishga tushirish va zaxira yo‘riqnomasi | **kod bor, tekshirilmagan** | `UZCLOUD.md`. Haqiqiy serverda mashq qilinmagan |
| UZCLOUD tarifi, joylashuv, zaxira va trafik | **yo‘q** | Sotib olishdan oldin tekshiriladi (`UZCLOUD.md`, 2-bo‘lim). Kodda narx, manzil va kalit yo‘q |

## 03 — qismlar bo‘yicha

Hammasi mustaqil (UZCLOUD) rejimda. Firebase rejimidagi eski qoidalar o‘zgarmadi (emulyatorda 8/8).

| Qism | Holat | Dalil |
|---|---|---|
| Rol va amal jadvali: 9 rol, faqat ruxsat etilgan amal ochiq | **sinovdan o‘tdi** | `lib/unistay/permissions.ts`, `ROLES.md` (jadval koddan yasaladi, sinov mosligini tekshiradi) |
| Qamrov serverda: talaba — o‘zi, o‘qituvchi — biriktirilgan guruh | **sinovdan o‘tdi** | Integratsiya va brauzer: o‘qituvchi boshqa guruh talabasini, faylini ko‘rmaydi |
| Guruh almashsa eski ruxsat darhol tugaydi | **sinovdan o‘tdi** | Brauzer: admin talabani ko‘chirgan zahoti o‘qituvchiga `404` |
| Ijrochi — faqat ruxsat berilgan buyurtma | **qisman** | Qoida va tekshiruv funksiyasi bor, sinovdan o‘tgan. Buyurtmalar API’si 14-topshiriqda |
| Brauzerga PIN, xesh, telefon, push obunasi, boshqa talabalar ro‘yxati bermaslik | **sinovdan o‘tdi** | `/api/platform` javobi tozalanadi; brauzer sinovi B ning ismi va yashirin maydonlar yo‘qligini tekshiradi. Eski `/api/legacy-db` mustaqil rejimda yopiq |
| Ruxsat xatosi yopiq maydonlarni ko‘rsatmaydi | **sinovdan o‘tdi** | Javobda faqat `error` va `code`; begona yozuv — umumiy «Topilmadi» |
| Yopiq fayllar: tur va hajm, xavfli fayl rad, 5 daqiqalik imzoli havola | **sinovdan o‘tdi** (modul o‘chiq) | A B ning faylini ham, havolasini ham ocha olmaydi. Pilotda `UNISTAY_MODULES=+files` |
| Antivirus (ClamAV) | **kod bor, tekshirilmagan** | Faqat soxta clamd bilan sinov. Haqiqiy ClamAV ulanmagan |
| Ochiq reytingda ko‘rinish — talabaning tanlovi | **sinovdan o‘tdi** | Brauzer: belgini olib tashlash saqlanadi. Reyting moduli mustaqil rejimda hali yopiq |
| Argon2id parol, parolni almashtirish (boshqa qurilmalar chiqadi) | **sinovdan o‘tdi** | Integratsiya |
| Bir martalik taklif havolasi (72 soat), o‘qituvchi bergan tiklash (24 soat) | **sinovdan o‘tdi** | Brauzer: havola bilan birinchi parol, ikkinchi marta ishlamaydi, kalit manzilda qolmaydi |
| E-pochta orqali tiklash (30 daqiqa) | **qisman** | Mahalliy sinov SMTP serverida o‘tdi. Sukut bo‘yicha o‘chiq; haqiqiy pochta xizmati egasining tasdig‘idan keyin |
| Qurilmalar ro‘yxati, bittasidan yoki hammasidan chiqish | **sinovdan o‘tdi** | Brauzer: bekor qilingan seans cookie’si qayta yuborilganda `401` |
| Xodimga majburiy 2FA (autentifikator ilova, 10 zaxira kod) | **sinovdan o‘tdi** | Brauzer: 2FA’siz o‘qituvchiga `403 MFA_REQUIRED`; yoqish, zaxira kod bilan qayta kirish. RFC 6238 namunalari |
| Cookie: Secure, HttpOnly, SameSite=Strict; CSRF himoyasi | **sinovdan o‘tdi** | Begona `Origin` va `Sec-Fetch-Site: cross-site` → `403 CSRF`; HTTPS proksi orqali o‘z sayti o‘tadi |
| So‘rovlar chegarasi (kirish, kod, tiklash, havola, parol) | **sinovdan o‘tdi** | Integratsiya: har biri `429`; chegara o‘chirilganda sinov yiqilishi tekshirildi. Bitta nusxa xotirasida (`UZCLOUD.md`, 9) |
| Shaxsiy ma’lumotsiz audit | **sinovdan o‘tdi** | Brauzer: audit jurnalida ism, login, parol yo‘q |
| Rol, guruh, holat, test bali tuzatishi — sabab va mas’ul bilan | **sinovdan o‘tdi** | `corrections` jadvali; ilova roli uni o‘zgartira olmaydi. Ball (points) tuzatishi — 05/12-topshiriqda |
| Hisobni o‘chirish so‘rovi: shaxsiy ma’lumot o‘chadi, baho ismsiz qoladi | **sinovdan o‘tdi** | Integratsiya: tasdiqlangach ism, login, e-pochta, fayllar, seanslar o‘chadi |
| Interfeys: 2FA qadami, «Parolni unutdingizmi?», havola sahifasi, profilda xavfsizlik, «Hisoblar» | **sinovdan o‘tdi** | Brauzer qabul sinovi; 1280 va 390 px’da ko‘zdan kechirildi |
| Maxfiylik pullik obunaga bog‘liq emas | **sinovdan o‘tdi** | Hamma xavfsizlik funksiyalari bepul rollar uchun ochiq; obuna tekshiruvi yo‘q |

## 04 — qismlar bo‘yicha

01 va 02 — hozirgi (Firebase) sayt uchun. 03 va 04 — mustaqil (UZCLOUD) rejim uchun.

| Qism | Holat | Dalil |
|---|---|---|
| **01.** Eski RTDB va Firestore so‘rovlariga vaqt chegarasi (o‘qish 8 s, yozish 15 s) | **sinovdan o‘tdi** | `outage.test.ts`: javob kelmasa sahifa qotmaydi |
| Uzgich (circuit breaker): 3 ta ketma-ket uzilishdan keyin 30 s so‘rov yuborilmaydi, keyin bitta sinov so‘rovi | **sinovdan o‘tdi** | Unit. Oddiy xato (ruxsat yo‘q, topilmadi) uzgichni ochmaydi |
| Xavfsiz qayta urinish: faqat o‘qish bir marta qayta uriniladi; yozish hech qachon | **sinovdan o‘tdi** | Unit. Javobi kelmagan yozuv — `503 RESULT_UNKNOWN`, «qayta yubormang» |
| Google to‘xtaganda bosh sahifa, kurslar va ochiq dars ochiladi | **sinovdan o‘tdi** | Brauzer (`outage.spec.ts`). Firestore uzilishida ochiq darslarning ruxsat etilgan nusxasi (javob kalitlarisiz) — unit sinov |
| Yuborilmagan javob: «Qurilmada saqlandi» yoki «Saqlanmadi» | **sinovdan o‘tdi** | Brauzer: test va yakuniy imtihon javobi qurilmada qoladi, qayta yuklashda tiklanadi. Soxta «0 ball» chiqmaydi. Javob yetib borgan bo‘lsa, qayta yuborish ikki marta hisoblanmaydi |
| Natijasi noma’lum to‘lov qayta yuborilmaydi | **sinovdan o‘tdi** | Brauzer: chek yuborilgach javob kelmasa — yuborish tugmasi yopiladi, «Holatni tekshirish»dan keyin bitta to‘lov ko‘rinadi |
| **02.** Eski zaxira: RTDB, Firestore, Auth identifikatorlari va fayllar bo‘yicha alohida holat | **sinovdan o‘tdi** | `backup.test.ts` |
| Ko‘chirish eksportida PIN, token va parol xeshlari yo‘q | **sinovdan o‘tdi** | Unit. Shuning uchun ko‘chirilgan talabalar yangi tizimda parolni qayta o‘rnatadi (05-topshiriq) |
| Qisman eksport oxirgi to‘liq nusxani almashtirmaydi | **sinovdan o‘tdi** | Unit: qisman nusxalar alohida saqlanadi |
| 4,5 MB dan katta eksport | **sinovdan o‘tdi** | Unit: 6 MB eksport oqim bilan administratorga beriladi, talabaga yo‘q |
| **03.** Kunlik zaxira: PostgreSQL, yopiq fayllar va bog‘lanishlar | **sinovdan o‘tdi** | PostgreSQL integratsiya. Ishchi har kuni 03:30 (Toshkent) da ishga tushiradi; o‘tib ketgan bo‘lsa — darhol |
| Oqimli shifrlangan arxiv; yopiq kalit serverda emas | **sinovdan o‘tdi** | Arxiv xotiraga yig‘ilmaydi. X25519 + AES-256-GCM. Boshqa kalit bilan ochilmaydi |
| Hajm, son va SHA-256 ro‘yxati (manifest) | **sinovdan o‘tdi** | Integratsiya; `check` buyrug‘i kalitsiz tekshiradi |
| Ikkinchi mustaqil joyga nusxa | **qisman** | Nusxa va uning SHA-256 tekshiruvi sinovdan o‘tdi. Boshqa disk yoki serverdan tashqari ombor tanlanmagan — sotib olish qarori |
| Saqlash 7 kunlik, 4 haftalik, 3 oylik; sozlanadi | **sinovdan o‘tdi** | Unit. Qisman nusxa hisobga kirmaydi |
| Bir soniyada ikki zaxira bir-birini o‘chirmaydi | **sinovdan o‘tdi** | Topilgan xato tuzatildi: ikkinchisi keyingi soniya nomi bilan yoziladi |
| Buzilgan arxiv tiklanmaydi | **sinovdan o‘tdi** | Buzilgan, kesilgan va boshqa kalitga yopilgan arxiv rad etiladi; maqsad baza bo‘sh qoladi |
| Bo‘sh sinov bazasiga tiklash va solishtirish: fayllar, hisoblar, ballar, bog‘lanishlar; vaqt | **sinovdan o‘tdi** | 210 qator, 4 fayl (bittasi 6 MB): 0,4 s. Haqiqiy hajmda o‘lchanmagan |
| **04.** Administrator uchun «Zaxiralar» sahifasi | **sinovdan o‘tdi** (modul o‘chiq) | Brauzer (mustaqil rejim): oxirgi zaxira, manbalar, hajm, tiklash sinovi sanasi, xato. Talabaga `403`; modul yopiq bo‘lsa menyuda yo‘q va API `404` |
| Yuklab olishda parol va 2FA qayta so‘raladi, audit | **sinovdan o‘tdi** | Brauzer va integratsiya: noto‘g‘ri parol rad etiladi, 5 xatodan keyin `429`, bir kod ikki marta ishlamaydi; har urinish audit jurnalida |
| Xato bo‘lsa mas’ulga xabar | **qisman** | Audit jurnali, sahifa va `/api/health` — sinovdan o‘tdi. Xat faqat pochta yoqilganda ketadi (ulanmagan) |
| Docker buyruqlari: kalit, tiklash sinovi, tiklash | **kod bor, tekshirilmagan** | `UZCLOUD.md`, 7-bo‘lim. Bu muhitda Docker yo‘q; skript buyruqlarining o‘zi sinovdan o‘tgan |

## 05 — qismlar bo‘yicha

Hammasi mustaqil (UZCLOUD) rejim uchun. Ma’lumotlar sun’iy: `scripts/unistay-legacy-sample.mjs` eski eksport tuzilishida soxta fayl va reyestr yasaydi (haqiqiy ism yo‘q).

| Qism | Holat | Dalil |
|---|---|---|
| **01.** Sun’iy RTDB, Firestore, Auth va fayllar eksporti | **sinovdan o‘tdi** | 04-topshiriqdagi eksport tuzilishi. Ismdoshlar, bloklangan, tasdiqlanmagan, umumiy bali yo‘q yoki mos emas, faqat Google hisobi kabi holatlar bilan |
| Har manba alohida oraliq jadvalda: RTDB, Firestore, kirish hisoblari, fayllar | **sinovdan o‘tdi** | Integratsiya. Parol izlari, PIN, token va ichma-ich yashirin maydonlar olinmaydi (unit) |
| `students/<id>`: total, group, status, topics, task, prog, reading va Firestore’dagi `legacy_<id>` nusxasi | **qisman** | Unit va integratsiya. `prog` va `reading` faqat oraliq jadvalda, yangi tizimga yozilmaydi |
| Asl fayl egasining ochiq kaliti bilan shifrlanadi; kalitsiz qabul qilinmaydi | **sinovdan o‘tdi** | Integratsiya: zaxira bilan bir xil format, faqat yopiq kalit ochadi; `unistay-import-open.mjs` bilan oflayn ochiladi. Haqiqiy eksport hali yo‘q |
| **02.** Bog‘lash: doimiy Student ID, tasdiqlangan eski ID yoki universitet reyestri | **sinovdan o‘tdi** | Unit va integratsiya. Faqat ism yoki faqat guruh bilan bog‘lanmaydi |
| Bir nechta nomzod, bloklangan profil, mos kelmagan hisob, bo‘sh qiymat — administrator ko‘radi | **sinovdan o‘tdi** | Unit, integratsiya va brauzer. Ikki eski hisob bitta odamga tushsa ham nizo |
| Bo‘sh «Umumiy ball» nolga aylanmaydi | **sinovdan o‘tdi** | Integratsiya: bazada `null` |
| Parol ko‘chirilmaydi; kirish — bir martalik havola yoki tasdiqlangan pochta | **sinovdan o‘tdi** | Integratsiya: yaratilgan hisoblarda parol yo‘q. Havola — 03-topshiriqdagi «Taklif havolasi» |
| **03.** Akademik ball, amaliyot, XP, o‘qituvchi bahosi va sertifikat alohida | **sinovdan o‘tdi** | Unit va integratsiya: `legacy_scores` da tur bo‘yicha qatorlar. Umumiy ball ular bilan qo‘shilmaydi |
| Bir xil topshiriq: kurs, mavzu, urinish, manba ID va qoida | **sinovdan o‘tdi** | Unit: bir marta sanaladi; qiymati farq qilsa — nizo |
| 850 + 120 = 970 faqat alohida, mos va tasdiqlangan bo‘lsa | **sinovdan o‘tdi** | Unit va integratsiya (talaba profilidagi XP) |
| **04.** «Importni tekshirish»: eski, yangi, takroriy, nizoli va yakuniy natija | **sinovdan o‘tdi** (modul o‘chiq) | Brauzer (mustaqil rejim), 1280 va 390 px. Talabaga `403`. Modul yopiq bo‘lsa: menyu va qidiruvda yo‘q, havola «yoqilmagan» deydi, API `404` |
| Yozuvsiz sinov → parol va 2FA bilan tasdiq → kichik tranzaksiyalar | **sinovdan o‘tdi** | Integratsiya va brauzer: noto‘g‘ri parol rad etiladi; reja o‘zgarsa yozilmaydi. Har qadam audit jurnalida |
| Uzilgandan keyin davom etish | **sinovdan o‘tdi** | Integratsiya: 20 ta yozilgach to‘xtatildi, qolgani aynan davom etdi. Brauzerda sinalmagan |
| Aynan shu partiyani bekor qilish; keyin yozilgan natijalar qoladi | **sinovdan o‘tdi** | Integratsiya va brauzer: faol hisoblar va keyingi ballar qoladi, faqat shu partiya o‘chadi |
| **Qabul.** Bir faylni ikki marta yuklash | **sinovdan o‘tdi** | Integratsiya va brauzer: yangi partiya ochilmaydi |
| Ismdoshlar aralashmaydi | **sinovdan o‘tdi** | Integratsiya va brauzer |
| Guruh kesimida hisoblar soni, ball va fayl nazorat summasi mos | **sinovdan o‘tdi** | Integratsiya va brauzer: «Solishtirish: hammasi mos». Fayllar diskdan qayta o‘qiladi |
| Haqiqiy Firebase eksporti bilan import | **yo‘q** | RTDB o‘chirilgan, eksport olinmaydi. Haqiqiy import — egasining tasdig‘i bilan |
| Docker buyruqlari (asl faylni olish) | **kod bor, tekshirilmagan** | `UZCLOUD.md`, 10-bo‘lim. Bu muhitda Docker yo‘q; skriptning o‘zi sinovdan o‘tgan |

## 06 — qismlar bo‘yicha

Ishlaydi demo, Firebase va mustaqil (PostgreSQL) rejimlarda. Ma’lumotlar sun’iy. Ekran rasmlari: `docs/unistay/screenshots-06/`.

| Qism | Holat | Dalil |
|---|---|---|
| «Asl dizayn» hammaga sukut bo‘yicha va o‘zgarmagan | **sinovdan o‘tdi** | Oldin va keyin olingan ekran rasmlari (demo talaba, yangi server): kompyuter va telefonda 0 piksel farq, tungi rejimda 33 piksel (animatsiya). Asl dizaynda Premium rasm va shriftlar yuklanmaydi (brauzer: bosh sahifa va mavzular) |
| Obunasi yo‘q talabaga reklama yoki qulflangan karta yo‘q | **sinovdan o‘tdi** | Brauzer: profilda bo‘lim yo‘q, saqlash `403` |
| «Daftar» faqat faol Premium obunachi tanlab saqlasa ko‘rinadi (administrator «Hamma foydalanuvchilar»ni tanlamagan bo‘lsa) | **sinovdan o‘tdi** | Unit va brauzer. Xodim roli, tasdiqlanmagan chek, havola, cookie va brauzer xotirasi Premium bermaydi |
| Administrator: «Kim foydalanadi» — faqat Premium obunachilar yoki hamma foydalanuvchilar (Premiumsiz) | **sinovdan o‘tdi** | Unit va brauzer: obunasiz talaba Daftarni ko‘radi, Premium belgisi chiqmaydi; «Faqat Premium»ga qaytarilsa — asl dizayn, bo‘lim yo‘q, «qayta yoqing» xabari ham yo‘q |
| Administrator: «Standart dizayn» — foydalanuvchilarga qaysi dizayn ko‘rsatiladi | **sinovdan o‘tdi** | Unit va brauzer: o‘zgartirib saqlansa, hamma (avval «Asl dizayn»ni tanlaganlar ham) shuni ko‘radi; keyin har kim boshqasini tanlaydi yoki asl dizaynga qaytadi. Holat yoki guruh o‘zgartirilsa, foydalanuvchi tanlovi saqlanadi. Xodimga qo‘llanmaydi |
| Server: `401`, `403`, `400`, yopiq modulda `404 MODULE_DISABLED`; boshqa saytdan kelgan so‘rov rad etiladi; `private, no-store` | **sinovdan o‘tdi** | Unit va brauzer. Mijozdan id, rol va muddat qabul qilinmaydi (qat’iy sxema) |
| Kabinet → Sozlamalar → Dizaynlar: «Ko‘rib chiqish», «Bekor qilish», «Qo‘llash», «Asl dizaynga qaytish» | **sinovdan o‘tdi** | Brauzer: ko‘rib chiqish faqat shu oynada; «Bekor qilish» hech narsa yozmaydi; «Qo‘llash» server javobidan keyin |
| Bosh sahifa: sana, «Salom, {ism}!», bugungi ishlar soni, bitta asosiy tugma va kichik havola, rasm, 3 ta ko‘rsatkich, «Bugungi ishlar», «E’lonlar», tezkor havolalar | **sinovdan o‘tdi** | Brauzer. Kurs tafsilotlari faqat «Kurslar»da |
| Bosh sahifa rasmi: tasodifiy; bosish, surish yoki strelka bilan keyingisi; tanlov saqlanadi | **sinovdan o‘tdi** | Brauzer: bosish, surish va strelka; ikkinchi qurilmada ham shu rasm |
| Talaba o‘z rasmini sayt kutubxonasidan tanlab qo‘yadi | **qisman** | Administrator yuklagan qo‘shimcha rasmlar (6 ta joy) aylanishga qo‘shiladi (brauzer). Talabaning o‘zi ro‘yxatdan tanlashi 07 da qo‘shildi (07 bo‘limi) |
| Ranglar (yorug‘ va tungi), DM Serif Display, DM Sans, Caveat Bold | **sinovdan o‘tdi** | Unit: matn va tugma kontrasti 4,5:1 dan yuqori. Brauzer: «Daftar» shriftlari yuklanadi. Ruchka rangi (~2,95:1) faqat bezak va katta yozuvda |
| Telefonda rasm sarlavha, asosiy tugma va muddatni yopmaydi | **sinovdan o‘tdi** | Brauzer 320, 360, 390: salomlashuv va asosiy tugma birinchi ekranda, rasm ulardan pastda va 260 px dan past |
| 320, 360, 390, 768, 1440 px; tungi rejim; 200% kattalashtirish | **sinovdan o‘tdi** | Brauzer: gorizontal aylantirish yo‘q |
| 44 px bosish maydoni, ko‘rinadigan fokus | **sinovdan o‘tdi** | Brauzer: asosiy tugma, «Kabinet» va rasm tugmalari 44 px dan kichik emas; klaviatura fokusida 3 px chiziq |
| Obuna tugasa — asl dizayn, tanlov o‘chmaydi; uzluksiz uzaytirilsa saqlanadi; uzilishdan keyin talaba qayta yoqadi | **sinovdan o‘tdi** | Unit va PostgreSQL integratsiya. Brauzer: sahifa yangilanmasdan asl dizaynga qaytadi; uzilishdan keyin «Obunangiz yangilandi…» |
| Server ishlamasa — asl dizayn, tanlov saqlanadi, «Obuna tugadi» chiqmaydi | **sinovdan o‘tdi** | Brauzer: `503` da asl dizayn, tarmoq qaytgach yana «Daftar» |
| Huquq qayta tekshiriladi: sahifaga qaytganda, tarmoq tiklanganda, muddat tugaganda | **qisman** | Brauzer: sahifaga qaytish va tarmoq. Muddat tugash vaqtidagi taymer kodda bor, brauzerda alohida sinalmagan |
| Ikki qurilma | **sinovdan o‘tdi** | Brauzer: telefonda (390 px) yoqilgan tanlov kompyuterda tarmoq qaytgach ko‘rinadi |
| Bitta telefonda ikki akkaunt: oldingi akkaunt dizayni bir lahza ham ko‘rinmaydi | **sinovdan o‘tdi** | Brauzer: akkaunt almashganda `data-skin="daftar"` bir marta ham paydo bo‘lmaydi |
| Modul yopiq: menyu, qidiruv, to‘g‘ridan-to‘g‘ri havola va API | **sinovdan o‘tdi** | Brauzer (demo va mustaqil rejim) |
| Administrator: yopish, sinov guruhlari, hammaga ochish; darhol yopish `UNISTAY_MODULES=-skins` | **sinovdan o‘tdi** | Brauzer (sinov guruhi, hammaga), unit va PostgreSQL integratsiya (o‘chirish kaliti) |
| Har dizayn uchun rasmlar «Rasmlar va stikerlar»da: 3 asosiy va 6 qo‘shimcha bosh rasm, 5 bo‘lim, 15 mavzu muqovasi | **sinovdan o‘tdi** | Brauzer: muqova va qo‘shimcha rasm yuklandi, talaba ko‘rdi; asl dizayndagi muqova o‘zgarmadi |
| Taqdimot slaydlari | o‘zgartirilmadi | Egasining qarori: slaydlar avvalgidek |
| Reyestr versiyali; yangi dizayn = ro‘yxatga yozuv va rasm papkasi; CSS faqat `[data-skin="daftar"]` ichida; bazadan HTML, CSS yoki JS bajarilmaydi | **sinovdan o‘tdi** | Unit: reyestr va fayllar. Bazada faqat dizayn kaliti, rasm yo‘li va vaqt saqlanadi |
| PostgreSQL’da saqlash | **sinovdan o‘tdi** | Integratsiya: tanlov, obuna davri va modul holati «server qayta ishga tushgach» ham o‘sha |

## 07 — qismlar bo‘yicha

- **Rejimlar:** demo, Firebase va mustaqil (PostgreSQL). Ma’lumotlar sun’iy.
- **Qo‘llanma:** `RASMLAR.md` — talaba rasmni qanday almashtiradi, administrator yo‘riqnomasi, ortga qaytarish.
- **Ekran rasmlari:** `docs/unistay/screenshots-07/`.
- **Qurilmalar:** haqiqiy Android, iPhone va Safari’da sinalmadi — faqat Chromium emulyatsiyasida. Barmoq hodisalari brauzerning o‘z sensor hodisalari (CDP) bilan berildi.

**§18 dagi 20 holat:**

| # | Holat | Natija | Dalil |
|---|---|---|---|
| 1 | Oddiy foydalanuvchida asl dizayn saqlangan | **sinovdan o‘tdi** | Brauzer: asl dizayn «Daftar» rasmlarini yuklamaydi (faqat «Dizaynlar» bo‘limidagi kichik rasm); 06 sinovlari to‘liq to‘plamda |
| 2 | Premium foydalanuvchi «Daftar»ni tanlaydi | **sinovdan o‘tdi** | 06 brauzer va unit sinovlari |
| 3 | Bosib turib o‘ngga surish | **sinovdan o‘tdi** (emulyatsiya) | Brauzer: telefonda 0,3 s bosib turib, enining 45% suring — almashadi. Sichqoncha bilan ham |
| 4 | Yigit → qiz | **sinovdan o‘tdi** | Unit (navbat) va brauzer |
| 5 | Qiz → yigit | **sinovdan o‘tdi** | Unit (navbat) va brauzer |
| 6 | Neytral rasmni tanlash | **sinovdan o‘tdi** | Brauzer: «Rasm tanlash» oynasi va Kabinet → Sozlamalar |
| 7 | Sahifani aylantirishga xalaqit bermaydi | **sinovdan o‘tdi** (emulyatsiya) | Brauzer: tik surishda sahifa aylanadi, rasm almashmaydi; `touch-action: pan-y pinch-zoom`; bosish, tez surish, qisqa surish va ikki barmoq — almashmaydi |
| 8 | Qayta kirganda saqlanadi | **sinovdan o‘tdi** | Brauzer (sahifa yangilanadi) va PostgreSQL integratsiya |
| 9 | Boshqa qurilmada saqlanadi | **sinovdan o‘tdi** | Brauzer: ikkinchi brauzer oynasi |
| 10 | Akkaunt almashganda oldingi tanlov chiqmaydi | **sinovdan o‘tdi** | Brauzer: o‘qituvchiga o‘tganda rasm va `data-skin` yo‘q; internetsiz tanlov faqat o‘z hisobida yoziladi |
| 11 | Profil avatari va reyting bezaklari saqlangan | **sinovdan o‘tdi** | Brauzer: rasm almashtirilgach profil, avatar, ball va reyting bir xil |
| 12 | 23 ta rasm | **sinovdan o‘tdi** | Unit: fayllar bor. Brauzer: 23 rasmning barcha o‘lcham va formatlari (100 fayl: WebP, AVIF, kichik nusxa) ochiladi |
| 13 | 27 mavzu muqovasi | **sinovdan o‘tdi** | Brauzer: 27 mavzu ochiladi; «Tadbirkorlik asoslari»da 15 dizayn muqovasi yuklanadi. «Restoran servisi»da (12 mavzu) standart muqovalar qoladi — to‘plamda ular uchun rasm yo‘q. Rasm yuklanmasa standart muqova chiqadi, dars ochiladi |
| 14 | Administrator yangi rasm qo‘shadi | **sinovdan o‘tdi** | Brauzer: yuklash, nom, qirqish, sinab ko‘rish, saqlash → talaba tanlaydi. Unit: server tekshiruvlari |
| 15 | Administrator rasmni almashtiradi | **sinovdan o‘tdi** | Brauzer: almashtirish (v2), oldingisiga qaytish; tayyor muqova almashtirilib, talabaning kurs sahifasida ko‘rinadi, keyin asliga qaytadi |
| 16 | Tungi rejimda rasmlar tabiiy | **sinovdan o‘tdi** | Brauzer: 390 va 1366 px, rasmda `invert` filtri yo‘q, fon shaffof. Ekran rasmlari |
| 17 | Internet uzilganda sayt qotmaydi | **sinovdan o‘tdi** | Brauzer: tarmoq o‘chiq — rasm almashadi, «Internet yo‘q» xabari, tarmoq qaytgach serverga yoziladi. 06: server `503` — asl dizayn |
| 18 | Obuna tugaganda asl dizaynga qaytadi | **sinovdan o‘tdi** | 06 brauzer sinovi (to‘liq to‘plamda qayta o‘tdi) |
| 19 | Telefon va kompyuterda animatsiyalar | **qisman** | Brauzer: almashish bosqichlari, harakatni kamaytirish va kuchsiz qurilma rejimi. Ravonligi haqiqiy telefonlarda o‘lchanmagan |
| 20 | Sayt tezligi saqlangan | **qisman** | O‘lchov pastda. Kompyuterda va telefonda (4G) me’yorda. Sekin 4G’da LCP 7,4–7,7 s — 06 da ham 8,4 s edi, sabab ilova JS hajmi (07 dan oldingi holat) |

**Boshqa talablar:**

| Qism | Holat | Dalil |
|---|---|---|
| §3 Uch rasm, jins so‘ralmaydi, 06 tanlovlari saqlanadi | **sinovdan o‘tdi** | Unit: eski qiymatlar (fayl yo‘li) `boy`/`girl`/`neutral` ga o‘tadi, noma’lum qiymat rad etiladi |
| §4 Harakat: 300 ms, 0,97, 20%, 220–300 ms, qaytish, kontekst menyusi yo‘q, ← → | **sinovdan o‘tdi** (emulyatsiya) | Brauzer (barmoq, sichqoncha, klaviatura) |
| §5 Bir martalik ko‘rsatma va Kabinet → «Bosh sahifa rasmi» | **sinovdan o‘tdi** | Brauzer: bir marta chiqadi, matn va tugmani yopmaydi, almashtirgach yo‘qoladi va serverda yopiladi |
| §6 Serverda saqlash, internetsiz kutish, xato xabari; keyingi avtomatik tanlov qo‘lda tanlanganni bosmaydi | **sinovdan o‘tdi** | Brauzer va unit (`heroBy: manual`) |
| §7–§8 Kutubxona: yuklash, nom, tartib, yashirish, almashtirish, qirqish, standart, qaytish, sinab ko‘rish, foydalanish, arxiv, tarix | **sinovdan o‘tdi** | Unit (16) va brauzer |
| §9 «Daftar» ranglari va shriftlari, shaffof fon | **sinovdan o‘tdi** | Ekran rasmlari |
| §10 Zip’dagi 23 rasm (qayta chizilmadi) | **sinovdan o‘tdi** | Unit va brauzer |
| §11 Ikonkalar | **sinovdan o‘tdi** | Ikonkalar jadvali (pastda). Brauzer: «Daftar»da bezak emoji-rasmi qolmadi; asl dizayn «Daftar» ikonkalarini yuklamaydi |
| §12 Muqovalar | **sinovdan o‘tdi** | 13-holat |
| §13 Animatsiya 150–220 ms, harakatni kamaytirish, kuchsiz qurilma, doimiy harakat yo‘q | **sinovdan o‘tdi** | Brauzer: harakatni kamaytirish va `deviceMemory` 1 da animatsiya yo‘q |
| §14 Joylashuv 320–1920 px | **sinovdan o‘tdi** | Brauzer: 10 kenglik, yorug‘ va tungi; gorizontal aylantirish va ustma-ust tushish yo‘q; telefonda tartib to‘g‘ri; `object-fit: contain` |
| §15 Tezlik | **qisman** | Pastda |
| §16 Xavfsizlik | **sinovdan o‘tdi** | Unit: SVG, XML, HTML, soxta PNG, GIF, bo‘sh fayl, WEBP ichida JPEG, 4 MB dan katta, juda kichik, 8000 px dan katta, animatsiyali WebP — rad etiladi; EXIF/GPS o‘chadi; burilish to‘g‘rilanadi; faqat administrator |
| §17 PostgreSQL: fayl diskda, bazada faqat ma’lumot, zaxirada bor | **sinovdan o‘tdi** | PostgreSQL integratsiya: fayl `files` jadvali va diskda, `documents`da baytlar yo‘q, server qayta ishga tushgach saqlanadi, `il-../../etc/passwd` o‘qilmaydi |

**Tezlik o‘lchovi.**

- **Muhit:** ishlab chiqarish yig‘ilmasi (`next build` + `next start`), mustaqil rejim, mahalliy PostgreSQL 16, sun’iy talaba.
- **Brauzer:** Chromium. Har safar bo‘sh kesh bilan, 3 marta o‘lchanib, o‘rtachasi olindi.
- **Telefon:** 390×844, 4× sekin protsessor. Ikki tarmoq:
  - «4G» — 60 ms kechikish, 9 Mbit/s;
  - «sekin 4G» — 150 ms kechikish, 1,6 Mbit/s.
- **Kompyuter:** 1366×900, cheklovsiz.
- **Taqqoslash:** 06 (`bbd7e34`) xuddi shu skript bilan o‘lchandi.
- **INP:** 6–11 harakatdagi eng sekin javob. Harakatlar: «Keyingi rasm», «Rasm tanlash», Esc va asosiy tugma.

| Holat | LCP 06 → 07 | CLS 06 → 07 | INP 07 | Rasm hajmi 06 → 07 |
|---|---|---|---|---|
| «Daftar» bosh sahifa, telefon, 4G | 2,47 → 2,17–2,33 s (6 tadan 1 o‘lchov 2,52 s) | 0,001 → 0 | 72–88 ms (eng ko‘pi 120) | 752 → 361 KB |
| «Daftar» bosh sahifa, telefon, sekin 4G | 8,43 → 7,35–7,66 s | 0,001 → 0,001 | 64–88 ms (eng ko‘pi 128) | 752 → 361 KB |
| «Daftar» bosh sahifa, kompyuter | 0,57 → 0,64–0,66 s | **0,571 → 0** | 24–32 ms | 244 → 134 KB |
| «Daftar» kurs sahifasi (15 muqova), telefon, 4G | 2,94 → 2,20–2,58 s | 0,001 → 0 | 40–56 ms | 1363 → 618 KB |

- **Asl dizayn** (bosh sahifa):
  - kompyuterda CLS 0–0,007;
  - ilova ochilishi telefonda (4G): 06 da 1,81–2,28 s, 07 da 1,93–2,33 s — farq o‘lchov xatoligi ichida.
  - Asl dizaynning LCP brauzerda yuklanish logotipi bo‘lib qoladi, shuning uchun u jadvalda yo‘q.
- **JS (birinchi yuklanish):** 746 → 758 KB gzip (+12 KB, +1,6%).
- **Me’yorlar:**
  - LCP < 2,5 s — kompyuterda va telefonda (4G) bajarildi; sekin 4G’da yo‘q. Ilova o‘zi 5,7–6,1 s da ochiladi (758 KB JS) — 11-topshiriq;
  - CLS < 0,1 — bosh sahifa va kurs sahifasida bajarildi. Kurs sahifasidan ochilgan dars sahifasida CLS 0,15. U asl dizaynda ham xuddi shunday, 07 dan oldin ham bor edi — 08 yoki 11-topshiriq;
  - INP < 200 ms — bajarildi (eng ko‘pi 128 ms, telefonda 4× sekin protsessor bilan).
- Haqiqiy telefonda o‘lchanmagan.

**Ikonkalar auditi (§11).**

- «Daftar»dagi bezak emojilari bir xil uslubdagi SVG ikonkalarga almashdi:
  - 75 ta ikonka (lucide, 2 px chiziq);
  - `lib/daftar-icons.ts` (emoji → ikonka);
  - `scripts/daftar-icons.mjs` → `public/skins/daftar/icons/`, `app/daftar-icons.css`.
- Qayerlarda:
  - ball paneli, kutubxona, o‘yin maydoni;
  - kurs kartasi va kurs eshigidagi «💳 Bu kurs pullik», «⏳»;
  - profil ko‘rsatkichlari va sarlavhalari, hisobni o‘chirish, Premium;
  - sayt rasmlaridagi chizilgan emoji-rasmlar (💼 🍽 🤵 🥗 ☕ va boshqalar).
- O‘zgarmaganlar:
  - foydalanuvchi yozgan matn va emojilar;
  - asl dizayn — «Daftar» ikonkalari unda yuklanmaydi.

## 08 — qismlar bo‘yicha

Egasining qarorlari (2026-12-20):

- **Imtihon savollari:** «Ajrat». Administrator savolni «faqat imtihon uchun» belgilaydi — u mashqqa chiqmaydi, faqat yakuniy sinovda beriladi. Belgilanmaguncha hammasi avvalgidek ishlaydi.
- **Narx:** «Hammasi bepul». Yakuniy testga tayyorgarlik va yakuniy sinov (sertifikat bilan) tizimga kirgan hamma uchun bepul.
- **Xatolarim daftari:** «Mavzu testlari». 15 mavzu testidagi xatolar yig‘iladi; mashqda o‘sha mavzuning boshqa savollari izoh bilan beriladi; imtihon savollari berilmaydi. Arena xatolari — 09 da.
- **O‘tish chegarasi:** 60 % va undan ko‘p (avvalgi qaror).

| Qism | Nima | Holat |
|---|---|---|
| 08-1 | Yakuniy test: bepul, «faqat imtihon» savollari, server nazorati | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL) |
| 08-2 | Darsdan savol berish (murojaat) | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL). Standart yopiq — administrator ochadi |
| 08-3 | «Davom etish» va oxirgi joy | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL). Standart yopiq — administrator ochadi |
| 08-4 | Xatolarim daftari | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL). Standart yopiq — administrator ochadi |
| 08-5 | Kurs va mavzu sahifasi, ko‘ruvchi, muqovalar | **sinovdan o‘tdi** (mahalliy, demo). Alohida modul emas — mavjud kurs va dars sahifasining qismi |
| 08-6 | Sinovlar, ekran rasmlari, yakuniy hisobot | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL). §9 ro‘yxati — pastda, «08-6 tafsiloti» |

**08-1 tafsiloti:**

- Bo‘lim tizimga kirgan hamma uchun ochiq; mehmon nimalar borligini ko‘radi va «Kirish» tugmasini bosadi.
- «Yakuniy testga tayyorgarlik» endi sotilmaydi (server 410 qaytaradi). Eski xaridlar tarixda qoladi; administrator ularni ko‘radi.
- «Pullik xizmatlar» sahifasidagi karta «Bepul» deb ko‘rsatiladi va kurs ichidagi bo‘limga olib boradi.
- «Faqat imtihon uchun» belgisi:
  - administrator yuklashda hammasini yoki ro‘yxatda har bir savolni belgilaydi;
  - bunday savol mashqqa, aralash mashqqa va «Xatolarim»ga tushmaydi;
  - uning to‘g‘ri javobi talabaga hech qachon ko‘rsatilmaydi, natija tahlilida ham.
- Yakuniy sinov server nazoratida:
  - bir vaqtda bitta ochiq sinov — qayta kirilsa yoki boshqa qurilmadan ochilsa, o‘sha sinov, o‘sha savollar va o‘sha tugash vaqti qaytadi;
  - javoblar qurilmada va serverda saqlanadi (tanlangandan 1,2 soniya keyin);
  - vaqt tugagach yuborilgan javoblar olinmaydi — serverda vaqtida saqlanganlari hisoblanadi;
  - topshirish tranzaksiyada: ikki marta yoki ikki oynadan bir vaqtda yuborilsa ham bitta natija, bitta sertifikat, ball bir marta;
  - ochiq sinov savollarini mashq orqali tekshirib bo‘lmaydi, sinov tugaguncha mashq boshlanmaydi;
  - o‘tish aniq hisoblanadi: 45 tadan 26 tasi — o‘tmaydi, 27 tasi (60 %) — o‘tadi. Foiz pastga yaxlitlanadi.
  - administrator mavzuni tozalasa, eski ochiq sinov bo‘sh qaytmaydi — yangisi boshlanadi.
- Ochiq savol: urinishlar soniga cheklov yo‘q (avvalgidek). Kerak bo‘lsa, kunlik cheklovni egasi belgilaydi.

**08-2 tafsiloti — «Savol berish»:**

- Qayerda: dars panelida «Savol berish» tugmasi (faqat talabaga). Telefonda faqat belgi ko‘rinadi.
- Yuborishdan oldin nima biriktirilishi ko‘rsatiladi: kurs, mavzu raqami va nomi, slayd, vaqt.
  - Bu ma’lumotlar serverda dars id bo‘yicha olinadi — brauzer o‘zgartira olmaydi.
  - Dars talabaga ochilmagan bo‘lsa (yopiq yoki pullik kurs), savol ham qabul qilinmaydi.
- Kimga boradi (serverda aniqlanadi):
  1. kurs muallifi — haqiqiy o‘qituvchi bo‘lsa;
  2. bo‘lmasa — talaba guruhining o‘qituvchisi;
  3. bo‘lmasa yoki o‘qituvchi bloklangan bo‘lsa — administratorlar.
- Kim ko‘radi: talaba — faqat o‘zinikini; o‘qituvchi — faqat o‘ziga yo‘naltirilganini; administrator — hammasini. Boshqaning savoli «topilmadi» (404) — borligi ham bildirilmaydi. Talabaga boshqa talaba haqida hech narsa berilmaydi.
- Holatlar: Yuborildi → Ko‘rib chiqilmoqda (xodim ochdi) → Javob berildi → Yopildi. Talaba javobdan keyin yana yozsa — yana «Yuborildi».
- «Bugun»: javob kelsa — asl dizaynda «Eslatmalar»da, «Daftar»da «Bugungi ishlar»da karta. Bosilsa yozishma ochiladi. Xodimga — «Javob kutayotgan savollar: N ta».
- «Darsga qaytish» savol berilgan slaydni ochadi (`#lesson/<mavzu>/<slayd>` havolasi).
- Internet uzilsa: matn qurilmada qoralama bo‘lib turadi, aloqa tiklanganda o‘zi yuboriladi. Qayta yuborish ikkinchi savol ochmaydi (qoralama kaliti), xabar ham ikki marta yozilmaydi.
- Cheklovlar: matn 3–2000 belgi; bitta savolda 40 tagacha xabar; kuniga 10 ta yangi savol; bir talabada 60 tagacha saqlanadi (eng eski yopilganlari o‘chadi).
- Bildirishnoma: xodimga yangi savol, talabaga javob (telefon bildirishnomasi yoqilgan bo‘lsa). Xatosi savolni to‘xtatmaydi.
- Hisob o‘chirilsa — savollar ham o‘chadi.
- Saqlash: `site/lessonQ/<talaba>/<id>` va javob kutish ro‘yxati `site/lessonQWait/…`. Firebase rejimida — RTDB (Firestore kvotasi sarflanmaydi), mustaqil rejimda — PostgreSQL. Firebase’ga to‘g‘ridan-to‘g‘ri bog‘lanmagan.
- Pilot va ortga qaytarish:
  - standart **yopiq**: menyu, «Bugun», dars paneli, to‘g‘ridan-to‘g‘ri havola (`#savollar`) va API (404 `MODULE_DISABLED`) — hammasi yopiq;
  - administrator: «Sayt boshqaruvi → O‘quv materiallari → 💬 Dars bo‘limlari (sinov)» — Yopiq / Sinov guruhlari / Hammaga;
  - darhol o‘chirish: «Yopiq» yoki server sozlamasi `UNISTAY_MODULES=-lesson-questions`;
  - mustaqil rejimda modul `lesson-questions` ro‘yxatda yopiq: `UNISTAY_MODULES=+lesson-questions` bilan yoqiladi;
  - yopilganda yozilgan savollar o‘chirilmaydi; administrator ularni ko‘rishda davom etadi.
- Mavjud «Adminga xabar» o‘zgarmadi.
- Ma’lum cheklov: «Bugun»dagi xodim kartasi tejamkor so‘rov bilan olinadi. Roli faqat Firestore’da yozilgan xodimda karta chiqmasligi mumkin; «Savollar» sahifasi va bildirishnoma baribir ishlaydi.

**08-3 tafsiloti — «Davom etish»:**

- Nima saqlanadi: dars ochiq turganda oxirgi kurs, mavzu va slayd.
  - Slayd o‘zgargandan 1,5 soniya keyin va sahifadan chiqishda (boshqa sahifaga o‘tish, yopish, telefonni qulflash) yuboriladi.
  - Taqdimot o‘z joyini bildirmaguncha yozilmaydi — dars ochilishi bilan eski joy 1-slayd bilan almashib qolmaydi.
  - Har kurs uchun alohida joy va umumiy «oxirgi joy». Serverda saqlanadi, shuning uchun boshqa qurilmada ham o‘sha joy.
- Server tekshiradi:
  - faqat katalogdagi darslar (15 mavzu va nashr qilingan qo‘shimcha kurs darslari) — boshqa id 404;
  - kurs, mavzu raqami va nomi serverda dars id bo‘yicha olinadi — brauzer o‘zgartira olmaydi;
  - katalogda «yopiq» deb belgilangan kurs darsi talabaga yozilmaydi (403) va uning joyi ko‘rsatilmaydi. Hozir bunday kurs yo‘q, shuning uchun bu sinovda tekshirilmagan;
  - pullik kursga ruxsat joy yozilayotganda alohida tekshirilmaydi: dars sahifasi o‘zi ruxsatsiz ochilmaydi, joyda esa faqat kurs nomi va slayd raqami bor. Tavsiyalar ro‘yxatida ruxsatsiz pullik kurs chiqmaydi;
  - slayd raqami dars slaydlari sonidan oshmaydi.
- Qayerda ko‘rinadi:
  - asl dizayn — bosh sahifada birinchi karta: «Davom etish · kurs», «13-mavzu: nomi», «6-slayd / 18», progress chizig‘i va «Davom etish» tugmasi;
  - «Daftar» — «Bugungi ishlar»da birinchi qator va asosiy «Davom etish» tugmasi;
  - tugma aynan o‘sha slaydni ochadi (`#lesson/<mavzu>/<slayd>`).
- Bir nechta kurs: oxirgi davom ettirilgan kurs ko‘rsatiladi. Har kurs sahifasida — o‘sha kursning «Davom etish»i (08-5).
- Hali boshlamagan foydalanuvchi: «Hali kurs boshlamadingiz — siz uchun ochiq kurslar» — 3 tagacha ochiq kurs, har biri «Boshlash» bilan (yopiq va ruxsatsiz pullik kurslar chiqmaydi).
- «G‘oyadan ilk biznesgacha» kurs ichida qoladi — bosh sahifaga chiqarilmagan.
- Pilot va ortga qaytarish:
  - standart **yopiq**: hech narsa yozilmaydi, karta ko‘rinmaydi, API 404 `MODULE_DISABLED`; bosh sahifa avvalgidek;
  - administrator: «Sayt boshqaruvi → O‘quv materiallari → 💬 Dars bo‘limlari (sinov)» → «Davom etish» — Yopiq / Sinov guruhlari / Hammaga;
  - darhol o‘chirish: «Yopiq» yoki `UNISTAY_MODULES=-lesson-resume`; mustaqil rejimda `+lesson-resume` bilan yoqiladi;
  - yopilganda saqlangan joylar o‘chirilmaydi — qayta ochilsa o‘sha joydan.
- Saqlash: `site/lastPlace/<foydalanuvchi>` (Firebase rejimida RTDB, mustaqil rejimda PostgreSQL). Hisob o‘chirilsa — o‘chadi.
- Mavjud «O‘qish tarixi» (o‘qilgan slaydlar, eslatmalar) o‘zgarmadi.

**08-4 tafsiloti — «Xatolarim daftari»:**

- Qayerdan yig‘iladi: taqdimot ichidagi mavzu testlari. Testi bor 13 mavzu: 1–3 va 6–15 (4- va 5-mavzuda test emas, krossvord va masala).
  - Har javob saqlangach platformaga savol raqami va tanlangan variant yuboriladi. Buning uchun taqdimotning sayt nusxasiga bitta chaqiruv qo‘shiladi (`scripts/sync-legacy.mjs`). Asl fayllar va test dvigateli o‘zgarmadi.
  - To‘g‘ri-noto‘g‘rini server o‘z bankidan tekshiradi. Administrator savollarni almashtirgan bo‘lsa — yangi savollardan; eski savollar bilan boshlangan test yozilmaydi.
  - Yozma (ochiq) savolda — sahifaning o‘z tekshiruvi natijasi olinadi.
  - Keyinroq testda o‘sha savolga to‘g‘ri javob berilsa — daftardan chiqadi.
  - Internet uzilsa, javoblar qurilmada navbatda turadi va aloqa tiklanganda yuboriladi.
- «Bugun» (ertasi kuni, Toshkent vaqti bilan):
  - asl dizaynda karta: «Bugun 5 daqiqa mashq qiling» — «Kecha 3 ta savolda xato qilgansiz. Ularni takrorlab, bilimingizni mustahkamlang.» — «Mashqni boshlash →»;
  - «Daftar»da «Bugungi ishlar» qatori («Mashq»);
  - kechagidan oldingi xato bo‘lsa — «Oldingi kunlarda …»;
  - bugun mashq yakunlansa, karta yangi xatogacha ko‘rinmaydi; boshlangan mashq bo‘lsa — «Boshlangan mashqni yakunlang».
- Mashq (`#mashq`):
  - 6 tagacha savol — o‘sha mavzularning **boshqa** test savollari, mavzular navbatma-navbat;
  - xato qilingan savolning o‘z javobi ochilmaydi — talaba uni mavzu testida qayta ishlaydi;
  - to‘g‘ri variant va izoh faqat javobdan keyin serverdan keladi;
  - har savolga bitta javob (ikkinchisi olinmaydi); qayta yuklansa yoki boshqa qurilmada — o‘sha mashq;
  - savollar faqat darsga ruxsati bor foydalanuvchiga beriladi (taqdimotning o‘zi kabi);
  - ball, XP va baho berilmaydi; yakuniy imtihon banki ishlatilmaydi.
- Pilot va ortga qaytarish:
  - standart **yopiq**: javoblar yuborilmaydi, karta yo‘q, `#mashq` — «Bu bo‘lim hozircha yoqilmagan», API 404 `MODULE_DISABLED`;
  - administrator: «Dars bo‘limlari (sinov)» → «Xatolarim daftari» — Yopiq / Sinov guruhlari / Hammaga;
  - darhol o‘chirish: «Yopiq» yoki `UNISTAY_MODULES=-mistakes`; mustaqil rejimda `+mistakes` bilan yoqiladi;
  - yopilganda daftar o‘chirilmaydi.
- Saqlash: `site/mistakes/<foydalanuvchi>` (Firebase rejimida RTDB, mustaqil rejimda PostgreSQL). Bitta foydalanuvchida 150 tagacha xato (eng eskisi chiqadi). Hisob o‘chirilsa — o‘chadi.
- Bilib qo‘yish kerak:
  - mavzu testi savollari va javoblari eski dizayn bo‘yicha avvaldan brauzerga yuklanadi (darsga ruxsat bilan). Mashqdagi izohlar yangi ochiqlik yaratmaydi;
  - «Restoran» kursi testlari qo‘shilmagan;
  - menyuda alohida havola yo‘q: «Bugun» kartasi yoki `#mashq` orqali.

**08-6 tafsiloti — qabul sinovi (08-prompt, 9-bo‘lim):**

| Talab | Qayerda tekshiriladi |
|---|---|
| Oddiy va Premium foydalanuvchi | `acceptance-08.test.ts`: Premiumsiz talaba savol beradi, «Davom etish» va yakuniy imtihon ishlaydi; «Daftar» dizayni serverda rad etiladi (403), Premiumda ochiladi. Brauzerda: `exam.spec.ts` (bepul tayyorgarlik, Premium to‘lovi), `skins.spec.ts` |
| Talaba va mustaqil foydalanuvchi | `acceptance-08.test.ts`: guruhsiz foydalanuvchi kursga ruxsatsiz savol bera olmaydi (403), imtihon bepul; ruxsat berilgach savol administratorlarga boradi, joy eslab qolinadi. `mistakes.test.ts` (kursga kirmagan mustaqil o‘quvchiga mashq yo‘q), `course-access.spec.ts` (kursga kirish so‘rovi) |
| O‘qituvchi | `course-page.spec.ts` (shaxsiy kartasiz kurs sahifasi), `lesson-questions.spec.ts` (biriktirilmagan o‘qituvchi yozishmani ko‘rmaydi), `lesson-questions.test.ts` (yo‘naltirish: guruh o‘qituvchisi → kurs muallifi → administratorlar) |
| Telefon va kompyuter | `course-page.spec.ts` (390 px), `resume.spec.ts`, `mobile-layout.spec.ts`; ekran rasmlari ikkalasida |
| Ikkala dizayn | `course-page.spec.ts`, `resume.spec.ts`, `lesson-questions.spec.ts`, `mistakes.spec.ts` — asl va «Daftar» |
| Ikki xil kurs | `course-page.spec.ts` va `course-page.test.ts` (asosiy fan va pullik restoran kursi), `resume.test.ts` |
| Internet uzilishi | `lesson-questions.spec.ts` (savol qurilmada qoladi, bir marta yuboriladi), `course-page.spec.ts` (xabar yuborilmaydi, ogohlantirish), `mistakes.spec.ts` (xato keyinroq yuboriladi). Yakuniy imtihon javoblari serverda ham saqlanadi — `exam.spec.ts` (qurilma xotirasi tozalansa ham qaytadi) |
| PDF ochilmasligi | `course-page.spec.ts`: PDF va taqdimot fayli xatosi — sahifa ishlayveradi, «Qayta urinish», «Muammo haqida xabar berish» |
| Takroriy imtihon natijasi | `exam.test.ts` va `exam-postgres.test.ts` (ikki varaqdan bir vaqtda — bitta natija), `acceptance-08.test.ts` (mustaqil foydalanuvchi), brauzerda `exam.spec.ts`: o‘sha topshirish qayta yuborilsa — o‘sha natija, o‘sha sertifikat, natijalar soni o‘zgarmaydi |
| Boshqa foydalanuvchining yozishmasi | `lesson-questions.test.ts` va `lesson-questions-postgres.test.ts` (boshqa talaba va biriktirilmagan o‘qituvchiga 404, soxta kalit bilan ham), `lesson-questions.spec.ts` (brauzerda o‘qituvchi), `support.test.ts` |

- Topilgan va tuzatilgan: asl dizaynda kurs sahifasidagi «Davom etish» tugmasi binafsha fonda to‘q matn bilan chiqardi (umumiy `a { color: inherit }` qoidasi). Endi oq; `course-page.spec.ts` buni tekshiradi.
- Ekran rasmlari: `docs/unistay/screenshots-08/` — 16 ta (kompyuter 1366×900, telefon 390 px ×2, ikkala dizayn). Demo o‘qituvchi ismi rasmlarda «O‘qituvchi» deb yashirilgan.

**08-5 tafsiloti — kurs va mavzu sahifasi, dars oynasi, muqovalar:**

- Kurs sahifasi («Mavzular»), yangi «Kurs holati» bloki. Ma’lumoti yo‘q band chiqmaydi.
  - Fan o‘qituvchisi — asosiy fanda.
  - O‘zlashtirish darajasi — mavzu testida 60 % va undan ko‘p olingan mavzular ulushi.
    - Sahifani ochish, oxirgi slaydga o‘tish yoki o‘qish vaqti hisoblanmaydi.
    - Kartochkada «O‘zlashtirildi» belgisi, filtrda «O‘zlashtirilgan».
    - Eski «Tugallangan» filtri endi «O‘qib chiqilgan» (barcha slaydlar ko‘rilgan).
  - Tugatilgan mavzular — o‘zlashtirilganlar; yonida alohida «o‘qib chiqilgan» soni.
  - Davom etayotgan mavzu va «Davom etish». Joy shu tartibda tanlanadi:
    1. shu kurs bo‘yicha serverdagi oxirgi joy (08-3 bo‘limi yoqilgan bo‘lsa);
    2. o‘qish tarixidagi oxirgi slayd;
    3. keyingi o‘zlashtirilmagan ochiq mavzu («Boshlash»).

    Yopiq yoki to‘lanmagan mavzu tavsiya qilinmaydi.
  - Testlar va topshiriqlar soni (restoran kursida — yakuniy imtihonlar ham).
  - Sertifikat shartlari:
    - asosiy fan: yakuniy test — har mavzudan 3 savol, 60 daqiqa, 60 % — QR-kodli sertifikat, bepul; testga havola bor;
    - restoran kursi: kursning kirish sharti.
  - Mehmon, o‘qituvchi va administratorga shaxsiy kartalar chiqmaydi.
  - Restoran kursida test natijasi hisoblanmaydi. Shuning uchun o‘zlashtirish kartasi yo‘q, «tugatilgan» — barcha slaydlari ko‘rilgan mashg‘ulot.
- Mavzu tarkibi — har mavzu kartochkasi ostida, yopiq turadi.
  - Bo‘limlar 08-prompt tartibida. Faqat materiali borlari chiqadi; bir vaqtda bittasi ochiq.
  - Manba — taqdimot slayd sarlavhalari:
    - `lib/topic-outline.generated.json` — yig‘ishda `scripts/sync-legacy.mjs` yaratadi, gitda yo‘q;
    - ajratish qoidasi — `lib/topic-outline.ts`;
    - faylda faqat sarlavhalar: dars matni va test savollari yo‘q.
  - Har band darsning o‘sha slaydini ochadi (masalan, `#lesson/m1/18`). Ruxsat dars ochilganda serverda tekshiriladi. Yopiq yoki to‘lanmagan mavzuda bandlar havolasiz.
  - «Mustaqil topshiriq»: slaydlar, restoran rejasidagi amaliy topshiriq, 8-mavzuda «Topshiriqni yuborish».
  - «Mavzu testi»: 60 % qoidasi va talabaning natijasi.
  - «Qo‘shimcha materiallar»: video dars, faktlar, resurslar, PDF. PDF uchun avval darsga ruxsat olinadi.
  - «O‘qituvchiga savol berish» — «Savol berish» bo‘limi (08-2) talabaga ochiq bo‘lsa.
  - Bilib qo‘yish kerak:
    - bo‘limga ajratish sarlavhadagi so‘zlarga qarab («Namuna», «Misol:», «Amaliy topshiriq» va h.k.). Yangi taqdimotda sarlavha boshqacha yozilsa, slayd «Nazariy ma’lumot»ga tushadi;
    - sarlavhalar pullik kursda ham ko‘rinadi, mazmuni esa yopiq.
- Dars oynasi.
  - Avvaldan bor edi:
    - oldingi va keyingi slayd, slayd raqami va tanlash;
    - to‘liq ekran, slaydni ekranga sig‘dirish;
    - xatcho‘p va qaydlar («Aa»);
    - telefonda surish, ← →;
    - video va PDF yuklab olish (ruxsat bo‘yicha), internetsiz o‘qish nusxasi.
  - Qo‘shildi:
    - «Chalg‘ituvchilarni yashirish» — qurilmada eslab qolinadi;
    - tungi va kunduzgi rejim tugmasi;
    - «Matn o‘lchami» endi slaydlarga ham qo‘llanadi;
    - klaviaturada Home, End, PageUp, PageDown.
  - Fayl ochilmasa, «Material ochilmadi» oynasi chiqadi:
    - sababi yoziladi;
    - «Qayta urinish» — sahifa yangilanmaydi;
    - «Muammo haqida xabar berish» — «Adminga xabar»ga texnik murojaat: kurs, mavzu, slayd va xato matni.

    Qachon chiqadi: taqdimot fayli kelmasa — 45 soniyadan keyin, server xato sahifasi qaytarsa — 15 soniyadan keyin. Boshqaruv tugmalari ishlayveradi. Internet yo‘q bo‘lsa xabar yuborilmaydi, ogohlantirish chiqadi.
- Muqovalar.
  - Kurs va mavzu ID bo‘yicha boshqariladi (07). Asosiy fanning 15 ta «Daftar» muqovasi bog‘langan.
  - Rasmi yo‘q mavzuga vaqtinchalik muqova: kurs ranglari, raqam va nom; emoji yo‘q.
  - Kerakli rasmlar ro‘yxati — `RASMLAR.md`, 8-bo‘lim (restoran kursining 12 ta «Daftar» muqovasi).
- Yoqish va o‘chirish:
  - bu qismlar alohida modul emas — mavjud kurs va dars sahifasining bir qismi;
  - serverda yangi yozuv yo‘q (faqat qurilmada «chalg‘ituvchilarni yashirish» tanlovi);
  - ortga qaytarish — 08-5 commitini `git revert`.

## 09 — qismlar bo‘yicha

Egasining qarorlari (2026-12-21):

- **Arena tuzilishi** (avvalgi qaror): bitta «Jonli test», ichida turlar — klassik, Jamoaviy poyga, Brendni top. Qolgan o‘yinlar yopiladi, natijalar saqlanadi.
- **Vositalar:** «Vositalar qolsin». EduMetod’ning o‘yin bo‘lmagan vositalari, metodlari va saytlari alohida «Vositalar» bo‘limida qoladi, ball berilmaydi.
- **Tezlik bali:** «Kichik tezlik bonusi». To‘g‘ri javob — 100 ball, tezlik bonusi ko‘pi bilan +20 (20 %), vaqtni server o‘lchaydi.
- **Talaba xonasi:** talaba ochiq xona ocha oladi; natija faqat xonada, Arena bali va reytingga qo‘shilmaydi.
- **Poyga bali:** promptdagi formula — to‘g‘ri javob berganlar / raund boshidagi a’zolar × 100; yakuniy natija — raundlar o‘rtachasi; tezlik ustunlik bermaydi; teng natijada o‘rin bo‘linadi.

| Qism | Nima | Holat |
|---|---|---|
| 09-1 | Mavjud Arena kodi auditi va reja | **bajarildi** |
| 09-2 | Server dvigateli: xona, kod, vaqt, ball, poyga, saqlash (xotira va PostgreSQL) | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL). Standart yopiq |
| 09-3 | Eski o‘yinlarni yopish (menyu, qidiruv, havolalar, bosh sahifa, server), natijalarni saqlash | **sinovdan o‘tdi** (mahalliy: unit va brauzer). Ortga qaytarish — `NEXT_PUBLIC_ARENA_OLD_GAMES=open` |
| 09-4 | Arena bosh sahifasi va xona interfeysi (asl va «Daftar» dizayni) | **sinovdan o‘tdi** (mahalliy brauzer: kompyuter va telefon, asl va «Daftar»). Standart yopiq |
| 09-5 | O‘qituvchi hisoboti, Excel va PDF, «Xatolarim daftari» | **sinovdan o‘tdi** (mahalliy: hisobot, CSV, talabaga 403). PDF — brauzerning chop etish oynasi orqali, avtomatik sinovda tekshirilmagan |
| 09-6 | Sinovlar, ekran rasmlari, yakuniy hisobot | **bajarildi** (mahalliy). Jonli saytda (2026-12-21) |

**09-1 tafsiloti (audit):**

- Eski Arena: `components/games.tsx` — EduMetod katalogi va 7 ta o‘yin (poyga, biznes, brendni top, puzzle, eski jonli test, yozuv marafoni, krossvord), «Interaktiv o‘yinlar» (12 ta), kunlik jonli test (`/api/live`, `kahoot/*`), eski `arena.html` (iframe).
- Eski poyga (`lib/server/race.ts`) — bitta umumiy o‘yin (`site/race/current`), parallel xona yo‘q.
- Eski jonli xonalar (`components/edu/room.ts`) brauzerdan to‘g‘ridan-to‘g‘ri Firebase RTDB’ga yozadi, to‘g‘ri javob boshlovchining brauzerida turadi. 09 talabiga (server nazorati, Firebase’ga yangi bog‘liqlik yo‘q) mos emas, shuning uchun yangi dvigatel yozildi. Eski kod o‘chirilmadi.
- Mustaqil rejimda `site/*` — bitta umumiy JSON yozuv (qator qulfi bilan). 40 kishi bir vaqtda javob yozsa navbat bo‘lardi, shuning uchun Arena’ga alohida jadvallar kerak.

**09-2 tafsiloti (server dvigateli):**

- Kod:
  - `lib/arena/core.ts` — qoidalar (bal, jamoalar, o‘rinlar, taxallus);
  - `lib/server/arena/engine.ts` — dvigatel;
  - `lib/server/arena/store.ts` — umumiy interfeys va xotira / `site/arenaLive` ombori;
  - `lib/server/arena/pg-store.ts` va `db/migrations/0005_arena.sql` — PostgreSQL;
  - `app/api/arena/route.ts` — API.
- Yoqish: administrator → «Dars bo‘limlari» → «Arena: Jonli test» (yopiq / sinov guruhlari / hamma). Mustaqil rejimda qo‘shimcha `UNISTAY_MODULES=+arena`. Darhol o‘chirish: «Yopiq» yoki `UNISTAY_MODULES=-arena`.
- Xavfsizlik:
  - Ball faqat serverda; mijoz yuborgan ball rad etiladi (qat’iy sxema).
  - Javob foydalanuvchi + xona + savolga bog‘langan, ikkinchisi yozilmaydi (PostgreSQL’da birlamchi kalit).
  - Vaqt serverda: qayta ulanganda taymer qaytadan boshlanmaydi.
  - To‘g‘ri javob va izoh savol yopilmaguncha yuborilmaydi.
  - Kod vaqtinchalik (6 raqam), xona tugagach bo‘shaydi. 8 ta noto‘g‘ri urinishdan keyin 5 daqiqa kutish.
  - Yopiq xonaga faqat tanlangan guruh kiradi. Xonani faqat egasi boshqaradi (administrator ko‘radi va bekor qiladi).
  - Yakunlash ikki marta bosilsa ham ball bir marta yoziladi.
  - Audit: ochish, boshlash, yakunlash, bekor qilish, boshqa guruh rad etilgani, kod urinishlari cheklovi.
  - PostgreSQL’da ilova roli berilgan ballni va javobni o‘zgartira olmaydi.
- Maxfiylik: ro‘yxatlarda va katta ekranda faqat taxallus («Madina E.» yoki o‘zi yozgan, telefon raqami qabul qilinmaydi). Shaxsiy natija faqat o‘ziga, to‘liq hisobot — xona egasi va administratorga.
- Tejamkorlik: mijoz versiya raqamini yuboradi, o‘zgarmagan bo‘lsa javob qisqa. Sozlama 5 soniya, ishtirokchi va javoblar bir server nusxasida 1 soniya keshlanadi. Faollik belgisi 15 soniyada bir marta yoziladi.
- Arena bali alohida (`arena_points`), XP va rasmiy bahoga qo‘shilmaydi. Mavzu testidan olingan savoldagi xato «Xatolarim daftari»ga yoziladi (bo‘lim ochiq bo‘lsa).
- Sinovlar (sun’iy ma’lumot):
  - `tests/arena.test.ts` — 11 ta: 40 ishtirokchi, ikki parallel xona, takroriy javob, ikki qurilma, boshqa guruh, kod taxmini, muddati o‘tgan kod, uzilib qaytish, poyga formulasi va bo‘sh jamoa, talaba xonasi, yopiq holat.
  - `tests/arena-postgres.test.ts` — PostgreSQL: modul yoqilmaguncha yopiq; 40 kishi bir vaqtda — 42 ta qo‘shilish so‘rovi 50 ms, 80 ta javob (har kim ikki qurilmadan) 111 ms (bitta jarayon, mahalliy baza). Har kishidan 1 ta javob yozildi; ikki marta yakunlashda ball bir marta; qayta ishga tushgach holat saqlandi; ilova roli ballni o‘zgartira olmadi.
  - Bu raqamlar mahalliy kompyuterdagi o‘lchov, kafolatlangan sig‘im emas.
- Ma’lum cheklovlar:
  - Kod urinishlari cheklovi bitta server jarayoni xotirasida (UZCLOUD’dagi bitta jarayon uchun yetarli, bir nechta nusxada umumiy emas).
  - «Brendni top» belgilari ochiq `brands.json` faylida bor: belgini fayl bilan solishtirib javobni topish nazariy jihatdan mumkin.

**09-3 tafsiloti (eski o‘yinlar yopildi):**

- Yopildi:
  - 7 ta eski o‘yin: poyga, biznes, eski «Brendni top», puzzle, eski jonli test (PIN), yozuv marafoni, krossvord;
  - «Interaktiv o‘yinlar» va «Boshqa o‘yinlar» bo‘limlari, boshqa bo‘limlardagi o‘yin ko‘rinishidagi bandlar (millioner, bingo, qutilar, escape, battle, leaderboard);
  - kunlik avtomatik jonli test va kunlik poyga (e’lon, eslatma, avtomatik tuzish);
  - eski `arena.html`.
- Qayerda yopildi:
  - menyu va qidiruv (katalogdan olib tashlanadi), bosh sahifa («O‘yinlar» → «Arena»);
  - eski havolalar (`#arena/t/<o‘yin>`, `#arena/play/live`, `#arena/jonli`, `/poyga`, `/legacy/arena.html`) → «Bu o‘yin yopildi» xabari;
  - server: `proxy.ts` va `/api/race`, `/api/live` route’lari — yozish so‘rovi `410 GAME_CLOSED` (ikki qatlam); `liveGame` → yo‘q, `manageLive` → 410, `liveTopUp` hech narsa qilmaydi;
  - Sayt boshqaruvi → Jonli test — ogohlantirish va eski natijalar.
- Saqlandi:
  - eski natijalar va ballar o‘chirilmadi, o‘qish (GET) ochiq; umumiy kod o‘chirilmadi;
  - o‘yin bo‘lmagan vositalar — «Arena → Dars vositalari» (metodlar, so‘rovnoma, so‘zlar buluti, savol-javob, talaba xizmatlari, foydali saytlar), ball berilmaydi;
  - jonli auditoriya vositalari (`#arena/j/<PIN>`, `#arena/h/poll|cloud|qa…`) va o‘z testini yolg‘iz mashq qilish.
- Ortga qaytarish: `NEXT_PUBLIC_ARENA_OLD_GAMES=open` va qayta yig‘ish — eski o‘yinlar avvalgidek ochiladi.

**09-4 tafsiloti (Arena sahifalari):**

- `#arena`, talaba: kod va ixtiyoriy taxallus, QR havola (`#arena/kod/<kod>`), faol sessiyalar, oxirgi natijalar, takrorlash kerak mavzular (darsga havola), Arena bali («XP va bahoga qo‘shilmaydi»).
- `#arena`, o‘qituvchi: xona ochish (Jonli test, Jamoaviy poyga, Brendni top), oldingi sessiyalar va hisobotlar, savollar to‘plami, dars vositalari.
- Xona ochish (`#arena/yangi`): mavzular, o‘z to‘plami yoki «Mening testlarim (shu qurilmada)»; savollar soni; vaqt; guruhlar (yopiq xona); natijani ko‘rsatish (har savoldan keyin / oxirida / faqat o‘ziga); poyga uchun jamoalar soni.
- Xona (`#arena/xona/<id>`):
  - kutish xonasi: kod, QR, havolani nusxalash, taxalluslar;
  - savollar birma-bir, taymer server vaqti bilan;
  - «Javob qabul qilindi» faqat server tasdiqlagandan keyin; aloqa uzilsa «hali qabul qilinmadi» va «Qayta yuborish», internet qaytganda bir marta avtomatik yuboriladi;
  - savol yopilgach (sozlamaga ko‘ra): to‘g‘ri javob, qisqa izoh, guruh natijasi, eng ko‘p tanlangan xato;
  - oxirida shaxsiy natija va takrorlash kerak mavzular;
  - «Katta ekran» rejimi (Esc bilan chiqiladi), jamoa belgisi (nom, rang, ikonka).
- Dizayn: asl va «Daftar», 320–1440 px, qorong‘i rejim; «harakatni kamaytirish» sozlamasida animatsiya yo‘q.

**09-5 tafsiloti (o‘qituvchi hisoboti):**

- `#arena/hisobot/<id>` — faqat xona egasi va administrator (talabaga 403).
- Ichida: ishtirokchilar soni, o‘rtacha natija va ball, savollar bo‘yicha to‘g‘ri foiz va eng ko‘p xato, eng qiyin savollar, qayta tushuntirish kerak mavzular, jamoalar, ishtirokchilar (taxallus bilan).
- Eksport: Excel (CSV, UTF-8) — ishtirokchilar va savollar; PDF — brauzerning chop etish oynasi.
- Mavzu testidan olingan savoldagi xato «Xatolarim daftari»ga yoziladi (bo‘lim ochiq bo‘lsa, 09-2).

**09-6 tafsiloti (sinovlar, sun’iy ma’lumot):**

- Unit (PostgreSQL bilan): 94 fayl — 92 o‘tdi, 2 tasi o‘tkazib yuborildi; 539 ta sinov — 528 o‘tdi, 11 tasi emulyator talab qiladi (o‘tkazib yuborildi), xato yo‘q.
  - `tests/arena.test.ts` (11 ta) va `tests/arena-postgres.test.ts` — 09-2 da (40 ishtirokchi, ikki parallel xona, takroriy javob, ikki qurilma, boshqa guruh, kod taxmini, muddati o‘tgan kod, uzilib qaytish, poyga formulasi, ikki marta yakunlash).
  - Yangi `tests/arena-closed.test.ts` (5 ta): yopiq ro‘yxat, proxy yo‘naltirishi va 410, route’dagi ikkinchi qatlam, kunlik o‘yin e’lon qilinmasligi, eski poyga natijasi yopilgandan keyin ham o‘qilishi.
  - Eski jonli test va poyga sinovlari (`race`, `live-admin`, `news`, `push`, `live-player`) ortga qaytarish bayrog‘i bilan ishlaydi.
- Tur tekshiruvi (`tsc`) — xatosiz.
- Brauzer:
  - yangi `tests/browser/arena.spec.ts` (6 ta): QR havola bilan kirish, aloqa uzilganda javob «qabul qilindi» deb ko‘rsatilmasligi, ochiq savolda to‘g‘ri javob yuborilmasligi, hisobot va CSV’da ism-familiya yo‘qligi, poyga formulasi, offlayn va qaytish (taymer qayta boshlanmaydi, yangi ishtirokchi qo‘shilmaydi), eski o‘yinlar yopilgani (10 ta yo‘l, API, menyu), «Daftar» va telefon (yonga surilish yo‘q), Arena o‘chiq holati;
  - `backoffice.spec.ts` — yopiq holatda ogohlantirish va 410;
  - eski o‘yin sinovlari (games, race, live-player, arena-online, biznes, native’dagi 3 tasi, edu’dagi PIN, backoffice’dagi 2 tasi) faqat ortga qaytarish bayrog‘i bilan ishlaydi;
  - to‘liq brauzer to‘plami yangi ishga tushirilgan demo serverda: 43 fayl, 179 ta sinov: 151 o‘tdi, 0 yiqildi, 28 tasi o‘tkazib yuborildi — 3 tasi Firebase emulyatorini talab qiladi, 25 tasi eski o‘yin sinovlari (faqat ortga qaytarish rejimida ishlaydi) (14,3 daqiqa);
  - ortga qaytarish rejimi (`NEXT_PUBLIC_ARENA_OLD_GAMES=open`, server shu bayroq bilan qayta ishga tushirildi): eski o‘yin sinovlari bor 11 fayl, 67 ta sinov: 59 o‘tdi, 7 tasi o‘tkazib yuborildi (yopiq holat sinovlari), 1 tasi yiqildi — `platform.spec.ts:366` (eski talaba tizimiga kirish, «Google kirish serveriga ulanib bo‘lmadi»; Arena’ga aloqasi yo‘q), alohida ikki marta qayta yurgizilganda ikkalasida o‘tdi.
- Ekran rasmlari: `docs/unistay/screenshots-09/` — 19 ta (kompyuter 1366×900, telefon 390 px ×2; asl va «Daftar»). Demo o‘qituvchi ismi «O‘qituvchi» deb yashirilgan.

**09 — yakuniy hisobot:**

- Bajarildi:
  - Arena’da faqat «Jonli test» qoldi, ichida 3 tur: klassik, Jamoaviy poyga, Brendni top. Boshqa o‘yinlar yopildi, yangi o‘yin qo‘shilmadi;
  - ball, vaqt, javob va natija faqat serverda; xona kodi vaqtinchalik, QR bilan;
  - o‘qituvchi hisoboti, Excel (CSV) va PDF;
  - talaba ham xona ochadi — natija faqat xonada, Arena bali va reytingga qo‘shilmaydi;
  - Arena bali alohida: XP va rasmiy bahoga qo‘shilmaydi (tasdiqlangan akademik qoida yo‘q).
- O‘zgargan fayllar (`studyquest/`):
  - yangi: `lib/arena/core.ts`, `lib/arena/types.ts`, `lib/arena/closed.ts`, `lib/server/arena/engine.ts`, `lib/server/arena/store.ts`, `lib/server/arena/pg-store.ts`, `db/migrations/0005_arena.sql`, `app/api/arena/route.ts`, `components/arena/*` (api, art, home, room, create, report, bank, page), `app/arena.css`;
  - o‘zgargan: `proxy.ts`, `app/api/race/route.ts`, `app/api/live/route.ts`, `lib/server/news.ts`, `lib/server/live-admin.ts`, `lib/server/mistakes.ts`, `lib/learn.ts`, `lib/server/learn-config.ts`, `lib/unistay/modules.ts`, `lib/i18n.ts`, `app/layout.tsx`, `components/games.tsx`, `components/dashboard.tsx`, `components/daftar-home.tsx`, `components/edu/*` (hub, ui, join, practice, tools-kit), `components/backoffice/*` (index, live-admin, push-admin);
  - sinovlar: `tests/arena*.test.ts`, `tests/browser/arena.spec.ts` va yuqorida aytilgan eski sinovlar.
- Xavfsizlik:
  - mijoz yuborgan ball rad etiladi (qat’iy sxema); javob foydalanuvchi + xona + savolga bog‘langan, bittadan ortiq yozilmaydi (ikki qurilmadan ham);
  - to‘g‘ri javob va izoh savol yopilmaguncha yuborilmaydi;
  - kod taxminlari cheklangan (8 ta xato → 5 daqiqa), muddati o‘tgan kod ishlamaydi;
  - yopiq xonaga faqat tanlangan guruh; xonani faqat egasi boshqaradi; hisobot faqat egasi va administratorga;
  - yakunlash ikki marta bosilsa ham ball bir marta; audit yozuvi;
  - katta ekranda va CSV’da faqat taxallus; xatolar faqat talabaning o‘ziga va o‘qituvchiga;
  - eski o‘yinlar ikki qatlamda yopilgan (proxy va route).
- Qolgan bo‘shliqlar:
  - jonli serverda, jonli bazada, haqiqiy sinfda va haqiqiy telefonlarda sinalmagan. Jonli saytda RTDB o‘chiq — Firebase rejimida Arena u yerda ishlamaydi; asosiy yo‘l — UZCLOUD (PostgreSQL);
  - sig‘im raqamlari (40 kishi: 42 qo‘shilish 50 ms, 80 javob 111 ms) — mahalliy o‘lchov, kafolat emas;
  - kod taxmini cheklovi bitta server jarayoni xotirasida;
  - Arena sozlamasi server nusxasida 5 soniya keshlanadi — o‘chirish 5 soniyagacha kechikadi;
  - administrator xonaga ishtirokchi sifatida kira oladi (sinovda ishlatilgan);
  - «Brendni top» belgilari ochiq `brands.json` faylida;
  - Excel — CSV fayl (.xlsx emas), PDF — chop etish oynasi orqali;
  - eski o‘yinlar ortga qaytarilsa, yopiq holat sinovlari o‘tkazib yuboriladi (va aksincha).
- Ortga qaytarish:
  - Arena: administrator → «Dars bo‘limlari» → «Arena: Jonli test» → «Yopiq» (5 soniyagacha); mustaqil rejimda `UNISTAY_MODULES=-arena`;
  - eski o‘yinlar: `NEXT_PUBLIC_ARENA_OLD_GAMES=open` va qayta yig‘ish;
  - kod: `git revert` — `dc84931`, `6295823`, `52c9d8f`, `ffbabff` (tarix o‘chirilmaydi). Migratsiya 0005 faqat yangi jadvallar qo‘shadi, eski ma’lumotga tegmaydi.

## 10 — qismlar bo‘yicha

Egasining 10-prompti: `docs/unistay/prompts/10-admin.txt`. Ish 2026-12-22 da boshlandi va shu kuni yakunlanib, jonli saytga chiqarildi (`ffd90a3`).

### Audit (boshlanish holati)

| Bo‘lim | Bor edi | Yetishmayotgani |
|---|---|---|
| Admin paneli | «Sayt boshqaruvi» kartochkalari, ustida 3–4 ta sonli «Bugungi ishlar» | Ro‘yxat, holat, mas’ul, muddat, qo‘lda vazifa, filtr yo‘q edi. Uzilgan manba «—» bo‘lib chiqardi |
| Rollar | Talaba, o‘qituvchi, administrator; mustaqil rejimda yana ijrochi, mentor, moderator | Kutubxona mas’uli, yordam xodimi, bosh administrator farqi yo‘q edi |
| O‘zgarishlar jurnali | Oxirgi 50 amal: mavzu, kurs ruxsati, to‘lov | Qolgan boshqaruv amallari yozilmasdi |
| Parallel tahrir | Buyurtma va savollar tranzaksiyada | Kutubxona, xizmat sozlamasi, e’londa oxirgi yozgan ustun kelardi |
| Murojaatlar (08) | Savol, javob, yopish | Boshqa xodimga biriktirish, qayta ochish, ichki izoh yo‘q edi. Arena bo‘yicha xabar yuborish joyi umuman yo‘q edi |
| Xizmatlar | 13 yo‘nalish, yozishma, fayl, chek | Narx, natija, ijrochi, shartlar nusxasi yo‘q edi. Hamma buyurtma «Sun’iy intellekt yordamida tayyorlanmoqda» deb turardi |
| Kutubxona | PDF, havola, muqova, Premium, o‘qish joyi, sevimlilar | Qoralama, tekshirish, arxiv, fayl versiyasi, kurs va mavzu, huquq turi, muammo xabari yo‘q edi |
| E’lonlar | Hammaga bitta oyna, tugash vaqti | Auditoriya, boshlanish vaqti, muhimlik, oldindan ko‘rish yo‘q edi |
| Tizim holati | Zaxira va baza alohida sahifalarda | Bitta umumiy sahifa yo‘q edi |
| Talaba topshirig‘ini tekshirish | — | Talaba ish yuklaydigan tizim saytda umuman yo‘q. «Tekshirilmagan topshiriqlar» ko‘rsatkichi buni ochiq aytadi, son chiqarmaydi |

### Qismlar

| Qism | Mazmuni | Holat |
|---|---|---|
| 10-1 | Audit va reja | **bajarildi** |
| 10-2 | Vakolatlar, o‘zgarishlar jurnali, parallel tahrirdan himoya | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL) |
| 10-3 | Murojaatlar: biriktirish, qayta ochish, ichki izoh, Arena va kutubxona muammolari | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL) |
| 10-4 | «Bugungi ishlar» | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL) |
| 10-5 | Xizmatlar | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL) |
| 10-6 | Kutubxona | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL). R2 ombori faqat taqlid bilan sinalgan |
| 10-7 | E’lonlar | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL). Haqiqiy qurilmaga bildirishnoma yuborilmagan |
| 10-8 | «Tizim holati» | **sinovdan o‘tdi** (mahalliy: demo va PostgreSQL) |
| 10-9 | Yakuniy sinov, ekran rasmlari, hisobot | **bajarildi** (mahalliy) |

### Arxitektura qarorlari

- Yangi ma’lumot faqat server API orqali yoziladi va o‘qiladi. Brauzer bazaga ulanmaydi.
- Kam o‘zgaradigan admin yozuvlari `site/*` omborida: Firebase, demo va PostgreSQL rejimida bitta kod ishlaydi. Yangi Firebase kutubxonasi yoki qoidasi qo‘shilmadi.
- Vazifalar ro‘yxati nusxalanmaydi. U har safar manbaning o‘zidan (savol, buyurtma, to‘lov, material) yig‘iladi, shuning uchun hisoblagich va ro‘yxat bir-biridan farq qilmaydi.
- Har bir tahrirlanadigan yozuvda versiya bor. Eski versiya ustiga saqlash rad etiladi (409) va yangi holat ko‘rsatiladi.

### 10 — yakuniy hisobot

**Bajarilgan ishlar:**

- **«Bugungi ishlar».** Administrator kirganda birinchi ochiladi. Savol, xabar, to‘lov, buyurtma, material va tizim muammosi avtomatik vazifaga aylanadi: bitta hodisa — bitta ish. Toifalar: shoshilinch, muddati o‘tgan, bugun, rejalashtirilgan, bajarilgan. Kartadagi son va ro‘yxat bitta qoidadan chiqadi. Manba javob bermasa «Ma’lumot olinmadi» va «Qayta urinish» chiqadi, 0 emas.
- **Rollar.** Kutubxona mas’uli, xizmat ijrochisi, yordam xodimi va moderator. Faqat bosh administrator beradi. Jurnalda kim, qachon, qaysi bo‘limni o‘zgartirgani bor; parol, xabar matni va hujjat mazmuni yozilmaydi.
- **Murojaatlar.** Biriktirish, qayta ochish, ichki izoh (talabaga ko‘rinmaydi). Arena va kutubxonadan «Muammo haqida xabar».
- **Xizmatlar.** Narx, muddat va natija buyurtmadan oldin ko‘rinadi. Buyurtma paytidagi shartlar nusxasi saqlanadi, keyingi narx o‘zgarishi unga ta’sir qilmaydi. 8 bosqich, ijrochi, bekor qilish, natijani tasdiqlash. Ijrochi faqat o‘z buyurtmasini ko‘radi, chek va aloqa ma’lumotini ko‘rmaydi. Yangi to‘lov tizimi ulanmadi.
- **Kutubxona.** Qoralama, tekshiruv, nashr, arxiv. Kurs, mavzu, til, foydalanish huquqi. Fayl serverda tekshiriladi. Yangi versiya tekshirilgach almashadi, havola o‘zgarmaydi. Yopiq material ro‘yxat, havola va API orqali ham ochilmaydi.
- **E’lonlar.** Hamma, talabalar, kurs, guruh, o‘qituvchilar, Premium yoki tanlangan odamlar. Boshlanish va tugash vaqti, muhimlik, oldindan ko‘rish, qabul qiluvchilar soni. Bir e’lon bildirishnomasi bir marta yuboriladi.
- **«Tizim holati».** Server, baza, fayl ombori, oxirgi zaxira vaqti va hajmi, tiklash sinovi, 7 kunlik server xatolari, ishlamayotgan xizmatlar. Har tekshiruv alohida va vaqt chegarasi bilan: bittasi yiqilsa qolganlari ko‘rinadi. Kuzatuv yo‘q joyda «Ulanmagan» yoki «Qayd etilmagan» yoziladi. Xatolar jurnaliga faqat manzil, xato turi, soni va vaqti yoziladi.
- **Qulaylik.** Telefonda jadval kartaga aylanadi. Qidiruv, filtr, tungi rejim, klaviatura. Ommaviy o‘chirish yoki o‘zgartirishdan oldin yozuvlar soni ko‘rsatiladi. Bazani tozalash endi tasdiq so‘raydi.

**O‘zgargan fayllar** (`studyquest/`):

- yangi, server: `lib/server/admin/*` (duties, gate, journal, records, tasks, system), `lib/server/announce.ts`, `lib/server/error-log.ts`, `lib/server/library-files.ts`, `lib/server/roster.ts`, `app/api/admin/*` (tasks, staff, system), `app/api/announcements/route.ts`;
- yangi, umumiy: `lib/admin/*`, `lib/announce.ts`, `lib/library-upload.ts`;
- yangi, oynalar: `components/admin/*`, `components/backoffice/*` (announce-admin, announce-form, library-form, order-desk, services-catalog), `components/order-stage.tsx`, `components/report-problem.tsx`, `app/admin-desk.css`;
- o‘zgargan: `lib/server/*` (services, library, lesson-questions, news, push, support, course-access, http, auth), `lib/unistay/modules.ts`, `components/*` (services, library, book-reader, questions, announcements, home-reminders, staff, shell), barcha `app/api/*/route.ts` (xato manzili jurnalga yozilishi uchun bitta parametr);
- sinovlar: `tests/admin-*.test.ts`, `announce`, `library-admin`, `questions-admin`, `services-terms`, `system-status`; brauzer: `admin-desk`, `admin-questions`, `announcements`, `staff-duties`, `system-status`;
- hujjatlar: `STATUS.md`, `ROLES.md`, `UZCLOUD.md` (8-bo‘lim).

**Sinov natijalari** (2026-12-22, faqat sun’iy ma’lumot):

- unit: 532 o‘tdi, 0 yiqildi, 11 tasi o‘tkazib yuborildi (Firebase emulyatori yoki PostgreSQL kerak);
- PostgreSQL (alohida sinov bazasi): 61 o‘tdi, 0 yiqildi;
- TypeScript va ishlab chiqarish yig‘ilmasi (`npm run build`, demo rejimisiz): xatosiz;
- to‘liq brauzer to‘plami: 48 fayl, 196 ta sinov — 167 o‘tdi, 28 tasi o‘tkazib yuborildi (3 tasi emulyator, 25 tasi faqat eski o‘yinlarga qaytarish rejimida), 1 tasi yiqildi (`lesson-questions`, sinov tartibi). Sinov tuzatilgach shu bo‘lakning 55 ta sinovi qayta yurgizildi: 53 o‘tdi, 2 tasi o‘tkazib yuborildi, 0 yiqildi;
- ekran rasmlari: `docs/unistay/screenshots-10/` — 20 ta (kompyuter 1366×900, telefon 390 px ×2; yorug‘ va tungi). Ism yashirilgan.

| 10-prompt talabi | Qayerda tekshirildi |
|---|---|
| Ikki administratorning parallel ishlashi | Vazifa, xizmat narxi, vakolat: bittasi saqlanadi, ikkinchisi 409 oladi (demo va PostgreSQL); brauzerda ikki oyna |
| O‘qituvchi vakolatlari | Begona murojaat, tizim holati, xodimlar, e’lonlar boshqaruvi — 403 yoki 404; faqat o‘ziga biriktirilgan ish ko‘rinadi |
| Talabaning shaxsiy ma’lumotlari | Ichki izoh talabaga, chek va aloqa ijrochiga chiqmaydi; begona buyurtma ko‘rinmaydi |
| Murojaatlar takrorlanmasligi | Internet uzilib qayta yuborilganda ham bitta murojaat |
| Hisoblagich va ro‘yxat mosligi | Har karta bosilganda ro‘yxat uzunligi kartadagi songa teng |
| Muddati o‘tgan vazifalar | Asia/Tashkent bo‘yicha kun chegarasi; muddatsiz ish «o‘tgan» bo‘lmaydi |
| Xizmat narxi o‘zgarishi | Eski buyurtma eski narxda qoladi (demo va PostgreSQL) |
| Kutubxona fayllari, yopiq material | Tur va tarkib tekshiruvi, versiya almashishi; yopiq fayl bo‘lagi ham berilmaydi (PostgreSQL’da ham) |
| E’lonning to‘g‘ri guruhga borishi | Guruh e’loni faqat shu guruh talabasida (demo va PostgreSQL, server qayta ishga tushgach ham) |
| Internet yoki server xatoligi | Matn yo‘qolmaydi, «Ma’lumot olinmadi» va qayta urinish chiqadi |
| Telefon va kompyuter | 360–390 px va 1280–1366 px, yorug‘ va tungi: yonga surilish yo‘q |

**Tekshirilmagan holatlar:**

- jonli saytda faqat sahifalar ochilishi va kirishsiz API rad etishi ko‘rildi. Bo‘limlarning o‘zi haqiqiy bazada tekshirilmagan (RTDB o‘chiq); haqiqiy telefonlar va Safari;
- haqiqiy qurilmaga bildirishnoma yetib borishi;
- Cloudflare R2’ga haqiqiy fayl yuklash (faqat taqlid ombor bilan);
- UZCLOUD’da haqiqiy disk, zaxira va antivirus holati; «Tizim holati»dagi disk joyi va antivirus tekshiruvi haqiqiy serverda ko‘rilmagan;
- UZCLOUD (mustaqil) rejimida server qismi PostgreSQL bilan sinalgan, lekin panel oynalari shu rejimda brauzerda ochib ko‘rilmagan;
- ko‘p foydalanuvchi yuki o‘lchanmagan.

**Bilib qo‘yish kerak:**

- Talaba ish yuklaydigan tizim saytda yo‘q. «Tekshirilmagan topshiriqlar» kartasi «Hali yo‘q» deb turadi.
- Tashqi kuzatuv yo‘q: sayt butunlay o‘chsa, «Tizim holati» ham ochilmaydi.
- Firebase rejimida tiklash sinovi avtomatik emas — administrator o‘zi o‘tkazib, natijasini qayd etadi.
- Jonli saytda (Firebase rejimi) 10 bo‘limlari standart yoqilgan: baza qaytishi bilan administratorda darhol ko‘rinadi. UZCLOUD’da standart yopiq.

**Rasmlar bo‘yicha ehtiyoj:** yangi rasm shart emas — mavjud illustratsiyalar ishlatildi. Ixtiyoriy: «Restoran servisi» kursining 12 ta «Daftar» muqovasi (08 dan qolgan) va kutubxona materiallari uchun muqovalar.

**Ortga qaytarish:**

- bo‘lim bo‘yicha: `UNISTAY_MODULES=-admin-tasks`, `-staff-duties`, `-announcements`, `-system-status` (vergul bilan birga yoziladi). Eski «Bugungi ishlar» va eski e’lonlar oynasi qaytadi, yozilgan ma’lumot o‘chmaydi;
- pullik xizmatlar: «Pullik xizmatlar» bo‘limida «Yopish»;
- kod: `git revert` — `ffd90a3`, `939faee`, `76162fa`, `5456acf`, `a6b10a6`, `281edfc`, `7b35dd5`, `1624715`, `92cee13`, `6613249` (shu tartibda). Ma’lumotlar bazasi tuzilmasi o‘zgarmagan, yangi migratsiya yo‘q.

## 10.1–10.3 — yagona kontent boshqaruvi, vizual muharrir va dizayn konstruktori

Prompt matni: `prompts/10.1-10.3-cms.txt`. Uchala bosqich bitta ma’lumot manbai, bitta API, bitta media kutubxonasi, bitta ruxsatlar tizimi va bitta tarix ustida quriladi. Jonli saytga chiqarilmaydi, 11-bosqichga o‘tilmaydi.

### Boshlanishdagi holat (audit)

- Eski mexanizm (`components/site-content.tsx`): kalit — ko‘rinib turgan matnning o‘zi, sahifadagi hamma matn qidirib almashtiriladi. Bir xil matn hamma joyda birga o‘zgaradi, qoralama va tarix yo‘q, saqlansa darhol hammaga chiqadi.
- Matnlar kodda: `tr/L/t(lang, uz, en, ru)`, 3 500 dan ortiq joy, kalitsiz.
- Rasmlar: 06–07 dagi dizayn rasmlari kutubxonasi (`lib/server/illustrations.ts`) va yo‘l bo‘yicha almashtirish.
- Dizaynlar: kodda ikkita (`asl`, `daftar`), tanlov hisobda saqlanadi, Premium serverda tekshiriladi.

### Texnik reja

1. **Kalitlar.** Matnning o‘zi kalit bo‘lmaydi: har chaqiruvga barqaror kalit beriladi (`home.continue.label`). Kalitlar ro‘yxati koddan avtomatik yig‘iladi (`lib/cms/texts.generated.json`), sinov ro‘yxat bilan kod mosligini tekshiradi.
2. **Saqlash.** `CmsStore`: demo va Firebase rejimida `site/cms`, mustaqil rejimda alohida PostgreSQL jadvallari (migratsiya `0006`). Rasm baytlari mavjud fayl omborida.
3. **Qoralama → nashr.** Hamma o‘zgarish avval qoralama. Nashr bitta tranzaksiyada, ikki administrator bir-birining ishini bosib ketmaydi (yozuv versiyasi). Har nashr tarixga eski va yangi qiymat bilan yoziladi; tiklash — yangi versiya.
4. **Eski tahrirlar.** O‘chirilmaydi. Kalitli matnda ular manbaning o‘zida qo‘llanadi, kalitsiz joylarda (dars slaydlari, katalog) eski mexanizm qoladi. Bir matn ikki marta almashtirilmaydi.
5. **Muharrir.** Faqat ruxsati bor administrator bosganda yuklanadi. Element ko‘rinmas belgi orqali aniq kalitiga bog‘lanadi. Sinov ko‘rinishi sun’iy ma’lumot bilan, hech qanday amal bajarilmaydi.
6. **Dizaynlar.** Yangi dizayn = tekshirilgan qiymatlar (ranglar, shriftlar, shakllar, bo‘limlar tartibi, animatsiya, ruxsat). HTML, CSS va JavaScript qabul qilinmaydi. `asl` va `daftar` o‘zgarmaydi — ulardan nusxa olinadi.
7. **Xavfsizlik.** 8 ta alohida ruxsat, tekshiruv serverda. Boshlang‘ich holat — sinov rejimi: nashr qilingan o‘zgarishni faqat ruxsati bor xodimlar ko‘radi, hammaga ochish alohida tugma. Baza ishlamasa — oxirgi xavfsiz nashr yoki standart dizayn.

### Qismlar bo‘yicha holat

Administrator uchun oddiy tildagi yo‘riqnoma: `DIZAYN-KONTENT.md`. Ekran rasmlari: `screenshots-10x/` (kompyuter va telefon, yorug‘ va tungi; sun’iy ma’lumot, o‘qituvchi ismi yashirilgan).

| Qism | Holat | Dalil |
| --- | --- | --- |
| Matn kalitlari (1 837 ta) va ro‘yxati | **sinovdan o‘tdi** | `lib/cms/texts.generated.json`; kalitsiz matn qolsa sinov yiqiladi |
| Server: qoralama, nashr, tarix, 8 ta ruxsat, rasmlar, dizaynlar, rejalar | **sinovdan o‘tdi** | `lib/server/cms/*`, `/api/cms`, `/api/site/cms`, migratsiya `0006`; bir xil ssenariylar demo va PostgreSQL’da |
| Nashrning saytda ko‘rinishi: matn, rasm, logotip, brauzer belgisi, manifest, banner | **sinovdan o‘tdi** | `components/cms/live.ts`, `lib/cms/runtime.ts`; brauzer |
| «Dizayn va kontent» bo‘limi (12 qism) | **sinovdan o‘tdi** | `components/cms/studio/*`; `cms-studio.spec.ts` |
| Vizual muharrir | **sinovdan o‘tdi** | `components/cms/editor/*`; `cms-editor.spec.ts` |
| Dizayn konstruktori, Premium, sinov guruhi, muddat, bayram rejasi, eksport va import | **sinovdan o‘tdi** | `lib/cms/theme.ts`, `components/cms/studio/theme-editor.tsx`; `cms-designs.spec.ts` |
| Zaxira va tiklash: matn, rasm, dizayn, qoralama, tarix, reja, tanlov | **sinovdan o‘tdi** | Haqiqiy tiklash: demo (fayl) va PostgreSQL (disk → disk, S3 → S3, S3 → disk) |
| Xavfsiz ko‘rinish: buzilgan dizayndan standartga qaytish | **sinovdan o‘tdi** | `?xavfsiz=1`, xato sahifalarida havola va bir martalik avtomatik tiklanish |
| S3-mos fayl ombori | **qisman** | Imzo AWS hujjatidagi namuna bilan mos, yuklash/o‘qish/o‘chirish xotiradagi soxta omborda. Haqiqiy UZCLOUD omborida sinalmagan |
| Docker obrazi, HTTPS | **kod bor, tekshirilmagan** | `deploy/uzcloud/*` yangilandi, `compose.s3.yaml` qo‘shildi. Serverda ishga tushirilmagan |

### 40 ta qabul sinovi

Hammasi mahalliy muhitda va sun’iy ma’lumotda. «Brauzer» — Chromium. «Birlik» — bir xil ssenariy demo va PostgreSQL’da. «Mustaqil» — haqiqiy production yig‘ilma, PostgreSQL va ikki bosqichli kirish bilan.

| # | Sinov | Natija | Qayerda tekshirildi |
| --- | --- | --- | --- |
| 1 | Bitta yozuvni o‘zgartirish | o‘tdi | Brauzer, birlik, mustaqil |
| 2 | Bir xil boshqa yozuvlar saqlanishi | o‘tdi | Brauzer `cms-editor` «identical labels…», birlik |
| 3 | Tugma funksiyasi buzilmasligi | o‘tdi | Brauzer: tahrirda bosilgan tugma ishlamaydi, chiqqach ishlaydi. Mustaqil: qayta nomlangan «Kirish» va «Javoblarni topshirish» |
| 4 | Rasmni almashtirish | o‘tdi | Brauzer `cms-studio` «course cover…» |
| 5 | Shu rasmning boshqa joylarda saqlanishi | o‘tdi | Brauzer, birlik |
| 6 | Logotipni yangilash | o‘tdi | Brauzer, mustaqil |
| 7 | Qoralamani saqlash | o‘tdi | Brauzer: talabaga ko‘rinmaydi |
| 8 | Nashr qilish | o‘tdi | Brauzer: tanlab nashr qilish |
| 9 | Oldingi versiyani tiklash | o‘tdi | Brauzer (matn, dizayn), birlik (rasm ham) |
| 10 | Standart holatga qaytarish | o‘tdi | Brauzer, birlik |
| 11 | Sahifaning o‘zida matn | o‘tdi | Brauzer `cms-editor` |
| 12 | Sahifaning o‘zida rasm | o‘tdi | Brauzer: logotip, talaba rasmi |
| 13 | Yangi dizayn yaratish | o‘tdi | Brauzer `cms-designs` |
| 14 | Mavjud dizaynni nusxalash | o‘tdi | Brauzer, birlik: asl dizayn o‘zgarmaydi |
| 15 | Fon rangi | o‘tdi | Brauzer: talaba ekranida ham |
| 16 | Shrift | o‘tdi | Brauzer: talaba ekranida ham |
| 17 | Tugma shakli | o‘tdi | Brauzer: talaba ekranida ham |
| 18 | Bo‘limlar tartibi | o‘tdi | Brauzer: kompyuter va telefon; majburiy bo‘limlar yashirilmaydi |
| 19 | Premium dizaynni tanlash | o‘tdi | Brauzer `cms-designs` «Premium design…» |
| 20 | Oddiy foydalanuvchi huquqlari | o‘tdi | Brauzer, birlik: obunasiz server rad etadi |
| 21 | Obuna tugaganda standart dizayn | o‘tdi | Brauzer, birlik |
| 22 | Yigit va qiz rasmlari alohida | o‘tdi | Brauzer `cms-editor` «the student picture…» |
| 23 | Bosib turib o‘ngga surish | o‘tdi | Brauzer: almashtirilgan rasm bilan ham |
| 24 | Telefon va kompyuter | o‘tdi | Brauzer: 390 va 1440 px, yon tomonga surilish yo‘q. Haqiqiy telefonda sinalmagan |
| 25 | Yorug‘ va qorong‘i rejim | o‘tdi | Brauzer: ranglar alohida |
| 26 | Dizaynni rejalashtirish | o‘tdi | Brauzer, birlik (soatni surib) |
| 27 | Bayram tugaganda qaytish | o‘tdi | Brauzer, birlik |
| 28 | Internet uzilishi | o‘tdi | Brauzer: yozilgan matn yo‘qolmaydi, ulangach saqlanadi |
| 29 | Baza ishlamay qolishi | o‘tdi | Mustaqil: kontent jadvali o‘qilmasa ham oxirgi nashr ko‘rinadi |
| 30 | Ikki administrator | o‘tdi | Brauzer, birlik |
| 31 | Ruxsatsiz foydalanuvchi | o‘tdi | Brauzer, birlik: menyu, havola, API |
| 32 | Server qayta ishga tushishi | o‘tdi | Mustaqil: jarayon to‘xtatildi va yangidan yoqildi |
| 33 | Zaxiradan tiklash | o‘tdi | Birlik: bo‘sh bazaga haqiqiy tiklash |
| 34 | Dizayn import va eksporti | o‘tdi | Brauzer, birlik: xavfli tarkib rad etiladi |
| 35 | Oddiy foydalanuvchidagi tezlik | o‘lchandi | Pastda |
| 36 | Muharrirdan chiqqanda tugmalar | o‘tdi | Brauzer |
| 37 | Login va darslar | o‘tdi | Mustaqil: yangi dizayn va yangi yozuvlar ostida |
| 38 | Arena va ball | o‘tdi | Brauzer: `arena`, `leaderboard`. Mustaqil: ball yozuvlari kontent amallaridan keyin bir xil |
| 39 | Eski foydalanuvchi sozlamalari | o‘tdi | Brauzer `skins`, `illustrations`; birlik: eski tahrirlar kalitlarga ko‘chadi |
| 40 | Yangi kod joylashtirilganda | o‘tdi | Birlik: kodda matn o‘zgarsa ham administratorniki ustun; olib tashlangan kalit ishni to‘xtatmaydi |

### Tezlik (35-sinov)

Production yig‘ilma, bosh sahifa, telefon emulyatsiyasi: protsessor 4 marta sekinlashtirilgan, ≈9,6 Mbit/s, 80 ms, 7 o‘lchov medianasi. Solishtirish — o‘sha paytda jonli saytda turgan kod (`9e4d00e`).

| Ko‘rsatkich | Avval | Hozir, modul o‘chiq | Hozir, nashr bor |
| --- | --- | --- | --- |
| Sahifa tayyor | 2 054 ms | 2 215 ms | 2 194 ms |
| Eng katta element (LCP) | 380 ms | 372 ms | 372 ms |
| Bloklangan vaqt (TBT) | 638 ms | 681 ms | 649 ms |
| JavaScript | 823 KB | 859 KB | 859 KB |
| API so‘rovlari | 8 | 8 | 9 |
| Jami yuklanish | 974 KB | 1 015 KB | 1 027 KB |

Ya’ni sahifa ≈0,15 soniya kechroq tayyor bo‘ladi: 1 837 kalit va ularni qo‘llaydigan kod ≈36 KB qo‘shdi. Studiya va muharrir oddiy foydalanuvchiga yuklanmaydi.

### Hali CMSga ulanmagan

- Dars slaydlari, kurs va katalog matnlari kalitsiz: ular eski usulda — hamma joyda birga va darhol — o‘zgaradi. Muharrir buni oldindan aytadi.
- Administrator va o‘qituvchi ish joyi matnlari; bildirishnomalarning ruscha va inglizcha matni; huquqiy sahifa matni.
- Qidiruv tizimlari o‘qiydigan sarlavha va tavsif koddagi standart holatda.
- O‘yin, Arena, sun’iy savdo o‘yinlari ekranlari va profil avatari yaratilgan dizaynda ham asl binafsha rangda.
- Pullik xizmatlar katalogidagi rasm eski oynadan almashtiriladi.
- Studiya va muharrirning o‘zi faqat o‘zbekcha.

### Ma’lum cheklovlar

- Dars va test sinov oynasi (preview) ichida ochilmaydi.
- Nashr qilinmagan dizayn faqat konstruktor ichida ko‘rinadi, sahifadagi muharrirda emas.
- Modul boshida «Yopiq sinov»: nashr qilingan o‘zgarishni faqat ruxsati bor xodimlar ko‘radi. Hammaga ochish — bosh administratorning alohida tugmasi.
- Safari va haqiqiy telefonda sinalmagan.
- Jonli saytda Firebase RTDB o‘chiq, shuning uchun u yerga chiqarilsa ham administrator kira olmaydi va bo‘lim ishlamaydi. UZCLOUD’dagi mustaqil rejim Firebase’ga bog‘liq emas.
- «Arena»da faqat Jonli test va Jamoaviy poyga faol. «Brendni top» — Jonli test ichidagi tur (egasining oldingi javobi bo‘yicha).

### Ortga qaytarish

- **Bir zumda:** «Tiklash va zaxira» → «O‘chirilgan (xavfsiz standart)». Hamma asl saytni ko‘radi, hech narsa o‘chmaydi.
- **Bitta element, bitta nashr yoki dizayn:** «Oldingi versiyalar» yoki «O‘zgarishlar tarixi».
- **Butun modul:** `UNISTAY_MODULES=-cms`. API yopiladi, sayt kod standartida ishlaydi.
- **Kod:** `git revert` — bu bo‘limdagi commitlar, oxirgisidan boshlab (`git log --oneline 9e4d00e..`). Migratsiya `0006` faqat yangi jadval qo‘shadi, eski ma’lumotga tegmaydi.
- **Baza yo‘qolsa:** zaxiradan tiklash, `UZCLOUD.md`.

## 11 — qismlar bo‘yicha

Egasining 11-prompti: `docs/unistay/prompts/11-prompt.txt`. Faqat mustaqil (PostgreSQL) rejim uchun. Boshlanishi: `fe321c9`.

| Qism | Mazmuni | Holat |
|---|---|---|
| 11-1 | Oldingi o‘lchov: 8 ta sahifa, 3 ta tarmoq, birinchi va takroriy ochilish | **bajarildi** (`tezlik/11-natija.md`) |
| 11-2 | Uchta eng katta kechikish | **sinovdan o‘tdi** (mahalliy) |
| 11-3 | «Foydalanish statistikasi», modul `usage-stats` | **sinovdan o‘tdi** (mahalliy), sukutda yopiq |
| 11-4 | «Talaba» matnlari uch tilda | **sinovdan o‘tdi** (mahalliy) |
| 11-5 | Pilot varaqasi | **tayyor**, pilot o‘tkazilmagan (`PILOT-11.md`) |

### Tezlik

Laboratoriya o‘lchovi, telefon, sekin 4G (150 ms, 1,6 Mbit/s), bo‘sh kesh. To‘liq jadval — `tezlik/11-natija.md`.

| Sahifa | Ochildi | Hajm | Sakrash (CLS) |
|---|---|---|---|
| Kirish | 6,68 → 3,16 s | 1018 → 368 KB | 0 → 0 |
| «Bugun», asl | 7,06 → 3,67 s | 1042 → 440 KB | 0,17 → 0 |
| Kurslar | 6,93 → 3,62 s | 1041 → 471 KB | 0 → 0,01 |
| Dars | 9,60 → 5,61 s | 1322 → 743 KB | 0,20 → 0 |
| Kutubxona | 7,20 → 3,69 s | 1045 → 427 KB | 0,70 → 0 |
| Xizmatlar | 7,41 → 3,64 s | 1064 → 458 KB | 0 → 0,01 |
| «Bugungi ishlar» | 7,33 → 3,64 s | 1042 → 512 KB | 0 → 0 |

- **Bo‘laklarga ajratish** (`components/part.tsx`, `parts.tsx`): sahifa ochilganda menyu va ochilayotgan bo‘lim keladi. Muharrir, administrator paneli, PDF o‘quvchi, video va tanlanmagan dizayn kerak bo‘lganda yuklanadi. Mustaqil rejimda Firebase kodi umuman yuklanmaydi (`lib/no-firebase.ts`).
- **Parallel so‘rovlar:** hisob ma’lumoti va dizayn sahifa bilan bir vaqtda so‘raladi (`components/early-data.ts`), dars qismlari ham. Shaxsiy javoblar `no-store`, umumiy keshga yozilmaydi.
- **Joyni oldindan band qilish:** kutubxona, dars, asl bosh sahifa, «Bugungi ishlar».
- **Bitta bo‘lim ishlamasa:** faqat o‘sha joyda «Bu bo‘lim yuklanmadi» va «Qayta urinish», menyu va qolgan sahifa ishlaydi. Internet qaytsa o‘zi qayta urinadi.
- `framer-motion` kutubxonasi olib tashlandi (ishlatilmasdi).

### Foydalanish statistikasi

- Kirgandan keyingi uchta yo‘l: xizmat tanlash, kitob ochish, kursdan birinchi darsgacha. Boshlagan, tugatgan, qayerda to‘xtagan va texnik xato alohida.
- Kurs tanlamagan odam muvaffaqiyatsiz hisoblanmaydi: «ko‘rib chiqdi, tanlamadi» alohida son.
- Baza (`0009_usage_counts.sql`): kun, yo‘l, bosqich, tur, son. Ism, login, IP, qidiruv matni, qurilma belgisi, xizmat, kitob va kurs nomi yo‘q. 400 kundan keyin o‘chadi.
- Bitta tashrifda bitta bosqich bir marta sanaladi; sahifa yangilansa son o‘zgarmaydi; oyna yopilsa yoki 30 daqiqa harakat bo‘lmasa keyingi kirish yangi tashrif. Tushuntirish sahifaning o‘zida ham bor.
- Faqat administrator ko‘radi (server tekshiradi). Xodimlar sanalmaydi.
- Bosh sahifada administratorga 7 kunlik natija ko‘rsatkichi (6.1-qoida).

### Matnlar

- 270 dan ortiq joy uch tilda almashtirildi: umumiy joyda «foydalanuvchi», kurs va guruhda «qatnashchi», murojaatda «siz». Matnlar «Dizayn va kontent» dagi kalitlari bilan qoldi (1938 ta kalit).
- Ataylab tegilmadi: dars mazmuni, huquqiy matn (`lib/legal.ts` — egasi ko‘rib chiqadi), «Biznes g‘oya» dagi mijozlar ro‘yxati, hujjat namunalari, eski yozuvlar, eski Firebase rejimidagi «Mustaqil o‘quvchi», eski alohida sahifalar (`index.html`, `arena.html`) va ichki kalitlar (`student`).
- Yangi server rejimida 20 ta sahifa uch tilda ochib tekshirildi: eski so‘z ko‘rinmadi, telefonda yon tomonga chiqish yo‘q.

### Sinov natijasi (2026-12-24, mahalliy, sun’iy hisoblar)

- Unit 619 ta va PostgreSQL 120 ta o‘tdi, `tsc` toza.
- Brauzer to‘plami (demo): 193 ta o‘tdi, 28 tasi o‘tkazib yuborildi, yiqilgani yo‘q.
- Yangi server rejimi (ishlab chiqarish yig‘ilmasi): 9 tadan 9 ta. Yangisi — kursga yozilmagan odam ro‘yxatdan o‘tadi (guruh so‘ralmaydi), xizmat buyurtma qiladi, kitob ochadi, «Guruhim yo‘q» bilan darsni ochadi; sonlar to‘g‘ri jamlanadi; bo‘lim fayli kelmasa qolgani ishlaydi; o‘qituvchi va foydalanuvchiga statistika yopiq; modul o‘chsa menyu, manzil va API yopiladi. Guruh tasdig‘ini kutish va tasdiqlangan guruh — avvalgi «kursda guruh tanlash» sinovida.
- Sinov paytida topilib tuzatildi: sahifa yangilanganda brauzer uzgan so‘rov «texnik xato» deb, ba’zan ikki marta sanalardi.
- Ekran rasmlari: `screenshots-11/11-*.jpg` (odamlar va sonlar o‘ylab topilgan).

### Tekshirilmagan

Haqiqiy telefon, Safari, UZCLOUD serveri, haqiqiy foydalanuvchilar p75 qiymati, bir vaqtda ko‘p odam (yuklama sinovi qilinmagan, sig‘im aytilmaydi).

### Ortga qaytarish

- Statistika: `.env` dagi `UNISTAY_MODULES` dan `+usage-stats` ni olib tashlash. Sonlar bazada qoladi.
- Butun ish: oldingi versiya `fe321c9` (`4a44ea2`). Yangi jadval qoladi, eski kod unga tegmaydi.

## 12 — qismlar bo‘yicha

Egasining 12-prompti: `docs/unistay/prompts/12-prompt.txt`. Faqat mustaqil (PostgreSQL) rejim uchun. Boshlanishi: `c40e344`. Modul: `my-cabinet`, sukutda yopiq. Yangi baza ko‘chirmasi yo‘q.

| Qism | Mazmuni | Holat |
|---|---|---|
| 12-1 | Mavjud «Bugun», profil va manbalarni o‘rganish | **bajarildi** |
| 12-2 | Server: o‘z buyurtma, savol, suhbat, kitob va sertifikatlari (`GET /api/cabinet`) | **sinovdan o‘tdi** (mahalliy) |
| 12-3 | «Bugun»: birinchi karta, navbat, yangi hisobga boshlanish | **sinovdan o‘tdi** (mahalliy) |
| 12-4 | «Kabinet»: 8 ta bo‘lim | **sinovdan o‘tdi** (mahalliy) |
| 12-5 | Guruh almashishi, yopiq reyting, rasm tanlovi | **sinovdan o‘tdi** (mahalliy) |

### «Bugun»

- Tartib (`lib/today.ts`): muddati o‘tgan yoki bugun tugaydigan ish → javob kelgan yoki kutilayotgan buyurtma va savol → davom ettiriladigan mashg‘ulot va kitob. Muddat Asia/Tashkent vaqtida hisoblanadi.
- Bir hodisa bitta kartada: bugun tugaydigan mavzu «davom etish» bo‘lib ikkinchi marta chiqmaydi va pastdagi muddatlar ro‘yxatida ham takrorlanmaydi. Har qatorda bitta tugma.
- Yangi hisobda uchta ixtiyoriy yo‘l: «Kutubxonani ochish», «Xizmatlarni ko‘rish», «Kurslarni ko‘rish». Yopiq bo‘limning tugmasi chiqmaydi.
- Kurs o‘qimaydigan odamga nol ball, bo‘sh reyting, guruh talabi, kurs kartalari va yutuqlar ko‘rsatilmaydi.
- Manba javob bermasa «Ma’lumot olinmadi» va «Qayta urinish» chiqadi, qolgan ishlar joyida turadi.
- Xodimning «Bugungi ishlar» sahifasi alohida qoldi.

### «Kabinet»

- Profil o‘rnida ochiladi. Bo‘limlar: Kurslarim, Guruhim, Muddatlar, Buyurtmalarim, Savollarim, Saqlanganlar, Yutuqlar va sertifikatlar, Sozlamalar. Ism, parol, ikki bosqichli kirish, dizayn va rasm sozlamalari avvalgi sahifada, «Sozlamalar» ichida.
- Kurs oxirgi mavzu va slaydni, kitob oxirgi betni, savol aynan o‘sha suhbatni, buyurtma aynan o‘sha buyurtmani ochadi.
- «Guruhim» faqat holatni ko‘rsatadi (tasdiqlangan, tasdiq kutilmoqda, guruhsiz). Tanlash kurs ichida. Kursga kirmagan odamda bu bo‘lim yo‘q.
- Ma’lumot ikkinchi joyga yozilmaydi: har bo‘lim o‘z manbasidan o‘qiydi. Yangi yozuv faqat bitta — suhbat va buyurtma xabari qachon o‘qilgani (`cabinetSeen`), hisob o‘chirilsa u ham o‘chadi.
- Buyurtma matni, aloqa ma’lumoti va savol matni kabinet javobiga kirmaydi, faqat nomi va holati.

### Guruh, reyting va rasm

- Guruh tasdig‘i kutilayotganda o‘z bali va darslari ochiq, guruh reytingi yopiq. Server ham birorta qator bermaydi.
- Administrator guruhni almashtirsa eski guruhdoshlar shu zahoti yo‘qoladi, shaxsiy ball va reytingda yashirinish sozlamasi qoladi.
- «Daftar» rasmi obuna yoki guruh almashganda saqlanadi. Avatar ham endi esda qoladi: huquq qaytsa va rasmni boshqa odam olmagan bo‘lsa, o‘zi qaytadi (oldin qayta tanlash kerak edi).

### Bosh sahifadagi uchta raqam

12-topshiriq yangi ma’lumot turi qo‘shmadi, faqat borlarini yig‘di, shuning uchun 6.1-jadvalga yangi ko‘rsatkich qo‘shilmadi.

### Sinov natijasi (2026-12-24, mahalliy, sun’iy hisoblar)

- Unit 629 ta va PostgreSQL 128 ta o‘tdi, `tsc` toza.
- Brauzer to‘plami (demo): 200 ta o‘tdi, 28 tasi o‘tkazib yuborildi, 1 tasi yiqildi — `news.spec.ts`, jonli o‘yin kartasi. Sababi 12-topshiriqqa bog‘liq emas: sahifa yuklanayotgan ~50 ms ichida manzil o‘zgarsa, Next.js uni eski manzilga qaytarib yozadi (30 urinishdan 3 tasida takrorlandi). Sinov endi avval sahifa ochilishini kutadi; tuzatilgach shu fayl to‘rt marta ketma-ket o‘tdi. Saytning o‘zida bu juda qisqa oraliqda bosilgan havola yo‘qolishi mumkin; tuzatilmadi.
- Yangi server rejimi (ishlab chiqarish yig‘ilmasi, PostgreSQL): 10 tadan 10 ta. Yangisi — ro‘yxatdan o‘tgan yangi odam uchta ixtiyoriy yo‘lni ko‘radi; buyurtma beradi, administrator javobi birinchi kartaga chiqadi va o‘qilgach yo‘qoladi; guruh so‘rovi kutilayotganda bali ko‘rinadi, reyting yopiq; administrator guruhni almashtirsa eski guruhdosh yo‘qoladi, ball qoladi; boshqa odam begona buyurtmani ko‘rmaydi; modul o‘chsa manzil yopiladi va avvalgi sahifalar qaytadi.
- Promptdagi besh xil hisob: `tests/cabinet-postgres.test.ts` (server) va `tests/browser/today.spec.ts` (ekran).
- Ko‘rinish: telefon va kompyuter, asl va «Daftar», yorug‘ va tungi — yon tomonga chiqish va sahifa xatosi yo‘q; rus tilida telefonda ham. Ekran rasmlari: `screenshots-12/12-*.jpg` (odamlar va ma’lumotlar o‘ylab topilgan).

### Tekshirilmagan

Haqiqiy telefon, Safari, UZCLOUD serveri va haqiqiy foydalanuvchilar.

### Ortga qaytarish

- `.env` dagi `UNISTAY_MODULES` dan `+my-cabinet` ni olib tashlash va `docker compose up -d`. Bosh sahifa va profil avvalgi holiga qaytadi, ma’lumot yo‘qolmaydi (qabul sinovida tekshirilgan).
- Butun ish: oldingi versiya `c40e344`. Bazada o‘zgarish yo‘q.

## 13 — qismlar bo‘yicha

Egasining 13-prompti: `docs/unistay/prompts/13-prompt.txt`. Faqat mustaqil (PostgreSQL) rejim uchun, demo rejimda ham sinash mumkin. Boshlanishi: `fc466fd`. Modul: `smart-search`, sukutda yopiq. Yangi baza ko‘chirmasi yo‘q.

| Qism | Mazmuni | Holat |
|---|---|---|
| 13-1 | Yozuvni tushunish: lotin, kirill, o‘/oʻ/o', bosh harf, bo‘shliq, oddiy imlo xatosi | **sinovdan o‘tdi** (mahalliy) |
| 13-2 | Server manbalari: avval ruxsat, keyin moslik (`POST /api/search`) | **sinovdan o‘tdi** (mahalliy) |
| 13-3 | Qidiruv oynasi: filtrlar, «Yana ko‘rsatish», eskirgan natija | **sinovdan o‘tdi** (mahalliy) |
| 13-4 | PostgreSQL o‘lchovi va indeks qarori | **bajarildi** |
| 13-5 | Ruxsat, oyna va yangi server rejimi sinovlari | **sinovdan o‘tdi** (mahalliy) |

### Nima topiladi

- Kurs, mavzu, test, kitob, qo‘llanma, xizmat, e’lon va yangilik, yordam, sayt sahifalari. Qaysi bo‘lim o‘chiq bo‘lsa, u qidiruvda ham yo‘q.
- Tartib: aniq nom, nom boshi, nom ichida, keyin yaqin yozuv va dars matni.
- Test: faqat nomi va boshlash sahifasi. Savol, variant va javob qidirilmaydi.
- Dars matnidan topilsa, bosilganda aynan o‘sha slayd ochiladi. E’lon va xizmat ham o‘z joyida ochiladi va ajratib ko‘rsatiladi.
- Turfirma (`travel.unistay.uz`) qidiruvga qo‘shilmagan.
- Keyingi modul o‘z manbasini `lib/server/search-sources.ts` dagi ro‘yxatga bitta yozuv bilan ulaydi.

### Ruxsat

- Har manba o‘z bo‘limining o‘qish funksiyasidan foydalanadi, shuning uchun qidiruvdagi ruxsat bo‘limdagi ruxsat bilan bir xil. Ruxsat so‘zni solishtirishdan, sonlardan va matn parchasidan oldin tekshiriladi.
- Pullik yoki yopiq dars ruxsatsiz odamga faqat nomi bilan chiqadi. Ichidagi so‘z yozilsa topilmaydi, soni ham chiqmaydi.
- Nashr qilinmagan kurs, begona guruh e’loni, buyurtma, suhbat, javob kaliti va o‘chiq modul haqida natija ham, son ham yo‘q.
- Ro‘yxat 10 soniyadan eski bo‘lsa, bosilganda server natijani qayta tekshiradi. Ruxsat o‘zgargan bo‘lsa, eski manzil ochilmaydi.
- Qidirilgan so‘z manzilga, jurnalga, statistikaga va bazaga yozilmaydi.

### Tezlik va indeks

Katta sinov katalogi: 300 kurs, 3000 dars (24 MB matn), 1000 kitob, 200 e’lon. Mahalliy o‘lchov, bitta odam qidirgan holat, bir vaqtda ko‘p odam bilan sinalmagan.

| Kim | Odatda (median) | 95% so‘rov shundan tez | Server yongandan keyingi birinchi qidiruv |
|---|---|---|---|
| Mehmon | 93 ms | 126 ms | 206 ms |
| Foydalanuvchi | 102 ms | 135 ms | 325 ms |
| Administrator | 190 ms | 207 ms | 4,1 s |

- Administratorga hamma dars ochiq, shuning uchun birinchi qidiruv barcha matnni xotiraga tayyorlaydi. Bu server yongandan keyin bir marta bo‘ladi.
- PostgreSQL matn qidiruvi o‘lchandi: indekssiz 3,2 s, GIN indeks bilan 1–2 ms (indeks 5,6 MB). U faqat aynan bir xil so‘zni topadi, kirill yozuvi va xatoli so‘zni topmaydi. Shuning uchun ishlatilmadi va yangi indeks qo‘shilmadi: qidiruvning bazaga so‘rovlari 0,04–2,5 ms.
- Darslar bir necha mingdan oshsa, bu qarorni qayta ko‘rish kerak.

### Bosh sahifadagi uchta raqam

Qidiruvning o‘z ma’lumoti yo‘q, shuning uchun 6.1-jadvalga ko‘rsatkich qo‘shilmadi.

### Sinov natijasi (2026-12-24, mahalliy, sun’iy hisoblar)

- Unit 644 ta va PostgreSQL 148 ta o‘tdi, `tsc` toza. Yangilari: `search-match` (yozuv, 14 ta), `search-postgres` (ruxsat, 19 ta), `search-load-postgres` (katta katalog).
- «O‘qituvchi», «o'qituvchi», «ўқитувчи» va xatoli yozuv bir xil natijani topadi. «biznes reja», «бизнес режа» va «biznes reia» ham.
- Ruxsat sinovlari: begona guruh e’loni, pullik dars ichidagi noyob so‘z, nashr qilinmagan kurs, buyurtma, savol, test savoli va javobi, o‘chiq modul. Natija ham, son ham chiqmadi, o‘qituvchi va administratorda ham (o‘zlariga ochiq bo‘lmagan joyda).
- Kursga kirish huquqi qidiruvda bitta o‘qish bilan hisoblanadi. Natijasi har kurs uchun alohida tekshiruv bilan olti xil hisobda bir xil chiqdi.
- Brauzer to‘plami (demo): 209 ta o‘tdi, 28 tasi shu muhitga tegishli emas, yiqilgani yo‘q. Yangisi — `smart-search.spec.ts`: kech kelgan eski javob aralashmaydi, filtr va «Yana ko‘rsatish», bo‘sh natijada «Filtrlarni tozalash», uzilishda «Ma’lumot olinmadi» va «Qayta urinish», eskirgan natija bosilishi, klaviatura, tor oyna va telefon, modul yopiq holat.
- Yangi server rejimi (ishlab chiqarish yig‘ilmasi, PostgreSQL): 11 tadan 11 ta. Yangisi — uch xil yozuv, dars slaydi, xizmat va guruh e’loniga bir bosishda o‘tish, begona guruh va mehmonga bo‘sh javob, qidirilgan so‘z server jurnalida qolmasligi, modul o‘chganda avvalgi qidiruv qaytishi.
- Ko‘rinish 24 holatda (olti xil oyna, ikki dizayn, kunduzgi va tungi): hammasi ekranga sig‘adi. Rus tilida va bo‘sh natijada ham qaraldi. Rasmlar: `screenshots-13/`.

### Tekshirilmagan

Haqiqiy telefon, Safari, ekran o‘qigich, UZCLOUD serveri, bir vaqtda ko‘p odam qidirgani va haqiqiy foydalanuvchilar.

### Ma’lum cheklovlar

- Kitob va qo‘llanmaning nomi va tavsifi qidiriladi, faylning ichidagi matn emas.
- Matn parchasi mavzu yozilgan tilda chiqadi.
- Imlo xatosi to‘rt harfdan qisqa so‘zda tuzatilmaydi.

### Ortga qaytarish

- `.env` dagi `UNISTAY_MODULES` dan `+smart-search` ni olib tashlash va `docker compose up -d`. Menyuga avvalgi kurs va mavzu qidiruvi qaytadi, manzil yopiladi (qabul sinovida tekshirilgan).
- Butun ish: oldingi versiya `fc466fd`. Bazada o‘zgarish yo‘q.

## 14 — qismlar bo‘yicha

Egasining 14-prompti: `docs/unistay/prompts/14-prompt.txt`. Mavjud `services` moduli kengaytirildi, yangi modul va yangi baza ko‘chirmasi yo‘q.

| Qism | Mazmuni | Holat |
|---|---|---|
| 14-1 | Har xizmatga tarif: o‘lchov birligi, narx, hajm, qo‘shimchalar, shoshilinch, ish kuni, bepul tuzatish | **sinovdan o‘tdi** (mahalliy) |
| 14-2 | Hisoblagich va bitta tasdiq oynasi: «Nima olaman?», «Qachon tayyor?», «Jami» | **sinovdan o‘tdi** (mahalliy) |
| 14-3 | Kelishuv nusxasi: narx, muddat va shartlar buyurtmaning o‘zida; qo‘shimcha xarajatga alohida rozilik | **sinovdan o‘tdi** (mahalliy) |
| 14-4 | Ijrochi sahifasi: yo‘nalish, tasdiqlangan tajriba, baholar soni, egasi ruxsat bergan namunalar; bir marta baho | **sinovdan o‘tdi** (mahalliy) |
| 14-5 | Muddat xabarlari (yaqin va o‘tgan, har biri bir marta), yangi muddatni kelishish, hamma joydan bitta buyurtmaga o‘tish | **sinovdan o‘tdi** (mahalliy) |

### Qoidalar

- Yakuniy narx va kunni server hisoblaydi. Brauzer ko‘rsatgan summa yoki kun farq qilsa, buyurtma olinmaydi va yangi hisob ko‘rsatiladi.
- Tasdiqlangan tarif yo‘q bo‘lsa, «Narx kelishiladi» va «Taklif so‘rash» chiqadi. Noma’lum narx nol bo‘lib ko‘rinmaydi.
- Buyurtma uchun kurs yoki guruh kerak emas. Akademik ishda faqat maslahat, tahrir, tekshirish va rasmiylashtirish bor; baholanadigan ishni o‘rniga yozish va «sun’iy intellekt» va’dasi yo‘q.
- Tarif yoki katalog keyin o‘zgarsa, eski buyurtma o‘z shartlarida qoladi.
- To‘lov 14 da avvalgidek tashqarida hal qilinadi. Yagona hisob 15 da ulanadi.

### Egasi tasdiqlashi kerak

«Sayt boshqaruvi → Professional xizmatlar → Katalog → xizmat → Tarif» da raqamlarni kiritib, «Tarifni tasdiqlayman» belgisini qo‘ying. Birlik ustunida taklif berilgan, narx va muddat ataylab bo‘sh.

| Xizmat | Taklif qilingan birlik | Birlik narxi | Eng kam muddat (ish kuni) | Bepul tuzatish |
|---|---|---|---|---|
| Taqdimot | slayd | ? | ? | ? |
| Kurs ishi (maslahat, tahrir, rasmiylashtirish) | bet | ? | ? | ? |
| BMI (maslahat, tahrir, rasmiylashtirish) | bet | ? | ? | ? |
| Referat va mustaqil ish (maslahat, tahrir) | bet | ? | ? | ? |
| Ilmiy maqola (tahrir, format) | bet | ? | ? | ? |
| Kitob chiqarish | bet | ? | ? | ? |
| Biznes-reja | bo‘lim | ? | ? | ? |
| Sayt yaratish | ish (narx kelishiladi) | ? | ? | ? |
| Dizayn | dona | ? | ? | ? |
| Tarjima | 1000 so‘z | ? | ? | ? |
| Hujjat va rasmiylashtirish | bet | ? | ? | ? |
| Video montaj | daqiqa | ? | ? | ? |
| Boshqa xizmat | narx kelishiladi | — | — | — |

Shularga qo‘shimcha: shoshilinch ustama foizi, qo‘shimchalar ro‘yxati va narxi, ish kunlari (hozir dushanba–shanba), har xizmatning odatdagi ijrochisi.

### Sinov natijasi (2026-12-25, mahalliy, sun’iy hisoblar)

- Unit 669 ta va PostgreSQL 152 ta sinov, `tsc` toza. Yangilari: `service-tariff.test.ts` (qo‘lda hisoblangan misollar), `service-deal.test.ts` (ikki bosish — bitta buyurtma, boshqa ijrochi faylni ko‘rmaydi, tarif o‘zgarsa eski buyurtma buzilmaydi, muddat xabari takrorlanmaydi, bir marta baho).
- Brauzer to‘plami (demo): 213 ta o‘tdi, 28 tasi shu muhitga tegishli emas, yiqilgani yo‘q. Yangisi: `service-tariff.spec.ts`.
- Ko‘rinish: telefon va kompyuter, asl va «Daftar» dizayni, kunduzgi va tungi rejimda qaraldi.

### Tekshirilmagan

Haqiqiy telefon, Safari, UZCLOUD serveri, haqiqiy ijrochi va buyurtmachilar.

### Ortga qaytish

`UNISTAY_MODULES=-services` bo‘limni darhol yopadi. Bitta xizmatda tarif olib tashlansa, u «Narx kelishiladi» holatiga qaytadi. Buyurtmalar o‘chmaydi.

## 15 — qismlar bo‘yicha

Egasining 15-prompti: `docs/unistay/prompts/15-prompt.txt`. Yo‘riqnoma: `MOLIYA.md`. Yangi modullar: `finance`, `pay-click`, `pay-payme` (hammasi sukutda yopiq). Yangi baza ko‘chirmasi: `0010_payments.sql`.

| Qism | Mazmuni | Holat |
|---|---|---|
| 15-1 | Bitta buyurtma va bitta pul hisobi. «Bank o‘tkazmasi», «Click», «Payme» alohida yoqiladi. Eski `payments` yopiq bo‘lsa ham ishlaydi, Premium obuna yoqilmaydi | **sinovdan o‘tdi** (mahalliy) |
| 15-2 | To‘lov oynasi: narx, takrorlanmas buyurtma raqami, qabul qiluvchi rekviziti, «Nusxalash» | **sinovdan o‘tdi** (mahalliy) |
| 15-3 | «To‘lov qildim»: to‘lovchi ismi, summa, vaqt, ixtiyoriy raqam va chek. Chek yopiq saqlanadi | **sinovdan o‘tdi** (mahalliy) |
| 15-4 | Administrator qarori: tasdiqlash, aniqlik kiritish, rad etish | **sinovdan o‘tdi** (mahalliy) |
| 15-5 | Bir tushum, bir tasdiq: baza cheklovi va bitta tranzaksiya | **sinovdan o‘tdi** (mahalliy) |
| 15-6 | Hisobot, qaytarish, ortiqcha tushum, qarorlar tarixi | **sinovdan o‘tdi** (mahalliy) |
| 15-7 | Click va Payme uchun ikki alohida ulanish | **taqlid bilan sinovdan o‘tdi**, haqiqiy xizmat ulanmagan |

### Qoidalar

- «To‘lov qildim» hech narsani ochmaydi. Kursni faqat administratorning bankdan tekshirgan qarori ochadi.
- Bitta bank operatsiyasi raqami faqat bitta buyurtmaga yoziladi. Ism, sana va summa bir xil bo‘lishi takror hisoblanmaydi.
- Qaror, tushum yozuvi, kirish huquqi va xabar birga saqlanadi. Xato bo‘lsa, hech biri qolmaydi.
- Haq to‘lash xizmatni «Bajarildi» qilmaydi, guruh tasdig‘i va mavzu muddatlarini o‘zgartirmaydi.
- Pul butun sonda (tiyin) hisoblanadi. Ulushlar yig‘indisi har doim summaga teng.
- To‘liq karta raqami, muddat, PIN, CVV va SMS kod so‘ralmaydi. Karta raqamiga o‘xshash yozuv qabul qilinmaydi.

### Sinov natijasi (2026-12-25, mahalliy, sun’iy hisoblar)

- `commerce.test.ts` (9 ta): ulush va chegirma misollari, 3000 ta tasodifiy hisobda yig‘indi tengligi, Toshkent vaqti, grafik.
- `finance-postgres.test.ts` (16 ta): Aziz va Anvar misoli, bir xil ism va summali ikki tushum, ikki administrator bir vaqtda, tasdiqlash o‘rtasida uzilish, kam, ortiqcha va ikkinchi tushum, qaytarish, chek maxfiyligi, guruhsiz xizmat, bepul kurs, Click va Payme taqlidi, takroriy xabar, hisobot tengligi.
- Ekran rasmlari: `screenshots-15/` (telefon va kompyuter, asl va «Daftar», yorug‘ va tungi).

### Tekshirilmagan

- Haqiqiy bank tushumi va haqiqiy bank ko‘chirmasi.
- Click va Payme’ning haqiqiy sinov muhiti.
- Haqiqiy telefon, Safari va UZCLOUD serveri.

### Ortga qaytarish

`UNISTAY_MODULES` dan `+finance` olib tashlanadi. To‘lov oynasi va «Moliya» yopiladi, yozuvlar bazada qoladi, sotib olingan kurslar ochiq qoladi.

## 16 — qismlar bo‘yicha

Egasining 16-prompti: `docs/unistay/prompts/16-prompt.txt`. Modul: `teacher-courses` (sukutda yopiq). Baza ko‘chirmasi: `0011_teacher_courses.sql`.

| Qism | Mazmuni | Holat |
|---|---|---|
| 16-1 | O‘qituvchi muharrirda faqat o‘z kurslarini, jurnalda faqat biriktirilgan guruhlarini ko‘radi. Hamma hisobni yuklaydigan eski yo‘llar mustaqil rejimda yopildi | **sinovdan o‘tdi** (mahalliy) |
| 16-2 | Kurs muharriri: nom, tavsif, til, daraja, muqova, darslar, fayllar, test. Qoralama → ko‘rik → qaytarish yoki tasdiq → nashr → arxiv | **sinovdan o‘tdi** (mahalliy) |
| 16-3 | Guruh hamma kursda bitta ro‘yxatdan. Kursga yozilish — «odam va kurs» juftligi | **sinovdan o‘tdi** (mahalliy) |
| 16-4 | Bepul kurs tanlovdan keyin darhol ochiladi. Jurnal, tarkib va reyting faqat guruh tasdig‘idan keyin | **sinovdan o‘tdi** (mahalliy) |
| 16-5 | Yangi kurs o‘zi «Kurslar va narxlar»ga tushadi. Ruxsat darsda, videoda va faylda ham tekshiriladi | **sinovdan o‘tdi** (mahalliy) |
| 16-6 | O‘qituvchining savdosi, qaytarishlari, ulushi, sharhlari va pul yechishi. `finance` yopiq bo‘lsa ham muharrir va bepul kurs ishlaydi | **sinovdan o‘tdi** (mahalliy) |

### Qoidalar

- Ko‘rikka yuborilgan nusxa o‘zgarmaydi. Administrator aynan ko‘rgan narsasini nashr qiladi, keyingi qoralama saytni buzmaydi.
- O‘qituvchi o‘z kursini o‘zi nashr qila olmaydi va narxini o‘zi belgilamaydi.
- Mualliflik guruhdagi odamlarning ma’lumotini ochmaydi: jurnal faqat biriktirilgan guruh uchun.
- Guruhdan chiqarilgan odamning bali, davom etish joyi va sotib olgan kursi qoladi. Faqat guruhga bog‘liq bepul imtiyoz qayta hisoblanadi.
- Kutilayotgan guruh so‘rovi pullik darsni bepul ochmaydi.
- **Guruhi bor odam yangi kursda bitta tugma bosadi:** «… guruhi bilan o‘qiyman» yoki «Guruhsiz o‘qiyman». Takror so‘rov ketmaydi.
- **Hozirgi o‘quvchilar:** ko‘chirma guruhi bor va kursga yozilgan hamma odamni asosiy kursga o‘zi yozadi. Ularga hech narsa bosish kerak emas (alohida sinov: eski ma’lumot nusxasida).

### Sinov natijasi

- `teacher-courses-postgres.test.ts` (12 ta): ikki kurs, ikki guruh, ikki o‘qituvchi; bitta odamda bitta guruh va ikkita kurs yozuvi; ball o‘chmasligi; begona o‘qituvchi; pullik dars; ko‘chirma eski ma’lumot nusxasida.
- Brauzerda to‘liq yo‘l: ariza → o‘qituvchi → kurs → ko‘rik → nashr → sinov darsi → sotuv (`standalone.spec.ts`, «16 + 16.1»).

### Ortga qaytarish

- Bo‘limni yopish: `UNISTAY_MODULES` dan `+teacher-courses` olib tashlanadi. Kurslar va yozuvlar bazada qoladi.
- Oldingi **kodga** qaytish: ko‘chirma `course_members` jadvalining kalitini o‘zgartiradi, eski kod yangi bazada ishlamaydi. Yangilashdan oldin olingan zaxira kerak, buyruq uni o‘zi oladi.

## 16.1 — qismlar bo‘yicha

Egasining 16.1-prompti: `docs/unistay/prompts/16.1-prompt.txt`. Ko‘chirmalar: `0012_order_care.sql`, `0013_promo_referral.sql`, `0014_teacher_apply.sql`. Yo‘riqnoma: `MOLIYA.md`.

| Band | Mazmuni | Modul | Holat |
|---|---|---|---|
| 1 | Himoyalangan namuna: server suv belgisi tushgan kichik rasm yasaydi, asl fayl to‘lovdan keyin | `order-care` | **sinovdan o‘tdi** (mahalliy) |
| 2 | «Buyurtma bo‘yicha yordam»: tuzatish, administratorga murojaat, pulni qaytarish so‘rovi | `order-care` | **sinovdan o‘tdi** (mahalliy) |
| 3 | «Ish va daromad»: yangi, bugungi va bajarilgan ishlar, daromad, komissiyalar, pul yechish | `earnings` | **sinovdan o‘tdi** (mahalliy) |
| 4 | Promokodlar: foiz, vaqt, limitlar, kurs, xizmat va guruh bo‘yicha | `promo-codes` | **sinovdan o‘tdi** (mahalliy) |
| 5 | Moliyaviy panel: kunlik grafik, ulushlar jadvali, operatsiyalar, filtrlar | `finance` | **sinovdan o‘tdi** (mahalliy) |
| 6 | «Do‘stni taklif qilish»: shaxsiy havola va bir martalik chegirma | `referral` | **sinovdan o‘tdi** (mahalliy) |
| 7 | «O‘qituvchi bo‘lish» arizasi, yopiq hujjatlar, qaror | `teacher-apply` | **sinovdan o‘tdi** (mahalliy) |
| 8 | Bepul sinov darsi: bir yoki ikki dars, ruxsat etilgan ilovalar | `trial-lessons` | **sinovdan o‘tdi** (mahalliy) |
| 9 | Ulushlar: kurs sharti → o‘qituvchi → platforma, 0% ham haqiqiy qiymat | `finance` | **sinovdan o‘tdi** (mahalliy) |

### Oltita qabul holati

| № | Holat | Natija | Qayerda |
|---|---|---|---|
| 1 | Guruhsiz odam namuna ko‘radi, tuzatish so‘raydi, yangi versiya keladi. To‘lovgacha asl fayl qaytmaydi. Boshqa odam to‘lasa ham fayl faqat xaridorga ochiladi | **o‘tdi** | `order-care-postgres`, brauzerda «14 + 16.1» |
| 2 | Ikki administrator bir tushumni tasdiqlaydi: bitta tushum, bitta huquq. Takror xabar chegirma va mukofotni ko‘paytirmaydi | **o‘tdi** | `finance-postgres`, `promo-referral-postgres` |
| 3 | START oxirgi joyi, TERDU kutayotgan guruh, NAVROZ tugagan, UNISTAY20 ikkinchi xarid, o‘zini taklif qilish, bitta do‘stga ikki havola | **o‘tdi** | `promo-referral-postgres` |
| 4 | Ijrochi begona ishni ko‘rmaydi. Nizo, qaytarish va parallel yechishda bir pul ikki marta sarflanmaydi. Takror to‘liq qaytarish hech narsani o‘zgartirmaydi | **o‘tdi** | `order-care-postgres`, `promo-referral-postgres` |
| 5 | Ariza vakolat bermaydi, begona odam diplomni ko‘rmaydi, uchinchi dars yopiq, xarid qilgan odamga qayta to‘lov chiqmaydi | **o‘tdi** | `teacher-apply-postgres`, `teacher-courses-postgres`, brauzerda «16 + 16.1» |
| 6 | 80/20 dan 90/10 ga o‘tish: eski sotuv va qaytarishi 80/20 da qoladi. Platforma kursi 0/100. Oylik namuna 10 000 000 so‘m | **o‘tdi** | `promo-referral-postgres`, `month-report-postgres` |

### Bilib qo‘yiladigan qoidalar

- **Namuna.** Rasm va PDF’dan server o‘zi namuna yasaydi: sahifalarning uchdan biri, ko‘pi bilan 3 ta (ijrochi o‘zi 5 tagacha sahifa tanlashi mumkin). Boshqa formatda ijrochi alohida namuna yuklaydi, asl fayl hech qachon namuna sifatida ketmaydi. Yangi versiya chiqsa, eski namuna havolasi yopiladi.
- **Birinchi xarid** — tasdiqlangan tushumi bor birinchi xarid. Keyin qaytarilgan xarid ham sanaladi. Bepul ruxsat sanalmaydi.
- **Bitta xaridga bitta chegirma.** Ikkita mos kelsa, odam o‘zi tanlaydi.
- **Joy bandligi.** Narx saqlanadigan muddat tugasa, joy bo‘shaydi. Tekshiruvga yuborilgan to‘lovda qarorgacha saqlanadi. Muddatidan keyin kelgan to‘lovda chegirmani saqlash yoki saqlamaslikni administrator tanlaydi.
- **Chegirmani kim qoplashi** har kodda tanlanadi: ikkalasi ulushiga qarab, faqat UniStay yoki faqat sotuvchi. UniStay qoplasa, sotuvchi ulushi to‘liq narxdan hisoblanadi, lekin haqiqatda tushgan puldan oshmaydi.
- **Taklif.** IP manzil va qurilma solishtirilmaydi, bitta Wi-Fi sabab hech kim bloklanmaydi. Shubhali holat (bir kunda juda ko‘p yangi do‘st, taklif qilganning o‘zi to‘lagan, bir odam bir necha do‘st uchun to‘lagan, ismlar bir xil) administratorga chiqadi, mukofot bloklanmaydi. To‘liq qaytarilgan xaridning ishlatilmagan mukofoti bekor bo‘ladi, ishlatilgani administrator ko‘rigiga chiqadi, odamga qarz yozilmaydi.
- **Ariza.** Hujjat saqlash muddati belgilanmaguncha hujjat ham, ariza ham qabul qilinmaydi: faqat matn qoralamasi saqlanadi va administratorning «Bugungi ishlar»iga «O‘qituvchilik arizasi hali ochilmagan» ishi chiqadi. Yuborilgan arizada o‘sha paytdagi muddat qoladi. Muddat tugagach hujjat bir soat ichida o‘chadi, zaxira nusxalarida ularning muddati tugaguncha turadi.
- **Yangi o‘qituvchi.** Ikki bosqichli kirishni yoqmaguncha o‘qituvchi bo‘limlari yopiq, lekin o‘z kabineti, buyurtma va xaridlari ochiq. Guruhi, xaridlari va eski ballari qoladi, yangi ball yig‘maydi va reytingda ko‘rinmaydi.
- **Sinov darsi** faqat o‘qituvchi muharrirda yaratgan kurslarda bor. Ball, reyting, test va sertifikat bermaydi.
- **Pul yechish.** Bir vaqtda bitta ochiq so‘rov. So‘ralgan pul darhol band bo‘ladi. Pulni administrator bankda o‘zi o‘tkazadi, avtomatik o‘tkazma yo‘q.
- **Eski yozuvda ulush noma’lum** bo‘lsa, hisobotda «… ta eski sotuvda ulush kelishuvi topilmadi» ogohlantirishi chiqadi. Tizim foizni o‘zi taxmin qilmaydi.

### Ishga tushirishdan oldin egasi tasdiqlaydi

Hammasi sukutda bo‘sh yoki yopiq. Bo‘sh qiymatda tegishli bo‘lim ishlamaydi va taxminiy raqam ko‘rsatilmaydi. Joyi: **Boshqaruv → Sayt boshqaruvi → Moliya**.

| № | Nima | Qayerda | Hozir |
|---|---|---|---|
| 1 | Qabul qiluvchi rekviziti (ism, karta yoki hisob, bank) | Sozlamalar | kiritilmagan |
| 2 | To‘lov usuli: bank o‘tkazmasi, Click, Payme | Sozlamalar | Click va Payme yopiq |
| 3 | Moliyaviy vakolat kimlarga beriladi | Sozlamalar | faqat bosh administrator |
| 4 | Narx va chegirma joyi necha soat saqlanadi | Sozlamalar | 48 soat |
| 5 | Nizo va qaytarishni necha kun ichida so‘rash mumkin | Sozlamalar | bo‘sh |
| 6 | Ulushni sotuvdan necha kun keyin yechish mumkin | Sozlamalar | bo‘sh |
| 7 | Eng kam yechish summasi | Sozlamalar | bo‘sh |
| 8 | Umumiy ulush: o‘qituvchi va UniStay, ijrochi va UniStay. Alohida o‘qituvchi yoki kurs sharti | Ulushlar | qoida yo‘q, sotuv boshlanmaydi |
| 9 | Bank yoki to‘lov tizimi haqi qancha (haqiqiy summasi yoziladi, UniStay ulushidan ayriladi) | To‘lovlar | yozilmagan |
| 10 | Aksiyalar: kod nomi, foiz, sana, jami va bir kishiga soni, qaysi kurs, xizmat, guruh, faqat birinchi xaridgami | Promokodlar | kod yo‘q |
| 11 | Har aksiyada chegirmani kim qoplaydi | Promokodlar | kod bilan birga |
| 12 | Taklif: chegirma foizi, amal qilish kuni, kutish kuni, mos mahsulotlar, eng kam xarid, kim qoplaydi | Sozlamalar | bo‘sh, taklif ishlamaydi |
| 13 | O‘qituvchilik hujjatlari qarordan keyin necha kun saqlanadi | Sozlamalar | bo‘sh, ariza qabul qilinmaydi |
| 14 | Har xizmatning birligi, narxi, muddati, bepul tuzatish soni | Professional xizmatlar → Katalog → Tarif | bo‘sh, «Narx kelishiladi» |
| 15 | Har kursning narxi va kimga bepul | Kurslar va narxlar | kurslar bepul |
| 16 | Qaytarish, maxfiylik va foydalanish shartlari matni | huquqshunos bilan ko‘rish | standart matn |

### Sinov natijasi (2026-12-26, mahalliy, sun’iy hisoblar)

- Unit 678 ta va PostgreSQL 224 ta sinov o‘tdi, `tsc` toza.
- Server rejimidagi qabul sinovi (ishlab chiqarish yig‘masi, PostgreSQL): 14 tadan 14 tasi. Yangi uchtasi to‘liq yo‘lni bosib o‘tadi: to‘lov + promokod + taklif; ariza → kurs → sinov darsi → sotuv; buyurtma → namuna → tuzatish → to‘lov → asl fayl.
- Oddiy (demo) rejimdagi brauzer to‘plami: 213 ta o‘tdi, yiqilgani yo‘q. To‘liq yurgizishda `services.spec.ts` dagi uchta sinov yiqildi: 16.1 da xodimga ko‘rinadigan yozuv o‘zgargan, sinov eskisini kutgan. Sinov moslandi va shu fayl qayta o‘tdi (6 tadan 6).
- **Serverdagi versiyadan yangilanish mashqi.** Serverda turgan versiya (`ef475b3`) alohida yig‘ildi, unda sun’iy hisoblar bilan guruh, buyurtma va test yozuvlari yaratildi, keyin baza va kod yangilandi:
  - beshta ko‘chirma 0,2 soniyada o‘tdi, hech bir jadvaldan yozuv yo‘qolmadi, kutayotgan guruh so‘rovi ko‘chdi, kirgan odamlar chiqarib yuborilmadi;
  - 10 xil odam nomidan 25 manzil so‘raldi (250 so‘rov): hammasida javob holati avvalgidek. Farq faqat yangi qo‘shilgan maydonlar, vaqt va o‘lchovlarda;
  - yangi modullar yopiq holda ularning 11 ta manzili `404 MODULE_DISABLED` qaytardi;
  - ortga qaytish: yangilashdan oldingi zaxira tiklandi, eski versiya ochildi.
  Baza qismi doimiy sinovga aylantirildi: `upgrade-postgres`.
- Ko‘rinish: telefon (390 px) va kompyuter, asl va «Daftar», yorug‘ va tungi, uch til. Rasmlar: `screenshots-16/`.

**Qabul sinovida topilib tuzatilgan kamchiliklar:**

- Serverdagi `unistay-user.mjs --group` buyrug‘i bilan ochilgan hisob kursga yozilmay qolardi (GitHub’dagi `standalone` tekshiruvi shu sabab yiqilgan).
- Tuzatish so‘ralgani faqat bir lahzalik xabarda ko‘rinardi. Endi buyurtmada doim turadi.
- «Bugungi ishlar»dagi buyurtma qatorida to‘lov kutayotgani va summasi ko‘rinmasdi.
- Sahifa ochiq turganda nashr qilingan kurs havolasi «Kurs topilmadi» chiqarardi.
- Yangi tasdiqlangan o‘qituvchi ikki bosqichli kirishni yoqmaguncha o‘z xaridini ko‘ra olmasdi.

### Tekshirilmagan

- Haqiqiy bank tushumi, haqiqiy qaytarish va ulush o‘tkazish.
- Click va Payme’ning haqiqiy sinov muhiti (shartnoma va kalit yo‘q).
- Haqiqiy telefon, Safari va UZCLOUD serveri.
- Kurs ichidagi YouTube videosi: sinov muhitida tashqi internet yopiq.
- Haqiqiy ijrochi, o‘qituvchi va xaridorlar bilan ishlash.

### Ortga qaytarish

- Bitta bo‘limni yopish: `UNISTAY_MODULES` dan o‘sha modul olib tashlanadi (`+order-care`, `+earnings`, `+promo-codes`, `+referral`, `+teacher-apply`, `+trial-lessons`). Yozuvlar qoladi, sotib olingan kurs va fayllar ochiq qoladi.
- `order-care` yopilsa, buyurtmalar 14 dagi oddiy ko‘rinishga qaytadi.
- Oldingi kodga qaytish uchun yangilashdan oldingi zaxira kerak (sababi 16 da).

## Arena — savollar blankasi

Egasining xabari: `prompts/arena-2.txt` (to‘rtta rasm bilan). Yangi o‘yin qo‘shilmadi, mavjud uchtasi yangi ko‘rinishga o‘tdi.

### Nima qilindi

- **Bosh sahifa** (`components/arena/home.tsx`, `cards.tsx`, `profile.tsx`, `app/arena-hub.css`): katta rasmli o‘yin kartalari, savollar blankasi, o‘ngda profil paneli (daraja, o‘yinlar soni, to‘g‘ri javoblar foizi, nishonlar, havolalar). Telefonda panel pastga tushadi. Ranglar faqat dizayn o‘zgaruvchilaridan olinadi, shuning uchun asl, «Daftar», tungi rejim va studiyada yaratilgan dizaynga o‘zi moslashadi.
- **Muqovalar** (`public/arena/`): «Jonli test» va «Jamoaviy poyga» egasi yuborgan rasmlar bilan, «Logoni top» (avval «Brendni top») esa namunaga qarab noldan yasalgan 3D rasm bilan (1200×750, belgilari o‘ylab topilgan, hech bir kompaniyaniki emas). Administrator ularni «Dizayn va kontent → Logotip va brend → Arena o‘yinlari muqovasi»da almashtiradi.
- **Bo‘limlar** (`lib/arena/games.ts`): keyingi o‘yin shu ro‘yxatga bitta qator bo‘lib qo‘shiladi, karta va bo‘lim o‘zi chiqadi.
- **«Jonli test» → «Savollar blankasi»**: kurs mavzulari o‘rniga nomi, muqovasi va yo‘nalishi bor blankalar, qidiruv va o‘nta yo‘nalish. Mavzu bo‘yicha o‘yin pastdagi kichik havolada qoldi.
- **Blanka tuzish**: nom, yo‘nalish, muqova, 50 tagacha savol, har savolga rasm, izoh, kutubxonaga qo‘yish. Yozilgani sahifa yangilansa ham yo‘qolmaydi.
- **Uch xil qatnashish**: kod bilan kirish; «O‘zim ishlayman» (darhol boshlanadi); «O‘yin tashkil etish» (kod, QR, Telegram havolasi, «Men ham o‘ynayman»). Bu o‘yinlar ballsiz. Ochiq xonasi bor odamga o‘sha xonaga qaytish tugmasi chiqadi.
- **Beshta tayyor blanka** (`lib/server/arena/starter.ts`): Ingliz tili, Mantiqiy savollar, Zakovat savollari, O‘zbekiston: tarix va geografiya, Tez hisob — har birida 10 savol.
- **Nazorat**: kutubxonadagi blankaga shikoyat yuborish; moderator yoki administrator sababini yozib yashiradi.
- **Maxfiylik siyosati**: uch tilda band qo‘shildi (matnni egasi ko‘rib chiqishi kerak).

### Server

- Ko‘chirma `0015_arena_bank.sql`: `arena_sets` ga yo‘nalish, muqova, kutubxona belgisi, muallif nomi, foydalanish soni va yashirish sababi. Eski blankalar shaxsiyligicha qoladi.
- To‘g‘ri javob ro‘yxatda, blanka sahifasida va savol ochiq paytda brauzerga yuborilmaydi. Shaxsiy blanka boshqalarga `404`.
- Rasm baytlaridan tekshiriladi va WebP’ga qayta yoziladi, suratga olish ma’lumotlari qolmaydi; server rejimida antivirusdan ham o‘tadi. Blankaga qo‘yilmagan rasm bir kundan keyin o‘chadi. Hisob o‘chirilsa, blankalari va rasmlari ham o‘chadi.
- Ruxsatlar: `ROLES.md`, modul: `UZCLOUD.md`.
- Yo‘lda tuzatildi: administrator birovning xonasiga kod bilan kirsa, o‘ynay olmay kuzatuvchi bo‘lib qolardi. Endi oddiy ishtirokchi bo‘ladi va javobni oldindan ko‘rmaydi.

### Sinovlar

- Birlik va PostgreSQL sinovlari: 922 ta o‘tdi, 12 tasi o‘tkazib yuborildi (Firebase emulyatorini talab qiladi yoki yopiq). Yangilari: `tests/arena-bank.test.ts` (19 ta), `tests/arena-postgres.test.ts` dagi blanka sinovi.
- To‘liq brauzer to‘plami: 219 ta o‘tdi, 28 tasi o‘tkazib yuborildi (yopilgan eski o‘yinlar va Firebase), xato yo‘q. Yangisi: `tests/browser/arena-bank.spec.ts` (5 ta).
- Server yig‘ilmasidagi qabul sinovi (PostgreSQL): 15 tadan 15 tasi. Yangisi: modul yopiq va ochiq holatda ikki foydalanuvchi.
- Ko‘chirma 14 → 15 alohida vaqtinchalik bazada mashq qilindi: eski blankalar savollari bilan joyida qoldi va shaxsiyligicha turibdi.
- Ko‘z bilan: asl va «Daftar», yorug‘ va tungi, kompyuter va telefon. Yon tomonga siljish va sahifa xatosi yo‘q.

### Tekshirilmagan

- Haqiqiy telefon, Safari, UZCLOUD serveri va haqiqiy sinf.
- «Jonli test» va «Jamoaviy poyga» muqovalari 800×500: katta ekranda zichroq rasm kerak bo‘lsa almashtiriladi. «Jamoaviy poyga» muqovasidagi kompaniya va poyga belgilari o‘z egalariga tegishli.

Ekran rasmlari: `screenshots-arena/`.

## 17 — qismlar bo‘yicha

Egasining prompti: `prompts/17-prompt.txt`. Maqsad: odam ishonchli imkoniyatni topsin, nima yetishmayotganini va qachon ariza topshirishini bilsin. Modul `grant-ai` sukutda yopiq, faqat mustaqil (PostgreSQL) rejimda ishlaydi. Yangi ko‘chirma: `0016_grants.sql`.

| Band | Holat | Nima bor |
|---|---|---|
| 1. Qo‘lda tekshirilgan katalog, uchta alohida huquq | **sinovdan o‘tdi** | Grant, yozgi maktab, almashinuv, stajirovka. Tashkilot, davlat, yo‘nalish, bosqich, til, GPA va shkalasi, mablag‘, hujjatlar, muddat, vaqt mintaqasi, rasmiy havola, oxirgi tekshiruv. Vakolatlar: «Grant kirituvchi», «Grant tekshiruvchi», «Grant nashrchi» |
| 2. Manba, eskirish, arxiv, «Bugungi ishlar» | **sinovdan o‘tdi** | Manbasi tekshirilmagan yozuv qoralamada qoladi, baza ham uni chiqarmaydi. 30 kunda qayta tekshirilmagani ro‘yxatdan tushadi, muddati tugagani arxivga o‘tadi. Noma’lum sana «Muddati noma’lum» bo‘lib qoladi |
| 3. Filtr va moslik | **sinovdan o‘tdi** | Filtr hammaga, mehmonga ham. Moslik faqat rozilik bilan: «Mos», «Talab bajarilmagan», «Ma’lumot yetishmaydi» band-band. Foiz ishlatilmadi, o‘rniga ochiq son: «Majburiy 6 ta talabdan 3 tasi mos» |
| 4. Saqlash, hujjatlar, qoralama, eslatma | **sinovdan o‘tdi** | Hujjatlar ro‘yxati belgilanadi, o‘z hujjatini qo‘shadi, qoralama yozadi, 14, 7, 3 yoki 1 kun oldin eslatma oladi. Arizani odam rasmiy saytda o‘zi yuboradi. Xizmatlar ochiq bo‘lsa «Maslahat olish» 14 dagi xizmatlarga olib boradi |
| 5. AI | **ulanmagan** | Katalog va qoidalar AI’siz ishlaydi. AI ulanganda faqat shu katalogdan tanlaydi: yozuvni faqat uchta vakolat orqali odam yaratadi |

### Qanday ishlaydi

- **Yo‘l:** qoralama → tekshiruvda → nashrga tayyor → saytda → (qayta tekshirish yoki arxiv). Tekshiruvchi rasmiy sahifani ochib, to‘rtta bandni belgilaydi. O‘zi oxirgi tahrir qilgan yozuvni tekshira olmaydi. Administrator tekshira oladi, lekin «o‘zim kiritganman va o‘zim tekshiryapman» deb belgilashi shart, bu tarixda qoladi.
- **Saytdagi yozuv tahrirlansa** eski nusxa ko‘rinib turadi. Yangisi qayta tekshirilib chiqarilgach almashadi va saqlaganlarga nima o‘zgargani haqida bitta xabar boradi. Moslik har ochilishda yangi shartlar bilan hisoblanadi.
- **Namuna yozuv** saytga chiqmaydi: tugmasi yo‘q, server va baza ham rad etadi.
- **Noma’lum GPA shkalasi** taxminan aylantirilmaydi, «Ma’lumot yetishmaydi» bo‘ladi. Majburiy til talabi bajarilmasa qizil belgi bilan birinchi aytiladi.
- **Eslatma** bazada bir marta band qilinadi, shuning uchun ikki server jarayoni ham bitta xabarni ikki marta yubormaydi. Vaqt: Toshkent bo‘yicha soat 09:00.
- **Bosh sahifadagi raqam:** eng yaqin saqlangan grant muddatigacha necha kun. Saqlangan grant bo‘lmasa raqam chiqmaydi.
- **Kabinet, «Bugun» va qidiruv:** «Grantlarim» bo‘limi, muddatga 14 kun qolganda «Bugun»da birinchi ish, qidiruvda faqat chiqarilgan yozuvlar.
- **Maxfiylik siyosati:** uch tilda band qo‘shildi (matnni egasi ko‘rib chiqishi kerak). Hisob o‘chirilsa, moslik ma’lumotlari, saqlanganlar va qoralamalar ham o‘chadi.

### Sinovlar

- Qoidalar: `tests/grants.test.ts` (15 ta). To‘liq profil, noma’lum GPA shkalasi, bajarilmagan majburiy til talabi, tugagan muddat, vaqt mintaqasi.
- PostgreSQL va API: `tests/grants-postgres.test.ts` (11 ta). Uch vakolat, o‘z tahririni tekshira olmaslik, namuna chiqmasligi, manba o‘zgarganda bitta xabar, bitta eslatma ikki marta kelmasligi, arxiv, begona odam, yopiq modul, hisob o‘chirish.
- Server yig‘ilmasidagi qabul sinovi (haqiqiy brauzer): kirituvchi yozadi → administrator tekshirib chiqaradi → mehmon topadi va filtrlaydi → kurssiz odam telefonda saqlaydi, moslikni va eslatmani ko‘radi → sana o‘zgaradi → server qayta ishga tushadi → modul yopiladi.
- Butun loyiha: birlik va PostgreSQL sinovlari 948 ta o‘tdi, 11 tasi o‘tkazib yuborildi (Firebase emulyatorini talab qiladi), xato yo‘q.
- Eski bo‘limlar buzilmagani: brauzer sinovlari 219 ta o‘tdi (28 tasi bu muhitda o‘tkazib yuboriladi), server yig‘ilmasidagi 16 ta qabul sinovining hammasi o‘tdi.
- Ko‘z bilan: asl va «Daftar», yorug‘ va tungi, kompyuter va telefon, uch til. Yon tomonga siljish yo‘q.
- Yo‘lda topilib tuzatildi: o‘zgarmagan yozuv qayta saqlansa «o‘zgargan» deb hisoblanardi; hujjat belgisi server javobigacha o‘zgarmay turardi; telefonda «Filtr» tugmasi chetdan chiqib qolardi.

### Tekshirilmagan

- Haqiqiy telefon, Safari va UZCLOUD serveri.
- Haqiqiy grantlar: katalog bo‘sh. Egasining qarori (2026-12-26): grantni administrator kiritadi, tekshiradi va chiqaradi. Uchta alohida vakolat kodda qoladi, hozircha hech kimga berilmaydi.
- Telefonga (push) eslatma: hozir saytdagi qo‘ng‘iroqchaga keladi, telefonga faqat bildirishnomani yoqqan odamga.

### Ortga qaytarish

`.env` da `UNISTAY_MODULES` ichidagi `+grant-ai` ni olib tashlang (yoki `-grant-ai`) va `docker compose up -d app worker`. Menyu, manzil va API darhol yopiladi, ma’lumot bazada qoladi.

Ekran rasmlari: `screenshots-17/`.

## 19 — qismlar bo‘yicha

Egasining prompti: `prompts/19-prompt.txt`. Maqsad: odam qaysi yutug‘ini ko‘rsatishni o‘zi tanlasin va ochiq profil yaratmasdan CV yuklab olsin. Modul `passport` sukutda yopiq, faqat mustaqil (PostgreSQL) rejimda ishlaydi. Yangi ko‘chirmalar: `0017_passport.sql`, `0018_answers.sql`, `0019_questions.sql`.

**Egasining yangi qarori (2026-12-26, `prompts/19-savollar.txt`):** foydalanuvchi saytga hech narsa yuklamaydi, faqat o‘zi haqidagi savollarga javob beradi. Javoblar keyin AI ulanganda shaxsiy tavsiya, yo‘l xaritasi, grant, loyiha va tanlovlarni taklif qilishga asos bo‘ladi. Shu sabab promptdagi hujjat yuklash, «tekshirish kutilayotgan» holati va xodim tekshiruvi olib tashlandi. Bo‘lim nomi ham o‘zgardi: menyuda «Men haqimda», sahifada «Men haqimda va CV» («pasport» so‘zi shaxsiy hujjatga o‘xshab chalkashtirar edi). AI hali ulanmagan, sahifa buni ochiq aytadi.

**Egasining ikkinchi qarori (2026-12-26, o‘sha faylda):** savollarni administrator boshqaradi, odam o‘z so‘zi bilan ham javob beradi, javoblarni administrator o‘qiydi. Shu sabab javob berishdan oldin odamga kim va nima uchun o‘qishi ko‘rsatiladi va rozilik so‘raladi. CV va yozuvlar administratorga ochilmagan: egasi so‘ramadi.

| Band | Holat | Nima bor |
|---|---|---|
| 0. «Men haqimda» savollari | **sinovdan o‘tdi** | 13 ta tayyor savol, o‘qiydigan odamga 14 ta: maqsad, ta’lim bosqichi, mashg‘ulot, yo‘nalish, o‘rtacha baho, chet tillari, qiziqtirgan imkoniyatlar, qayerda qatnasha olishi, oldingi tajriba, bo‘sh vaqt, to‘lov, xalaqit berayotgan narsa, g‘oya va oxirida «Yana nima qo‘shmoqchisiz?». Oltita savolda «Boshqa, o‘zim yozaman» bor. Bittadan chiqadi, hammasi ixtiyoriy, javob darhol saqlanadi, istalgan payt o‘zgaradi yoki o‘chadi |
| 0.1. Rozilik | **sinovdan o‘tdi** | Birinchi savoldan oldin kim o‘qishi, maqsad va nimalarni yozmaslik ko‘rsatiladi. Odam belgilamaguncha savol chiqmaydi va server ham javobni saqlamaydi. Hamma javob o‘chirilsa, rozilik bekor bo‘ladi |
| 0.2. Savollarni boshqarish | **sinovdan o‘tdi** | «Bugungi ishlar → Men haqimda: savol va javoblar → Savollar». Administrator savol qo‘shadi (bitta javob, bir nechta javob yoki o‘zi yozadi), uch tilda kiritadi, tartibini o‘zgartiradi, yashiradi. Ko‘pi bilan 30 ta qo‘shimcha savol, har birida 20 tagacha variant |
| 0.3. Javoblarni o‘qish | **sinovdan o‘tdi** | «Natijalar»: har variantni nechta odam tanlagani, bosilsa kimligi, yozma javoblar. «Odamlar»: ism yoki login bo‘yicha qidirish, bitta odamning hamma javobi. Faqat administrator roli va ikki bosqichli kirish bilan |
| 1. O‘z manbasidan o‘qish, kurssiz odam | **sinovdan o‘tdi** | Ball, 15 ta yutuq, yakunlangan kurs va sertifikat har safar o‘z joyidan o‘qiladi, nusxasi yaratilmaydi. Kurssiz odam ta’lim, ish, loyiha, volontyorlik, ko‘nikma, til va boshqa joydan olgan sertifikatini yozib qo‘yadi (faylsiz) |
| 2. Holatlar, maxfiylik, sertifikat sharti | **sinovdan o‘tdi** | «UniStay tasdiqlagan» faqat saytning o‘zi bergan sertifikat, kurs va yutuqda, qolgani «O‘zi kiritgan» — belgi va so‘z bilan. Ball, guruh va baho CV’ga ham, havolaga ham chiqmaydi. Yakuniy test 15 mavzuning hammasidan savol to‘liq bo‘lsa va o‘tish bali yig‘ilsa sertifikat beradi, aks holda faqat natija |
| 3. «CV tayyorlash» | **sinovdan o‘tdi** | Ish, grant yoki umumiy portfolio uchun bo‘lim va yozuv tanlash, tartiblash, oldindan ko‘rish (yuklanadigan faylning aynan o‘zi), PDF. Sarlavhalar o‘zbek lotini, o‘zbek kirilli, rus yoki ingliz tilida. Noto Sans shrifti faylga joylanadi. Yozuvi yo‘q bo‘lim chiqmaydi |
| 4. Yopiq profil va havola | **sinovdan o‘tdi** | Avval ommaviy nusxa ko‘riladi, keyin havola yaratiladi: 7, 30, 90 kun yoki muddatsiz. Yangi manzil olish va yopish darhol ishlaydi. Telefon, manzil, e-pochta faqat belgilansa chiqadi. Login, ichki raqam, guruh va savollarga javoblar hech qachon chiqmaydi |
| 5. Sertifikat QR’i | **sinovdan o‘tdi** | Begona odam faqat ism, kurs, sana va holatni ko‘radi. Administrator bekor qilsa «Sertifikat bekor qilingan» chiqadi. QR portfolioni ochmaydi |

### Qanday ishlaydi

- **Javoblar kimga ko‘rinadi:** egasiga va administratorga (rozilik berilgan bo‘lsa). O‘qituvchi va boshqa xodimlarga ko‘rinmaydi: bu ishni vakolat bilan berib bo‘lmaydi. CV’ga va havolaga chiqmaydi, tashqi xizmatga yuborilmaydi.
- **Har ochish yoziladi:** administrator kimning yoki qaysi savolning javobini ochgani `audit_log` ga tushadi, javob matni yozilmaydi. Jurnalga yozib bo‘lmasa, javob ham ko‘rsatilmaydi.
- **Administratorga ochilmaydi:** CV, yozuvlar, telefon va e-pochta, grantlar bo‘limidagi moslik ma’lumoti.
- **Javob berilgan savol yo‘qolmaydi:** uni o‘chirib yoki turini o‘zgartirib bo‘lmaydi, faqat yashirish mumkin. Olib tashlangan variant yangi javobda chiqmaydi, eski javobda nomi qoladi. Yashirilgan savolga berilgan javobni egasi ko‘radi va o‘chira oladi.
- **AI ulanganda:** AI ulanadigan bosqichda bu ma’lumotni yuborish uchun alohida rozilik so‘raladi. Bazaga kirish huquqi bor odam (server egasi) ularni texnik jihatdan ko‘ra oladi.
- **Javoblar AI uchun tayyor:** «Boshqa» va yozma javobdan tashqari matn emas, tayyor variant kaliti saqlanadi (`lib/answers.ts`), shuning uchun keyin grant, tanlov va loyihalarni shu bo‘yicha saralash mumkin. Bosqich, yo‘nalish, baho va til grantlar bo‘limi bilan bir xil ro‘yxatdan.
- **Bir narsa ikki marta so‘ralmaydi:** «Grantlar → Ma’lumotlarim» oynasi shu javoblar bilan to‘lib ochiladi. Odam rozilik berib saqlamaguncha u yerda hech narsa saqlanmaydi.
- **Tayyor savollarda so‘ralmaydi:** jins, tug‘ilgan sana, millat, manzil, hujjat raqami. Savol qo‘shish oynasida administratorga parol, karta, hujjat, sog‘liq, din va siyosiy qarash haqida so‘ramaslik eslatiladi. Buni sayt o‘zi tekshira olmaydi.
- **Savol matnlari:** tayyor savollarniki «Dizayn va kontent → Men haqimda va CV → Savollar»da, qo‘shilganlariniki savolning o‘zida uch tilda o‘zgartiriladi.
- **Havola manzili** `#portfolio/…` ko‘rinishida: kalit server jurnaliga tushmaydi, bazada xeshi va shifrlangani turadi, yopilganda shifrlangani ham o‘chadi. Yopilgan, muddati tugagan va noto‘g‘ri havola bir xil javob beradi. Javob keshlanmaydi, sahifaga qaytilganda server yana so‘raladi.
- **Yozuv tahrirlansa** havolada ham yangilanadi. Yangi yozuv esa o‘zi qo‘shilib qolmaydi: egasi belgilaydi.
- **Oldin yuklab olingan PDF** qaytarib olinmaydi. Bu CV sahifasida, havola sahifasida va yopish oynasida yozilgan.
- **Shriftda yo‘q belgi** (masalan, emoji) tushib qolsa, sahifa qaysi belgi ekanini aytadi.
- **Sertifikat sahifasi:** egasi ham sukutda faqat ism, kurs, sana va raqamni chop etadi. Ball va guruh faqat o‘zi belgilasa qo‘shiladi. Oldin berilgan sertifikatlar o‘z kuchida qoladi.
- **Bosh sahifadagi raqam:** savollar va yozuvlar birga necha foiz to‘ldirilgani. Hali hech narsa to‘ldirilmagan bo‘lsa, raqam chiqmaydi.
- **Kabinet va qidiruv:** «Men haqimda va CV» bo‘limi (foiz, javobsiz savollar soni, ochiq havola), sahifaga qidiruv havolasi.
- **Maxfiylik siyosati:** uch tilda band qo‘shildi (matnni egasi ko‘rib chiqishi kerak). Hisob o‘chirilsa, javoblar, yozuvlar, CV tanlovlari va havola ham o‘chadi.

### Sinovlar

- Savollar, PDF va qoidalar: `tests/passport.test.ts` (19 ta). Savollar tartibi, qo‘shilgan savol turlari, olib tashlangan variant, faqat ro‘yxatdagi variant qabul qilinishi, eskirgan javob tushib qolishi, uch tilda nomi borligi. Maxsus belgili uzun ism, lotin va kirill, bir va ko‘p bet, matn bet chetidan chiqmasligi, bo‘sh bo‘lim chiqmasligi.
- PostgreSQL va API: `tests/passport-postgres.test.ts` (12 ta). Roziliksiz javob saqlanmasligi va administratorga ko‘rinmasligi, bo‘limga mehmon, foydalanuvchi, moderator va ikki bosqichli kirishsiz administrator kira olmasligi, har ochish jurnalga mazmunsiz tushishi, savol qo‘shish, tartib va yashirish, ikki oynadan bir vaqtda berilgan javoblar bir-birini o‘chirmasligi, fayl yuklash yo‘li yo‘qligi, begona hisob qoralama va yozuvni ololmasligi, havola yopilgach 404 va keshsiz javob, bekor qilingan sertifikat, hisob o‘chirish.
- Imtihon: `tests/exam.test.ts` (14 ta). Savollar to‘liq bo‘lmasa sertifikat berilmasligi, bekor qilish va qaytarish.
- Server yig‘ilmasidagi qabul sinovi (haqiqiy brauzer): administrator savol qo‘shadi, tartiblaydi, bittasini yashiradi → kurssiz odam rozilik berib savollarga javob beradi, o‘tkazib yuboradi, o‘zgartiradi → grant moslik oynasi shu javob bilan ochiladi → yozuv qo‘shadi → PDF yuklanadi va matni o‘qiladi → begona hisob ololmaydi → administrator natija va javobni o‘qiydi, CV’ni ko‘rmaydi → havola ochiladi, yangilanadi, yopiladi → sertifikat bekor qilinadi → server qayta ishga tushadi → modul yopiladi.
- Butun loyiha: birlik va PostgreSQL sinovlari 981 ta o‘tdi, 11 tasi o‘tkazib yuborildi (Firebase emulyatorini talab qiladi), xato yo‘q.
- Eski bo‘limlar buzilmagani: brauzer sinovlarining to‘liq to‘plamida 219 tasi o‘tdi, 28 tasi bu muhitda o‘tkazib yuboriladi, yiqilgani yo‘q. Server yig‘ilmasidagi 17 ta qabul sinovining hammasi o‘tdi.
- Ko‘z bilan: asl va «Daftar», yorug‘ va tungi, kompyuter va telefon, uch til. Yon tomonga siljish yo‘q.
- Yo‘lda topilib tuzatildi: yopilgan havolaning xato javobida keshlamaslik belgisi yo‘q edi; ko‘nikmalar grant CV’sida sukutda o‘chiq turardi; yozuvlar yangisidan eskisiga tartiblanmasdi. GitHub’dagi 17 sinovida zaxira sinovi sekin mashinada 5 soniyaga sig‘may yiqilgan, unga vaqt qo‘shildi, tekshiruvlari o‘zgarmadi. Shifrlash sinovi ~1100 martadan birida tasodifan yiqilar edi (sinov buzgan matn aslida o‘zgarmay qolardi) — endi har doim bitta bayt buziladi. Shifrlash kodining o‘zi to‘g‘ri, u o‘zgartirilmadi.

### Tekshirilmagan

- Haqiqiy telefon, Safari va UZCLOUD serveri. PDF faqat Chromium’da va sinov kutubxonasida ochib ko‘rildi, qog‘ozga chop etilmadi.
- Savollar haqiqiy odamlarga tushunarli va qulaymi: pilotda ko‘riladi.
- Huquqiy tomoni: rozilik va maxfiylik matni yozildi, lekin qonunning rasmiy matni (lex.uz) shu muhitdan ochilmadi. Shaxsga doir ma’lumotlar bazasini davlat reyestridan o‘tkazish kerakmi, voyaga yetmaganlardan qanday rozilik olinadi — yurist aniqlashtirishi kerak.
- Shaxsiy tavsiyalarning o‘zi: AI ulanmagan, bu bosqichga kirmaydi.

### Ortga qaytarish

`.env` da `UNISTAY_MODULES` ichidagi `+passport` ni olib tashlang va `docker compose up -d app worker`. Menyu, manzil, API va ochilgan havolalar darhol yopiladi, ma’lumot bazada qoladi.

Ekran rasmlari: `screenshots-19/`.

## Jurnal

### 2026-12-26 — GitHub sinovidagi tasodifiy uzilish tuzatildi

`d257c8c` tekshiruvida kutubxona sinovi `ECONNRESET` bilan yiqildi (qolgan 218 tasi o‘tdi). Sabab sayt kodida emas: Node bo‘sh ulanishni bir necha soniyada yopadi, sinov so‘rovi server band lahzaga to‘g‘ri kelsa uziladi. Alohida takrorlandi: odatdagi sozlamada 60 tadan 37 tasi uzildi, ulanish 120 soniya ochiq tursa bittasi ham uzilmadi. Sinov serveriga shu sozlama qo‘yildi (`tests/keep-alive.cjs`), sinovlar o‘zgarmadi.

### 2026-12-26 — 19: savollarni administrator boshqaradi va javoblarni o‘qiydi (egasining xabari)

Egasi: administrator savol qo‘shsin, tartiblasin, yashirsin, turini tanlasin, uch tilda kiritsin; odam o‘z so‘zi bilan ham javob bersin; administrator javoblarni o‘qisin (`prompts/19-savollar.txt`). Oldingi «javobni faqat o‘zingiz ko‘rasiz» va’dasi hamma joyda, jumladan maxfiylik siyosatida uch tilda almashtirildi va javobdan oldin rozilik qo‘shildi. O‘sha va’da bilan hech kim javob bermagan: 19 hali serverga qo‘yilmagan. Yangi ko‘chirma `0019`: savollar jadvali, yozma matn va rozilik vaqti. Faqat ishchi tarmoqda.

### 2026-12-26 — 19 qayta ishlandi: hujjat emas, savollar (egasining xabari)

Egasi: foydalanuvchi hech narsa yuklamasin, uni yaxshiroq bilish uchun savollar berilsin, javoblar keyin AI tavsiyalariga asos bo‘lsin (`prompts/19-savollar.txt`). Fayl yuklash, xodim tekshiruvi, «Pasport hujjatlari» vakolati va ikkita bildirishnoma olib tashlandi, «Men haqimda» savollari qo‘shildi. Yangi ko‘chirma `0018`: hujjat ustunlarini olib tashlaydi (0017 hali hech bir serverga qo‘yilmagan, ma’lumot yo‘qolmaydi) va javoblar jadvalini yaratadi. AI ulanmadi. Faqat ishchi tarmoqda.

### 2026-12-26 — 19: yutuqlar pasporti, CV va havola (egasining prompti)

Tafsiloti «19 — qismlar bo‘yicha» bo‘limida. Yangi modul `passport` sukutda yopiq, yangi ko‘chirma `0017`, yangi kutubxona `pdfkit` (PDF serverning o‘zida tayyorlanadi, tashqi xizmat yo‘q). Yakuniy test sertifikati endi savollar to‘liq bo‘lgandagina beriladi, ball va guruh sertifikatda sukutda yozilmaydi: bu hamma rejimga tegishli. Faqat ishchi tarmoqda, serverga chiqarilmagan. 18 va 20 boshlanmadi.

### 2026-12-26 — 17: grantlar katalogi (egasining prompti)

Egasi 17 va 19 promptlarini birga yubordi. 17 ning tafsiloti «17 — qismlar bo‘yicha» bo‘limida. Yangi modul `grant-ai` sukutda yopiq, yangi ko‘chirma `0016`. Faqat ishchi tarmoqda, serverga chiqarilmagan. Tashqi xizmat, AI va to‘lov ulanmadi.

### 2026-12-26 — Arena: o‘yin kartalari va savollar blankasi (egasining xabari)

Egasi uchta o‘yin muqovasi va Arenaning namunaviy ko‘rinishini yubordi. Tafsiloti «Arena — savollar blankasi» bo‘limida. Yangi modul `question-bank` sukutda yopiq, yangi ko‘chirma `0015`. «Logoni top» muqovasi egasining so‘zi bilan noldan yasaldi, qolgan ikkitasi egasi yuborgan rasm. Server tarmog‘iga qo‘shildi: `d589ee4`, egasining «ha» javobi bilan. Jonli saytda yangilash buyrug‘i bajarilgunga qadar o‘zgarish yo‘q. Tekshirish: yangilangach `/api/health` da `schema` 14 dan 15 ga o‘tadi.

### 2026-12-26 — 14, 15, 16 va 16.1 (egasining to‘rtta prompti)

Egasi to‘rttasini bittada, har bandini batafsil bajarishni so‘radi. Matnlar: `prompts/14-prompt.txt`, `15-prompt.txt`, `16-prompt.txt`, `16.1-prompt.txt`.

- **14** (`9c3d85c`): xizmat tarifi, hisoblagich, kelishuv nusxasi, ijrochi sahifasi, muddat xabarlari.
- **15** (`a18a26a`): bank o‘tkazmasi bilan to‘liq yo‘l, bir tushum bir tasdiq, hisobot, qaytarish, Click va Payme taqlidi.
- **16** (`e5bd1d3`): o‘qituvchi muharriri, ko‘rik va nashr, hamma kursda yagona guruh, sotuv va ulush.
- **16.1** (`5cb73c7` … `7ef5fb5`, sinovlar `a1c58ba`, `546c275`): to‘qqiz bandning hammasi.
- Beshta yangi baza ko‘chirmasi (`0010`–`0014`). Eski ko‘chirmalar o‘zgarmadi.
- Server tarmog‘iga qo‘shildi: `8ad1077`, egasining «Ha» javobi bilan. Jonli saytda yangilash buyrug‘i bajarilgunga qadar o‘zgarish yo‘q. Tekshirish: `/api/health` da `schema` 9 dan 14 ga o‘tadi.
- O‘nta yangi modul sukutda yopiq: `finance`, `pay-click`, `pay-payme`, `teacher-courses`, `trial-lessons`, `teacher-apply`, `order-care`, `earnings`, `promo-codes`, `referral`.
- Bosh sahifadagi uchta raqamga yangi ko‘rsatkichlar qo‘shildi: o‘qituvchiga kurslaridagi o‘quvchilar soni, ijrochi va o‘qituvchiga yechish mumkin bo‘lgan ulush, foydalanuvchiga tayyor taklif chegirmasi. Tegishli bo‘lmagan odamga chiqmaydi.
- Egasi serverni yangiladi: `/api/health` da `schema` 14, holat `ok` (2026-12-26). Modullarni yoqish buyrug‘i bajarilgani tasdiqlanmagan. 17-topshiriq boshlanmagan (promptda «Keyingi bosqichga o‘tma»).

### 2026-12-25 — kabinet qayta taxlandi, profil rasmi va «So‘nggi faollik» (egasining xabari)

Egasi namuna rasm berib, kabinetni shu tartibda, saytning o‘z dizaynida taxlashni so‘radi: bo‘limlar rasmlar bilan ajralib tursin.

- **Tepa qismi** (`components/cabinet-head.tsx`): katta dumaloq rasm yoki ism harflari, ism, faqat haqiqatan bor ma’lumot (rol, guruh, login, tasdiqlangan e-pochta, ro‘yxatdan o‘tgan sana), «Bugungi ishlarim», «Chiqish», «Tahrirlash» va natijalar kartalari.
- **Bo‘limlar** (`components/cabinet.tsx`): «Kurslarim» — holat belgisi va foizi bor yo‘l ko‘rinishida; yonida «Guruhim», «Muddatlar», «So‘nggi faollik»; pastda «Buyurtmalarim», «Savollarim», «Saqlanganlar», «Yutuqlar va sertifikatlar», «Sozlamalar». Har bo‘limning o‘z rangi va rasmi bor. «Daftar» dizaynida rasmlar qo‘lda chizilgandek belgilar bilan chiqadi.
- **Profil rasmi** (`lib/server/portrait.ts`, `/api/cabinet/photo`): tanlash, surish, kattalashtirish, almashtirish, o‘chirish. Server faylni baytlaridan tekshiradi va 512×512 WebP’ga qayta yozadi, suratga olish ma’lumotlari va joylashuv qolmaydi. Rasm faqat egasiga beriladi. Hisob o‘chirilsa, u ham o‘chadi. Yangi migratsiya yo‘q. Maxfiylik siyosatiga uch tilda band qo‘shildi (matnni egasi ko‘rib chiqishi kerak).
- **«So‘nggi faollik»** (`lib/cabinet-activity.ts`): dars, buyurtma, savol, suhbat, kitob va sertifikatning o‘zidagi oxirgi vaqtlar bitta ro‘yxatda. Yangi yozuv yig‘ilmaydi.
- Yangi rasmlar: `public/art/{calendar,clock,bell,gear,compass}.svg`, `public/cabinet/desk.svg`. Bosh sahifadagi vaqt ko‘rsatkichi ham endi soat rasmi bilan chiqadi.
- Matnlar uch tilda, «Dizayn va kontent → Matnlar → Shaxsiy kabinet»da tahrirlanadi.
- Sinovlar: unit va PostgreSQL — 800 ta o‘tdi, 11 tasi Firebase emulyatorini talab qiladi; to‘liq brauzer to‘plami — 212 o‘tdi, 28 tasi o‘tkazib yuborildi (yopilgan eski o‘yinlar va Firebase), xato yo‘q; server yig‘ilmasidagi qabul sinovi (PostgreSQL) — 11 tadan 11 tasi. Rasm sinovi: egasi, begona foydalanuvchi, administrator, mehmon, yopiq modul, noto‘g‘ri fayl, almashtirish, o‘chirish va hisob o‘chirilishi
- Tekshirilmagan: haqiqiy telefon, Safari va UZCLOUD serveri.
- Ekran rasmlari: `screenshots-kabinet/`.

### 2026-12-25 — kabinet: orqaga qaytish va chiqish (egasining xabari)

Egasi saytga foydalanuvchi bo‘lib kirib, ikki narsani topdi: «Dizaynlar» sahifasidan orqaga yo‘l yo‘q va hisobdan chiqish topilmaydi.

- «Dizaynlar» sahifasining tepasida «← Kabinet» havolasi bor («Sozlamalar»dagi bilan bitta komponent: `components/cabinet-back.tsx`). Dizayn yopiq bo‘lganda chiqadigan qulfli sahifada ham bor.
- «Chiqish» tugmasi kabinetning birinchi sahifasida, tepada. 12-topshiriqda u «Profil va xavfsizlik» ichida qolib ketgan edi; u yerda ham turibdi.
- Yo‘lda topildi: dizayn tanlash ruxsati yo‘q odamga kabinetda «Sayt ko‘rinishi» qatori chiqib, qulfli sahifaga olib borardi. Endi qator faqat dizayn tanlay oladigan odamga chiqadi.
- Baza va API o‘zgarmadi. Sinovlar: `today.spec.ts`, `skins.spec.ts`, «UZCLOUD 12» (chiqqandan keyin seans serverda ham yopiladi). Ko‘rinish ikki dizaynda, kompyuter va telefonda (390 va 360 px), tungi rejimda ko‘rildi.
- To‘liq sinov: 644 oddiy, 148 baza, 11/11 qabul, brauzerda 209 o‘tdi (28 o‘tkazib yuborilgan, xato yo‘q), GitHub tekshiruvlari ham o‘tdi.
- Egasi «ha» degach, kod `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shildi. Serverga o‘rnatish buyrug‘ini egasi bajaradi (baza ko‘chirmasi va yangi modul yo‘q).
- **Serverga o‘rnatildi** (2026-12-25, buyruqni egasi bajardi). Faqat o‘qib tekshirildi: baza va zaxira `ok`, yangi kod saytda, bosh sahifa telefon va kompyuterda xatosiz ochiladi. Kabinetning o‘zi kirgan holda tekshirilmagan (mehmon sifatida ko‘rildi). «Travel» tugmasi hali o‘chiq, uni administrator yoqadi.

### 2026-12-24 — 13: bitta aqlli qidiruv

- Egasi «hammasi uchun bitta buyruq ber» degach, kod `claude/bold-hypatia-4zksoh` tarmog‘iga qo‘shildi (`fc466fd` dan keyin). Server buyrug‘i 12, «Travel» va 13 ni birga o‘rnatadi hamda `+usage-stats`, `+my-cabinet`, `+smart-search` ni yoqadi. Buyruq oldin zaxira oladi, bazada ko‘chirma yo‘q.
- Buyruqdan oldingi holat (faqat o‘qib tekshirildi): `unistay.uz` da baza 9-versiya, zaxira `ok`, uchala modul ham yopiq.
- **Serverga o‘rnatildi** (2026-12-25, buyruqni egasi bajardi). Faqat o‘qib tekshirildi: baza va zaxira `ok`, kabinet, qidiruv va statistika yoqilgan (kirmagan odamga kabinet va statistika `401`), bosh sahifa telefon va kompyuterda xatosiz ochiladi, menyuda yangi qidiruv bor. «Travel» tugmasi hali yoqilmagan, uni administrator paneldan yoqadi. Kirgan foydalanuvchi ko‘rinishi jonli saytda tekshirilmagan.
- GitHub’da `2d62b3c` ning qabul sinovi yiqildi (12-topshiriq sinovi, 10/11). Bu commitda faqat hujjat o‘zgargan. Sababi sinovda: u 41 ballni bazaga to‘g‘ridan-to‘g‘ri yozadi, shu paytda birinchi slayd saqlansa, server ballni qoidadan qayta hisoblaydi (1,7). Sinov endi ochilmagan mavzuga yozadi, mahalliy uch marta ketma-ket o‘tdi. Sayt kodi o‘zgarmadi.
- Yangi baza ko‘chirmasi yo‘q, sababi yuqorida («Tezlik va indeks»).
- Serverda sinash uchun kerak bo‘ladigan modul: `+smart-search`.
- GitHub’dagi birinchi tekshiruvda (`27ddd91`) `news.spec.ts` dagi ikkita sinov yiqildi. Sababi 13 ga bog‘liq emas: sinov Toshkent vaqti bilan 23:55 da ishlagan, 10–15 daqiqadan keyingi o‘yin ertangi kunga o‘tgan va oynada to‘g‘ri «ertaga» chiqqan, sinov esa «bugun» ni kutgan. Soat 23:53 ga qo‘yilib tekshirildi: eski sinov yiqiladi, tuzatilgani o‘tadi. Saytning o‘zi o‘zgarmadi.

### 2026-12-24 — 11, 12 va «Travel» serverga chiqarishga tayyorlandi

- **Saytdagi holat** (faqat o‘qib tekshirildi): `unistay.uz` da baza 8-versiya, kod `fe321c9` atrofida. 11-topshiriq server tarmog‘ida edi, lekin serverda yangilash buyrug‘i bajarilmagan. 12 va «Travel» tarmoqda ham yo‘q edi.
- `9da672f` va `4798f38` (boshqa sessiya: `travel.` uchun Caddy va repozitoriy nomlari) ishchi tarmoqqa qo‘shildi, to‘qnashuv yo‘q. So‘ng ishchi tarmoq server tarmog‘iga qo‘shildi.
- **Yangilash mashqi** (mahalliy PostgreSQL, sun’iy hisoblar): `fe321c9` ko‘chirmalari bilan yaratilgan baza yangi versiyaga o‘tkazildi. Faqat `0009_usage_counts.sql` qo‘llandi, eski yozuvlarning hammasi o‘zgarmadi.
- **Serverda yoqiladigan modullar:** `+usage-stats`, `+my-cabinet`. «Travel» administrator panelida yoqiladi.
- **Ortga qaytarish:** `UNISTAY_MODULES` dan modulni olib tashlash va `docker compose up -d`. 11 dan oldingi kodga qaytib bo‘lmaydi: eski kod 9-versiyali bazani qabul qilmaydi, buning uchun yangilashdan oldingi zaxira kerak (buyruq uni o‘zi oladi).
- **Yo‘l-yo‘lakay topilgan va tuzatilgan eski xato.** «Daftar» bosh sahifasidagi uchta raqamdan birining o‘zi sahifa ochilayotgan paytda (0,2 soniyalik kirish animatsiyasida) bosilsa, bosish yo‘qolardi. GitHub’dagi `verify` shu sababli yiqildi (`78de189`). O‘lchov: darhol bosilganda 97 tadan 6 tasi yo‘qolardi, tuzatilgandan keyin 97 tadan 0. Yangi sinov: `home-facts.spec.ts`.
- Sinov natijasi (birlashtirilgan kod, mahalliy, sun’iy hisoblar):
  - unit 630 ta va PostgreSQL 128 ta o‘tdi, `tsc` toza; yangi server rejimi 10 tadan 10 ta;
  - brauzer to‘plami: 201 ta o‘tdi, bittasida (`cms-editor`) yuklama ostida sinov ulanishi uzildi (`ECONNRESET`), yakka holda o‘sha fayl ikki marta to‘liq o‘tdi. Raqam tuzatishidan keyin to‘plam qayta yurgizildi: 203 ta o‘tdi, 28 tasi shu muhitga tegishli emas, yiqilgani yo‘q.
- Server tarmog‘iga shu orada boshqa sessiya yashil sayt belgisini qo‘shgan (`70dd546`). U ishchi tarmoqqa olindi (`1143fde`) va hamma sinov birlashtirilgan kodda yana yurgizildi: unit 630, PostgreSQL 128, server rejimi 10/10, brauzer 203 ta o‘tdi, yiqilgani yo‘q.
- **Sayt shu orada yangilangan** (faqat o‘qib tekshirildi): `unistay.uz` da baza 9-versiya, zaxira `ok`, belgi yashil, ya’ni kod `70dd546`. 11-topshiriq kodi ishlayapti, `usage-stats` va `my-cabinet` hali yoqilmagan. Shu sabab keyingi yangilashda bazada ko‘chirma yo‘q va `70dd546` ga qaytish mumkin.

### 2026-12-24 — menyuda «Travel» tugmasi (turfirma sayti)

Egasining topshirig‘i. Turfirma sayti alohida: `travel.unistay.uz`, o‘z bazasi va bronlari bilan. UniStay’da unga olib boradigan bitta tugma bor, boshqa sahifalarga turfirma haqida ma’lumot qo‘shilmagan. Kod server tarmog‘ida, serverga hali o‘rnatilmagan.

- **Joyi.** Ekranda doim bittadan tugma:
  - menyu tepada — «Yana»dan keyin; tor oynada ham «Yana» ichiga tushmaydi;
  - menyu chapda — ustunning pastida, sahifalar ro‘yxati uzun bo‘lsa ham ko‘rinib turadi;
  - ustun yig‘ilganda — yozuvsiz, faqat samolyot belgisi, nomi sichqoncha ustida chiqadi;
  - telefonda — ☰ menyuda, bo‘limlardan keyin. Pastki menyu o‘zgarmagan.
- **Bosilganda** `travel.unistay.uz` yangi oynada ochiladi. Sayt inglizcha yoki ruscha bo‘lsa, til havola bilan birga yuboriladi. Turfirma sayti hozir o‘zbek, ingliz va nemis tilida: ruscha so‘ralsa o‘zbekcha ochiladi.
- **Boshqaruv:** «Sayt boshqaruvi → Aloqa va jamoa → Travel tugmasi», faqat administrator. Yoqish-o‘chirish va uchta tayyor ko‘rinish: «Quyosh botishi», «Osmon», «Quyosh». Boshlang‘ich holat — o‘chiq. Manzil kodda (`lib/travel-link.ts`), paneldan o‘zgarmaydi.
- **Nomi** («Travel») «Dizayn va kontent → Matnlar → Menyular va navigatsiya»da o‘zgaradi.
- Yozuv va fon kontrasti uchala ko‘rinishda kamida 4,7:1. Ikkala dizaynda, tungi rejimda va administrator yaratgan dizaynlarda ko‘rinishi bir xil.
- Yangi baza ko‘chirmasi (migratsiya) yo‘q: sozlama sayt sozlamalari omborida (`site/travel`).
- **Ortga qaytarish:** paneldagi belgini olib tashlash kifoya.
- **Yoqishdan oldin:** `travel.unistay.uz` serverda ishlab turgan bo‘lishi kerak. 2026-12-24 da tekshirildi: bosh sahifa, «Joylar» va «Bron holati» ochiladi.
- Sinov natijasi (2026-12-24, mahalliy, sun’iy hisoblar):
  - unit 630 ta va PostgreSQL 128 ta o‘tdi, `tsc` toza;
  - brauzer to‘plami (demo): 202 ta o‘tdi, 28 tasi o‘tkazib yuborildi, yiqilgani yo‘q. To‘plamdan keyin faqat tugma soyasi (sichqoncha ustida) va ikkita sinov o‘zgardi, menyu sinovlari qayta yurgizildi: 5 tadan 5 ta;
  - yangi server rejimi (ishlab chiqarish yig‘ilmasi, PostgreSQL): 10 tadan 10 ta, tugma server qayta ishga tushgandan keyin ham turadi;
  - ko‘rinish 48 holatda (olti xil oyna, ikki dizayn, kunduzgi va tungi, ikki rol): har birida bittadan tugma, hammasi ekranda, yon tomonga surilish yo‘q. Rasmlar: `screenshots-travel/`.
- Yo‘l-yo‘lakay: pastki qism sinovi goho yiqilardi. Yangiliklar sahifasi xatodan keyin o‘zi tiklansa, sinov yo‘qolgan «Qayta urinish» tugmasini kutib qolardi. Sayt to‘g‘ri ishlagan, sinov tuzatildi (8 marta ketma-ket o‘tdi).
- Tekshirilmagan: haqiqiy telefon, Safari, UZCLOUD serveri va `travel.unistay.uz` ning o‘zi (sinovda uning o‘rnida soxta sahifa ochiladi).

### 2026-12-24 — sayt belgisi yashil

- Egasining tanlovi: uycha va U, logotipdagi yashil (`#1E5B2B`) fonda. Brauzer varag‘i, telefon ilovasi, bildirishnoma, menyu va kurs muqovasidagi belgi birdek almashdi. Manzilga `?v=2` qo‘shildi — brauzer eski nusxani ushlab qolmasin.

### 2026-12-24 — bosh sahifadagi ko‘rsatkichlar odamga moslashadi

Egasining savoli: bosh sahifadagi uchta raqam bitta kursga tegishli; odam 2–3 ta kurs o‘qisa yoki umuman kurs o‘qimasa nima chiqadi? Oldin kurs o‘qimaydigan odam va o‘qituvchi «0 ball» va «0/15»ni ko‘rardi.

- **Uchta joy endi o‘zi tanlanadi** (`lib/home-facts.ts`): bitta kurs — avvalgidek; ikki kurs — ikkalasi; uch va undan ko‘p — oxirgisi va «Kurslarim»; kurs o‘qimaydigan odam — buyurtmasi, o‘qiyotgan kitobi, Arena bali, ular bo‘lmasa saytda hozir ochiq narsalar (boshlash mumkin bo‘lgan kurs, kitoblar va xizmatlar soni); xodim — javob kutayotgan savollar. To‘liq jadval — `prompts/11-25-asos.md`, 6.1-bo‘lim.
- Guruhdagi o‘rin yo‘qolmaydi: joy yetmasa umumiy ball ostida yoziladi.
- Ikkala dizaynda bir xil tanlov: «Daftar»da 3 ta joy, asl dizaynda 4 ta karta (telefonda asl dizayn bu kartalarni avvalgidek ko‘rsatmaydi). Har biri bosiladi va o‘z bo‘limini ochadi.
- Ma’lumot kelmasa «Ma’lumot olinmadi» va «Qayta urinish» chiqadi, «0» emas. Asl dizaynda kurs o‘qimaydigan odamga «0%» halqasi va bo‘sh «Ball beradigan mavzular» ham ko‘rsatilmaydi.
- Server faqat so‘ragan odamning o‘z buyurtmasi, kitobi va Arena balini beradi; yopiq modul umuman o‘qilmaydi (`lib/server/home-facts.ts`). Yangi baza ko‘chirmasi yo‘q.
- Ikkinchi (qo‘shimcha) kursda ball va o‘qilgan mavzular hisoblanmaydi, shuning uchun u yerda to‘xtagan mavzusi ko‘rinadi. Buning uchun «Dars bo‘limlari»da «Davom etish» ochiq bo‘lishi kerak; yopiq bo‘lsa faqat ruxsat berilgan pullik kurs ko‘rinadi.
- E’lonlar va bugungi ishlar bu joyga qo‘yilmadi: ular shu sahifaning pastida turibti, ikki marta chiqardi.
- 17–23-promtlar uchun joy tayyor: har yangi bo‘lim bitta manba qo‘shadi. Hali yo‘q bo‘limlar uchun kod yozilmadi.
- Yangi sinovlar: `tests/home-facts.test.ts`, `tests/home-facts-postgres.test.ts`, `tests/browser/home-facts.spec.ts`.
- Ekran rasmlari: `screenshots-11/bosh-*.jpg` (yangi server rejimi, odamlar va ma’lumotlar o‘ylab topilgan).
- Sinov natijasi (yakuniy kod, 2026-12-24, mahalliy):
  - unit 611 ta va PostgreSQL 114 ta o‘tdi, `tsc` toza;
  - brauzer to‘plami (demo): 193 ta o‘tdi, 28 tasi o‘tkazib yuborildi, yiqilgani yo‘q;
  - yangi server rejimi (ishlab chiqarish yig‘ilmasi, PostgreSQL): 8 tadan 8 ta; u yerda yangi odam «0 ball» o‘rniga boshlash mumkin bo‘lgan kursni ko‘rishi ham tekshiriladi.
- Eski Firebase kirishining alohida sinovlari (`npm run test:auth`, GitHub’da yurmaydi): 22 tadan 8 tasi yiqiladi. Shu 8 tasi bu o‘zgarishsiz (`00a32cc`) ham xuddi shunday yiqiladi; sababi tekshirilmadi, yangi serverga aloqasi yo‘q.
- Tekshirilmagan: haqiqiy telefon, Safari va UZCLOUD serveri.

### 2026-12-23 — sayt pastki qismi, «Bizning jamoa», menyu joyi va rasmni ikki marta bosish

Egasining topshirig‘i (11–25-promtlardan oldin). Kod faqat ishchi tarmoqda, hech qaysi serverga chiqarilmagan.

- **Pastki qism.** Har sahifa oxirida 12 ta havola va ijtimoiy tarmoq belgilari. Telefonda ham bor.
  - Yangi ochiq sahifalar (kirmasdan, uz/ru/en): `/about`, `/team`, `/contact`, `/brand`, `/partners`, `/terms`. «So‘nggi yangiliklar» — `#yangiliklar`.
  - Matnlar saytning o‘zidan olindi, o‘ylab topilgan raqam yoki hamkor yo‘q. Kurs va mavzular soni koddan hisoblanadi.
  - Havolalar nomi «Matnlar» bo‘limida tahrirlanadi. Sahifalar matni hozircha kodda (`lib/info-pages.ts`).
  - Mustaqil rejimda maxfiylik siyosati ma’lumot UZCLOUD serverida saqlanishini yozadi (oldin Firebase va Vercel deyilardi).
- **«Aloqa va jamoa»** («Sayt boshqaruvi» ichida, faqat administrator): jamoa a’zosining rasmi, ismi, lavozimi va vazifasi (uch tilda), tartibi; ijtimoiy tarmoqlar, email, telefon, manzil, ish vaqti.
  - Havola faqat o‘sha tarmoqning manzili bo‘lsa saqlanadi. Kiritilmagan narsa saytda ko‘rinmaydi.
  - Rasm turi faylning o‘zidan tekshiriladi, 40 kishigacha. Ruxsat serverda. PostgreSQL va eski rejimda bir xil ishlaydi.
  - Mustaqil rejimda `content` va `admin` modullari yoqilgan bo‘lsa ko‘rinadi (`UZCLOUD.md` dagi ro‘yxatda ikkalasi bor). Yangi baza ko‘chirmasi (migratsiya) yo‘q.
- **Menyu joyi.** Kompyuterda menyu chapda (qidiruv, bildirishnoma, tungi rejim, til va profil ham shu yerda). Foydalanuvchi uni yig‘adi yoki tepaga o‘tkazadi: menyudagi tugma yoki «Profil → Menyu joyi». Tanlov shu brauzerda saqlanadi. 1100 pikseldan tor oynada menyu chapda qoladi, telefonda o‘zgarish yo‘q.
- **Bosh sahifa rasmi («Daftar»).** Rasm ostidagi tugma va nuqtalar olindi. Rasm ikki marta bosilsa (telefonda ikki marta tegilsa) yoki Enter bosilsa, tanlash oynasi ochiladi. Bosib turib surish ham ishlaydi.
- **Yo‘l-yo‘lakay topilgan va tuzatilgan eski kamchiliklar:**
  - yangi serverda nomida katta harf bor amallar (`siteSettings`, `assignClass`, `legacyResetPassword` va boshqalar) o‘chirib bo‘lmaydigan `audit_log` jurnaliga tushmasdi, faqat server chiqishida xato yozilardi. Endi tushadi. Bazani o‘zgartirish kerak emas;
  - dars o‘quvchisida slayd raqami yangilangan zahoti bosilgan tugma yo‘qolardi.
- Yangi kodda topilib tuzatildi: jamoa a’zosi rasmi tayyor bo‘lmasdan «Saqlash» bosilsa, rasm tushib qolardi. Endi tugma kutadi.
- Obuna («Obuna bo‘ling») yangi serverda yopiq (`payments` moduli, 15-topshiriq). To‘lov ulanmaguncha taklif chiqmaydi — sinov bilan tekshirildi.
- Yangi sinovlar: `tests/site-contacts.test.ts`, `tests/browser/site-footer.spec.ts`, `unistay-content-postgres.test.ts` ga jamoa va jurnal, `standalone.spec.ts` ga yangi server rejimida pastki qism, menyu va jamoa. Eski sinovlar yangi ko‘rinishga moslandi.
- Ekran rasmlari: `screenshots-11/` (yangi server rejimi, ism va havolalar o‘ylab topilgan).
- Sinov natijasi (yakuniy kod, 2026-12-23):
  - unit 593 ta va PostgreSQL 113 ta o‘tdi, `tsc` toza;
  - brauzer to‘plami (demo): 188 ta o‘tdi, 28 tasi o‘tkazib yuborildi (asosan Firebase emulyatori va yopilgan eski o‘yinlar), yiqilgani yo‘q;
  - yangi server rejimi (ishlab chiqarish yig‘ilmasi, PostgreSQL, server qayta ishga tushiriladi): 8 tadan 8 ta.
- GitHub’da «verify» yiqilgan edi (`f6e9780`, `b86752d`, `b92dd39`); saytda xato topilmadi, ikkita sinov tuzatildi:
  - dizayn sinovi bosh sahifadagi «Yoqish» tugmasiga suyangan edi, u faqat bildirishnomani qo‘llaydigan brauzerda chiqadi. Endi Profildagi «Saqlash» tugmasi tekshiriladi;
  - bildirishnoma sinovi sozlama saqlanishini kutmasdan boshqa bo‘limga o‘tardi. Endi kutadi.
- Mahalliy brauzer to‘plami to‘liq Chromium’da yurar edi, GitHub esa yengil (headless shell) brauzerda. Endi mahalliy to‘plam ham yengil brauzerda yuradi.
- Tekshirilmagan: haqiqiy telefon, Safari va UZCLOUD serveri. Foydalanish shartlari matnini egasi yoki yurist ko‘rib chiqishi kerak.

### 2026-12-23 — 11–25-promtlarni qayta yozish uchun asos

- `prompts/11-25-asos.md`: tayyor ishlar, o‘zgargan tushunchalar, har promt uchun hozirgi holat va egasining qarorlari.
- Egasining qarori: odam saytga foydalanuvchi bo‘lib kiradi. Guruhlar bazasi butun sayt uchun **bitta va umumiy**, foydalanuvchi guruhini kurs ichida shu ro‘yxatdan tanlaydi. Hozir shunday ishlaydi, har kursga alohida guruh ochilmaydi.

### 2026-12-23 — kurslar va narxlar bitta joyda, «Daftar» yuqori menyusi

- Egasining talabi: «qaysilari pullik, qaysilari bepul, narx belgilash — hammasi bitta joyda». «Sayt boshqaruvi → Kurslar va narxlar» (mustaqil rejim): har kurs bepul yoki pullik, narx, shartlar, bepul guruhlar va odamlar, so‘rovlar. «Tadbirkorlik asoslari» ham pullik qilinishi mumkin.
- **Topilgan teshik:** qo‘shimcha (pullik) kurslarning dars fayllari (`/legacy/restoran-*.html`) havola orqali ruxsatsiz ochilardi. Endi hamma kurs fayllari asosiy kursdagi kabi vaqtli ruxsat bilan ochiladi (`course-assets.ts`).
- Katta ekranda sahifa butun oynani egallaydi (ikkala dizayn): 1300 va 1510 pikselli chegara olib tashlandi, «Daftar» bosh sahifasida yozuv va rasm ekranga mos kattalashadi.
- «Hisoblar»: administrator odamni guruhdan chiqaradi yoki boshqa guruhga o‘tkazadi («Guruhi» tugmasi). Ballari saqlanadi, darslar ochiq qoladi.
- «Daftar» dizaynida yuqori menyu yozuvlari ustma-ust tushardi va xodim bo‘limlari ko‘rinmasdi. Endi sig‘maganlari va «Boshqaruv», «Hisoblar», «Ballar», «Zaxiralar» «Yana» menyusida.

### 2026-12-23 — UZCLOUD: 01–10 dan qolgan bo‘limlar yoqishga tayyor

- Egasining topshirig‘i: 11-topshiriqdan oldin yozilgan hamma bo‘lim yangi serverda ishlasin. `content`, `cms`, `skins` modullari sinab chiqildi: to‘rt xil foydalanuvchi, 115 ta tekshiruv (amallar, ruxsatlar va sahifalar).
- Topilgan va tuzatilgan kamchiliklar:
  - avatar egaligi, bildirishnoma kaliti va «bir marta yuborish» belgisi faqat Firebase’da saqlanardi — endi PostgreSQL’da;
  - rasm va fayl baytlari sozlamalar bilan bitta yozuvda turardi, har kichik saqlash hammasini qayta yozardi — endi har biri alohida qatorda, eskilari o‘zi ko‘chadi;
  - pullik kursga so‘rov va ruxsat to‘lov moduli bilan birga yopiq edi (jonli saytda tugma ishlamasdi) — alohida `course-access` moduli, administratorda «Kursga ruxsat» oynasi;
  - o‘qituvchining «Bugungi ishlar» sahifasida u ko‘rmaydigan «Adminga xabarlar» bo‘limi xato ko‘rsatardi; kirish yordami so‘rovlari ham endi unga berilmaydi;
  - ilova konteyneri internetga chiqmagani uchun bildirishnoma yetib bormasdi — Caddy orqali faqat push xizmatlariga ochiq tor yo‘l qilindi (mahalliy Docker’da soxta push serveri bilan sinaldi);
  - boshqa guruhdagi odam tanlagan avatar «band» ko‘rinadi, egasi aytilmaydi.
- Yangi sinovlar: `unistay-content-postgres.test.ts` (4 ta), `unistay-staff-gate-postgres.test.ts` ga pullik kurs.
- Hali yopiq: `payments` (15-topshiriq), `teaching` (16-topshiriq). Haqiqiy telefonga bildirishnoma yuborish serverda sinalmagan.

### 2026-12-23 — unistay.uz UZCLOUD serveriga ko‘chirildi

- Egasining ruxsati bilan. Cloudflare’da `unistay.uz` CNAME (Vercel) o‘rniga A yozuvi qo‘yildi, `www` va pochta yozuvlari o‘zgarmadi, proksi o‘chiq (DNS only).
- Serverda tekshirildi: `unistay.uz` va `www.unistay.uz` HTTPS bilan 200 qaytaradi, `www` asosiy manzilga yo‘naltiriladi. `sinov.unistay.uz` endi ishlatilmaydi.
- Yoqilgan bo‘limlar: `UZCLOUD.md`, 8-bo‘limdagi tavsiya etilgan to‘plam. Eski Firebase ma’lumotlari ko‘chirilmagan (egasining qarori).
- Orqaga qaytish: A yozuvini o‘chirib, `unistay.uz` CNAME ni Vercel manziliga qaytarish. Vercel loyihasi 2–3 hafta o‘chirilmaydi.
- Ochiq ishlar: UzCloud shartnomasi (sinov muddati 2026-12-25 gacha), nusxalarni serverdan tashqarida saqlash, yakuniy test savollari, to‘lov va bildirishnomalar.

### 2026-12-23 — UZCLOUD: yopiq bo‘limlar brauzerda sinaldi, xodim himoyasi kuchaytirildi

- 14 ta modul birga yoqilib, to‘rt xil foydalanuvchi bilan 60 dan ortiq amal va sahifa tekshirildi: xabar, savol, buyurtma, e’lon, jonli test, kutubxona, administrator paneli.
- Topilgan va yopilgan kamchiliklar (bo‘limlar yoqilishidan oldin, ma’lumot chiqmagan):
  - ikki bosqichli kirishi yo‘q xodim foydalanuvchilar yozishmasini o‘qiy olardi;
  - o‘qituvchi hamma guruhning «Adminga xabar» yozishmalarini ko‘rardi;
  - darsdan berilgan savol guruh o‘qituvchisiga bormasdi.
- Administrator panelida faqat yoqilgan modullarning bo‘limlari ko‘rinadi.
- To‘plam va yoqish tartibi: `UZCLOUD.md`, 8-bo‘lim.

### 2026-12-23 — UZCLOUD: darslar bali yangi serverda

- Sabab: taqdimot ichidagi ballar mustaqil rejimda saqlanmas edi, reyting ham ishlamasdi. Bu unistay.uz ko‘chirilishidan oldin topildi.
- Dars dvigateli (`rt-engine.js`) o‘zgarmadi. Uning bazaga so‘rovlari `scripts/legacy-points.js` orqali `/api/lesson-points` ga keladi, ballni server hisoblaydi (`lib/unistay/lesson-score.ts`). Formula 15 mavzuda ham eski hisob bilan solishtirildi.
- Yangi: `lesson_points` va `lesson_point_days` jadvallari (migratsiya `0008`), xodimning «Ballar» sahifasi, `lesson-points` va `ranking` modullari yoqildi.
- Eski o‘qituvchi paneli (`teaching`) yopiq qoldi: u hamma foydalanuvchini guruhga qaramay yuklaydi.
- Texnik ishlar rejimida `/api/health` ochiq qoladi (oldin 403 qaytarib, Docker saytni ishga tushirmasdi).
- Server: `sinov.unistay.uz` da ishga tushirildi. HTTPS, kunlik zaxira va nusxadan tiklash haqiqiy serverda tekshirildi. SSH faqat kalit bilan. `unistay.uz` hali Vercel’da.
- Sinovlar mahalliy: 587 ta birlik, 101 ta PostgreSQL, 7 ta brauzer qabul sinovi o‘tdi.

### 2026-12-23 — UZCLOUD: o‘zi ro‘yxatdan o‘tish va kursda guruh tanlash

- Egasining talabi: «talaba» tushunchasi yo‘q, saytga istagan odam o‘zi ro‘yxatdan o‘tadi. Faqat mustaqil (UZCLOUD) rejimda, Firebase rejimi o‘zgarmadi.
- `signup` moduli: ism, familiya, login, parol → hisob darhol ochiladi (`/api/auth/register`).
- `course-groups` moduli: «Tadbirkorlik asoslari» kursi ichida guruh yoki «Guruhim yo‘q» tanlanadi, darslar shu zahoti ochiladi (`/api/course-group`, `course_members` jadvali, migratsiya `0007`). Guruh ro‘yxati, reyting va jurnalga — guruh o‘qituvchisi yoki administrator tasdiqlagach.
- «Hisoblar» sahifasida: «Guruhga qo‘shilish so‘rovlari» (o‘qituvchi, administrator) va «Kursdagi guruhlar» (administrator).
- Guruhsiz foydalanuvchiga guruh a’zolarining ismi va bali reytingda berilmaydi (ro‘yxatdan o‘tish hammaga ochiq bo‘lgani uchun).
- Sinovlar mahalliy: 581 ta birlik, 93 ta PostgreSQL, 6 ta brauzer qabul sinovi o‘tdi. Haqiqiy serverda hali sinalmagan.

### 2026-12-23 — tepadagi «Texnik ishlar olib borilmoqda» yo‘lagi olib tashlandi (jonli saytda)

- Egasining talabi: baza ishlamayotgani haqidagi umumiy yo‘lak saytdan butunlay olindi (`components/db-notice.tsx`, uslubi va ikki matni). U endi baza yana to‘xtaganda ham chiqmaydi.
- Xabar faqat baza kerak bo‘lgan amalning o‘zida qoladi (masalan, kirish yoki javob yuborish). `/api/status` kuzatuv uchun qoladi.
- Sinovlar: birlik va PostgreSQL 666 o‘tdi; `db-notice` va `outage` brauzer sinovlari yangi holatga moslandi, 6/6 o‘tdi.
- Chiqarishdan oldingi to‘liq to‘plamda ikki sinov yiqildi, shuning uchun chiqarish to‘xtatilib, sabablari tuzatildi:
  - dizayn muharriri (haqiqiy kamchilik, oldindan bor edi): namuna oynasi ochilayotganda rang o‘zgartirilsa, erta yuborilgan `/api/skin` so‘rovining eski javobi qolib ketardi. Namuna oynasida erta so‘rov endi yuborilmaydi (`components/skin.tsx`);
  - rasm sinovi: tanlov serverga yozilishini kutmasdan oynani yopardi (faqat sinov tuzatildi).
- Qayta to‘liq to‘plam: 182 o‘tdi, 1 yiqildi (`library.spec.ts`, sinov serveri bilan aloqa uzilgan — `ECONNRESET`), 28 tasi o‘tkazib yuborildi. O‘sha fayl alohida 7/7, yiqilgan sinov ketma-ket 6/6 o‘tdi. CI (`verify`, `standalone`, `sinovlar`) `562b75d` da yashil.
- Egasining «chiqar» buyrug‘i bilan chiqarildi: `4c7631b` → `562b75d`, push 09:44:11 UTC, yangi joylashtirish 09:44:16 da yaratildi, 09:45:53 da tayyor. Jonli saytda kompyuter va telefon o‘lchamida yo‘lak yo‘q, sahifa xatosi yo‘q.
- Chiqarishdan keyin production tarmog‘idagi CI’da `verify` yiqildi (182 o‘tdi, 1 yiqildi), garchi shu kod dev tarmog‘ida o‘tgan bo‘lsa ham: `cms-designs.spec.ts` bosh sahifadagi tugmani u chizilmasdan o‘lchagan. Sinov tuzatildi (ko‘ringan tugmani kutadi), sayt kodi o‘zgarmadi; production’ga keyingi chiqarish bilan boradi.

### 2026-12-23 — ochiq Firebase qoidalari matni olib tashlandi (jonli saytda)

- Eski dvigatelda (`_reyting-manba/engine_js.txt` → `rt-engine.js`) «hammaga ochiq» o‘qish-yozish qoidalari matni qolib ketgan edi. Jonli saytdagi panel uni ko‘rsatmasdi (yig‘ish paytida yopilardi), lekin asl manbada va fayl ichida turgan edi. Endi panel matni faqat `studyquest/database.rules.json` dan olinadi (`inject.py`).
- `sync-legacy.mjs` endi qoidalar mos kelmasa yoki ochiq yozish qoidasi topilsa saytni yig‘maydi.
- `tests/rules.test.js` yopiq qoidalarga moslandi: 45 tekshiruv emulyatorda o‘tdi.
- Chiqarishdan oldin: birlik va PostgreSQL sinovlari 666 o‘tdi; oddiy yig‘ilma xatosiz; brauzer to‘plami 182 o‘tdi, 1 yiqildi, 28 tasi o‘tkazib yuborildi. Yiqilgani (`platform.spec.ts`, eski talaba tizimiga kirish) sinovning o‘zidagi zaiflik: og‘ir yuklamada sahifa yangilanib, yozilgan ism yo‘qolgan. Sinov tuzatildi, yuklama ostida 8/8, keyin kirish va ruxsat fayllari 23/23 o‘tdi. CI (`verify`, `standalone`, `sinovlar`) `4c7631b` da yashil.
- Egasining buyrug‘i bilan chiqarildi: `1d8649c` → `4c7631b`, push 07:23:19 UTC, yangi joylashtirish 07:23:24 da yaratildi, 07:24:33 da tayyor. Jonli `rt-engine.js` da ochiq yozish qoidasi yo‘q (oldin 5 qatorda bor edi); bosh sahifa va kurslar kompyuter va telefon o‘lchamida ochiladi.
- **Hali qilinmagan:** yopiq qoidalar Firebase’da e’lon qilinmagan va notanish ma’lumot o‘chirilmagan — baza Google tomonidan o‘chirilgan (423). Google’ga javob xati egasining tasdig‘i bilan 2026-12-23 da yuborildi, javob kutilmoqda. Baza ochilsa, 24 soat ichida (xatdagi va’da): administrator kiradi, qoidalar e’lon qilinadi, notanish ma’lumot o‘chiriladi va Google’ga javob yoziladi.

### 2026-12-22 — 10.1–10.3 jonli saytda

- Egasining «saytga chiqar» buyrug‘i bilan chiqarildi: `9e4d00e` → `1d8649c`, push 13:23:16 UTC, yangi joylashtirish 13:23:22 da yaratildi, 13:24:58 da tayyor.
- Chiqarishdan oldin: oddiy yig‘ilma xatosiz; birlik va PostgreSQL sinovlari 666 o‘tdi; to‘liq brauzer to‘plami 183 o‘tdi, 0 yiqildi, 28 tasi o‘tkazib yuborildi.
- Birinchi yurgizishda dars kukisi sinovi yiqildi, shuning uchun chiqarish to‘xtatilib, sababi aniqlandi: sinovda talaba tizimdan chiqmagan edi, ochiq turgan dars sahifasi esa ruxsatni o‘zi qayta so‘ragan. Kuki kodi 10.1–10.3 da o‘zgarmagan. Sinov tuzatildi (12 marta ketma-ket o‘tdi) va to‘liq to‘plam yangidan yurgizildi.
- Jonli saytda faqat o‘qish so‘rovlari bilan tekshirildi: bosh sahifa va kurslar kompyuter va telefon o‘lchamida ochiladi, sahifa xatosi yo‘q; `?xavfsiz=1` ishlaydi; `/api/site/cms` baza yo‘qligini to‘g‘ri aytadi (503) va sayt standart ko‘rinishda qoladi.
- Bo‘limning o‘zi jonli saytda sinalmagan: Firebase RTDB o‘chiq, administrator kira olmaydi.
- CI: jonli va ishchi tarmoqdagi hamma tekshiruv o‘tdi.
- Ortga qaytarish: `git revert` bilan `9e4d00e` holatiga; ma’lumotlar bazasiga hech narsa yozilmagan.

### 2026-12-22 — 10.1–10.3 yakuniy sinov

- Yakuniy sinovda topilgan va tuzatilgan kamchiliklar:
  - Nashr vakolati yo‘q administratorda «Nashr qilish» tugmasi izohsiz yopiq turardi. Endi yonida sababi yozilgan.
  - O‘zgartirilmagan nusxa dizayn aslidan biroz farq qilardi: sana va menyu yozuvi o‘lchami, «Daftar»da salomlashuv va to‘q sariq urg‘u rangi. Boshlang‘ich qiymatlar aslidan o‘lchab olindi, palitraga «Urg‘u» rangi qo‘shildi. Yangi sinov nusxa va asl dizayn yozuv o‘lchamlarini ikki ekranda solishtiradi.
  - Koddan olib tashlangan yozuvning qoralamasi butun nashrni to‘xtatib qo‘yardi. Endi sayt qaysi qoralamani o‘chirishni aytadi.
- Birlik va PostgreSQL sinovlari: 666 o‘tdi, 11 tasi o‘tkazib yuborildi (Firebase emulyatori kerak). Tiplar xatosiz.
- Haqiqiy production yig‘ilma (PostgreSQL, ikki bosqichli kirish): 02–05 va 10.x — 5 tadan 5 tasi o‘tdi.
- To‘liq brauzer to‘plami: 211 tadan 183 tasi o‘tdi, 0 yiqildi, 28 tasi o‘tkazib yuborildi (asosan 09-bosqichda yopilgan eski o‘yinlar, qolgani emulyator talab qiladi).
- O‘sha paytda saytga chiqarilmagan edi, haqiqiy ma’lumotlarga tegilmagan.

### 2026-12-22 — 10.1–10.3, saytdagi ko‘rinish qatlami

- Nashr qilingan matn va rasm sahifadagi elementga kaliti bilan ulanadi. Sahifani qidirib almashtirish faqat eski tahrirlar va kodda kalitsiz qolgan rasmlar uchun ishlaydi.
- Yaratilgan dizayn `html[data-design]` bilan cheklangan: Standart va Daftar ko‘rinishi o‘zgarmadi. Kodda qattiq yozilgan brend rangi `var(--brand-…, asl rang)` ga o‘tdi, asl rang zaxira qiymat bo‘lib qoldi.
- 8 ta shrift o‘z serverimizda (`public/fonts`, SIL OFL 1.1, litsenziyalari bilan). O‘zbek, rus va ingliz harflari tekshirildi.
- Birlik sinovlari (PostgreSQL bilan): 650 o‘tdi, 11 tasi emulyator talab qiladi. Ikki yiqilgan sinov (yangi API yo‘llari modulga yozilmagan, yangi bo‘laklar nomsiz) tuzatildi va qayta o‘tdi.
- Brauzer to‘plami hali yurgizilmagan. Saytga chiqarilmagan.

### 2026-12-22 — chiqarishdan keyingi ikki tuzatish

- Mehmon bosh sahifasidagi karta: «O‘yin arenasi — shashka, shaxmat…» o‘rniga «Arena — Jonli test, jamoaviy poyga va «Brendni top»» (uch tilda). Administrator rasmlar ro‘yxatidagi nomi ham «Mehmon · Arena».
- «Texnik ishlar» yo‘lagi kompyuter va planshetda yon menyudan keyin boshlanadi, logotipni yopmaydi. Telefon, «Daftar», dars va kirish sahifalarida ko‘rinish o‘zgarmadi.
- Tekshirildi: 7 xil ekran o‘lchami, tungi rejim, «Daftar»; `db-notice` sinoviga ikkala tuzatish bo‘yicha tekshiruv qo‘shildi; ko‘rinishga aloqador 7 ta brauzer fayli — 29 o‘tdi, 0 yiqildi.
- Chiqarishdan oldin: yig‘ilma xatosiz; to‘liq brauzer to‘plami — 196 tadan 168 o‘tdi, 0 yiqildi, 28 tasi o‘tkazib yuborildi.
- Egasining «saytga chiqar» buyrug‘i bilan chiqarildi: `ffd90a3` → `9e4d00e`, push 06:29:59 UTC, yangi joylashtirish 06:30:04 da yaratildi, 06:31:23 da tayyor.
- Jonli saytda 1366, 1024 va 390 px da ko‘rildi: yo‘lak logotipni yopmaydi, karta yangilangan, JS xatosi yo‘q. Joylashtirishdan keyingi birinchi tekshiruvda (uch oyna bir vaqtda) 3 ta kichik rasm yuklanmagan va bir oynada yo‘lak chiqmagan edi; qayta tekshiruvda takrorlanmadi, sababi aniqlanmagan.
- 10 (`ffd90a3`) bo‘yicha jonli tarmoqdagi CI: «verify», «standalone», «sinovlar» — yashil.

### 2026-12-22 — 10 jonli saytga chiqarildi

- Egasining «saytga chiqar» buyrug‘i bilan.
- Chiqarishdan oldin: jonli tarmoqda yangi o‘zgarish yo‘q edi, ziddiyat yo‘q; yig‘ilma (demo rejimisiz) xatosiz; brauzer to‘plami — yuqoridagi «Sinov natijalari».
- Yuborildi: `2f8bd44` → `ffd90a3` (force-push’siz), push 06:03:29 UTC. Vercel yangi joylashtirishni 06:03:31 va 06:03:35 da boshladi (ishchi va jonli tarmoq), 06:05:03 da ikkalasi tayyor.
- Jonli sayt tekshiruvi:
  - bosh sahifa, kutubxona, xizmatlar va Arena telefon va kompyuterda ochiladi, JS xatosi va yonga surilish yo‘q, 10 uslublari yetkazilgan;
  - `/api/admin/tasks`, `/api/admin/staff`, `/api/admin/system`, `/api/announcements` kirishsiz `401`;
  - `POST /api/race` va `/api/live` → `410 GAME_CLOSED`; `/api/status` → `{"db":"down"}` (avvalgidek).
- Ko‘zga tashlangan eski qoldiq (10 ga aloqasi yo‘q; keyin ishchi tarmoqda tuzatildi, yuqoridagi yozuvga qarang): mehmon bosh sahifasidagi «O‘yin arenasi» kartasida hali «Shashka, shaxmat, puzzle, sudoku» yozilgan, bu o‘yinlar 09 da yopilgan; kompyuterda «Texnik ishlar» yo‘lagi yon menyudagi logotipning tepasini yopib turadi.

### 2026-12-22 — 10. «Bugungi ishlar», rollar, xizmatlar, kutubxona, e’lonlar, tizim holati

- 11 ta commit (`6613249` … `ffd90a3`).
- Yakuniy sinovda ikki beqaror brauzer sinovining sababi topildi va tuzatildi: `course-access` (sahifa yuklanib bo‘lmasdan manzil almashtirilgan) va `exam` Premium cheki (eski sahifadagi tugma bosilgan; 07 dan beri beqaror edi). Ikkalasi ham sinov tartibidagi xato, saytda emas.
- `lesson-questions` sinovi oldin yuborilgan muammo xabarini hisobga olmas edi (yopiq bo‘limda ham talaba o‘z xabarini ko‘radi). Endi ikkala holat tekshiriladi.
- Uch unit sinov sun’iy talabalarni demo ma’lumot fayliga yozar va brauzer sinovidagi reytingni buzar edi. Endi xotiradagi ombordan foydalanadi. Jonli ma’lumotga aloqasi yo‘q.
- «Bazani tozalash» tugmasi tasdiqsiz ishlardi — endi nechta yozuvga tegishini aytib, tasdiq so‘raydi.

### 2026-12-21 — 09 jonli saytga chiqarildi

- Egasining «saytga chiqar» buyrug‘i bilan.
- Chiqarishdan oldin:
  - jonli tarmoqda yangi o‘zgarish yo‘q edi (`7b4fe62` ishchi tarmoq ichida), ziddiyat yo‘q;
  - ishlab chiqarish yig‘ilmasi (`npm run build`, demo rejimisiz) xatosiz;
  - demo rejim brauzer to‘plami yangi ishga tushirilgan serverda: 179 tadan 151 o‘tdi, 0 yiqildi, 28 tasi o‘tkazib yuborildi (3 tasi emulyator, 25 tasi faqat ortga qaytarish rejimidagi eski o‘yin sinovlari).
- Yuborildi: `7b4fe62` → `2934b2f`, keyin tuzatish bilan `2f8bd44` (force-push’siz).
- `2934b2f` da CI «verify» yiqildi: `tests/arena.test.ts` da 7 ta sinov «Kod topilmadi». Sabab: sinovlar qat’iy vaqtdan (bugun 09:00 UTC) foydalanadi, xona kodi esa server soati bilan tekshirilardi (kod 3 soat amal qiladi, CI 12:06 da ishladi). Jonli saytda ikkalasi bir xil vaqt, ishlashga ta’sir yo‘q edi. Tuzatish (`2f8bd44`): kod muddati dvigatel vaqti bilan tekshiriladi (xotira va PostgreSQL omborida). Mahalliy kompyuterda tuzatishsiz xato takrorlandi (7 ta yiqildi). Tuzatish bilan unit sinovlar (PostgreSQL bilan) — 528 o‘tdi, 11 tasi emulyator talab qiladi; brauzer to‘plami yangi serverda — 151 o‘tdi, 0 yiqildi.
- Vercel:
  - `2934b2f`: yangi production deployment push’dan keyin yaratildi (12:05:19 UTC, push 12:05:12), 12:07:18 da tayyor;
  - `2f8bd44`: yangi production deployment push’dan keyin yaratildi (12:31:35 UTC, push 12:31:30), 12:32:45 da tayyor.
- Jonli sayt tekshiruvi (`2f8bd44`):
  - bosh sahifa telefon va kompyuterda ochiladi, JS xatosi yo‘q, yonga surilish yo‘q; menyuda «Arena», Arena uslublari yetkazilgan;
  - `/poyga` → `/#arena/yopiq/poyga`, `/arena.html` va `/legacy/arena.html` → `/#arena/yopiq/eski` (307), sahifada «Kunlik poyga yopildi» xabari;
  - `POST /api/race` va `POST /api/live` → `410 GAME_CLOSED`; `/api/arena` kirishsiz `401`; `/api/status` → `{"db":"down"}` (RTDB o‘chiq, avvalgidek).
- CI (`2f8bd44`):
  - ishchi tarmoqda — hammasi yashil, «verify» ham;
  - jonli tarmoqda — «deploy», «build», «standalone» va «sinovlar» yashil; «verify»: 179 tadan 150 o‘tdi, 28 tasi o‘tkazib yuborildi, 1 tasi yiqildi — `exam.spec.ts` Premium sinovi, administrator chek oynasini ochadigan qadam (rasm chiqmadi). Bu sinov 07 dan beri beqaror deb qayd etilgan; aynan shu commit ishchi tarmoqdagi CI’da o‘tdi. Arena’ga aloqasi yo‘q.
- Jonli saytda kunlik jonli test va kunlik poyga to‘xtadi. Arena standart yopiq.

### 2026-12-21 — 09-3 … 09-6. Eski o‘yinlar yopildi, Arena sahifalari, hisobot, sinovlar

- Commitlar: `52c9d8f` (09-3/09-4), `6295823` (sinovlar, ikkinchi qatlam), `dc84931` (bosh sahifa tugmasi, sinovlar), shu STATUS yangilanishi.
- Tuzatildi (sinov paytida topildi):
  - javobni qayta yuborish aloqa qaytmaganda ham cheksiz takrorlanardi — endi faqat internet qaytganda bir marta;
  - telefonda uzun mavzu nomi xonani kengaytirardi;
  - bosh sahifadagi «O‘yinlar» tugmasi — «Arena».
- Sinovlar:
  - unit (PostgreSQL bilan): 94 fayl, 528 o‘tdi, 11 tasi emulyator talab qiladi, xato yo‘q;
  - tur tekshiruvi (`tsc`) — xatosiz;
  - to‘liq brauzer to‘plami yangi ishga tushirilgan demo serverda: 43 fayl, 179 ta sinov: 151 o‘tdi, 0 yiqildi, 28 tasi o‘tkazib yuborildi — 3 tasi Firebase emulyatorini talab qiladi, 25 tasi eski o‘yin sinovlari (faqat ortga qaytarish rejimida ishlaydi) (14,3 daqiqa);
  - ortga qaytarish rejimi (`NEXT_PUBLIC_ARENA_OLD_GAMES=open`, server shu bayroq bilan qayta ishga tushirildi): eski o‘yin sinovlari bor 11 fayl, 67 ta sinov: 59 o‘tdi, 7 tasi o‘tkazib yuborildi (yopiq holat sinovlari), 1 tasi yiqildi — `platform.spec.ts:366` (eski talaba tizimiga kirish, «Google kirish serveriga ulanib bo‘lmadi»; Arena’ga aloqasi yo‘q), alohida ikki marta qayta yurgizilganda ikkalasida o‘tdi.
- Birinchi to‘liq brauzer yugurishida 4 ta sinov yiqildi — hammasi kutilgan o‘zgarish: «O‘yinlar» nomi «Arena» bo‘ldi (2 ta) va yopilgan kunlik jonli test boshqaruvi (2 ta). Sinovlar yangilandi, yopiq holat uchun yangi sinov qo‘shildi.
- Ekran rasmlari: `docs/unistay/screenshots-09/` (19 ta).
- Saytga chiqarilmadi. 10-bosqich boshlanmadi.

### 2026-12-21 — 09-1 va 09-2. Arena auditi va server dvigateli

- Egasining 4 ta qarori olindi (yuqorida, «09 — qismlar bo‘yicha»).
- Server dvigateli yozildi va sinovdan o‘tdi: `tests/arena.test.ts` (11 ta), `tests/arena-postgres.test.ts` (1 ta).
- Migratsiya ro‘yxati sinovlari yangilandi (`[1, 2, 3, 4, 5]`).
- Arena standart yopiq. Interfeys hali yo‘q, eski o‘yinlar hali yopilmagan. Saytga chiqarilmagan.

### 2026-12-21 — 08 jonli saytga chiqarildi

- Egasining «saytga chiqar hammasini» buyrug‘i bilan.
- Chiqarishdan oldin:
  - jonli tarmoqda yangi o‘zgarish yo‘q edi (`c35dc10` ishchi tarmoq ichida), ziddiyat yo‘q;
  - ishlab chiqarish yig‘ilmasi (`npm run build`, demo rejimisiz) xatosiz;
  - demo rejim brauzer to‘plami yangi ishga tushirilgan serverda: 172 tadan 169 o‘tdi, 0 yiqildi, 3 tasi emulyator talab qiladi;
  - unit sinovlar (PostgreSQL bilan): 89 fayl, 511 o‘tdi.
- CI tuzatishi (`7b4fe62`): «verify» ishining vaqt chegarasi 25 → 40 daqiqa. Sinovlar ko‘paygani uchun brauzer bosqichi CI’da ~22 daqiqa davom etadi; `aa5cd55` da hamma 172 ta sinov o‘tgan (169 o‘tdi, 0 yiqildi), lekin ish build qadamida vaqt tugab bekor qilingan.
- Ishchi tarmoqdagi oldingi «verify» xatolari (08-1, 08-3, 08-4, 08-5): har safar boshqa bitta sinov yiqilgan — `news.spec.ts:230`, `exam.spec.ts` (Premium, ikki marta), `platform.spec.ts:361`. Hammasi mahalliy to‘plamda o‘tadi; `exam.spec.ts` Premium va `platform.spec.ts:361` 07 dan oldin ham beqaror deb qayd etilgan.
- Yuborildi: `c35dc10` → `7b4fe62` (force-push’siz).
- Vercel: yangi production deployment push’dan keyin yaratildi (05:44:58 UTC, push 05:44:52), 05:46:30 da tayyor.
- Jonli sayt tekshiruvi:
  - bosh sahifa va kurs sahifasi telefon va kompyuterda ochiladi, brauzerda JS xatosi yo‘q, yonga surilish yo‘q;
  - kurs sahifasida yangi «Kurs holati» bloki (keyingi mavzu, testlar, sertifikat shartlari);
  - yangi CSS (mavzu tarkibi, «Material ochilmadi» oynasi, oq «Davom etish» tugmasi) yetkazilgan;
  - `/api/status` → `{"db":"down"}` (RTDB o‘chiq, avvalgidek);
  - `/api/learn`, `/api/lesson-questions`, `/api/mistakes` kirishsiz `401`; `/api/exam` `503` (baza yo‘q).
- CI (jonli tarmoq, `7b4fe62`):
  - «deploy», «build», «standalone» va «sinovlar» yashil;
  - «verify»: 172 tadan 168 o‘tdi, 3 tasi emulyator talab qiladi, 1 tasi yiqildi — `exam.spec.ts` Premium sinovi, administrator chek oynasini ochadigan qadam (rasm chiqmadi). Xuddi shu qadam `9a275a9` va `c3f0924` da ham yiqilgan, mahalliy to‘plamda o‘tadi, 07 dan oldin ham beqaror deb qayd etilgan. Sababi aniqlanmadi: CI artefaktlarini (ekran rasmi, trace) bu muhitdan yuklab bo‘lmadi. Navbatda — alohida qadam;
  - vaqt chegarasi bilan bekor qilish endi yo‘q (ish 19 daqiqada tugadi);
  - o‘sha commit (`7b4fe62`) ishchi tarmoqdagi CI’da to‘liq yashil, «verify» ham (25 daqiqa) — bu sinov beqarorligini tasdiqlaydi.

### 2026-12-21 — 08-6. Qabul sinovi, ekran rasmlari, yakuniy hisobot

- Yangi: `tests/acceptance-08.test.ts` — 2/2 (oddiy va Premium; mustaqil foydalanuvchi).
- O‘zgargan:
  - `tests/browser/exam.spec.ts` — o‘sha yakuniy topshirish qayta yuborilsa natija va sertifikat bitta;
  - `tests/browser/course-page.spec.ts` — «Davom etish» tugmasi matni oq;
  - `app/learning-ux.css` — o‘sha tugma rangi.
- Sinovlar:
  - hamma unit sinovlar (PostgreSQL bilan): 89 fayl, 511 o‘tdi, 11 tasi emulyator talab qiladi;
  - tur tekshiruvi (`tsc`) — xatosiz;
  - to‘liq brauzer to‘plami yangi ishga tushirilgan demo serverda: 42 fayl, 172 ta sinov: 169 o‘tdi, 3 tasi Firebase emulyatorini talab qiladi (o‘tkazib yuborildi), xato yo‘q (17,3 daqiqa).
- Ekran rasmlari: `docs/unistay/screenshots-08/` (16 ta).
- Tekshirilmagan:
  - Firebase (RTDB) rejimida jonli bazada — baza o‘chiq;
  - haqiqiy telefon va Safari;
  - mustaqil foydalanuvchi brauzerda haqiqiy hisob bilan (demo rejimida faqat 3 ta hisob bor; server qoidalari unit sinovda).
- Saytga chiqarilmadi.

### 2026-12-21 — 08-5. Kurs va mavzu sahifasi, dars oynasi, muqovalar

- Yangi fayllar: `lib/topic-outline.ts`, `lib/course-summary.ts`, `components/course-overview.tsx`, `components/topic-sections.tsx`, `components/load-failure.tsx`.
- O‘zgargan:
  - `scripts/sync-legacy.mjs` — slayd sarlavhalari;
  - `lib/points.ts` — o‘zlashtirish qoidasi;
  - `components/course-lessons.tsx`, `components/dashboard.tsx`;
  - `components/lesson.tsx`, `components/native-surface.tsx`, `components/reading-tools.tsx`, `components/reader-controls.tsx`;
  - `components/topic-art.tsx`, `app/learning-ux.css`, `.gitignore`, `docs/unistay/RASMLAR.md`.
- Sinovlar:
  - `tests/course-page.test.ts` — 8/8:
    - har taqdimot slaydlari soni mos, muqovadan boshqa har slayd biror bo‘limda, bo‘sh bo‘lim yo‘q;
    - 15 mavzuda test, amaliy imtihonda yo‘q;
    - o‘zlashtirish faqat test bo‘yicha va aniq hisob (15 dan 9 — o‘tadi, 8 — yo‘q);
    - hamma slayd va 1 soat o‘qish testsiz o‘zlashtirish emas;
    - «Davom etish» tartibi; yopiq mavzu tavsiya qilinmaydi; qo‘shimcha kurs;
  - hamma unit sinovlar (PostgreSQL bilan): 88 fayl, 509 o‘tdi, 11 tasi emulyator talab qiladi;
  - brauzer (demo): `course-page.spec.ts` — 4/4, uch marta ketma-ket:
    - talaba: xulosa; belgi va filtr soni o‘zlashtirishga teng; o‘qib chiqilgan alohida; bo‘limlar yopiq va bittadan ochiladi; materiali yo‘q bo‘lim yo‘q; band aniq slaydni ochadi; «Davom etish»; «Savol berish» bo‘limi yoqilganda;
    - o‘qituvchi: shaxsiy kartasiz;
    - ikkinchi (pullik) kurs: ruxsatsiz havolasiz, administratorda havolali; mehmon;
    - telefon 390 px va «Daftar» dizayni: yonga surilish yo‘q; PDF ochilmasa sahifa ishlayveradi;
    - dars oynasi: server xatosi → xabar berish va qayta urinish; taqdimot fayli xatosi → qayta urinish; internet yo‘q; chalg‘ituvchilarni yashirish (qayta yuklanganda ham); Home/End/PageDown; matn o‘lchami;
  - ta’sir qilishi mumkin bo‘lgan brauzer sinovlari yangi ishga tushirilgan serverda — 25 fayl, 116 ta: 115 o‘tdi. 1 tasi (`learning-ux`) eski «Tugallangan» nomini kutgan — yangi nomga moslandi, fayl qayta 6/6.
- Topilgan: dars so‘rovi 500 xatoda bir marta o‘zi qayta uriniladi. Bitta tasodifiy xato foydalanuvchiga ko‘rinmaydi.
- Tekshirilmagan:
  - Firebase (RTDB) rejimida jonli bazada;
  - haqiqiy telefon;
  - bo‘lim nomlarining inglizcha va ruscha ko‘rinishi (tarjima bor, sinov yo‘q);
  - restoran kursiga ruxsati bor talaba bilan PDF.
- Saytga chiqarilmadi.

### 2026-12-20 — 08-4. «Xatolarim daftari»

- Yangi fayllar: `lib/server/mistakes.ts`, `app/api/mistakes/route.ts`, `components/mistakes.tsx`.
- O‘zgargan:
  - `scripts/sync-legacy.mjs` — test javobi chaqiruvi va server uchun savollar banki `lib/topic-quiz.generated.json` (yig‘ishda yaratiladi, gitda yo‘q);
  - `scripts/legacy-bridge.js` — javobni platformaga yuborish;
  - `components/lesson.tsx`, `components/dashboard.tsx`, `components/daftar-home.tsx`, `components/home-reminders.tsx`, `components/shell.tsx` (`#mashq`);
  - `lib/learn.ts`, `app/api/learn/route.ts` («Bugun» uchun holat), `lib/server/app-store.ts` (hisob o‘chirilganda), `app/platform.css`, `.gitignore`.
- Sinovlar:
  - `tests/mistakes.test.ts` — 4/4: standart yopiq, pilot guruh, `-mistakes`; javobni server tekshiradi, noto‘g‘ri yuborilgan javoblar rad etiladi; ertasi kungi taklif («kecha» / «oldingi kunlarda»); mashqda xato qilingan savol yo‘q, javob oldindan berilmaydi, qayta boshlash o‘sha mashq, ikkinchi javob olinmaydi, boshqa foydalanuvchi javob bera olmaydi; ball yoki XP yozilmaydi; administrator savollarni almashtirsa eski test yozilmaydi; darsga ruxsatsiz — savol berilmaydi; Toshkent vaqti bo‘yicha kun;
  - `tests/mistakes-postgres.test.ts` — 1/1: mustaqil rejimda modul yoqilmaguncha yopiq, «server qayta ishga tushgach» ham o‘sha daftar va o‘sha mashq, javob bir marta;
  - hamma unit sinovlar (PostgreSQL bilan): 86 fayl, 500 o‘tdi, 11 tasi emulyator talab qiladi (PostgreSQL sinovi keyin qo‘shildi va alohida o‘tdi);
  - brauzer (demo): `mistakes.spec.ts` — 1/1, uch marta ketma-ket. Yopiq holat (API, havola, bosh sahifa); 1-mavzu testida 3 ta xato (bittasi internet uzilganda — keyin yuborildi) va 1 ta to‘g‘ri; bugun karta yo‘q; mashq: xato savollar yo‘q, izoh javobdan keyin, qayta yuklanganda o‘sha mashq, telefon o‘lchami; ertasi kun kartasi ikkala dizaynda (server javobida faqat sana siljitildi — kun hisobi unit sinovida); boshqa foydalanuvchi ko‘rmaydi;
  - ta’sir qilishi mumkin bo‘lgan brauzer sinovlari: `mistakes`, `native`, `backoffice`, `resume`, `lesson-questions`, `skins`, `learning-ux`, `learning-tools`, `mobile-layout`, `platform`, `reader`, `restoran`, `topic-access`, `exam` — 73/73.
- Topilgan: taqdimotdagi test dvigateli yopiq funksiya ichida — tashqaridan ulanib bo‘lmaydi, shuning uchun chaqiruv sayt nusxasiga qo‘shildi.
- CI: 08 dagi PostgreSQL sinovlari (`exam`, `lesson-questions`, `resume`, `mistakes`) GitHub Actions’ning PostgreSQL qadamiga qo‘shildi — mahalliy o‘sha ro‘yxat 10/10 fayl, 54/54 o‘tdi.
- Tekshirilmagan: Firebase (RTDB) rejimida jonli bazada — baza o‘chiq; testning inglizcha rejimi; haqiqiy telefon.
- Saytga chiqarilmadi.

### 2026-12-20 — 08-3. «Davom etish»

- Yangi fayllar: `lib/server/resume.ts`, `components/resume.tsx`.
- O‘zgargan: `app/api/learn/route.ts` (joyni yozish), `lib/learn.ts` va `lib/server/learn-config.ts` (yangi bo‘lim `resume`), `lib/unistay/modules.ts` (modul `lesson-resume` — yopiq), `components/lesson.tsx` (joyni yozish), `components/dashboard.tsx` (karta), `components/daftar-home.tsx` («Bugungi ishlar» va asosiy tugma), `components/home-reminders.tsx`, `components/learn-feed.tsx` (joy yozilgach bosh sahifa darhol yangilanadi), `lib/server/app-store.ts` (hisob o‘chirilganda), `app/platform.css`.
- Sinovlar:
  - `tests/resume.test.ts` — 2/2: standart yopiq (hech narsa yozilmaydi), pilot guruh, `-lesson-resume` bilan o‘chirish; har kurs va oxirgi joy, nomlar serverda, ikki kurs, slayd chegarasi, noma’lum dars 404, ortiqcha maydon rad etiladi, boshqa foydalanuvchi ko‘rmaydi, hisob o‘chirilishi;
  - `tests/resume-postgres.test.ts` — 1/1: mustaqil rejimda modul yoqilmaguncha yopiq, «server qayta ishga tushgach» ham o‘sha joy, boshqa foydalanuvchi ko‘rmaydi;
  - hamma unit sinovlar (PostgreSQL bilan): 84 fayl, 495 o‘tdi, 11 tasi emulyator talab qiladi (keyin PostgreSQL sinovi qo‘shildi: 2/2 PostgreSQL sinovlari bilan birga o‘tdi);
  - brauzer (demo): `resume.spec.ts` — 1/1 (yopiq holatda API 404 va karta yo‘q; o‘qituvchiga ochiq kurslar tavsiyasi; 13-mavzu 6-slayd boshqa qurilmada (telefon o‘lchami) ochiladi; «Daftar»da qator va tugma; ikki kurs — oxirgisi);
  - ta’sir qilishi mumkin bo‘lgan brauzer sinovlari: `resume`, `lesson-questions`, `skins`, `learning-ux`, `learning-tools`, `mobile-layout`, `platform`, `reader`, `backoffice`, `illustrations`, `motion` — 63/63.
- Topilgan va tuzatilgan: dars o‘qib bosh sahifaga qaytilganda karta 60 soniya eski joyni ko‘rsatardi — endi joy yozilishi bilan yangilanadi.
- Tekshirilmagan: Firebase (RTDB) rejimida jonli bazada — baza hozir o‘chiq; haqiqiy telefonda sahifani yopishdagi yozuv (brauzer sinovida faqat slayd almashtirish orqali).
- Saytga chiqarilmadi.

### 2026-12-20 — 08-2. Darsdan o‘qituvchiga savol

- Yangi fayllar: `lib/server/lesson-questions.ts`, `lib/server/learn-config.ts`, `lib/lesson-questions.ts`, `lib/learn.ts`, `app/api/lesson-questions/route.ts`, `app/api/learn/route.ts`, `components/lesson-ask.tsx`, `components/questions.tsx`, `components/learn-feed.tsx`, `components/backoffice/learn-admin.tsx`.
- O‘zgargan: `components/lesson.tsx` (tugma, slayd havolasi), `components/shell.tsx` (`#savollar`, menyu), `components/home-banner.tsx`, `components/home-reminders.tsx`, `components/daftar-home.tsx`, `components/backoffice/index.tsx`, `lib/unistay/modules.ts` (`lesson-questions`, `mistakes` — yopiq), `lib/server/app-store.ts` (hisob o‘chirilganda), `app/platform.css`.
- Yo‘l-yo‘lakay: «Yakuniy test savollari» kartasidagi «pullik xizmat sifatida sotiladi» degan eski matn «hamma uchun bepul» deb tuzatildi. Eslatmalar boshiga yangi karta qo‘shilsa, darhol o‘sha ko‘rsatiladi.
- Sinovlar:
  - `tests/lesson-questions.test.ts` — 8/8: standart yopiq, pilot guruh, `-lesson-questions` bilan o‘chirish, kontekst serverda, qayta yuborish va bir vaqtda ikki marta yuborish — bitta savol, yo‘naltirish (guruh o‘qituvchisi, kurs muallifi, administratorlar), boshqa talaba va boshqa o‘qituvchi ko‘ra olmaydi, holatlar, o‘qilmaganlar, bildirishnomalar, kunlik cheklov, hisob o‘chirilishi;
  - `tests/lesson-questions-postgres.test.ts` — 1/1: mustaqil rejimda modul yoqilmaguncha yopiq, «server qayta ishga tushgach» ham o‘sha yozishma, bir vaqtda ikki yuborish — bitta savol;
  - hamma unit sinovlar (PostgreSQL bilan): 83 fayl, 493 o‘tdi, 11 tasi emulyator talab qiladi;
  - brauzer (demo): `lesson-questions.spec.ts` — 1/1, ikki marta ketma-ket (yopiq holat menyu/havola/API/dars panelida; administrator sinov guruhiga ochadi; 3-slayddan savol; internet uzilganda qoralama va aloqa tiklanganda bir marta yuborish; boshqa o‘qituvchi ko‘ra olmaydi; administrator javobi; ikkala dizaynda «Bugun» kartasi; telefon o‘lchami; «Darsga qaytish» 3-slaydni ochadi; yopish);
  - ta’sir qilishi mumkin bo‘lgan brauzer sinovlari: `backoffice`, `skins`, `reader`, `platform`, `learning-ux`, `mobile-layout`, `support` — 46/46.
- Tekshirilmagan: Firebase (RTDB) rejimida jonli bazada — baza hozir o‘chiq. To‘liq brauzer to‘plami 08 oxirida (08-6) yangi serverda o‘tkaziladi.
- Saytga chiqarilmadi.

### 2026-12-20 — 08-1. Yakuniy test: bepul va server nazoratida

- Fayllar: `lib/server/exam.ts`, `lib/exam.ts`, `lib/server/services.ts`, `components/exam.tsx`, `components/backoffice/exam-admin.tsx`, `components/save-status.tsx`, `components/services.tsx`, `app/platform.css`.
- Sinovlar:
  - `tests/exam.test.ts` — 12/12 (yangi: aniq chegara 26/27/28 dan 45, bitta ochiq sinov va qayta tiklash, bir vaqtda ikki marta topshirish, javob sizmasligi, «faqat imtihon» savollari, tozalangan sinov);
  - `tests/exam-postgres.test.ts` — 1/1 (PostgreSQL: javoblar bazada, «server qayta ishga tushgach» o‘sha sinov, bir vaqtda ikki topshirish — bitta natija);
  - hamma unit sinovlar (PostgreSQL bilan): 81 fayl, 484 o‘tdi, 11 tasi emulyator talab qiladi;
  - brauzer (demo, yangi server): `exam.spec.ts` va `outage.spec.ts` — 9/9. To‘lov holati noma’lum va soxta chek sinovlari endi Premium buyurtmasida.
- Saytga chiqarilmadi.

### 2026-12-20 — Xabar (toast) tuzatishi jonli saytga chiqarildi

- Egasining tasdig‘i bilan («Ha»).
- Chiqarishdan oldin:
  - jonli tarmoq (`6595e43`) ishchi tarmoq ichida, ziddiyat yo‘q;
  - ishlab chiqarish yig‘ilmasi xatosiz;
  - demo rejim brauzer to‘plami aynan shu kodda, yangi serverda: 165 tadan 162 o‘tdi, 0 yiqildi, 3 tasi emulyator talab qiladi.
- Yuborildi: `6595e43` → `c35dc10` (force-push’siz).
- Vercel: yangi deployment push’dan keyin yaratildi (05:13:46 UTC, push 05:13:40), 05:15:15 da tayyor.
- Jonli sayt: bosh sahifa telefon va kompyuterda ochiladi, JS xatosi yo‘q; `/api/status` → `{"db":"down"}` (avvalgidek).
- CI (jonli tarmoq, `c35dc10`): hamma bosqich yashil — «standalone», «sinovlar» va «verify» (brauzer: 162 o‘tdi, 3 tasi o‘tkazib yuborildi; kutubxona sinovi o‘tdi).

### 2026-12-20 — 07 jonli saytga chiqarildi

- Egasining «saytga chiqar» buyrug‘i bilan.
- Chiqarishdan oldin:
  - jonli tarmoqda yangi o‘zgarish yo‘q edi (`bbd7e34` ishchi tarmoq ichida), ziddiyat yo‘q;
  - ishlab chiqarish yig‘ilmasi (`npm run build`, toza nusxada) xatosiz;
  - demo rejim brauzer to‘plami yangi ishga tushirilgan serverda: 165 tadan 162 o‘tdi, 0 yiqildi, 3 tasi emulyator talab qiladi.
- Yuborildi: `bbd7e34` → `6595e43` (force-push’siz).
- Vercel: yangi deployment push’dan keyin yaratildi (04:09:55 UTC, push 04:09:50), 04:11:24 da tayyor.
- Jonli sayt tekshiruvi:
  - bosh sahifa telefon va kompyuterda ochiladi, brauzerda JS xatosi yo‘q, asl dizayn;
  - yangi AVIF muqovalar ochiladi (`image/avif`);
  - `/api/status` → `{"db":"down"}` (RTDB o‘chiq, avvalgidek);
  - `/api/skin` va `/api/illustrations` kirishsiz `401`.
- CI (ishchi tarmoq, `6595e43`): «verify» bosqichida 2 ta beqaror sinov yiqildi — `exam.spec.ts:184` va `platform.spec.ts:361`. Ikkalasi 07 dan oldin ham yiqilgan (`77b5f45`, `d36174f`), mahalliy to‘plamda o‘tadi. Qolgan bosqichlar yashil.
- CI (jonli tarmoq, `6595e43`): «standalone» va «sinovlar» yashil. «verify»da 2 ta sinov yiqildi:
  - `exam.spec.ts:184` — ma’lum beqaror sinov (07 dan oldin ham);
  - `illustrations.spec.ts:359` — yangi 07-sinovi saytdagi haqiqiy xatoni topdi. Ketma-ket ikki xabar (toast) chiqsa, birinchisining taymeri ikkinchisini erta o‘chirardi: 4,5 s o‘rniga 0,3–0,5 s ko‘rinardi. Xato butun saytga tegishli, 07 dan oldin ham bor edi.
- Tuzatish:
  - `components/provider.tsx` — har yangi xabar oldingi taymerni bekor qiladi;
  - `illustrations.spec.ts` (5-sinov) — har bir xabar kamida 4 s ko‘rinishini o‘lchaydi. Eski kodda yiqiladi («O‘chirildi» 326 ms), yangisida o‘tadi;
  - demo rejim brauzer to‘plami (yangi server): 165 tadan 162 o‘tdi, 0 yiqildi, 3 tasi emulyator talab qiladi.

### 2026-12-20 — 07. Rasmlar, illustratsiyalar, ikonkalar va animatsiyalar

**Egasining qarorlari (06 dan):**

- bosh sahifa rasmi bosib turib surish bilan almashadi — bu saqlandi;
- rasmlar egasi yuborgan to‘plamdan (23 ta) olinadi, qayta chizilmaydi;
- administrator dizayn rasmlarini o‘zi boshqaradi.

**Standart qarorlar** (savol berilmadi, kerak bo‘lsa o‘zgartiriladi):

- **Surish navbati.** Yigit va qiz rasmlari. Neytral chizma faqat tanlash oynasidan; administrator xohlasa uni ham navbatga qo‘shadi.
- **Birinchi rasm.** O‘zgarmas tasodifiy rasm (administrator boshqasini standart qilishi mumkin). Jins so‘ralmaydi.
- **Qo‘shilgan rasmlar.** Administrator yuklagan rasm tanlash oynasida chiqadi. Surish navbatiga faqat administrator qo‘shsa kiradi.
- **«Restoran servisi».** 12 mavzusida standart muqovalar qoldi — to‘plamda ular uchun rasm yo‘q. «Tadbirkorlik asoslari»ning 15 mavzusida dizayn muqovalari.
- **Ko‘rsatma joyi.** Telefonda rasmning pastki qismida turadi — matn va tugmalarni yopmaydi.
- **Dizayn javobini kutish.** Qobiq javobni ko‘pi bilan 1,5 s kutadi. Server sekin bo‘lsa, asl dizaynda ochiladi.

**Yangi qismlar:**

- **Kutubxona ma’lumotlari:**
  - `lib/illustrations.ts` — rasm turlari, 23 tayyor rasm, surish navbati, muqova va bo‘lim rasmi tanlash;
  - `lib/server/illustrations.ts` — xavfsiz yuklash (sharp: tekshirish, EXIF/GPS o‘chirish, burish, qirqish, WebP), versiyalar, tarix, administrator amallari;
  - `app/api/illustrations` — API.
- **Talaba tanlovi:**
  - `lib/server/skins.ts`: `PATCH /api/skin` — rasm va ko‘rsatma; `heroBy: manual`; javobda `uid`;
  - `components/skin.tsx`: internetsiz kutish (hisob bo‘yicha), dizayn javobi kelguncha kutish, so‘rovni oldinroq yuborish, kuchsiz qurilma rejimi.
- **Bosh sahifa rasmi** — `components/home-art.tsx`:
  - bosib turib surish (barmoq, sichqoncha, klaviatura), «Keyingi rasm», «Rasm tanlash» oynasi;
  - bir martalik ko‘rsatma (chizilgan strelka);
  - Kabinet → Sozlamalar → «Bosh sahifa rasmi».
- **Administrator** — `components/backoffice/illustration-admin.tsx`: «Rasmlar kutubxonasi».
- **Ikonkalar:**
  - `lib/daftar-icons.ts`, `scripts/daftar-icons.mjs`, `app/daftar-icons.css`, `public/skins/daftar/icons/` (75 SVG);
  - `components/emo.tsx`.
- **Muqovalar va rasmlar:**
  - `components/topic-art.tsx`: kurs bo‘yicha muqova, `srcset`, AVIF, yuklanmasa standart muqova;
  - `public/skins/daftar/`: telefon uchun kichik nusxalar, AVIF (bosh sahifa rasmlari va 15 muqova).
- **Animatsiyalar** — `app/skins.css`:
  - sahifa ochilishi, bosish va hover, ball paneli, bildirishnoma nuqtasi, xabar, oyna;
  - harakatni kamaytirish va kuchsiz qurilmada o‘chadi.

**Topilgan va tuzatilgan xatolar:**

- **Ko‘rsatma yopilmasdi.** Surishdan keyin ham ko‘rsatma qolardi: ikki so‘rov bir-birini bosib ketardi. Endi rasm va ko‘rsatma bitta so‘rovda yuboriladi.
- **Oynalar chap yuqori burchakda ochilardi** — umumiy CSS qoidasi tufayli.
- **Ichma-ich oyna.** «Sinab ko‘rish» oynasi yopilganda yuklash oynasi ham yopilardi.
- **Ortiqcha tugma.** Oldingi versiya yo‘q bo‘lsa ham «Oldingi rasmga qaytish» tugmasi chiqardi.
- **Emoji-rasmlar qolgandi.** «Daftar»da chizilgan emoji-rasmlar (💼 🍽 🤵 🥗 ☕) qolib ketgandi — ikonkaga almashdi.
- **Nom o‘chib ketardi.** Yuklash oynasida administrator yozgan nom fayl o‘qib bo‘linganda fayl nomi bilan almashib qolardi (brauzer sinovi topdi).
- **Sahifa sakrardi (CLS 0,57).** Kompyuterda «Daftar» sahifasi avval asl ko‘rinishda chizilib, keyin «Daftar»ga sakrardi. 06 da ham shunday edi. Tuzatish:
  - qobiq dizayn javobini kutadi;
  - so‘rov hisob so‘rovi bilan bir vaqtda ketadi va `uid` bilan tekshiriladi;
  - ortiqcha `/api/platform?view=academic` so‘rovi ham yo‘qoldi.
  Natijada CLS 0.
- **Muqovalar og‘ir edi.** Telefonda 15 muqova 1,36 MB edi — AVIF bilan 618 KB, LCP 2,94 → 2,20–2,58 s.
- **Takror yozuv.** Kutubxona kartasida «Surishda navbat bilan chiqadi» ikki marta yozilardi.

**Sinovlar:**

- tip tekshiruvi: xatosiz;
- unit va integratsiya (PostgreSQL bilan): 80 fayl, 478 sinov o‘tdi; 11 tasi Firebase emulyatorini talab qiladi va bu muhitda o‘tkazib yuborildi (07 baza qoidalariga tegmagan);
- yangi brauzer sinovlari (demo): 8/8 — telefon (barmoq), sichqoncha va klaviatura, tanlash, Kabinet, ikki qurilma, akkaunt almashishi, internetsiz; harakatni kamaytirish va kuchsiz qurilma; administrator kutubxonasi; 27 mavzu; 10 kenglik (yorug‘ va tungi); profil va 23 rasm;
- demo rejim brauzer to‘plami (yangi ishga tushirilgan server): 165 tadan 161 o‘tdi, 3 tasi emulyator talab qiladi (06 dagi kabi), 1 tasi yiqildi. Sabab — sinovlar tartibi: yangi 8-sinov demo talabani «Neytral» rasmda qoldirgan, 06 sinovi esa navbatda faqat ikki rasm bor deb hisoblagan. Ikkala sinov tuzatildi (8-sinov oxirida rasmni qaytaradi, 06 sinovi boshlang‘ich rasmga bog‘lanmaydi). Shu ikki fayl qayta: 14/14;
- tezlik: yuqorida (06 bilan taqqoslab).

**Ekran rasmlari** (`docs/unistay/screenshots-07/`):

- telefon — 390 px: ko‘rsatma, tanlash oynasi, kurs muqovalari, Kabinet sozlamasi, tungi rejim; 320 px;
- kompyuter — 1366 va 1920 px, tungi rejim, kurs muqovalari, o‘yin maydoni va kutubxona ikonkalari, Kabinet sozlamasi;
- planshet — 768 px;
- administrator — kutubxona (kompyuter va telefon), yuklash va qirqish, sinab ko‘rish;
- taqqoslash uchun asl dizayn.

**Ochiq qolganlar:**

- **Qurilmalar.** Haqiqiy Android, iPhone va Safari’da sinalmadi — faqat Chromium emulyatsiyasida. Animatsiya ravonligi haqiqiy telefonda o‘lchanmagan.
- **Sekin 4G.** LCP 7,4–7,7 s. Sabab — ilovaning 758 KB JS hajmi; 06 da 8,4 s edi. 11-topshiriq (tezlik).
- **Dars sahifasi.** Dars ochilganda matn kech yuklanib CLS 0,15 beradi. Asl dizaynda ham shunday — 08 yoki 11-topshiriq.
- **Administrator o‘zgarishi.** Ochiq turgan talaba sahifasida sahifa yangilanganda ko‘rinadi.
- **«Sinab ko‘rish».** Qirqilmagan rasmni ko‘rsatadi; qirqish saqlashda serverda bajariladi.
- **AVIF.** Bo‘lim rasmlari (5 ta, kichik) uchun AVIF nusxa yo‘q.
- **Firebase rejimi.** Yuklangan rasm avvalgidek RTDB’da saqlanadi. Jonli saytda RTDB o‘chiq, shuning uchun u yerda kutubxona ishlamaydi.
- **06 dan qolganlar:** shriftlarda kirill harflari yo‘q; beqaror sinovlar.

**Ortga qaytarish** — `RASMLAR.md`, 7-bo‘lim:

- modulni yopish yoki `UNISTAY_MODULES=-skins`;
- bitta rasmni oldingi versiyaga qaytarish;
- kod: `git revert`.

**Chiqarish:** dastlab saytga chiqarilmadi. Keyin egasining buyrug‘i bilan chiqarildi (yuqoridagi yozuv). Haqiqiy baza o‘zgartirilmadi.

### 2026-12-19 — 06. Shaxsiy bosh sahifa va Premium dizaynlar kutubxonasi

- Egasining qarorlari:
  - har obunachi o‘ziga yoqqan dizaynni tanlaydi; dizaynga qarab ko‘rinish, yozuvlar va rasmlar o‘zgaradi;
  - mavzu kartalaridagi muqovalar har dizayn uchun alohida — administrator ularni rasmlar muharriridan yuklaydi;
  - taqdimot slaydlari o‘zgarmaydi;
  - bosh sahifa rasmi tasodifiy tanlanadi, talaba bosib yoki surib keyingisiga o‘tadi. Kelajakda talaba sayt kutubxonasidan o‘zi xohlagan rasmni qo‘yadi;
  - administrator xohlasa dizaynlarni Premiumsiz hamma foydalanuvchiga ochadi va foydalanuvchilarga qaysi dizayn ko‘rsatilishini o‘zi hal qiladi.
- Standart qarorlar (savol berilmadi, kerak bo‘lsa o‘zgartiriladi):
  - modul sukut bo‘yicha yopiq: «Yopiq», «Sinov guruhlari», «Hammaga»;
  - o‘qituvchi va administrator dizaynni faqat ko‘rib chiqadi (rasmlarni tayyorlash uchun), saqlamaydi;
  - tanlov obuna davriga bog‘lanadi (`since`): uzluksiz uzaytirilsa saqlanadi, uzilishdan keyin talaba o‘zi qayta yoqadi;
  - 768 px va 1099 px oralig‘ida bosh sahifa bitta ustunda (ikki ustun tor bo‘lib qolardi);
  - administratorning standart dizayni o‘zgartirib saqlanganda hammaga ko‘rsatiladi, oldingi tanlovlar ustidan. Keyin foydalanuvchi o‘zi boshqasini tanlashi yoki asl dizaynga qaytishi mumkin — 06 talabiga ko‘ra «Asl dizaynga qaytish» har doim ochiq. Majburiy (tanlab bo‘lmaydigan) dizayn qilinmadi;
  - standart dizayn o‘qituvchi va administratorga qo‘llanmaydi (ularning bosh sahifasi boshqacha); «Hamma foydalanuvchilar» tanlanganda ular ham o‘zi tanlab saqlay oladi.
- Yangi qismlar:
  - `lib/skins.ts` — dizaynlar reyestri (versiya 1): `asl` (bepul, sukut) va `daftar` (Premium); ranglar, shriftlar, bosh rasmlar, 15 muqova, bo‘lim rasmlari;
  - `lib/server/skins.ts` va `/api/skin` — tanlov, obuna davri, modul holati; `skins` moduli (`lib/unistay/modules.ts`, o‘chiq);
  - `lib/server/premium.ts`: `premiumPeriod` — tasdiqlangan obuna davri (xodimga Premium yo‘q);
  - `components/skin.tsx` — dizayn holati: akkaunt almashganda darhol tozalanadi; sahifaga qaytganda, tarmoq tiklanganda, obuna o‘zgarganda va muddat tugaganda qayta so‘raladi;
  - `components/skin-settings.tsx` — Kabinet → «Dizaynlar», ko‘rib chiqish paneli, `#dizaynlar` sahifasi;
  - `components/daftar-home.tsx` — «Daftar» bosh sahifasi va kompyuterdagi yuqori menyu;
  - `app/skins.css` — faqat `[data-skin="daftar"]` ichida; shriftlar shu dizayn yoqilganda yuklanadi;
  - `components/topic-art.tsx` — dizayn muqovasi;
  - `components/backoffice/skin-admin.tsx` — administrator: modul holati, kim foydalanadi (Premium yoki hamma), standart dizayn va «Daftar»ni ko‘rib chiqish;
  - `site-images.tsx` — «Dizayn: Daftar» guruhi (29 ta rasm);
  - `public/skins/daftar/` — egasi yuborgan to‘plamdagi rasmlar (WebP, telefon uchun 560 px nusxalar), shriftlar (WOFF2) va ularning litsenziyalari (SIL OFL 1.1); `public/skins/asl/preview.webp`.
- Ko‘zdan kechirishda topilgan va tuzatilgan xatolar:
  - rasm bosilganda va surilganda bir emas, ikki qadam o‘tardi;
  - asl dizaynga qaytganda tanlangan rasm unutilardi;
  - Premium kartasi «Daftar» ranglarini olmasdi (CSS ustuvorligi);
  - 768 px da rasm va sarlavha siqilib qolardi;
  - telefon uchun kichik rasmlarning shaffof qismi qora edi;
  - administrator blokidagi radio tugmalar matn ustida turardi (panelning umumiy `label` qoidasi);
  - to‘liq brauzer to‘plamida 4 ta arena sinovi yiqildi. Sabab: dizayn holati yuklanganda butun qobiq qayta chizilardi, arenadagi eski havola (`?arena=#/room/…`) effekti ikkinchi marta ishlab, talabani arena bosh sahifasiga qaytarardi. Endi qobiq, bosh sahifa va mavzu kartalari faqat ko‘rsatiladigan dizayn almashganda qayta chiziladi (`useShownSkin`). Shundan keyin 4 sinov ham o‘tdi.
- Sinovlar:
  - tip tekshiruvi: xatosiz;
  - unit va integratsiya (mahalliy PostgreSQL 16): 81 fayl, 79 tasi o‘tdi (461 test); 2 fayl (11 test) faqat Firebase emulyatorida; shundan yangi: unit 7, PostgreSQL integratsiya 1;
  - yangi brauzer sinovlari (demo): 6/6 — modul yopiq, obunachi, muddat va ikki qurilma, o‘lchamlar, administrator (sinov guruhi va rasmlar), administrator (Premiumsiz hammaga va standart dizayn);
  - demo rejim brauzer to‘plami (yangi ishga tushirilgan server):
    - birinchi o‘tkazishda 4 ta arena sinovi yiqildi (yuqorida). Tuzatilgach: 156 tadan 153 o‘tdi, 3 tasi faqat Firebase emulyatorida, yiqilgan yo‘q;
    - «Hamma foydalanuvchilar» va «Standart dizayn» qo‘shilgach: 157 tadan 153 o‘tdi, 3 tasi faqat emulyatorda, 1 tasi yiqildi — oldindan ma’lum beqaror `exam.spec.ts:184` (pastda). Dizayn sinovlari alohida yana 6/6;
  - mustaqil rejim brauzer sinovi: 4/4 (ishlab chiqarish yig‘ilmasi). `/api/skin` va `#dizaynlar` modul yopiqligida tekshiriladi;
  - GitHub CI (`d36174f`): `sinovlar` va `standalone` yashil, `standalone` ishiga dizayn PostgreSQL sinovi qo‘shildi. `verify` ikki urinishda ham yiqildi, har safar boshqa sinovda, ikkalasi ham vaqtga sezgir:
    - 1-urinish: `exam.spec.ts:184` — to‘lovlar ro‘yxati yangilanganda chek oynasi yopilib qoladi; 14-dekabrdan beri ma’lum;
    - 2-urinish: `platform.spec.ts:361` — sekin mashinada kirish formasidagi parol maydoni bo‘shab qoladi (ism saqlanadi). Mahalliy to‘liq to‘plamda 3 marta, alohida 5 marta o‘tdi.
  - GitHub CI (`77b5f45`, administrator sozlamalari): `sinovlar` va `standalone` yashil. `verify`:
    - 1-urinish: `news.spec.ts:183` va `:230` — sinov «10 daqiqadan keyin» jonli test yaratadi; CI Toshkent vaqti bilan 23:52 da ishladi, o‘yin ertangi kunga o‘tdi va «bugun» yozuvi chiqmadi. Mahalliy o‘tadi;
    - 2-urinish (Toshkentda yarim tundan keyin): 154 tadan 153 o‘tdi, yana `exam.spec.ts:184`. Yangi ishga tushirilgan serverda `exam.spec.ts` to‘liq 4/4 o‘tdi — u faqat uzun to‘plam ichida, demo holati to‘planganda yiqiladi.
- Ekran rasmlari (`docs/unistay/screenshots-06/`): «Daftar» kompyuterda (yorug‘ va tungi), planshetda (768), telefonda (390 yorug‘ va tungi, 320), 200% kattalashtirishda; «Dizaynlar» sozlamasi; administrator bloki; taqqoslash uchun asl dizayn.
- Ochiq qolganlar:
  - talaba bosh sahifa rasmini kutubxonadan o‘zi tanlab qo‘yishi — keyingi qadam;
  - shriftlarda kirill harflari yo‘q — rus tilida tizim shrifti chiqadi. `ʻ` (U+02BB) belgisi ham yo‘q, sayt matnlari `‘` ishlatadi;
  - ruchka rangi (sana, belgilar) yorug‘ fonda ~2,95:1 — faqat bezak va katta yozuvda;
  - «Dizaynlar» bo‘limida ikkala dizaynning kichik rasmi asl dizaynda ham yuklanadi (bo‘lim faqat obunachi va xodimga ko‘rinadi);
  - muddat tugash taymeri brauzerda alohida sinalmagan;
  - arenadagi eski havola effekti (`components/games.tsx`) qo‘shimcha qayta chizishga sezgir — 09-topshiriqda (Arena) tuzatiladi;
  - beqaror sinovlar CI’ni qizil qiladi, 06 dan oldin ham bo‘lgan:
    - `exam.spec.ts:184` — chek oynasi: to‘lovlar ro‘yxati qayta chizilganda oyna yopiladi;
    - `platform.spec.ts:361` — kirish formasi: parol maydoni bo‘shab qoladi.
    Ikkalasida ham sabab sahifaning o‘zida (ro‘yxat yoki forma qayta chiziladi), sinovda emas. `news.spec.ts:183` va `:230` esa Toshkent vaqti bilan 23:45 dan keyin yiqiladi (sinov soatga bog‘liq). Alohida qadamda tuzatish kerak;
  - `tender-dijkstra` tarmog‘idagi dizayn ishlatilmadi.
- Ortga qaytarish:
  - darhol: administrator «Matnlar va rasmlar» → «Dizaynlar» → «Yopiq»; yoki `UNISTAY_MODULES=-skins` (Vercel yoki `.env`). Hamma asl dizaynni ko‘radi, talabalar tanlovi o‘chmaydi;
  - kod: 06 commitini `git revert` qilish. Bazada faqat `site/skinChoice` va `site/skinConfig` yozuvlari qoladi, ular boshqa joyda o‘qilmaydi.
- Egasining «saytga chiqar» buyrug‘i bilan 05–06 jonli saytga chiqarildi (`bbd7e34`).
  - Chiqarishdan oldin: production tarmog‘ida yangi commit yo‘q (`a1fd816` ishchi tarmoqning ajdodi). CI: `Sinovlar` yashil. `standalone` yashil. `verify` 06 commitlarida beqaror sinovlar tufayli qizil (yuqorida). Vercel sinov deploymenti muvaffaqiyatli. Demo brauzer to‘plami yangi ishga tushirilgan serverda: 157 tadan 153 o‘tdi, 3 tasi faqat Firebase emulyatorida. 1 tasi — oldindan ma’lum beqaror `exam.spec.ts:184` (chek oynasi) — yiqildi. Yana yangi serverda `exam.spec.ts` alohida: 4/4 o‘tdi.
  - Chiqarishdan keyin: yangi Vercel deployment (19:55:53 UTC da boshlandi, 19:57:13 UTC da muvaffaqiyatli). Jonli sahifa shu deployment raqamini ko‘rsatadi. Bosh sahifa asl dizaynda, «Texnik ishlar» xabari bilan ochiladi, brauzerda xato yo‘q. Katalog: 2 kurs, 27 dars. `/api/status` → `{"db":"down"}`. `/api/skin` mehmonga 401 qaytaradi. «Daftar» rasmlari beriladi.
  - Production tarmog‘idagi CI (`bbd7e34`): `verify`, `standalone` va `Sinovlar` — uchalasi yashil.
  - Server sotib olinmadi, DNS o‘zgartirilmadi.

### 2026-12-19 — 05. Eski akkauntlar va ballarni birlashtirish

- Egasining ko‘rsatmasi: Firebase hali ochilmagan, shuning uchun hammasi sun’iy eksportda. Haqiqiy eksport kelganda shifrlangan holda saqlanadi.
- Standart qarorlar (savol berilmadi, kerak bo‘lsa o‘zgartiriladi):
  - asl eksport zaxira kaliti (`UNISTAY_BACKUP_PUBLIC_KEY`) bilan shifrlanadi, alohida kalit yo‘q;
  - bekor qilishda import yaratgan hisob faqat undan keyin faollik bo‘lmasa o‘chadi;
  - boshqa partiyada yozilib, keyin o‘zgargan hisobni faqat o‘tkazib yuborish mumkin. Qayta yozish uchun eski partiya bekor qilinadi;
  - o‘qish jarayoni (`prog`, `reading`, `enrollments`, `progress`) yangi tizimga yozilmaydi, oraliq jadvalda qoladi.
- Yangi qismlar:
  - `db/migrations/0004_legacy_import.sql`: reyestr, partiyalar, oraliq jadvallar, qarorlar, yozuvlar daftari, eski hisob va ballar;
  - `lib/server/unistay/legacy-map.ts` — sof funksiyalar: manbalarga ajratish, ballar, bog‘lash;
  - `lib/server/unistay/legacy-import.ts` — yuklash, qaror, sinov, tasdiq, davom etish, bekor qilish, solishtirish;
  - `/api/legacy-import`, «Import» sahifasi va profilda «Eski platformadagi tarix» (`legacy-import` moduli, o‘chiq);
  - `scripts/unistay-legacy-sample.mjs` (sun’iy eksport), `scripts/unistay-import-open.mjs` (asl faylni olish va ochish);
  - `UZCLOUD.md`, 10-bo‘lim: import yo‘riqnomasi.
- Ko‘zdan kechirishda topilgan va tuzatilgan xatolar:
  - import qatoridagi maydon va tugma ustma-ust tushardi (umumiy `.profile-card form` qoidasi), telefonda «Yangi hisob» tugmasi kartadan chiqardi. Endi brauzer sinovi buni tekshiradi;
  - Docker obrazida `unistay-import-open.mjs` yo‘q edi — qo‘shildi;
  - «Zaxiralar» va «Import» sarlavhalari boshqa sahifalardagidek qilindi.
- Qabul sinovlari (sun’iy ma’lumot) — hammasi o‘tdi:
  - bir faylni ikki marta yuklash;
  - uzilishdan keyin davom etish;
  - bekor qilish;
  - ismdoshlar aralashmasligi;
  - guruh kesimida hisoblar, ball va fayl nazorat summasi.
- Sinovlar:
  - tip tekshiruvi: xatosiz;
  - unit va integratsiya (mahalliy PostgreSQL 16): 79 fayl, 453 test o‘tdi; 2 fayl (11 test) faqat Firebase emulyatorida;
  - shundan yangi: unit 14, PostgreSQL integratsiya 15 (PostgreSQL jami 48/48);
  - mustaqil rejim brauzer qabul sinovi (ishlab chiqarish yig‘ilmasi): 4/4 — 02, 03, 04 va yangi 05;
  - demo rejim brauzer to‘plami (yangi ishga tushirilgan server): 151 tadan 147 o‘tdi, 3 tasi faqat Firebase emulyatorida. 1 tasi yiqildi — oldindan ma’lum beqaror sinov `exam.spec.ts:184` (Premium cheki oynasi; 03-topshiriqda va 14-dekabrda ham yiqilgan). U alohida qayta ishga tushirilganda o‘tdi; 05 o‘zgarishlari bu sahifaga tegmaydi.
- GitHub CI: `standalone` ishiga import integratsiya sinovi qo‘shildi. `75227b7` da hamma ishlar yashil: `sinovlar`, `standalone`, `verify`.
- Ochiq qolganlar:
  - haqiqiy Firebase eksporti — RTDB o‘chirilgan. Haqiqiy import — egasining tasdig‘i bilan;
  - Docker buyruqlari haqiqiy serverda tekshirilmagan;
  - katta hajm o‘lchanmagan: eksport serverda xotirada ochiladi (yoyilgan holda 480 MB gacha);
  - uzilishdan keyin davom etish integratsiyada sinalgan, brauzerda emas.
- Saytga hech narsa chiqarilmadi.

### 2026-12-19 — 04. Uzilish, zaxira va tiklash

- Standart qarorlar (savol berilmadi, kerak bo‘lsa o‘zgartiriladi):
  - zaxira kaliti — X25519 juftligi: ochiq kalit serverda, yopiq kalit egasida oflayn, ikki nusxada;
  - ikkinchi nusxa — o‘sha serverdagi boshqa disk (`UNISTAY_BACKUP_COPY_PATH`). Serverdan tashqari ombor sotib olishni talab qiladi;
  - ogohlantirish — audit jurnali, «Zaxiralar» sahifasi, `/api/health`; pochta yoqilsa `UNISTAY_BACKUP_ALERT_TO` ga xat.
- Yangi qismlar:
  - `lib/server/db-health.ts`, `lib/server/quota.ts`, `lib/server/repository.ts`: vaqt chegarasi, uzgich, xavfsiz qayta urinish, `RESULT_UNKNOWN`;
  - `lib/outcome.ts`, `lib/answer-draft.ts`, `components/save-status.tsx`: javob qurilmada, saqlash holati, noma’lum to‘lov;
  - eski zaxira (`lib/server/backup.ts`, `scripts/backup-restore.mjs`): manbalar bo‘yicha holat, maxfiy maydonlarsiz eksport, qisman nusxalar alohida;
  - `db/migrations/0003_backups.sql`, `scripts/unistay-backup.mjs` (`keygen`, `run`, `check`, `restore`, `drill`), ishchida kunlik zaxira va ogohlantirish;
  - `/api/backups` va «Zaxiralar» sahifasi (`backups` moduli, o‘chiq), `/api/health` da `backup` maydoni;
  - `UZCLOUD.md`, 7-bo‘lim: zaxira va tiklash yo‘riqnomasi.
- Topilgan va tuzatilgan xato: bir soniyada ikki zaxira bo‘lsa, ikkinchisi birinchisining ustidan yozardi.
- Qabul sinovlari:
  - Google uzilishi — brauzerda 5/5 (demo rejim) va unit 15/15;
  - 4,5 MB dan katta eksport — unit (6 MB);
  - buzilgan arxiv — integratsiya;
  - bo‘sh sinov bazasiga tiklash — fayllar, hisoblar, ballar va bog‘lanishlar mos; 210 qator va 4 fayl 0,4 s da tiklandi (solishtirish bilan 427 ms).
- Sinovlar:
  - tip tekshiruvi: xatosiz;
  - unit va integratsiya (mahalliy PostgreSQL 16): 77 fayl, 424 test o‘tdi; 2 fayl faqat Firebase emulyatorida;
  - PostgreSQL integratsiya: 33/33 (yangi 14 ta: zaxira 8, «Zaxiralar» 6);
  - mustaqil rejim brauzer qabul sinovi (ishlab chiqarish yig‘ilmasi): 3/3 — 02, 03 va yangi 04;
  - demo rejim brauzer to‘plami (yangi ishga tushirilgan server): 151 tadan 148 o‘tdi, 3 tasi faqat Firebase emulyatorida ishlaydi (yangi 5 ta uzilish sinovi bilan); yiqilgan va beqaror sinov yo‘q.
- GitHub CI: `standalone` ishiga «Zaxiralar» integratsiya sinovi qo‘shildi. Qabul sinovida server qayta ishga tushirilishi barqarorlashtirildi (CI’da bir marta `ERR_CONNECTION_REFUSED` bo‘lgan edi).
- Ochiq qolganlar:
  - zaxiraning boshqa diskdagi yoki serverdan tashqaridagi nusxasi — sotib olish qarori;
  - pochta xizmati — egasining tasdig‘i kerak (zaxira ogohlantirishi ham shunga bog‘liq);
  - Docker buyruqlari va tiklash vaqti haqiqiy serverda tekshirilmagan;
  - mustaqil rejimda PostgreSQL yozuvi hali `RESULT_UNKNOWN` qaytarmaydi; to‘lov moduli u yerda yopiq;
  - brauzerdagi uzilish sinovi demo rejimda (fayl ombori) qilingan. Firestore uzgichi va cheklangan katalog unit sinovda tekshirilgan;
  - ko‘chirish eksportida parol xeshlari yo‘q, shuning uchun 05-topshiriqda talabalar parolni qayta o‘rnatadi.
- Egasining «saytga chiqar» buyrug‘i bilan 01–04 jonli saytga chiqarildi (`a1fd816`). Chiqarishdan oldin: production tarmog‘ida yangi commit yo‘q, CI yashil, brauzer to‘plami yangi serverda o‘tdi. Chiqarishdan keyin: yangi Vercel deployment muvaffaqiyatli; bosh sahifa «Texnik ishlar» xabari bilan ochiladi, katalog (2 kurs, 27 dars) beriladi, `/api/status` → `{"db":"down"}`. Server sotib olinmadi, DNS o‘zgartirilmadi.

### 2026-12-19 — 03. Akkauntlar va talaba maxfiyligi

- Egasining qarorlari: xodimga autentifikator ilova bilan 2FA; parolni e-pochta orqali o‘zi tiklaydi; reytingda ko‘rinadi, o‘zi yashira oladi; o‘chirishda shaxsiy ma’lumot o‘chadi, baho ismsiz qoladi.
- Yangi qismlar:
  - `db/migrations/0002_accounts.sql`: e-pochta, seans qurilmasi, guruh xodimlari, bir martalik havolalar, 2FA, tuzatishlar, o‘chirish so‘rovlari;
  - `lib/unistay/permissions.ts` va `docs/unistay/ROLES.md`: rol va amal jadvali;
  - `lib/server/unistay/`: `access.ts` (qamrov), `mfa.ts` va `totp.ts`, `account-links.ts`, `mail.ts`, `accounts.ts`, `private-files.ts`, `file-check.ts`, `redact.ts`, `secret-box.ts`;
  - API: `/api/auth/mfa`, `/api/auth/sessions`, `/api/auth/password`, `/api/auth/link`, `/api/auth/forgot`, `/api/account`, `/api/accounts`, `/api/files`;
  - interfeys: kirishda 2FA qadami va «Parolni unutdingizmi?», havola sahifasi, profilda xavfsizlik kartalari, xodim uchun «Hisoblar»;
  - `unistay-user.mjs`: `--assign-group`, `--unassign-group`, `--reset-mfa`.
- Yangi modullar: `account` va `accounts` yoqilgan; `files` o‘chiq. `UNISTAY_MODULES` bilan kodni o‘zgartirmasdan yoqish va qaytarish.
- `/api/health` dagi fayl tizimi ogohlantirishi tuzatildi (yig‘ilma butun loyihani o‘z ichiga olmaydi).
- Sinovlar:
  - tip tekshiruvi: xatosiz;
  - unit va integratsiya (mahalliy PostgreSQL 16): 72 fayl, 388 test o‘tdi; 2 fayl faqat Firebase emulyatorida;
  - PostgreSQL integratsiya: 19/19 (yangi 10 ta: qamrov, havolalar, 2FA, pochta, tuzatish, o‘chirish, so‘rovlar chegarasi);
  - mustaqil rejim brauzer qabul sinovi (ishlab chiqarish yig‘ilmasi): 2/2 — 02 va yangi 03 (A va B);
  - demo rejim brauzer to‘plami (yangi ishga tushirilgan server): 146 tadan 143 o‘tdi, 3 tasi faqat Firebase emulyatorida ishlaydi; yiqilgan va beqaror sinov yo‘q (oldin beqaror bo‘lgan chiqish sinovi ham o‘tdi).
- GitHub CI: `standalone` ishiga yangi integratsiya sinovi qo‘shildi; qabul sinovi 03 ni ham o‘z ichiga oladi.
- Ochiq qolganlar:
  - haqiqiy pochta xizmati — egasining tasdig‘i kerak (talabaning e-pochtasi tashqi xizmatga ketadi);
  - sinovlardagi haqiqiy ism: 23 fayl, eski administrator kirishi ham ismga bog‘liq — alohida qadamda;
  - buyurtmalar (14), mentor biriktirish (18), hamkor va moderator (20–21), ball tuzatishi (05/12);
  - Docker obrazi va HTTPS haqiqiy serverda tekshirilmagan;
  - chiqishdagi sinov (`course-access.spec.ts:197`) bu safar o‘tdi, lekin avvalgi beqarorlik sababi aniqlanmagan — kuzatiladi.
  - CI’da `exam.spec.ts:184` (Premium cheki oynasi) yiqildi. Bu oldindan bor beqarorlik: 14-dekabrda `8dc6ff0` da ham yiqilgan. Ehtimoliy sabab — yopiq oynada yaratilgan «lazy» rasm. `loading="lazy"` olib tashlandi, mahalliy o‘tdi; CI natijasi kuzatiladi.
- Saytga hech narsa chiqarilmadi. Server sotib olinmadi, DNS o‘zgartirilmadi.

### 2026-12-17 — 02. UZCLOUD uchun mustaqil asos

- Next.js ilovasi saqlandi. `UNISTAY_BACKEND=postgres` bo‘lsa, ilova o‘z PostgreSQL bazasi bilan ishlaydi. Firebase faqat eski rejimda qoladi.
- Yangi qismlar:
  - `studyquest/db/migrations/0001_core.sql` va `scripts/unistay-migrate.mjs`;
  - `lib/server/unistay/`: baza, sessiyalar, parol, audit, fayllar, navbat, to‘lov/AI interfeyslari, sog‘lik;
  - `lib/unistay/modules.ts`: modullar ro‘yxati. Yoqilgan: kirish, kurslar, testlar. Qolganlari yopiq;
  - `scripts/unistay-user.mjs` (foydalanuvchi yaratish), `scripts/unistay-worker.mjs` (navbat);
  - `deploy/uzcloud/`: Dockerfile, `compose.yaml`, Caddyfile, `.env.example`, bazadagi rollar skripti;
  - `docs/unistay/UZCLOUD.md`: o‘rnatish, HTTPS, qayta ishga tushirish, zaxira.
- Redis qo‘shilmadi: o‘lchangan ehtiyoj yo‘q.
- Sayt siyosati (texnik ishlar rejimi) mustaqil rejimda Firebase’ga so‘rov yubormaydi, hatto `FIREBASE_DATABASE_URL` qo‘yilgan bo‘lsa ham. Buni sinov tekshiradi.
- Sinovlar:
  - tip tekshiruvi: xatosiz;
  - unit va integratsiya (mahalliy PostgreSQL 16 bilan): 70 fayl, 364 test o‘tdi; 2 fayl faqat Firebase emulyatorida ishlaydi;
  - integratsiya 9/9 — toza klasterda, CI’dagi rollar skripti bilan ham;
  - mustaqil rejim brauzer qabul sinovi (ishlab chiqarish yig‘ilmasi, server qayta ishga tushiriladi): 1/1;
  - demo rejim brauzer to‘plami (yangi ishga tushirilgan server): 146 tadan 143 o‘tdi, 3 tasi faqat Firebase emulyatorida ishlaydi; yiqilgan sinov yo‘q;
  - `docker compose config`: to‘g‘ri; maxfiy qiymat yo‘q bo‘lsa xato beradi.
- GitHub CI’ga `standalone` ishi qo‘shildi: PostgreSQL xizmati, integratsiya sinovi, yig‘ish, brauzer qabul sinovi, compose tekshiruvi.
- Ma’lum cheklovlar (`UZCLOUD.md`, 9-bo‘lim):
  - eski taqdimot ichidagi test ballari mustaqil rejimda saqlanmaydi;
  - «Mavzular holati» hali yoqilmagan;
  - ba’zi ixtiyoriy oynalar yopiq modullardan `404` oladi;
  - Firebase kutubxonasi brauzer to‘plamida hali bor, lekin ishga tushmaydi;
  - login urinishlari cheklovi bitta nusxa xotirasida.
- Saytga hech narsa chiqarilmadi. Server sotib olinmadi, DNS o‘zgartirilmadi.

### 2026-12-17 — 01. Audit

- Mahalliy, masofaviy va jonli versiyalar ajratildi: uchalasi `8dc6ff0`.
- 8759640 → 8dc6ff0: 19 commit. 12 ta avvalgi ish dalil bilan qayd etildi.
- Birlashtirilmagan tarmoqlar topildi: `tender-dijkstra` (dizayn) va `dazzling-dijkstra` (davom etish kartasi, qidiruv). Avtomatik birlashtirilmadi.
- GitHub «Sinovlar» tuzatildi: `_reyting-manba` manbalari `rt-engine.js` ga moslandi, HTML’dagi versiya `0fe28d4a30`.
- Taqdimot (UniStay, 9-sahifa) tuzatildi: «60% dan yuqori» → «60% va undan ko‘p».
- Sinovlar:
  - unit: 68 fayl o‘tdi;
  - baza qoidalari va jonli test emulyatorda: 11/11;
  - eski HTML darslar: 28/28 (`kirish-va-panel` olib tashlangan chatga moslandi);
  - brauzer: 146 tadan 142 o‘tdi, 3 tasi emulyator bilan alohida o‘tdi (3/3), 1 tasi beqaror (qayta uch marta o‘tdi).
- Dastlabki ekran tasvirlari: `docs/unistay/baseline/`. Demo hisoblar, 390 va 1440 px.
- Saytga hech narsa chiqarilmadi.

### Keyingi qadam

- Egasining tasdig‘i kerak: UZCLOUD tarifini tekshirish va sotib olish, keyin DNS.
- Egasining tasdig‘i kerak: e-pochta xizmatini tanlash va ulash.
- Egasining tasdig‘i kerak: zaxiraning ikkinchi nusxasi uchun qo‘shimcha disk yoki serverdan tashqari ombor.
- Egasining so‘rovi (navbatda): qo‘lda chek yuborish olib tashlanadi — to‘lov tasdiqlangach kurs yoki obuna avtomatik ochiladi. Buning uchun Click yoki Payme ulanadi (15-topshiriq): egasining merchant hisobi va tasdig‘i kerak.
- Egasining tasdig‘i kerak: haqiqiy eksport bilan import. Firebase ochilgach yoki eski «Zaxira» fayli topilsa — avval sinov bazasida (`UZCLOUD.md`, 10-bo‘lim).
- Egasining qarori: «Daftar»ni sinov guruhiga ochish (administrator «Matnlar va rasmlar» bo‘limida). Jonli saytda baza ishlagandan keyin mumkin.
- 08 va 09 jonli saytda (2026-12-21). Keyingi chiqarish ham faqat egasining «saytga chiqar» buyrug‘i bilan. 10 — faqat egasining buyrug‘i bilan.
- Navbatda (alohida qadam): beqaror `exam.spec.ts` Premium sinovi (administrator chek oynasida rasm chiqmaydi) — CI’da vaqti-vaqti bilan yiqiladi, mahalliy to‘plamda o‘tadi.
- Egasining qarori: Arena’ni sinov guruhiga yoki hammaga ochish (administrator «Dars bo‘limlari»da). Jonli saytda baza ishlagandan keyin (yoki UZCLOUD’da) mumkin.
- Egasi tayyorlashi kerak: restoran kursining 12 ta «Daftar» muqovasi (`RASMLAR.md`, 8-bo‘lim).
- Egasining qarori: «Savol berish», «Davom etish» va «Xatolarim daftari»ni sinov guruhiga yoki hammaga ochish (administrator «Dars bo‘limlari»da). Jonli saytda baza ishlagandan keyin mumkin.
