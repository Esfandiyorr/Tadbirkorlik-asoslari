# UniStay — ish holati

Har bosqichdan keyin yangilanadi. Holatlar:

- **sinovdan o‘tdi**;
- **kod bor, tekshirilmagan**;
- **qisman**;
- **yo‘q**;
- **rejada**.

Batafsil dalillar `AUDIT.md` da. UZCLOUD serverini o‘rnatish va qayta ishga tushirish — `UZCLOUD.md` da.

Oxirgi yangilanish: 2026-12-19, 03-topshiriq.

## Joriy holat

- **Jonli sayt:** www.tadbirkorlik-asoslari.uz, kod `8dc6ff0`.
  - Firebase RTDB o‘chirilgan (423), shuning uchun kirish, ball va buyurtmalar jonli saytda ishlamaydi.
  - Sayt buni to‘g‘ri ko‘rsatadi: `/api/status` → `{"db":"down"}`.
- **Ishchi tarmoq:** `ccr-a3ebe7bf-3dsoqf`.
- **Saytga chiqarilgan yangi ish:** yo‘q. Saytga chiqarish faqat egasining «saytga chiqar» buyrug‘i bilan.
- **Mustaqil (UZCLOUD) rejim:** kod bor, mahalliy sinovdan o‘tdi. Server sotib olinmagan, DNS o‘zgartirilmagan.
- **Akkauntlar va maxfiylik (03):** mustaqil rejimda; qabul sinovi mahalliy o‘tdi. E-pochta xizmati ulanmagan (egasining tasdig‘i kerak).

## Topshiriqlar

| # | Topshiriq | Holat | Izoh |
|---|---|---|---|
| 01 | Mavjud kod va mahsulot auditi | **bajarildi** | `AUDIT.md`, dastlabki rasmlar `baseline/`, CI tuzatishi |
| 02 | UZCLOUD uchun mustaqil asos | **qisman** | Qabul sinovi mahalliy o‘tdi (pastda). Docker obrazi va HTTPS haqiqiy serverda tekshirilmagan. Tarif tekshirilmagan |
| 03 | Akkauntlar va talaba maxfiyligi | **qisman** | Mustaqil rejimda qabul sinovi mahalliy o‘tdi (A va B, pastda). Haqiqiy serverda tekshirilmagan. E-pochta xizmati ulanmagan. Sinovlardagi haqiqiy ism (23 fayl) — alohida qadam |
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

## Jurnal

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
- Keyingi topshiriq: 04 — uzilish, zaxira va tiklash.
