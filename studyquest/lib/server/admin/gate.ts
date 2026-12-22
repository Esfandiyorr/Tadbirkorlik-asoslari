import 'server-only';
import { ModuleDisabled, standalone } from '../unistay/mode';
import { enabledModules } from '../../unistay/modules';

/* 🔌 10: yangi admin bo'limlarini darhol o'chirish. UNISTAY_MODULES=-admin-tasks (va boshqa kodlar) — bo'lim API'si
   404 beradi, panel eski ko'rinishiga qaytadi. Mustaqil rejimda modul ro'yxatda yoqilgan bo'lishi ham kerak. */
export function moduleOff(code: string, env = process.env.UNISTAY_MODULES || '') {
  if (env.split(',').some((t) => t.trim() === '-' + code)) return true;
  return standalone() && !enabledModules(env).some((m) => m.code === code);
}
export function requireModule(code: string) {
  if (moduleOff(code)) throw new ModuleDisabled(code);
}
