'use client';

import Link from 'next/link';
import { useLanguage } from '@/wheels/i18n';

export function DemoNote() {
  const { language, t } = useLanguage();
  return <p lang={language} className="bg-amber-300 px-4 py-2 text-center text-[15px] font-semibold text-amber-950">{t('Demo: all companies, loads and payments are made up. Do not enter real details.')}</p>;
}

export function SiteFooter() {
  const { language, t } = useLanguage();
  return (
    <footer lang={language} className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-sm text-slate-600 sm:px-6 lg:px-8">
        <p>© 2026 BB Wheels</p>
        <Link href="/terms" className="inline-flex min-h-11 items-center font-semibold text-sky-700 underline">{t('Terms')}</Link>
      </div>
    </footer>
  );
}
