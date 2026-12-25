import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError, check } from '@/lib/server/auth';
import {
  CASE_BYTES,
  CASE_FILES,
  caseOne,
  casePreview,
  casesDesk,
  decideCase,
  decideInput,
  dropCase,
  dropCaseInput,
  helpView,
  openCase,
  openCaseInput,
  openEvidence,
  partyCases,
  replyCase,
  replyCaseInput,
  type Upload,
} from '@/lib/server/commerce/cases';
import { careOn, openPage } from '@/lib/server/commerce/works';
import { ownSample } from '@/lib/server/services';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🛟 16.1-1/2: himoyalangan namuna va «Buyurtma bo'yicha yordam» (modul «order-care», faqat mustaqil rejim).
     GET ?o=<uk/id>&v=<versiya>&p=<sahifa>   — namuna sahifasi (rasm): egasi, administrator yoki biriktirilgan ijrochi
     GET ?kind=&product=                      — xaridorning shu buyurtma bo'yicha yordam oynasi
     GET ?view=mine                           — ijrochi (o'qituvchi) ishlariga oid murojaatlar
     GET ?view=desk[&closed=1] | case&id | preview&id&sum   — administrator
     GET ?case=<id>&file=<id>                 — dalil fayli (yuborgan odam va administrator)
     POST {op: open | reply | drop | decide}  — JSON yoki multipart (input, file…)
     POST multipart {op: sample, who, o} + file — alohida namuna (PDF yoki rasm)
   Kimligi faqat seansdan; begona buyurtma «topilmadi» deb javob beradi. Hech narsa keshlanmaydi. */
const who = (req: NextRequest) => {
  if (!careOn()) throw new ModuleDisabled('order-care');
  return sessionActor(req);
};
const sampleInput = z
  .object({ op: z.literal('sample'), who: z.enum(['admin', 'exec']), o: z.string().max(200) })
  .strict();
const input = z.union([openCaseInput, replyCaseInput, dropCaseInput, decideInput, sampleInput]);
const FILE_HEADERS = {
  'Cache-Control': 'private, no-store',
  Vary: 'Cookie',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "sandbox; default-src 'none'",
};

export const GET = route(async (req: NextRequest) => {
  const a = await who(req);
  const q = req.nextUrl.searchParams;
  const id = (q.get('id') || '').slice(0, 60);
  if (q.has('o')) {
    const n = Number(q.get('v')),
      p = Number(q.get('p'));
    check(Number.isInteger(n) && n >= 0 && Number.isInteger(p) && p >= 0, 404, 'Topilmadi.');
    const body = await openPage(a, q.get('o')!.slice(0, 200), n, p);
    return new NextResponse(new Uint8Array(body), {
      headers: { ...FILE_HEADERS, 'Content-Type': 'image/webp' },
    });
  }
  if (q.has('file')) {
    const f = await openEvidence(
      a,
      (q.get('case') || '').slice(0, 60),
      q.get('file')!.slice(0, 80),
    );
    const image = f.type.startsWith('image/');
    return new NextResponse(new Uint8Array(f.body), {
      headers: {
        ...FILE_HEADERS,
        'Content-Type': f.type,
        'Content-Disposition':
          (image ? 'inline' : 'attachment') +
          `; filename="dalil"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      },
    });
  }
  switch (q.get('view')) {
    case 'mine':
      return ok({ cases: await partyCases(a) });
    case 'desk':
      return ok({ cases: await casesDesk(a, !!q.get('closed')) });
    case 'case':
      return ok(await caseOne(a, id));
    case 'preview':
      return ok(await casePreview(a, id, Number(q.get('sum')) || 0));
  }
  const v = z
    .object({ kind: z.enum(['course', 'service']), product: z.string().min(1).max(200) })
    .parse({ kind: q.get('kind') || undefined, product: q.get('product') || undefined });
  return ok(await helpView(a, v.kind, v.product));
});

const TEXT_MAX = 12_000;
const TOTAL_MAX = 21 * 1024 * 1024;
export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const length = Number(req.headers.get('content-length') || 0);
  let raw: unknown;
  const files: Upload[] = [];
  if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
    check(length > 0, 411, 'Fayl hajmi noma’lum.');
    check(length <= TOTAL_MAX, 413, 'Fayllar jami 20 MB dan oshmasin.');
    const form = await req.formData();
    const text = String(form.get('input') || '');
    check(text.length <= TEXT_MAX, 413, 'So‘rov juda katta.');
    raw = JSON.parse(text);
    const list = form.getAll('file').filter((f): f is File => f instanceof File && f.size > 0);
    check(list.length <= CASE_FILES, 400, `Ko‘pi bilan ${CASE_FILES} ta fayl.`);
    for (const f of list) {
      check(f.size <= CASE_BYTES, 413, 'Bitta fayl 10 MB dan oshmasin.');
      files.push({ name: f.name || 'fayl', body: Buffer.from(await f.arrayBuffer()) });
    }
  } else {
    check(length <= TEXT_MAX, 413, 'So‘rov juda katta.');
    const text = await req.text();
    check(text.length <= TEXT_MAX, 413, 'So‘rov juda katta.');
    raw = JSON.parse(text || '{}');
  }
  const v = input.parse(raw);
  switch (v.op) {
    case 'open':
      return ok(await openCase(a, v, files));
    case 'reply':
      return ok(await replyCase(a, v, files));
    case 'drop':
      return ok(await dropCase(a, v.id));
    case 'decide':
      return ok(await decideCase(a, v));
    case 'sample': {
      const [file] = files;
      if (!file) throw new ApiError(400, 'Namuna faylini tanlang.');
      return ok(await ownSample(a, v.who, v.o, { name: file.name, bytes: file.body }));
    }
  }
});
