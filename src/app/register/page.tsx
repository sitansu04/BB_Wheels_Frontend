'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { 
  Building2, 
  Store, 
  ArrowRight,
  AlertCircle
} from 'lucide-react';
import GstFields from '@/components/GstFields';
import { PageHeader } from '@/components/PageHeader';
import { Button, Input, UiSelect } from '@/components/ui';
import { errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth/AuthContext';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { register } = useAuth();
  const initialRole = searchParams.get('role') === 'vendor' ? 'vendor' : 'industry';

  const [role, setRole] = useState<'industry' | 'vendor'>(initialRole);
  const [capacity, setCapacity] = useState('');
  const isTransporter = role === 'vendor';

  // Form Fields
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [tax, setTax] = useState({ gstin: '', pan: '', state: '' });
  const [city, setCity] = useState('');
  const [category, setCategory] = useState('Steel & Metal');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRegister = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      await register({
        role, company_name: companyName, full_name: contactName, email, password, phone, ...tax, city,
        business_category: isTransporter ? 'Logistics' : category, ...(isTransporter && { max_capacity_tonnes: capacity }),
      });
      router.push('/verification');
    } catch (error) {
      setFormError(errorMessage(error));
      window.scrollTo({ top: 0 });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      
      {/* Header */}
      <div className="text-center max-w-2xl mx-auto mb-8">
        <span className="text-xs font-mono uppercase tracking-wider text-sky-700 bg-sky-50 px-3 py-1 rounded-full border border-sky-200 font-semibold inline-block">
          Create an account
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-3">
          Register for BB Wheels
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-2">
          Choose your account type and enter your company details. Next, you upload your GST certificate and PAN card for verification.
        </p>
      </div>

      {/* Role Selection Switcher */}
      <div className="grid grid-cols-2 gap-4 max-w-lg mx-auto mb-8">
        <button
          type="button"
          onClick={() => setRole('industry')}
          className={`p-4 rounded-xl border text-center transition-all ${
            role === 'industry'
              ? 'bg-sky-50/80 border-sky-500 shadow-sm ring-1 ring-sky-500/30'
              : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
          }`}
        >
          <Building2 className={`w-6 h-6 mx-auto mb-2 ${role === 'industry' ? 'text-sky-600' : 'text-slate-400'}`} />
          <div className={`font-bold text-sm ${role === 'industry' ? 'text-slate-900' : 'text-slate-600'}`}>
            Load owner
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Post loads for transporters to book
          </p>
        </button>

        <button
          type="button"
          onClick={() => setRole('vendor')}
          className={`p-4 rounded-xl border text-center transition-all ${
            role === 'vendor'
              ? 'bg-sky-50/80 border-sky-500 shadow-sm ring-1 ring-sky-500/30'
              : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'
          }`}
        >
          <Store className={`w-6 h-6 mx-auto mb-2 ${role === 'vendor' ? 'text-sky-600' : 'text-slate-400'}`} />
          <div className={`font-bold text-sm ${role === 'vendor' ? 'text-slate-900' : 'text-slate-600'}`}>
            Transporter
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Book the tonnes you can carry
          </p>
        </button>
      </div>

      {/* Form Container */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
        
        {formError && (
          <div className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
            <div>
              {formError}
            </div>
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-6">
          {/* Business details */}
          <div>
            <div className="text-xs font-mono font-bold text-sky-700 uppercase tracking-wider mb-4 pb-2 border-b border-slate-200">
              Company and contact details
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company name, as on the GST certificate *
                </label>
                <Input
                  name="company_name"
                  type="text"
                  required
                  placeholder="Registered company name"
                  value={companyName}
                  onChange={e => setCompanyName(e.target.value)}
                  className="py-2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact person *
                </label>
                <Input
                  name="full_name"
                  type="text"
                  required
                  placeholder="Full name"
                  value={contactName}
                  onChange={e => setContactName(e.target.value)}
                  className="py-2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email *
                </label>
                <Input
                  name="email"
                  type="email"
                  required
                  placeholder="name@company.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="py-2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password (at least 8 characters) *
                </label>
                <Input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="Choose a password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="py-2.5"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile number *
                </label>
                <Input
                  name="phone"
                  type="tel"
                  required
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="py-2.5"
                />
              </div>

              <GstFields value={tax} onChange={(change) => setTax((t) => ({ ...t, ...change }))} />

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  City *
                </label>
                <Input
                  name="city"
                  type="text"
                  required
                  placeholder="e.g. Kolkata / Jamshedpur"
                  value={city}
                  onChange={e => setCity(e.target.value)}
                  className="py-2.5"
                />
              </div>

              {!isTransporter && (
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1">Main business category *</span>
                  <UiSelect
                    value={category}
                    onValueChange={setCategory}
                    options={['Steel & Metal', 'Construction', 'Electrical', 'Textile', 'Packaging', 'Tiles & Granite', 'Biomass & Energy', 'Logistics']}
                    triggerClassName="py-2.5"
                  />
                </div>
              )}

              {isTransporter && (
                <div>
                  <label htmlFor="max_capacity" className="block text-xs font-semibold text-slate-700 mb-1">
                    Maximum capacity you can carry at one time (tonnes) *
                  </label>
                  <Input
                    id="max_capacity"
                    name="max_capacity_tonnes"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.01"
                    required
                    placeholder="e.g. 300000"
                    value={capacity}
                    onChange={e => setCapacity(e.target.value)}
                    className="py-2.5"
                  />
                  <p className="mt-1 text-xs text-slate-500">Add up all your trucks. You can change this later.</p>
                </div>
              )}

            </div>
          </div>

          {/* Terms */}
          <div className="pt-2">
            <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={acceptedTerms}
                onChange={e => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>
                I agree to the <Link href="/terms" target="_blank" className="text-sky-600 font-semibold underline">BB Wheels terms</Link>.
              </span>
            </label>
          </div>

          {/* Submit Action */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
            <Link href="/" className="text-xs text-slate-500 hover:text-slate-800">
              ← Back to login
            </Link>
            <Button
              type="submit"
              disabled={isSubmitting}
              variant={role === 'industry' ? 'primary' : 'sky'}
              size="lg"
              className={role === 'industry' ? 'bg-sky-600 hover:bg-sky-700 shadow-sky-600/20' : ''}
            >
              {isSubmitting ? 'Creating account...' : 'Create account'}
              <ArrowRight className="w-4 h-4 ml-1" />
            </Button>
          </div>

        </form>

      </div>

    </div>
  );
}

export default function RegisterPage() {
  return (
    <>
    <PageHeader />
    <Suspense fallback={
      <div className="min-h-[50vh] flex items-center justify-center text-xs text-slate-500">
        Loading…
      </div>
    }>
      <RegisterForm />
    </Suspense>
    </>
  );
}
