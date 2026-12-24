import { visualPath } from './site-visuals';

/* 🎨 Sayt uchun chizilgan rasmlar (public/art/*.svg): emoji turgan joyda (SiteVisual) shu rasm ko'rsatiladi.
   Administrator «Sayt rasmlari»da o'z rasmini yuklasa — o'sha ustun; ro'yxatda yo'q emoji o'z holicha qoladi. */
const BY_EMOJI: Record<string, string> = {
  // mavzular
  '💡': 'bulb',
  '🚀': 'rocket',
  '🧑‍🤝‍🧑': 'pair',
  '❓': 'question',
  '🧪': 'flask',
  '💰': 'moneybag',
  '📜': 'scroll',
  '✅': 'check',
  '🧾': 'receipt',
  '🧮': 'abacus',
  '🧩': 'puzzle',
  '📊': 'barchart',
  '🤝': 'handshake',
  '💬': 'chat',
  '📣': 'megaphone',
  '🚚': 'truck',
  '🎤': 'mic',
  '🌟': 'star-glow',
  '🛒': 'cart',
  '🏷️': 'tag',
  '💵': 'cash',
  '💸': 'cash-fly',
  '🏦': 'bank',
  '📈': 'chart-up',
  '📉': 'chart-down',
  '🗺️': 'map',
  '🚢': 'ship',
  '👥': 'people',
  '🛡️': 'shield',
  '📘': 'book-blue',
  '📗': 'book-green',
  '✨': 'sparkles',
  // bosh sahifa va fan rasmi
  '📑': 'slides',
  '🏆': 'trophy',
  '🎮': 'gamepad',
  '💼': 'briefcase',
  '🤵': 'waiter',
  '🥗': 'salad',
  '☕': 'coffee',
  '🍽️': 'dinner',
  // xizmatlar va kutubxona
  '🎓': 'gradcap',
  '📝': 'memo',
  '🔬': 'microscope',
  '📚': 'books',
  '🌐': 'web',
  '🎨': 'palette',
  '🌍': 'globe',
  '🗂️': 'folders',
  '🎬': 'clapper',
  '💎': 'gem',
  '🎯': 'target',
  '📕': 'book-red',
  '📰': 'newspaper',
  '⚖️': 'scales',
  '📄': 'doc',
  '🔗': 'link',
  '⭐': 'star',
  // restoran mavzulari
  '👋': 'wave',
  '🧼': 'soap',
  '⚠️': 'warning',
  '🥂': 'cheers',
  '🥜': 'nuts',
  '📋': 'clipboard',
  '🏅': 'medal',
  '🍱': 'bento',
  '👨‍🍳': 'chef',
  '💳': 'card',
  '🙏': 'thanks',
  '♿': 'accessible',
  '🔁': 'repeat',
  // kabinet
  '📅': 'calendar',
  '⏱️': 'clock',
  '🔔': 'bell',
  '⚙️': 'gear',
  '🧭': 'compass',
};

/** bitta emoji turli joyda turli ma'noda: mehmon sahifasidagi «Testlar» kartasi — kolba emas, topshiriqlar ro'yxati */
const BY_KEY: Record<string, string> = {
  [visualPath('home', 'guest-2')]: 'checklist',
};

/** emoji ko'rinish belgisi (U+FE0F) bilan ham, usiz ham yozilishi mumkin */
const plain = (text: string) => text.replace(/️/g, '').trim();
const table = new Map(Object.entries(BY_EMOJI).map(([emoji, name]) => [plain(emoji), name]));

/** Barcha chizilgan rasmlar nomi (public/art/<nom>.svg) */
export const ART_NAMES = [...new Set([...Object.values(BY_EMOJI), ...Object.values(BY_KEY)])];

export const artSrc = (name: string) => `/art/${name}.svg`;

/** Emoji (va joy kaliti) uchun chizilgan rasm manzili; chizilmagan bo'lsa — undefined */
export function emojiArt(emoji: string, key?: string): string | undefined {
  const name = table.get(plain(emoji));
  if (!name) return undefined;
  return artSrc((key && BY_KEY[key]) || name);
}
