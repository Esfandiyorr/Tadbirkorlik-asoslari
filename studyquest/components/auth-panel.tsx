'use client';
import { useApp } from './provider';
import { part } from './part';

/* 🔑 Kirish oynasi ikki xil: mustaqil (UZCLOUD) rejimda — login va parol (standalone-login.tsx), aks holda —
   avvalgi talaba/Google kirishi (legacy-auth.tsx). Faqat keraklisi yuklanadi. */
export const StandaloneLogin = part<{ onClose?: () => void }>(() =>
  import('./standalone-login').then((m) => m.StandaloneLogin),
);
const LegacyAuthPanel = part<{ onClose?: () => void }>(() =>
  import('./legacy-auth').then((m) => m.LegacyAuthPanel),
);

/** Profil sahifasidan «Eski profilni ulash» bosilganda kirish oynasi shu qadamdan ochiladi */
export const GLINK_OPEN = 'sq-glink-open';

/** Kirish oynasi: mustaqil (UZCLOUD) rejimda — login va parol, aks holda — mavjud talaba/Google kirishi. */
export function AuthPanel({ onClose }: { onClose?: () => void }) {
  const { standalone } = useApp();
  return standalone ? <StandaloneLogin onClose={onClose} /> : <LegacyAuthPanel onClose={onClose} />;
}
