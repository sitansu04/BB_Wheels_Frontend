'use client';

import React, { useEffect, useState } from 'react';
import { CircleAlert, CircleCheck } from 'lucide-react';
import { Input, UiSelect } from '@/components/ui';
import { api } from '@/lib/api';
import { STATES } from '@/lib/states';

interface TaxDetails { gstin: string; pan: string; state: string }

/** GSTIN, PAN and state inputs that check each other as the user types. */
export default function GstFields({ value, onChange }: { value: TaxDetails; onChange: (change: Partial<TaxDetails>) => void }) {
  const { gstin, pan, state } = value;
  const [result, setResult] = useState<Awaited<ReturnType<typeof api.checkGstin>> | null>(null);

  useEffect(() => {
    setResult(null);
    if (gstin.length !== 15) return;
    let cancelled = false;
    api.checkGstin(gstin).then((next) => {
      if (cancelled) return;
      setResult(next);
      if (next.problem === null) onChange({ state: next.state });
    }).catch(() => { /* The same check runs again when the form is sent. */ });
    return () => { cancelled = true; };
    // Only a new GSTIN needs a new check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gstin]);

  const read = result?.problem === null ? result : null;
  const panMatches = read && pan.length === 10 ? read.pan === pan : null;

  return (
    <>
      <div>
        <label htmlFor="gstin" className="block text-xs font-semibold text-slate-700 mb-1">GSTIN (15 characters) *</label>
        <Input
          id="gstin" type="text" required maxLength={15} autoComplete="off" placeholder="19AAACE1234F1Z5"
          value={gstin} onChange={(e) => onChange({ gstin: e.target.value.toUpperCase().replace(/\s/g, '') })} className="py-2.5"
        />
        {result?.problem && <Note ok={false}>{result.problem}</Note>}
        {read && <Note ok>Number format is valid, registered in {read.state}</Note>}
      </div>
      <div>
        <label htmlFor="pan" className="block text-xs font-semibold text-slate-700 mb-1">Company PAN *</label>
        <Input
          id="pan" type="text" required maxLength={10} autoComplete="off" placeholder="AAACE1234F"
          value={pan} onChange={(e) => onChange({ pan: e.target.value.toUpperCase().replace(/\s/g, '') })} className="py-2.5"
        />
        {panMatches === true && <Note ok>PAN matches the GSTIN</Note>}
        {panMatches === false && <Note ok={false}>This PAN is not the one inside the GSTIN</Note>}
      </div>
      <div>
        <span className="block text-xs font-semibold text-slate-700 mb-1">State *</span>
        <UiSelect value={state} onValueChange={(next) => onChange({ state: next })} options={STATES} triggerClassName="py-2.5" placeholder="Choose a state" />
      </div>
    </>
  );
}

function Note({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  const Icon = ok ? CircleCheck : CircleAlert;
  return (
    <p role="status" className={`mt-1.5 flex items-start gap-1.5 text-sm ${ok ? 'text-emerald-700' : 'text-rose-700'}`}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" /> <span>{children}</span>
    </p>
  );
}
