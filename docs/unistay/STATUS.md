# UniStay — ish holati

Har bosqichdan keyin yangilanadi. Holatlar:

- **sinovdan o‘tdi**;
- **kod bor, tekshirilmagan**;
- **qisman**;
- **yo‘q**;
- **rejada**.

Batafsil dalillar `AUDIT.md` da. UZCLOUD serverini o‘rnatish va qayta ishga tushirish — `UZCLOUD.md` da.

Oxirgi yangilanish: 2026-12-17, 02-topshiriq.

## Joriy holat

- **Jonli sayt:** www.tadbirkorlik-asoslari.uz, kod `8dc6ff0`.
  - Firebase RTDB o‘chirilgan (423), shuning uchun kirish, ball va buyurtmalar jonli saytda ishlamaydi.
  - Sayt buni to‘g‘ri ko‘rsatadi: `/api/status` → `{"db":"down"}`.
- **Ishchi tarmoq:** `ccr-a3ebe7bf-3dsoqf`.
- **Saytga chiqarilgan yangi ish:** yo‘q. Saytga chiqarish faqat egasining «saytga chiqar» buyrug‘i bilan.
- **Mustaqil (UZCLOUD) rejim:** kod bor, mahalliy sinovdan o‘tdi. Server sotib olinmagan, DNS o‘zgartirilmagan.

## Topshiriqlar

| # | Topshiriq | Holat | Izoh |
|---|---|---|---|
| 01 | Mavjud kod va mahsulot auditi | **bajarildi** | `AUDIT.md`, dastlabki rasmlar `baseline/`, CI tuzatishi |
| 02 | UZCLOUD uchun mustaqil asos | **qisman** | Qabul sinovi mahalliy o‘tdi (pastda). Docker obrazi va HTTPS haqiqiy serverda tekshirilmagan. Tarif tekshirilmagan |
| 03 | Akkauntlar va talaba maxfiyligi | qisman | Yopiq ro‘yxat va baza qoidalari bor (emulyatorda 8/8). Sinovlardagi haqiqiy ism sun’iyga almashtirilishi kerak. Chiqishdagi beqaror sinov tekshiriladi |
| 04 | Uzilish, zaxira va tiklash | qisman | Tez rad etish jonli saytda ishlaydi. Kunlik zaxira kodi bor. Tiklash mashqi yo‘q |
| 05 | Eski akkauntlar va ballarni birlashtirish | yo‘q | Avval sun’iy eksportda |
| 06 | Ko‘zni charchatmaydigan interfeys | rejada | `tender-dijkstra` tarmog‘ida tayyor dizayn bor (4 ta to‘qnashuv) — qaror kerak |
| 07 | Animatsiya, ikonka, 27 muqova | qisman | Uchalasi kodda bor. Yangi dizaynga moslash 06 dan keyin |
| 08 | Dars, imtihon va aloqa | qisman | Imtihon: 60% va undan ko‘p (qaror). Chat olib tashlangan, «Adminga xabar» bor |
| 09 | Arena faqat ta’lim uchun | rejada | Qaror: bitta «Jonli test» + turlar (klassik, Jamoaviy poyga, Brendni top). Qolgan o‘yinlar yopiladi, natijalar saqlanadi |
| 10 | Bugungi ishlar va kutubxona | qisman | To‘lov, buyurtma va zaxira xatosi yo‘q |
| 11 | Tezlik va birinchi pilot | qisman | Kesh sarlavhalari jonli saytda bor; o‘lchov yo‘q |
| 12 | Talabaning shaxsiy kabineti | qisman | Ball va progress bor; muddatlar va tavsiyalar yo‘q |
| 13 | Bitta aqlli qidiruv | yo‘q | `dazzling-dijkstra` tarmog‘ida bo‘lim qidiruvi bor |
| 14 | Professional xizmatlar | qisman | «Sun’iy intellekt yordamida» degan va’da olib tashlanishi kerak |
| 15 | Click, Payme, daromad | yo‘q | Hozir qo‘lda chek. To‘lov uchun butun akkauntni yopish olib tashlanishi kerak |
| 16 | O‘qituvchi kurs yaratadi va sotadi | qisman | Muharrir bor, sotuv yo‘q |
| 17 | Grant AI | yo‘q | |
| 18 | Mentorlik va bron | yo‘q | |
| 19 | Yutuqlar pasporti va CV | yo‘q | |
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

## Jurnal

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
- Keyingi topshiriq: 03 — akkauntlar va talaba maxfiyligi (mustaqil rejimda).
