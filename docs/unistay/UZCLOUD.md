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
git clone https://github.com/Esfandiyorr/Unistay.uz.git unistay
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

Migratsiya jurnalida `qo‘llandi: 0001_core.sql`, `qo‘llandi: 0002_accounts.sql` va shu tartibda oxirgisi `qo‘llandi: 0009_usage_counts.sql` ko‘rinishi kerak.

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

**6. Foydalanuvchilar o‘zi ro‘yxatdan o‘tadi.** Kirish oynasida **«Hisobingiz yo‘qmi? Ro‘yxatdan o‘ting»**: ism, familiya, login va parol (kamida 10 belgi). Hisob shu zahoti ochiladi va odam saytdan oddiy foydalanuvchi sifatida foydalanadi — «talabamisiz?» degan savol yo‘q. Bitta manzildan soatiga 100 tagacha urinish.

«Tadbirkorlik asoslari» kursini o‘qimoqchi bo‘lgan foydalanuvchi **kurs ichida** guruhini tanlaydi yoki **«Guruhim yo‘q»** ni bosadi — darslar darhol ochiladi. Guruh so‘rovi o‘sha guruh o‘qituvchisiga boradi: **Hisoblar → Guruhga qo‘shilish so‘rovlari → Tasdiqlash / Rad etish**. Tasdiqlangachgina foydalanuvchi guruh ro‘yxati, guruh reytingi va o‘qituvchi jurnalida ko‘rinadi. Rad etilsa — kursni guruhsiz davom ettiradi. Guruhga o‘qituvchi biriktirilmagan bo‘lsa, so‘rovni faqat administrator ko‘radi. Pullik kurslar avvalgidek administrator ruxsati bilan ochiladi.

Kurs ichida tanlanadigan guruhlarni administrator belgilaydi: **Hisoblar → Kursdagi guruhlar** (nomini yozib «Qo‘shish», keraksizini «Yashirish»). Har guruhga o‘qituvchi biriktiring (yuqoridagi `--assign-group`).

Ro‘yxatdan o‘tishni vaqtincha yopish: `.env` da `UNISTAY_MODULES=-signup` va `docker compose up -d`. Kursda guruh tanlashni yopish: `-course-groups`.

**Hisobni xodim yaratishi ham mumkin.** O‘qituvchi yoki administrator **Hisoblar → Yangi hisob** orqali talaba yaratadi va bir martalik taklif havolasini oladi (72 soat, bir marta ishlaydi). Talaba havolani ochib, parolni o‘zi qo‘yadi. Havolani faqat talabaning o‘ziga bering. Serverdan ham yaratish mumkin:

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
| Baza holati | `GET /api/status` | `{"db":"ok"}` yoki `{"db":"down"}` |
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

Agar yangi versiya bazaga yangi migratsiya qo‘llagan bo‘lsa, eski kod uni tanimaydi va migratsiya bosqichi to‘xtaydi. Bunday holatda eski versiyani bo‘sh bazaga zaxiradan tiklang (7-bo‘lim, «Tiklash»). Arxiv faqat o‘z versiyasidagi migratsiyalar bilan tiklanadi.

## 7. Zaxira va tiklash

Ishchi (`worker`) har kuni zaxira qiladi. Zaxiraga kiradi:

- **baza:** hamma jadvallar bitta izchil kesimda;
- **yopiq fayllar:** har birining SHA-256 bazadagisi bilan solishtiriladi;
- **bog‘lanishlar:** qaysi fayl kimniki ekani;
- **sayt kontenti:** administrator o‘zgartirgan matnlar, rasmlar, logotip, dizaynlar, qoralamalar, versiyalar, tarix, rejalar va foydalanuvchilarning dizayn tanlovi. Ular bazada va yopiq fayllarda turadi, alohida nusxa kerak emas.

Seanslar, bir martalik havolalar va navbat zaxiraga kirmaydi. Tiklangandan keyin hamma qayta kiradi.

Arxiv egasining **ochiq kaliti** bilan shifrlanadi. **Yopiq kalit serverda saqlanmaydi.** Shuning uchun server buzilsa ham eski arxivlarni ochib bo‘lmaydi. Kalit yo‘qolsa, arxivlarni hech kim ocha olmaydi, egasi ham.

Har arxiv yonida manifest bor: hajm, jadvallar bo‘yicha qatorlar soni va SHA-256, fayllar ro‘yxati. Unda shaxsiy ma’lumot yo‘q.

### Birinchi sozlash

Bu ishlar 3-bo‘limdagi o‘rnatishdan keyin, `deploy/uzcloud` papkasida bajariladi.

**1. Kalit juftligini yarating.** Buni egasi qiladi, bir marta. Ilova konteyneri `uid 1000` nomidan ishlaydi, shuning uchun kalit uchun shu egaga tegishli yopiq papka kerak:

```sh
install -d -m 700 -o 1000 -g 1000 /root/kalit
docker compose run --rm --no-deps -v /root/kalit:/run/kalit worker \
  node scripts/unistay-backup.mjs keygen /run/kalit/zaxira-kaliti.pem
```

- Ekranga chiqqan `UNISTAY_BACKUP_PUBLIC_KEY=...` qatorini (**ochiq kalit**) `.env` ga yozing.
- `/root/kalit/zaxira-kaliti.pem` — **yopiq kalit**. Uni o‘z kompyuteringizga ko‘chiring (masalan, `scp` bilan) va ikki joyda saqlang: kompyuter va fleshka.
- Keyin serverdagisini o‘chiring: `shred -u /root/kalit/zaxira-kaliti.pem`.
- Yopiq kalitni chatga, pochtaga va git’ga yubormang.

**2. Ikkinchi nusxa uchun joy tanlang.** Bu boshqa disk bo‘lishi kerak (masalan, qo‘shimcha disk `/mnt/zaxira`). Asosiy disk buzilsa, nusxa saqlanib qoladi.

```sh
mkdir -p /mnt/zaxira/unistay && chown 1000:1000 /mnt/zaxira/unistay
```

`.env` da: `UNISTAY_BACKUP_COPY_PATH=/mnt/zaxira/unistay`. Bo‘sh qolsa, nusxa o‘sha diskdagi Docker hajmiga yoziladi — bu faqat sinov uchun.

Qo‘shimcha disk yoki serverdan tashqaridagi ombor pullik xizmat. Uni tanlash va sotib olish egasining qarori.

**3. Qolgan sozlamalar** (`.env`):

| O‘zgaruvchi | Sukut | Ma’nosi |
|---|---|---|
| `UNISTAY_BACKUP_TIME` | `03:30` | Toshkent vaqti bilan kunlik zaxira vaqti (server eng bo‘sh payt) |
| `UNISTAY_BACKUP_KEEP` | `7d,4w,3m` | Saqlash: 7 kunlik, 4 haftalik, 3 oylik nusxa |
| `UNISTAY_BACKUP_ALERT_TO` | bo‘sh | Zaxira bajarilmasa xat kimga (pochta yoqilgan bo‘lsa) |

**4. Ishga tushiring:**

```sh
docker compose up -d app worker
```

Server o‘sha kuni belgilangan vaqtdan keyin ishga tushsa, birinchi zaxira darhol bajariladi.

### Kuzatish

**«Zaxiralar» sahifasi** (faqat administrator). Uni yoqish uchun `.env` da `UNISTAY_MODULES=+backups` qo‘ying va `docker compose up -d app worker` bering. Sahifada ko‘rinadi:

- oxirgi muvaffaqiyatli zaxira;
- manbalar holati (baza, fayllar);
- hajm, qatorlar va fayllar soni;
- oxirgi tiklash sinovi sanasi va vaqti;
- xato matni.

Ikki tugma bor:

- **«Hozir zaxiralash»** — navbatga zaxira ishini qo‘yadi.
- **«Yuklab olish»** — parol va 2FA kodi qayta so‘raladi. Har urinish audit jurnaliga yoziladi.

**Holat belgilari:**

| Belgi | Ma’nosi |
|---|---|
| `ok` | Oxirgi zaxira to‘liq va 36 soatdan yangi |
| `stale` | 36 soatdan beri muvaffaqiyatli zaxira yo‘q (masalan, ishchi to‘xtagan) |
| `failed` | Oxirgi zaxira bajarilmadi yoki qisman |
| `off` | Sozlanmagan: ochiq kalit yo‘q |

`/api/health` ham shu belgini `backup` maydonida qaytaradi. Uni tashqi kuzatuv xizmatiga ulash mumkin — bu ishchi to‘xtaganini ham ko‘radi.

**Xato bo‘lsa:**

- audit jurnaliga `backup.alert` yoziladi;
- pochta yoqilgan bo‘lsa, `UNISTAY_BACKUP_ALERT_TO` ga xat ketadi (unda shaxsiy ma’lumot yo‘q). Pochta yoqish — «E-pochta orqali parolni tiklash» bo‘limida.

**Qisman nusxa.** Fayl diskda yo‘q bo‘lsa yoki SHA-256 mos kelmasa, nusxa «qisman» deb belgilanadi. Qisman nusxalar alohida saqlanadi (oxirgi 3 tasi). Ular oxirgi to‘liq nusxani hech qachon siqib chiqarmaydi.

### Arxivni tekshirish

Kalitsiz, istalgan payt: hajm va SHA-256 manifest bilan solishtiriladi.

```sh
docker compose exec worker node scripts/unistay-backup.mjs check /data/backups/<arxiv>
```

### Tiklash sinovi (oyiga bir marta)

Oxirgi to‘liq arxiv alohida, bo‘sh sinov bazasiga tiklanadi va asl nusxa bilan solishtiriladi:

- jadvallar va qatorlar soni;
- hisoblar, ballar va urinishlar;
- fayllar va ularning SHA-256;
- bog‘lanishlar.

Natija va vaqt «Zaxiralar» sahifasida ko‘rinadi. Asosiy baza o‘zgarmaydi.

```sh
# 1. yopiq kalitni vaqtincha serverga ko'chiring (scp bilan) va konteyner o'qiy olsin
chown 1000:1000 /root/kalit/zaxira-kaliti.pem
# 2. bo'sh sinov bazasi
docker compose exec db createdb -U postgres -O unistay_owner unistay_sinov
# 3. sinov (egasi paroli .env dan olinadi va buyruq qatorida ko'rinmaydi)
export PGPASSWORD="$(grep '^UNISTAY_OWNER_PASSWORD=' .env | cut -d= -f2-)"
docker compose run --rm --no-deps -e PGPASSWORD -v /root/kalit:/run/kalit:ro worker \
  node scripts/unistay-backup.mjs drill latest --key /run/kalit/zaxira-kaliti.pem \
  --target postgres://unistay_owner@db:5432/unistay_sinov --files /tmp/sinov-fayllar
# 4. tozalash
unset PGPASSWORD
docker compose exec db dropdb -U postgres unistay_sinov
shred -u /root/kalit/zaxira-kaliti.pem
```

Oxirida `Tiklash va solishtirish: MOS.` chiqishi kerak. Farq bo‘lsa, hisobotda qaysi jadval yoki fayl mos emasligi yoziladi.

### Tiklash (server yoki baza yo‘qolganda)

Tiklash faqat **bo‘sh** bazaga va bo‘sh fayllar joyiga (papka yoki S3-mos ombor) bo‘ladi. Bazada jadval bo‘lsa, buyruq hech narsa qilmasdan to‘xtaydi. Yarim yo‘lda xato bo‘lsa, yozilgan hamma narsa qaytarib o‘chiriladi.

Kerak bo‘ladi:

- yopiq kalit;
- arxiv (serverdagi ikkinchi nusxadan yoki «Zaxiralar» sahifasidan yuklab olingan);
- eski `.env` dagi `PLATFORM_ACCESS_SECRET`: 2FA kalitlari u bilan yopilgan.

1. Yangi serverda 3-bo‘limdagi 1–3-qadamlarni bajaring. `.env` ga eski `PLATFORM_ACCESS_SECRET` ni yozing.
2. Arxiv bilan bir xil versiyadagi kodni oling: `git checkout <commit>`. Arxiv yangiroq migratsiyani bilmaydigan kod bilan tiklanmaydi.
3. Faqat bazani ishga tushiring (migratsiyasiz):

   ```sh
   docker compose build
   docker compose up -d db
   ```

4. Arxiv va yopiq kalitni `/root/kalit/` papkasiga ko‘chiring (1-qadamdagidek, egasi `1000`). Keyin tiklang. Fayllar ilovaning `files` hajmiga yoziladi, shuning uchun buyruq `app` xizmati orqali beriladi:

   ```sh
   install -d -m 700 -o 1000 -g 1000 /root/kalit   # papka hali bo'lmasa
   chown 1000:1000 /root/kalit/*
   export PGPASSWORD="$(grep '^UNISTAY_OWNER_PASSWORD=' .env | cut -d= -f2-)"
   docker compose run --rm --no-deps -e PGPASSWORD -v /root/kalit:/run/kalit:ro app \
     node scripts/unistay-backup.mjs restore /run/kalit/<arxiv> --key /run/kalit/zaxira-kaliti.pem \
     --target postgres://unistay_owner@db:5432/unistay --files /data/files
   unset PGPASSWORD
   ```

5. Hammasini ishga tushiring va tekshiring:

   ```sh
   docker compose up -d
   curl https://DOMEN/api/health
   ```

6. Yopiq kalitni serverdan o‘chiring: `shred -u /root/kalit/zaxira-kaliti.pem`. Hamma foydalanuvchilar qayta kiradi.

Mahalliy sinovda tiklash vaqti: 210 qator va 4 fayl (bittasi 6 MB) — 0,4 soniya. Haqiqiy server va haqiqiy hajmda vaqt birinchi tiklash sinovida o‘lchanadi.

Bu bo‘limdagi Docker buyruqlari haqiqiy serverda hali bajarilmagan (bu muhitda Docker yo‘q). Ulardagi skript buyruqlari (`keygen`, `run`, `check`, `drill`, `restore`) mahalliy PostgreSQL bilan sinovdan o‘tgan.

### Fayllar joyi: papka yoki S3-mos ombor

Rasm, hujjat va kitob fayllari sukut bo‘yicha serverdagi papkada (Docker hajmi `files`) turadi. Xohlasangiz, ular S3-mos omborda turishi mumkin. Kod o‘zgarmaydi, faqat `.env` to‘ldiriladi:

| Qator | Nima |
| --- | --- |
| `UNISTAY_FILES_S3_ENDPOINT` | Ombor manzili, `https://` bilan |
| `UNISTAY_FILES_S3_BUCKET` | Ombor nomi. Ombor **yopiq** bo‘lishi shart: fayllarni ruxsatni tekshirgan holda ilova beradi |
| `UNISTAY_FILES_S3_KEY_ID`, `UNISTAY_FILES_S3_SECRET` | Kalit. Faqat shu omborga yozish, o‘qish, ro‘yxat va o‘chirish huquqi yetarli |
| `UNISTAY_FILES_S3_REGION`, `UNISTAY_FILES_S3_PREFIX` | Ixtiyoriy |

Birinchi to‘rttasi birga beriladi. Chala sozlamada fayl yuklash to‘xtaydi va «Tizim holati» sababini aytadi: fayl jimgina boshqa joyga yozilib ketmaydi.

Papkadan omborga o‘tish:

```sh
S3="docker compose -f compose.yaml -f compose.s3.yaml"
$S3 run --rm --no-deps worker node scripts/unistay-files.mjs check
$S3 run --rm --no-deps worker node scripts/unistay-files.mjs copy /data/files
$S3 up -d
```

- `check` — kichik sinov faylini yozadi, o‘qiydi va o‘chiradi;
- `copy` — hamma faylni ko‘chiradi va har birini SHA-256 bilan solishtiradi. Papkadagi asl nusxa o‘chmaydi. Buyruqni qayta berish xavfsiz: borlari qayta yozilmaydi.

Orqaga qaytish: `.env` dagi `UNISTAY_FILES_S3_*` qatorlarini bo‘shating va `docker compose up -d` bering. Omborga o‘tgandan keyin yuklangan fayllar papkada yo‘q, shuning uchun qaytishdan oldin yangi zaxira oling.

Kunlik zaxira fayllarni qayerda tursa, o‘sha joydan o‘qiydi. Tiklashda omborga yozish uchun `--files s3` bering (papka o‘rniga). Ombor javob bermasa, baza baribir zaxiralanadi va nusxa «qisman» deb belgilanadi.

> Bu qism sinov uchun yozilgan xotiradagi S3-mos server bilan tekshirilgan. Imzo AWS hujjatidagi namunaga ham mos. UZCLOUD’ning haqiqiy ombori bilan hali sinalmagan — birinchi ish `check`.

## 8. Modullar

Mustaqil rejimda faqat ro‘yxatda **yoqilgan** modullar ishlaydi (`studyquest/lib/unistay/modules.ts`).

**Hozir yoqilgan:**

- `auth` — kirish, seanslar, ikki bosqichli kirish, bir martalik havolalar;
- `account` — o‘z hisobim: qurilmalar, e-pochta, reytingda ko‘rinish, hisobni o‘chirish so‘rovi;
- `accounts` — xodim uchun «Hisoblar»: talabalar, taklif havolasi, baholar, tuzatishlar (sabab va mas’ul bilan);
- `signup` — o‘zi ro‘yxatdan o‘tish (hisob darhol ochiladi, 6-qadam);
- `course-groups` — kurs ichida guruh tanlash va o‘qituvchi tasdig‘i (6-qadam);
- `courses` — kurslar va darslar;
- `quizzes` — testlar;
- `lesson-points` — darslar bali, «Mavzular holati» va xodimning «Ballar» sahifasi (pastda);
- `ranking` — reyting va yutuqlar. O‘quvchi faqat o‘z guruhini ko‘radi, o‘qituvchi — biriktirilgan guruhlarini, administrator — hammani.

**Ball qoidasi avvalgidek** (dars dvigateli o‘zgarmagan). Har mavzu 100 ball: slaydlar 30, faol o‘qish vaqti 20 (1 soat), test 50 (2 ta hisoblanadigan urinish). Ball faqat mavzu ball uchun ochiq paytda qo‘shiladi, haftaning yakshanbasi 23:59 dan keyin mavzu o‘qish rejimiga o‘tadi. Yangi serverda boshlang‘ich holat: 1–7-mavzular o‘qish rejimida, 8–15 yopiq.

Xodim **Ballar** sahifasida (`#ballar`, ikki bosqichli kirish shart):

- mavzuni yopadi, o‘qish rejimiga o‘tkazadi yoki «Hammaga ochiq» qilib ball berishni boshlaydi;
- o‘z guruhlarining natijasini ko‘radi (jadval har 30 soniyada yangilanadi);
- amaliy baho qo‘yadi (1–5, har biri +2 ball) yoki testga ikkinchi urinish beradi. Har o‘zgarish mas’uli bilan tuzatishlar tarixiga yoziladi.

Umumiy ballni brauzer emas, server hisoblaydi. Vaqt bali haqiqiy o‘tgan vaqtdan tez o‘smaydi. Guruhsiz va tasdiq kutayotgan foydalanuvchi ham ball yig‘adi, lekin reytingda faqat guruhga qo‘shilgach ko‘rinadi.

Cheklov: 8-mavzuda test 25 ball, qolgan 25 ball o‘qituvchi baholaydigan logotip topshirig‘i uchun ajratilgan. Bu topshiriq yopilgani uchun 8-mavzudan eng ko‘pi 75 ball olinadi.

**Tavsiya etilgan to‘plam.** Quyidagi bo‘limlar 2026-12-23 da to‘rt xil foydalanuvchi (administrator, guruh o‘qituvchisi, guruh a’zosi, guruhsiz foydalanuvchi) bilan brauzerda sinaldi. Bu — 01–10-topshiriqlarning hammasi. `usage-stats` (11-topshiriq) va `my-cabinet` (12-topshiriq) 2026-12-24 da qo‘shildi va xuddi shunday mahalliy brauzer sinovidan o‘tdi. `.env` da:

```sh
UNISTAY_MODULES=+backups,+admin,+admin-tasks,+staff-duties,+system-status,+support,+announcements,+library,+services,+exam,+arena,+lesson-questions,+lesson-resume,+mistakes,+content,+cms,+skins,+usage-stats,+my-cabinet
```

Yoqilgach darhol ko‘rinadi: kutubxona, «Adminga xabar», e’lonlar, «Bugungi ishlar», administrator paneli. Qolganini administrator **Boshqaruv → Sayt boshqaruvi** da ochadi:

- **Dars bo‘limlari** — Arena, savol berish, xatolar daftari va «Davom etish» (yopiq, sinov guruhlari yoki hammaga);
- **Pullik xizmatlar** — «Ko‘rsatish» va «Ishga tushirish»;
- **Yakuniy test savollari** — savollar bazasi bo‘sh, savollarni yuklash kerak;
- **Dizayn va kontent** — matn, rasm, logotip va dizaynlar. Nashr avval faqat administratorga ko‘rinadi; «Tiklash va zaxira» → «Hammaga ochiq» dan keyin hammaga;
- **Dizayn va kontent → Dizaynlar** — «Daftar» dizayni kimga ochilishi va standart dizayn. To‘lov moduli yopiq ekan, kimlar foydalanishini «hamma» qilib qo‘yish kerak;
- **Kurslar va narxlar** — hamma kurslar bitta ro‘yxatda: bepul yoki pullik, narxi, shartlari, qaysi guruh yoki odamga bepul, qatnashish so‘rovlari. Bu qism (`course-access`) to‘lov modulisiz ham standart yoqilgan, pul saytdan tashqarida qabul qilinadi. Yangi kurs ro‘yxatga o‘zi qo‘shiladi. Qoida: `lib/server/course-access.ts` (`courseRule`), dars, video, yakuniy test, dars fayllari va e’lon auditoriyasi shu qoidadan o‘tadi;
- **Avatarlar, Bildirishnomalar, Mavzu testlari, Mavzu videolari, O‘yin maydoni, 2-e’lon oynasi**.

Panelda faqat yoqilgan modullarning kartochkalari ko‘rinadi. Hali yopiq: `payments` (Premium obuna), `teaching` (eski o‘qituvchi paneli; o‘rniga «Kurs muharriri», «Hisoblar» va «Ballar» bor) hamda 15, 16 va 16.1 modullari (pastda).

**Rasm va fayllar qayerda.** Administrator yuklagan rasmlar, buyurtma fayllari va cheklar `documents` jadvalida har biri alohida qatorda (`collection = 'site_file'`), dizayn rasmlari va kitoblar — fayllar papkasida. Sozlamalar yozuviga (`site/root`) rasm tushmaydi; avval tushganlari birinchi saqlashda o‘zi ko‘chadi (`lib/server/unistay/site-store.ts`). Hammasi kunlik zaxiraga kiradi.

**Bildirishnomalar.** Kalit birinchi so‘rovda o‘zi yaratiladi va bazada turadi. Xabar brauzer egasining xizmati (Google, Apple, Mozilla) orqali boradi, faqat «Yoqish» ni bosgan odamga. Ilova ichki tarmoqda qoladi va internetga chiqmaydi: xabarni Caddy’ga beradi, Caddy esa faqat shu xizmatlarning manzillariga uzatadi (`Caddyfile`, oxirgi qism; `UNISTAY_PUSH_RELAY`). Xabar matni shifrlangan, xizmat uni o‘qiy olmaydi.

**Xodim himoyasi.** Ikki bosqichli kirishi yoqilmagan administrator va o‘qituvchiga faqat o‘z darslari va profili ochiq, qolgan hamma bo‘lim `403 MFA_REQUIRED` qaytaradi (`lib/server/unistay/access.ts`, `openWithoutMfa` — ruxsat ro‘yxati, yangi bo‘lim avtomatik himoyada). «Adminga xabar» yozishmalarini va kirish yordami so‘rovlarini faqat administrator va «Yordam xodimi» o‘qiydi. Darsdan berilgan savol guruhga biriktirilgan o‘qituvchiga boradi, u bo‘lmasa — administratorga.

**O‘chiq, lekin tayyor:**

- `files` — yopiq fayllar (turi va hajmi tekshiriladi, ixtiyoriy ClamAV, 5 daqiqalik imzoli havola);
- `backups` — administrator uchun «Zaxiralar» sahifasi (7-bo‘lim). Zaxiraning o‘zi modul yoqilmasa ham ishlaydi;
- `legacy-import` — administrator uchun «Import»: eski akkauntlar va ballarni tekshirib ko‘chirish (10-bo‘lim). Talaba profilidagi «Eski platformadagi tarix» kartasi ham shu modul bilan.
- `cms` — «Dizayn va kontent»: matnlar, rasmlar, logotip, sahifa tartibi, dizaynlar va rejalar. Ikki qadamda ochiladi: `.env` da `UNISTAY_MODULES=+cms,+content,+skins,+admin`, keyin administrator studiyaning «Tiklash va zaxira» bo‘limida «Yopiq sinov» yoki «Hammaga ochiq» ni tanlaydi. Darhol yopish: shu bo‘limda «O‘chirilgan» yoki `UNISTAY_MODULES=-cms`. Kiritilgan ma’lumot o‘chmaydi, hamma standart ko‘rinishni ko‘radi. Yo‘riqnoma: `docs/unistay/DIZAYN-KONTENT.md`;
- `skins` — Premium dizaynlar («Daftar»). Ikki qadamda ochiladi: `.env` da `UNISTAY_MODULES=+skins`, keyin administrator «Matnlar va rasmlar» bo‘limidagi «Dizaynlar» blokida «Sinov guruhlari» yoki «Hammaga» ni tanlaydi. Shu yerda kim foydalanishi (faqat Premium obunachilar yoki hamma) va standart dizayn belgilanadi. Darhol yopish: shu blokda «Yopiq» yoki `UNISTAY_MODULES=-skins`. Talabalar tanlovi o‘chmaydi, hamma asl dizaynni ko‘radi.

- `admin-tasks` — xodimlar uchun «Bugungi ishlar» (10-topshiriq). Administrator paneli uchun `admin` ham yoqiladi. Har manba o‘z moduli yoqilgandagina ko‘rinadi: `lesson-questions` (savollar), `support` («Adminga xabar»), `payments` (to‘lovlar), `services` (buyurtmalar), `library` (materiallar), `system-status` (tizim);
- `staff-duties` — «Xodimlar va vakolatlar» va o‘zgarishlar jurnali;
- `announcements` — guruh, kurs, Premium yoki tanlangan odamlarga atalgan e’lonlar;
- `usage-stats` — «Foydalanish statistikasi» (11-topshiriq), faqat administratorga. Kirgandan keyingi uchta yo‘l: xizmat tanlash, kitob ochish, kursdan birinchi darsgacha. Har yo‘lda nechta tashrif boshlagani, tugatgani, qayerda to‘xtagani va qayerda texnik xato chiqqani ko‘rinadi. Odam emas, tashrif sanaladi; ism, login, IP, qidiruv matni, qurilma belgisi, xizmat, kitob va kurs nomi yozilmaydi — bazada faqat kunlik sonlar (`usage_counts`), 400 kundan keyin o‘chadi. Yo‘li: **Boshqaruv → Sayt boshqaruvi → Foydalanish statistikasi**. Darhol to‘xtatish: `UNISTAY_MODULES` dan `+usage-stats` ni olib tashlash (yig‘ilgan sonlar bazada qoladi);
- `my-cabinet` — «Bugun» kartasi va «Kabinet» (12-topshiriq), foydalanuvchilarga. Bosh sahifada eng muhim keyingi ish birinchi turadi, profil o‘rnida shaxsiy kabinet ochiladi: tepada profil rasmi, ism va natijalar, ostida rasmli bo‘limlar va «So‘nggi faollik». Profil rasmi `files` jadvali va fayllar papkasida turadi (yangi migratsiya yo‘q, zaxiraga kiradi), uni saytda faqat egasi ko‘radi. Yopiq modulning ma’lumoti kabinetda ham ko‘rinmaydi: masalan, `library` o‘chiq bo‘lsa kitoblar chiqmaydi. Darhol qaytarish: `UNISTAY_MODULES` dan `+my-cabinet` ni olib tashlash — avvalgi bosh sahifa va profil qaytadi, hech narsa o‘chmaydi;
- `smart-search` — bitta qidiruv (13-topshiriq), hammaga, mehmonga ham. Menyudagi qidiruv kurs va mavzudan tashqari kitob, xizmat, e’lon, yordam va sahifalarni ham topadi, kirill va xatoli yozuvni tushunadi. Yopiq modulning ma’lumoti qidiruvda ham chiqmaydi. Matnlari: «Dizayn va kontent → Matnlar → Qidiruv». Darhol qaytarish: `UNISTAY_MODULES` dan `+smart-search` ni olib tashlash — avvalgi qidiruv qaytadi, hech narsa o‘chmaydi;
- `finance` — to‘lov va «Moliya» (15-topshiriq). Narxi bor kurs va kelishilgan xizmat yonida to‘lov oynasi, foydalanuvchida «Xaridlarim», administratorda «Moliya» ochiladi. Eski `payments` moduliga bog‘liq emas, u yopiq qolsa ham ishlaydi. Baza yangi ko‘chirma bilan kengayadi (`0010_payments.sql`), eski jadvallar o‘zgarmaydi. Rekvizit kiritilmaguncha hech kimga to‘lash taklif qilinmaydi. Yo‘riqnoma: `docs/unistay/MOLIYA.md`. Darhol yopish: `UNISTAY_MODULES` dan `+finance` ni olib tashlash — yozuvlar qoladi, sotib olingan kurslar ochiq qoladi;
- `pay-click`, `pay-payme` — Click va Payme ulanishi (15-topshiriq). Faqat mahalliy taqlid bilan sinalgan. Modul, serverdagi kalit va administrator tugmasi birga bo‘lmaguncha yopiq;
- `teacher-courses` — «Kurs muharriri» (16-topshiriq). O‘qituvchi kursni qoralamada yozadi, administrator ko‘rib nashr qiladi. `files` ham kerak (muqova va materiallar). `finance` yopiq bo‘lsa ham ishlaydi: kurs bepul bo‘ladi yoki ruxsat qo‘lda beriladi. Ko‘chirma: `0011_teacher_courses.sql`;
- `trial-lessons` — pullik kursda bir yoki ikki bepul sinov darsi (16.1). `teacher-courses` bilan birga ishlaydi;
- `teacher-apply` — kabinetdagi «O‘qituvchi bo‘lish» arizasi (16.1). `files` va `finance` ham kerak: hujjat saqlash muddati «Moliya → Sozlamalar»da belgilanadi, belgilanmaguncha ariza qabul qilinmaydi. Muddati tugagan hujjatni ilova o‘zi o‘chiradi (soatiga bir marta). Ko‘chirma: `0014_teacher_apply.sql`;
- `order-care` — xizmat buyurtmasida himoyalangan namuna va «Buyurtma bo‘yicha yordam» (16.1). PDF’dan namuna ilova konteynerining ichida yasaladi, tashqi xizmat ishlatilmaydi. Ko‘chirma: `0012_order_care.sql`;
- `earnings` — ijrochi va o‘qituvchi uchun «Ish va daromad», pul yechish so‘rovi (16.1);
- `promo-codes` — «Moliya → Promokodlar» va to‘lov oynasidagi kod maydoni (16.1). Ko‘chirma: `0013_promo_referral.sql`;
- `referral` — «Do‘stni taklif qilish» (16.1). Sharti «Moliya → Sozlamalar»da belgilanmaguncha ishlamaydi;
- `system-status` — «Tizim holati»: baza, fayllar papkasi, zaxira, tiklash sinovi, fon ishlari, antivirus va oxirgi 7 kunlik server xatolari. Zaxira va tiklash ma’lumoti 7-bo‘limdagi zaxira jurnalidan olinadi. Tashqi kuzatuv (masalan, server o‘chib qolganini telefonga xabar qilish) bunga kirmaydi — sayt o‘chsa, bu sahifa ham ochilmaydi.
- `question-bank` — Arena «Savollar blankasi» kutubxonasi (`prompts/arena-2.txt`), hammaga. `arena` va `files` ham kerak. Odam o‘z blankasini kutubxonaga qo‘yadi, muqova va savol rasmini yuklaydi, boshqalarning blankasi bilan o‘ynaydi. Yopiq bo‘lsa Arena ishlayveradi: har kim faqat o‘z blankalari va UniStay tayyorlagan beshta blanka bilan o‘ynaydi. Rasmlar fayllar papkasida (`files`, `purpose = 'arena'`), zaxiraga kiradi. Ko‘chirma: `0015_arena_bank.sql`. Arena o‘zi **Boshqaruv → Sayt boshqaruvi → Dars bo‘limlari**da ochiladi.
- `grant-ai` — «Grantlar» (17-topshiriq), hammaga, mehmonga ham. Katalogni `admin-tasks` va `staff-duties` orqali xodimlar yuritadi: kiritish, tekshirish va nashr alohida vakolat. Muddati tugagan yozuv arxivga, manbasi eskirgani qayta tekshirishga o‘zi o‘tadi (soatiga bir marta va katalog ochilganda). AI va tashqi xizmat yo‘q, sayt manbalarni o‘zi ochmaydi. Ko‘chirma: `0016_grants.sql`. Darhol yopish: ro‘yxatdan `+grant-ai` ni oling.
- `passport` — «Men haqimda va CV» (19-topshiriq), kirgan odamga: o‘zi haqidagi savollar, yozuvlar, CV va ulashish havolasi. Fayl yuklanmaydi. Sertifikatlar `exam` dan o‘qiladi. Savollarga javoblar bazada (`passport_answers`), zaxiraga kiradi, egasiga va uning roziligi bilan administratorga ko‘rinadi, AI yoki tashqi xizmatga yuborilmaydi. Administrator savollarni boshqaradi va javoblarni o‘qiydi: `#ishlar/men-haqimda`. PDF serverning o‘zida tayyorlanadi (`pdfkit`, shrift `assets/fonts` da, tashqi xizmat yo‘q) va saqlanmaydi. Ulashish havolasining kaliti bazada ochiq turmaydi: xeshi va shifrlangani saqlanadi. Ko‘chirmalar: `0017_passport.sql`, `0018_answers.sql`, `0019_questions.sql`. Darhol yopish: ro‘yxatdan `+passport` ni oling — ochilgan havolalar ham shu zahoti ishlamay qoladi.

14–16.1 ni birga sinash uchun qo‘shiladigan qism: `+files,+finance,+teacher-courses,+trial-lessons,+teacher-apply,+order-care,+earnings,+promo-codes,+referral`. Qabul sinovi shu to‘plam bilan o‘tgan. Beshta yangi ko‘chirma bor (`0010`–`0014`): yangilashdan oldin zaxira olish shart, chunki oldingi kod yangi bazada ishlamaydi. Ortga qaytish — o‘sha zaxirani tiklash (7-bo‘lim).

10-topshiriqni sinash uchun: `UNISTAY_MODULES=+admin,+admin-tasks,+staff-duties,+announcements,+system-status,+support,+services,+library,+lesson-questions,+payments,+content`. PostgreSQL sinovi aynan shu ro‘yxat bilan o‘tgan (server qismi). Orqaga qaytarish: kerakli modul oldiga `-` qo‘ying (masalan, `-admin-tasks`). Yozilgan ma’lumot o‘chmaydi.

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

## 9. Ma’lum cheklovlar (02–05-bosqich)

- **8-mavzuning logotip topshirig‘i** (25 ball) yopiq, shuning uchun bu mavzudan eng ko‘pi 75 ball olinadi (8-bo‘lim). Eski saytda to‘plangan mavzu ballari import bilan ko‘chadi (10-bo‘lim).
- **Yopiq modullarga so‘rovlar.** Ba’zi ixtiyoriy oynalar (yangiliklar, promo, sayt matnlari) yopiq modullarni so‘raydi va `404` oladi. Ular jim o‘tkazib yuboriladi; keyingi bosqichlarda bu so‘rovlar umuman yuborilmaydi.
- **Firebase kutubxonasi.** Brauzer to‘plamida Firebase kutubxonasi kodi hali bor, lekin mustaqil rejimda ishga tushmaydi va Google’ga so‘rov yubormaydi. Bu sinov bilan tekshirilgan.
- **Login urinishlari cheklovi.** Cheklov (kirish, 2FA kodi, tiklash, havola) bitta ilova nusxasining xotirasida va qayta ishga tushirishda nolga tushadi. Bir nechta nusxa ishga tushirilsa, cheklov bazaga ko‘chiriladi.
- **Pochta.** E-pochta orqali tiklash faqat mahalliy sinov SMTP serverida tekshirilgan. Haqiqiy pochta xizmati ulanmagan.
- **Antivirus.** ClamAV mijozi faqat sinovdagi soxta clamd bilan tekshirilgan. PDF ichidagi siqilgan qismlardagi JavaScript turini aniqlash tekshiruvi ko‘rmaydi — buning uchun ClamAV kerak.
- **Mentor, ijrochi, hamkor, moderator.** Rollar jadvalda bor. Biriktirish va buyurtmalar 14, 18, 20 va 21-topshiriqlarda (`ROLES.md`, «Hali yo‘q»).
- **Zaxiraning ikkinchi nusxasi.** Sukut bo‘yicha u o‘sha serverda. Disk buzilishidan himoya uchun `UNISTAY_BACKUP_COPY_PATH` boshqa diskka qaratiladi. Serverdan tashqaridagi ombor — sotib olish qarori, egasining tasdig‘i kerak.
- **Zaxira ogohlantirishi.** Xat faqat pochta yoqilganda ketadi. Ishchi butunlay to‘xtasa, xat yuboradigan ham bo‘lmaydi: buni «Zaxiralar» sahifasi va `/api/health` (`"backup":"stale"`) ko‘rsatadi. Tashqi kuzatuv xizmati ulanmagan.
- **Bir kunda bir nechta zaxira.** Saqlash qoidasi kunlik nusxalardan kunning eng oxirgisini qoldiradi. Bir soniyada ikkita zaxira bo‘lsa, ikkinchisi keyingi soniya nomi bilan yoziladi va birinchisini o‘chirmaydi.
- **Mustaqil rejimda «natija noma’lum».** Firebase rejimidagi yozuvlar (to‘lov, test topshirish) vaqt chegarasidan oshsa «natija noma’lum» deb qaytadi va qayta yuborilmaydi. Mustaqil rejimda PostgreSQL yozuvi hozircha oddiy xato qaytaradi. To‘lov moduli u yerda yopiq.
- **Import faqat sun’iy eksportda sinalgan.** Haqiqiy Firebase eksporti hozir olinmaydi (RTDB o‘chirilgan). U kelganda: shifrlangan holda saqlanadi, avval sinov bazasida import qilinadi, keyin egasining tasdig‘i bilan asosiy bazaga.
- **O‘qish jarayoni ko‘chmaydi.** `prog`, `reading`, `enrollments` va `progress` oraliq jadvalda qoladi. Kurs va darslar holati yangi tizimda noldan boshlanadi.
- **Import hajmi.** Eksport serverda xotirada ochiladi (yoyilgan holda 480 MB gacha). Sinov 25 ta sun’iy hisobda qilingan; minglab hisobli eksportda vaqt o‘lchanmagan.
- **Reyestrsiz ismdoshlar.** Universitet reyestri bo‘lmasa, ismdoshlar nizoga tushadi va har birini administrator qo‘lda hal qiladi.

## 10. Eski akkauntlar importi

Eski saytdagi (Firebase) talabalar, ballar va cheklar yangi bazaga «Import» sahifasi orqali ko‘chiriladi. Sahifa faqat administrator uchun. Modul (`legacy-import`) sukut bo‘yicha o‘chiq.

Haqiqiy eksportni import qilish — talabalarning shaxsiy ma’lumotlari bilan ishlash. Shuning uchun **faqat egasining tasdig‘i bilan**. Hozircha import faqat sun’iy (soxta) eksportda sinovdan o‘tgan (9-bo‘lim).

### Nima ko‘chadi

- **Hisob:** ism, guruh, talaba turi. E-pochta faqat eski tizimda tasdiqlangan bo‘lsa.
- **Ballar — turi bo‘yicha alohida:**
  - akademik — mavzu bali;
  - o‘qituvchi bahosi;
  - amaliyot — testlar va jonli test sovrini;
  - XP;
  - yakuniy imtihon va sertifikat.
- **Eski «Umumiy ball»** — alohida, o‘zgartirilmasdan. Yo‘q bo‘lsa «yo‘q» bo‘lib qoladi, nol yozilmaydi. U tarkibiy ballar yig‘indisi bilan solishtiriladi: «mos», «farq bor» yoki «yo‘q».
- **Cheklar** (fayllar).

Ballar bir-biriga qo‘shib yuborilmaydi. Bir xil ish ikki marta sanalmaydi: kurs, mavzu, urinish, manba identifikatori va qoida bir xil bo‘lsa, bu bitta ish. Masalan, eski 850 XP va yangi 120 XP faqat ular alohida ish bo‘lsa 970 bo‘ladi.

### Nima ko‘chmaydi

- **Parollar, PIN va tokenlar.** Ular eksportda yo‘q. Talaba birinchi marta bir martalik havola bilan kiradi (pastda).
- **O‘qish jarayoni.** RTDB dagi `prog` va `reading`, Firestore’dagi `enrollments` va `progress` oraliq jadvalda saqlanadi, lekin yangi tizimga yozilmaydi.

### Tayyorlash

1. **Zaxira kaliti** o‘rnatilgan bo‘lishi kerak (7-bo‘lim, `UNISTAY_BACKUP_PUBLIC_KEY`). Asl eksport shu kalit bilan shifrlanib bazada saqlanadi. Kalit bo‘lmasa, fayl qabul qilinmaydi.
2. **Administrator** hisobida ikki bosqichli kirish yoqilgan bo‘lsin (profil → xavfsizlik).
3. **Modulni yoqing** (`.env`):

   ```sh
   UNISTAY_MODULES=+legacy-import     # bir nechta bo‘lsa vergul bilan: +backups,+legacy-import
   docker compose up -d app worker
   ```

   Eksport 100 MB dan katta bo‘lsa, `UNISTAY_IMPORT_MAX_MB` ni oshiring (1024 gacha).

4. **Eksport fayli** — eski saytning «Zaxira» sahifasidan olingan `unistay-zaxira-YYYY-MM-DD.json.gz` (04-topshiriq, 02-qism). To‘liq eksport kerak. Qisman eksport ham qabul qilinadi, lekin sahifada qaysi manba olinmagani ko‘rsatiladi.
5. **Universitet reyestri** — CSV fayl:
   - sarlavha: `student_id,full_name,group` (yoki `talaba_id`, `fio`/`ism`, `guruh`);
   - ajratgich — vergul yoki nuqtali vergul;
   - 20 000 qatorgacha.

### Tartib

1. **Reyestr.** «Import» → «Tayyorlov» → reyestr faylini tanlang. Reyestr har yuklanganda yangilanadi va ochiq partiyalar qayta solishtiriladi.
2. **Eksport.** Eksport faylini tanlang.
   - Fayl 4 MB lik bo‘laklarda yuboriladi, so‘ng SHA-256 tekshiriladi.
   - Har manba o‘z oraliq jadvaliga yoziladi: RTDB, Firestore, kirish hisoblari, fayllar.
   - O‘sha fayl ikkinchi marta yuklansa, yangi partiya ochilmaydi — eskisi ko‘rsatiladi.
3. **«Importni tekshirish».** Har eski hisob uchun natija:
   - **bog‘langan** — doimiy Student ID, tasdiqlangan eski ID yoki reyestr orqali aniq topildi;
   - **nomzod** — reyestrda ism va guruh bo‘yicha bitta nomzod bor; tasdiqlash kerak;
   - **nizo** — bir nechta nomzod (ismdoshlar), bloklangan yoki tasdiqlanmagan profil, ikki eski hisob bitta odamga tushgan, «Umumiy ball» yo‘q yoki mos emas;
   - **yangi** — reyestrda topilmadi;
   - **takroriy** — avvalgi partiyada yozilgan va o‘zgarmagan.

   Faqat ism yoki faqat guruh bo‘yicha hech kim avtomatik bog‘lanmaydi.
4. **Qaror.** Har nizo va nomzod uchun:
   - nomzodga bog‘lash yoki Student ID bilan bog‘lash;
   - yangi hisob (login bilan);
   - o‘tkazib yuborish.

   «Hammasi» tugmasi reyestrdagi yagona nomzodlarni (ism va guruh mos) bir bosishda tasdiqlaydi. Guruh tugmasi — faqat shu guruhni. Har qaror audit jurnaliga yoziladi.
5. **Yozuvsiz sinov.** «Yozuvsiz sinovni o‘tkazish» bosiladi; hech narsa yozilmaydi.
   - Natija: eski hisoblar, bog‘lanadi, yangi hisob, takroriy, hal qilinmagan, o‘tkazib yuboriladi, yakuniy.
   - Guruhlar jadvali: hisoblar, ball, XP, fayllar soni va ularning SHA-256 izi.
   - Har qaror yoki reyestr o‘zgarishi sinovni bekor qiladi — u qayta o‘tkaziladi.
6. **Tasdiqlash.** «Tasdiqlash va yozish» → parol va 2FA kodi.
   - Server rejani qayta hisoblaydi. U sinovdagidan farq qilsa (`PLAN_CHANGED`), hech narsa yozilmaydi.
   - Yozish 20 talik kichik tranzaksiyalarda bajariladi.
7. **Uzilsa.** Server qayta ishga tushsa yoki aloqa uzilsa, partiya «yozilmoqda (uzilgan)» holatida qoladi.
   - Partiyani oching → «Yozishni davom ettirish» → parol va 2FA.
   - Yozish tasdiqlangan reja bo‘yicha qolgan joyidan davom etadi. Yozilgan qatorlar qayta yozilmaydi.
8. **Solishtirish.** Oxirida har guruh bo‘yicha kutilgan (eksportdagi) va haqiqiy (bazadagi) qiymatlar solishtiriladi:
   - hisoblar soni, ball, XP, ball qatorlari;
   - fayllar SHA-256 — ular diskdan qayta o‘qiladi.

   «Solishtirish: hammasi mos» chiqishi kerak. Farq bo‘lsa, qator qizil bo‘ladi: partiyani bekor qiling va sababini aniqlang.
9. **Talaba profili.** «Eski platformadagi tarix» kartasi chiqadi: eski umumiy ball va tarkibi, XP (eski + yangi = jami).

### Bekor qilish

«Shu partiyani bekor qilish» → parol va 2FA. Faqat shu partiya yozgan narsalar o‘chadi:

- eski ballar va eski hisob bog‘lanishi;
- cheklar (bazadagi yozuv va diskdagi fayl).

Import yaratgan hisob faqat undan keyin hech narsa qilinmagan bo‘lsa o‘chadi. Talaba kirgan, parol qo‘ygan, ball yoki natija olgan bo‘lsa, hisob qoladi va yangi natijalari saqlanadi.

Bekor qilingan faylni qayta yuklash mumkin. Boshqa partiyada «o‘zgargan» deb belgilangan hisobni qayta yozish uchun avval eski partiyani bekor qiling.

### Import qilingan talaba qanday kiradi

Parollar ko‘chirilmaydi. Talaba shaxsi tasdiqlangandan keyin kiradi:

- **Havola bilan.** O‘qituvchi yoki administrator «Hisoblar»da talabani topadi → «Taklif havolasi». Bir martalik havola faqat talabaning o‘ziga beriladi: yuzma-yuz yoki tasdiqlangan kanal orqali. Talaba havola bilan parol qo‘yadi.
- **E-pochta bilan.** E-pochtasi eski tizimda tasdiqlangan talaba pochta yoqilgan bo‘lsa (8-bo‘lim), «Parolni unutdingizmi?» orqali o‘zi tiklaydi.

Login — Student ID yoki qarorda berilgan login.

### Asl faylni ochish

Asl eksport bazada shifrlangan holda saqlanadi va kunlik zaxiraga kiradi. Yopiq kalit serverda yo‘q, shuning uchun u ikki bosqichda ochiladi.

**1. Serverda** — shifrlangan faylni bazadan olish (ochiq matn chiqmaydi):

```sh
install -d -m 700 -o 1000 -g 1000 /root/import
docker compose run --rm -v /root/import:/out worker \
  node scripts/unistay-import-open.mjs export 1 /out/1.usb2
```

`1` — partiya raqami.

**2. Egasining kompyuterida** — yopiq kalit bilan ochish:

```sh
node scripts/unistay-import-open.mjs open 1.usb2 --key zaxira-kaliti.pem 1.json.gz
```

Skript SHA-256 ni yuklashdagi bilan solishtiradi. Boshqa kalit bilan fayl ochilmaydi.
