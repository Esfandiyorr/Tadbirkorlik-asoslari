/* ✈️ Menyudagi «Travel» tugmasi: turfirma saytiga olib boradigan bitta havola. Yoqish va ko'rinishini administrator
   tanlaydi (Sayt boshqaruvi → Aloqa va jamoa → «Travel tugmasi»), boshlang'ich holat — o'chiq. Turlar, narxlar va
   bronlar turfirma saytining o'zida; UniStay ularni saqlamaydi va boshqa sahifalarda ko'rsatmaydi. */
import type { Lang } from './types';

export const TRAVEL_URL = 'https://travel.unistay.uz';
/** sunset — to'q sariqdan pushtiga, sky — havorangdan ko'kka, sun — sariq fonda to'q yozuv */
export const TRAVEL_STYLES = ['sunset', 'sky', 'sun'] as const;
export type TravelStyle = (typeof TRAVEL_STYLES)[number];
export type TravelLinkState = { on: boolean; style: TravelStyle };
export const NO_TRAVEL: TravelLinkState = { on: false, style: 'sunset' };

/** Sayt tilini birga yuboradi (turfirma saytida o'sha til bo'lmasa, u o'zbekcha ochiladi). */
export const travelHref = (lang: Lang) => TRAVEL_URL + '/' + (lang === 'uz' ? '' : '?lang=' + lang);

export function cleanTravel(raw: unknown): TravelLinkState {
  const v = (raw || {}) as Partial<TravelLinkState>;
  return {
    on: v.on === true,
    style: TRAVEL_STYLES.includes(v.style as TravelStyle) ? v.style! : NO_TRAVEL.style,
  };
}
