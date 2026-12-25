import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, check } from '@/lib/server/auth';
import { MAX_UPLOAD } from '@/lib/server/media-files';
import { financeOn } from '@/lib/server/commerce/on';
import {
  answerClaim,
  answerInput,
  cancelPurchase,
  claimInput,
  dropDiscount,
  mine,
  myPurchases,
  openPurchase,
  openReceipt,
  payStatus,
  submitClaim,
} from '@/lib/server/commerce/purchases';
import { checkoutUrl } from '@/lib/server/commerce/providers';
import { restOf } from '@/lib/server/commerce/core';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 💳 15: xaridorning to'lov oynasi (modul «finance», faqat mustaqil rejim — lib/server/commerce/purchases.ts).
     GET ?kind=course|service&product=…  — narx, to'lash mumkinmi, ochiq buyurtma va rekvizit
     GET ?my=1                           — o'z xaridlari
     GET ?receipt=<so'rov>               — chek rasmi (faqat egasi va moliyaviy administrator)
     POST JSON {op: open | drop | cancel | checkout | claim | answer}
     POST multipart (input — JSON, receipt — rasm)  — claim va answer
   Kim to'layotgani faqat seansdan, narx faqat serverdan olinadi. */
const who = (req: NextRequest) => {
  if (!financeOn()) throw new ModuleDisabled('finance');
  return sessionActor(req);
};
const productFields = {
  kind: z.enum(['course', 'service']),
  product: z.string().min(1).max(200),
};
const openInput = z
  .object({
    op: z.literal('open'),
    ...productFields,
    code: z.string().trim().max(40).optional(),
    bonus: z.string().max(60).optional(),
  })
  .strict();
const idInput = z.object({ op: z.enum(['drop', 'cancel']), id: z.string().max(60) }).strict();
const checkoutInput = z
  .object({
    op: z.literal('checkout'),
    id: z.string().max(60),
    method: z.enum(['click', 'payme']),
  })
  .strict();
const input = z.discriminatedUnion('op', [
  openInput,
  idInput,
  checkoutInput,
  claimInput,
  answerInput,
]);

export const GET = route(async (req: NextRequest) => {
  const a = await who(req);
  const q = req.nextUrl.searchParams;
  const receipt = q.get('receipt');
  if (receipt) {
    const f = await openReceipt(a, receipt.slice(0, 60));
    return new NextResponse(new Uint8Array(f.body), {
      headers: {
        'Content-Type': f.meta.contentType,
        'Content-Length': String(f.body.length),
        'Cache-Control': 'private, no-store',
        Vary: 'Cookie',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy': "sandbox; default-src 'none'",
      },
    });
  }
  if (q.get('my')) return ok({ purchases: await myPurchases(a) });
  const v = z
    .object(productFields)
    .parse({ kind: q.get('kind') || undefined, product: q.get('product') || undefined });
  return ok(await payStatus(a, v.kind, v.product));
});

export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const length = Number(req.headers.get('content-length') || 0);
  let raw: unknown, receipt: Buffer | undefined;
  if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
    check(length > 0, 411, 'Fayl hajmi noma’lum.');
    check(length <= MAX_UPLOAD + 16_000, 413, 'Rasm 4 MB dan oshmasin.');
    const form = await req.formData();
    const text = String(form.get('input') || '');
    check(text.length <= 8000, 413, 'So‘rov juda katta.');
    raw = JSON.parse(text);
    const file = form.get('receipt');
    if (file instanceof File && file.size) {
      check(file.size <= MAX_UPLOAD, 413, 'Rasm 4 MB dan oshmasin.');
      receipt = Buffer.from(await file.arrayBuffer());
    }
  } else {
    check(length <= 8000, 413, 'So‘rov juda katta.');
    const text = await req.text();
    check(text.length <= 8000, 413, 'So‘rov juda katta.');
    raw = JSON.parse(text || '{}');
  }
  const v = input.parse(raw);
  if (v.op === 'open')
    return ok(await openPurchase(a, v.kind, v.product, { code: v.code, bonus: v.bonus }));
  if (v.op === 'claim') return ok(await submitClaim(a, v, receipt));
  if (v.op === 'answer') return ok(await answerClaim(a, v, receipt));
  if (v.op !== 'checkout') {
    if (v.op === 'drop') return ok(await dropDiscount(a, v.id));
    await cancelPurchase(a, v.id);
    return ok();
  }
  const p = await mine(a, v.id);
  const s = await payStatus(a, p.kind, p.product);
  if (!s.methods.includes(v.method) || p.state !== 'open')
    throw new ApiError(409, 'Bu usul hozir ochiq emas.');
  check(
    !s.purchase?.claim || !['checking', 'question'].includes(s.purchase.claim.state),
    409,
    'To‘lov tekshirilmoqda. Qayta pul o‘tkazmang.',
  );
  return ok({ url: checkoutUrl(v.method, p.no, restOf(p), new URL('/#xaridlar', req.url).href) });
});
