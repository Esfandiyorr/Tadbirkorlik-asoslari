import { NextRequest, NextResponse } from 'next/server';
import { authAdmin, configured } from '@/lib/server/repository';
import { actor, ApiError, check, sameOrigin } from '@/lib/server/auth';
import { isOwnerIdentity } from '@/lib/server/admin-access';
import { sitePolicy } from '@/lib/server/site-policy';
import { googleLinkStatus, linkGoogle, type GoogleIdentity } from '@/lib/server/google-link';
import { failure } from '@/lib/server/http';
export const runtime = 'nodejs';

/* 🔗 Google hisobini eski talaba profiliga ulash (lib/server/google-link.ts).
   GET — shu Google qaysi profilga ulangan; POST {name, password, id?} — ulash. */
async function google(req: NextRequest): Promise<GoogleIdentity> {
  check(configured(), 503, 'Kirish xizmati hali sozlanmagan.');
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '');
  check(token, 401, 'Google orqali kiring.');
  let d;
  try {
    d = await authAdmin().verifyIdToken(token!, true);
  } catch {
    throw new ApiError(401, 'Seans tugagan. Google orqali qayta kiring.');
  }
  check(
    d.firebase?.sign_in_provider === 'google.com' && !isOwnerIdentity(d),
    403,
    'Profilni faqat Google orqali kirgan foydalanuvchi ulay oladi.',
  );
  return { uid: d.uid, email: d.email };
}

export async function GET(req: NextRequest) {
  try {
    const g = await google(req);
    // o'qituvchi va administratorlarga «Talabamisiz?» savoli berilmaydi
    const a = await actor(req, true).catch(() => null);
    return NextResponse.json({
      ...(await googleLinkStatus(g)),
      eligible: !a || a.role === 'student',
    });
  } catch (error) {
    return failure(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    sameOrigin(req);
    const policy = await sitePolicy();
    check(!policy.maintenance, 403, 'Platforma vaqtincha yopiq.');
    const g = await google(req);
    const text = await req.text();
    check(text.length < 4096, 413, 'So‘rov juda katta.');
    return NextResponse.json(await linkGoogle(g, JSON.parse(text), policy.allowInitialCode));
  } catch (error) {
    return failure(error);
  }
}
