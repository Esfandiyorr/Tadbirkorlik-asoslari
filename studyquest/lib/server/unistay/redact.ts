/* 🙈 Brauzerga ketadigan javobdan maxfiy maydonlarni olib tashlash (oxirgi himoya qatlami). Asosiy qoida — server
   bunday maydonni umuman yubormaydi; bu filtr eski yozuvlardan (masalan, ko'chirilgan Firebase profili) tasodifan
   qolgan PIN, xesh, telefon, push obunasi yoki kalitni ushlab qoladi. */

const SECRET_KEY =
  /^(pin|pins|pincode|pinhash|hash|salt|password|passwordhash|password_hash|passhash|phone|phones|phonenumber|tel|telephone|push|pushsub|pushsubscription|pushsubscriptions|subscription|subscriptions|fcmtoken|fcmtokens|token|tokens|secret|secrets|apikey|recoverycodes|totp|otp|mfasecret)$/i;

export const isSecretKey = (key: string) => SECRET_KEY.test(key.replace(/[-_]/g, ''));

export function redactSecrets<T>(value: T, depth = 0): T {
  if (depth > 12 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((x) => redactSecrets(x, depth + 1)) as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>))
    if (!isSecretKey(k)) out[k] = redactSecrets(v, depth + 1);
  return out as T;
}
