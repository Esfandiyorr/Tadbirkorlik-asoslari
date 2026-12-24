'use client';

/* 🔗 Bir martalik havola: #taklif=… (birinchi parol), #tiklash=… (yangi parol), #email=… (e-pochtani tasdiqlash).
   Kalit manzildan darhol olib tashlanadi (tarix, skrinshot va ulashishda qolmasin) va faqat POST bilan
   /api/auth/link ga yuboriladi. */
export const LINK_HASH = /^(taklif|tiklash|email)=([A-Za-z0-9_-]{10,100})$/;
