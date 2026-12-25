/* 🧪 Click va Payme'ning MAHALLIY taqlidi: rasmiy protokoldagi xabarlarni sinov kaliti bilan tuzadi. Haqiqiy
   provayderga ulanmaydi va faqat shu kompyuterdagi (127.0.0.1 yoki localhost) serverga yuboradi.
     node scripts/pay-simulator.mjs click US-XXXXXXXX 100000          — Prepare + Complete
     node scripts/pay-simulator.mjs payme US-XXXXXXXX 100000 --again  — tasdiqni ikki marta yuboradi
   Manzil: UNISTAY_SIM_URL (sukutda http://127.0.0.1:3000); kalitlar: UNISTAY_CLICK_*, UNISTAY_PAYME_*. */
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const md5 = (s) => createHash('md5').update(s).digest('hex');
/** Click so'rovi tanasi. action: 0 — Prepare, 1 — Complete. */
export function clickBody({
  tx,
  no,
  amount,
  action,
  prepare = '',
  service,
  secret,
  error = 0,
  time = '2026-12-25 10:00:00',
}) {
  const b = {
    click_trans_id: String(tx),
    service_id: String(service),
    click_paydoc_id: '1' + tx,
    merchant_trans_id: no,
    ...(action ? { merchant_prepare_id: String(prepare) } : {}),
    amount: String(amount),
    action: String(action),
    error: String(error),
    error_note: '',
    sign_time: time,
  };
  b.sign_string = md5(
    b.click_trans_id +
      b.service_id +
      secret +
      no +
      (action ? b.merchant_prepare_id : '') +
      b.amount +
      b.action +
      time,
  );
  return new URLSearchParams(b).toString();
}
export const paymeAuth = (key) => 'Basic ' + Buffer.from('Paycom:' + key).toString('base64');
export const paymeBody = (method, params, id = 1) =>
  JSON.stringify({ jsonrpc: '2.0', id, method, params });

async function main([provider, no, sum, again]) {
  const base = process.env.UNISTAY_SIM_URL || 'http://127.0.0.1:3000';
  const host = new URL(base).hostname;
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(host))
    throw new Error('Taqlid faqat shu kompyuterdagi server bilan ishlaydi: ' + host);
  if (!/^US-[0-9A-Z]{8}$/.test(no || '') || !(Number(sum) > 0))
    throw new Error('Masalan: node scripts/pay-simulator.mjs click US-XXXXXXXX 100000');
  const tx = String(Date.now());
  const send = async (path, body, headers) => {
    const r = await fetch(base + path, { method: 'POST', body, headers });
    const j = await r.json();
    console.log(r.status, JSON.stringify(j));
    return j;
  };
  const times = again === '--again' ? 2 : 1;
  if (provider === 'click') {
    const keys = {
      service: process.env.UNISTAY_CLICK_SERVICE_ID,
      secret: process.env.UNISTAY_CLICK_SECRET,
    };
    const form = { 'content-type': 'application/x-www-form-urlencoded' };
    const p = await send(
      '/api/provider/click',
      clickBody({ tx, no, amount: sum, action: 0, ...keys }),
      form,
    );
    for (let i = 0; i < times && p.error === 0; i++)
      await send(
        '/api/provider/click',
        clickBody({ tx, no, amount: sum, action: 1, prepare: p.merchant_prepare_id, ...keys }),
        form,
      );
  } else if (provider === 'payme') {
    const headers = {
      'content-type': 'application/json',
      authorization: paymeAuth(process.env.UNISTAY_PAYME_KEY),
    };
    const amount = Math.round(Number(sum) * 100),
      account = { order: no };
    await send(
      '/api/provider/payme',
      paymeBody('CheckPerformTransaction', { amount, account }),
      headers,
    );
    const c = await send(
      '/api/provider/payme',
      paymeBody('CreateTransaction', { id: tx, time: Date.now(), amount, account }),
      headers,
    );
    for (let i = 0; i < times && c.result; i++)
      await send('/api/provider/payme', paymeBody('PerformTransaction', { id: tx }), headers);
  } else throw new Error('Provayder: click yoki payme');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
