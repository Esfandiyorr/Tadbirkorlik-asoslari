/* 🐘 Mustaqil (UZCLOUD) yig'ishda «firebase/app» va «firebase/auth» o'rniga shu fayl qo'yiladi (next.config.ts):
   yangi serverda Firebase ishlatilmaydi, foydalanuvchi telefoniga uning kodi (~85 KB) ham yuklanmaydi.
   Mustaqil rejimda bu funksiyalar chaqirilmaydi; adashib chaqirilsa — sababi aytiladi. */
const off = (): never => {
  throw new Error('Firebase bu serverda ishlatilmaydi');
};
export const initializeApp = off,
  getApps = off,
  getAuth = off,
  onAuthStateChanged = off,
  signOut = off,
  signInWithEmailAndPassword = off,
  signInWithPopup = off;
export class GoogleAuthProvider {}
