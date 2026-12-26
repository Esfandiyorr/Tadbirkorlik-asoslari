import { z } from 'zod';

/** Foydalanuvchi matni: NFC, bir xil qator belgisi, ko'rinmas boshqaruv belgilarisiz. */
export const clean = (max: number) =>
  z
    .string()
    .max(max, `Matn juda uzun (ko‘pi bilan ${max} belgi).`)
    .transform((v) =>
      v
        .normalize('NFC')
        .replace(/\r\n?/g, '\n')
        // ko'rinmas boshqaruv va yo'nalish belgilari: ism va matnni boshqacha ko'rsatib qo'yishi mumkin
        .replace(
          /[\u0000-\u0009\u000B-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,
          ' ',
        )
        .trim(),
    );
