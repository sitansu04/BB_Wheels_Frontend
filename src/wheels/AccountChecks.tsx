'use client';

import { useCallback, useEffect, useState } from 'react';
import { FileText } from 'lucide-react';
import { api, errorMessage, type AccountToCheck } from '@/lib/api';
import { useLanguage } from './i18n';
import { card, danger, ErrorText, field, Label, openLater, plain, primary, secondary, useAction } from './shared';

const REFRESH_MS = 10_000;

function Check({ account: a, refresh }: { account: AccountToCheck; refresh: () => Promise<void> }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [refusing, setRefusing] = useState(false);
  const [reason, setReason] = useState('');
  const rows: [string, string][] = [
    [t('Must be in the name of'), a.holder], [t('Name at the bank'), a.name_at_bank ?? t('Not known')],
    [t('Account number'), a.account_number], ['IFSC', a.bank_name ? `${a.ifsc}, ${a.bank_name}` : a.ifsc], [t('Added by'), a.owner_name],
  ];
  return (
    <li className="space-y-3 py-4 text-sm text-slate-700">
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-2">{rows.map(([label, value]) => <div key={label}><dt className="text-slate-600">{label}</dt><dd className="break-words text-base font-semibold text-slate-900">{value}</dd></div>)}</dl>
      {a.proof_name
        ? <button type="button" disabled={busy} onClick={() => run(() => openLater(() => api.getAccountProof(a.id)))} className={secondary}><FileText aria-hidden="true" className="h-4 w-4" /> {t('Open the cheque or passbook')}</button>
        : <p className="font-medium text-amber-800">{t('No cheque or passbook has been uploaded yet.')}</p>}
      {refusing ? (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void run(() => api.rejectAccount(a.id, reason)); }}>
          <Label text={t('Reason, shown to the company')}><input className={field} required maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} /></Label>
          <div className="grid grid-cols-2 gap-2"><button type="submit" disabled={busy} className={danger}>{t('Do not accept')}</button><button type="button" onClick={() => setRefusing(false)} className={plain}>{t('Back')}</button></div>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy || !a.proof_name} onClick={() => run(() => api.approveAccount(a.id))} className={`${primary} text-sm`}>{t('Verify account')}</button>
          <button type="button" disabled={busy} onClick={() => setRefusing(true)} className={danger}>{t('Do not accept')}</button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

/** For administrators: bank accounts that the automatic check could not settle. */
export function AccountChecks() {
  const { t } = useLanguage();
  const [items, setItems] = useState<AccountToCheck[] | null>(null);
  const [failed, setFailed] = useState('');
  const load = useCallback(() => api.getAccountsToCheck().then((all) => { setItems(all); setFailed(''); }, (e) => setFailed(errorMessage(e))), []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);
  return (
    <section className={`${card} mx-auto mb-5 max-w-2xl`}>
      <h2 className="text-xl font-bold text-slate-900">{t('Bank accounts to check')}</h2>
      <p className="mt-1 text-sm text-slate-600">{t('Compare the name, account number and IFSC with the cheque or passbook.')}</p>
      {items?.length === 0 && <p className="mt-2 text-sm text-slate-600">{t('Nothing is waiting.')}</p>}
      <ul className="divide-y divide-slate-200">{items?.map((a) => <Check key={a.id} account={a} refresh={load} />)}</ul>
      <ErrorText>{failed}</ErrorText>
    </section>
  );
}
