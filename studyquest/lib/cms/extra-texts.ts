/* 🔑 10.1: qo'lda ro'yxatga olingan matnlar. Bular kodda jadval ko'rinishida turadi yoki kaliti hisoblanadi
   (masalan, 'status.feature.' + bo'lim), shuning uchun scripts/cms-keys.mjs ularni o'zi topa olmaydi.
   Bildirishnomalar faqat o'zbekcha yuboriladi: en va ru — null (muharrirda faqat bitta til ko'rinadi).
   Standart matn shu yerda bir marta yoziladi, bildirishnoma kodi uni kalit bo'yicha oladi. */
import { BANK_CAT } from '../arena/bank';
import { ARENA_SECTIONS } from '../arena/games';
import { CLOSED_TEXT, FEATURES, FEATURE_INFO } from '../student-limits';
import { BADGE_NAMES, LEVEL_NAMES, ROLE_NAMES } from '../i18n';

export type TextKind =
  | 'button'
  | 'label'
  | 'title'
  | 'text'
  | 'placeholder'
  | 'aria'
  | 'alt'
  | 'message'
  | 'error'
  | 'empty';
export type TextDef = {
  key: string;
  /** sahifa (lib/cms/texts.generated.json → pages) */
  p: string;
  /** sahifadagi bo'lim nomi */
  s: string;
  k: TextKind;
  /** standart matn: o'zbekcha, inglizcha, ruscha (null — bu tilda ishlatilmaydi) */
  d: readonly [string, string | null, string | null];
  /** matndagi o'zgaruvchilar */
  v?: string[];
};

type Three = readonly string[];
const three = (key: string, p: string, s: string, k: TextKind, d: Three): TextDef => ({
  key,
  p,
  s,
  k,
  d: [d[0], d[1], d[2]],
});

/** Bildirishnoma shablonlari: [kalit, bo'lim, matn]. */
const NOTIFY: [string, string, string][] = [
  ['topic-open.title', 'Mavzu ochilganda', '🟢 {number}-mavzu ochildi'],
  ['topic-open.text', 'Mavzu ochilganda', '{topic}'],
  ['topic-due.text', 'Mavzu ochilganda', '{topic} · Ball yig‘ish muddati: {date} gacha.'],
  ['topic-read.title', 'Mavzu o‘qish uchun ochilganda', '📖 {number}-mavzu o‘qish uchun ochildi'],
  ['topic-read.text', 'Mavzu o‘qish uchun ochilganda', '{topic}'],
  ['video.title', 'Yangi video', '📺 Yangi video: {video}'],
  ['video.text', 'Yangi video', 'Videoni sayt ichida ko‘rasiz.'],
  ['race-soon.title', 'Jamoaviy poyga', '🏁 Jamoaviy poyga {time} da boshlanadi'],
  [
    'race-soon.text',
    'Jamoaviy poyga',
    'Bugungi jonli test o‘rniga — jamoaviy poyga! Havolani oching va ismingizni yozing: jamoalarga avtomatik bo‘linasiz (2–5 kishidan). Savollar 1–10-mavzulardan.',
  ],
  ['live-soon.title', 'Jonli test', '⚡ Jonli test {time} da boshlanadi'],
  [
    'live-soon.text',
    'Jonli test',
    'Qo‘shilish {open} da ochiladi{questions}. Kechikmang — o‘yin boshlangach qo‘shilib bo‘lmaydi!',
  ],
  ['live-new.title', 'Jonli test', '📅 {day} {time} da jonli test'],
  ['course-ok.title', 'Kurs muharriri', '✅ Kursingiz tasdiqlandi'],
  ['course-ok.text', 'Kurs muharriri', '«{title}» — tez orada saytga chiqariladi.'],
  ['course-back.title', 'Kurs muharriri', '✏️ Kursni tuzatish kerak'],
  [
    'course-back.text',
    'Kurs muharriri',
    '«{title}» — administrator izohini o‘qing va qayta yuboring.',
  ],
  ['course-live.title', 'Kurs muharriri', '🎉 Kursingiz saytda'],
  ['course-live.text', 'Kurs muharriri', '«{title}» — endi hamma ko‘radi.'],
  ['order-price.title', 'Buyurtma', 'Buyurtma narxi: {sum}'],
  [
    'order-price.text',
    'Buyurtma',
    '{order} — narxni tasdiqlang, keyin ish boshlanadi. Rozi bo‘lmasangiz, bekor qiling.',
  ],
  ['order-accepted.title', 'Buyurtma', 'Buyurtma qabul qilindi'],
  ['order-ready.title', 'Buyurtma', '📥 Buyurtmangiz tayyor'],
  ['order-ready.text', 'Buyurtma', '{order} — yuklab oling va tekshiring.'],
  [
    'order-ready-link.text',
    'Buyurtma',
    '{order} — havola orqali ko‘ring; yuklab olish to‘lovdan keyin ochiladi.',
  ],
  ['order-done.title', 'Buyurtma', '✅ Buyurtma yakunlandi'],
  ['order-download.title', 'Buyurtma', '📥 Yuklab olish ochildi'],
  ['order-download.text', 'Buyurtma', '{order} — tayyor ishni yuklab oling.'],
  ['order-cancelled.title', 'Buyurtma', '✖ Buyurtma bekor qilindi'],
  ['order-file.title', 'Buyurtma', '📎 Yangi fayl qo‘shildi'],
  ['order-extra.title', 'Buyurtma', '➕ Qo‘shimcha xarajat: {sum}'],
  [
    'order-extra.text',
    'Buyurtma',
    '{order} — sababini ko‘ring. Rozi bo‘lmaguningizcha jamiga qo‘shilmaydi.',
  ],
  ['order-move.title', 'Buyurtma', '📅 Yangi muddat taklif qilindi'],
  ['order-move.text', 'Buyurtma', '{order}: {date}. Rozi bo‘lsangiz, tasdiqlang.'],
  ['order-move-yes.title', 'Buyurtma', '✅ Yangi muddat qabul qilindi'],
  ['order-move-yes.text', 'Buyurtma', '{order}: {date} kuni tayyor bo‘ladi.'],
  ['order-move-no.title', 'Buyurtma', 'Muddat o‘zgarmadi'],
  ['order-move-no.text', 'Buyurtma', '{order}: {date} ga ko‘chirib bo‘lmadi. Yozishmani o‘qing.'],
  ['order-sample.title', 'Buyurtma', '🖼 Ishingizdan namuna so‘raldi'],
  [
    'order-sample.text',
    'Buyurtma',
    '«{title}» — rasmni ko‘rib, ruxsat bering yoki rad eting. Ruxsatsiz hech kimga ko‘rinmaydi.',
  ],
  ['order-late.title', 'Buyurtma', '⚠️ Buyurtma muddati o‘tdi'],
  ['order-late.text', 'Buyurtma', '{order} — yangi muddatni kelishish uchun buyurtmani oching.'],
  ['order-message.title', 'Buyurtma', '💬 Administratordan xabar'],
  ['question-answered.title', 'Savolga javob', 'Savolingizga javob berildi'],
  ['question-answered.text', 'Savolga javob', '{topic} — javobni o‘qing'],
  ['premium-on.title', 'Premium', '💎 To‘lov tasdiqlandi'],
  ['premium-on.text', 'Premium', 'Premium obunangiz faollashtirildi.'],
  ['premium-off.title', 'Premium', '💎 To‘lov tasdiqlanmadi'],
  ['premium-off.text', 'Premium', 'Savol bo‘lsa, «Adminga xabar» orqali yozing.'],
  ['pay-team.title', 'To‘lov (administratorga)', '💳 To‘lov tekshirish kutmoqda'],
  [
    'pay-team.text',
    'To‘lov (administratorga)',
    '«Bugungi ishlar → To‘lovlarni tekshirish»ni oching.',
  ],
  ['pay-ok.title', 'To‘lov', '✅ To‘lov tasdiqlandi'],
  ['pay-ok-course.text', 'To‘lov', '{title} — kurs ochildi.'],
  ['pay-ok-order.text', 'To‘lov', '{title} — buyurtma to‘langan deb belgilandi.'],
  ['pay-part.title', 'To‘lov', 'To‘lovning bir qismi qabul qilindi'],
  ['pay-part.text', 'To‘lov', '{title} — yana {rest} to‘lash kerak.'],
  ['pay-second.title', 'To‘lov', 'Ikkinchi to‘lov ham tushdi'],
  [
    'pay-second.text',
    'To‘lov',
    '{title} — ortiqcha pulni administrator ko‘rib chiqadi. Qayta to‘lamang.',
  ],
  ['pay-ask.title', 'To‘lov', '❓ To‘lov bo‘yicha savol bor'],
  ['pay-ask.text', 'To‘lov', '{title} — savolga javob bering. Qayta pul o‘tkazmang.'],
  ['pay-no.title', 'To‘lov', 'To‘lov tasdiqlanmadi'],
  ['pay-no.text', 'To‘lov', '{title} — sababini ko‘ring va ma’lumotni tuzatib, qayta yuboring.'],
  [
    'order-ready-sample.text',
    'Buyurtma',
    '{order} — namunani ko‘ring. Asl fayl to‘lov to‘liq tasdiqlangach ochiladi.',
  ],
  ['case-team.title', 'Murojaat (administratorga)', '🛟 Buyurtma bo‘yicha murojaat'],
  ['case-team-refund.title', 'Murojaat (administratorga)', '↩️ Pul qaytarish so‘raldi'],
  ['case-ask.title', 'Buyurtma bo‘yicha yordam', '❓ Murojaatingiz bo‘yicha savol bor'],
  ['case-ask-exec.title', 'Buyurtma bo‘yicha yordam', '❓ Administrator tushuntirish so‘radi'],
  ['case-ask.text', 'Buyurtma bo‘yicha yordam', '{title} — savolga javob bering.'],
  ['case-refund.title', 'Buyurtma bo‘yicha yordam', 'Qaror: pul qaytarish tasdiqlandi'],
  ['case-revise.title', 'Buyurtma bo‘yicha yordam', 'Qaror: ish tuzatishga yuborildi'],
  ['case-answer.title', 'Buyurtma bo‘yicha yordam', 'Murojaatga javob berildi'],
  ['case-rejected.title', 'Buyurtma bo‘yicha yordam', 'Qaror: so‘rov rad etildi'],
  ['case-done.text', 'Buyurtma bo‘yicha yordam', '{title} — sababi va keyingi qadamni ko‘ring.'],
  ['apply-team.title', 'O‘qituvchilik arizasi (administratorga)', '🎓 Yangi o‘qituvchilik arizasi'],
  ['apply-answer.title', 'O‘qituvchilik arizasi (administratorga)', '🎓 Ariza egasi javob berdi'],
  ['apply-ask.title', 'O‘qituvchilik arizasi', '❓ Arizangiz bo‘yicha savol bor'],
  [
    'apply-ask.text',
    'O‘qituvchilik arizasi',
    'Savolni o‘qib, javob bering — ariza shu joydan davom etadi.',
  ],
  ['apply-ok.title', 'O‘qituvchilik arizasi', '🎓 Arizangiz tasdiqlandi'],
  [
    'apply-ok.text',
    'O‘qituvchilik arizasi',
    'Keyingi qadam: ikki bosqichli kirishni yoqing va birinchi kursingizni yozing.',
  ],
  ['apply-no.title', 'O‘qituvchilik arizasi', 'Arizangiz bo‘yicha qaror chiqdi'],
  ['apply-no.text', 'O‘qituvchilik arizasi', 'Sababini va keyin nima qilish mumkinligini ko‘ring.'],
  ['grant-remind.title', 'Grantlar', '⏰ Muddatiga {days} kun qoldi'],
  [
    'grant-remind.text',
    'Grantlar',
    '«{name}» — hujjatlaringizni tekshiring va rasmiy saytga o‘zingiz yuboring.',
  ],
  ['grant-change.title', 'Grantlar', '🔄 Saqlagan imkoniyatingiz yangilandi'],
  ['grant-change.text', 'Grantlar', '«{name}» — o‘zgardi: {what}.'],
  ['grant-change.deadline', 'Grantlar', 'muddat'],
  ['grant-change.needs', 'Grantlar', 'talablar'],
  ['grant-change.money', 'Grantlar', 'mablag‘'],
  ['grant-change.docs', 'Grantlar', 'hujjatlar'],
  ['grant-change.url', 'Grantlar', 'rasmiy havola'],
  ['grant-change.about', 'Grantlar', 'umumiy ma’lumot'],
  ['cert-off.title', 'Sertifikat', 'Sertifikatingiz bekor qilindi'],
  ['cert-off.text', 'Sertifikat', '№ {number}. Sababini sertifikat sahifasida ko‘rasiz.'],
  ['cert-on.title', 'Sertifikat', '✅ Sertifikatingiz yana amalda'],
  ['cert-on.text', 'Sertifikat', '№ {number}'],
  ['passport-ok.title', 'Yutuqlar pasporti', '✅ Hujjatingiz tekshirildi'],
  [
    'passport-ok.text',
    'Yutuqlar pasporti',
    '«{name}» endi «UniStay tasdiqlagan» belgisi bilan turadi.',
  ],
  ['passport-back.title', 'Yutuqlar pasporti', '✏️ Hujjat qaytarildi'],
  ['passport-back.text', 'Yutuqlar pasporti', '«{name}»: sababini pasportingizda o‘qing.'],
  ['payout-team.title', 'Pul yechish (administratorga)', '💸 Pul yechish so‘raldi'],
  ['payout-paid.title', 'Pul yechish', 'Ulushingiz o‘tkazildi: {sum}'],
  ['payout-paid.text', 'Pul yechish', 'Hisobingizni tekshiring.'],
  ['payout-no.title', 'Pul yechish', 'Pul yechish so‘rovi rad etildi: {sum}'],
  ['payout-no.text', 'Pul yechish', 'Summa yana yechish mumkin bo‘lgan qoldiqqa qaytdi.'],
  ['refund-ok.title', 'Pul qaytarish', 'Qaytarish tasdiqlandi: {sum}'],
  ['refund-ok.text', 'Pul qaytarish', '{title} — pul bankda o‘tkazilgach yana xabar beramiz.'],
  ['refund-done.title', 'Pul qaytarish', 'Pul qaytarildi: {sum}'],
  ['refund-done.text', 'Pul qaytarish', '{title}'],
  ['bonus-on.title', 'Do‘stni taklif qilish', 'Taklif chegirmasi ochildi'],
  [
    'bonus-on.text',
    'Do‘stni taklif qilish',
    '{percent} chegirma. Keyingi xaridingizda bir marta ishlating.',
  ],
  ['bonus-off.title', 'Do‘stni taklif qilish', 'Taklif chegirmasi bekor bo‘ldi'],
  ['bonus-off.text', 'Do‘stni taklif qilish', 'Mukofot shartlari bajarilmadi.'],
];

export const EXTRA_TEXTS: TextDef[] = [
  // 🏷 sayt nomi va qisqa tavsifi: brauzer yorlig'i, telefonga o'rnatiladigan ilova nomi
  three('brand.name', 'brand', 'Sayt nomi', 'title', ['Unistay', 'Unistay', 'Unistay']),
  three('brand.description', 'brand', 'Sayt nomi', 'text', [
    'Unistay — o‘quv va xizmatlar platformasi: kurslar, jonli test va o‘yinlar, foydalanuvchilar bir-biriga xizmat ko‘rsatib pul ishlaydigan bozor.',
    'Unistay is a learning and services platform: courses, live quizzes and a marketplace where people earn by helping each other.',
    'Unistay — платформа для учёбы и услуг: курсы, живые тесты и биржа, где пользователи зарабатывают, помогая друг другу.',
  ]),
  ...FEATURES.map((f) =>
    three('status.feature-' + f + '.title', 'status', 'Bo‘lim yopilganda', 'title', [
      FEATURE_INFO[f].uz,
      FEATURE_INFO[f].en,
      FEATURE_INFO[f].ru,
    ]),
  ),
  three('status.feature-closed.text', 'status', 'Bo‘lim yopilganda', 'text', [
    CLOSED_TEXT.uz,
    CLOSED_TEXT.en,
    CLOSED_TEXT.ru,
  ]),
  // 🎮 Arena bo'limlari, o'yinlari va blanka yo'nalishlari (matni ro'yxatning o'zida: lib/arena/games.ts, bank.ts)
  ...ARENA_SECTIONS.flatMap((x) => [
    three(x.name[3], 'arena', 'Bo‘lim va o‘yin nomlari', 'title', [
      x.name[0],
      x.name[1],
      x.name[2],
    ]),
    ...x.games.flatMap((g) => [
      three(g.name[3], 'arena', 'Bo‘lim va o‘yin nomlari', 'title', [
        g.name[0],
        g.name[1],
        g.name[2],
      ]),
      three(g.text[3], 'arena', 'Bo‘lim va o‘yin nomlari', 'text', [
        g.text[0],
        g.text[1],
        g.text[2],
      ]),
    ]),
  ]),
  ...Object.values(BANK_CAT).map(({ name: n }) =>
    three(n[3], 'arena', 'Blanka yo‘nalishlari', 'label', [n[0], n[1], n[2]]),
  ),
  ...Object.entries(LEVEL_NAMES).map(([id, d]) =>
    three('points.level-' + id.toLowerCase() + '.label', 'points', 'Daraja nomlari', 'label', d),
  ),
  ...Object.entries(ROLE_NAMES).map(([id, d]) =>
    three('common.role-' + id + '.label', 'common', 'Rol nomlari', 'label', d),
  ),
  ...Object.entries(BADGE_NAMES).map(([id, d]) =>
    three('points.badge-' + id + '.label', 'points', 'Yutuq nomlari', 'label', d),
  ),
  ...NOTIFY.map(([key, s, uz]): TextDef => {
    const v = [...new Set([...uz.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))];
    return {
      key: 'notify.' + key,
      p: 'notify',
      s: 'Bildirishnoma: ' + s,
      k: key.endsWith('.title') ? 'title' : 'text',
      d: [uz, null, null],
      ...(v.length ? { v } : {}),
    };
  }),
];
