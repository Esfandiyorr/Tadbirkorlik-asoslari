# Dizayn rasmlari — qo‘llanma

07-topshiriq. «Daftar» dizaynidagi bosh sahifa rasmi, bo‘lim rasmlari, mavzu muqovalari va administrator kutubxonasi. Holat va sinov natijalari — `STATUS.md` da.

## 1. Talaba bosh sahifa rasmini qanday almashtiradi

Uchta tayyor rasm bor: «Talaba yigit», «Talaba qiz», «Neytral chizma».

- **Birinchi marta.** Sayt jinsni so‘ramaydi va taxmin qilmaydi. Har foydalanuvchiga o‘zgarmas tasodifiy rasm chiqadi. Administrator standart rasmni belgilagan bo‘lsa, o‘sha rasm chiqadi.
- **Surish navbati.** Yigit → qiz → yigit. Neytral chizma faqat «Rasm tanlash» oynasidan tanlanadi. Administrator istalgan rasmni navbatga qo‘sha oladi: «Surishda navbat bilan chiqadi».

**Telefonda:**

1. Rasm ustida barmoqni 0,3 soniya bosib turing. Rasm biroz kichrayadi va barmoqqa ergashadi.
2. Rasm enining 20 foizidan ko‘proq suring va qo‘yib yuboring.
   - O‘ngga sursangiz, keyingi rasm chiqadi; chapga sursangiz — oldingisi.
   - Almashish 0,22–0,3 soniya davom etadi.
3. Kam surilsa, rasm joyiga qaytadi va hech narsa saqlanmaydi.

Rasm bu holatlarda almashmaydi:

- oddiy bosish;
- bosib turmasdan tez surish;
- sahifani yuqoriga va pastga aylantirish;
- ikki barmoq bilan kattalashtirish.

Bir harakatda bitta almashish bo‘ladi. Brauzerning rasmni sudrash va kontekst menyusi chiqmaydi.

**Kompyuterda** uchta yo‘l bor:

- sichqoncha bilan xuddi shunday bosib turib surish;
- rasm ostidagi «Keyingi rasm» tugmasi;
- rasm tanlangan bo‘lsa, klaviaturadagi ← va →.

**Rasm tanlash.**

- «Rasm tanlash» tugmasi barcha rasmlarni ro‘yxat qilib ko‘rsatadi.
- Xuddi shu ro‘yxat Kabinet → Sozlamalar → «Bosh sahifa rasmi» bo‘limida ham bor.

**Ko‘rsatma.**

- Birinchi kirishda bir marta «Rasmni bosib turib o‘ngga suring» yozuvi chiqadi, yonida chizilgan strelka.
- Matn va tugmalarni yopmaydi.
- Birinchi almashtirishda yoki × tugmasi bosilganda yopiladi va hisobga yoziladi — boshqa qurilmada ham qaytib chiqmaydi.

**Tanlov saqlanishi.**

- Tanlov serverda, hisobga yoziladi. Qayta kirganda va boshqa qurilmada ham saqlanadi.
- Internet bo‘lmasa:
  - tanlov shu qurilmada vaqtincha turadi va «Internet yo‘q» xabari chiqadi;
  - internet qaytgach, aynan shu hisob uchun serverga yoziladi;
  - boshqa hisobga kirilsa, oldingi hisob tanlovi ko‘rinmaydi.
- Rasm profil, avatar, ball va reytingga ta’sir qilmaydi.

**Harakatsiz rejim.** Ikki holatda rasm animatsiyasiz, darhol almashadi va bezak animatsiyalari to‘xtaydi:

- qurilmada «harakatni kamaytirish» yoqilgan;
- qurilma kuchsiz: 2 GB xotira yoki 2 yadro, yoki «trafikni tejash» yoqilgan.

## 2. Administrator: yangi rasm qo‘shish

1. Boshqaruv → «Matnlar va rasmlar» → «Rasmlar kutubxonasi».
2. Dizaynni tanlang (hozir «Daftar») va bo‘limni: «Bosh sahifa», «Bo‘limlar» yoki «Mavzu muqovalari».
3. «Yangi rasm yuklash» → faylni tanlang.
   - Formatlar: PNG, JPEG, WebP yoki AVIF.
   - Hajmi 4 MB gacha. Kattaroq rasm brauzerda kichraytirilib yuboriladi.
   - Tomonlari 8000 px dan oshmasin.
   - Eng kichik en: bosh sahifa rasmi 320 px, muqova 240 px, bo‘lim rasmi 96 px.
   - SVG, GIF va animatsiyali rasm qabul qilinmaydi.
4. Nomini yozing. Bo‘lim rasmi yoki muqova uchun joyini tanlang.
5. Kerak bo‘lsa, «Rasmni qirqish»ni belgilang. Ramkani suring va kattaligini o‘zgartiring (klaviaturada — strelkalar).
6. «Kompyuter va telefonda sinash» — rasm ikki ko‘rinishda qanday chiqishini ko‘ring.
7. «Saqlash». Server rasmni qayta tekshiradi:
   - turini fayl kengaytmasidan emas, ichidagi baytlardan aniqlaydi;
   - EXIF va GPS ma’lumotlarini olib tashlaydi;
   - telefonda olingan rasmning burilishini to‘g‘rilaydi;
   - WebP qilib uch o‘lchamda saqlaydi: asosiy, kichik va 160 px.
8. Yangi bosh sahifa rasmi talabalarning «Rasm tanlash» oynasida chiqadi.

## 3. Administrator: boshqa amallar

| Amal | Nima bo‘ladi |
|---|---|
| Nomini o‘zgartirish | Maydonga yozing va undan chiqing — saqlanadi |
| ↑ ↓ | Tartib (tanlash oynasida va surish navbatida) |
| Yashirish / Faollashtirish | Yashirilgan rasm hech kimga ko‘rinmaydi. Uni tanlaganlar standart rasmni ko‘radi, tanlovi saqlanadi |
| Almashtirish | Yangi versiya (v1, v2 …). Oxirgi 5 versiya saqlanadi |
| Oldingi rasmga qaytish | Bir versiya orqaga. Tayyor rasmda oxirida asl rasm (v0) qaytadi |
| Standart bosh sahifa rasmi | O‘zi tanlamaganlarga ko‘rsatiladi. «Tasodifiy» — har foydalanuvchiga o‘zgarmas tasodifiy rasm |
| Sinab ko‘rish | Kompyuter va telefon ko‘rinishi |
| Arxivlash | Rasm ro‘yxatdan olinadi va «Arxiv»da turadi, qaytarish mumkin |
| O‘chirish | Faqat qo‘shilgan rasmni. Oldin qayerda ishlatilgani va uni nechta foydalanuvchi tanlagani ko‘rsatiladi. Tayyor rasmni o‘chirib bo‘lmaydi — arxivlang yoki yashiring |
| Tarix | Kim, qachon va nima qilgani |

- Talabaning ochiq turgan sahifasida o‘zgarish sahifa yangilangandan keyin ko‘rinadi.
- Asl dizayn rasmlari bu bo‘limda o‘zgarmaydi.

## 4. Xavfsizlik

- Kutubxonani faqat administrator boshqaradi. Hamma tekshiruv serverda (`lib/server/illustrations.ts`).
- SVG, HTML va XML rad etiladi. Turi va kengaytmasi mos kelmasa ham rad etiladi.
- Premium dizayn rasmlari ro‘yxati faqat dizayn ochiq bo‘lgan foydalanuvchiga beriladi. Asl dizayndagi foydalanuvchi «Daftar» rasmlarini yuklamaydi.

## 5. Saqlash (UZCLOUD)

**Mustaqil rejim (PostgreSQL):**

- fayl diskda saqlanadi (`UNISTAY_FILES_DIR`, `files` jadvali, sha256 bilan);
- rasm ma’lumotlari (nomi, holati, versiyalari) `documents` jadvalida — ('site', 'root') yozuvining `illus` qismida;
- bazada rasm baytlari saqlanmaydi;
- kunlik zaxira `files` jadvalidagi barcha faol fayllarni oladi.

**Firebase rejimi:** avvalgidek RTDB `site/blob`.

## 6. Tezlik

**Rasm formatlari.**

- Tayyor rasmlar ikki formatda: AVIF va WebP. Brauzer qo‘llasa AVIF oladi.
- Telefon uchun kichik nusxalar bor: bosh sahifa rasmi 560 px, muqova 360 px.

**Yuklash tartibi.**

- Faqat ko‘rinib turgan bosh sahifa rasmi ustuvor yuklanadi.
- Keyingi rasm talaba bosib turishni boshlaganda oldindan yuklanadi.
- Muqovalar ekranga yaqinlashganda yuklanadi.
- Obunasi yo‘q foydalanuvchiga Premium rasmlar yuklanmaydi.

**Sahifa siljimasligi.** Dizayn javobi kelguncha (ko‘pi bilan 1,5 soniya) yuklanish ekrani turadi. Shuning uchun sahifa asl ko‘rinishdan «Daftar»ga sakramaydi. Dizayn so‘rovi hisob so‘rovi bilan bir vaqtda yuboriladi.

## 7. Ortga qaytarish

**Darhol** — administrator «Matnlar va rasmlar» → «Dizaynlar» → «Yopiq»:

- hamma asl dizaynni ko‘radi;
- tanlovlar va kutubxona o‘chmaydi.

Yoki serverda `UNISTAY_MODULES=-skins`.

**Bitta rasm** — kutubxonada «Oldingi rasmga qaytish», «Yashirish» yoki «Arxivlash».

**Kod** — 07 commitlarini `git revert` qilish.

- Bazada `site/illus/*` yozuvlari va yuklangan fayllar qoladi. 06 kodi ularni o‘qimaydi.
- Talabaning saqlangan tanlovini (`girl`, `neutral` …) 06 kodi tanimaydi. Har foydalanuvchiga o‘zgarmas tasodifiy rasm chiqadi. Boshqa ma’lumot buzilmaydi.
