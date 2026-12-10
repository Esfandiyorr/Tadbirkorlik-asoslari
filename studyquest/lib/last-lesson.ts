/* ▶️ «Davom ettirish»: oxirgi ochilgan dars shu qurilmada eslab qolinadi (faqat dars id va vaqti,
   foydalanuvchi bo'yicha alohida). Serverga hech narsa yozilmaydi. */

const KEY = 'sq-last-lesson:';
/** 30 kundan eski yozuv ko'rsatilmaydi */
const MAX_AGE = 30 * 864e5;

export type LastLesson = { id: string; at: number };

export function rememberLesson(user: string, id: string, now = Date.now()) {
  try {
    localStorage.setItem(KEY + user, JSON.stringify({ id, at: now }));
  } catch {
    /* maxfiy rejim yoki to'lgan xotira — e'tiborsiz */
  }
}

export function readLastLesson(user: string, now = Date.now()): LastLesson | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY + user) || 'null');
    if (!v || typeof v.id !== 'string' || typeof v.at !== 'number') return null;
    if (now - v.at > MAX_AGE || v.at > now + 6e4) return null;
    return { id: v.id, at: v.at };
  } catch {
    return null;
  }
}

export function forgetLastLesson(user: string) {
  try {
    localStorage.removeItem(KEY + user);
  } catch {
    /* e'tiborsiz */
  }
}
