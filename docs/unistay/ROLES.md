# UniStay — rollar va ruxsatlar

03-topshiriq. Kim, qaysi ma’lumotga, qanday amal bilan kira oladi.

- **Manba:** `studyquest/lib/unistay/permissions.ts`. Server faqat shu jadval bo‘yicha ruxsat beradi.
- **Tekshirish:** `studyquest/lib/server/unistay/access.ts`.
- **Moslik:** sinov (`tests/unistay-accounts.test.ts`) bu hujjatdagi jadval kod bilan bir xilligini tekshiradi. Jadvalni o‘zgartirsangiz, ikkalasini birga yangilang.

## Asosiy qoidalar

1. **Faqat aniq ruxsat.** Jadvalda yozilmagan amal yopiq. Notanish rol mehmon deb hisoblanadi.
2. **Qamrov har so‘rovda bazadan olinadi.**
   - O‘qituvchi guruhdan olinsa yoki talaba boshqa guruhga o‘tsa, eski ruxsat keyingi so‘rovdayoq tugaydi.
   - Seans yoki keshda ruxsat saqlanmaydi.
3. **Begona yozuv — «Topilmadi».**
   - Boshqa foydalanuvchining yozuviga ruxsat bo‘lmasa, javob `404 Topilmadi`.
   - Bu javob yozuv umuman yo‘q bo‘lgandagi javob bilan bir xil. Ism, baho, guruh va hatto yozuv borligi ham oshkor bo‘lmaydi.
4. **Xodimga ikki bosqichli kirish shart.**
   - Xodim rollari: o‘qituvchi, mentor, ijrochi, moderator, admin.
   - Ikkinchi bosqichni yoqmaguncha o‘z hisobidan tashqari hech narsaga kira olmaydi: `403 MFA_REQUIRED`.
   - O‘ziga tegishli narsa ochiq qoladi: kabineti, dizayni, o‘z buyurtma va xaridlari. Boshqa odamning yozuvi va xodim amali — yo‘q.
5. **Har tuzatish jurnalga yoziladi.**
   - Rol, guruh, holat va baho o‘zgarishi sabab va mas’ul bilan `corrections` jadvaliga tushadi.
   - Ilova bu jadvalni o‘zgartira ham, o‘chira ham olmaydi.
6. **Maxfiylik bepul.** Maxfiylik va xavfsizlik pullik obunaga bog‘liq emas.

## Qamrov

| Qamrov | Ma’nosi |
| --- | --- |
| `public` | Hamma uchun ochiq ma’lumot (katalog) |
| `own` | Faqat o‘zining yozuvi |
| `group` | O‘zi va o‘ziga biriktirilgan guruhlar talabalari (`group_staff`) |
| `assigned` | Faqat o‘ziga vakolat berilgan obyekt: ijrochi — o‘z buyurtmasi, mentor — o‘z shogirdi (18-topshiriq) |
| `all` | Hammasi (faqat administrator) |

## Jadval

Amallar: `read` — ko‘rish, `create` — yaratish, `update` — o‘zgartirish, `delete` — o‘chirish. «—» — ruxsat yo‘q.

| Resurs | Mehmon | Mustaqil foydalanuvchi | Foydalanuvchi | O‘qituvchi | Mentor | Ijrochi | Hamkor | Moderator | Administrator |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Kurslar katalogi | `read:public` | `read:public` | `read:public` | `read:public` | `read:public` | `read:public` | `read:public` | `read:public` | `read:public create:all update:all delete:all` |
| Profil | — | `read:own update:own` | `read:own update:own` | `read:own update:own` | `read:own update:own` | `read:own update:own` | `read:own update:own` | `read:own update:own` | `read:all update:all` |
| Kirish seanslari | — | `read:own delete:own` | `read:own delete:own` | `read:own delete:own` | `read:own delete:own` | `read:own delete:own` | `read:own delete:own` | `read:own delete:own` | `read:all delete:all` |
| Baho, ball, urinish | — | `read:own` | `read:own` | `read:group update:group` | `read:assigned` | `read:own` | `read:own` | `read:own` | `read:all update:all` |
| Shaxsiy fayllar | — | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:group create:own delete:own` | `read:own create:own delete:own` | `read:assigned create:own delete:own` | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:all create:own delete:all` |
| Xizmat buyurtmalari | — | `read:own create:own` | `read:own create:own` | — | — | `read:assigned update:assigned` | — | — | `read:all update:all` |
| Foydalanuvchilar ro‘yxati | — | — | — | `read:group create:group` | `read:assigned` | — | — | — | `read:all create:all update:all` |
| Guruhlar | — | — | — | `read:group` | — | — | — | — | `read:all create:all update:all delete:all` |
| Rollar | — | — | — | — | — | — | — | — | `read:all update:all` |
| Taklif va tiklash havolasi | — | — | — | `create:group` | — | — | — | — | `create:all` |
| Tuzatishlar jurnali | — | — | — | `read:group` | — | — | — | — | `read:all` |
| Hisobni o‘chirish so‘rovi | — | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:own create:own delete:own` | `read:all create:own update:all delete:own` |
| Reyting | — | `read:group` | `read:group` | `read:group` | — | — | — | `read:all` | `read:all` |
| Audit jurnali | — | — | — | — | — | — | — | — | `read:all` |
| Zaxiralar | — | — | — | — | — | — | — | — | `read:all create:all` |
| Eski akkauntlar importi | — | — | — | — | — | — | — | — | `read:all create:all update:all delete:all` |

Zaxira arxivini yuklab olish uchun administrator parolini va ikki bosqichli kirish kodini qayta kiritadi. Har yuklab olish audit jurnaliga yoziladi (`backup.download`).

**Premium dizaynlar (06).** Dizayn tanlovi faqat o‘ziniki (`own`): talaba o‘zi uchun «Daftar»ni yoqadi yoki asl dizaynga qaytadi. Premium dizaynni faqat faol Premium obunachi saqlaydi; buni server obuna davridan tekshiradi. Rol, chek, havola yoki brauzer xotirasi Premium bermaydi. Administrator «Hamma foydalanuvchilar»ni tanlasa — Premiumsiz har kim saqlaydi (o‘qituvchi va administrator ham); aks holda xodim dizaynni faqat ko‘rib chiqadi. Modulni ochish va yopish, kim foydalanishi, standart dizayn va har dizayn uchun rasm yuklash — faqat administrator.

Eski akkauntlar importida ham shunday: yozishni tasdiqlash va partiyani bekor qilish uchun parol va ikki bosqichli kirish kodi qayta so‘raladi. Har qaror audit jurnaliga yoziladi (`import.*`). Talaba o‘zining eski tarixini profilida ko‘radi («Baho, ball, urinish» — `read:own`).

## Vakolatlar (10)

Vakolat — asosiy rolga qo‘shimcha beriladigan aniq vazifa. Hech bir vakolat o‘z-o‘zidan yoqilmaydi: uni bosh administrator «Sayt boshqaruvi → Xodimlar va vakolatlar»da beradi yoki oladi.

| Vakolat | Nimaga kiradi | Nimaga kira olmaydi |
| --- | --- | --- |
| Kutubxona mas’uli | Kutubxona materiallari: qo‘shish, yangilash, nashr, arxiv, material bo‘yicha muammo xabarlari | Talabalar, baholar, to‘lovlar, buyurtmalar |
| Xizmat ijrochisi | Faqat o‘ziga biriktirilgan buyurtma: yozishma, fayl, holat | Boshqa buyurtmalar, to‘lov cheki, mijoz telefoni va e-pochtasi |
| Yordam xodimi | Administratorlarga kelgan yoki o‘ziga biriktirilgan savol va xabarlar | Baholar, to‘lovlar, buyurtmalar |
| Moderator | Tekshiruvga yuborilgan material va muammo xabarlari | Baholar, to‘lovlar, buyurtmalar, yozishmalar |
| Grant kirituvchi | Grant yozuvini kiritadi, tahrirlaydi, tekshiruvga yuboradi (17) | Tekshirish, saytga chiqarish, foydalanuvchilarning moslik ma’lumoti va qoralamasi |
| Grant tekshiruvchi | Rasmiy manbani solishtiradi, tasdiqlaydi, tuzatishga qaytaradi, 30 kunda qayta tekshiradi | O‘zi oxirgi tahrir qilgan yozuvni tekshirish, saytga chiqarish |
| Grant nashrchi | Tekshirilgan yozuvni saytga chiqaradi va saytdan oladi | Kiritish, tekshirish |
| Pasport hujjatlari tekshiruvchisi | Odam o‘zi tekshiruvga yuborgan bitta yozuv va uning hujjatini ochadi, tasdiqlaydi yoki sababi bilan qaytaradi (19) | O‘z yozuvini tasdiqlash, yuborilmagan yozuvlar, aloqa ma’lumoti, CV, havola, ball va baho |

- **Bosh administrator** — sayt egasi. Firebase rejimida tasdiqlangan kirish bo‘yicha aniqlanadi. Mustaqil rejimda `STUDYQUEST_ADMIN_UIDS` dagi hisob, u bo‘sh bo‘lsa — birinchi yaratilgan administrator.
- Administrator rolini berish yoki olish ham faqat bosh administratorda. Oddiy administrator qolgan boshqaruv ishlarini bajaradi.
- Vakolat har so‘rovda bazadan tekshiriladi. Olinsa, keyingi so‘rovdayoq yopiladi.
- Mustaqil rejimda vakolat faqat xodim roliga beriladi va ikki bosqichli kirish shart. «Ijrochi» va «Moderator» rollari shu nomdagi vakolatni o‘zi beradi.
- Kod: `studyquest/lib/admin/duties.ts`, `studyquest/lib/server/admin/duties.ts`. Sinov: `studyquest/tests/admin-duties.test.ts`.

## Shaxsiy kabinet (12-topshiriq)

- `GET /api/cabinet` — kirgan odamning faqat o‘z buyurtmalari, savollari, suhbat holati, kitoblari va sertifikatlari. So‘rovda boshqa odamni ko‘rsatib bo‘lmaydi. Kirmagan odamga `401`, modul yopiq bo‘lsa `404`.
- `POST /api/cabinet` — faqat o‘z suhbati yoki buyurtma xabarini «o‘qildi» deb belgilaydi.
- O‘qituvchi va administratorga kelgan savollar bu yerda chiqmaydi, ular «Bugungi ishlar»da.
- `GET`, `POST`, `DELETE /api/cabinet/photo` — profil rasmi, faqat o‘ziniki. Kimniki ekani seansdan olinadi, so‘rovda boshqa odamni ko‘rsatib bo‘lmaydi. Rasm o‘qituvchi va administratorga ham berilmaydi, «Fayllar»da ko‘rinmaydi va imzoli havolasi yo‘q. Kirmagan odamga `401`, modul yopiq bo‘lsa `404`. Bir soatda 20 tagacha yuklash.
- Guruh, kursga yozilish va pullik kirish huquqi alohida tekshiriladi: guruhsiz odam bepul kursni o‘qiydi, lekin guruh reytingi unga yopiq; guruh a’zoligi pullik kursni ochmaydi, agar shu guruhga ruxsat berilmagan bo‘lsa.

## Qidiruv (13-topshiriq)

- `POST /api/search` — mehmon ham, kirgan odam ham. Kim so‘rayotgani seansdan olinadi, so‘rovda boshqa odam yoki guruhni ko‘rsatib bo‘lmaydi. Modul yopiq bo‘lsa `404`.
- Mehmon faqat hammaga ochiq narsani topadi. Pullik va yopiq darsning nomi chiqadi, matni qidirilmaydi.
- Foydalanuvchi: o‘ziga ochiq kurslar, darslar, kitoblar va o‘ziga atalgan e’lonlar. Guruh e’loni faqat shu guruh a’zosiga chiqadi.
- O‘qituvchi: hammaga yoki o‘qituvchilarga atalgan e’lonlar. Guruhga atalgan e’lon unga qidiruvda chiqmaydi, soni ham ko‘rinmaydi.
- Buyurtma, suhbat, savol-javob matni, test savollari va javoblari hech kimga, administratorga ham qidiruvda chiqmaydi.

## Foydalanish statistikasi (11-topshiriq)

- `GET /api/admin/usage` — faqat administrator (ikki bosqichli kirish bilan). O‘qituvchi, xodim va foydalanuvchiga `403`.
- `POST /api/usage` — kirgan foydalanuvchining brauzeri bosqich nomini yuboradi. Kim yuborgani yozilmaydi. Administrator, o‘qituvchi va boshqa xodim rollaridan kelgan hodisa sanalmaydi.
- Modul yopiq bo‘lsa ikkalasi ham `404`, brauzer hech narsa yubormaydi.

## To‘lov va moliya (15-topshiriq)

- `GET`, `POST /api/pay` — kirgan odamning faqat o‘z buyurtmasi. Xaridor kimligi seansdan, narx serverdan olinadi, so‘rovdagi summa narxni o‘zgartirmaydi. Chekni buyurtma egasi va moliyaviy vakolatli administrator ochadi; boshqaga `404`, umumiy keshga tushmaydi.
- `GET`, `POST /api/finance` — faqat moliyaviy vakolati bor administrator, ikki bosqichli kirish bilan. O‘qituvchi, ijrochi, vakolatsiz administrator va foydalanuvchiga `403`.
- Vakolatni bosh administrator beradi va oladi, parol va kod bilan qayta tasdiqlaydi. Rekvizit, usullar, ulush va qoidalar ham shunday tasdiqlanadi.
- Ijrochi buyurtmasida pul ma’lumotini, chekni va to‘lovchi ismini ko‘rmaydi.
- `POST /api/provider/click`, `/api/provider/payme` — faqat provayder imzosi bilan. Modul yopiq yoki kalit yo‘q bo‘lsa `404`.
- Qarorlar va pul yozuvlari o‘zgartirilmaydi va o‘chirilmaydi: ilova roli bazada faqat qo‘sha oladi.

## O‘qituvchi kurslari (16-topshiriq)

- `GET`, `POST /api/teacher-courses` — o‘qituvchi faqat o‘z kurslari: yaratish, tahrirlash, ko‘rikka yuborish. Begona kursga `404`. Tasdiqlash, qaytarish, nashr va arxiv — faqat administrator.
- `GET /api/course-file` — har so‘rovda kursga kirish huquqi tekshiriladi, pullik kursda xarid yoki ruxsat ham.
- Kurs jurnali: o‘qituvchi faqat o‘ziga biriktirilgan guruhni ko‘radi. Kurs muallifligi begona guruhni ochmaydi.
- `GET /api/trial-lesson` — mehmonga ham ochiq, lekin faqat administrator nashrda tasdiqlagan dars va ilova. Test, qolgan darslar va fayllarga `404`.

## Buyurtma yordami, daromad, promokod, taklif va ariza (16.1-topshiriq)

| Manzil | Kim | Nima qila oladi |
| --- | --- | --- |
| `/api/order-care` | Buyurtma egasi | O‘z buyurtmasining namunasi, tuzatish, murojaat va qaytarish so‘rovi |
| | Ijrochi | Faqat o‘ziga biriktirilgan ish bo‘yicha javob |
| | Administrator | Shu buyurtma shartlari, versiyalari va nizoga oid yozishma, qaror. Pulni qaytarishni faqat moliyaviy administrator ma’qullaydi. O‘z murojaati bo‘yicha qaror chiqara olmaydi |
| `/api/earnings` | Ijrochi, o‘qituvchi | Faqat o‘z ishlari, sotuvlari, ulushi va yechish so‘rovlari. Xaridorning ismi ko‘rinmaydi |
| | Moliyaviy administrator | Yechish so‘rovlari bo‘yicha qaror, o‘zinikidan tashqari |
| `/api/promo-codes` | Moliyaviy administrator | Kod yaratish, tahrirlash, to‘xtatish. Boshqaga `403` |
| `/api/referral` | Kirgan odam | O‘z havolasi va mukofoti. Do‘stining ismi, xaridi va to‘lovi ko‘rinmaydi |
| | Moliyaviy administrator | Shubhali mukofot bo‘yicha qaror |
| `/api/teacher-apply` | Kirgan odam | O‘z arizasi va hujjatlari |
| | Administrator | Yuborilgan ariza. Qoralamadagi hujjatni ko‘rmaydi, har ochishi jurnalga yoziladi. O‘z arizasi bo‘yicha qaror chiqara olmaydi |

- Asl fayl to‘lov to‘liq tasdiqlanmaguncha buyurtmachiga hech bir so‘rovda qaytmaydi: na id, na manzil. Begona odamga har doim `404`.
- Ariza yuborish hech qanday vakolat bermaydi. Vakolatni faqat administrator parol va kod bilan bir marta qo‘shadi. Kursni nashr qilish va guruh biriktirish alohida tasdiqlanadi.
- Moliyaviy qaror va vakolat berish faqat ikki bosqichli kirish bilan. Pulga tegishli qarorda parol va kod qayta so‘raladi. Qaror `decision_log` ga yoziladi. Ilova bu jadvalni o‘zgartira olmaydi.
- Modul yopiq bo‘lsa shu manzillarning hammasi `404 MODULE_DISABLED`.

## Arena: savollar blankasi

| Kim | Nima qila oladi |
| --- | --- |
| Kirgan odam | O‘z blankasini tuzadi, tahrirlaydi, o‘chiradi, kutubxonaga qo‘yadi va qaytarib oladi (40 tagacha blanka, har birida 50 tagacha savol). Kutubxonadagi blanka bilan o‘ynaydi yoki o‘yin tashkil etadi |
| Boshqa odam | Shaxsiy blankani ko‘rmaydi: ro‘yxatda ham, havolada ham, o‘yin ochishda ham `404`. Kutubxonadagi blankada savollar namunasi bor, to‘g‘ri javob va egasining logini yo‘q |
| Moderator vakolati bor xodim, administrator | Blankani sababini yozib kutubxonadan yashiradi va qaytaradi, savollarini javobi bilan tekshiradi. Ikki bosqichli kirish shart, amal xodimlar jurnaliga yoziladi. Birovning blankasini tahrirlay olmaydi. Shaxsiy blankani ko‘rmaydi |

- `POST /api/arena/rasm` — kirgan odam, faqat `question-bank` ochiq bo‘lsa. Blankaga faqat o‘zi yuklagan rasm qo‘yiladi. `GET /api/arena/rasm/<kalit>` — faqat kirgan va Arena ochiq odamga, mehmonga `401`.
- «Bir o‘zim» va «Men ham o‘ynayman» o‘yinlari har doim ballsiz: tashkilotchi savollarni oldindan bilishi mumkin.
- Administrator birovning xonasini kuzata oladi va to‘xtata oladi. Kod bilan qo‘shilsa, oddiy ishtirokchi bo‘ladi va javobni oldindan ko‘rmaydi.

## Grantlar katalogi (17-topshiriq)

| Kim | Nima qila oladi |
| --- | --- |
| Mehmon | Chiqarilgan imkoniyatlarni ko‘radi va filtrlaydi |
| Kirgan odam | Saqlaydi, o‘z hujjatlar ro‘yxati, qoralamasi va eslatmasini yuritadi. Rozilik bersa, moslikni ko‘radi. Bularni faqat o‘zi ko‘radi |
| Grant vakolatlari | Yuqoridagi jadvalda. Uchalasi bitta odamga ham berilishi mumkin, lekin o‘z tahririni baribir o‘zi tekshira olmaydi |
| Administrator | Uchala ishni ham qiladi. O‘zi kiritganini tekshirsa, buni alohida belgilaydi va u tarixda qoladi. Qayta tekshirish muddatini (7–180 kun) faqat administrator o‘zgartiradi |

- Xodim ishi: `#ishlar/grantlar`, ikki bosqichli kirish shart. Har amal versiya bilan tekshiriladi va jurnalga yoziladi.
- Xodimlar kim nimani saqlaganini, moslik ma’lumotini va qoralamani ko‘rmaydi, faqat saqlaganlar sonini ko‘radi.

## Yutuqlar pasporti, CV va havola (19-topshiriq)

| Kim | Nima qila oladi |
| --- | --- |
| Mehmon | Faqat egasi bergan havola orqali egasi tanlagan nusxani ko‘radi. Sertifikat raqami yoki QR bilan faqat sertifikatning o‘zini tekshiradi |
| Kirgan odam (kurssiz ham) | O‘z yozuvlarini kiritadi, hujjatini tekshiruvga yuboradi, CV tayyorlaydi, bitta havola ochadi, yangilaydi va yopadi |
| Pasport hujjatlari tekshiruvchisi | Yuqoridagi jadvalda. Faqat navbatdagi yozuvni ko‘radi, qaror chiqqach fayl unga ham yopiladi |
| Administrator | Hujjat tekshiruvi (o‘zinikidan tashqari), sertifikatni bekor qilish va qayta amalga kiritish |

- Xodim ishi: `#ishlar/pasport`, ikki bosqichli kirish shart. Hujjat ochilmaguncha «Tasdiqlash» tugmasi ishlamaydi.
- Havola ruxsati va sertifikat QR’i alohida: QR portfolioni ochmaydi, havola esa ball va guruhni ko‘rsatmaydi.
- Administrator va o‘qituvchi ham boshqa odamning yopiq pasporti, CV’si yoki havola manzilini saytdan ocholmaydi.

## Hali yo‘q yoki keyingi topshiriqlarda

- **Mentor qamrovi (`assigned`).** Mentor–shogird bog‘lanishi 18-topshiriqda yaratiladi. Hozir mentor faqat o‘z hisobini ko‘radi.
- **Ball tuzatish.** Eski ballar 05-topshiriqda turlarga ajratildi: akademik, o‘qituvchi bahosi, amaliyot, XP, sertifikat. Ballni qo‘lda tuzatish — 12-topshiriqda. Test natijasini tuzatish hozir bor.
- **Hamkor va moderator.** Ularning bo‘limlari (bozor, chegirmalar) 20–21-topshiriqlarda.
