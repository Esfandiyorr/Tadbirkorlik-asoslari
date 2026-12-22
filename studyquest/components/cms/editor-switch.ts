'use client';
/* 🔌 Vizual muharrirni yoqish/o'chirish belgisi. Alohida kichik fayl: muharrirning o'zi (kod va uslub) faqat
   yoqilganda yuklanadi. Belgi shu oynada (sessionStorage) turadi — sahifa yangilansa ham muharrir ochiq qoladi. */
import { leaveSafe, safeMode } from './live';

export const EDIT_KEY = 'sq-edit';
export const EDIT_EVENT = 'sq-edit';
export type EditorStart = {
  /** qaysi sahifadan boshlash (#home) */
  hash?: string;
  /** shu kalitli yozuvni topib ko'rsatish */
  find?: string;
  /** ko'rib chiqiladigan yaratilgan dizayn */
  design?: string;
};
let start: EditorStart | null = null;
export const editorStart = () => start;
/** Yozuv topilgach (yoki muharrir yopilganda) belgi o'chadi. */
export const clearStart = () => void (start = null);
export const editorOn = () => {
  try {
    return sessionStorage.getItem(EDIT_KEY) === '1';
  } catch {
    return false;
  }
};
export function startEditor(p: EditorStart = {}) {
  start = p;
  try {
    sessionStorage.setItem(EDIT_KEY, '1');
  } catch {}
  const admin = /^#(admin|studiya)/.test(location.hash);
  if (p.hash) location.hash = p.hash.replace(/^#/, '');
  else if (admin) location.hash = 'home';
  // xavfsiz ko'rinishda nashr yuklanmagan — muharrir odatdagi ko'rinishda ochiladi
  if (safeMode()) return leaveSafe();
  window.dispatchEvent(new Event(EDIT_EVENT));
}
export function stopEditor() {
  clearStart();
  try {
    sessionStorage.removeItem(EDIT_KEY);
  } catch {}
  window.dispatchEvent(new Event(EDIT_EVENT));
}
