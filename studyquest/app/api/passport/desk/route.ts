import { NextRequest } from 'next/server';
import { check } from '@/lib/server/auth';
import { answerPeople, answersDesk, answerTexts, personAnswers } from '@/lib/server/answers';
import { passportOn } from '@/lib/server/passport';
import { questionAct, questionInput } from '@/lib/server/questions';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🧭 19: «Men haqimda» savollarini boshqarish va javoblarni o'qish — faqat administrator, ikki bosqichli kirish bilan.
     GET                                     — savollar, har variantni nechta odam tanlagani
     GET ?view=people[&q=][&by=&pick=][&page=] — javob bergan odamlar
     GET ?view=texts&id=<savol>[&page=]      — o'zi yozilgan javoblar
     GET ?view=person&id=<odam>              — bitta odamning javoblari
     POST {op: write | order | show | remove}
   Ism bilan ko'rsatilgan har bir javob audit jurnaliga yoziladi (kim, qachon, kimniki — mazmunsiz). */
const open = () => {
  if (!passportOn()) throw new ModuleDisabled('passport');
};
export const GET = route(async (req: NextRequest) => {
  open();
  const a = await sessionActor(req);
  const s = req.nextUrl.searchParams;
  const get = (k: string) => (s.get(k) || '').slice(0, 120);
  const page = Math.min(Math.max(1, Number(get('page')) || 1), 10_000);
  switch (get('view')) {
    case 'people':
      return ok(await answerPeople(a, { q: get('q'), by: get('by'), pick: get('pick'), page }));
    case 'texts':
      return ok(await answerTexts(a, get('id'), page));
    case 'person':
      return ok(await personAnswers(a, get('id')));
  }
  return ok(await answersDesk(a));
});

const TEXT_LIMIT = 60_000;
export const POST = route(async (req: NextRequest) => {
  open();
  const a = await sessionActor(req);
  check(Number(req.headers.get('content-length') || 0) <= TEXT_LIMIT, 413, 'So‘rov juda katta.');
  const text = await req.text();
  check(text.length <= TEXT_LIMIT, 413, 'So‘rov juda katta.');
  const done = await questionAct(a, questionInput.parse(JSON.parse(text || '{}')));
  return ok({ ...(await answersDesk(a)), done });
});
