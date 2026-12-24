# 11 — Sekin internet: oldin va keyin (2026-12-24)

**Bu laboratoriya o‘lchovi.** Haqiqiy foydalanuvchilardan olingan 75-foiz (p75) yo‘q: buning uchun alohida yig‘ish kerak va u hozir qilinmagan. Haqiqiy server, haqiqiy telefon va Safari o‘lchanmagan.

## Shart

- Oldin: `fe321c9`. Keyin: 11-topshiriq kodi. Ikkalasi ham ishlab chiqarish yig‘ilmasi, yangi server rejimi (PostgreSQL), bitta kompyuter, bir xil modullar (yangi versiyada qo‘shimcha `usage-stats` ham yoqilgan) va sun’iy hisoblar.
- Telefon 390×844, protsessor 4× sekin. «Sekin 4G»: 150 ms, 1,6 Mbit/s. «4G»: 60 ms, 9 Mbit/s. Kompyuter: 20 ms, 40 Mbit/s.
- Har sahifa 3 marta ochildi, o‘rtadagi qiymat olindi. «Birinchi» — bo‘sh kesh, «takroriy» — o‘sha brauzerda ikkinchi ochilish.
- «Ochildi» — foydalanuvchi kerakli mazmunni ko‘rgan payt (ism, kurs kartasi, dars sarlavhasi, kitob, xizmat).
- ¹ — brauzer hisoblagan LCP yuklanish logotipiga tegishli va aldamchi. Bunday sahifada «ochildi» ga qarang.
- INP — sahifadagi bitta bosishning kechikishi, to‘liq baho emas.
- Skript: `olchov-11.cjs`.

## Maqsadga yetdimi

| Maqsad | Natija |
|---|---|
| CLS ≤ 0,1 | Hamma sahifada bajarildi: eng kattasi 0,02 (oldin kutubxona 0,70, dars 0,20, asl bosh sahifa 0,17) |
| INP ≤ 200 ms | O‘lchangan bosishlarda bajarildi: eng kattasi 136 ms |
| LCP ≤ 2,5 s | 4G telefon va kompyuterda bajarildi (eng sekin sahifa 2,29 s). Sekin 4G’da takroriy ochilishda ham bajarildi (dars 2,42 s) |
| LCP ≤ 2,5 s, sekin 4G, birinchi ochilish | **Bajarilmadi:** sahifalar 3,2–3,7 s, dars 5,6 s, «Daftar» rasmi 4,4 s |

Sekin 4G’da birinchi ochilishni yana qisqartirish uchun keyingi katta to‘siqlar: umumiy uslublar fayli (117 KB) va dars dvigateli bilan slaydlar. Uslublarni bo‘lish ikki dizaynni buzish xavfi borligi uchun qilinmadi.

## Uchta eng katta kechikish

1. **Hamma bo‘lim bitta katta faylda edi (880 KB dastur).** Kirish oynasida ham administrator paneli, muharrir, import, kutubxona va ishlatilmaydigan Firebase kodi kelardi. Endi faqat menyu va ochilayotgan bo‘lim keladi: 229–349 KB. Muharrir, PDF o‘quvchi, video, administrator paneli va tanlanmagan dizayn kerak bo‘lganda yuklanadi.
2. **So‘rovlar navbatda turardi.** Hisob ma’lumoti dasturning hammasi kelgandan keyin, darsda esa to‘rtta so‘rov birin-ketin yuborilardi. Endi hisob ma’lumoti sahifa bilan birga, darsning qismlari bir vaqtda so‘raladi. Yopiq modulga so‘rov ketmaydi.
3. **Sahifa sakrardi.** Kutubxona, dars, asl bosh sahifa va «Bugungi ishlar» da ma’lumot kelgach mazmun pastga surilardi. Endi joyi oldindan band.

Shaxsiy javoblar avvalgidek `no-store`: umumiy keshga yozilmaydi. Bitta bo‘lim yuklanmasa, faqat o‘sha joyda «Qayta urinish» chiqadi, menyu va qolgan sahifa ishlaydi (avtomatik sinov bor).

## To‘liq jadval

**Sekin 4G, telefon, birinchi ochilish** (oldin → keyin)

| Sahifa | Ochildi, s | LCP, s | CLS | INP, ms | So‘rov | Hajm, KB | JS, KB |
|---|---|---|---|---|---|---|---|
| Kirish | 6,68 → 3,16 | 1,51¹ | 0 → 0 | 32 → 32 | 28 → 25 | 1018 → 368 | 880 → 229 |
| «Bugun», asl | 7,06 → 3,67 | 1,47¹ | 0,17 → 0 | 80 → 88 | 34 → 35 | 1042 → 440 | 880 → 277 |
| «Bugun», «Daftar» | 7,02 → 3,66 | 4,41 | 0,02 → 0 | 80 → 64 | 41 → 42 | 1232 → 631 | 880 → 279 |
| Kurslar | 6,93 → 3,62 | 1,47¹ | 0 → 0,01 | 64 → 56 | 33 → 35 | 1041 → 471 | 880 → 309 |
| Dars | 9,6 → 5,61 | 5,37 | 0,2 → 0 | 136 → 120 | 52 → 52 | 1322 → 743 | 1047 → 318 |
| Kutubxona | 7,2 → 3,69 | 1,5¹ | 0,7 → 0 | 40 → 32 | 35 → 35 | 1045 → 427 | 880 → 261 |
| Xizmatlar | 7,41 → 3,64 | 1,47¹ | 0 → 0,01 | 32 → 24 | 48 → 48 | 1064 → 458 | 880 → 273 |
| «Bugungi ishlar» | 7,33 → 3,64 | 1,46¹ | 0 → 0 | 48 → 40 | 34 → 39 | 1042 → 512 | 880 → 349 |

**Sekin 4G, telefon, takroriy ochilish** (oldin → keyin)

| Sahifa | Ochildi, s | LCP, s | CLS | INP, ms | So‘rov | Hajm, KB | JS, KB |
|---|---|---|---|---|---|---|---|
| Kirish | 1,91 → 0,92 | 0,26¹ | 0 → 0 | 32 → 32 | 3 → 3 | 6 → 6 | 0 → 0 |
| «Bugun», asl | 2,1 → 1,33 | 0,26¹ | 0,17 → 0,01 | 80 → 112 | 7 → 7 | 11 → 11 | 0 → 0 |
| «Bugun», «Daftar» | 2,08 → 1,13 | 1 | 0,01 → 0,02 | 80 → 64 | 14 → 14 | 14 → 14 | 0 → 0 |
| Kurslar | 1,93 → 0,99 | 0,27¹ | 0 → 0 | 72 → 56 | 6 → 6 | 10 → 10 | 0 → 0 |
| Dars | 3,63 → 2,42 | 2,26 | 0,2 → 0 | 144 → 136 | 17 → 14 | 62 → 61 | 1 → 1 |
| Kutubxona | 2,51 → 1,65 | 0,31¹ | 0,7 → 0 | 40 → 32 | 7 → 7 | 12 → 12 | 0 → 0 |
| Xizmatlar | 2,63 → 1,47 | 0,21¹ | 0 → 0 | 40 → 24 | 7 → 7 | 15 → 15 | 0 → 0 |
| «Bugungi ishlar» | 2,43 → 1,41 | 0,22¹ | 0 → 0 | 40 → 32 | 7 → 7 | 11 → 11 | 0 → 0 |

**4G, telefon, birinchi ochilish** (oldin → keyin)

| Sahifa | Ochildi, s | LCP, s | CLS | INP, ms | So‘rov | Hajm, KB | JS, KB |
|---|---|---|---|---|---|---|---|
| Kirish | 2,21 → 1,01 | 0,34¹ | 0 → 0 | 32 → 24 | 28 → 25 | 1018 → 368 | 880 → 229 |
| «Bugun», asl | 2,54 → 1,55 | 0,35¹ | 0,17 → 0 | 104 → 64 | 34 → 35 | 1042 → 440 | 880 → 277 |
| «Bugun», «Daftar» | 2,53 → 1,56 | 1,35 | 0,01 → 0 | 72 → 56 | 41 → 42 | 1232 → 631 | 880 → 279 |
| Kurslar | 2,28 → 1,6 | 0,36¹ | 0 → 0,01 | 88 → 56 | 33 → 35 | 1041 → 471 | 880 → 309 |
| Dars | 3,56 → 2,29 | 2,17 | 0,2 → 0 | 136 → 96 | 52 → 52 | 1322 → 743 | 1047 → 318 |
| Kutubxona | 2,88 → 1,62 | 0,36¹ | 0,7 → 0 | 32 → 24 | 35 → 35 | 1045 → 427 | 880 → 261 |
| Xizmatlar | 2,78 → 1,55 | 0,36¹ | 0 → 0 | 24 → 24 | 48 → 48 | 1064 → 458 | 880 → 273 |
| «Bugungi ishlar» | 2,42 → 1,73 | 0,37¹ | 0 → 0 | 48 → 32 | 34 → 39 | 1042 → 511 | 880 → 349 |

**4G, telefon, takroriy ochilish** (oldin → keyin)

| Sahifa | Ochildi, s | LCP, s | CLS | INP, ms | So‘rov | Hajm, KB | JS, KB |
|---|---|---|---|---|---|---|---|
| Kirish | 1,71 → 0,69 | 0,22¹ | 0 → 0 | 24 → 24 | 3 → 3 | 6 → 6 | 0 → 0 |
| «Bugun», asl | 2,09 → 1 | 0,24¹ | 0,17 → 0,01 | 104 → 72 | 7 → 7 | 11 → 11 | 0 → 0 |
| «Bugun», «Daftar» | 1,91 → 1 | 0,24¹ | 0,01 → 0 | 80 → 56 | 14 → 14 | 14 → 14 | 0 → 0 |
| Kurslar | 2,05 → 0,96 | 0,23¹ | 0 → 0 | 96 → 48 | 6 → 6 | 10 → 10 | 0 → 0 |
| Dars | 2,9 → 1,93 | 1,6 | 0,2 → 0 | 112 → 96 | 17 → 14 | 62 → 61 | 1 → 1 |
| Kutubxona | 2,34 → 1,11 | 0,21¹ | 0,7 → 0 | 32 → 24 | 7 → 7 | 12 → 12 | 0 → 0 |
| Xizmatlar | 2,21 → 1,39 | 0,22¹ | 0 → 0 | 32 → 24 | 7 → 7 | 15 → 15 | 0 → 0 |
| «Bugungi ishlar» | 1,99 → 1,38 | 0,22¹ | 0 → 0 | 56 → 32 | 7 → 7 | 11 → 11 | 0 → 0 |

**Kompyuter, birinchi ochilish** (oldin → keyin)

| Sahifa | Ochildi, s | LCP, s | CLS | INP, ms | So‘rov | Hajm, KB | JS, KB |
|---|---|---|---|---|---|---|---|
| Kirish | 0,98 → 0,35 | 0,12¹ | 0 → 0 | 16 → 16 | 28 → 25 | 1018 → 368 | 880 → 229 |
| «Bugun», asl | 0,92 → 0,41 | 0,13¹ | 0 → 0,01 | 0 → 0 | 43 → 44 | 1054 → 452 | 880 → 277 |
| «Bugun», «Daftar» | 0,96 → 0,38 | 0,61 | 0 → 0 | 0 → 0 | 41 → 42 | 1232 → 631 | 880 → 279 |
| Kurslar | 0,91 → 0,36 | 0,1¹ | 0 → 0,01 | 0 → 0 | 42 → 44 | 1053 → 482 | 880 → 309 |
| Dars | 1,54 → 0,9 | 0,74 | 0,12 → 0 | 40 → 40 | 52 → 52 | 1322 → 743 | 1047 → 318 |
| Kutubxona | 0,99 → 0,4 | 0,39 | 0,21 → 0 | 24 → 24 | 35 → 35 | 1045 → 427 | 880 → 261 |
| Xizmatlar | 0,96 → 0,38 | 0,12¹ | 0 → 0 | 16 → 32 | 49 → 49 | 1065 → 459 | 880 → 273 |
| «Bugungi ishlar» | 1 → 0,43 | 0,14¹ | 0,07 → 0 | 48 → 24 | 34 → 40 | 1042 → 513 | 880 → 349 |

**Kompyuter, takroriy ochilish** (oldin → keyin)

| Sahifa | Ochildi, s | LCP, s | CLS | INP, ms | So‘rov | Hajm, KB | JS, KB |
|---|---|---|---|---|---|---|---|
| Kirish | 0,39 → 0,18 | 0,06¹ | 0 → 0 | 16 → 16 | 3 → 3 | 6 → 6 | 0 → 0 |
| «Bugun», asl | 0,48 → 0,25 | 0,06¹ | 0 → 0 | 0 → 0 | 7 → 7 | 11 → 11 | 0 → 0 |
| «Bugun», «Daftar» | 0,4 → 0,22 | 0,51 | 0 → 0 | 0 → 0 | 14 → 14 | 14 → 14 | 0 → 0 |
| Kurslar | 0,36 → 0,21 | 0,06¹ | 0 → 0 | 0 → 0 | 6 → 6 | 10 → 10 | 0 → 0 |
| Dars | 1,03 → 0,92 | 0,51 | 0,12 → 0 | 32 → 40 | 17 → 14 | 62 → 61 | 1 → 1 |
| Kutubxona | 0,48 → 0,31 | 0,33 | 0,21 → 0 | 24 → 24 | 7 → 7 | 12 → 12 | 0 → 0 |
| Xizmatlar | 0,55 → 0,3 | 0,06¹ | 0 → 0 | 24 → 32 | 7 → 7 | 15 → 15 | 0 → 0 |
| «Bugungi ishlar» | 0,61 → 0,32 | 0,06¹ | 0,07 → 0 | 32 → 32 | 7 → 7 | 11 → 11 | 0 → 0 |
