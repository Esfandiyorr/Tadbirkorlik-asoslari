import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { staffActor, administrator, check, sameOrigin } from '@/lib/server/auth';
import { failure } from '@/lib/server/http';
import { jsonBody } from '@/lib/server/unistay/route';
import {
  MAX_UPLOAD,
  addIllustration,
  cropInput,
  illustrationsAdmin,
  manageIllustration,
  replaceIllustration,
} from '@/lib/server/illustrations';
import { skinsKilled } from '@/lib/server/skins';
import { ModuleDisabled } from '@/lib/server/unistay/mode';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🖼 Dizayn rasmlari kutubxonasi — faqat administrator (lib/server/illustrations.ts).
   GET — hamma rasmlar, versiyalar, qayerda ishlatilgani va tarix;
   POST {op: update | move | revert | default | delete, …} — boshqarish;
   PUT (multipart) — file + id (almashtirish) yoki file + skin, kind, slot, name (yangi rasm); crop — ixtiyoriy
   {x, y, w, h} (asl rasm piksellarida). Modul o'chirilgan bo'lsa (UNISTAY_MODULES=-skins) — 404. */
const noStore = { 'Cache-Control': 'private, no-store', Vary: 'Cookie, Authorization' };
const open = () => {
  if (skinsKilled()) throw new ModuleDisabled('skins');
};

export async function GET(req: NextRequest) {
  try {
    open();
    return NextResponse.json(await illustrationsAdmin(await staffActor(req)), {
      headers: noStore,
    });
  } catch (e) {
    return failure(e, req);
  }
}

export async function POST(req: NextRequest) {
  try {
    open();
    sameOrigin(req);
    const a = await staffActor(req);
    const body = await jsonBody(req, z.unknown(), 4_000);
    return NextResponse.json(await manageIllustration(a, body), { headers: noStore });
  } catch (e) {
    return failure(e, req);
  }
}

export async function PUT(req: NextRequest) {
  try {
    open();
    sameOrigin(req);
    check(
      Number(req.headers.get('content-length') || 0) <= MAX_UPLOAD + 64_000,
      413,
      'Rasm 4 MB dan oshmasin.',
    );
    const a = await staffActor(req);
    administrator(a);
    const form = await req.formData();
    const file = form.get('file');
    check(file instanceof File && file.size > 0, 400, 'Rasm tanlang.');
    check((file as File).size <= MAX_UPLOAD, 413, 'Rasm 4 MB dan oshmasin.');
    const rawCrop = String(form.get('crop') || '');
    let crop: z.infer<typeof cropInput> | null = null;
    if (rawCrop) {
      const parsed = cropInput.safeParse(
        (() => {
          try {
            return JSON.parse(rawCrop);
          } catch {
            return null;
          }
        })(),
      );
      check(parsed.success, 400, 'Qirqish chegarasi noto‘g‘ri.');
      crop = parsed.data!;
    }
    const bytes = Buffer.from(await (file as File).arrayBuffer());
    const id = String(form.get('id') || '');
    const view = id
      ? await replaceIllustration(a, id, bytes, crop)
      : await addIllustration(
          a,
          {
            skin: String(form.get('skin') || ''),
            kind: String(form.get('kind') || ''),
            slot: String(form.get('slot') || ''),
            name: String(form.get('name') || ''),
          },
          bytes,
          crop,
        );
    return NextResponse.json(view, { headers: noStore });
  } catch (e) {
    return failure(e, req);
  }
}
