'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Check, CircleAlert, Clock, FileUp, LoaderCircle } from 'lucide-react';
import GstFields from '@/components/GstFields';
import { PageHeader } from '@/components/PageHeader';
import { Button, Input } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth/AuthContext';
import type { KycApplication, KycDocumentKind } from '@/lib/types';

const DOCUMENTS: { kind: KycDocumentKind; title: string; hint: string; required: boolean }[] = [
  { kind: 'gst_certificate', title: 'GST certificate', hint: 'Form REG-06, downloaded from the GST portal', required: true },
  { kind: 'pan_card', title: 'Company PAN card', hint: 'For a sole proprietor, the owner’s PAN card', required: true },
  { kind: 'authorization_letter', title: 'Authorisation letter', hint: 'On company letterhead, if you are not an owner or director', required: false },
];

export default function VerificationPage() {
  const { user, isLoading, refresh } = useAuth();
  const [kyc, setKyc] = useState<KycApplication | null>(null);
  const [busy, setBusy] = useState<'details' | 'submit' | KycDocumentKind | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ company_name: '', gstin: '', pan: '', state: '', city: '' });

  const load = useCallback(async () => {
    const next = await api.getKyc();
    setKyc(next);
    const { company_name, gstin, pan, state, city } = next.details;
    setForm({ company_name, gstin: gstin ?? '', pan: pan ?? '', state, city });
    setEditing(!gstin || !pan);
  }, []);

  const userId = user && user.role !== 'admin' ? user.id : null;
  useEffect(() => {
    if (userId) load().catch((e) => setError(errorMessage(e)));
  }, [userId, load]);

  const run = async (name: NonNullable<typeof busy>, action: () => Promise<void>) => {
    setBusy(name);
    setError('');
    try {
      await action();
      await load();
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const shell = (children: React.ReactNode) => (
    <><PageHeader /><div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">{children}</div></>
  );

  if (!isLoading && !user) return shell(<p>Please sign in to verify your business. <Link className="font-semibold text-sky-600 underline" href="/?login">Log in</Link></p>);
  if (user?.role === 'admin') return shell(<p>Administrator accounts do not need business verification.</p>);
  if (!kyc) return shell(error ? <ErrorNote text={error} /> : <p className="flex items-center gap-2 text-slate-600"><LoaderCircle className="w-5 h-5 animate-spin" /> Loading your verification…</p>);

  const uploaded = new Map(kyc.documents.map((d) => [d.kind, d]));
  const ready = !editing && DOCUMENTS.every((d) => !d.required || uploaded.has(d.kind));

  if (kyc.status === 'approved') {
    return shell(
      <div className="rounded-2xl bg-slate-900 p-8 sm:p-10 text-white">
        <BadgeCheck className="w-12 h-12 text-sky-300" />
        <h1 className="mt-4 text-3xl font-bold">Your business is verified</h1>
        <p className="mt-2 text-base text-sky-100">
          {kyc.details.company_name} can now {user?.role === 'vendor' ? 'book loads' : 'post loads'}.
        </p>
        <Link href="/" className="mt-6 inline-flex rounded-xl bg-white px-6 py-3 font-semibold text-sky-700 hover:bg-sky-100">
          Open BB Wheels
        </Link>
      </div>,
    );
  }

  return shell(
    <>
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">Verify your business</h1>
      <p className="mt-2 text-base text-slate-600">
        We compare your GSTIN, PAN and company name with the GST records. Most businesses get an answer within a minute.
      </p>

      {kyc.status === 'under_review' && (
        <div className="mt-6 flex gap-3 rounded-xl bg-sky-100 p-4 text-sky-900" role="status">
          <Clock className="w-5 h-5 shrink-0 mt-0.5" />
          <p>Your application needs a quick look from our team. If you change anything below, you will need to submit again.</p>
        </div>
      )}
      {kyc.details.kyc_rejection_reason && (
        <div className="mt-6 flex gap-3 rounded-xl bg-amber-100 p-4 text-amber-950" role="status">
          <CircleAlert className="w-5 h-5 shrink-0 mt-0.5" />
          <p><strong>Please fix this:</strong> {kyc.details.kyc_rejection_reason}</p>
        </div>
      )}

      <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900">Company details</h2>
          {!editing && <Button variant="outline" onClick={() => setEditing(true)}>Edit</Button>}
        </div>
        {editing ? (
          <form
            className="mt-5 space-y-4"
            onSubmit={(e) => { e.preventDefault(); run('details', () => api.saveKycDetails(form)); }}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company name, as on the GST certificate">
                <Input required value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} className="py-2.5" />
              </Field>
              <Field label="City">
                <Input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="py-2.5" />
              </Field>
              <GstFields value={form} onChange={(change) => setForm((f) => ({ ...f, ...change }))} />
            </div>
            <Button type="submit" size="lg" disabled={busy !== null}>{busy === 'details' ? 'Saving…' : 'Save details'}</Button>
          </form>
        ) : (
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            {[['Company name', form.company_name], ['Location', `${form.city}, ${form.state}`], ['GSTIN', form.gstin], ['PAN', form.pan]].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-slate-500">{label}</dt>
                <dd className="font-semibold text-slate-900 break-words">{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-xl font-semibold text-slate-900">Documents</h2>
        <p className="mt-1 text-[15px] text-slate-600">PDF, JPG or PNG, up to 4 MB each.</p>
        <ul className="mt-3 divide-y divide-slate-200">
          {DOCUMENTS.map((doc) => {
            const file = uploaded.get(doc.kind);
            return (
              <li key={doc.kind} className="flex flex-wrap items-center gap-4 py-4">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${file ? 'bg-emerald-100 text-emerald-700' : 'bg-sky-50 text-sky-600'}`}>
                  {file ? <Check className="w-5 h-5" /> : <FileUp className="w-5 h-5" />}
                </span>
                <div className="flex-1 min-w-44">
                  <p className="font-semibold text-slate-900">{doc.title}{!doc.required && <span className="font-normal text-slate-500"> (if needed)</span>}</p>
                  <p className="text-sm text-slate-600 break-words">{file ? file.file_name : doc.hint}</p>
                </div>
                <label className={`rounded-xl border border-slate-300 px-4 py-2 text-[15px] font-semibold text-sky-700 focus-within:ring-2 focus-within:ring-sky-500 ${busy ? 'opacity-50' : 'cursor-pointer hover:bg-sky-50'}`}>
                  {busy === doc.kind ? 'Uploading…' : file ? 'Replace' : 'Upload'}
                  <input
                    type="file"
                    id={`file-${doc.kind}`}
                    aria-label={`Upload ${doc.title}`}
                    className="sr-only"
                    accept="application/pdf,image/jpeg,image/png"
                    disabled={busy !== null}
                    onChange={(e) => {
                      const chosen = e.target.files?.[0];
                      e.target.value = '';
                      if (!chosen) return;
                      if (chosen.size > 4 * 1024 * 1024) return setError('Files can be up to 4 MB.');
                      run(doc.kind, () => api.uploadKycDocument(doc.kind, chosen));
                    }}
                  />
                </label>
              </li>
            );
          })}
        </ul>
      </section>

      {error && <ErrorNote text={error} />}

      {kyc.status !== 'under_review' && (
        <Button size="lg" className="mt-6 h-12 w-full text-base" disabled={!ready || busy !== null} onClick={() => run('submit', api.submitKyc)}>
          {busy === 'submit' ? 'Checking the GST records…' : 'Submit for verification'}
        </Button>
      )}
      {!ready && <p className="mt-2 text-center text-sm text-slate-600">Save your details and upload the two required documents to continue.</p>}
    </>,
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}

function ErrorNote({ text }: { text: string }) {
  return (
    <div className="mt-6 flex gap-3 rounded-xl bg-rose-100 p-4 text-rose-900" role="alert">
      <CircleAlert className="w-5 h-5 shrink-0 mt-0.5" />
      <p>{text}</p>
    </div>
  );
}
