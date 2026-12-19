/* 💾 Test javoblari qoralamasi (04-topshiriq): server javob bermasa javoblar yo'qolmasin. Har o'zgarishda brauzer
   xotirasiga (localStorage) yoziladi; topshirilgach o'chiriladi. Yozib bo'lmasa (xususiy oyna, xotira to'la) —
   false qaytadi va sahifa «Qurilmada saqlanmadi» deb ochiq aytadi. Kalitda foydalanuvchi bor — bir qurilmada
   ikki hisob bir-birining javobini ko'rmaydi. To'g'ri javoblar bu yerda yo'q (ular faqat serverda). */

export type AnswerDraft<Q = unknown> = {
  quiz: string;
  attempt: string;
  deadline: number;
  questions: Q[];
  answers: Record<string, unknown>;
  at: number;
};
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const PREFIX = 'sq-answers:';
const key = (user: string, quiz: string) => PREFIX + user + ':' + quiz;
/** Vaqt tugagach server yana shuncha kutadi (lib/server/platform.ts: timeLimit + 5 s). */
export const DRAFT_GRACE = 5000;

function store(s?: Store | null): Store | null {
  if (s) return s;
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** true — qurilmada saqlandi; false — saqlanmadi. */
export function saveDraft(user: string, draft: AnswerDraft, s?: Store | null): boolean {
  const st = store(s);
  if (!st || !user) return false;
  try {
    st.setItem(key(user, draft.quiz), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

/** Qoralama: `open` — hali topshirsa bo'ladi; `late` — vaqt tugagan, javoblar serverga yetmagan. */
export function readDraft<Q = unknown>(
  user: string,
  quiz: string,
  now = Date.now(),
  s?: Store | null,
): { state: 'open' | 'late'; draft: AnswerDraft<Q> } | null {
  const st = store(s);
  if (!st || !user) return null;
  try {
    const raw = st.getItem(key(user, quiz));
    if (!raw) return null;
    const d = JSON.parse(raw) as AnswerDraft<Q>;
    if (!d || d.quiz !== quiz || !d.attempt || !Array.isArray(d.questions)) return null;
    return { state: now <= d.deadline + DRAFT_GRACE ? 'open' : 'late', draft: d };
  } catch {
    return null;
  }
}

export function clearDraft(user: string, quiz: string, s?: Store | null) {
  try {
    store(s)?.removeItem(key(user, quiz));
  } catch {}
}
