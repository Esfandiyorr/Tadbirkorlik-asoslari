type SessionStorage = Pick<Storage, 'getItem' | 'setItem'>;

// Reuse the original anonymous account. Refreshing must never create a new owner.
export async function legacySessionToken(
  apiKey: string | undefined,
  storage: SessionStorage = localStorage,
  fetcher: typeof fetch = fetch,
  now = Date.now(),
) {
  const session = JSON.parse(storage.getItem('terdu_sa') || 'null');
  if (!session?.tok) throw new Error('Seans tugagan. Mavjud hisobingizga qayta kiring.');
  if (session.exp > now + 120000) return session.tok as string;
  if (!session.ref || !apiKey) throw new Error('Seans tugagan. Mavjud hisobingizga qayta kiring.');
  const response = await fetcher(
    'https://securetoken.googleapis.com/v1/token?key=' + encodeURIComponent(apiKey),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: session.ref }),
      signal: AbortSignal.timeout(10000),
    },
  );
  const result = await response.json();
  if (!response.ok || !result.id_token || result.user_id !== session.uid)
    throw new Error('Seans tugagan. Mavjud hisobingizga qayta kiring.');
  storage.setItem(
    'terdu_sa',
    JSON.stringify({
      ...session,
      tok: result.id_token,
      ref: result.refresh_token || session.ref,
      exp: now + Number(result.expires_in || 3600) * 1000,
    }),
  );
  return result.id_token as string;
}

export type NewCredentials = { pk: string; authVersion: number; pwSalt: string };
/** 🔑 Talaba o'z parolini almashtirgach brauzerdagi hisob yozuvi yangi kalit bilan yangilanadi — u tizimdan
    chiqmaydi va qayta kirishi shart emas (server shu brauzerni yangi kalit bilan tasdiqlab qo'ygan). */
export function keepLegacySession(
  session: NewCredentials | undefined,
  storage: SessionStorage = localStorage,
) {
  if (!session?.pk) return false;
  try {
    const student = JSON.parse(storage.getItem('terdu_student') || 'null');
    if (!student?.id) return false;
    storage.setItem('terdu_student', JSON.stringify({ ...student, ...session }));
    return true;
  } catch {
    return false;
  }
}

/** Parol almashgach sahifa qayta yuklanadi: ochiq darslar (talaba dvigateli) eski hisob yozuvi bilan ishlamasin.
    Xabar qayta yuklangandan keyin ko'rsatiladi (components/provider.tsx). */
export function reloadWithMessage(message: string) {
  try {
    sessionStorage.setItem('sq-flash', message);
  } catch {}
  location.reload();
}
