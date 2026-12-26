import 'server-only';
import type { BankCat } from '../../arena/bank';
import type { ArenaQuestionInput } from '../../arena/types';

/* 📚 UniStay tayyorlagan blankalar: kutubxona birinchi kundan bo'sh turmasin va har kim darhol o'ynab ko'rsin.
   Faqat serverda (to'g'ri javoblar brauzerga chiqmaydi). To'g'ri javob — birinchi variant: xonada variantlar
   aralashtiriladi. Bitta savolda bitta to'g'ri javob; javobi bahsli yoki vaqt o'tib eskiradigan savol yozilmaydi. */
type Row = [q: string, a: string[], e?: string];
const set = (id: string, cat: BankCat, title: string, rows: Row[]) => ({
  id,
  cat,
  title,
  qs: rows.map(([q, a, e]): ArenaQuestionInput => ({ q, a, c: 0, ...(e ? { e } : {}) })),
});

export const STARTER = [
  set('s0000000000a1', 'lang', 'Ingliz tili: boshlang‘ich daraja', [
    ['«Olma» ingliz tilida qanday aytiladi?', ['Apple', 'Orange', 'Grape', 'Pear']],
    [
      'Bo‘sh joyni to‘ldiring: “Yesterday I ___ to school.”',
      ['went', 'go', 'goes', 'gone'],
      '«Yesterday» — o‘tgan zamon: go → went.',
    ],
    [
      '“Child” so‘zining ko‘plik shakli qaysi?',
      ['children', 'childs', 'childes', 'childrens'],
      'Bu so‘z qoidaga bo‘ysunmaydi: one child — two children.',
    ],
    ['Bo‘sh joyni to‘ldiring: “She ___ a teacher.”', ['is', 'are', 'am', 'be']],
    ['“Big” so‘zining ma’nosi teskari bo‘lgan so‘zni toping', ['small', 'large', 'huge', 'great']],
    ['Haftaning «chorshanba» kuni ingliz tilida', ['Wednesday', 'Tuesday', 'Thursday', 'Sunday']],
    [
      'Bo‘sh joyni to‘ldiring: “There ___ three books on the table.”',
      ['are', 'is', 'am', 'be'],
      'Ko‘plik (three books) bilan «are» ishlatiladi.',
    ],
    [
      '“Thank you!” deganga odobli javob qaysi?',
      ['You’re welcome', 'Good night', 'See you', 'Excuse me'],
    ],
    [
      'Bo‘sh joyni to‘ldiring: “He is ___ than his brother.”',
      ['taller', 'tall', 'tallest', 'more tall'],
      'Qiyosiy daraja: qisqa sifatga -er qo‘shiladi va «than» keladi.',
    ],
    [
      '“Library” so‘zining tarjimasi qaysi?',
      ['Kutubxona', 'Kitob do‘koni', 'Laboratoriya', 'Maktab'],
    ],
  ]),
  set('s0000000000a2', 'logic', 'Mantiqiy savollar', [
    [
      'Qatorni davom ettiring: 2, 4, 8, 16, …',
      ['32', '24', '30', '18'],
      'Har son oldingisidan ikki baravar katta.',
    ],
    [
      '1 kg paxta og‘irmi yoki 1 kg temirmi?',
      ['Ikkalasi teng', 'Temir', 'Paxta', 'Aytib bo‘lmaydi'],
    ],
    [
      'Bugun chorshanba. 100 kundan keyin haftaning qaysi kuni bo‘ladi?',
      ['Juma', 'Payshanba', 'Shanba', 'Chorshanba'],
      '100 = 14 hafta va 2 kun: chorshanbadan ikki kun keyin — juma.',
    ],
    [
      'Poygada ikkinchi o‘rinda ketayotgan odamni quvib o‘tdingiz. Endi nechanchi o‘rindasiz?',
      ['Ikkinchi', 'Birinchi', 'Uchinchi', 'To‘rtinchi'],
      'Siz uning o‘rnini egalladingiz — birinchi odam hali oldinda.',
    ],
    [
      'Qatorni davom ettiring: 1, 1, 2, 3, 5, 8, …',
      ['13', '11', '12', '16'],
      'Har son — oldingi ikkitasining yig‘indisi.',
    ],
    [
      'Fermerda 17 ta qo‘y bor edi. 9 tasidan boshqa hammasi sotildi. Nechta qo‘y qoldi?',
      ['9', '8', '17', '0'],
      '«9 tasidan boshqa hammasi» — demak 9 tasi sotilmagan.',
    ],
    [
      'Soat roppa-rosa 3:00. Soat va daqiqa millari orasidagi burchak necha gradus?',
      ['90°', '60°', '45°', '120°'],
    ],
    [
      '5 ta dastgoh 5 daqiqada 5 ta detal yasaydi. 100 ta dastgoh 100 ta detalni necha daqiqada yasaydi?',
      ['5', '100', '20', '50'],
      'Bitta dastgoh bitta detalni 5 daqiqada yasaydi; 100 tasi bir vaqtda ishlaydi.',
    ],
    [
      'Oilada 5 aka-uka bor, har birining bittadan singlisi bor. Oilada jami nechta farzand?',
      ['6', '10', '5', '7'],
      'Singil bitta — u beshalasiga ham singil.',
    ],
    [
      'Narx avval 10 % ga oshdi, keyin 10 % ga tushdi. Boshlang‘ich narxga nisbatan nima bo‘ldi?',
      ['1 % ga kamaydi', 'O‘zgarmadi', '1 % ga oshdi', '10 % ga kamaydi'],
      '100 → 110 → 99.',
    ],
  ]),
  set('s0000000000a3', 'zakovat', 'Zakovat savollari', [
    [
      'Qaysi sayyora «Qizil sayyora» deb ataladi?',
      ['Mars', 'Venera', 'Yupiter', 'Merkuriy'],
      'Mars sirtidagi temir oksidi unga qizg‘ish rang beradi.',
    ],
    ['Shaxmat taxtasida nechta katak bor?', ['64', '32', '81', '100'], '8 × 8 = 64.'],
    [
      'Odam tanasidagi eng katta a’zo qaysi?',
      ['Teri', 'Jigar', 'O‘pka', 'Miya'],
      'Katta odamda terining yuzasi taxminan 1,5–2 m².',
    ],
    [
      'Yorug‘lik Quyoshdan Yergacha taxminan qancha vaqtda yetib keladi?',
      ['8 daqiqada', '8 soniyada', '8 soatda', 'Bir zumda'],
    ],
    [
      'Yer havosida qaysi gaz eng ko‘p?',
      ['Azot', 'Kislorod', 'Karbonat angidrid', 'Vodorod'],
      'Azot — taxminan 78 %, kislorod — 21 %.',
    ],
    [
      'Olimpiya bayrog‘ida nechta halqa bor?',
      ['5', '4', '6', '7'],
      'Halqalar dunyoning beshta qismini bildiradi.',
    ],
    ['«Mona Liza» asari muallifi kim?', ['Leonardo da Vinchi', 'Mikelanjelo', 'Rafael', 'Van Gog']],
    [
      'Eng kichik tub son qaysi?',
      ['2', '1', '3', '0'],
      '1 tub son hisoblanmaydi; 2 — yagona juft tub son.',
    ],
    [
      'Qaysi biri hayvonlar ichida eng kattasi?',
      ['Ko‘k kit', 'Afrika fili', 'Jirafa', 'Oq akula'],
      'Ko‘k kitning uzunligi 30 metrgacha yetadi.',
    ],
    ['Suv dengiz sathida necha gradusda qaynaydi?', ['100 °C', '90 °C', '80 °C', '120 °C']],
  ]),
  set('s0000000000a4', 'history', 'O‘zbekiston: tarix va geografiya', [
    [
      'O‘zbekistonda Mustaqillik kuni qachon nishonlanadi?',
      ['1-sentabr', '8-dekabr', '21-mart', '1-oktabr'],
    ],
    ['Registon maydoni qaysi shaharda?', ['Samarqand', 'Buxoro', 'Xiva', 'Toshkent']],
    ['Amir Temur nechanchi yilda tug‘ilgan?', ['1336', '1370', '1405', '1394']],
    [
      '«Algoritm» so‘zi qaysi olim nomidan kelib chiqqan?',
      ['Al-Xorazmiy', 'Al-Farg‘oniy', 'Beruniy', 'Ibn Sino'],
    ],
    ['Ichan qal’a qaysi shaharda joylashgan?', ['Xiva', 'Buxoro', 'Shahrisabz', 'Qo‘qon']],
    [
      'O‘zbekistonda nechta viloyat bor?',
      ['12', '10', '14', '9'],
      '12 viloyat, Qoraqalpog‘iston Respublikasi va Toshkent shahri.',
    ],
    ['«Tib qonunlari» asarining muallifi kim?', ['Ibn Sino', 'Beruniy', 'Forobiy', 'Al-Xorazmiy']],
    [
      'Termiz shahri qaysi daryo bo‘yida joylashgan?',
      ['Amudaryo', 'Sirdaryo', 'Zarafshon', 'Chirchiq'],
    ],
    [
      'Alisher Navoiyning «Xamsa» asari nechta dostondan iborat?',
      ['5', '4', '6', '7'],
      '«Xamsa» arabcha «beshlik» degani.',
    ],
    [
      'Samarqanddagi mashhur rasadxonani kim qurdirgan?',
      ['Mirzo Ulug‘bek', 'Zahiriddin Muhammad Bobur', 'Alisher Navoiy', 'Shohrux'],
    ],
  ]),
  set('s0000000000a5', 'exact', 'Tez hisob', [
    ['15 × 4 = ?', ['60', '45', '54', '64']],
    ['80 ning 25 foizi nechaga teng?', ['20', '25', '40', '16'], '25 % — chorak qism: 80 ÷ 4.'],
    ['2 + 2 × 2 = ?', ['6', '8', '4', '10'], 'Avval ko‘paytirish, keyin qo‘shish.'],
    ['144 ning kvadrat ildizi nechaga teng?', ['12', '14', '11', '13']],
    ['Uchburchak ichki burchaklarining yig‘indisi necha gradus?', ['180°', '360°', '90°', '270°']],
    ['3/4 o‘nli kasrda qanday yoziladi?', ['0,75', '0,34', '0,7', '1,33']],
    [
      'Tomonlari 5 sm va 8 sm bo‘lgan to‘g‘ri to‘rtburchakning yuzi',
      ['40 sm²', '26 sm²', '13 sm²', '45 sm²'],
    ],
    ['1 soat 45 daqiqa — bu necha daqiqa?', ['105', '145', '95', '115']],
    ['Tenglamani yeching: 3x − 6 = 9', ['x = 5', 'x = 1', 'x = 3', 'x = 6']],
    [
      '100 000 so‘mlik mahsulotga 15 % chegirma berildi. Yangi narx',
      ['85 000 so‘m', '115 000 so‘m', '90 000 so‘m', '80 000 so‘m'],
    ],
  ]),
];
