'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import {
  Button, DialogBackdrop, DialogClose, DialogPopup, DialogPortal, DialogRoot, DialogTitle, Input,
} from '@/components/ui';
import { API_URL, api, errorMessage } from '@/lib/api';
import type { KycReview } from '@/lib/types';

const TITLES = { gst_certificate: 'GST certificate', pan_card: 'PAN card', authorization_letter: 'Authorisation letter' };

export default function KycReviewDialog({ profileId, onClose, onDone }: {
  profileId: string; onClose: () => void; onDone: (message: string) => void;
}) {
  const [review, setReview] = useState<KycReview | null>(null);
  const [legalName, setLegalName] = useState('');
  const [active, setActive] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.getKycReview(profileId).then(setReview).catch((e) => setError(errorMessage(e)));
  }, [profileId]);

  const run = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true);
    setError('');
    try {
      await action();
      onDone(message);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const profile = review?.profile;
  return (
    <DialogRoot open onOpenChange={(open) => !open && onClose()}>
      <DialogPortal>
        <DialogBackdrop />
        <DialogPopup className="max-w-2xl max-h-[90vh] overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-4">
            <DialogTitle className="text-xl font-bold text-slate-900">{profile?.company_name ?? 'Business verification'}</DialogTitle>
            <DialogClose />
          </div>
          {error && <p role="alert" className="mt-4 rounded-xl bg-rose-100 p-3 text-rose-900">{error}</p>}
          {profile && review && (
            <div className="mt-4 space-y-6 text-[15px]">
              {profile.kyc_note && <p className="rounded-xl bg-sky-100 p-3 text-sky-900"><strong>Automatic check:</strong> {profile.kyc_note}</p>}
              <dl className="grid gap-3 sm:grid-cols-2">
                {[
                  ['GSTIN', profile.gstin], ['PAN', profile.pan], ['Location', `${profile.city}, ${profile.state}`],
                  ['Contact', profile.full_name], ['Email', profile.email], ['Phone', profile.phone],
                  ['Name in GST records', profile.gst_legal_name],
                  ...(profile.max_capacity_tonnes ? [['Maximum capacity (declared)', `${Number(profile.max_capacity_tonnes).toLocaleString('en-IN')} tonnes`]] : []),
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-slate-500">{label}</dt>
                    <dd className="font-semibold text-slate-900 break-words">{value || 'Not provided'}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <h3 className="font-semibold text-slate-900">Documents</h3>
                {review.documents.length === 0 && <p className="text-slate-600">None uploaded.</p>}
                <ul className="mt-2 flex flex-wrap gap-2">
                  {review.documents.map((doc) => (
                    <li key={doc.kind}>
                      <a href={API_URL + doc.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-2 font-medium text-sky-700 hover:bg-sky-50">
                        <FileText className="w-4 h-4" /> {TITLES[doc.kind]}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              {!profile.verified && profile.kyc_submitted_at && (
                <form
                  className="space-y-3 rounded-xl border border-slate-200 p-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(() => api.approveKyc(profile.id, { gst_legal_name: legalName, gst_active: active, submitted_at: profile.kyc_submitted_at! }), `✓ ${profile.company_name} approved`);
                  }}
                >
                  <p>
                    <a href="https://services.gst.gov.in/services/searchtp" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-sky-600 underline">
                      Look up this GSTIN on the GST portal <ExternalLink className="w-4 h-4" />
                    </a>
                  </p>
                  <label className="block">
                    <span className="mb-1 block font-medium">Legal name shown on the portal</span>
                    <Input required value={legalName} onChange={(e) => setLegalName(e.target.value)} />
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" required checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4" />
                    The portal shows this registration as Active
                  </label>
                  <Button type="submit" size="lg" disabled={busy}>Approve</Button>
                </form>
              )}

              <form
                className="space-y-3 rounded-xl border border-slate-200 p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  run(() => api.rejectKyc(profile.id, reason), `${profile.company_name} was sent back`);
                }}
              >
                <label className="block">
                  <span className="mb-1 block font-medium">
                    {profile.verified ? 'Reason for withdrawing approval' : 'What needs to change'} (the company sees this)
                  </span>
                  <Input required value={reason} onChange={(e) => setReason(e.target.value)} />
                </label>
                <Button type="submit" variant="danger" size="lg" disabled={busy}>
                  {profile.verified ? 'Withdraw approval' : 'Send back'}
                </Button>
              </form>
            </div>
          )}
        </DialogPopup>
      </DialogPortal>
    </DialogRoot>
  );
}
