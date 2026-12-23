# 11 — Tezlik va birinchi pilot: boshlashdan oldingi holat (2026-12-23)

Bu tayyorgarlik hujjati. **11-topshiriq hali boshlanmagan**, sayt kodi o‘zgarmagan. Prompt matni: `../prompts/11-tezlik.txt`.

## O‘lchov sharti

- Kod: `claude/bold-hypatia-4zksoh`, `1e50be3` (UZCLOUD’ga boradigan versiya), ishlab chiqarish yig‘ilmasi, mustaqil rejim.
- Mahalliy server va bo‘sh PostgreSQL, sun’iy talaba va administrator. **Laboratoriya o‘lchovi**: haqiqiy foydalanuvchilar (p75), haqiqiy server va kompyuter ekrani o‘lchanmagan.
- Telefon 390×844, 4× sekin protsessor, bo‘sh kesh, har sahifa 3 marta, o‘rtachasi. «4G»: 60 ms, 9 Mbit/s. «Sekin 4G»: 150 ms, 1,6 Mbit/s.
- Skript: `olchov.cjs`.

## Natija

| Sahifa | Ochildi (4G) | CLS | So‘rovlar | Jami | JS | CSS |
|---|---|---|---|---|---|---|
| Kirish | 2,2 s | 0 | 28 | 999 KB | 864 KB | 113 KB |
| Bosh sahifa | 2,4 s | 0 | 37 | 1021 KB | 864 KB | 113 KB |
| Kurs | 2,7 s (LCP 2,4 s) | 0 | 39 | 1032 KB | 873 KB | 113 KB |
| Dars (1-mavzu) | 2,3 s (LCP 3,3 s) | **0,199** | 51 | 1302 KB | 1034 KB | 140 KB |
| Administrator bosh sahifasi | 2,3 s | 0 | 37 | 1020 KB | 864 KB | 113 KB |

Sekin 4G: kirish **6,6 s**, bosh sahifa **6,7 s**. Dars sahifasi bo‘sh kesh bilan o‘lchanmay qoldi (vaqt yetmadi); iliq keshda LCP 4,0 s.

Kirish, bosh sahifa va administrator sahifasida brauzerning LCP qiymati (0,4 s) yuklanish logotipiga tegishli va aldamchi, shuning uchun jadvalda «ochildi» vaqti berilgan. Bosish kechikishi (INP) bu skriptda ishonchli o‘lchanmadi.

## Eng qimmat uchta sabab

1. **JS hajmi.** `components/shell.tsx` hamma bo‘limni bir yo‘la yuklaydi: administrator, xizmatlar, kutubxona, import, zaxira sahifalari kirish oynasida ham keladi. Eng katta bo‘lak 338 KB. Mustaqil rejimda ishlatilmaydigan Firebase kirish kodi bilan birga yana 86 KB bo‘lak yuklanadi.
2. **Dars sahifasi sakraydi.** Matn kech kelib, slayd 399 → 195 px ga suriladi (0,15) va o‘quvchi 118 → 171 px (0,05). Me’yor ≤ 0,1.
3. **Alohida-alohida so‘rovlar.** Bosh sahifa `/api/platform` ga 6 marta murojaat qiladi: asosiy javob, `news`, `newsSeen`, `academic` va ikki marta `premium` (modul yopiq bo‘lsa ham, ikkalasi 404).

## Kodda hozir bor va yo‘q narsalar

- Bor: statik fayllar keshi, versiyali fayllarga 1 yillik kesh, shaxsiy API javobiga `private, no-store`, ulanishlar havzasi (10 ta), service worker faqat oflayn sahifani saqlaydi, kuchsiz qurilmada bezak animatsiyasi o‘chadi.
- Yo‘q: foydalanuvchi o‘zi yoqadigan yengil rejim, yuklama sinovi (50/100/300 foydalanuvchi) skripti.
- Tekshirilmagan: ro‘yxatlarni sahifalash va indekslar yetarliligi (minglab yozuv bilan).

## Reja

1. Bo‘limlarni ochilganda yuklash, Firebase kodini mustaqil rejimda yuklamaslik.
2. Dars sahifasida joyni oldindan band qilish (CLS ≤ 0,1).
3. Takroriy so‘rovlarni birlashtirish, yopiq modulga so‘rov yubormaslik.
4. Yengil rejim: sekin internetda o‘zi yoqiladi, sozlamadan ham yoqiladi.
5. Yuklama sinovi: avval mahalliy, haqiqiy serverda faqat egasining ruxsati bilan.
6. Pilot tekshiruvi: dars, ikkita Arena rejimi, yordam, administrator navbati, zaxiradan tiklash.
7. Oldingi va keyingi natija — shu skript bilan, telefon va kompyuterda.

## Boshlashdan oldin kerak

- Ish UZCLOUD versiyasi ustida bo‘lishi shart. Uning tarmog‘i bu tarmoq bilan faqat `docs/unistay/STATUS.md` da to‘qnashadi.
- Egasining qarori: haqiqiy serverda yuklama sinovi va pilot guruhi.
