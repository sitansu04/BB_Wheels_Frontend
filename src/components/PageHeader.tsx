'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { useLanguage } from '@/wheels/i18n';

/** The top bar of the pages outside the main app. */
export function PageHeader() {
  const { language, t } = useLanguage();
  return (
    <header lang={language} className="bg-slate-900 text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link href="/" className="text-xl font-bold text-white">BB Wheels</Link>
        <Link href="/" className="flex min-h-11 items-center gap-2 rounded-xl border border-white/25 px-3 text-sm font-semibold text-white hover:bg-white/10"><ArrowLeft aria-hidden="true" className="h-4 w-4" /> {t('Back to loads')}</Link>
      </div>
    </header>
  );
}
