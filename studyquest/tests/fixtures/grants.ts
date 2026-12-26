import type { GrantData } from '@/lib/grants';

/* Sun'iy imkoniyat: tashkilot, havola va shartlar o'ylab topilgan. */
export const sampleGrant: GrantData = {
  kind: 'grant',
  title: 'Sinov stipendiyasi 2027',
  org: 'Sinov jamg‘armasi',
  countries: ['DE'],
  fields: ['business', 'it'],
  levels: ['bachelor', 'bachelor-done'],
  about: { uz: 'Bir semestrlik o‘qish uchun sun’iy sinov stipendiyasi.', en: '', ru: '' },
  langNeed: 'set',
  langs: [{ lang: 'en', must: true, level: 'B2', tests: [{ t: 'ielts', min: 6 }] }],
  gpaNeed: 'set',
  gpa: { min: 4, scale: '5' },
  fund: 'part',
  cover: ['tuition', 'living'],
  fundNote: '',
  docs: [
    { k: 'passport', n: '' },
    { k: 'letter', n: '' },
    { k: 'other', n: 'Fakultet ma’lumotnomasi' },
  ],
  rules: [],
  deadline: { state: 'date', day: '2027-03-01', time: '23:59', tz: 'Europe/Berlin' },
  url: 'https://www.example.org/stipendiya',
};
