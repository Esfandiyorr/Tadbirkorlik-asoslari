'use client';
import { part } from './part';

/* 🪟 Tugma bosilganda ochiladigan oynalar va faqat ma'lum odamlarga ko'rinadigan qismlar. Sahifa bilan birga
   yuklanmaydi — birinchi marta kerak bo'lganda keladi (components/part.tsx). */
const wait = null;
/* 💎 Premium taklifi, kartochkasi va belgisini tanlash */
export const PremiumOffer = part(() => import('./premium-offer').then((m) => m.PremiumOffer), {
  wait,
});
export const PremiumMine = part(() => import('./premium-offer').then((m) => m.PremiumMine), {
  wait,
});
export const PremiumMarkEditor = part(() => import('./premium-mark').then((m) => m.MarkEditor), {
  wait,
});
/* 🎭 Avatar tanlash oynasi */
export const AvatarPicker = part(() => import('./avatar-picker').then((m) => m.AvatarPicker), {
  wait,
});
/* 📢 E'lonni o'qish oynasi va e'lonlar ro'yxati */
export const NewsReader = part(() => import('./news-list').then((m) => m.NewsReader), { wait });
export const NewsItemReader = part(() => import('./news-list').then((m) => m.NewsItemReader), {
  wait,
});
export const NewsList = part(() => import('./news-list').then((m) => m.NewsList), { wait });
/* 🖼 «Daftar» bosh sahifasi rasmini tanlash oynasi */
export const HeroDialog = part(() => import('./home-art-picker').then((m) => m.HeroDialog), {
  wait,
});
/* 🖼 Kabinetdagi profil rasmini qo'yish oynasi */
export const PortraitEditor = part(
  () => import('./portrait-editor').then((m) => m.PortraitEditor),
  {
    wait,
  },
);
/* ✏️ Administrator uchun eski matn/rasm tahriri */
export const SiteEdit = part(() => import('./site-edit').then((m) => m.EditMode), {
  wait,
  quiet: true,
});
