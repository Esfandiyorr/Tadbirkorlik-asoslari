'use client';
import { ArrowLeft } from 'lucide-react';
import { useApp } from './provider';
import { tr } from '@/lib/points';

/** Kabinet ichidan ochiladigan sahifalar tepasidagi «← Kabinet» havolasi (Sozlamalar, Dizaynlar). */
export function BackToCabinet() {
  const { lang } = useApp();
  return (
    <a className="cb-back" href="#profile">
      <ArrowLeft size={16} aria-hidden="true" />{' '}
      {tr(lang, 'Kabinet', 'Account', 'Кабинет', 'cabinet.account.label')}
    </a>
  );
}
