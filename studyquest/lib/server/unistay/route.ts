import 'server-only';
import { NextRequest, NextResponse } from 'next/server';
import type { z } from 'zod';
import { check, sameOrigin } from '../auth';
import { failure } from '../http';
import { standalone } from './mode';

/* 🧰 Mustaqil rejim API yo'llari uchun umumiy o'ram: Firebase rejimida 404, o'zgartiruvchi so'rov faqat shu
   saytdan (sameOrigin; proxy.ts ham tekshiradi), JSON tana hajmi cheklangan, javob keshlanmaydi. */

export const noStore = { 'Cache-Control': 'private, no-store' };

export async function jsonBody<S extends z.ZodTypeAny>(
  req: NextRequest,
  schema: S,
  max = 8_000,
): Promise<z.infer<S>> {
  check(Number(req.headers.get('content-length') || 0) <= max, 413, 'So‘rov juda katta');
  const text = await req.text();
  check(text.length <= max, 413, 'So‘rov juda katta');
  return schema.parse(text ? JSON.parse(text) : {});
}

export function route(fn: (req: NextRequest) => Promise<NextResponse | Response>) {
  return async (req: NextRequest) => {
    if (!standalone()) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD') sameOrigin(req);
      return await fn(req);
    } catch (e) {
      // xato javob ham keshlanmaydi: yopilgan havola yoki tugagan ruxsat eski nusxadan ochilib qolmasin
      const r = failure(e);
      if (!r.headers.has('Cache-Control')) r.headers.set('Cache-Control', noStore['Cache-Control']);
      return r;
    }
  };
}

export const ok = (body: unknown = { ok: true }, init: ResponseInit = {}) =>
  NextResponse.json(body, { ...init, headers: { ...noStore, ...(init.headers || {}) } });
