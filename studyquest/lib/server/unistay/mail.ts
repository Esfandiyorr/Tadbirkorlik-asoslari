import 'server-only';

/* ✉️ Pochta (parolni tiklash va e-pochtani tasdiqlash xatlari). Odatda O'CHIQ: yoqish uchun serverdagi .env da
     UNISTAY_MAIL_URL   — SMTP manzili, masalan smtps://login:parol@smtp.example.uz:465 (maxfiy, faqat .env da);
     UNISTAY_MAIL_FROM  — jo'natuvchi, masalan «UniStay <no-reply@example.uz>»;
     UNISTAY_PUBLIC_URL — saytning ochiq manzili (https://...). Havolalar faqat shundan yasaladi: so'rovdagi Host
                          sarlavhasiga ishonilmaydi (aks holda soxta domenli tiklash havolasi yuborish mumkin).
   Pochta xizmatini ulash — talabaning e-pochta manzili tashqi xizmatga yuboriladi, shuning uchun faqat egasining
   tasdig'i bilan. Xat matnida parol, ism yoki boshqa shaxsiy ma'lumot bo'lmaydi — faqat bir martalik havola. */

export const mailDisabledMessage =
  'E-pochta orqali tiklash hali yoqilmagan. O‘qituvchingiz yoki administratordan tiklash havolasini so‘rang.';

export const resetSentMessage =
  'Agar bu login yoki e-pochta tasdiqlangan hisobga tegishli bo‘lsa, unga parolni tiklash havolasi yuborildi. Pochtani tekshiring (Spam papkasini ham).';

export function publicUrl() {
  const raw = process.env.UNISTAY_PUBLIC_URL || '';
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && u.hostname === '127.0.0.1'))
      return '';
    return u.origin;
  } catch {
    return '';
  }
}

export const mailEnabled = () => !!process.env.UNISTAY_MAIL_URL && !!publicUrl();

export type Mail = { to: string; subject: string; text: string };

export async function sendMail(mail: Mail) {
  if (!mailEnabled()) throw new Error('mail-disabled');
  const nodemailer = await import('nodemailer');
  const transport = nodemailer.createTransport(process.env.UNISTAY_MAIL_URL!);
  try {
    await transport.sendMail({
      from:
        process.env.UNISTAY_MAIL_FROM || 'UniStay <no-reply@' + new URL(publicUrl()).hostname + '>',
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
    });
  } finally {
    transport.close();
  }
}

export function resetMail(to: string, path: string): Mail {
  return {
    to,
    subject: 'UniStay: parolni tiklash',
    text: [
      'Assalomu alaykum!',
      '',
      'UniStay hisobingiz parolini tiklash so‘raldi. Yangi parol qo‘yish uchun havolani oching:',
      publicUrl() + path,
      '',
      'Havola 30 daqiqa ishlaydi va faqat bir marta ochiladi.',
      'Agar buni siz so‘ramagan bo‘lsangiz, xatni e’tiborsiz qoldiring — parolingiz o‘zgarmaydi.',
    ].join('\n'),
  };
}

export function confirmMail(to: string, path: string): Mail {
  return {
    to,
    subject: 'UniStay: e-pochtani tasdiqlash',
    text: [
      'Assalomu alaykum!',
      '',
      'Bu manzil UniStay hisobiga qo‘shildi. Tasdiqlash uchun havolani oching:',
      publicUrl() + path,
      '',
      'Havola 24 soat ishlaydi. Tasdiqlangan manzilga faqat parolni tiklash xatlari yuboriladi.',
      'Agar buni siz qilmagan bo‘lsangiz, xatni e’tiborsiz qoldiring.',
    ].join('\n'),
  };
}
