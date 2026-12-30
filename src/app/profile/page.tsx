'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth/AuthContext';
import type { KycApplication } from '@/lib/types';
import { useLanguage } from '@/wheels/i18n';
import { card, ErrorText } from '@/wheels/shared';

const STATUS = { approved: 'Verified', under_review: 'Waiting for a check', changes_needed: 'Changes needed', not_submitted: 'Not verified yet' } as const;

export default function ProfilePage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [kyc, setKyc] = useState<KycApplication | null>(null);
  const [error, setError] = useState('');
  const isAdmin = user?.role === 'admin', userId = user?.id;
  useEffect(() => {
    if (userId && !isAdmin) api.getKyc().then(setKyc, (e) => setError(errorMessage(e)));
  }, [userId, isAdmin]);
  if (!user) return null;
  const d = kyc?.details, approved = user.kycStatus === 'approved';
  const rows: [string, string | null | undefined][] = [
    ['Contact person', user.name], ['Email', user.email],
    ...(isAdmin ? [] : [['Company name', d?.company_name], ['GSTIN', d?.gstin], ['PAN', d?.pan], ['City and state', d && [d.city, d.state].filter(Boolean).join(', ')], ['Business verification', t(STATUS[user.kycStatus])]] as [string, string | null | undefined][]),
  ];
  return (
    <section className={card}>
      <h2 className="text-xl font-bold text-slate-900">{t('Company details')}</h2>
      <dl className="mt-4 grid gap-4 sm:grid-cols-2">
        {rows.map(([label, value]) => <div key={label}><dt className="text-sm text-slate-600">{t(label)}</dt><dd className="break-words font-semibold text-slate-900">{value || '-'}</dd></div>)}
      </dl>
      <ErrorText>{error}</ErrorText>
      {!isAdmin && (approved ? <p className="mt-5 text-sm text-slate-600">{t('These details are verified. Contact BB Wheels to change them.')}</p>
        : <Link href="/verification" className="mt-5 inline-flex min-h-11 items-center font-semibold text-sky-700 underline">{t('Complete your business verification')}</Link>)}
    </section>
  );
}
