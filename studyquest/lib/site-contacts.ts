/* 🔗 Aloqa, ijtimoiy tarmoqlar va «Bizning jamoa» — umumiy turlar va havola tekshiruvi (server va admin oynasi
   bitta qoidani ishlatadi). Kiritilmagan belgi yoki aloqa saytda ko'rinmaydi: soxta havola yo'q. */
import type { Lang } from './types';

export const SOCIALS = ['telegram', 'instagram', 'youtube', 'x', 'facebook'] as const;
export type SocialId = (typeof SOCIALS)[number];
export const SOCIAL: Record<SocialId, { name: string; hosts: string[]; base: string }> = {
  telegram: { name: 'Telegram', hosts: ['t.me', 'telegram.me'], base: 'https://t.me/' },
  instagram: { name: 'Instagram', hosts: ['instagram.com'], base: 'https://www.instagram.com/' },
  youtube: {
    name: 'YouTube',
    hosts: ['youtube.com', 'youtu.be'],
    base: 'https://www.youtube.com/@',
  },
  x: { name: 'X', hosts: ['x.com', 'twitter.com'], base: 'https://x.com/' },
  facebook: { name: 'Facebook', hosts: ['facebook.com', 'fb.com'], base: 'https://facebook.com/' },
};
export type SocialLinks = Partial<Record<SocialId, string>>;
export type SiteContacts = {
  links: SocialLinks;
  email: string;
  phone: string;
  address: string;
  hours: string;
};
export const NO_CONTACTS: SiteContacts = {
  links: {},
  email: '',
  phone: '',
  address: '',
  hours: '',
};

/** O'zbekcha majburiy, inglizcha va ruscha ixtiyoriy (bo'sh bo'lsa o'zbekchasi chiqadi). */
export type TeamText = { uz: string; en?: string; ru?: string };
export type TeamMember = {
  id: string;
  name: string;
  /** lavozimi yoki yo'nalishi: «Fan o'qituvchisi» */
  role: TeamText;
  /** nima vazifa qiladi */
  text?: TeamText;
  img?: string;
};
export const teamText = (v: TeamText | undefined, lang: Lang) => v?.[lang] || v?.uz || '';
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** «@nom», «nom», «t.me/nom» yoki to'liq havola → tekshirilgan https havola. Mos kelmasa — null, bo'sh — ''. */
export function socialUrl(id: SocialId, raw: string): string | null {
  const v = raw.trim();
  if (!v) return '';
  const { hosts, base } = SOCIAL[id];
  if (/^@?[A-Za-z0-9_.-]{2,60}$/.test(v) && !hosts.includes(v.toLowerCase().replace(/^www\./, '')))
    return base + v.replace(/^@/, '');
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : 'https://' + v);
  } catch {
    return null;
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port)
    return null;
  const host = url.hostname.toLowerCase().replace(/^(?:www|m)\./, '');
  if (!hosts.includes(host) || url.pathname.replace(/\/+$/, '').length < 2) return null;
  return 'https://' + url.hostname.toLowerCase() + url.pathname.replace(/\/+$/, '');
}
/** Telefon havolasi: +998 90 123 45 67 → tel:+998901234567 */
export const telHref = (phone: string) => 'tel:' + phone.replace(/[^+\d]/g, '');
