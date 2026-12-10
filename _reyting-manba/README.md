# Reyting, tasdiqlash va chat tizimi — manba fayllari

- `engine_css.txt` / `engine_js.txt` — reyting va ro'yxatdan o'tish dvigateli
- `chat_css.txt` / `chat_js.txt` — chap tomondagi talabalar chati
- `music_css.txt` / `music_js.txt` — o'ng tomondagi musiqa pleyeri
- `config.json` — ballar, o'qituvchi kodi, Firebase konfiguratsiyasi, mavzular va qo'shiqlar ro'yxati
- `inject.py` — hamma narsani barcha taqdimotlarga o'rnatadi (qayta ishga tushirsa yangilaydi)

## Firebase qoidalari (Rules)

⚠️ Avvalgi «hammaga ochiq» qoidalarni (`".read": true, ".write": true`) **ishlatmang**: bunday bazaga internetdagi
istalgan odam hisobsiz ma'lumot yozib, uni o'z maqsadida ishlatishi mumkin — Google bunday bazani to'xtatib qo'yadi.
Eng osoni: saytda **Sayt boshqaruvi → 🔐 Baza xavfsizligi → «Qoidalarni o'rnatish»** tugmasi
[`studyquest/database.rules.json`](../studyquest/database.rules.json) qoidalarini sayt egasining Gmail manzili bilan
o'zi o'rnatadi; o'sha sahifada bazani tozalash va noma'lum bo'limlarni o'chirish ham bor. Qo'lda qilsangiz:
Realtime Database → **Rules** bo'limiga shu faylni qo'ying (`SIZNING_GMAIL@gmail.com` o'rniga o'qituvchi kiradigan
Gmail manzilini yozib) va **Publish** bosing.
Unda hech bir bo'limga hisobsiz yozib bo'lmaydi, talabalar ro'yxati faqat sayt serveri orqali o'qiladi (email va
PIN izi ko'rsatilmaydi), `arena` faqat platforma kaliti bilan ochiladi, `chat` va `media` yopiq (guruh chati olib
tashlangan). Batafsil: [studyquest/docs/DEPLOYMENT.md](../studyquest/docs/DEPLOYMENT.md).

## Yangi talabani tasdiqlash

1. Talaba ism, familiya va guruhini kiritadi → ekranda “⏳ O'qituvchi tasdig'ini kuting” chiqadi.
2. Siz 🏆 tugmasi → **🔑 O'qituvchi** bo'limiga kirasiz (kod: `config.json` dagi `teacher`).
3. “⏳ Tasdiq kutmoqda” ro'yxatidan **✅ Tasdiqlash** yoki **❌ Rad etish** ni bosasiz.
4. Talabaning sahifasi 12 soniyada o'zi ochiladi (yoki u 🔄 Tekshirish ni bosadi).

Tasdiqlanmagan talabaga ball berilmaydi va chat ochilmaydi. Tasdiqlangan talabani keyin
**🚫 Bloklash** orqali chiqarib yuborish mumkin — uning sahifasi 1 daqiqada o'zi yopiladi.

## Chat

- Chap chetdagi 💬 tugmasi orqali ochiladi; faqat tasdiqlangan talabalar yozadi.
- Qoidalar eslatmasi chat tepasida doim turadi.
- Haqoratli so'zlar avtomatik to'sib qo'yiladi; xabar 300 belgidan oshmaydi,
  ketma-ket yozish 2,5 soniyaga cheklangan.
- O'qituvchi kodini kiritgan brauzerda har bir xabar yonida 🗑 tugmasi,
  chat tepasida esa 🧹 (hammasini tozalash) tugmasi chiqadi.

### Rasm va video

- Odatda **hamma talabaga yopiq**: 📎 tugmasi ko'rinmaydi, rasm/video havolalari to'siladi.
- O'qituvchi bo'limida tasdiqlangan talaba yonidagi **🔒 Rasm yopiq / 🖼 Rasm ochiq**
  tugmasi bilan har bir talabaga alohida ruxsat beriladi yoki qaytarib olinadi
  (`students/<id>/media` maydoni). Talabada 5 soniyada o'zi ochiladi.
- Rasm brauzerda 1000 px gacha kichraytiriladi va JPEG ga siqiladi (~10-150 KB).
- Video **5 MB gacha** — bu Realtime Database cheklovi: video base64 matn bo'lib
  saqlanadi, bitta matn maydoni esa ~10 MB dan oshmaydi. Kattaroq video uchun
  YouTube (pleyer bo'lib chiqadi) yoki Google Drive/Telegram havolasi.
- Ruxsat berilgan talabaning havolalari bosiladigan bo'ladi (`lk` maydoni);
  ruxsatsizlarda havola oddiy matn bo'lib qoladi.
- Media asosiy xabardan alohida `media/` bo'limida saqlanadi va faqat ko'rilganda
  yuklanadi — shuning uchun har 5 soniyalik yangilanish trafikni yemaydi.

### Haftalik tozalash

- Har qanday ochiq sahifa yarim soatda bir marta `meta/cleanAt` ni tekshiradi va:
  - **videolarni 1 kundan keyin** o'chiradi (media yozuvi o'chadi, xabarda matn bo'lsa
    matni qoladi va "🎬 Video muddati tugadi" deb ko'rsatiladi, matnsiz bo'lsa xabar ham o'chadi);
  - **matn va rasmlarni 7 kundan keyin** butunlay o'chiradi.
- Video kaliti `v` bilan, rasm kaliti `m` bilan boshlanadi — muddat shu bo'yicha ajratiladi.
- Vaqt kalitning ichida saqlanadi (`c00001736…_ab12`), shuning uchun tozalash
  xabar matnini yuklamasdan (`?shallow=true`) ishlaydi.

**Mavzuni ochish tartibi:** `config.json` da kerakli mavzuning `"open"` qiymatini `true` qiling →
mavzu faylini `yopiq-mavzular` shoxchasidan asosiy shoxchaga qaytaring → `python3 _reyting-manba/inject.py` →
commit va push. Papka nomi `_` bilan boshlangani uchun GitHub Pages uni saytga chiqarmaydi.

## Yangi mavzu qo'shish (tez yo'l)

`yangi_mavzu.py` — tayyor taqdimotdan **faqat matnni** almashtiradigan yig'uvchi.
Reyting, chat, musiqa, uz/eng, test dvigateli, tun/kun, klaviatura — hammasi
shablondan o'zgarishsiz o'tadi.

1. `mavzu_N_matn.py` yozing: `slide(sarlavha, sarlavha_en, HTML)` bilan slaydlar,
   har bir matn `d(uz, en)` orqali (u `data-i="N"` qaytaradi va EN lug'atiga yozadi),
   oxirida `Q=[{q,a,c,e,qe,ae,ee}, ...]` — 15 ta savol. **Ochiq savol** (talaba javobni o'zi yozadi — bitta so'z
   yoki son): `{q, o:[qabul qilinadigan javoblar], e, qe, oe:[...], ee}`. Tekshiruvda katta-kichik harf, tutuq belgisi,
   bo'shliq va kirill/lotin farq qilmaydi, 6+ harfli so'zda bitta harf xatosi kechiriladi, son javobda faqat raqamlar
   solishtiriladi. Ochiq savolni qo'llaydigan test dvigateli `mavzu-6.html` da — shablon sifatida uni bering (6-argument).
2. `tekshir(Q)` — har bir savolda 4 variant uzunligi farqi 4 belgidan oshmasligini
   tekshiradi (talab: to'g'ri va noto'g'ri javoblar bir xil uzunlikda).
3. `python3 _reyting-manba/yangi_mavzu.py mavzu_N_matn.py mavzu-N.html "Sarlavha" N` (ochiq savollar bo'lsa oxiriga `"" mavzu-6.html`)
4. `config.json` → `topics` ga `{"id":"mN","file":"mavzu-N.html","open":false}` qo'shing,
   `inject.py` dagi `DECKS` ga ham qo'shing, so'ng `python3 _reyting-manba/inject.py`.
5. Yangi mavzu **yopiq** holda `yopiq-mavzular` shoxchasiga, `config.json` va
   qayta o'rnatilgan `index.html` asosiy shoxchaga commit qilinadi.

## Ikkinchi fan: «Restoran xodimlari malakasini oshirish» (RS 24)

**Davomiy darslar tayyor:** R4–R10, R11 nazariy va R12 amaliy imtihon materiallari.
Ketma-ket o'tish, amaliy dalillar, baholash va faqat yangi darslarni yig'ish tartibi:
[RS 24 qo'llanmasi](RS24-QOLLANMA.md). R1–R3 o'zgartirilmaydi; yangi mashq natijalari
brauzerda alohida saqlanadi, mavjud akademik ballarga qo'shilmaydi.

Dastur — 24 akademik soatlik qisqa kurs (10 modul). Fan `config.json` → `courses` da ikkinchi bo'lib turadi
(`"id": "restoran"`), mavzulari `topics` da `"course": "restoran"` bilan: `r1` … `r10`, fayllari `restoran-<N>.html`.

- **Pullik kurs.** Fanda `"paid": true`, mavzularida `"open": false`. Fan saytda hammaga ko'rinadi (kartochka, mavzular
  ro'yxati, mashg'ulot rejalari), lekin darslarni faqat administrator va u ruxsat bergan foydalanuvchilar ochadi —
  qolganlarga «💳 Kurs pullik» oynasi (narx, to'lov yo'riqnomasi, «ruxsat so'rash»). Ruxsatlar «Sayt boshqaruvi →
  🔑 Kursga ruxsat» bo'limida, kurs tanlab boshqariladi (`studyquest/lib/server/course-access.ts`). Bu dvigatelda
  (`rt-engine`) pullik fan mavzulari asosiy fan ro'yxatlari, ball va reyting hisobiga kirmaydi (`courseClosed`/`liveTopics`).
  `"closed": true` (o'rniga) — fan hali hech kimga ko'rinmasin: faqat o'qituvchi va administrator ko'radi.
- **To'liq tuzilma.** `config.json` da 12 ta mashg'ulot bor: `r1`–`r10` modullar, `r11`–`r12` yakuniy imtihonlar
  (`"kind": "exam"`), to'rt blokda (`courses[].blocks`). Har birida `plan` — dasturdagi reja: `hours`, `about` (mazmun),
  `task` (amaliy mashq yoki imtihon shartlari), `result` (natija dalili yoki o'tish sharti). Taqdimoti hali yozilmagan
  mashg'ulotda `file` bo'lmaydi (`"draft": true`): saytda «⏳ Tayyorlanmoqda» belgisi va rejasi ko'rinadi, dvigatelga
  (`rt-engine`) kirmaydi. Taqdimot tayyor bo'lgach `file`, `slides`, `quiz` (va `video`) qo'shiladi, `draft` olib tashlanadi.
- **Mavzu yozish.** `matn/restoran_<N>_matn.py` (matn faqat o'zbekcha; umumiy qoliplar — `matn/restoran_umumiy.py`:
  `cover`, `card`, `card_ul`, `table`, `dialog`, `video_slide`, `test_slide`, savollar — `SV` (4 variant) va `SO` (ochiq)).
  Yig'ish:
  `python3 _reyting-manba/yangi_mavzu.py _reyting-manba/matn/restoran_<N>_matn.py restoran-<N>.html "Sarlavha" <N> "tavsif" mavzu-7.html "Restoran xizmati|Restaurant service"`
  → `config.json` ga mavzuni qo'shing (`id`, `course`, `file`, `title`, `open:false`, `slides`, `quiz`, `video`) →
  `python3 _reyting-manba/inject.py` (boshqa fan mavzulari `DECKS` ga o'zi qo'shiladi).
- **🎬 Animatsion video.** Video yig'ilgan mavzularda `fayllar/video/R<N>.mp4` (ovozsiz, 1080p), yonida `R<N>.vtt` (subtitr) va
  `R<N>.jpg` (muqova). Manba — `video/ssenariy/r<N>.js` (sahnalar va subtitr satrlari), sahna — `video/sahna.html`
  (SVG qahramonlar, restoran zali; sahna turlari: `title`, `list`, `steps`, `rule`, `dialog`, `compare`, `outro`).
  Yig'ish: `NODE_PATH=studyquest/node_modules node _reyting-manba/video/film.js r<N>` (kadrma-kadr, ~6–8 daqiqa).
  Brauzerda ko'rish: `video/sahna.html?s=r<N>`. Video taqdimotning «🎬 Video dars» slaydida va dars oynasidagi «Video»
  tugmasida ochiladi; o'qituvchi MP4 va subtitr faylini yuklab olishi mumkin.
- **🎬 Asosiy fan videolari** (`M<N>`). Tadbirkorlik asoslari mavzulari uchun ham xuddi shu vosita: ssenariy —
  `video/ssenariy/m<N>.js`, natija — `fayllar/video/M<N>.mp4` (+ `.vtt`, `.jpg`), `config.json` dagi mavzuga
  `"video": "fayllar/video/M<N>.mp4"` qo'shiladi (dars oynasida «Video» tugmasi chiqadi). Ssenariyda `kurs`, `kursTo`,
  `icon`, `floats` (muqova belgilari) va `bg: "dokon"` (suhbatlar qandolat do'konida) berish mumkin; sotuvchi
  qahramon — `nilufar`. Restoran videolari avvalgidek (sukut bo'yicha restoran zali). Birinchi namuna — 10-mavzu
  (`m10`, savdo jarayoni, ~5 daqiqa).
- **Ball va reyting** pullik fan uchun hozircha yuritilmaydi: asosiy fanning ball va reytingi bilan aralashmasligi
  uchun ularni fanlar bo'yicha ajratish alohida hal qilinadi.

## O'yin arenasi (`arena.html`)

Talabalar o'rtasidagi 2–4 kishilik musobaqa: xona yaratiladi, kod yoki havola
bilan qo'shiladi, 3–10 ta mini-o'yin ketma-ket o'ynaladi, har raundda o'rin
bo'yicha ball beriladi (100 / 75 / 50 / 25, teng natijalar o'rtacha oladi).

- Kirish: darsdagi hisob bilan (`terdu_student`), o'qituvchi tasdig'i talab qilinadi.
- Ma'lumotlar: `arena/rooms/<KOD>` (meta, players, state, scores, pts, tot) va
  `arena/public/<KOD>` — ochiq musobaqalar ro'yxati. **Tarix saqlanmaydi.**
- Host raundni boshlaydi va ballni hisoblaydi; host 25 soniya ko'rinmasa,
  ro'yxatdagi birinchi faol o'yinchi uning o'rnini egallaydi.
- **Arena ballari dars reytingidan butunlay ajratilgan:** ular `students/` ga
  yozilmaydi, hech qayerda to'planmaydi va musobaqa tugashi bilan ahamiyatini
  yo'qotadi. O'yin — talabalar uchun kichik chalg'ish, baho vositasi emas.
- Tugagan xona 3 daqiqadan keyin o'chiriladi, tashlab ketilgani 6 soatdan keyin
  (`arena/meta/cleanAt` qulfi bilan).
- **14 ta o'yin:** viktorina, so'z topish, 2048, **ilon dueli** (2 kishilik), xotira kartalari, tez yozish,
  reaksiya, matematika, rasm topish, **josus (3–12 kishi)**, uch toshcha,
  **shashka**, **shaxmat**, **jang maydoni** (Risk uslubidagi strategiya).
- **Josus:** 25 ta joy, har birida 8 ta rol (qorovul, shifokor, farrosh…);
  3–7 kishida 1 ta josus, 8–13 da 2 ta, 14+ da 3 ta josus bo'ladi va ular
  bir-birini biladi.
- **Ilon dueli:** ikki o'yinchi bitta maydonda. Harakat sekin (450 ms),
  shuning uchun o'ylab yurish kerak. Sinxronlash determinatsiyalangan:
  ikkala brauzer bir xil urug'dan bir xil o'yinni hisoblaydi, faqat
  yo'nalish o'zgarishlari (tik raqami bilan) bazaga yoziladi va butun
  o'yin har kadrda qaytadan hisoblanadi — kechikkan buyruq ham o'z
  joyiga tushadi. Raqibning tanasiga, devorga yoki o'ziga urilsa — mag'lub;
  peshma-pesh urilsa — durrang.
- **Jang maydoni:** 30 ta olti burchakli hudud, 5 ta mintaqa bonusi, 14 ta
  karta, energiya (10 + 5×egallangan hudud, maks 25), qo'shin = hudud/2 +
  bonuslar. Raund: rejalashtirish (62 s) → bir vaqtda simulyatsiya → natija.
  8 raund yoki maxfiy topshiriq bajarilgunicha. Jamoa rejimi 2×2 ham bor.
- **Xona 20 kishigacha:** yaratishda 4/6/8/12/16/20 tanlanadi. Ball o'rin bo'yicha
  taqsimlanadi (1-o'rin 100, oxirgisi 10). Juftlik o'yinlari (uch toshcha,
  shashka, shaxmat) o'yinchilarni juftlarga bo'ladi, toq qolgani o'rtacha ball oladi.
- **♾ Vaqtsiz stol o'yinlari:** Shashka, Shaxmat va To'rttalik vaqt bilan cheklanmaydi (`state.nt=1`; xona yaratishda
  «Har o'yin uchun vaqt» tanlansa — o'sha vaqt amal qiladi). HUD da o'tgan vaqt, **🤝 Durang** taklifi (raqib qabul
  qiladi yoki rad etadi) va **🏳 Taslim** tugmalari; raqib aloqadan chiqsa (uning `seen` belgisi 45 s o'zgarmasa —
  ogohlantirish, 90 s — g'alaba). Holat: `rooms/<KOD>/duel/r<N>/p<juft> = {rs, dw, dx, da}`.
- **💬 Xona chati:** 2 va undan ko'p kishilik har bir xonada (lobbi, o'yin, natijalar) pastki o'ng burchakda 💬 tugmasi:
  xabarlar (200 belgigacha), tezkor javoblar (👍 😂 🔥 👏 GG 🤝), o'qilmaganlar soni va yangi xabar pufakchasi.
  `rooms/<KOD>/chat/<kalit> = {u, n, t, at}` — xona bilan birga o'chadi. Chatga yozilgan harflar o'yinga bormaydi.
- **Yolg'iz mashq:** bosh sahifadagi 🎯 tugmasi bitta kishilik xona ochadi. O'yin paytida **⏸ Pauza** (vaqt to'xtaydi —
  tugash vaqti pauza davomiyligiga suriladi, o'yin maydoni xiralashadi, klaviatura o'yinga bormaydi; boshqa ilova yoki
  varaqqa o'tilsa — o'zi pauza) va **🚪 Chiqish** (so'raladi; xona o'chiriladi, natija saqlanmaydi). Pauza oynasida
  «🔄 Qaytadan boshlash» ham bor.
- **🧩 Yakka puzzle (`#/puzzle`):** rasm va qiyinlik tanlanadi — 16 / 36 / 64 / 100 / 144 / ~200 bo'lak. Bo'limlar:
  🏙 Shaharlar (17), 📈 Iqtisod (14), 📷 Fotosuratlar (`fayllar/puzzle/` papkasidagi rasmlar). Vaqt cheklanmagan, ⏸ pauza va
  🚪 chiqish bor; holat brauzerda saqlanadi (`pz_save_v1`) — keyin «▶ Davom ettirish». 💡 yordam (bitta bo'lakni joyiga
  qo'yadi), 🖼 **asl rasm doim ko'rinadi** (kompyuterda taxta yonida, telefonda tepadagi yopishqoq panelda; bosilsa —
  ekran bo'ylab katta; duel va jamoaviy puzzle'dagi kichik rasm ham bosilsa kattalashadi), 👁 namuna (taxta ustida xira), ➕/➖ kattalashtirish, kompyuterda sichqoncha bilan sudrash; rekordlar `pz_best_v1`. Baza kerak emas.
  Rasm kanvasga chiziladi va bir xil ko'rinadigan bo'laklar (masalan, bir xil osmon) o'zaro almashinuvchi hisoblanadi.
  **Yangi fotosurat qo'shish:** GitHub'da `fayllar/puzzle` papkasini oching → **Add file → Upload files** → JPG/PNG/WEBP
  (har biri 2 MB gacha) → **Commit**. 1–2 daqiqada «📷 Fotosuratlar» da chiqadi. Fayl nomi — rasm nomi: `Rim__Kolizey.jpg`
  → «Rim · Kolizey» (ikki pastki chiziq — «·», bittasi — bo'sh joy). Ro'yxatni (`fayllar/puzzle/rasmlar.json`) GitHub Pages
  (Jekyll) o'zi tuzadi; u ochilmasa, `arena.html` dagi `PZ_FOTO` ro'yxati ishlatiladi. Rasmni o'chirish — papkadan faylni
  o'chirish.
- **🟢 Hozir onlayn va taklif:** arenaga kirgan talaba `arena/on/<sid>` ga har 15 soniyada belgi qo'yadi (server vaqti,
  45 soniyadan eskisi oflayn). Bosh sahifada onlaynlar ro'yxati (🟢 bo'sh / 🎮 o'yinda) va «⚔️ Taklif» tugmasi: o'yin
  tanlanadi (Shashka, Shaxmat, To'rttalik, Puzzle duel) → taklif qiluvchi 2 kishilik yopiq xona ochadi (`meta.duel`) va
  `arena/inv/<kimga>/<kimdan>` ga yozadi. Taklif olgan talabada oyna chiqadi (60 soniya): **Qabul** — xonaga kiradi va host
  o'yinni darhol boshlaydi; **Rad** — `meta.dec`, taklif qiluvchida «rad etdi». Javob bo'lmasa — «javob bermadi», qayta
  taklif qilish mumkin. O'yin oxirida «🔁 Revansh».
- **⏳ Kutilayotgan o'yinlar:** «O'yin ochish» — bitta o'yinli ochiq xona (`meta.quick`, `arena/public/<KOD>`: `n`/`max`).
  Ro'yxatda o'yin, kim ochgani, joylar (●●○) va «yana N joy» ko'rinadi; joylar to'lganda o'yin o'zi boshlanadi va
  ro'yxatdan chiqadi (host «Boshlash» ni ertaroq ham bosishi mumkin).
- **Yangi o'yinlar:** 🧩 **Puzzle duel** (juftlik, 4×4, har biriga boshqa rasm; kim birinchi yig'sa — g'olib, raqibning
  taxtasi qotadi), 🖼 **Jamoaviy puzzle** (hamma bitta rasmni birga yig'adi: 2 kishi — 4×4, 5 daqiqa; 3–4 — 5×5, 8 daqiqa;
  5+ — 6×6, 10 daqiqa; qadamlar `rooms/<KOD>/pz/r<N>/m` da, har bir brauzer bir xil tartibda qo'llaydi), 🟡 **To'rttalik**
  (Connect Four), 🔢 **Sudoku poygasi** (6×6, hammaga bir xil; har qanday to'g'ri yechim qabul qilinadi). Puzzle rasmlari
  saytning o'zida SVG bilan chiziladi (31 ta: 17 ta shahar — Samarqand, Toshkent, Buxoro, Xiva, Termiz, Parij, London, Rim,
  Istanbul, Qohira, Agra, Xitoy devori, Tokio, Singapur, Dubay, Nyu-York, Sidney; 14 ta iqtisod — bozor, bank, birja, onlayn
  to'lov, zavod, port, logistika, supermarket, kafe, startap, fermer xo'jaligi, yashil energiya, qurilish, turizm) — tashqi
  fayl talab qilmaydi. Duel va jamoaviy puzzle shu SVG rasmlardan tasodifiy tanlaydi.

**Cheklov (halol eslatma):** sayt GitHub Pages'da, ya'ni serversiz ishlaydi.
Shuning uchun ballni serverda qayta hisoblash imkoni yo'q. Himoya choralari:
har bir o'yinchi faqat o'z natijasini yozadi, bir raundga bitta natija
qabul qilinadi, natija raund oynasidan tashqarida hisobga olinmaydi va
hammasi o'qituvchiga ko'rinadigan bazada saqlanadi. Bu oddiy aldashni
to'xtatadi, lekin brauzer konsolini biladigan talabani to'xtata olmaydi.

## ⌨️ Yozuv Marafoni (`arena.html#/yozuv`)

Tez yozish poygasi: matnni qancha tez va to'g'ri yozsang, yuguruvching shuncha
tez yuguradi. Yuguruvchining yo'lakdagi o'rni = matnning to'g'ri yozilgan qismi.

**Fayllar** (`inject.py` ularni `arena.html` ga alohida `<script>` bloklari qilib qo'yadi):

| Fayl                 | Nima                                                                                                                                                                                                                             |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yozuv.js`           | O'yinning o'zi (`YZ` moduli): stadion grafikasi (Canvas), 48 xil yuguruvchi, yozish mexanikasi, mashq, jonli poyga, natija ekrani, ovozlar                                                                                       |
| `yozuv_matnlar.json` | Matnlar: faqat tadbirkorlik va iqtisod mavzusida, lotin alifbosida — o'zbekcha va inglizcha × 3 daraja (oson, o'rta, qiyin), har birida 15 ta. `fayllar/yozuv-matnlar.json` ga ham nusxa ko'chiriladi (o'qituvchi formasi uchun) |
| `yozuv_ball.js`      | Rasmiy natija hisobi `yzScore()` — arenaga va taqdimot dvigateliga (`/*@YZBALL@*/` o'rniga) **aynan bir xil** qo'yiladi                                                                                                          |

**Mashq poygasi** — server shart emas: 0–5 ta bot (tezligi talabaning so'nggi
natijalariga moslashadi) va shaxsiy rekord "sharpasi". Rekordlar
`localStorage` da (`yz_pb_v1`, `yz_hist_v1`, `yz_look_v1`, `yz_set_v1`);
eng yaxshi natija qiziqish uchun `arena/yzrec/<til>/<sid>` ga ham yoziladi
(reytingga ta'sir qilmaydi).

**Yozish qoidalari:** xato harf qizil, to'g'risi yashil; so'z faqat to'liq
to'g'ri yozilib bo'shliq bosilganda qabul qilinadi. Tutuq belgisining
barcha ko'rinishlari (' ‘ ’ ʻ ʼ ` ´) bir xil qabul qilinadi; kirill harf
yozilsa, klaviaturani lotin (EN) tiliga o'tkazish eslatiladi. Qo'yish (paste) va
bir urinishda 2 tadan ortiq belgi (avtomatik to'ldirish) qabul qilinmaydi.

**Jonli poyga** — o'qituvchi taqdimotdagi panelda («⚡ Jonli test» bo'limi →
«⌨️ Yozuv marafoni: jonli poyga tuzish») tuzadi: rejim (🏁 marra yoki
⏱ 1/2/3/5 daqiqa), til, daraja, matn (tasodifiy, ro'yxatdan yoki o'zi
yozgan), sana-vaqt, lobbi, kamida necha kishi, eslatma. Mavjud
`kahoot` qoidalari ishlatiladi, yangi qoida kerak emas:

- `kahoot/idx/<sana-yHHMM>` — `{type:"yz", sp:true, start, open, end, mode, dur, lang, lvl, min, note}`;
  kalit kunlik jonli testniki bilan to'qnashmaydi.
- `kahoot/games/<kalit>/q/0/t` — matn (startdan 4 soniya oldin ochiladi);
  `q/i`, `k/i` (i = 1…so'zlar soni) — har bir so'z nazorat nuqtasi.
- qo'shilish: `p/<sid>` (faqat lobbi vaqtida); talaba i-so'zni tugatganda
  `a/i/<sid> = {c:0, t: server vaqti}` bir marta yoziladi.
- `arena/yz/<kalit>/<sid>` — jonli o'rinlar (faqat animatsiya uchun), 2 kundan keyin tozalanadi.

O'rin: eng uzoq yetgan nazorat nuqtasi → unga ertaroq yetgan. Soniyasiga 15
belgidan tez natija shubhali deb belgilanadi. Kamida `min` kishi qatnashsa,
**1-o'rin +5, 2-o'rin +4, 3-o'rin +3 ball** umumiy reytingga qo'shiladi
(`khTotals`/`khAuto` → `gScore()`), poyga taqdimotlarda 20 daqiqa oldin
katta e'lon bilan ko'rsatiladi.

**Do'stlar bilan poyga (xona)** — talabalarning o'zi ochadi (Yozuv Marafoni o'qituvchi
tomonidan ochiq bo'lsagina): «➕ Xona ochish» → 4 belgili kod, 2–6 kishi kod yoki
«ochiq xonalar» ro'yxati orqali kiradi, xona egasi «▶ Poygani boshlash» ni bosadi
(5 soniyadan keyin start). Ma'lumot `arena/yzr/<KOD>` da (`meta` + `pl`), natija
o'yinchilar brauzerida hisoblanadi va **reytingga ta'sir qilmaydi**. «Shu xonada yana»
— egasi yangi matn bilan yangi raund ochadi; egasi chiqsa, xona keyingi o'yinchiga o'tadi;
6 soatdan eski xonalar tozalanadi.
