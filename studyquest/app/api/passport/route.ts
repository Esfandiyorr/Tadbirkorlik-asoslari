import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { check } from '@/lib/server/auth';
import {
  cvPdf,
  mineInput,
  passportAct,
  passportOn,
  passportView,
  pdfInput,
  publicPortfolio,
} from '@/lib/server/passport';
import { publicUrl } from '@/lib/server/unistay/mail';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { noStore, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🪪 19: yutuqlar pasporti (modul «passport», faqat mustaqil rejim).
     GET                    — o'z yozuvlarim, savollar va javoblarim, CV qoralamalarim va havolam
     GET ?view=public       — ulashilgan portfolio (mehmonga ham). Kalit manzilda emas, X-Share sarlavhasida keladi:
                              server jurnali va brauzer tarixiga tushmaydi
     POST {op: profile | item | drop | agree | answer | answers-drop | cv | cv-drop | preview | share | renew | close}
     POST {op: pdf, setup}  — CV'ni PDF qilib qaytaradi (hech qayerda saqlanmaydi)
   Kimligi faqat seansdan. Hech bir javob keshlanmaydi: havola yopilsa keyingi so'rov hech narsa olmaydi. */
const open = () => {
  if (!passportOn()) throw new ModuleDisabled('passport');
};
const PRIVATE = {
  ...noStore,
  Vary: 'Cookie',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "sandbox; default-src 'none'",
};
export const GET = route(async (req: NextRequest) => {
  open();
  const q = req.nextUrl.searchParams;
  if (q.get('view') === 'public')
    return ok(await publicPortfolio((req.headers.get('x-share') || '').slice(0, 80)), {
      headers: { 'X-Robots-Tag': 'noindex, nofollow', Vary: 'X-Share' },
    });
  return ok(await passportView(await sessionActor(req)));
});

const TEXT_MAX = 60_000;
export const POST = route(async (req: NextRequest) => {
  open();
  const a = await sessionActor(req);
  const length = Number(req.headers.get('content-length') || 0);
  check(length <= TEXT_MAX, 413, 'So‘rov juda katta.');
  const text = await req.text();
  check(text.length <= TEXT_MAX, 413, 'So‘rov juda katta.');
  const raw = z.looseObject({ op: z.string().max(20) }).parse(JSON.parse(text || '{}'));
  if (raw.op === 'pdf') {
    const pdf = await cvPdf(a, pdfInput.parse(raw).setup, publicUrl() || req.nextUrl.origin);
    return new NextResponse(new Uint8Array(pdf.bytes), {
      headers: {
        ...PRIVATE,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="CV.pdf"; filename*=UTF-8''${encodeURIComponent(`CV — ${pdf.name}.pdf`)}`,
        'X-Pages': String(pdf.pages),
        // shriftda yo'q belgilar: sahifa ularni oldindan aytadi
        'X-Missing': encodeURIComponent(pdf.missing.slice(0, 20).join(' ')),
      },
    });
  }
  return ok(await passportAct(a, mineInput.parse(raw)));
});
