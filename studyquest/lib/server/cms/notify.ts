import 'server-only';
import { EXTRA_TEXTS } from '../../cms/extra-texts';
import { fill, type Vars } from '../../cms/runtime';
import { ANY } from '../../cms/types';
import { currentLive } from './live';

/* 🔔 10.1: bildirishnoma matnlari — standarti lib/cms/extra-texts.ts da, administrator nashr qilgani CMS'da.
   Shablon faqat ko'rinadigan matn: kimga va qachon yuborilishi, summa, buyurtma va talaba ma'lumotlari — kodda.
   Matn olinmasa (baza javob bermasa) xabar standart matn bilan ketaveradi. Yopiq sinov rejimida nashr qilingan
   shablon ham yuborilmaydi — talabalar standart matnni oladi. */
export type NotifyText = (key: string, vars?: Vars) => string;
const DEFAULTS = new Map(
  EXTRA_TEXTS.filter((x) => x.p === 'notify').map((x) => [x.key.slice('notify.'.length), x.d[0]]),
);
export const defaultNotify: NotifyText = (key, vars) => fill(DEFAULTS.get(key) || '', vars);

export async function notifyTexts(): Promise<NotifyText> {
  try {
    const live = await currentLive();
    const own = live.mode === 'all' ? live.layers[ANY]?.texts.uz : undefined;
    if (!own) return defaultNotify;
    return (key, vars) => {
      const text = own['notify.' + key];
      return text ? fill(text, vars) : defaultNotify(key, vars);
    };
  } catch {
    return defaultNotify;
  }
}
