import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { query } from '@/lib/server/unistay/db';
import { siteGet, siteUpdate } from '@/lib/server/site-content';
import { extraCourses } from '@/lib/seed';
import { reviewQueue } from './finance-queue';
import { GET as careGet, POST as carePost } from '@/app/api/order-care/route';
import { GET as earnGet, POST as earnPost } from '@/app/api/earnings/route';
import { GET as servicesGet, POST as servicesPost } from '@/app/api/services/route';
import { GET as fileGet } from '@/app/api/services/file/route';
import {
  APP_URL,
  OWNER_URL,
  account,
  buy,
  call,
  desk,
  finance,
  nowFields,
  pay,
  picture,
  requisites,
  services,
  setCourse,
  start,
  status,
  stop,
  sure,
  type Person,
} from './commerce-app';

/* 🛟 16.1-1/2/3 qabul sinovlari (1, 2 va 4-holatlar): himoyalangan namuna, tuzatish, nizo, qaytarish va pul yechish.
   Hammasi haqiqiy API yo'llari orqali, sun'iy hisoblar bilan. */
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
const run = APP_URL && OWNER_URL ? describe : describe.skip;

const COURSE = extraCourses.find((c) => c.paid)!.id;
const SECRET = 'MAXFIY-ASL-MATN-7431';
/** N sahifali kichik PDF; oxirgi sahifalarida maxfiy matn. */
function pdf(pages: number, mark = SECRET) {
  const objects: string[] = ['<< /Type /Catalog /Pages 2 0 R >>', ''];
  const kids: number[] = [];
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  for (let i = 1; i <= pages; i++) {
    const text = `BT /F1 36 Tf 60 700 Td (Sahifa ${i} ${mark}) Tj ET`;
    objects.push(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length} 0 R >>`,
    );
    kids.push(objects.length);
  }
  objects[1] = `<< /Type /Pages /Count ${pages} /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] >>`;
  let out = '%PDF-1.4\n';
  const at: number[] = [];
  objects.forEach((o, i) => {
    at.push(out.length);
    out += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = out.length;
  out +=
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    at.map((x) => String(x).padStart(10, '0') + ' 00000 n \n').join('') +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}
const care = (p: Person, q: string) => call(careGet, p, '/api/order-care?' + q);
const careDo = (p: Person, body: unknown, file?: Buffer, name = 'dalil.png') =>
  call(
    carePost,
    p,
    '/api/order-care',
    body,
    file && { field: 'file', bytes: file, name, type: 'image/png' },
  );
const earn = async (p: Person) => (await call(earnGet, p, '/api/earnings')).json;
const earnDo = (p: Person, body: unknown) => call(earnPost, p, '/api/earnings', body);
const page = (p: Person, o: string, v: number, n: number) => care(p, `o=${o}&v=${v}&p=${n}`);
const view = async (p: Person) => (await call(servicesGet, p, '/api/services')).json;
const download = (p: Person, o: string, f: string) =>
  call(fileGet, p, `/api/services/file?o=${o}&f=${f}&n=0`);

async function upload(
  p: Person,
  scope: string,
  uk: string,
  id: string,
  name: string,
  body: Buffer,
) {
  const head = scope === 'me' ? { id } : { uk, id };
  const b = await services(p, scope, { op: 'begin', ...head, name, size: body.length });
  expect(b.status, b.text).toBe(200);
  const form = new FormData();
  form.set('scope', scope);
  form.set('o', uk + '/' + id);
  form.set('fid', b.json.fid);
  form.set('n', '0');
  form.set('file', new File([new Uint8Array(body)], 'b'));
  const { NextRequest } = await import('next/server');
  const raw = new Response(form);
  const buf = Buffer.from(await raw.arrayBuffer());
  const r = await servicesPost(
    new NextRequest('https://example.test/api/services', {
      method: 'POST',
      headers: {
        cookie: 'us-session=' + p.token,
        'content-type': raw.headers.get('content-type')!,
        'content-length': String(buf.length),
      },
      body: new Uint8Array(buf),
    }),
  );
  expect(r.status, await r.clone().text()).toBe(200);
  const f = await services(p, scope, { op: 'finish', ...head, fid: b.json.fid });
  expect(f.status, f.text).toBe(200);
  return b.json.fid as string;
}

run('16.1-1..3: namuna, yordam va daromad (PostgreSQL)', () => {
  let admin: Person, second: Person, plain: Person, exec: Person, other: Person, stranger: Person;
  beforeAll(async () => {
    await start(
      '+finance,+order-care,+earnings,+services,+admin,+admin-tasks,+staff-duties,+courses,+payments',
    );
    admin = await account('Admin Sinov', 'admin');
    second = await account('Ikkinchi Admin', 'admin');
    plain = await account('Oddiy Admin', 'admin');
    exec = await account('Ijrochi Sinov', 'executor');
    other = await account('Boshqa Ijrochi', 'executor');
    stranger = await account('Begona Sinov');
    expect((await requisites(admin)).status).toBe(200);
    expect(
      (await finance(admin, { op: 'grant', user: second.id, on: true, ...sure(admin) })).status,
    ).toBe(200);
    expect(
      (
        await finance(admin, {
          op: 'share',
          scope: 'platform',
          kind: 'service',
          ref: '',
          percent: 80,
          by: 'shared',
          from: '',
          reason: 'Sinov kelishuvi',
          ...sure(admin),
        })
      ).status,
    ).toBe(200);
    await siteUpdate({
      'serviceInfo/shown': true,
      'serviceInfo/open': true,
      'serviceInfo/trial': false,
      'serviceCatalog/taqdimot': { price: { mode: 'fixed', amount: 100_000 }, at: 1 },
    });
  });
  afterAll(stop);
  beforeEach(() => vi.useRealTimers());

  const settings = async (data: Record<string, unknown>) => {
    const d = await desk(admin);
    const r = await finance(admin, {
      op: 'settings',
      v: d.v,
      data: { ...d.data, ...data },
      ...sure(admin),
    });
    expect(r.status, r.text).toBe(200);
  };
  async function order(p: Person, title: string, to: Person | null = exec) {
    const o = await services(p, 'me', {
      op: 'order',
      kind: 'taqdimot',
      title,
      text: 'O‘n slayd, mavzu: savdo tarixi',
    });
    expect(o.status, o.text).toBe(200);
    const uk = p.id,
      id = o.json.id as string;
    const a = await services(admin, 'admin', {
      op: 'stage',
      uk,
      id,
      to: 'accepted',
      was: 'new',
    });
    expect(a.status, a.text).toBe(200);
    if (to) {
      const s = await services(admin, 'admin', { op: 'assign', uk, id, to: to.id, was: '' });
      expect(s.status, s.text).toBe(200);
    }
    return { uk, id, o: uk + '/' + id };
  }
  const mine = async (p: Person, id: string) =>
    (await view(p)).orders.find((x: any) => x.id === id);
  const deliver = (uk: string, id: string) =>
    services(admin, 'admin', { op: 'status', uk, id, status: 'review' });

  it('1-holat: to‘lovgacha faqat namuna — asl fayl, havola va id hech bir so‘rovda qaytmaydi', async () => {
    const p = await account('Guruhsiz Xaridor');
    const { uk, id, o } = await order(p, 'Namuna ishi');
    const orig = pdf(6);
    const fid = await upload(exec, 'work', uk, id, 'taqdimot.pdf', orig);
    await services(exec, 'work', { op: 'link', uk, id, link: 'https://example.com/maxfiy-havola' });
    // begona ijrochi va begona odam: hech narsa
    expect((await services(other, 'work', { op: 'submit', uk, id })).status).toBe(404);
    // topshirilmagan ish xaridorga ko'rinmaydi, fayli ham «topilmadi»
    const before = await mine(p, id);
    expect(before.files).toEqual([]);
    expect(before.link).toBeUndefined();
    expect(before.work).toBeUndefined();
    expect((await download(p, o, fid)).status).toBe(404);
    // ijrochi yuboradi — server 6 sahifadan 2 tasini namuna qiladi
    const sent = await services(exec, 'work', { op: 'submit', uk, id, note: 'Birinchi variant' });
    expect(sent.status, sent.text).toBe(200);
    const w = sent.json.work.orders.find((x: any) => x.id === id);
    expect(w.works).toHaveLength(1);
    expect(w.works[0]).toMatchObject({ n: 1, from: 'auto', total: 6, note: 'Birinchi variant' });
    expect(w.works[0].pages).toHaveLength(2);
    expect((await page(p, o, 1, 0)).status).toBe(404); // administrator hali topshirmagan
    expect((await page(exec, o, 1, 0)).status).toBe(200);
    expect((await deliver(uk, id)).status).toBe(200);
    const all = await call(servicesGet, p, '/api/services');
    for (const secret of [fid, 'maxfiy-havola', SECRET]) expect(all.text).not.toContain(secret);
    const got = all.json.orders.find((x: any) => x.id === id);
    expect(got).toMatchObject({ care: true, status: 'review', total: 100_000 });
    expect(got.work).toMatchObject({ n: 1, total: 6, link: true, note: 'Birinchi variant' });
    expect(got.work.files).toEqual([{ name: 'taqdimot.pdf', ext: 'pdf', size: orig.length }]);
    expect(got.files).toEqual([]);
    // namuna: rasm, belgili, asl fayl baytlari emas; keshlanmaydi
    const img = await page(p, o, 1, 0);
    expect(img.type).toBe('image/webp');
    expect(img.body.includes(Buffer.from(SECRET))).toBe(false);
    const raw = await careGet(
      new (await import('next/server')).NextRequest(
        `https://example.test/api/order-care?o=${o}&v=1&p=0`,
        { headers: { cookie: 'us-session=' + p.token } },
      ),
    );
    expect(raw.headers.get('cache-control')).toBe('private, no-store');
    // qolgan (yashirin) sahifalar yo'q; begonaga namuna ham yo'q
    expect((await page(p, o, 1, 2)).status).toBe(404);
    expect((await page(p, o, 1, 5)).status).toBe(404);
    expect((await page(stranger, o, 1, 0)).status).toBe(404);
    expect((await page(other, o, 1, 0)).status).toBe(404);
    // id ni bilib olsa ham asl fayl berilmaydi
    const no = await download(p, o, fid);
    expect(no.status).toBe(403);
    expect(no.text).toContain('to‘lov to‘liq tasdiqlangach');
    expect((await download(stranger, o, fid)).status).toBe(404);
    expect((await download(other, o, fid)).status).toBe(404);
    expect((await download(exec, o, fid)).status).toBe(200);

    // tuzatish: joyi, izohi, yangi muddat
    const fix = await services(p, 'me', {
      op: 'revise',
      id,
      text: 'Sarlavha noto‘g‘ri',
      mark: { n: 1, page: 0, x: 42, y: 13.5, where: 'yuqori sarlavha' },
    });
    expect(fix.status, fix.text).toBe(200);
    const back = await mine(p, id);
    expect(back).toMatchObject({ status: 'work', stage: 'work' });
    expect(back.marks[0]).toMatchObject({ n: 1, page: 0, x: 42, text: 'Sarlavha noto‘g‘ri' });
    expect(back.ready >= got.fixDay).toBe(true);
    // eski versiya hali ko'rinadi, lekin yangisi topshirilgach havolasi yopiladi
    expect((await page(p, o, 1, 0)).status).toBe(200);
    // o'sha faylning o'zini qayta yuborib bo'lmaydi
    expect((await services(exec, 'work', { op: 'submit', uk, id })).status).toBe(409);
    // yuborilgan versiya fayli o'chmaydi — dalil sifatida qoladi
    await services(exec, 'work', { op: 'unfile', uk, id, fid });
    expect(await siteGet(`serviceFiles/${uk}/${fid}/0`)).toBeTruthy();
    const fid2 = await upload(exec, 'work', uk, id, 'taqdimot-2.pdf', pdf(3));
    expect((await services(exec, 'work', { op: 'submit', uk, id })).status).toBe(200);
    expect((await deliver(uk, id)).status).toBe(200);
    expect((await mine(p, id)).work).toMatchObject({ n: 2 });
    expect((await page(p, o, 1, 0)).status).toBe(404);
    expect((await page(p, o, 2, 0)).status).toBe(200);
    expect((await page(admin, o, 1, 0)).status).toBe(404); // eski namuna rasmlari o'chirilgan

    // boshqa odam to'lab beradi: tasdiqdan keyin fayl faqat buyurtmachiga ochiladi
    const s = await status(p, 'service', o);
    expect(s).toMatchObject({ can: true, price: 100_000_00 });
    await buy(p, admin, 'service', o, { opRef: 'NAMUNA-1' });
    const paid = await mine(p, id);
    expect(paid.files.map((f: any) => [f.id, f.ver])).toEqual([
      [fid2, 2],
      [fid, 1],
    ]);
    expect(paid.link).toContain('maxfiy-havola');
    const file = await download(p, o, fid2);
    expect(file.status).toBe(200);
    expect(file.body.includes(Buffer.from(SECRET))).toBe(true);
    expect((await download(stranger, o, fid2)).status).toBe(404);
    // to'lagan odamdan qayta pul so'ralmaydi
    expect(await status(p, 'service', o)).toMatchObject({ can: false, why: 'owned' });
  });

  it('mos kelmagan format: asl fayl yuborilmaydi, ijrochi alohida namuna beradi', async () => {
    const p = await account('Format Xaridor');
    const { uk, id, o } = await order(p, 'Word ishi');
    const zip = Buffer.concat([Buffer.from([0x50, 0x4b, 0x03, 0x04]), Buffer.alloc(200, 1)]);
    const fid = await upload(exec, 'work', uk, id, 'ish.docx', zip);
    const no = await services(exec, 'work', { op: 'submit', uk, id });
    expect(no.status).toBe(409);
    expect(no.json.code).toBe('SAMPLE');
    const s0: any = await siteGet(`serviceOrders/${uk}/${id}`);
    expect(s0.stage).toBe('accepted');
    expect(s0.works).toBeUndefined();
    // buzuq PDF ham shunday: hech narsa saqlanmaydi
    // alohida namuna: rasm yoki PDF
    expect(
      (await careDo(exec, { op: 'sample', who: 'exec', o }, Buffer.from('yolg‘on'), 'x.png'))
        .status,
    ).toBe(400);
    expect(
      (await careDo(other, { op: 'sample', who: 'exec', o }, await picture(), 'n.png')).status,
    ).toBe(404);
    const own = await careDo(exec, { op: 'sample', who: 'exec', o }, await picture(), 'n.png');
    expect(own.status, own.text).toBe(200);
    expect((await page(exec, o, 0, 0)).status).toBe(200);
    expect((await page(p, o, 0, 0)).status).toBe(404);
    expect((await services(exec, 'work', { op: 'submit', uk, id })).status).toBe(200);
    expect((await deliver(uk, id)).status).toBe(200);
    expect((await mine(p, id)).work).toMatchObject({ n: 1, total: 1 });
    expect((await download(p, o, fid)).status).toBe(403);
    // kelishuv bo'yicha bepul: administrator ochadi — pul so'ralmaydi
    expect((await services(admin, 'admin', { op: 'download', uk, id, open: true })).status).toBe(
      200,
    );
    expect((await download(p, o, fid)).status).toBe(200);
  });

  it('narxi kelishilmagan ish topshirilmaydi (bepul deb hisoblanmaydi)', async () => {
    const p = await account('Narxsiz Xaridor');
    await siteUpdate({ 'serviceCatalog/taqdimot': { price: { mode: 'deal' }, at: 2 } });
    const o = await services(p, 'me', {
      op: 'order',
      kind: 'taqdimot',
      title: 'Narxsiz ish',
      text: 'Besh slayd, mavzu: bozor',
    });
    await siteUpdate({
      'serviceCatalog/taqdimot': { price: { mode: 'fixed', amount: 100_000 }, at: 3 },
    });
    const uk = p.id,
      id = o.json.id;
    await services(admin, 'admin', { op: 'stage', uk, id, to: 'accepted', was: 'new' });
    await upload(admin, 'admin', uk, id, 'ish.pdf', pdf(2));
    const r = await deliver(uk, id);
    expect(r.status).toBe(409);
    expect(r.text).toContain('kelishuv bo‘yicha bepul'.replace('k', 'K'));
  });

  it('4-holat: nizo, qaytarish va parallel yechishda bir pul ikki marta sarflanmaydi', async () => {
    await settings({ holdDays: 1, payoutMin: 1000, refundDays: 30 });
    const p = await account('Nizo Xaridor');
    const { uk, id, o } = await order(p, 'Nizoli ish');
    await upload(exec, 'work', uk, id, 'ish.pdf', pdf(3));
    await services(exec, 'work', { op: 'submit', uk, id });
    // pul olinmagan: qaytarish so'rab bo'lmaydi
    const early = await careDo(p, {
      op: 'open',
      kind: 'service',
      product: o,
      type: 'refund',
      topic: 'quality',
      text: 'Pulni qaytaring',
      sum: 1000,
    });
    expect(early.status).toBe(409);
    expect(early.text).toContain('bekor qilishingiz yoki tuzatish');
    await deliver(uk, id);
    await buy(p, admin, 'service', o, { opRef: 'NIZO-1' });
    let e = await earn(exec);
    const row = () => e.rows.find((r: any) => r.product === o);
    expect(row()).toMatchObject({ share: 80_000_00, fee: 20_000_00, ready: false, why: 'work' });
    const base = e.sums;
    // ish yakunlangan, kutish kuni o'tgan
    await services(p, 'me', { op: 'accept', id, rating: 5, review: '' });
    await siteUpdate({ [`serviceOrders/${uk}/${id}/doneAt`]: Date.now() - 2 * 86400_000 });
    e = await earn(exec);
    expect(e.sums.free - base.free).toBe(80_000_00);

    // ikki parallel qaytarish so'rovi: bittasi ochiladi
    const ask = (sum: number) =>
      careDo(p, {
        op: 'open',
        kind: 'service',
        product: o,
        type: 'refund',
        topic: 'quality',
        text: 'Ish kelishuvga mos emas',
        sum,
      });
    const two = await Promise.all([ask(25_000), ask(25_000)]);
    expect(two.map((r) => r.status).sort()).toEqual([200, 409]);
    // faqat bahsli summaga to'g'ri keladigan ulush to'xtaydi
    e = await earn(exec);
    expect(e.sums.dispute).toBe(20_000_00);
    expect(e.sums.free - base.free).toBe(60_000_00);
    const k = (await care(admin, 'view=desk')).json.cases[0];
    expect(k).toMatchObject({ type: 'refund', amount: 25_000_00, state: 'open' });
    // «Bugungi ishlar»da bitta qator
    const tasks = (await reviewQueue(admin)).filter((t) => t.key === 'k:' + k.id);
    expect(tasks).toHaveLength(1);
    expect(tasks[0].href).toBe('#ishlar/murojaat/' + k.id);

    // begona, ijrochi va xaridor qaror chiqara olmaydi, ko'ra olmaydi
    for (const who of [stranger, exec, p]) {
      expect((await care(who, 'view=case&id=' + k.id)).status).toBe(403);
      expect(
        (await careDo(who, { op: 'decide', act: 'reject', id: k.id, v: k.v, text: 'Yo‘q' })).status,
      ).toBe(403);
    }
    // moliyaviy vakolatsiz administrator qaytarishni ma'qullay olmaydi
    expect(
      (
        await careDo(plain, {
          op: 'decide',
          act: 'refund',
          id: k.id,
          v: k.v,
          sum: 25_000,
          keep: true,
          text: 'Mayli',
        })
      ).status,
    ).toBe(403);
    // ijrochidan izoh so'rash va javob; xaridor bu yozishmani ko'rmaydi
    const asked = await careDo(admin, {
      op: 'decide',
      act: 'ask',
      id: k.id,
      v: k.v,
      to: 'exec',
      text: 'Nega ikki slayd yetishmaydi?',
    });
    expect(asked.status, asked.text).toBe(200);
    expect(asked.json).toMatchObject({ state: 'question', waits: 'exec', own: false });
    expect(asked.json.order.works.length).toBeGreaterThan(0);
    const mineCases = (await care(exec, 'view=mine')).json.cases;
    expect(mineCases[0]).toMatchObject({ id: k.id, waits: 'exec' });
    expect(JSON.stringify(mineCases)).not.toContain('Ish kelishuvga mos emas');
    expect((await care(other, 'view=mine')).json.cases).toEqual([]);
    expect((await careDo(other, { op: 'reply', id: k.id, text: 'Men emas' })).status).toBe(404);
    expect(
      (await careDo(exec, { op: 'reply', id: k.id, text: 'Buyurtmada sakkizta edi' })).status,
    ).toBe(200);
    const help = (await care(p, 'kind=service&product=' + o)).json;
    expect(help.money).toMatchObject({ received: 100_000_00, asked: 25_000_00, free: 75_000_00 });
    expect(JSON.stringify(help)).not.toContain('sakkizta');

    // yechish: hisob shifrlangan saqlanadi
    const acc = await earnDo(exec, {
      op: 'account',
      holder: 'SINOV IJROCHI',
      bank: 'Sinov bank',
      account: '2020 8000 1234 5678 9012',
      ...sure(exec),
    });
    expect(acc.status, acc.text).toBe(200);
    expect(acc.text).not.toContain('12345678');
    const [saved] = await query<{ sealed: string; hint: string }>('select * from payee_accounts');
    expect(saved.sealed).not.toContain('9012');
    expect(saved.hint).toContain('9012');
    e = await earn(exec);
    const free = e.sums.free / 100;
    // ortiqcha so'rov o'tmaydi; ikki parallel so'rovdan bittasi o'tadi
    expect((await earnDo(exec, { op: 'ask', sum: free + 1 })).status).toBe(409);
    const asks = await Promise.all([
      earnDo(exec, { op: 'ask', sum: free }),
      earnDo(exec, { op: 'ask', sum: free }),
    ]);
    expect(asks.map((r) => r.status).sort()).toEqual([200, 409]);
    e = await earn(exec);
    expect(e.sums).toMatchObject({ free: 0, asked: free * 100, dispute: 20_000_00 });
    // ijrochi navbatni ko'rmaydi va o'zi hal qila olmaydi; o'z so'rovi begonaga yopiq
    expect((await call(earnGet, exec, '/api/earnings?view=desk')).status).toBe(403);
    const [w] = (await call(earnGet, admin, '/api/earnings?view=desk')).json.payouts;
    expect(JSON.stringify(w)).not.toContain('20208000');
    const one = (await call(earnGet, admin, '/api/earnings?view=one&id=' + w.id)).json;
    expect(one.to.account).toBe('20208000123456789012');
    // rad etilsa bo'shaydi, sababi ko'rinadi
    expect(
      (await earnDo(admin, { op: 'refuse', id: w.id, v: w.v, reason: 'Hisob nomi mos emas' }))
        .status,
    ).toBe(200);
    e = await earn(exec);
    expect(e.sums).toMatchObject({ free: free * 100, asked: 0 });
    expect(e.payouts[0]).toMatchObject({ state: 'rejected', reason: 'Hisob nomi mos emas' });
    await earnDo(exec, { op: 'ask', sum: free });
    const [w2] = (await call(earnGet, admin, '/api/earnings?view=desk')).json.payouts;
    const paidBody = {
      op: 'paid',
      id: w2.id,
      v: w2.v,
      amount: free,
      opRef: 'CHIQIM-1',
      ...nowFields(),
      checked: true,
    };
    const paid = await Promise.all([earnDo(admin, paidBody), earnDo(second, paidBody)]);
    expect(paid.map((r) => r.status).sort()).toEqual([200, 409]);
    e = await earn(exec);
    expect(e.sums).toMatchObject({ free: 0, asked: 0, paid: free * 100, dispute: 20_000_00 });

    // ma'qullash: bahsli summadan ko'p emas; «tasdiqlandi» va «qaytarildi» alohida
    const now = (await care(admin, 'view=case&id=' + k.id)).json;
    const pre = (await care(admin, `view=preview&id=${k.id}&sum=25000`)).json;
    expect(pre).toMatchObject({ ok: true, payee: 20_000_00, platform: 5_000_00, closes: false });
    const okBody = {
      op: 'decide',
      act: 'refund',
      id: k.id,
      v: now.v,
      sum: 25_000,
      keep: true,
      text: 'Ikki slayd yetishmagan',
    };
    const dec = await Promise.all([careDo(admin, okBody), careDo(second, okBody)]);
    expect(dec.map((r) => r.status).sort()).toEqual([200, 409]);
    const after = (await care(p, 'kind=service&product=' + o)).json;
    expect(after.open).toBeUndefined();
    expect(after.past[0]).toMatchObject({
      outcome: 'refund',
      answer: 'Ikki slayd yetishmagan',
      refund: { state: 'approved', amount: 25_000_00 },
    });
    expect(after.money).toMatchObject({ held: 25_000_00, asked: 0, returned: 0 });
    const d = await desk(admin);
    const back = (ref: string, by = admin) =>
      finance(by, {
        op: 'refundDone',
        id: d.refunds[0].id,
        method: 'bank',
        amount: 25_000,
        opRef: ref,
        ...nowFields(),
        checked: true,
      });
    const done = await Promise.all([back('QAYT-1'), back('QAYT-2', second)]);
    expect(done.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await care(p, 'kind=service&product=' + o)).json.past[0].refund.state).toBe('done');
    e = await earn(exec);
    expect(row()).toMatchObject({ share: 60_000_00, dispute: 0, refunding: 0 });
    expect(e.sums).toMatchObject({ free: 0, over: 0, dispute: 0 });
    // asl tushum joyida, huquq saqlangan
    const led = await query<{ kind: string; amount: string }>(
      `select kind, amount from ledger where op_ref in ('NIZO-1', 'QAYT-1', 'QAYT-2') order by id`,
    );
    expect(led.map((x) => [x.kind, Number(x.amount)])).toEqual([
      ['income', 100_000_00],
      ['refund', -25_000_00],
    ]);
    expect((await mine(p, id)).files.length).toBeGreaterThan(0);
    // tarix: kim ko'rgani va qarorlar; xaridor matni u yerda yo'q
    const log = await query<{ action: string }>(
      'select action from decision_log where target = $1 order by id',
      ['k:' + k.id],
    );
    expect(log.map((x) => x.action)).toEqual(
      expect.arrayContaining(['case.opened', 'case.viewed', 'case.asked', 'case.refund']),
    );
  });

  it('administratorga murojaat, dalil fayli va tuzatishga yuborish', async () => {
    const p = await account('Murojaat Xaridor');
    const { uk, id, o } = await order(p, 'Murojaatli ish');
    await upload(exec, 'work', uk, id, 'ish.pdf', pdf(2));
    await services(exec, 'work', { op: 'submit', uk, id });
    await deliver(uk, id);
    const open = await careDo(
      p,
      { op: 'open', kind: 'service', product: o, type: 'help', topic: 'terms', text: 'Mos emas' },
      await picture(),
    );
    expect(open.status, open.text).toBe(200);
    const k = open.json.open;
    expect(k.files).toHaveLength(1);
    const file = `case=${k.id}&file=${k.files[0].id}`;
    expect((await care(p, file)).status).toBe(200);
    expect((await care(admin, file)).status).toBe(200);
    for (const who of [stranger, exec]) expect((await care(who, file)).status).toBe(404);
    expect((await mine(p, id)).help).toMatchObject({ id: k.id, state: 'open' });
    // to'liq karta raqami qabul qilinmaydi
    expect(
      (await careDo(p, { op: 'reply', id: k.id, text: 'Kartam 8600 1200 0000 0003' })).status,
    ).toBe(400);
    const fixes = (await mine(p, id)).fixUsed || 0;
    const v = (await care(admin, 'view=case&id=' + k.id)).json.v;
    const r = await careDo(admin, {
      op: 'decide',
      act: 'revise',
      id: k.id,
      v,
      text: 'Ikkinchi bo‘lim qayta yozilsin',
    });
    expect(r.status, r.text).toBe(200);
    const got = await mine(p, id);
    // bepul tuzatish hisobidan ketmaydi
    expect(got).toMatchObject({ status: 'work', stage: 'work' });
    expect(got.fixUsed || 0).toBe(fixes);
    expect(got.help).toMatchObject({ state: 'closed', outcome: 'revise' });
    // yopilgan murojaatga ikkinchi qaror yo'q
    expect(
      (await careDo(admin, { op: 'decide', act: 'reject', id: k.id, v: v + 1, text: 'Yo‘q' }))
        .status,
    ).toBe(409);
  });

  it('kurs xaridi: to‘liq qaytarish so‘rovi faqat shu kursga ta’sir qiladi; takror o‘zgarmaydi', async () => {
    await setCourse(COURSE, '50 000 so‘m');
    const p = await account('Kurs Xaridor');
    const bought = await buy(p, admin, 'course', COURSE, { opRef: 'KURS-1' });
    const r = await careDo(p, {
      op: 'open',
      kind: 'course',
      product: COURSE,
      type: 'refund',
      topic: 'other',
      text: 'Kurs menga mos kelmadi',
      sum: 50_000,
    });
    expect(r.status, r.text).toBe(200);
    expect(r.json.money).toMatchObject({ asked: 50_000_00, free: 0 });
    // bahsdagi pulni moliya bo'limidan alohida qaytarib bo'lmaydi
    const extra = await finance(admin, {
      op: 'refund',
      purchase: bought.id,
      amount: 1000,
      reason: 'Alohida',
      keep: false,
    });
    expect(extra.status).toBe(409);
    expect(extra.text).toContain('ochiq murojaatda');
    const pre = (await care(admin, `view=preview&id=${r.json.open.id}&sum=50000`)).json;
    expect(pre).toMatchObject({ full: true, closes: true });
    // begona odam boshqaning kursi bo'yicha so'ray olmaydi
    expect((await care(stranger, 'kind=course&product=' + COURSE)).status).toBe(404);
    // qaytarib olish: bahsli summa bo'shaydi
    const off = await careDo(p, { op: 'drop', id: r.json.open.id });
    expect(off.json.money).toMatchObject({ asked: 0, free: 50_000_00 });
    expect(off.json.past[0]).toMatchObject({ outcome: 'withdrawn' });
    expect(await status(p, 'course', COURSE)).toMatchObject({ why: 'owned' });
  });

  it('o‘chirilgan modul: API yopiq; shartlar belgilanmaguncha yechish yo‘q', async () => {
    await settings({ holdDays: null });
    expect(await earn(exec)).toMatchObject({ stop: 'terms' });
    expect((await earnDo(exec, { op: 'ask', sum: 5000 })).status).toBe(409);
    expect((await call(earnGet, stranger, '/api/earnings')).status).toBe(403);
    const was = process.env.UNISTAY_MODULES;
    process.env.UNISTAY_MODULES = '+finance,+services,+admin';
    try {
      expect((await care(admin, 'view=desk')).json.code).toBe('MODULE_DISABLED');
      expect((await call(earnGet, exec, '/api/earnings')).json.code).toBe('MODULE_DISABLED');
    } finally {
      process.env.UNISTAY_MODULES = was;
    }
  });
});
