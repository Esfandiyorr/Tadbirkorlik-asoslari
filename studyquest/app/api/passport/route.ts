import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, check } from '@/lib/server/auth';
import {
  addProof,
  cvPdf,
  fileInput,
  judgeInput,
  mineInput,
  openProof,
  passportAct,
  passportDesk,
  passportJudge,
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
     GET                    — o'z pasportim, CV qoralamalarim va havolam
     GET ?view=public       — ulashilgan portfolio (mehmonga ham). Kalit manzilda emas, X-Share sarlavhasida keladi:
                              server jurnali va brauzer tarixiga tushmaydi
     GET ?view=desk         — tekshiruv kutayotgan hujjatlar («passport-checker» yoki administrator, 2FA bilan)
     GET ?file=<belgi>      — tasdiqlovchi hujjat: egasiga; tekshiruvchiga — faqat tekshiruvda turganda
     POST {op: profile | item | drop | unfile | send | unsend | cv | cv-drop | preview | share | renew | close}
     POST {op: pdf, setup}  — CV'ni PDF qilib qaytaradi (hech qayerda saqlanmaydi)
     POST multipart {op: file, id} + file — tasdiqlovchi hujjat
     POST {op: approve | return}  — tekshiruvchi qarori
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
const named = (how: 'inline' | 'attachment', plain: string, name: string) =>
  `${how}; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(name)}`;

export const GET = route(async (req: NextRequest) => {
  open();
  const q = req.nextUrl.searchParams;
  if (q.get('view') === 'public')
    return ok(await publicPortfolio((req.headers.get('x-share') || '').slice(0, 80)), {
      headers: { 'X-Robots-Tag': 'noindex, nofollow', Vary: 'X-Share' },
    });
  const a = await sessionActor(req);
  if (q.has('file')) {
    const f = await openProof(a, q.get('file')!.slice(0, 80));
    return new NextResponse(new Uint8Array(f.body), {
      headers: {
        ...PRIVATE,
        'Content-Type': f.type,
        'Content-Disposition': named(
          f.type.startsWith('image/') ? 'inline' : 'attachment',
          'hujjat',
          f.name,
        ),
      },
    });
  }
  return ok(q.get('view') === 'desk' ? await passportDesk(a) : await passportView(a));
});

const TEXT_MAX = 60_000;
const MINE = mineInput.options.map((o) => o.shape.op.value) as string[];
export const POST = route(async (req: NextRequest) => {
  open();
  const a = await sessionActor(req);
  const length = Number(req.headers.get('content-length') || 0);
  if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
    check(length > 0, 411, 'Fayl hajmi noma’lum.');
    check(length <= 6 * 1024 * 1024, 413, 'Fayl 5 MB dan oshmasin.');
    const form = await req.formData();
    const v = fileInput.parse(JSON.parse(String(form.get('input') || '{}').slice(0, 500)));
    const f = form.get('file');
    if (!(f instanceof File) || !f.size) throw new ApiError(400, 'Faylni tanlang.');
    return ok(
      await addProof(a, v.id, {
        name: f.name || 'hujjat',
        body: Buffer.from(await f.arrayBuffer()),
      }),
    );
  }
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
        'Content-Disposition': named('attachment', 'CV.pdf', `CV — ${pdf.name}.pdf`),
        'X-Pages': String(pdf.pages),
        // shriftda yo'q belgilar: sahifa ularni oldindan aytadi
        'X-Missing': encodeURIComponent(pdf.missing.slice(0, 20).join(' ')),
      },
    });
  }
  return ok(
    MINE.includes(raw.op)
      ? await passportAct(a, mineInput.parse(raw))
      : await passportJudge(a, judgeInput.parse(raw)),
  );
});
