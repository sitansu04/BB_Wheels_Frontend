'use client';

import { useCallback, useEffect, useState } from 'react';
import KycReviewDialog from '@/components/KycReviewDialog';
import { api, errorMessage } from '@/lib/api';
import type { Profile } from '@/lib/types';
import { useLanguage } from './i18n';
import { card, ErrorText, field, Label, secondary } from './shared';

const REFRESH_MS = 15_000, SHOWN = 8;
const STATUS = { approved: 'Verified', under_review: 'Waiting for a check', changes_needed: 'Changes needed', not_submitted: 'Not verified yet' } as const;

/** For administrators: companies that the automatic GST check could not settle, and a search through the others. */
export function CompanyChecks() {
  const { t } = useLanguage();
  const [all, setAll] = useState<Profile[] | null>(null);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState('');
  const [failed, setFailed] = useState('');
  const load = useCallback(() => api.getProfiles().then((list) => { setAll(list.filter((p) => p.role !== 'admin')); setFailed(''); }, (e) => setFailed(errorMessage(e))), []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);
  const words = search.trim().toLowerCase();
  const waiting = all?.filter((p) => p.kyc_status === 'under_review') ?? [];
  const found = words ? all?.filter((p) => [p.company_name, p.gstin, p.email, p.phone].some((v) => v?.toLowerCase().includes(words))).slice(0, SHOWN) ?? [] : [];
  const list = (items: Profile[]) => (
    <ul className="mt-2 divide-y divide-slate-200">
      {items.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div className="min-w-0"><p className="break-words font-semibold text-slate-900">{p.company_name}</p>
            <p className="text-sm text-slate-600">{t(p.role === 'vendor' ? 'Transporter' : 'Load owner')} · {t(STATUS[p.kyc_status ?? 'not_submitted'])}</p></div>
          <button type="button" onClick={() => { setDone(''); setOpen(p.id); }} className={secondary}>{t(p.kyc_status === 'under_review' ? 'Review' : 'View')}</button>
        </li>
      ))}
    </ul>
  );
  return (
    <section className={`${card} mx-auto mb-5 max-w-2xl`}>
      <h2 className="text-xl font-bold text-slate-900">{t('Companies to check')}</h2>
      <p className="mt-1 text-sm text-slate-600">{t('Compare the GST certificate and PAN card with the GST portal.')}</p>
      {done && <p role="status" className="mt-2 text-sm font-semibold text-emerald-700">{done}</p>}
      {all && (waiting.length ? list(waiting) : <p className="mt-2 text-sm text-slate-600">{t('Nothing is waiting.')}</p>)}
      <div className="mt-4"><Label text={t('Find a company')}><input className={field} type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></Label></div>
      {words && (found.length ? list(found) : <p className="mt-2 text-sm text-slate-600">{t('No company found.')}</p>)}
      <ErrorText>{failed}</ErrorText>
      {open && <KycReviewDialog profileId={open} onClose={() => setOpen(null)} onDone={(message) => { setOpen(null); setDone(message); void load(); }} />}
    </section>
  );
}
