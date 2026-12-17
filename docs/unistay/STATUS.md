# UniStay — ish holati

Har bosqichdan keyin yangilanadi. Holatlar:

- **sinovdan o‘tdi**;
- **kod bor, tekshirilmagan**;
- **qisman**;
- **yo‘q**;
- **rejada**.

Batafsil dalillar `AUDIT.md` da.

Oxirgi yangilanish: 2026-12-17, 01-topshiriq.

## Joriy holat

- **Jonli sayt:** www.tadbirkorlik-asoslari.uz, kod `8dc6ff0`.
  - Firebase RTDB o‘chirilgan (423), shuning uchun kirish, ball va buyurtmalar jonli saytda ishlamaydi.
  - Sayt buni to‘g‘ri ko‘rsatadi: `/api/status` → `{"db":"down"}`.
- **Ishchi tarmoq:** `ccr-a3ebe7bf-3dsoqf`.
- **Saytga chiqarilgan yangi ish:** yo‘q. Saytga chiqarish faqat egasining «saytga chiqar» buyrug‘i bilan.
- **GitHub CI:**
  - «Tadbirkorlik asoslari checks» yashil;
  - «Sinovlar» 82b7b04 dan beri qizil edi — shu commit’da tuzatildi.

## Topshiriqlar

| # | Topshiriq | Holat | Izoh |
|---|---|---|---|
| 01 | Mavjud kod va mahsulot auditi | **bajarildi** | `AUDIT.md`, dastlabki rasmlar `baseline/`, CI tuzatishi |
| 02 | UZCLOUD uchun mustaqil asos | rejada | Noldan quriladi (`vps` papkasi yo‘q). Xarid va DNS faqat tasdiq bilan |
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

## Jurnal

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

02 — UZCLOUD uchun mustaqil asos: mahalliy maket, PostgreSQL, rollar, `.env.example`, sog‘lik tekshiruvi.
