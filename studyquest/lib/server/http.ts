import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError } from './auth';
import { quotaExceeded, quotaMessage } from './quota';
import {
  dbUnavailable,
  dbUnavailableMessage,
  resultUnknown,
  resultUnknownMessage,
} from './db-health';
import { noteError } from './error-log';
import { conflict, moduleDisabled, moduleDisabledMessage } from './unistay/mode';
/** `req` — xato qaysi manzilda bo'lgani «Tizim holati»da ko'rinsin (faqat manzil va xato turi yoziladi). */
export function failure(e: unknown, req?: { url?: string; method?: string }) {
  if (quotaExceeded(e)) {
    noteError(e, req);
    return NextResponse.json(
      { error: quotaMessage, code: 'QUOTA_EXCEEDED' },
      { status: 503, headers: { 'Retry-After': '60' } },
    );
  }
  // yozish yuborildi, javob kelmadi — mijoz amalni (to'lovni) avtomatik qayta yubormasligi kerak
  if (resultUnknown(e))
    return NextResponse.json(
      { error: resultUnknownMessage, code: 'RESULT_UNKNOWN' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  if (dbUnavailable(e))
    return NextResponse.json(
      { error: dbUnavailableMessage, code: 'DB_UNAVAILABLE' },
      { status: 503, headers: { 'Retry-After': '60' } },
    );
  // 🧩 mustaqil rejimda o'chirilgan modul — xuddi mavjud bo'lmagandek
  if (moduleDisabled(e))
    return NextResponse.json(
      { error: moduleDisabledMessage, code: 'MODULE_DISABLED' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    );
  if (conflict(e))
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Bu yozuv allaqachon mavjud.', code: 'CONFLICT' },
      { status: 409 },
    );
  if (e instanceof SyntaxError)
    return NextResponse.json({ error: 'So‘rov formati noto‘g‘ri' }, { status: 400 });
  if (e instanceof z.ZodError)
    return NextResponse.json(
      {
        error: 'Maydonlarni tekshiring',
        details: e.issues.map((x) => ({ path: x.path, message: x.message })),
      },
      { status: 400 },
    );
  if (e instanceof ApiError)
    return NextResponse.json(
      { error: e.message, ...(e.code ? { code: e.code } : {}) },
      { status: e.status },
    );
  noteError(e, req);
  console.error('Unistay request failed:', e instanceof Error ? e.message : 'unknown');
  return NextResponse.json({ error: 'Amal bajarilmadi. Qayta urining.' }, { status: 500 });
}
