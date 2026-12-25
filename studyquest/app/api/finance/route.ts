import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiError } from '@/lib/server/auth';
import { requireFinance } from '@/lib/server/commerce/core';
import {
  decisions,
  financeDesk,
  findPurchases,
  grantFinance,
  grantInput,
  purchaseHistory,
  saveShare,
  shareInput,
  shareRules,
} from '@/lib/server/commerce/desk';
import { financeOn } from '@/lib/server/commerce/on';
import {
  cancelRefund,
  finishRefund,
  makeRefund,
  refundDoneInput,
  refundInput,
  refundOffInput,
  refundPreview,
} from '@/lib/server/commerce/refunds';
import {
  expenseInput,
  feeInput,
  financeReport,
  recordExpense,
  recordFee,
  reportCsv,
  reportInput,
} from '@/lib/server/commerce/reports';
import {
  methodsInput,
  requisitesInput,
  saveMethods,
  saveRequisites,
  saveSettings,
  settingsInput,
} from '@/lib/server/commerce/requisites';
import {
  approveClaim,
  approveInput,
  askClaim,
  askInput,
  claimOne,
  claimsView,
  incomeInput,
  recordIncome,
  rejectClaim,
  rejectInput,
} from '@/lib/server/commerce/review';
import { ModuleDisabled } from '@/lib/server/unistay/mode';
import { jsonBody, ok, route } from '@/lib/server/unistay/route';
import { sessionActor } from '@/lib/server/unistay/sessions';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/* 🏦 15/16.1: «Moliya» — faqat moliyaviy vakolati bor administrator (ikki bosqichli kirish bilan).
     GET ?view=desk | claims (hal qilinganlari) | claim&id | report&from&to… | csv | find&q | history&id | log | shares
             | refund&id&sum (qaytarishdan oldingi hisob)
     POST {op: approve | ask | reject | income | refund | refundDone | refundOff | fee | expense | requisites |
               methods | settings | share | grant} */
const who = async (req: NextRequest) => {
  if (!financeOn()) throw new ModuleDisabled('finance');
  const a = await sessionActor(req);
  await requireFinance(a);
  return a;
};
const input = z.discriminatedUnion('op', [
  approveInput,
  askInput,
  rejectInput,
  incomeInput,
  refundInput,
  refundDoneInput,
  refundOffInput,
  feeInput,
  expenseInput,
  requisitesInput,
  methodsInput,
  settingsInput,
  shareInput,
  grantInput,
]);

export const GET = route(async (req: NextRequest) => {
  const a = await who(req);
  const q = req.nextUrl.searchParams;
  const view = q.get('view') || 'desk';
  const id = (q.get('id') || '').slice(0, 60);
  if (view === 'desk') return ok(await financeDesk(a));
  if (view === 'claims') return ok({ claims: await claimsView(a, true) });
  if (view === 'claim') return ok({ claim: await claimOne(a, id) });
  if (view === 'find') return ok({ found: await findPurchases(a, q.get('q') || '') });
  if (view === 'history') return ok({ log: await purchaseHistory(a, id) });
  if (view === 'log') return ok({ log: await decisions(a, Number(q.get('before')) || 0) });
  if (view === 'shares') return ok(await shareRules(a));
  if (view === 'refund') return ok(await refundPreview(a, id, Number(q.get('sum')) || 0));
  if (view === 'report' || view === 'csv') {
    const { view: _, ...rest } = Object.fromEntries([...q].filter(([, v]) => v));
    const r = reportInput.parse(rest);
    if (view === 'report') return ok(await financeReport(a, r));
    return new NextResponse(await reportCsv(a, r), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="moliya-${r.from}-${r.to}.csv"`,
        'Cache-Control': 'private, no-store',
      },
    });
  }
  throw new ApiError(404, 'Topilmadi.');
});

export const POST = route(async (req: NextRequest) => {
  const a = await who(req);
  const v = await jsonBody(req, input);
  switch (v.op) {
    case 'approve':
      await approveClaim(a, v);
      break;
    case 'ask':
      await askClaim(a, v);
      break;
    case 'reject':
      await rejectClaim(a, v);
      break;
    case 'income':
      await recordIncome(a, v);
      break;
    case 'refund':
      await makeRefund(a, v);
      break;
    case 'refundDone':
      await finishRefund(a, v);
      break;
    case 'refundOff':
      await cancelRefund(a, v);
      break;
    case 'fee':
      await recordFee(a, v);
      break;
    case 'expense':
      await recordExpense(a, v);
      break;
    case 'requisites':
      await saveRequisites(a, v);
      break;
    case 'methods':
      await saveMethods(a, v);
      break;
    case 'settings':
      await saveSettings(a, v);
      break;
    case 'share':
      await saveShare(a, v);
      break;
    case 'grant':
      await grantFinance(a, v);
  }
  return ok();
});
