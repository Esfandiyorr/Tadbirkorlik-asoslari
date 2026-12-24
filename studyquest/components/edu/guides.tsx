'use client';
import { useL } from './ui';

/* 📖 Pedagogik metodlar qo'llanmasi: maqsad, vaqt va o'tkazish bosqichlari (vosita sahifasida ochiladi). */

export const GUIDES: Record<string, { goal: string; time: string; steps: string[] }> = {
  swot: {
    goal: 'Korxona, g‘oya yoki loyihaning ichki va tashqi omillarini tizimli baholash.',
    time: '20–30 daqiqa',
    steps: [
      'Tahlil obyektini aniq yozing (masalan, «Kampus yonidagi qahvaxona»).',
      'Guruhlar 4 kvadratni to‘ldiradi: S va W — ichki, O va T — tashqi omillar.',
      'Har bir bo‘limdan eng muhim 2–3 tasini ovoz bilan tanlang.',
      'Xulosa: kuchli tomon + imkoniyat = strategiya; zaiflik + xavf = ogohlantirish.',
    ],
  },
  cluster: {
    goal: 'Mavzu bo‘yicha bilimlarni bog‘lab, fikrlash xaritasini yaratish.',
    time: '10–15 daqiqa',
    steps: [
      'Doska markaziga asosiy tushunchani yozing.',
      'Qatnashchilar unga bog‘liq so‘z va iboralarni aytadi — tarmoq qilib qo‘shing.',
      'Har tarmoqdan kichik tarmoqlar chiqaring.',
      'Yakunda klaster asosida 3–4 gaplik xulosa tuzing.',
    ],
  },
  mindmap: {
    goal: 'Mavzuni ierarxik tuzilmada ko‘rish va eslab qolish.',
    time: '15–20 daqiqa',
    steps: [
      'Markazga mavzu, birinchi darajaga asosiy bo‘limlar.',
      'Har bo‘limga 2–4 ta kichik g‘oya va misol.',
      'Ranglar bilan bo‘limlarni ajrating.',
      'Xaritani PNG/PDF qilib saqlang va takrorlashda ishlating.',
    ],
  },
  venn: {
    goal: 'Ikki yoki uch tushunchaning o‘xshash va farqli jihatlarini aniqlash.',
    time: '10–15 daqiqa',
    steps: [
      'Taqqoslanadigan tushunchalarni tanlang (masalan, MChJ va YaTT).',
      'Xususiyatlarni ro‘yxat qiling.',
      'Har birini to‘g‘ri hududga joylashtiring: faqat A, faqat B yoki umumiy.',
      '«Tekshirish» bilan natijani ko‘ring va farqlarni muhokama qiling.',
    ],
  },
  fishbone: {
    goal: 'Muammoning sabablarini toifalar bo‘yicha tahlil qilish (Ishikava).',
    time: '20–25 daqiqa',
    steps: [
      'Baliq boshiga muammoni yozing (masalan, «Sotuv kamaydi»).',
      'Suyaklar — 6M toifalari: odamlar, usul, uskunalar, material, o‘lchov, muhit.',
      'Har toifaga sabab va dalil qo‘shing.',
      'Eng muhim sabablarni ⭐ bilan belgilab, yechim rejasini tuzing.',
    ],
  },
  bbb: {
    goal: 'Dars oldidagi va keyingi bilimlarni solishtirish (KWL).',
    time: 'Dars boshida 5, oxirida 5 daqiqa',
    steps: [
      'Dars boshida «Bilaman» ustunini to‘ldiring.',
      '«Bilishni xohlayman» — savollaringizni yozing.',
      'Dars oxirida «Bilib oldim» ustunini oching va to‘ldiring.',
      'Javob topilmagan savollarni keyingi darsga qoldiring.',
    ],
  },
  brainstorm: {
    goal: 'Qisqa vaqtda ko‘p g‘oya yig‘ish, so‘ng eng yaxshisini tanlash.',
    time: '15–20 daqiqa',
    steps: [
      'Muammo yoki savolni aniq qo‘ying.',
      '1-bosqich (5–7 daq.): faqat g‘oya yig‘iladi, tanqid qilinmaydi.',
      '2-bosqich: o‘xshash g‘oyalar guruhlanadi.',
      '3-bosqich: har kim 3 ta ovoz beradi — eng yaxshilari tanlanadi.',
    ],
  },
  fsmu: {
    goal: 'Fikrni asoslab, misol bilan isbotlash va umumlashtirishni o‘rgatish.',
    time: '15 daqiqa',
    steps: [
      'Bahsli savol bering (masalan, «Startapni kredit bilan boshlash kerakmi?»).',
      'F — fikringizni yozing; S — sababini; M — misol yoki dalil.',
      'U — umumlashtiring.',
      'O‘qituvchi har bo‘limni mezon bo‘yicha baholaydi.',
    ],
  },
  case: {
    goal: 'Real vaziyatni tahlil qilib, asosli qaror qabul qilish.',
    time: '30–45 daqiqa',
    steps: [
      'Keysni o‘qing: vaziyat, muammo, ishtirokchilar va raqamlar.',
      'Tahliliy savollarga javob bering.',
      'Kamida 2 ta muqobil yechimni solishtiring.',
      'Qaror va uning asosini taqdim eting; o‘qituvchi namunaviy yechim bilan solishtiradi.',
    ],
  },
  debate: {
    goal: 'Argumentlash, dalil keltirish va nutq madaniyatini rivojlantirish.',
    time: '30–40 daqiqa',
    steps: [
      'Bahsli tezisni e’lon qiling, jamoalarni ajrating («Tarafdor» va «Qarshi»).',
      'Raundlar: kirish nutqi (2 daq.), raddiya (2 daq.), yakuniy nutq (1 daq.).',
      'Taymer bilan navbat bering.',
      'Hakamlar mezon bo‘yicha baholaydi, zal alohida ovoz beradi.',
    ],
  },
  hats: {
    goal: 'Masalani 6 xil nuqtai nazardan ko‘rib chiqish (Edvard de Bono).',
    time: '25–30 daqiqa',
    steps: [
      'Mavzuni bering va 6 guruhga qalpoq bering (yoki tasodifiy).',
      'Oq — faktlar, Qizil — hissiyot, Qora — xavf, Sariq — foyda, Yashil — g‘oya, Ko‘k — boshqaruv.',
      'Har guruh 5 daqiqada o‘z rangida fikr yozadi.',
      'Ko‘k qalpoq umumiy xulosa chiqaradi.',
    ],
  },
  cinquain: {
    goal: 'Mavzuni qisqa va ijodiy umumlashtirish.',
    time: '7–10 daqiqa',
    steps: [
      '1-qator — bitta ot (mavzu).',
      '2-qator — ikkita sifat; 3-qator — uchta fe’l.',
      '4-qator — 4 so‘zli fikr; 5-qator — bitta xulosa so‘z.',
      'Eng yaxshi sinkveynlarni galereyada ko‘rsating.',
    ],
  },
  tchart: {
    goal: 'Ikki tomonni (afzallik/kamchilik, sabab/oqibat) aniq taqqoslash.',
    time: '10 daqiqa',
    steps: [
      'Ustun nomlarini tanlang.',
      'Har ustunga kamida 3 ta fikr yozing.',
      'Eng kuchli dalillarni belgilang.',
      'Xulosa: qaysi tomon ustun?',
    ],
  },
  insert: {
    goal: 'Matnni faol, tanqidiy o‘qish.',
    time: '15–20 daqiqa',
    steps: [
      'Matnni o‘qing va har gapni belgilang: V — bilardim, + — yangi, − — fikrimga zid, ? — tushunmadim.',
      'Jadval o‘zi tuziladi.',
      '«?» belgilarini guruhda muhokama qiling.',
      'Yangi ma’lumotlardan 3 tasini xulosaga yozing.',
    ],
  },
  boomerang: {
    goal: 'Katta mavzuni bo‘lib o‘rganish va bir-biriga o‘rgatish (jigsaw).',
    time: '40–60 daqiqa',
    steps: [
      'Mavzu 3–5 qismga bo‘linadi; uy guruhlari tuziladi.',
      'Har qatnashchi o‘z qismini o‘rganadi (10 daq.).',
      'Bir xil qismli qatnashchilar ekspert guruhida muhokama qiladi (10 daq.).',
      'Uy guruhiga qaytib, bir-biriga tushuntiradi; yakunda qisqa test.',
    ],
  },
  scamper: {
    goal: 'Mavjud mahsulot yoki g‘oyani ijodiy yangilash.',
    time: '20–25 daqiqa',
    steps: [
      'Mahsulotni tanlang (masalan, oddiy somsa do‘koni).',
      '7 savol bo‘yicha g‘oya yozing: almashtir, birlashtir, moslashtir, o‘zgartir, boshqa maqsad, olib tashla, teskari qil.',
      'Har g‘oyani yangilik, amaliylik, xarajat va foyda bo‘yicha 1–5 baholang.',
      'Eng yuqori ball olgan 2–3 g‘oyani tanlang.',
    ],
  },
  whys: {
    goal: 'Muammoning ildiz sababini topish.',
    time: '10–15 daqiqa',
    steps: [
      'Muammoni aniq yozing.',
      '«Nega?» deb so‘rang va javobni yozing; keyingi «Nega?» shu javobdan.',
      'Odatda 5 qadamda ildiz sabab chiqadi (kamroq yoki ko‘proq ham bo‘ladi).',
      'Ildiz sabab uchun yechim, mas’ul va muddat belgilang.',
    ],
  },
  roleplay: {
    goal: 'Real hayotiy vaziyatni rollarda sinab ko‘rish.',
    time: '20–30 daqiqa',
    steps: [
      'Vaziyat va rollarni tayyorlang (maxfiy ma’lumotlar bilan).',
      'Rollarni tasodifiy taqsimlang — har kim faqat o‘z kartasini ko‘radi.',
      'Sahna vaqti taymer bilan.',
      'Baholash mezonlari bo‘yicha muhokama va xulosa.',
    ],
  },
};

export function Guide({ id }: { id: string }) {
  const L = useL();
  const g = GUIDES[id];
  if (!g) return null;
  return (
    <details className="edu-guide">
      <summary>📖 {L('Qanday o‘tkaziladi?', 'How to run it', 'Как проводить')}</summary>
      <p>
        <b>🎯 {L('Maqsad', 'Goal', 'Цель')}:</b> {g.goal}
      </p>
      <p>
        <b>⏱ {L('Vaqt', 'Time', 'Время')}:</b> {g.time}
      </p>
      <ol>
        {g.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
    </details>
  );
}
