'use client';
/* 👁 «Oldindan ko'rish» oynasi (muharrir va dizayn konstruktori ichidagi iframe). Sayt shu oynada to'liq ishlaydi,
   lekin so'rovlarga serverning o'rniga ochgan oyna sun'iy ma'lumot bilan javob beradi: administratorning yoki
   talabalarning haqiqiy ma'lumoti ko'rinmaydi, to'lov, buyurtma, imtihon, ball va profil o'zgarmaydi.
   Bu fayl birinchi so'rovdan oldin ishga tushadi, shuning uchun provider va dizayn qatlamidan avval import
   qilinadi. Oddiy sahifada (iframe emas) hech narsa qilmaydi; mantig'ining o'zi — studio/preview.tsx da. */
export type PreviewHost = (win: Window) => void;
declare global {
  interface Window {
    __sqPreview?: PreviewHost;
    /** himoya o'rnatilgani belgisi — ochgan oyna shuni tekshiradi */
    __sqPreviewed?: boolean;
  }
}
export const PREVIEW_PARAM = 'korish';
let on = false;
if (typeof window !== 'undefined' && window.parent !== window) {
  try {
    const host = window.parent.__sqPreview;
    if (host && new URLSearchParams(location.search).get(PREVIEW_PARAM) === '1') {
      host(window);
      on = window.__sqPreviewed = true;
    }
  } catch {
    // boshqa saytning oynasi — ko'rish rejimi emas
  }
}
/** Shu oyna — oldindan ko'rish oynasimi. */
export const previewing = on;
