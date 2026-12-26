import { NextResponse } from 'next/server';
import { later } from '@/lib/server/background';
import { standalone } from '@/lib/server/unistay/mode';
import { health } from '@/lib/server/unistay/health';
import { enabledModules } from '@/lib/unistay/modules';
import { serviceTick } from '@/lib/server/services';
import { noticesOn } from '@/lib/server/commerce/on';
import { pushLater } from '@/lib/server/commerce/notices';
import { applyOn, sweepDocs } from '@/lib/server/teacher-apply';
import { grantsOn, sweepGrants } from '@/lib/server/grants';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🩺 Mustaqil rejim holati: Docker healthcheck, Caddy va tashqi kuzatuv uchun. 200 — baza ishlaydi va barcha
   migratsiyalar qo'llangan; 503 — baza javob bermayapti yoki migratsiya qo'llanmagan. */
export async function GET() {
  if (!standalone()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  const h = await health();
  // ⏰ Docker har 30 soniyada so'raydi: muddat xabarlari sayt bo'sh turganda ham kechikmaydi (10 daqiqada bir)
  if (h.status === 'ok' && enabledModules().some((m) => m.code === 'services')) later(serviceTick);
  // 🔔 to'lov, qaytarish va ariza xabarlari: qaror saqlangan, lekin telefonga yetmagan bo'lsa — shu yerda yuboriladi
  if (h.status === 'ok' && noticesOn()) pushLater();
  // 🎓 ariza hujjatlari: saqlash muddati tugagani o'chiriladi (soatiga bir marta)
  if (h.status === 'ok' && applyOn()) later(() => sweepDocs());
  // 🌍 grantlar: muddati tugagani arxivga, eskirgani qayta tekshirishga, so'ralgan eslatmalar egasiga (10 daqiqada bir)
  if (h.status === 'ok' && grantsOn()) later(() => sweepGrants());
  return NextResponse.json(h, {
    status: h.status === 'ok' ? 200 : 503,
    headers: { 'Cache-Control': 'no-store' },
  });
}
