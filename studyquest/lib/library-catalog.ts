import 'server-only';
import type { LibraryItem } from './library';

type PopularBook = {
  slug: string;
  h: string;
  a: string;
  t: string;
  file?: string;
};

// First 20 titles in Mutolaa's public “Eng ko‘p o‘qilgan” collection, checked 2026-11-29.
const books: PopularBook[] = [
  {
    slug: 'odam-bo-lish-qiyin',
    h: 'Odam bo‘lish qiyin',
    a: 'O‘lmas Umarbekov',
    t: 'Yoshlar taqdiri, tanlov va insoniy mas’uliyat haqidagi roman.',
  },
  {
    slug: 'quroni-karim-manolari-tarjimasi',
    h: 'Qur’oni karim ma’nolari tarjimasi',
    a: 'Shayx Muhammad Sodiq Muhammad Yusuf',
    t: 'Qur’on oyatlari ma’nolarining o‘zbekcha tarjimasi.',
  },
  {
    slug: 'jinoyat-va-jazo',
    h: 'Jinoyat va jazo',
    a: 'Fyodor Dostoyevskiy',
    t: 'Jinoyat, vijdon va javobgarlikni yorituvchi psixologik roman.',
  },
  {
    slug: 'ikki-eshik-orasi',
    h: 'Ikki eshik orasi',
    a: 'O‘tkir Hoshimov',
    t: 'Urush yillari va undan keyingi davrda o‘zbek oilalarining taqdiri.',
  },
  {
    slug: 'o-tkan-kunlar',
    h: 'O‘tkan kunlar',
    a: 'Abdulla Qodiriy',
    t: 'Otabek va Kumush taqdiri orqali XIX asr Turkistoni tasvirlangan tarixiy roman.',
    file: 'https://kutubxona.samduuf.uz/download/4942',
  },
  {
    slug: 'dunyoning-ishlari',
    h: 'Dunyoning ishlari',
    a: 'O‘tkir Hoshimov',
    t: 'Ona xotirasi va oilaviy mehr haqidagi bir-biriga ulanadigan hikoyalar.',
  },
  {
    slug: 'kichkina-shahzoda',
    h: 'Kichkina shahzoda',
    a: 'Antuan de Sent-Ekzyuperi',
    t: 'Sayyoralar bo‘ylab sayohat, do‘stlik va mas’uliyat haqida qissa.',
  },
  {
    slug: 'uyg-onish-abu-ali-ibn-sino',
    h: 'Uyg‘onish: Abu Ali ibn Sino',
    a: 'Abdulqodir Zohidiy',
    t: 'Ibn Sinoning hayoti va ilmga intilishiga bag‘ishlangan asar.',
  },
  {
    slug: 'jinlar-bazmi',
    h: 'Jinlar bazmi',
    a: 'Abdulla Qodiriy',
    t: 'Xalq tasavvuri va sirli voqealar asosida yozilgan hikoya.',
  },
  {
    slug: 'dahshat',
    h: 'Dahshat',
    a: 'Abdulla Qahhor',
    t: 'Unsinning ozodlik istagi va og‘ir tanlovi tasvirlangan hikoya.',
  },
  {
    slug: 'alkimyogar',
    h: 'Alkimyogar',
    a: 'Paulo Koelo',
    t: 'Santyagoning safarida orzu, jasorat va o‘z yo‘lini topish mavzulari ochiladi.',
  },
  {
    slug: 'kecha-va-kunduz',
    h: 'Kecha va kunduz',
    a: 'Abdulhamid Cho‘lpon',
    t: 'XX asr boshidagi Turkiston hayoti va Zebining taqdiri tasvirlangan roman.',
  },
  {
    slug: 'oq-kema',
    h: 'Oq kema',
    a: 'Chingiz Aytmatov',
    t: 'Bolaning orzulari, tabiat va kattalar olami haqidagi qissa.',
  },
  {
    slug: 'asror-bobo',
    h: 'Asror bobo',
    a: 'Abdulla Qahhor',
    t: 'Asror bobo siymosi orqali urush davridagi insonlarning bardoshi yoritiladi.',
  },
  {
    slug: 'hayotga-muhabbat',
    h: 'Hayotga muhabbat',
    a: 'Jek London',
    t: 'Tabiat qo‘ynida omon qolish uchun kurash va inson irodasi haqidagi hikoya.',
  },
  {
    slug: 'mehrobdan-chayon-roman',
    h: 'Mehrobdan chayon',
    a: 'Abdulla Qodiriy',
    t: 'Anvar va Ra’no taqdiri orqali Qo‘qon xonligi davriga nazar.',
  },
  {
    slug: 'otamdan-qolgan-dalalar',
    h: 'Otamdan qolgan dalalar',
    a: 'Tog‘ay Murod',
    t: 'Dehqonqul hayoti orqali dehqon mehnati va davrning og‘ir sinovlari tasvirlangan roman.',
  },
  {
    slug: 'evrilish',
    h: 'Evrilish',
    a: 'Frans Kafka',
    t: 'Gregor Zamzaning g‘aroyib o‘zgarishi va oilasining munosabati haqidagi qissa.',
  },
  {
    slug: 'liderlar-kitobi',
    h: 'Liderlar kitobi',
    a: 'Otabek Xasanov',
    t: 'Yetakchilik, rahbarlik va jamoa boshqaruvi haqida.',
  },
  {
    slug: 'garov',
    h: 'Garov',
    a: 'Anton Chexov',
    t: 'Bankir va yosh huquqshunosning garovi orqali hayot qadri haqida hikoya.',
  },
];

export const LIBRARY_CATALOG: LibraryItem[] = books.map(({ slug, file, ...book }) => ({
  ...book,
  id: 'popular-' + slug,
  kind: 'book',
  language: 'uz',
  popular: true,
  at: 0,
  link: file ?? 'https://mutolaa.com/uz/book/' + slug,
  ...(file ? { pdf: true } : {}),
}));
