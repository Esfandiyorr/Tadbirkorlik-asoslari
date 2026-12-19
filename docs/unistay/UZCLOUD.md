# UniStay — UZCLOUD serverida ishga tushirish va qayta ishga tushirish

Bu yo‘riqnoma 02-topshiriq bo‘yicha qurilgan **mustaqil asos** uchun. Mustaqil rejimda sayt Firebase, Google va Vercel xizmatlarisiz ishlaydi. Ma’lumot PostgreSQL’da saqlanadi, kirish saytning o‘z login va paroli bilan.

> **Tasdiq talab qilinadi.** Server sotib olish, DNS’ni o‘zgartirish, saytni yangi serverga ko‘chirish va haqiqiy bazani import qilish — faqat egasining aniq ruxsati bilan. Bu yo‘riqnomadagi buyruqlar shu ruxsatdan keyin bajariladi.

## 1. Tuzilish

Hammasi bitta virtual serverda, Docker Compose bilan (`deploy/uzcloud/compose.yaml`):

| Xizmat | Vazifasi | Tarmoq |
|---|---|---|
| `caddy` | HTTPS (Let’s Encrypt sertifikatini o‘zi oladi va yangilaydi), ilovaga yo‘naltirish | internet (80, 443) + ichki |
| `app` | Next.js ilova, `UNISTAY_BACKEND=postgres` | faqat ichki |
| `worker` | navbat ishlari (eski seanslarni tozalash va h.k.) — Vercel Cron o‘rniga | faqat ichki |
| `migrate` | bir martalik: baza migratsiyalari; `app` va `worker` undan keyin ishga tushadi | faqat ichki |
| `db` | PostgreSQL 16, tashqariga port ochilmagan | faqat ichki |

Ichki tarmoq internetga chiqmaydi. Ilova, ishchi va baza tashqi xizmatlarga umuman ulana olmaydi. Faqat Caddy internetga ochiq.

Redis yo‘q: navbat PostgreSQL’da (`jobs` jadvali). O‘lchangan ehtiyoj paydo bo‘lsa, keyin qo‘shiladi.

Fayllar `files` hajmida (`/data/files`) saqlanadi. Ular to‘g‘ridan-to‘g‘ri havola bilan ochilmaydi, faqat ruxsatni tekshiradigan API orqali beriladi.

### Baza rollari

| Rol | Huquqi | Qayerda ishlatiladi |
|---|---|---|
| `postgres` | superfoydalanuvchi | faqat baza ichidagi xizmat ishlari; ilova ishlatmaydi |
| `unistay_owner` | jadvallar egasi | faqat migratsiya (`migrate` xizmati) |
| `unistay_app` | faqat o‘qish va yozish | ilova va ishchi |

`unistay_app` uchun cheklovlar:

- jadval yarata va o‘chira olmaydi;
- audit jurnalini o‘zgartira va o‘chira olmaydi;
- rollar ro‘yxatini va migratsiyalar jadvalini o‘zgartira olmaydi.

Rollar bo‘sh baza birinchi marta yaratilganda `deploy/uzcloud/db/10-unistay-roles.sh` skripti bilan bir marta yaratiladi.

## 2. Server hajmi — faqat boshlang‘ich taxmin

**2 vCPU, 4 GB xotira, 50–80 GB SSD** — bu o‘lchanmagan, dastlabki taxmin. Kodda narx, server manzili yoki kalit yo‘q.

Sotib olishdan oldin UZCLOUD’ning rasmiy sahifasidan va yozma javobidan quyidagilarni tekshiring:

- [ ] Tarif: vCPU, xotira, disk turi (SSD/NVMe) va hajmi, oylik narx (QQS bilan).
- [ ] Joylashuv: ma’lumot markazi O‘zbekistonda, qaysi shaharda.
- [ ] Zaxira: avtomatik disk nusxasi bormi, qanchalik tez-tez, necha kun saqlanadi, tiklash qanday bajariladi, narxi.
- [ ] Trafik: oylik chegara, chegaradan oshsa narxi yoki tezlik cheklovi; xalqaro trafik alohidami.
- [ ] Doimiy (statik) IPv4 manzil beriladimi.
- [ ] 80 va 443 portlar ochiqmi; SSH kaliti bilan kirish mumkinmi.
- [ ] Ubuntu 24.04 LTS yoki Debian 12 obrazi bormi.
- [ ] Shartnoma va to‘lov tartibi; tarifni keyin oshirish mumkinmi.

Natijani shu bo‘limga yozib qo‘ying (sana bilan). Ishga tushgandan keyin 2–4 hafta haqiqiy yuklama o‘lchanadi va tarif shunga qarab tanlanadi.

## 3. Birinchi o‘rnatish

Server tayyor bo‘lgach (egasining tasdig‘i bilan), SSH orqali bajariladi.

**1. Docker’ni o‘rnating.** Rasmiy yo‘riqnoma: <https://docs.docker.com/engine/install/>. Compose plagini ham kerak.

**2. Kodni oling:**

```sh
git clone https://github.com/Esfandiyorr/Tadbirkorlik-asoslari.git unistay
cd unistay/deploy/uzcloud
```

**3. Sozlamalar faylini yarating.** Fayl git’ga qo‘shilmaydi va chatga yuborilmaydi.

```sh
cp .env.example .env
chmod 600 .env
openssl rand -hex 32   # har bir parol va PLATFORM_ACCESS_SECRET uchun alohida
nano .env              # UNISTAY_DOMAIN, ACME_EMAIL va parollarni yozing
```

**4. Obrazni yig‘ing va ishga tushiring:**

```sh
docker compose build
docker compose up -d
docker compose ps        # db, app, worker «healthy/running»; migrate «exited (0)»
docker compose logs migrate
```

Migratsiya jurnalida `qo‘llandi: 0001_core.sql` va `qo‘llandi: 0002_accounts.sql` ko‘rinishi kerak.

**5. Birinchi administratorni yarating.** Parol buyruq qatorida berilmaydi — so‘ralganda yoziladi.

```sh
docker compose exec app node scripts/unistay-user.mjs --login admin --name "Administrator" --role admin
```

Birinchi kirishdan keyin: **Profil → Ikki bosqichli kirish → Sozlash**. Telefondagi autentifikator ilova (Google Authenticator, Microsoft Authenticator, Aegis va h.k.) QR kodni skanerlaydi. Zaxira kodlarni yozib oling. Xodim (o‘qituvchi, mentor, ijrochi, moderator, administrator) buni yoqmaguncha talabalar ma’lumotini ko‘rmaydi — server `403 MFA_REQUIRED` qaytaradi.

**O‘qituvchi yaratish va guruhga biriktirish.** O‘qituvchi faqat o‘ziga biriktirilgan guruh talabalarini ko‘radi:

```sh
docker compose exec app node scripts/unistay-user.mjs --login ustoz --name "Ustoz" --role teacher
docker compose exec app node scripts/unistay-user.mjs --login ustoz --assign-group AP-223
docker compose exec app node scripts/unistay-user.mjs --login ustoz --unassign-group AP-223   # ruxsat darhol tugaydi
```

**6. Talaba yarating.** Odatiy yo‘l — saytning o‘zida: o‘qituvchi yoki administrator **Hisoblar → Yangi hisob** orqali talaba yaratadi va bir martalik taklif havolasini oladi (72 soat, bir marta ishlaydi). Talaba havolani ochib, parolni o‘zi qo‘yadi. Havolani faqat talabaning o‘ziga bering. Serverdan ham yaratish mumkin:

```sh
docker compose exec app node scripts/unistay-user.mjs --login ali.valiyev --name "Ali Valiyev" --role student --group AP-223
```

Mustaqil o‘quvchi uchun `--independent` qo‘shiladi.

**7. Parolni almashtirish.** Eski seanslar avtomatik yopiladi. Odatda talaba o‘zi: **Profil → Parol**. Unutgan bo‘lsa — o‘qituvchi **Hisoblar → Tiklash havolasi** (24 soat) yoki e-pochta orqali (yoqilgan bo‘lsa, 30 daqiqa). Serverdan:

```sh
docker compose exec app node scripts/unistay-user.mjs --login ali.valiyev --reset-password
```

**8. Xodim telefonini yo‘qotdi** (zaxira kodlar ham yo‘q). Ikki bosqichli kirish o‘chiriladi va hamma seanslar yopiladi; xodim kirgach qayta yoqadi:

```sh
docker compose exec app node scripts/unistay-user.mjs --login ustoz --reset-mfa
```

## 4. Domen va HTTPS

1. DNS’da domenning `A` yozuvini (va `www`) server IP manziliga qarating. **Faqat egasining tasdig‘i bilan.**
2. Caddy birinchi so‘rovda sertifikatni o‘zi oladi va o‘zi yangilaydi. HTTP so‘rovlar HTTPS’ga yo‘naltiriladi, HSTS yoqilgan.
3. Tekshirish:

```sh
curl -I https://DOMEN/
curl https://DOMEN/api/health
```

Kutilgan javob:

```json
{"status":"ok","db":"ok","migrations":"ok","schema":2,"expected":2}
```

DNS hali qaratilmagan bo‘lsa, sertifikat olinmaydi. Caddy jurnalida (`docker compose logs caddy`) bu ko‘rinadi.

## 5. Holatni tekshirish

| Tekshiruv | Buyruq yoki manzil | Kutilgan natija |
|---|---|---|
| Umumiy holat | `GET /api/health` | 200 va `status: ok`. Baza ishlamasa yoki migratsiya qo‘llanmagan bo‘lsa — 503 |
| Brauzer xabari uchun | `GET /api/status` | `{"db":"ok"}` yoki `{"db":"down"}` |
| Konteynerlar | `docker compose ps` | `app` — healthy (obrazdagi HEALTHCHECK `/api/health` ni so‘raydi) |
| Jurnallar | `docker compose logs -f --tail=200 app worker` | — |

## 6. Qayta ishga tushirish

| Holat | Buyruq | Izoh |
|---|---|---|
| Faqat ilova | `docker compose restart app` | Ma’lumot yo‘qolmaydi. Seanslar bazada, shuning uchun foydalanuvchilar qayta kirmaydi |
| Ishchi | `docker compose restart worker` | Joriy ish tugagach to‘xtaydi. Osilib qolgan ish 10 daqiqadan keyin qayta olinadi |
| Baza | `docker compose restart db` | Ilova shu vaqtda 503 va «texnik ishlar» xabarini beradi, keyin o‘zi tiklanadi |
| Hammasi | `docker compose down && docker compose up -d` | Hajmlar (baza, fayllar, sertifikatlar) saqlanadi |
| Server qayta yuklandi | — | Hamma xizmat `restart: unless-stopped` — o‘zi ko‘tariladi. Keyin `docker compose ps` va `/api/health` ni tekshiring |

> **Hech qachon** `docker compose down -v` ishlatmang: `-v` baza va fayllar hajmini o‘chirib yuboradi.

### Texnik ishlar rejimi

Saytni vaqtincha faqat administrator uchun ochiq qoldirish:

1. `.env` faylida `PLATFORM_MAINTENANCE=true` qiling.
2. `docker compose up -d app` buyrug‘ini bering.

Qaytarish uchun `false` qiling va shu buyruqni qayta bering. Mustaqil rejimda bu sozlama faqat `.env` dan o‘qiladi, Firebase’ga so‘rov ketmaydi.

### Yangi versiyaga o‘tish

```sh
cd unistay && git pull
cd deploy/uzcloud
docker compose build
docker compose up -d     # migrate avval ishlaydi, keyin app va worker yangilanadi
curl https://DOMEN/api/health
```

Migratsiya xato bersa, `app` ishga tushmaydi va eski konteyner ishlashda davom etadi. Sababini `docker compose logs migrate` ko‘rsatadi.

Migratsiyalar faqat oldinga yuradi. Qo‘llangan migratsiya fayli o‘zgartirilsa, runner to‘xtaydi.

### Orqaga qaytish

```sh
git checkout <oldingi-commit>
docker compose build
docker compose up -d
```

Agar yangi versiya bazaga yangi migratsiya qo‘llagan bo‘lsa, eski kod uni tanimaydi va migratsiya bosqichi to‘xtaydi. Bunday holatda avval zaxiradan tiklash rejasi kerak (04-topshiriq).

## 7. Zaxira (vaqtincha qo‘lda)

Avtomatik zaxira va tiklash mashqi 04-topshiriqda qilinadi. Ungacha qo‘lda:

```sh
# baza
docker compose exec -T db pg_dump -U postgres -d unistay -Fc > unistay-$(date +%F).dump
# fayllar
docker run --rm -v unistay_files:/data:ro -v "$PWD":/out debian:12-slim \
  tar czf /out/files-$(date +%F).tgz -C /data .
```

Nusxani serverdan tashqariga ko‘chiring. Zaxira tiklanmaguncha, uni ishonchli deb hisoblamang.

## 8. Modullar

Mustaqil rejimda faqat ro‘yxatda **yoqilgan** modullar ishlaydi (`studyquest/lib/unistay/modules.ts`).

**Hozir yoqilgan:**

- `auth` — kirish, seanslar, ikki bosqichli kirish, bir martalik havolalar;
- `account` — o‘z hisobim: qurilmalar, e-pochta, reytingda ko‘rinish, hisobni o‘chirish so‘rovi;
- `accounts` — xodim uchun «Hisoblar»: talabalar, taklif havolasi, baholar, tuzatishlar (sabab va mas’ul bilan);
- `courses` — kurslar va darslar;
- `quizzes` — testlar.

**O‘chiq, lekin tayyor:** `files` — yopiq fayllar (turi va hajmi tekshiriladi, ixtiyoriy ClamAV, 5 daqiqalik imzoli havola).

Rollar va ruxsatlar jadvali: `docs/unistay/ROLES.md`.

Qolgan modullar ro‘yxatda kod, rollar va «o‘chiq» holat bilan yozilgan. O‘chiq modul bilan nima bo‘ladi:

- **Menyu:** ko‘rinmaydi.
- **Sahifa havolasi:** «Bu bo‘lim yopilgan» yozuvi chiqadi.
- **API:** `404 MODULE_DISABLED` qaytaradi.
- **`/api/platform`:** shu modulning `view` va `action` lari ham rad etiladi.

Modulni yoqish uchun:

1. Uning sinovi yoziladi va o‘tadi.
2. `standalone: 'on'` qilinadi.
3. `STATUS.md` yangilanadi.

**Pilot va orqaga qaytarish (kodni o‘zgartirmasdan).** `.env` dagi `UNISTAY_MODULES` ro‘yxati sukutdagi holatni o‘zgartiradi:

```sh
UNISTAY_MODULES=+files        # fayllar modulini yoqish
UNISTAY_MODULES=-accounts     # «Hisoblar»ni vaqtincha yopish
docker compose up -d app worker
```

`auth` va `courses` o‘chirilmaydi. Qaytarish uchun qatorni bo‘shating va shu buyruqni qayta bering. Yopilgan modulni menyu, qidiruv, to‘g‘ridan-to‘g‘ri havola va API orqali tekshiring.

### E-pochta orqali parolni tiklash (ixtiyoriy)

Sukut bo‘yicha o‘chiq. O‘chiq paytda «Parolni unutdingizmi?» oynasi o‘qituvchidan havola so‘rashni aytadi.

Yoqish talabaning e-pochta manzilini tashqi pochta xizmatiga yuborish demakdir. Shuning uchun **faqat egasining tasdig‘i bilan** va pochta xizmati tanlangandan keyin:

1. `.env`: `UNISTAY_MAIL_URL=smtps://LOGIN:PAROL@smtp.provayder.uz:465` va `UNISTAY_MAIL_FROM=UniStay <no-reply@DOMEN>`.
2. `docker compose up -d app`.
3. Profilda e-pochta qo‘shing va kelgan havola bilan tasdiqlang. Keyin «Parolni unutdingizmi?» ni sinab ko‘ring.

Havolalar faqat `UNISTAY_PUBLIC_URL` (`https://DOMEN`) dan yasaladi. Javob har doim bir xil, shuning uchun bunday login bor-yo‘qligi oshkor bo‘lmaydi.

### Fayllar uchun antivirus (ixtiyoriy)

`files` moduli yoqilganda fayl turi baytlar bo‘yicha tekshiriladi: PDF, rasm, Word, Excel, PowerPoint. 10 MB gacha. Dastur, skript, HTML, SVG, arxiv, makrosli fayl va JavaScript’li PDF rad etiladi.

Qo‘shimcha himoya uchun ClamAV konteyneri qo‘shib, `UNISTAY_CLAMAV=clamav:3310` qo‘yiladi. U yo‘q yoki javob bermasa, fayl qabul qilinmaydi.

## 9. Ma’lum cheklovlar (02 va 03-bosqich)

- **Taqdimot ichidagi test va ballar.** Eski taqdimot ichidagi test va slayd ballari mustaqil rejimda saqlanmaydi: taqdimot «o‘qish rejimi»da ochiladi va Firebase’ga ulanmaydi. Server baholaydigan test (`quizzes` moduli) natijani bazada saqlaydi. Taqdimot ballarini ko‘chirish — 05 va 08-topshiriqlar.
- **Mavzular holati.** «Mavzular holati» (o‘qituvchi ochadi yoki yopadi) hali yoqilmagan. Mavzular katalogdagi boshlang‘ich holatda.
- **Yopiq modullarga so‘rovlar.** Ba’zi ixtiyoriy oynalar (yangiliklar, promo, sayt matnlari) yopiq modullarni so‘raydi va `404` oladi. Ular jim o‘tkazib yuboriladi; keyingi bosqichlarda bu so‘rovlar umuman yuborilmaydi.
- **Firebase kutubxonasi.** Brauzer to‘plamida Firebase kutubxonasi kodi hali bor, lekin mustaqil rejimda ishga tushmaydi va Google’ga so‘rov yubormaydi. Bu sinov bilan tekshirilgan.
- **Login urinishlari cheklovi.** Cheklov (kirish, 2FA kodi, tiklash, havola) bitta ilova nusxasining xotirasida va qayta ishga tushirishda nolga tushadi. Bir nechta nusxa ishga tushirilsa, cheklov bazaga ko‘chiriladi.
- **Pochta.** E-pochta orqali tiklash faqat mahalliy sinov SMTP serverida tekshirilgan. Haqiqiy pochta xizmati ulanmagan.
- **Antivirus.** ClamAV mijozi faqat sinovdagi soxta clamd bilan tekshirilgan. PDF ichidagi siqilgan qismlardagi JavaScript turini aniqlash tekshiruvi ko‘rmaydi — buning uchun ClamAV kerak.
- **Mentor, ijrochi, hamkor, moderator.** Rollar jadvalda bor. Biriktirish va buyurtmalar 14, 18, 20 va 21-topshiriqlarda (`ROLES.md`, «Hali yo‘q»).
