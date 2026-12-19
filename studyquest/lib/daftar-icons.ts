/* 🖋 Daftar dizaynida bezak emojilar o'rniga bir xil chiziqli ikonkalar (Lucide, public/skins/daftar/icons/*.svg).
   Asl dizaynda emoji o'zgarmaydi: ikonka faqat :root[data-skin='daftar'] ostida CSS niqobi bilan chiziladi
   (app/daftar-icons.css). Foydalanuvchi yozgan matndagi emojilarga tegilmaydi — faqat <Emo> bilan o'ralganlari.
   Yangi emoji qo'shilsa: shu ro'yxatga yozing va `node scripts/daftar-icons.mjs` ni ishga tushiring. */
export const DAFTAR_ICONS: Record<string, string> = {
  '📑': 'presentation',
  '⏱': 'timer',
  '🧪': 'flask-conical',
  '🎨': 'palette',
  '🎉': 'party-popper',
  '🎯': 'target',
  '⏳': 'hourglass',
  '💳': 'credit-card',
  '📚': 'library',
  '📕': 'book',
  '📘': 'book',
  '📖': 'book-open',
  '📅': 'calendar',
  '📊': 'chart-column',
  '⚡': 'zap',
  '🎮': 'gamepad-2',
  '🧩': 'puzzle',
  '🏆': 'trophy',
  '🧠': 'brain',
  '💡': 'lightbulb',
  '🏁': 'flag',
  '✏': 'pencil',
  '🃏': 'layers',
  '🎡': 'ferris-wheel',
  '🧭': 'compass',
  '☁': 'cloud',
  '🎫': 'ticket',
  '💬': 'message-circle',
  '🏅': 'medal',
  '⚙': 'settings',
  '💎': 'gem',
  '👥': 'users',
  '🗑': 'trash-2',
  '🚀': 'rocket',
  '❓': 'circle-help',
  '💰': 'piggy-bank',
  '📜': 'scroll-text',
  '✅': 'circle-check',
  '🧾': 'receipt',
  '🧮': 'calculator',
  '🤝': 'handshake',
  '📣': 'megaphone',
  '🚚': 'truck',
  '🎤': 'mic',
  '🌟': 'star',
  '🛒': 'shopping-cart',
  '🏷': 'tag',
  '💵': 'banknote',
  '💸': 'hand-coins',
  '🏦': 'landmark',
  '📈': 'trending-up',
  '📉': 'trending-down',
  '🗺': 'map',
  '🚢': 'ship',
  '🛡': 'shield',
  '✨': 'sparkles',
  '🔔': 'bell',
  '🎲': 'dices',
  '🎓': 'graduation-cap',
  '🧰': 'briefcase',
  '🛠': 'wrench',
  '🖼': 'image',
  '🕹': 'joystick',
  '🔗': 'link',
  '📰': 'newspaper',
  '📌': 'pin',
  '📄': 'file-text',
  '🎬': 'clapperboard',
  '🌐': 'globe',
  '⚖': 'scale',
  '⚔': 'swords',
  '💼': 'briefcase-business',
  '🍽': 'utensils',
  '🤵': 'concierge-bell',
  '🥗': 'salad',
  '☕': 'coffee',
};

/** Variatsiya belgisi (U+FE0F) va bo'shliqlarsiz kalit. */
const bare = (e: string) => e.replace(/\uFE0F/g, '').trim();

/** Emoji uchun Daftar ikonkasi nomi (bo'lmasa — undefined, emoji o'zicha qoladi). */
export const daftarIcon = (emoji: string) => DAFTAR_ICONS[bare(emoji)];

/** Matn boshidagi bitta emoji: «🎯 Jami qolgan» → ['🎯', 'Jami qolgan']. */
export function leadingEmoji(text: string): [string, string] | null {
  const m = /^(\p{Extended_Pictographic}\uFE0F?)\s*/u.exec(text);
  return m ? [m[1], text.slice(m[0].length)] : null;
}
