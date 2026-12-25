'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '../../provider';
import { Button } from '../../ui/button';
import { LoadFail, useAdminData, useSend } from '../kit';
import { ClaimsDesk } from './claims';
import { InvitesPanel } from './invites';
import { PromoPanel } from './promo';
import { DecisionList, RefundsPanel } from './refunds';
import { ReportPanel } from './report';
import { SettingsPanel } from './settings';
import { SharesPanel } from './shares';
import type { Decision } from '@/lib/commerce/types';

/* 🏦 15/16.1: «Moliya» — #admin/moliya/<bo'lim>. Ma'lumotni faqat moliyaviy vakolati bor administratorga server beradi. */
export type FinanceTab = { id: string; name: string; module?: string; body: () => React.ReactNode };
const TABS: FinanceTab[] = [
  { id: 'claims', name: 'To‘lovlar', body: () => <ClaimsDesk /> },
  { id: 'refunds', name: 'Qaytarish', body: () => <RefundsPanel /> },
  { id: 'report', name: 'Hisobot', body: () => <ReportPanel /> },
  { id: 'shares', name: 'Ulushlar', body: () => <SharesPanel /> },
  { id: 'promo', name: 'Promokodlar', module: 'promo-codes', body: () => <PromoPanel /> },
  { id: 'takliflar', name: 'Takliflar', module: 'referral', body: () => <InvitesPanel /> },
  { id: 'settings', name: 'Sozlamalar', body: () => <SettingsPanel /> },
  { id: 'log', name: 'Qarorlar', body: () => <LogPanel /> },
];
const tabOf = () => location.hash.split('/')[2] || '';
export function FinanceAdmin() {
  const { data } = useApp();
  const tabs = TABS.filter((t) => !t.module || data?.enabledModules?.includes(t.module));
  const [tab, setTab] = useState('claims');
  useEffect(() => {
    const read = () => setTab(tabOf() || 'claims');
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  if (!data?.finance)
    return (
      <p className="fn-warn" role="status">
        Sizda moliyaviy vakolat yo‘q. Uni bosh administrator «Moliya → Sozlamalar»da beradi. Ikki
        bosqichli kirish ham yoqilgan bo‘lishi kerak.
      </p>
    );
  const now = tabs.find((t) => t.id === tab) || tabs[0];
  return (
    <div className="fn">
      <nav className="fn-tabs" aria-label="Moliya bo‘limlari">
        {tabs.map((t) => (
          <a
            key={t.id}
            href={'#admin/moliya/' + t.id}
            className={t.id === now.id ? 'on' : ''}
            aria-current={t.id === now.id ? 'page' : undefined}
            onClick={(e) => {
              // sahifa qayta qurilmasin: manzil almashadi, bo'lim shu joyda ochiladi
              e.preventDefault();
              history.replaceState(null, '', '#admin/moliya/' + t.id);
              setTab(t.id);
            }}
          >
            {t.name}
          </a>
        ))}
      </nav>
      {now.body()}
    </div>
  );
}
function LogPanel() {
  const { data, error, busy, load } = useAdminData<{ log: Decision[] }>('/api/finance?view=log');
  const send = useSend();
  const [more, setMore] = useState<Decision[]>([]);
  const [end, setEnd] = useState(false);
  const log = [...(data?.log || []), ...more];
  const next = useCallback(async () => {
    const last = log[log.length - 1];
    if (!last) return;
    const v = await send<{ log: Decision[] }>('/api/finance?view=log&before=' + last.id);
    setMore((m) => [...m, ...v.log]);
    setEnd(v.log.length < 100);
  }, [log, send]);
  if (!data)
    return error ? (
      <LoadFail detail={error.message} retry={load} busy={!!busy} />
    ) : (
      <p className="muted">Yuklanmoqda…</p>
    );
  return (
    <section className="panel fn-ops">
      <p className="pw-note">
        Har qarorda mas’ul, vaqt, sabab va ichki yozuv raqami saqlanadi. O‘chirilmaydi.
      </p>
      <DecisionList log={log} />
      {data.log.length === 100 && !end && (
        <Button variant="outline" size="sm" onClick={() => void next()}>
          Yana ko‘rsatish
        </Button>
      )}
    </section>
  );
}
