import { expect, type Page } from '@playwright/test';

/* 📢 E'lon bo'limidagi umumiy qadamlar (news, push, announcements sinovlari). */
export async function openAnnouncements(page: Page) {
  await page.goto('/#admin/site', { waitUntil: 'domcontentloaded' });
  const panel = page.locator('.news-manage');
  // «Sayt boshqaruvi» oxirgi ochilgan bo'limni eslab qoladi
  await expect(panel.or(page.locator('.bo-card-btn').first()).first()).toBeVisible();
  if (!(await panel.isVisible()))
    await page.locator('.bo-card-btn').filter({ hasText: 'E’lonlar' }).click();
  await expect(panel.getByRole('button', { name: 'Yangi e’lon' })).toBeEnabled();
  return panel;
}
type Post = {
  h: string;
  t: string;
  link?: string;
  level?: 'Muhim' | 'Shoshilinch';
  /** «Kimga» ro'yxatidagi nom */
  to?: string;
  group?: string;
  image?: { name: string; mimeType: string; buffer: Buffer };
};
/** Shaklni to'ldiradi va «Ko'rib chiqish»gacha boradi; nashr — chaqiruvchida yoki publish() bilan. */
export async function fillAnnouncement(page: Page, x: Post) {
  await page.locator('.news-manage').getByRole('button', { name: 'Yangi e’lon' }).click();
  const form = page.getByRole('dialog', { name: 'Yangi e’lon' });
  await form.getByLabel('Sarlavha').fill(x.h);
  await form.getByLabel('Qisqa matn').fill(x.t);
  if (x.to) await form.getByRole('combobox', { name: 'Kimga' }).selectOption({ label: x.to });
  if (x.group)
    await form.getByRole('combobox', { name: 'Guruh nomi' }).selectOption({ value: x.group });
  if (x.link) await form.getByLabel('Havola').fill(x.link);
  if (x.level) await form.getByRole('radio', { name: new RegExp('^' + x.level) }).check();
  if (x.image) await form.getByLabel('Rasm', { exact: true }).setInputFiles(x.image);
  await form.getByRole('button', { name: 'Ko‘rib chiqish' }).click();
  return page.getByRole('dialog', { name: 'Ko‘rib chiqish' });
}
export async function post(page: Page, x: Post) {
  const look = await fillAnnouncement(page, x);
  await expect(look).toContainText(x.h);
  await look.getByRole('button', { name: 'Nashr qilish' }).click();
  await expect(look).toHaveCount(0);
  await expect(page.locator('.news-admin-list')).toContainText(x.h);
}
/** Ko'rinayotgan e'lonni arxivlab, keyin o'chiradi (demo ma'lumot tozalanadi). */
export async function removeAnnouncement(page: Page, h: string) {
  const panel = page.locator('.news-manage');
  await panel.getByRole('button', { name: /^Ko‘rinmoqda/ }).click();
  await panel.getByRole('button', { name: 'Arxivlash: ' + h }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Arxivlash' }).click();
  await panel.getByRole('button', { name: /^Arxivda/ }).click();
  await panel.getByRole('button', { name: 'O‘chirish: ' + h }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'O‘chirish' }).click();
  await expect(panel.locator('.news-admin-list')).not.toContainText(h);
}
