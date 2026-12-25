import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { APPLY_BYTES } from '@/lib/teacher-apply';
import { ApiError, check } from '@/lib/server/auth';
import { later } from '@/lib/server/background';
import {
  addFile,
  applicationCase,
  applicationsDesk,
  applyOn,
  backInput,
  dropFile,
  fileInput,
  judge,
  judgeInput,
  myApplication,
  openDocument,
  saveApplication,
  saveInput,
  saveTerm,
  sendApplication,
  sendInput,
  sweepDocs,
  takeBack,
  termInput,
  unfileInput,
} from '@/lib/server/teacher-apply';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🎓 16.1-7: «O'qituvchi bo'lish» arizasi (modul «teacher-apply», faqat mustaqil rejim).
     GET                          — o'z arizam (har qanday ro'yxatdan o'tgan foydalanuvchi)
     GET ?file=<id>               — hujjat: egasi yoki administrator (2FA bilan)
     GET ?view=desk[&closed=1]    — administrator navbati
     GET ?view=one&id=<ariza>     — administrator uchun bitta ariza
     POST {op: save | send | edit | withdraw | unfile}  — ariza egasi
     POST multipart {input: {op: 'file', kind}, file}   — hujjat qo'shish
     POST {op: ask | reject | approve | term}           — administrator
   Kimligi faqat seansdan. Hech narsa keshlanmaydi. */
const who = (req: NextRequest) => {
  if (!applyOn()) throw new ModuleDisabled('teacher-apply');
  return sessionActor(req);
};
const input = z.union([saveInput, sendInput, backInput, unfileInput, judgeInput, termInput]);

export const GET = route(async (req: NextRequest) => {
  const a = await who(req);
  later(() => sweepDocs());
  const q = req.nextUrl.searchParams;
  if (q.has('file')) {
    const f = await openDocument(a, q.get('file')!.slice(0, 80));
    const inline = f.type.startsWith('image/');
    return new NextResponse(new Uint8Array(f.body), {
      headers: {
        'Cache-Control': 'private, no-store',
        Vary: 'Cookie',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy': "sandbox; default-src 'none'",
        'Content-Type': f.type,
        'Content-Disposition':
          (inline ? 'inline' : 'attachment') +
          `; filename="hujjat"; filename*=UTF-8''${encodeURIComponent(f.name)}`,
      },
    });
  }
  switch (q.get('view')) {
    case 'desk':
      return ok(await applicationsDesk(a, !!q.get('closed')));
    case 'one':
      return ok(await applicationCase(a, (q.get('id') || '').slice(0, 60)));
  }
  return ok(await myApplication(a));
});

const TEXT_MAX = 20_000;
export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const length = Number(req.headers.get('content-length') || 0);
  if ((req.headers.get('content-type') || '').startsWith('multipart/form-data')) {
    check(length > 0, 411, 'Fayl hajmi noma’lum.');
    check(length <= APPLY_BYTES + 100_000, 413, 'Bitta fayl 10 MB dan oshmasin.');
    const form = await req.formData();
    const v = fileInput.parse(JSON.parse(String(form.get('input') || '{}').slice(0, 1000)));
    const f = form.get('file');
    if (!(f instanceof File) || !f.size) throw new ApiError(400, 'Faylni tanlang.');
    return ok(
      await addFile(a, v.kind, {
        name: f.name || 'hujjat',
        body: Buffer.from(await f.arrayBuffer()),
      }),
    );
  }
  check(length <= TEXT_MAX, 413, 'So‘rov juda katta.');
  const text = await req.text();
  check(text.length <= TEXT_MAX, 413, 'So‘rov juda katta.');
  const v = input.parse(JSON.parse(text || '{}'));
  switch (v.op) {
    case 'save':
      return ok(await saveApplication(a, v));
    case 'send':
      return ok(await sendApplication(a, v));
    case 'edit':
    case 'withdraw':
      return ok(await takeBack(a, v));
    case 'unfile':
      return ok(await dropFile(a, v.file));
    case 'term':
      return ok(await saveTerm(a, v));
    default:
      return ok(await judge(a, v));
  }
});
