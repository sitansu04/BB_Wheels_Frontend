'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BadgeCheck, CircleX, Clock, Trash2 } from 'lucide-react';
import { api, errorMessage, type BankAccount, type Payee } from '@/lib/api';
import { useLanguage } from './i18n';
import { card, danger, Empty, ErrorText, field, FILE_TYPES, Label, plain, primary, secondary, shrinkPhoto, useAction } from './shared';

type Refresh = () => Promise<void>;
const REFRESH_MS = 15_000, PAGE = 20;
const STATUS = {
  VERIFIED: ['Verified', 'bg-emerald-50 text-emerald-800', BadgeCheck],
  REVIEW: ['Waiting for a check', 'bg-amber-100 text-amber-900', Clock],
  REJECTED: ['Not accepted', 'bg-rose-50 text-rose-700', CircleX],
} as const;

function Account({ account: a, refresh }: { account: BankAccount; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [removing, setRemoving] = useState(false);
  const [label, look, Icon] = STATUS[a.status];
  return (
    <li className="space-y-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-base font-semibold text-slate-900">{a.bank_name ?? t('Bank account')} <span className="tabular-nums">•••• {a.last4}</span></p>
          <p>IFSC {a.ifsc}</p>
        </div>
        <span className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold ${look}`}><Icon aria-hidden="true" className="h-4 w-4" />{t(label)}</span>
      </div>
      {a.is_primary && <p className="font-semibold text-emerald-800">{t('Payments go to this account')}</p>}
      {a.note && <p className={`rounded-lg p-2 ${a.status === 'REVIEW' ? 'bg-amber-50 text-amber-950' : 'bg-rose-50 text-rose-800'}`}>{t(a.note)}</p>}
      {a.status === 'REVIEW' && a.proof_name && <p>{t('Uploaded: {file}. Our team will check it.', { file: a.proof_name })}</p>}
      {removing ? (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <p className="font-semibold text-slate-900">{t('Remove the account ending in {last4}?', { last4: a.last4 })}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={async () => { if (!await run(() => api.removeAccount(a.id))) setRemoving(false); }} className={danger}>{t('Remove')}</button>
            <button type="button" onClick={() => setRemoving(false)} className={plain}>{t('Keep')}</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {a.status === 'VERIFIED' && !a.is_primary && <button type="button" disabled={busy} onClick={() => run(() => api.useAccount(a.id))} className={secondary}>{t('Use for payments')}</button>}
          {a.status === 'REVIEW' && (
            <label className={`${secondary} cursor-pointer focus-within:ring-2 focus-within:ring-sky-500 ${busy ? 'opacity-50' : ''}`}>
              {t(busy ? 'Sending…' : a.proof_name ? 'Replace the cheque or passbook' : 'Upload a cheque or passbook')}
              <input type="file" accept={FILE_TYPES} disabled={busy} className="sr-only" onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void run(async () => api.uploadAccountProof(a.id, await shrinkPhoto(file)));
              }} />
            </label>
          )}
          <button type="button" disabled={busy} onClick={() => setRemoving(true)} className={plain}><Trash2 aria-hidden="true" className="h-4 w-4" /> {t('Remove')}</button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}

function AddAccount({ payee, refresh, onClose }: { payee: Payee; refresh: Refresh; onClose: () => void }) {
  const { t } = useLanguage();
  const { busy, error, setError, run } = useAction(refresh);
  const [f, setF] = useState({ account_number: '', again: '', ifsc: '' });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (f.account_number !== f.again) { setError('The two account numbers are different.'); return; }
    if (await run(() => api.addAccount({ payee_id: payee.id, account_number: f.account_number, ifsc: f.ifsc }))) onClose();
  };
  const digits = { inputMode: 'numeric', autoComplete: 'off', required: true, minLength: 9, maxLength: 18 } as const;
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
      <p className="text-sm text-slate-700">{t('The account must be in the name of')} <strong className="text-slate-900">{payee.name}</strong></p>
      <Label text={t('Account number')}><input className={field} {...digits} value={f.account_number} onChange={(e) => setF({ ...f, account_number: e.target.value.replace(/\D/g, '') })} /></Label>
      <Label text={t('Account number again')}><input className={field} {...digits} value={f.again} onChange={(e) => setF({ ...f, again: e.target.value.replace(/\D/g, '') })} /></Label>
      <Label text="IFSC"><input className={`${field} uppercase`} autoComplete="off" required maxLength={11} placeholder="SBIN0001234" value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase().trim() })} /></Label>
      {process.env.NEXT_PUBLIC_DEMO === '1' && <p className="text-sm text-amber-900">{t('Demo: use a made-up number. If it ends in 00, the bank does not know it. If it ends in 11, it is in another name. No real bank is asked.')}</p>}
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy} className={primary}>{t(busy ? 'Checking with the bank…' : 'Check and add')}</button>
      <button type="button" disabled={busy} onClick={onClose} className={`${plain} w-full`}>{t('Cancel')}</button>
    </form>
  );
}

function PayeeCard({ payee, refresh, canAdd }: { payee: Payee; refresh: Refresh; canAdd: boolean }) {
  const { t } = useLanguage();
  const [adding, setAdding] = useState(false);
  const own = payee.kind === 'TRANSPORTER';
  return (
    <section className={`${card} space-y-3`}>
      <div>
        <h3 className="text-lg font-bold text-slate-900">{own ? t('My bank accounts') : payee.name}</h3>
        <p className="text-sm text-slate-600">{own ? t('Checked trips are paid here. Nobody pays in cash.') : payee.kind === 'LOADER' ? t('Contractor with a machine') : `${t('Worker')} · ${payee.group}`}</p>
      </div>
      {!payee.accounts.some((a) => a.is_primary) && <p className="rounded-xl bg-amber-50 p-3 text-sm font-medium text-amber-900">{t('Payments wait until there is a verified account.')}</p>}
      {payee.accounts.length > 0 && <ul className="space-y-3">{payee.accounts.map((a) => <Account key={a.id} account={a} refresh={refresh} />)}</ul>}
      {adding ? <AddAccount payee={payee} refresh={refresh} onClose={() => setAdding(false)} />
        : canAdd && payee.accounts.length < 5 && <button type="button" onClick={() => setAdding(true)} className={`${secondary} w-full`}>{t('Add bank account')}</button>}
    </section>
  );
}

/** Bank accounts for trip payments: a transporter's own, or those of a load owner's contractors and workers. */
export function PaymentDetails({ role, approved }: { role: 'industry' | 'vendor'; approved: boolean }) {
  const { t } = useLanguage();
  const [payees, setPayees] = useState<Payee[] | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(PAGE);
  const refresh = useCallback(() => api.getPayees().then((all) => { setPayees(all); setError(''); }, (e) => setError(errorMessage(e))), []);
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [refresh]);
  const found = payees?.filter((p) => `${p.name} ${p.group ?? ''}`.toLowerCase().includes(search.trim().toLowerCase())) ?? [];
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('Payment details')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t(role === 'vendor' ? 'Each account is checked with the bank and must be in your company name. Only a verified account can receive payments.'
          : 'Bank accounts of the contractors and workers you pay. Each account is checked with the bank and must be in their name.')}</p>
      </div>
      <ErrorText>{error}</ErrorText>
      {!approved && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t('Bank accounts can be added after your business is verified.')}</p>}
      {!payees ? !error && <p className="text-sm text-slate-600">{t('Loading…')}</p>
        : !payees.length ? <Empty title={t('Nobody to pay yet.')}>{t('Add your loading contractors and workers in BB Wheels, under Machines and workers.')}</Empty> : (
          <>
            {payees.length > PAGE && <Label text={t('Find by name')}><input className={field} type="search" autoComplete="off" value={search} onChange={(e) => { setSearch(e.target.value); setShown(PAGE); }} /></Label>}
            {found.slice(0, shown).map((p) => <PayeeCard key={p.id} payee={p} refresh={refresh} canAdd={approved} />)}
            {found.length > shown && <button type="button" onClick={() => setShown(shown + PAGE)} className={`${plain} w-full`}>{t('Show more')}</button>}
          </>
        )}
    </div>
  );
}
