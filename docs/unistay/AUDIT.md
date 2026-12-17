# UniStay — mavjud kod va mahsulot auditi (01-topshiriq)

Sana: 2026-12-17. Tekshirilgan kod: `8dc6ff0` (+ shu auditdagi CI tuzatishi).

Bu hujjat nima ishlashini dalil bilan ko‘rsatadi. Maqsad — eski nusxa ustida qayta qurmaslik.
Har bandning holati to‘rttadan biri:

- **sinovdan o‘tdi** — shu auditda avtomatik sinov yoki jonli tekshiruv bajarildi va o‘tdi;
- **kod bor, tekshirilmagan** — kod bor, lekin shu auditda sinab ko‘rilmadi;
- **qisman** — bir qismi ishlaydi yoki sinalgan, qolgani yo‘q;
- **yo‘q** — kodda yo‘q.

---

## 1. Qisqa xulosa

1. Sayt kodi sog‘lom. Shu auditdagi natijalar:
   - unit sinovlar: 68 fayl o‘tdi, 2 tasi o‘tkazib yuborildi;
   - baza qoidalari sinovi emulyatorda: 11/11;
   - eski HTML darslar sinovi va brauzer sinovlari natijasi 11-bo‘limda.
2. Jonli sayt ishlamayotganining sababi kod emas. **Firebase Realtime Database o‘chirilgan**: so‘rovga 423 "has been deactivated" javobi keladi. Sayt buni to‘g‘ri ko‘rsatadi:
   - `/api/status` → `{"db":"down"}`;
   - bazaga bog‘liq API’lar 1,5 soniyada 503 qaytaradi.

   Bu muhit holati. Uni sayt kodining xatosi deb baholamaslik kerak.
3. GitHub’dagi «Sinovlar» tekshiruvi 82b7b04 dan beri qizil edi. Sabab va tuzatish 8-bo‘limda. Tuzatish shu commit’da.
4. Taqdimotdagi 12 moduldan 4 tasi bugun ishlaydi:
   - kurslar va testlar;
   - Arena;
   - professional xizmatlar;
   - shaxsiy kabinetning bir qismi.

   Qolgan 8 tasi kodda yo‘q, ular 12–24-topshiriqlarda quriladi (7-bo‘lim).
5. Diqqat talab qiladigan topilmalar (8-bo‘lim):
   - xizmatlarda «sun’iy intellekt yordamida tayyorlanadi» degan va’da;
   - demo o‘qituvchiga haqiqiy ism berilgan;
   - to‘lov nizosida butun akkauntni yopish imkoniyati;
   - «Bugungi ishlar»da to‘lov, buyurtma va zaxira holati yo‘q.

---

## 2. Versiyalar: mahalliy, masofaviy va jonli

| Joy | Holat |
|---|---|
| Mahalliy ishchi tarmoq `ccr-a3ebe7bf-3dsoqf` | `8dc6ff0` + shu auditdagi o‘zgarishlar |
| Masofaviy ishchi tarmoq | `8dc6ff0` |
| Ishlab chiqarish tarmog‘i `claude/tadbirkorlik-presentation-8ge4h0` (standart tarmoq) | `8dc6ff0`. Vercel’ga 2026-12-14 da chiqarilgan |
| Jonli sayt www.tadbirkorlik-asoslari.uz | `8dc6ff0`. Vercel sin1. Apex manzil www’ga yo‘naltiriladi |

### 8759640 (2026-12-01) → 8dc6ff0 (2026-12-14)

- 19 commit, 223 fayl, +9886 / −1076 qator.
- Barcha 12 ta avvalgi ish shu oraliqda (4-bo‘lim).

### Birlashtirilmagan tarmoqlar

Topshiriqqa ko‘ra ular avtomatik birlashtirilmadi.

| Tarmoq | Nima bor | Holat |
|---|---|---|
| `claude/tender-dijkstra-g66azj` (8 commit, 13–14 dekabr) | Platformaning yangi dizayni:<br>• tinch ranglar: fon #F7F8FA, matn #182230, urg‘u #5264B5, Inter shrifti;<br>• modul navigatsiyasi (`lib/modules.ts`), brend sozlamalari (`site/settings`);<br>• `app/theme.css`, `app/ui.css`, `docs/REDESIGN.md`;<br>• Grantlar, Do‘kon va Chegirmalar modullari «rejada» va yashirin. | `8dc6ff0` dan 5 commit orqada.<br>4 faylda to‘qnashuv: backoffice/index.tsx, install-app.tsx, premium.tsx, race-game.tsx.<br>`motion.css`, `illustration.tsx` va `motion.spec` ni o‘chiradi.<br>06-topshiriq uchun asosiy nomzod. |
| `claude/dazzling-dijkstra-val1jv` (1 commit, 10 dekabr) | «Qolgan joyidan davom eting» kartasi, «/» va Ctrl+K bilan bo‘lim qidiruvi, «Yuqoriga» tugmasi. | To‘qnashuvsiz qo‘shiladi.<br>12–13-topshiriqlar uchun foydali. |
| `codex/*`, `yopiq-mavzular`, `claude/fervent-cerf-uq7snj` | Eski tajribalar (oktyabr–noyabr). | Tegilmaydi. |

### `vps` papkasi

`vps` papkasi hech bir tarmoqda yo‘q. Qaror: UZCLOUD uchun mustaqil asos noldan quriladi (02-topshiriq).

---

## 3. Muhit holati (sayt xatosi emas)

Jonli sayt, 2026-12-17:

| Manzil | Javob | Izoh |
|---|---|---|
| `/` | 200, Vercel keshi | Sahifa ochiladi |
| `/api/status` | 200 `{"db":"down"}` | Baza o‘chirilganini to‘g‘ri aytadi |
| `/api/services`, `/api/site/content` | 503, ~1,5 s | Tez rad etish ishlaydi |
| `/api/platform` | 200 | Kurslar ro‘yxati koddan keladi |
| `/legacy/mavzu-1.html` | 403 «Darsga ruxsat talab qilinadi.» | To‘g‘ri xatti-harakat: ruxsatsiz dars ochilmaydi |
| `/covers/m1.svg`, `/icon-192.png` | 200, `max-age=86400, stale-while-revalidate=604800` | Tezlik ishi jonli saytda bor |
| `/sw-studyquest.js`, `/offline.html` | 200 | Ilova qobig‘i va oflayn sahifa bor |

**Firebase RTDB.** Jonli tekshiruvda 423 "has been deactivated". Kirish, ball, xizmat buyurtmalari va zaxira shu bazaga bog‘liq. Shuning uchun jonli saytdagi bu oqimlarni hozir tekshirib bo‘lmaydi. Ular mahalliy demo rejimda va emulyatorda sinaldi.

**Audit muhiti (bulutdagi konteyner):**

- Docker demoni yo‘q.
- PostgreSQL 16 dasturlari bor.
- Chromium bor.
- Tashqi tarmoq faqat ruxsat etilgan manzillarga ochiq.

Bu cheklovlar sayt holatiga aloqador emas.

---

## 4. 12 ta avvalgi ish

Ustunlar:

- **Rol** — kim ishlatadi;
- **Baza** — RTDB (Firebase Realtime Database), FS (Firestore), R2 (Cloudflare fayl ombori);
- **Sinov** — shu auditda bajarilgan sinov.

| # | Ish (commit) | Asosiy fayllar | Rol | API | Baza | Sinov | Holat |
|---|---|---|---|---|---|---|---|
| 1 | **Arena**: jamoaviy poyga, arena kaliti, yopiq qoidalar (792f2dd, a8e9cf2) | `components/games.tsx`, `race-game.tsx`, `arena-online.tsx`, `lib/server/race.ts`, `live-player.ts`, `live-admin.ts`, eski `arena.html` | Talaba o‘ynaydi; o‘qituvchi jonli test tuzadi | `/api/race`, `/api/live`, `/api/rt-token` | RTDB | Unit: `race`, `live-player`, `rt-token`, `arena-live-join`.<br>Emulyator: `live-player-emulator` 3/3.<br>Brauzer: `race`, `arena-online`, `games`, `live-player`.<br>Eski: `arena-*.test.js` | **sinovdan o‘tdi** |
| 2 | **Talaba maxfiyligi**: yopiq talabalar ro‘yxati, yozuvlarni tekshirish, baza xavfsizligi vositasi (3805c1b) | `lib/server/legacy-students.ts`, `db-security.ts`, `database.rules.json` | Admin | `/api/legacy-db`, `/api/student-login`, `/api/student-activate` | RTDB qoidalari + server | Unit: `legacy-students`, `db-security`, `legacy-rt-auth`.<br>Emulyator: `database-rules` 8/8.<br>Brauzer: `db-security` | **sinovdan o‘tdi** |
| 3 | **Dars va aloqa**: guruh chati olib tashlandi, «Adminga xabar» kurs ichida (e23851f, 82b7b04) | `components/lesson.tsx`, `support.tsx`, `lib/server/support.ts`, `rt-engine.js` | Talaba → admin | `/api/support`, `/api/account-help` | RTDB | Unit: `support`, `account-help`.<br>Brauzer: `support`, `platform`, `learning-ux`.<br>Eski sinovlar | **sinovdan o‘tdi** |
| 4 | **Animatsiya**: kirish sahifasi, bosh sahifa, kurs rasmlari (65db500) | `app/motion.css` | Hamma | — | — | Brauzer: `motion` (harakatni kamaytirish sozlamasi ham) | **sinovdan o‘tdi** |
| 5 | **Ikonka**: emoji o‘rniga chizilgan rasmlar (1367ae7) | `lib/emoji-art.ts` | Hamma | — | — | Unit: `emoji-art`.<br>Brauzer: `backoffice` | **sinovdan o‘tdi** |
| 6 | **Admin va kataloglar**: soddalashtirilgan panel, xizmatlar katalogi, kutubxona (5b43ef0, 9d464d5) | `components/backoffice/*` (20 bo‘lim), `lib/services.ts`, `lib/server/library/r2.ts` | Admin | `/api/services`, `/api/site/*` | RTDB `site/*`, FS buyurtmalar, R2 kitoblar | Unit: `services`, `library-*`.<br>Brauzer: `backoffice`, `services`, `library`, `students-hub` | **sinovdan o‘tdi** |
| 7 | **«Bugungi ishlar»** (49042b0) | `components/staff-tasks.tsx`, `lib/server/staff-summary.ts` | Admin, o‘qituvchi | `/api/staff-summary` | RTDB + FS | Unit: `logo-closed`.<br>Brauzer: `learning-tools` (talabaga 403, xodimga ko‘rinadi), `app-store` | **qisman**: mavjud qismi sinovdan o‘tdi. Yordam so‘rovlari, xabarlar, kurs so‘rovlari, muddatlar va o‘chirish so‘rovlari bor. **To‘lov cheklari, xizmat buyurtmalari va zaxira xatosi yo‘q** |
| 8 | **Uzilish**: baza o‘chsa tez javob va tushunarli xato sahifalari (4eca701) | `lib/server/db-health.ts`, `app/api/status`, `components/db-notice.tsx`, xato sahifalari | Hamma | `/api/status` | — | Unit: `db-health`.<br>Brauzer: `db-notice`, `error-pages`.<br>**Jonli:** `{"db":"down"}`, 503 ~1,5 s | **sinovdan o‘tdi** |
| 9 | **Kunlik zaxira**: darhol yuklab olish, har kuni shifrlangan nusxa Google’dan tashqarida (a93c8e3) | `lib/server/backup.ts`, `app/api/backup`, `vercel.json` (`40 21 * * *` UTC = 02:40 Toshkent), `scripts/backup-open`, `backup-restore` | Admin | `/api/backup` | RTDB + FS → R2 | Unit: `backup`.<br>Brauzer: `backup` | **qisman**: kod va sinov bor.<br>Jonli baza o‘chirilgani uchun haqiqiy nusxa yig‘ilmaydi.<br>Tiklash mashqi haqiqiy nusxada bajarilmagan (04-topshiriq) |
| 10 | **Tezlik**: statik fayllar keshi, pastdagi rasmlar kechiktirib yuklanadi (65501ab) | `next.config.ts` (`headers`), 18 komponentda `loading="lazy"` | Hamma | — | — | **Jonli:** `max-age=86400` sarlavhalari bor.<br>Avtomatik sinov yo‘q; sahifa tezligi o‘lchanmagan | **qisman** (11-topshiriqda o‘lchash) |
| 11 | **27 muqova**: har mavzuga chizilgan rasm (777d138) | `scripts/topic-covers.mjs`, `public/covers/` (27 fayl), `components/topic-art.tsx` | Talaba | — | — | Brauzer: `topic-covers`.<br>**Jonli:** `/covers/m1.svg` 200 | **sinovdan o‘tdi** |
| 12 | **Katta eksport va akkauntlar**: kirish akkauntlari ham zaxiraga, katta nusxa bo‘lib-bo‘lib yuklanadi (8dc6ff0) | `lib/server/backup.ts` | Admin | `/api/backup` | Firebase Auth + RTDB + FS | Unit: `backup`.<br>Brauzer: `backup` | **sinovdan o‘tdi** (sun’iy ma’lumotda).<br>Haqiqiy hajmdagi eksport sinalmagan |

---

## 5. Rollar bo‘yicha qabul yo‘llari

Sinovlar demo rejimda sun’iy hisoblar bilan bajarildi: `demo-student`, `demo-teacher`, `demo-admin` va kirmagan mehmon. Dastlabki ekran tasvirlari: `docs/unistay/baseline/`.

### Mehmon

| Qadam | Dalil | Holat |
|---|---|---|
| Kirish sahifasi, til tanlash | `platform.spec`, `motion.spec`, baseline `mehmon-kirish` | **sinovdan o‘tdi** |
| Ochiq sahifalar: maxfiylik, akkauntni o‘chirish | `app/privacy`, `app/delete-account`, `app-store.spec` | **sinovdan o‘tdi** |
| Yopiq bo‘limlar ochilmaydi (dars, admin API) | `topic-access.spec`, `course-access.spec`, jonli `/legacy` 403 | **sinovdan o‘tdi** (bitta beqaror sinov, 8-bo‘lim 9-band) |
| Eski saytning mehmon rejimi | `tests/e2e/mehmon.test.js` | **sinovdan o‘tdi** |

### Talaba

| Qadam | Dalil | Holat |
|---|---|---|
| Kirish (talaba ID / parol) | unit: `student-password`, `shared-login`, `student-activate`; eski `password.test.js` | **sinovdan o‘tdi** |
| Kurs → dars → mavzu testi | `learning-ux.spec`, `topic-film.spec`, `reader.spec`, eski `mavzu-7`, `slayd-ball` | **sinovdan o‘tdi** |
| Yakuniy imtihon (45 savol, 60 daqiqa, o‘tish 60% va undan ko‘p) | `exam.spec`, unit `exam` | **sinovdan o‘tdi** |
| Reyting va ballar | `leaderboard.spec`, unit `points`; eski `reyting-*` | **sinovdan o‘tdi** |
| Arena | `games.spec`, `race.spec`, `arena-online.spec` | **sinovdan o‘tdi** |
| Xizmatga buyurtma va kuzatish | `services.spec`, unit `services`, `payment-review` | **sinovdan o‘tdi** |
| Adminga xabar | `support.spec` | **sinovdan o‘tdi** |
| Kutubxona | `library.spec` | **sinovdan o‘tdi** |
| Telefon ko‘rinishi | `mobile-layout.spec` | **sinovdan o‘tdi** |

### O‘qituvchi

| Qadam | Dalil | Holat |
|---|---|---|
| O‘qituvchi paneli, talabalar | `students-hub.spec`, `edu.spec` | **sinovdan o‘tdi** |
| Jonli test (PIN) | `live-player.spec`, unit `live-admin`, `live-packs` | **sinovdan o‘tdi** |
| «Bugungi ishlar» | `learning-tools.spec` | **sinovdan o‘tdi** |
| Kurs yaratish va sotish | — | **yo‘q** (16-topshiriq) |

### Admin

| Qadam | Dalil | Holat |
|---|---|---|
| Admin paneli (20 bo‘lim) | `backoffice.spec` | **sinovdan o‘tdi** |
| To‘lov cheklarini tekshirish | `services.spec`, unit `payment-review`, `premium` | **sinovdan o‘tdi** |
| Zaxira: yuklab olish | `backup.spec`, unit `backup` | **sinovdan o‘tdi** |
| Baza xavfsizligi vositasi | `db-security.spec` | **sinovdan o‘tdi** |
| Kurs ruxsatlari | `course-access.spec` | **sinovdan o‘tdi** |
| Haqiqiy nusxadan tiklash | — | **yo‘q** (04-topshiriq) |

---

## 6. Taqdimot va joriy ekranlar

Taqdimotning 5–10, 12–26 va 33–34-sahifalari solishtirildi.

| Sahifa | Taqdimotdagi da’vo | Kodda | Holat |
|---|---|---|---|
| 5. Ekotizim | 12 modul; 4 tasi «hozir ishlaydi» | Kurslar, Arena, xizmatlar bor. Shaxsiy kabinet — bosh sahifadagi ball, progress va o‘qish vaqti | Da’vo to‘g‘ri |
| 6. Bosh sahifa | 8 bo‘limli menyu, aqlli qidiruv, AI yordamchi, tavsiyalar | Konsept deb belgilangan. Kodda yo‘q; `dazzling-dijkstra` tarmog‘ida bo‘lim qidiruvi bor | **yo‘q** (12–13) |
| 7. Mobil | Telefonga moslashadi, ilova sifatida o‘rnatiladi | `manifest.webmanifest`, `sw-studyquest.js`, `install-app.tsx`, `mobile-layout.spec` | **qisman**: telefon ko‘rinishi sinovdan o‘tdi; ilova sifatida o‘rnatish qo‘lda sinalmagan |
| 8. Kabinet | Progress, muddatlar, tavsiyalar, buyurtmalar | Bosh sahifada ball va progress halqasi bor. Muddatlar va tavsiyalar yo‘q | **qisman** (12) |
| 9. Kurslar | 15 mavzu, 450 test, 45 savol / 60 daqiqa, QR sertifikat | Kod: `FINAL = {perTopic: 3, minutes: 60, pass: 60}`, `pct >= 60`.<br>**Taqdimotda «60% dan yuqori» deb yozilgan, to‘g‘risi «60% va undan ko‘p»** — taqdimot tuzatiladi.<br>Haqiqiy savol soni bazada, uni bugun tekshirib bo‘lmaydi | **qisman** |
| 10. O‘qituvchi | Kurs muharriri, o‘quvchilar tahlili; daromad — konsept | Muharrir va tahlil bor. Daromad yo‘q | **qisman** (16) |
| 12. Xizmatlar | Katalog, maxfiy fayl, to‘lov natijadan keyin, tuzatish | Bor: buyurtma, 3 fayl × 10 MB, chek, `payOk`, `dl`, tuzatish, baho | **sinovdan o‘tdi** (halollik masalasi — 8-bo‘lim 2-band) |
| 13. Buyurtma jarayoni | 6 qadam; narx va to‘lov qadami — taklif | Narx oldindan hisoblanmaydi; Click/Payme yo‘q | **qisman** (14–15) |
| 14. Marketplace | Talabalar mahsuloti, komissiya | Yo‘q | **yo‘q** (20) |
| 15–16. Grant AI | Profilga moslik, 7 qadamli ariza | Yo‘q | **yo‘q** (17) |
| 17. Mentorlik | 8 yo‘nalish, bron | Yo‘q | **yo‘q** (18) |
| 18. Arena | 7 o‘yin, 50 vosita, 18 metod, 19 sayt, PIN | Bor (`lib/edu/catalog.ts`, `games.tsx`). Qaror: Arena ta’limga qaratiladi (9-bo‘lim) | **sinovdan o‘tdi** |
| 19. Chegirmalar xaritasi | Termiz bizneslari | Yo‘q | **yo‘q** (21) |
| 20–21. Ovoz | O‘zbekcha ovozli buyruq | Yo‘q | **yo‘q** (22) |
| 22. Passport | Yutuqlar pasporti | Yo‘q. Sertifikat va ball bor | **yo‘q** (19) |
| 23. Life AI | 4 yillik yo‘l | Yo‘q | **yo‘q** (23) |
| 24. Oflayn | «Qisman ishlaydi» | Next ilovasida faqat oflayn sahifa bor (`offline.html`). Eski darslarda `sw.js` bor. Dars va test natijasini qurilmada saqlash navbati yo‘q | **qisman** (24) |
| 25. Arxitektura | 6 qatlam; integratsiyalar tasdiqlanmagan | Hozir: Next.js + Firebase + Vercel. UZCLOUD asosi yo‘q | **qisman** (02) |
| 26. Admin | Rollar, narxlar, to‘lovlar, buyurtmalar, tahlil, zaxira, kurs tasdiqlash, komissiya | Komissiya va kursni tasdiqlashdan boshqasi bor | **qisman** |
| 33. Yo‘l xaritasi | 2027 yil, 4 bosqich | Promptlar ketma-ketligiga mos | Reja |
| 34. KPI | 2 000 talaba, 40 o‘qituvchi va hokazo | O‘lchash tizimi yo‘q: tahlil hodisalari yozilmaydi | **yo‘q** (11, 25) |

---

## 7. 12 ta yangi funksiya → 12–24-topshiriqlar

15-topshiriq barcha pullik xizmatlarga tegishli: to‘lov faqat Click/Payme orqali, server tekshiruvi bilan. Majburiy o‘qish to‘lovga bog‘lanmaydi.

| Topshiriq | Modul | Hozirgi holat | Yetishmaydi | Birinchi foydali qadam | Xarajat | Risk | Metrika |
|---|---|---|---|---|---|---|---|
| 12 | Shaxsiy kabinet | Bosh sahifada ball, progress, o‘qish vaqti | Muddatlar, «Buyurtmalarim», asoslangan tavsiya | «Bugun» bloki: 3 ta yaqin muddat (mavzu muddatlari kodda bor) | Kichik | Tavsiya noto‘g‘ri bo‘lsa ishonch tushadi | Haftalik qaytgan talabalar |
| 13 | Aqlli qidiruv | Yo‘q (tarmoqda bo‘lim qidiruvi bor) | Kurs, dars, xizmat, kitob bo‘yicha qidiruv | `dazzling-dijkstra` qidiruvini olish va ma’lumot manbalarini qo‘shish | Kichik | Yopiq darslar qidiruvda ko‘rinib qolishi | Qidiruvdan keyin bosish ulushi |
| 14 | Professional xizmatlar | Katalog, buyurtma, fayl, chek, tuzatish, baho bor | Halol tavsif (AI va’dasi), oldindan narx hisobi, ijrochi roli | «Sun’iy intellekt yordamida tayyorlanadi» matnini olib tashlash; akademik halollik qoidasi | Kichik | Ghostwriting’ga o‘xshab qolish | Bajarilgan buyurtmalar, baho ≥ 4 |
| 15 | Click, Payme, daromad | Qo‘lda chek yuklash, admin tasdiqlaydi | Haqiqiy to‘lov, qaytarish, hisob | Yopiq sinov muhitida (sandbox) bitta xizmat | O‘rta: shartnoma va komissiya | Pul nizolari; to‘lov uchun akkauntni yopish | To‘lov muvaffaqiyati, nizolar soni |
| 16 | O‘qituvchi kurs yaratadi va sotadi | Muharrir bor; sotuv yo‘q | Moderatsiya, narx, 80/20 ulush, daromad paneli | Bepul kurs moderatsiyasi | O‘rta | Sifatsiz kurs | Faol o‘qituvchilar, tugatish darajasi |
| 17 | Grant AI | Yo‘q | Tekshirilgan grantlar katalogi, profil, moslik | Qo‘lda tekshirilgan 20 ta imkoniyat va muddatlar | O‘rta: AI API | Noto‘g‘ri yoki eskirgan ma’lumot | Topshirilgan arizalar |
| 18 | Mentorlik | Yo‘q | Mentor profili, bron, uchrashuv | 3–5 ta mentor bilan qo‘lda bron | Kichik | Uchrashuvga kelmaslik | Bronlar, takroriy bron |
| 19 | Yutuqlar pasporti va CV | Ball va sertifikat bor | Yutuqlar to‘plami, CV/PDF | Sertifikat va kurslardan avtomatik CV | Kichik | Shaxsiy ma’lumot ochilib qolishi | Yuklangan CV soni |
| 20 | Talabalar bozori | Yo‘q (tarmoqda «Do‘kon» yashirin) | Sotuvchi, mahsulot, moderatsiya | 10 ta talaba mahsuloti bilan yopiq pilot | O‘rta | Taqiqlangan mahsulot, nizo | Sotuvlar |
| 21 | Termiz chegirmalari | Yo‘q | Hamkor, chegirma, tekshirish | 5 ta hamkor bilan qo‘lda ro‘yxat | Kichik (hamkorlik ishi) | Hamkor chegirmani bermasligi | Ishlatilgan chegirmalar |
| 22 | O‘zbekcha AI va ovoz | Yo‘q | Nutqni tanish, xavfsiz amal | Matnli yordamchi: faqat kurs bo‘yicha savol | Yuqori | AI xatosi, xarajat | Javob aniqligi |
| 23 | Life AI | Yo‘q | Maqsad, yo‘l xaritasi, haftalik qadam | Bitta maqsad uchun qo‘lda tuzilgan 4 yillik shablon | O‘rta | Ortiqcha va’da | Haftalik bajarilgan qadamlar |
| 24 | Internetsiz dars | Oflayn sahifa; eski darslarda `sw.js` | Dars keshi, natija navbati, sinxron | Bitta mavzuni oflayn ochish + natija navbati | O‘rta | Natija yo‘qolishi, to‘qnashuv | Oflayn saqlangan va yetkazilgan natijalar |

---

## 8. Topilmalar

1. **GitHub «Sinovlar» qizil edi.** Tuzatildi.
   - Sabab: 82b7b04 `rt-engine.js` ni to‘g‘ridan-to‘g‘ri o‘zgartirgan (guruh chati olib tashlangan), lekin manba fayllari `_reyting-manba/engine_js.txt` va `chat_js.txt` yangilanmagan. Natijada `check_generated.py` «Manbaga mos emas: rt-engine.js» deb to‘xtagan.
   - Tuzatish: manbalar yangilandi; 29 ta HTML’da `rt-engine.js?v=` versiyasi `0fe28d4a30` ga o‘zgardi; `check_generated.py` 35 faylni mos deb tasdiqladi.
   - Foydasi: brauzer bir yil keshlagan eski (chatli) dvigatel o‘rniga yangisi yuklanadi.
   - CI keyingi qadamga o‘tgach, eski sinovlardan biri yiqildi: `tests/e2e/kirish-va-panel.test.js` hali olib tashlangan guruh chatiga xabar yozishni tekshirardi. Sinov yangi holatga moslandi: chat tugmasi va oynasi yo‘q, bazaga hech narsa yozilmaydi.
2. **Xizmatlardagi halollik.** «Sun’iy intellekt yordamida tayyorlanadi» va «Sun’iy intellekt yordamida tayyorlanmoqda» degan matnlar bor:
   - `lib/services.ts` 1- va 373-qatorlar;
   - `components/services.tsx` 80, 109–111, 262, 695, 996, 1167 va 1476-qatorlar.

   Kurs ishi, referat va maqola uchun bu ghostwriting’ga o‘xshaydi. 14-topshiriqda: faqat konsultatsiya, tahrir, formatlash va tekshiruv; ijrochi kim ekanini halol aytish.
3. **To‘lov nizosida akkauntni yopish.** `lib/server/services.ts` → `blockAccount`: admin «to‘lov topilmadi» deb butun akkauntni (darslar bilan) yopishi mumkin. Bu «majburiy o‘qish to‘lovga bog‘liq bo‘lmasin» qoidasiga zid. 15-topshiriqda faqat pullik xizmatlarni yopish qoladi.
4. **Sinov ma’lumotida haqiqiy ism.** Qoida: sinovda haqiqiy odam ma’lumoti bo‘lmasin. Ikki joyda platforma egasining haqiqiy ismi ishlatilgan:
   - `studyquest/lib/seed.ts:220` — `demo-teacher`;
   - `tests/e2e/kirish-va-panel.test.js` — o‘qituvchi sifatida yaratilgan sinov talabasi.

   03-topshiriqda sun’iy ismga almashtiriladi; bunda sinovlardagi matn tekshiruvlari ham yangilanadi.
5. **«Bugungi ishlar» to‘liq emas.** To‘lov cheklari, yangi xizmat buyurtmalari va zaxira xatosi ko‘rinmaydi (10-topshiriq).
6. **Taqdimotdagi imtihon sharti.** «60% dan yuqori» → «60% va undan ko‘p» (UniStay taqdimoti, 9-sahifa).
7. **O‘lchov yo‘q.** KPI uchun hodisalar va metrikalar yozilmaydi (11, 25).
8. **Ikki xil baza.** RTDB va Firestore aralash (10-bo‘lim). UZCLOUD asosi uchun aniq xarita kerak (02).
9. **Beqaror sinov.** `tests/browser/course-access.spec.ts:197` — chiqishdan keyin dars fayli 403 o‘rniga 200 qaytardi. Bu faqat to‘liq sinovda bir marta bo‘ldi; uch marta qayta ishga tushirilganda o‘tdi. Kodda xato topilmadi: `DELETE /api/admin-access` dars cookie’larini o‘chiradi. Sabab 03-topshiriqda (akkauntlar va chiqish) aniqlanadi.
10. **Demo muhitda xizmatlar yopiq.** Talaba «Pullik xizmatlar vaqtincha yopiq» oynasini ko‘radi (`baseline/talaba-xizmatlar-*.jpg`), chunki demo bazada bo‘lim yoqilmagan. Admin uni yoqadi; `services.spec` shu yo‘lni sinaydi.

---

## 9. Foydalanuvchi qarorlari (2026-12-17)

1. **Yakuniy imtihon:** o‘tish chegarasi «60% va undan ko‘p» (45 savoldan 27 tasi) qoladi. Faqat taqdimot matni tuzatiladi.
2. **Arena (09-topshiriq).** Bitta «Jonli test» qoladi, uning ichida turlar bo‘ladi:
   - klassik;
   - Jamoaviy poyga;
   - Brendni top.

   Biznes simulyatori, Puzzle, Yozuv marafoni va Krossvord yopiladi, eski natijalar saqlanadi. Keyinroq ta’limga yordam beradigan boshqa o‘yinlar qo‘shiladi.
3. **GitHub CI:** hozir tuzatilsin — bajarildi (8.1).
4. **`vps` papkasi:** yo‘q, UZCLOUD asosi noldan quriladi.

---

## 10. Firebase’ga bog‘liqlik (02-topshiriq uchun xarita)

| Manba | Modullar (`lib/server/`) |
|---|---|
| RTDB (`legacyDb()`) | academic, app-store, auth, avatar-library, avatars, backup, db-security, google-link, legacy-access, legacy-students, live-admin, live-player, news, push, services, shared-login, site-content, student-activate, student-password, support, topic-access |
| Firestore (repository) | app-store, auth, backup, course-access, exam, services, staff-summary |
| Firebase Auth | auth, google-link, shared-login, backup (akkauntlar eksporti) |
| Fayllar | Cloudflare R2: kutubxona, zaxira. Firebase Storage: yuklamalar |
| Hosting | Vercel (sin1), cron `/api/backup` |

---

## 11. Sinov natijalari (shu audit)

| Sinov | Buyruq | Natija |
|---|---|---|
| Unit (vitest) | `cd studyquest && npm test` | 68 fayl o‘tdi, 2 tasi emulyatorsiz o‘tkazib yuborildi; 339 sinov o‘tdi |
| Baza qoidalari va jonli test (emulyator) | `LIVE_RTDB_EMULATOR=1 npx vitest run tests/database-rules.test.ts tests/live-player-emulator.test.ts` | 11/11 o‘tdi |
| Manba tekshiruvi | `python3 _reyting-manba/check_generated.py` | 35 fayl mos |
| Eski HTML darslar | `cd tests && node run.js` | 28 fayldan 27 tasi o‘tdi. `kirish-va-panel` olib tashlangan chatni kutgani uchun yiqildi; sinov moslangach qayta ishga tushirildi va o‘tdi (25 tekshiruv). Natija: **28/28** |
| Brauzer (Playwright, demo) | `cd studyquest && npx playwright test` | 146 ta sinov: 142 o‘tdi, 3 tasi emulyator talab qilgani uchun o‘tkazib yuborildi, 1 tasi yiqildi (`course-access` — chiqishda dars cookie’si). Yiqilgan sinov qayta uch marta o‘tdi: alohida 1/1, o‘z fayli bilan 5/5, oldingi 6 fayl bilan 29/29. Demak beqaror (8-bo‘lim 9-band) |
| Brauzer, emulyator bilan | `LIVE_RTDB_EMULATOR=1 npx playwright test tests/browser/legacy-db-emulator.spec.ts` | 3/3 o‘tdi |
| Jonli sayt | `curl` (3-bo‘lim) | Baza o‘chirilgan; qolgan javoblar kutilganidek |

---

## 12. Risklar va orqaga qaytish

- Shu bosqichda saytga hech narsa chiqarilmadi. O‘zgarishlar faqat ishchi tarmoqda:
  - CI tuzatishi;
  - hujjatlar;
  - baseline skripti va rasmlar.
- Orqaga qaytish: `git revert <commit>`. CI tuzatishi faqat manba matni va versiya raqamini o‘zgartiradi; dars mazmuni o‘zgarmagan.
- Eng katta risk — Firebase RTDB o‘chiqligi. U qaytmaguncha kirish, ball va buyurtmalar jonli saytda ishlamaydi. Yechim yo‘li — 02–05-topshiriqlar: mustaqil asos, akkauntlar, zaxira va eski ma’lumotni import qilish.

## 13. Keyingi bosqich

**02 — UZCLOUD uchun mustaqil asos.**

1. Mahalliy maket: PostgreSQL, rollar va baza modeli.
2. `.env.example`, sog‘lik tekshiruvi va qayta ishga tushirish yo‘riqnomasi.

Server xaridi va DNS o‘zgarishi faqat alohida tasdiq bilan.
