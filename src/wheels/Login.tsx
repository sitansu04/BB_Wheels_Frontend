'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Package, Truck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth/AuthContext';
import GstFields from '@/components/GstFields';
import { useLanguage } from './i18n';
import { card, ErrorText, field, focus, Label, primary, useAction, useSecondsLeft } from './shared';

export type AppRole = 'industry' | 'vendor';
export const ROLES: Record<AppRole, { label: string; does: string; login: string }> = {
  industry: { label: 'Load owner', does: 'Post loads and see who books them.', login: 'Log in as load owner' },
  vendor: { label: 'Transporter', does: 'See open loads and book the tonnes you can carry.', login: 'Log in as transporter' },
};
const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';
const DEMO_LOGINS: Record<AppRole, [email: string, label: string][]> = {
  industry: [['buyer@demo.test', 'Demo load owner'], ['admin@demo.test', 'Demo admin']],
  vendor: [['supplier@demo.test', 'Demo transporter 1'], ['supplier4@demo.test', 'Demo transporter 2']],
};
/** The ten sample accounts of each kind: loader1@demo.test and so on. */
const DEMO_MORE: Record<AppRole, [name: string, label: string]> = { industry: ['loader', 'Load owner {number}'], vendor: ['transporter', 'Transporter {number}'] };
const DEMO_NUMBERS = Array.from({ length: 10 }, (_, i) => i + 1);

export function Login({ startAs = 'industry' }: { startAs?: AppRole }) {
  const { signIn } = useAuth();
  const { t } = useLanguage();
  const [role, setRole] = useState<AppRole>(startAs);
  const [byEmail, setByEmail] = useState(false);
  const useOtp = role === 'vendor' && !byEmail;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const fillDemo = (address: string) => { setByEmail(true); setEmail(address); setPassword(process.env.NEXT_PUBLIC_DEMO_PASSWORD ?? ''); setError(''); };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError('');
    // The account itself decides which screens open, whichever button was chosen here.
    try { await signIn(email, password); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  };
  return (
    <div className={`${card} space-y-4 text-slate-900 sm:p-6`}>
      <h2 className="text-xl font-bold">{t('Log in as')}</h2>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(ROLES) as AppRole[]).map((r) => (
          <button key={r} type="button" aria-pressed={role === r} onClick={() => { setRole(r); setEmail(''); setPassword(''); setError(''); }}
            className={`flex h-20 flex-col items-center justify-center gap-1.5 rounded-xl border text-base font-semibold transition-colors ${focus} ${role === r ? 'border-sky-600 bg-sky-50 text-sky-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
            {r === 'industry' ? <Package className="h-5 w-5" /> : <Truck className="h-5 w-5" />}
            {t(ROLES[r].label)}
          </button>
        ))}
      </div>
      <p className="text-sm text-slate-600">{t(ROLES[role].does)}</p>
      {role === 'vendor' && (
        <div className="grid grid-cols-2 rounded-xl bg-slate-200 p-1">
          {([[false, 'Mobile OTP'], [true, 'Email and password']] as const).map(([value, label]) => (
            <button key={label} type="button" aria-pressed={byEmail === value} onClick={() => { setByEmail(value); setError(''); }}
              className={`min-h-10 rounded-lg text-sm font-semibold ${focus} ${byEmail === value ? 'bg-white text-sky-700' : 'text-slate-600'}`}>{t(label)}</button>
          ))}
        </div>
      )}
      {useOtp ? <OtpLogin /> : (
        <form onSubmit={submit} className="space-y-4">
          <Label text={t('Email')}><input className={field} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Label>
          <Label text={t('Password')}><input className={field} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Label>
          <ErrorText>{error}</ErrorText>
          <button type="submit" disabled={busy} className={primary}>{busy ? t('Logging in…') : t(ROLES[role].login)}</button>
        </form>
      )}
      {DEMO && (
        <div className="flex flex-wrap gap-2">
          {DEMO_LOGINS[role].map(([address, label]) => (
            <button key={address} type="button" onClick={() => fillDemo(address)} className={`min-h-10 rounded-lg bg-slate-100 px-3 text-sm font-medium text-slate-700 hover:bg-slate-200 ${focus}`}>{t(`Fill in ${label.toLowerCase()}`)}</button>
          ))}
          <select aria-label={t('Fill in another demo account')} className={field} value={DEMO_NUMBERS.map((n) => `${DEMO_MORE[role][0]}${n}@demo.test`).includes(email) ? email : ''} onChange={(e) => e.target.value && fillDemo(e.target.value)}>
            <option value="">{t('Fill in another demo account')}</option>
            {DEMO_NUMBERS.map((n) => <option key={n} value={`${DEMO_MORE[role][0]}${n}@demo.test`}>{t(DEMO_MORE[role][1], { number: n })}</option>)}
          </select>
        </div>
      )}
      {!useOtp && <p className="text-center text-sm text-slate-600">{t('New here?')} <Link href={`/register?role=${role}`} className="font-semibold text-sky-700 underline">{t('Create an account')}</Link></p>}
    </div>
  );
}

const RESEND_SECONDS = 60; // The backend refuses a second code sooner than this.
/** Mobile number, then the code. A new number gets an account and is asked for its details next. */
function OtpLogin() {
  const { sendCode, signInWithCode } = useAuth();
  const { t } = useLanguage();
  const [mobile, setMobile] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [resendAt, setResendAt] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const wait = useSecondsLeft(resendAt);
  const send = async (phone: string) => {
    setBusy(true); setError('');
    try { await sendCode(phone); setSentTo(phone); setCode(''); setResendAt(Date.now() + RESEND_SECONDS * 1000); } catch (e) { setError(errorMessage(e)); }
    setBusy(false);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!sentTo) {
      const digits = mobile.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
      if (!/^[6-9]\d{9}$/.test(digits)) { setError('Enter a 10-digit Indian mobile number.'); return; }
      await send(`+91${digits}`);
      return;
    }
    setBusy(true); setError('');
    try { await signInWithCode(sentTo, code); } catch (err) { setError(errorMessage(err)); setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      {!sentTo ? (
        <Label text={t('Mobile number')}>
          <span className="flex items-center gap-2">
            <span className="text-base text-slate-700">+91</span>
            <input className={field} type="tel" autoComplete="tel-national" required value={mobile} onChange={(e) => setMobile(e.target.value)} />
          </span>
        </Label>
      ) : (
        <>
          <p className="text-sm text-slate-700">{t('Enter the 6-digit code sent to {phone}.', { phone: sentTo })}{' '}
            <button type="button" onClick={() => { setSentTo(''); setError(''); }} className={`min-h-11 font-semibold text-sky-700 underline ${focus}`}>{t('Change number')}</button>
          </p>
          <Label text={t('Code')}>
            <input className={`${field} text-lg tracking-[0.3em]`} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" title={t('6 digits')} maxLength={6} required autoFocus value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </Label>
          {DEMO && <p className="text-sm text-amber-900">{t('Demo: no SMS is sent. The code is 123456.')}</p>}
        </>
      )}
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy} className={primary}>{busy ? t('Please wait…') : sentTo ? t('Log in') : t('Send OTP')}</button>
      {sentTo ? (
        <button type="button" disabled={busy || wait > 0} onClick={() => send(sentTo)} className={`h-11 w-full rounded-xl text-sm font-semibold text-sky-700 disabled:text-slate-600 ${focus}`}>{wait > 0 ? t('Send a new code in {seconds} s', { seconds: wait }) : t('Send a new code')}</button>
      ) : <p className="text-sm text-slate-600">{t('New here? Log in the same way. We ask for your company details after that.')}</p>}
    </form>
  );
}

/** Asked once, after a first login by OTP. Documents follow on the verification page. */
export function TransporterDetails() {
  const { refresh } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [f, setF] = useState({ full_name: '', company_name: '', city: '', max_capacity_tonnes: '' });
  const [tax, setTax] = useState({ gstin: '', pan: '', state: '' });
  const { busy, error, run } = useAction();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => { await api.saveFirstDetails({ ...f, ...tax }); router.push('/verification'); await refresh(); });
  };
  const input = (key: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Label text={label}><input className={field} required maxLength={200} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></Label>
  );
  return (
    <form onSubmit={submit} className={`${card} mx-auto max-w-xl space-y-4`}>
      <div>
        <h2 className="text-xl font-bold text-slate-900">{t('Your details')}</h2>
        <p className="mt-1 text-sm text-slate-600">{t('We ask for this once. Next, you upload your GST certificate and PAN card.')}</p>
        <p className="mt-1 text-sm text-slate-600">{t('Already registered with an email? Log out and use your email and password.')}</p>
      </div>
      {input('full_name', t('Your name'), { autoComplete: 'name' })}
      {input('company_name', t('Company name, as on the GST certificate'), { autoComplete: 'organization' })}
      <GstFields value={tax} onChange={(change) => setTax((old) => ({ ...old, ...change }))} />
      {input('city', t('City'), { maxLength: 100 })}
      {input('max_capacity_tonnes', t('Maximum capacity you can carry at one time (tonnes)'), { type: 'number', inputMode: 'decimal', min: '0.01', step: '0.01' })}
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" required className="mt-0.5 h-5 w-5 shrink-0 accent-sky-600" />
        <span>{t('I agree to the')} <Link href="/terms" target="_blank" className="font-semibold text-sky-700 underline">{t('BB Wheels terms and conditions')}</Link></span>
      </label>
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy} className={primary}>{busy ? t('Saving…') : t('Save and continue')}</button>
    </form>
  );
}
