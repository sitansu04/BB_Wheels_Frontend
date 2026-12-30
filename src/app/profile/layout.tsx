'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/auth/AuthContext';
import { PageHeader } from '@/components/PageHeader';
import { useLanguage } from '@/wheels/i18n';

export default function ProfileLayout({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  const { language, t } = useLanguage();
  const pathname = usePathname();
  const parts = [['/profile', 'Company details'], ...(user && user.role !== 'admin' ? [['/profile/payments', 'Payment details']] : [])];
  return (
    <div lang={language}>
    <PageHeader />
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      {!user ? <p className="text-slate-700">{isLoading ? t('Loading…') : <>{t('Please log in to see your profile.')} <Link href="/?login" className="font-semibold text-sky-700 underline">{t('Log in')}</Link></>}</p> : (
        <>
          <h1 className="text-2xl font-bold text-slate-900">{t('My profile')}</h1>
          <p className="mt-1 text-slate-600">{user.company}</p>
          <div className="mt-6 grid items-start gap-6 md:grid-cols-[13rem_1fr]">
            <nav aria-label={t('My profile')} className="flex gap-1 rounded-xl bg-slate-200 p-1 md:flex-col">
              {parts.map(([href, label]) => (
                <Link key={href} href={href!} aria-current={pathname === href ? 'page' : undefined}
                  className={`flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-center text-sm font-semibold md:justify-start ${pathname === href ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-700 hover:bg-slate-100'}`}>{t(label!)}</Link>
              ))}
            </nav>
            <div className="min-w-0">{children}</div>
          </div>
        </>
      )}
    </div>
    </div>
  );
}
