import { Readable } from 'node:stream';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { backupsView, openDownload, requestBackup } from '@/lib/server/unistay/backups';
import { PASSWORD_MAX } from '@/lib/server/unistay/password';
import { jsonBody, noStore, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 💾 Zaxiralar (mustaqil rejim, faqat administrator; modul `backups` — lib/server/unistay/backups.ts).
     GET                                              — holat, jurnal, diskdagi arxivlar;
     POST { action: 'run' }                           — hozir zaxiralash (ishchiga ish);
     POST { action: 'download', archive, password, code } — parol va 2FA kodi qayta tekshirilib, shifrlangan arxiv
                                                        oqim bilan beriladi (hajm cheklanmaydi); audit yoziladi. */

export const GET = route(async (req: NextRequest) =>
  ok(await backupsView(await sessionActor(req))),
);

const input = z.discriminatedUnion('action', [
  z.object({ action: z.literal('run') }).strict(),
  z
    .object({
      action: z.literal('download'),
      archive: z.string().max(80),
      password: z.string().min(1).max(PASSWORD_MAX),
      code: z.string().max(20).default(''),
    })
    .strict(),
]);

export const POST = route(async (req: NextRequest) => {
  const a = await sessionActor(req);
  const p = await jsonBody(req, input, 2_000);
  if (p.action === 'run') return ok(await requestBackup(a));
  const file = await openDownload(a, p);
  return new Response(Readable.toWeb(file.stream) as ReadableStream, {
    headers: {
      ...noStore,
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${file.name}"`,
      'Content-Length': String(file.size),
      'X-Content-Type-Options': 'nosniff',
    },
  });
});
