import { daftarIcon, leadingEmoji } from '@/lib/daftar-icons';

/* 🖋 Bezak emojisi: asl dizaynda — o'sha emoji, Daftar'da — bir xil chiziqli ikonka (app/daftar-icons.css).
   Faqat dastur yozgan bezaklar uchun; foydalanuvchi yozgan matnga ishlatilmaydi. */
export function Emo({ e }: { e: string }) {
  const icon = daftarIcon(e);
  if (!icon) return <>{e}</>;
  return (
    <span className="emo" data-icon={icon} aria-hidden="true">
      {e}
    </span>
  );
}

/** Dastur matni boshidagi bezak emojisi: «🎯 Jami qolgan» → <Emo e="🎯" /> Jami qolgan. */
export function EmoText({ text }: { text: string }) {
  const m = leadingEmoji(text);
  if (!m || !daftarIcon(m[0])) return <>{text}</>;
  return (
    <>
      <Emo e={m[0]} /> {m[1]}
    </>
  );
}
