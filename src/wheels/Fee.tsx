'use client';

import { useState } from 'react';
import { api, ApiError, type FeePayment, type FreightFee } from '@/lib/api';
import { inr, useLanguage } from './i18n';
import { ErrorText, field, Label, plain, primary, useAction } from './shared';

type Checkout = { checkout: (options: { paymentSessionId: string; redirectTarget: '_self' }) => Promise<{ error?: { message?: string } } | undefined> };
declare global { interface Window { Cashfree?: (options: { mode: 'sandbox' | 'production' }) => Checkout } }

const FAILED = 'The payment page could not be opened. Nothing was charged. Please try again.';
/** Cashfree's own script. It is loaded only when someone pays. */
function loadCashfree(): Promise<void> {
  if (window.Cashfree) return Promise.resolve();
  return new Promise((done, fail) => {
    const script = document.createElement('script');
    script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
    script.onload = () => done();
    script.onerror = () => { script.remove(); fail(new Error(FAILED)); };
    document.head.append(script);
  });
}

/** The BB Wheels fee on one confirmed delivery. */
export function FeeBox({ bookingId, fee, payOnline, refresh }: { bookingId: string; fee: FreightFee; payOnline: boolean; refresh: () => Promise<void> }) {
  const { t, time } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [demo, setDemo] = useState<Extract<FeePayment, { paid: false }> | null>(null);
  // Asked only if the company registered without a mobile number.
  const [askPhone, setAskPhone] = useState(false);
  const [phone, setPhone] = useState('');
  if (fee.status === 'LATER') return null;
  if (fee.status === 'PAID') {
    return (
      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
        <p className="font-semibold text-emerald-800">{t('BB Wheels fee paid: {amount}', { amount: inr(fee.total) })}</p>
        <p className="text-slate-700">{t('{amount} fee and {gst} GST', { amount: inr(fee.amount), gst: inr(fee.gst) })}{fee.paid_at && `, ${time(fee.paid_at)}`}</p>
        <p className="break-all text-slate-600">{t('Payment number')}: {fee.order_id}</p>
      </div>
    );
  }
  const pay = () => run(async () => {
    const payment = await api.payFee(bookingId, askPhone ? phone : undefined).catch((e) => {
      if (e instanceof ApiError && e.code === 'phone_missing') setAskPhone(true);
      throw e;
    });
    if (payment.paid) return;
    if (payment.mode === 'demo') { setDemo(payment); return; }
    await loadCashfree();
    if (!window.Cashfree) throw new Error(FAILED);
    // Leaves this page. Cashfree sends the load owner back to /?fee=<booking>.
    const result = await window.Cashfree({ mode: payment.mode }).checkout({ paymentSessionId: payment.session_id, redirectTarget: '_self' });
    if (result?.error) throw new Error(result.error.message || FAILED);
  });
  const row = 'flex justify-between gap-3';
  return (
    <section className="mt-3 space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-slate-700">
      <h3 className="text-base font-semibold text-slate-900">{t('BB Wheels fee to pay')}</h3>
      <dl className="space-y-1.5">
        <div className={row}><dt>{t('{tonnes} tonnes at ₹{rate}', { tonnes: fee.tonnes, rate: fee.rate })}</dt><dd className="tabular-nums">{inr(fee.amount)}</dd></div>
        <div className={row}><dt>{t('GST {percent}%', { percent: fee.gst_percent })}</dt><dd className="tabular-nums">{inr(fee.gst)}</dd></div>
        <div className={`${row} border-t border-amber-300 pt-2 text-base font-bold text-slate-900`}><dt>{t('Total')}</dt><dd className="tabular-nums">{inr(fee.total)}</dd></div>
      </dl>
      {!payOnline ? <p>{t('Online payment is not set up yet.')}</p>
        : demo ? (
          <div className="space-y-2 rounded-xl border border-dashed border-slate-400 bg-white p-3">
            <p className="font-semibold text-slate-900">{t('Demo payment')}</p>
            <p>{t('No money moves. On the live site, the Cashfree payment page opens here.')}</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={busy} onClick={() => run(async () => { await api.demoPay(demo.order_id); await api.checkFee(bookingId); })} className={`${primary} text-sm`}>{t('Pretend to pay')}</button>
              <button type="button" disabled={busy} onClick={() => setDemo(null)} className={plain}>{t('Back')}</button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); void pay(); }} className="space-y-3">
            {askPhone && <Label text={t('Mobile number')}><input className={field} type="tel" inputMode="tel" autoComplete="tel" maxLength={20} required value={phone} onChange={(e) => setPhone(e.target.value)} /></Label>}
            <button type="submit" disabled={busy} className={primary}>{busy ? t('Please wait…') : t('Pay {amount} online', { amount: inr(fee.total) })}</button>
          </form>
        )}
      <ErrorText>{error}</ErrorText>
      <p className="text-slate-600">{t('This fee goes to BB Wheels. Pay the freight directly to the transporter.')}</p>
    </section>
  );
}
