'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, BadgeCheck, ChevronDown, ClipboardList, LogIn, MapPin, Package, Pause, Scale, Search, Truck, UserPlus, Users, Wallet } from 'lucide-react';
import { api, type FreightLoad, type HomeInfo } from '@/lib/api';
import { DialogBackdrop, DialogClose, DialogPopup, DialogPortal, DialogRoot } from '@/components/ui';
import { HomeScene } from './HomeScene';
import { languageNames, setLanguage, useLanguage, type Language } from './i18n';
import { LoadCard } from './Loads';
import { Login, type AppRole } from './Login';
import { focus, secondary, STATUS, StepLine, STEPS } from './shared';

const wide = 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8';
const title = 'text-3xl font-bold tracking-tight sm:text-4xl';
const big = `inline-flex min-h-13 items-center justify-center gap-2 rounded-xl px-6 text-base font-semibold ${focus}`;
type Icon = typeof Package;
type Step = [icon: Icon, title: string, text: string];

const OWNER_STEPS: Step[] = [
  [ClipboardList, 'Post your load', 'Set the pickup, the delivery, the tonnes and your price per tonne.'],
  [Users, 'Transporters share it', 'Each one books the tonnes they can carry, until nothing is left.'],
  [Scale, 'Follow and confirm', 'See every step of each trip, then confirm the delivered weight.'],
];
const TRANSPORTER_STEPS: Step[] = [
  [Search, 'Find a load', 'Search by place or material, with road distances for trucks.'],
  [Truck, 'Book what you can carry', 'Take the whole load or only a part. You see the price before you book.'],
  [Wallet, 'Deliver and get paid', 'Send the signed receipt and the weight. The load owner pays you directly.'],
];
const CHECKS: Step[] = [
  [BadgeCheck, 'Checked companies', 'The GSTIN and PAN must match, and the GST registration must be active, before a company can post or book.'],
  [Scale, 'Weights from machines', 'With truck passes, the weighbridge sends the weight itself. Nobody can type it in.'],
  [Pause, 'A mismatch waits', 'If the weights or times do not match, the payment stays on hold until both sides settle it.'],
];
const QUESTIONS: [question: string, answer: string][] = [
  ['Who can join?', 'Any business registered for GST in India. You need your GSTIN and company PAN.'],
  ['Must one transporter carry the whole load?', 'No. Each transporter books only the tonnes they can carry. The rest stays open for others.'],
  ['Does BB Wheels handle the freight payment?', 'No. The load owner pays the transporter directly. BB Wheels collects only its own fee.'],
  ['Can a transporter cancel a booking?', 'Yes, in the first 5 minutes, or until 2 days before the load is ready. It is not possible after pickup.'],
  ['Who sees the exact address?', 'Only the load owner and the transporters who booked. Everyone else sees the town.'],
];

function Steps({ icon: Heading, heading, steps, role, cta }: { icon: Icon; heading: string; steps: Step[]; role: AppRole; cta: string }) {
  const { t } = useLanguage();
  return (
    <div className="flex flex-col">
      <h3 className="flex items-center gap-2.5 text-xl font-bold text-slate-900"><Heading aria-hidden="true" className="h-6 w-6 text-sky-600" /> {t(heading)}</h3>
      <ol className="mt-6 flex-1">
        {steps.map(([StepIcon, name, text], i) => (
          <li key={name} className="relative flex gap-4 pb-7 last:pb-0">
            {i < steps.length - 1 && <span className="absolute bottom-1 left-5 top-11 w-px bg-sky-200" aria-hidden="true" />}
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-600 text-white"><StepIcon aria-hidden="true" className="h-5 w-5" /></span>
            <div><h4 className="font-semibold text-slate-900">{t(name)}</h4><p className="mt-1 text-[15px] leading-relaxed text-slate-600">{t(text)}</p></div>
          </li>
        ))}
      </ol>
      <Link href={`/register?role=${role}`} className={`mt-6 inline-flex min-h-11 items-center gap-1.5 self-start font-semibold text-sky-700 hover:text-sky-900 ${focus}`}>{t(cta)} <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
    </div>
  );
}

/** The home page for visitors who are not logged in. */
export default function Home() {
  const { language, t } = useLanguage();
  const [login, setLogin] = useState<AppRole | null>(null);
  const [info, setInfo] = useState<HomeInfo | null>(null);
  useEffect(() => {
    // Without the list, the page simply leaves that section out.
    api.getHome().then(setInfo).catch(console.warn);
    if (new URLSearchParams(window.location.search).has('login')) setLogin('industry');
  }, []);
  const loads = info?.loads ?? [], fee = info?.fee_per_tonne ?? 20;
  const parts: [string, string][] = [['#how', 'How it works'], ...(loads.length ? [['#loads', 'Open loads'] as [string, string]] : []), ['#fee', 'Fee'], ['#questions', 'Questions']];
  return (
    <div lang={language}>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className={`${wide} flex min-h-16 items-center justify-between gap-3`}>
          <Link href="/" className={`flex items-center gap-2.5 ${focus}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" width={38} height={38} />
            <span className="whitespace-nowrap text-lg font-bold leading-tight text-slate-900">BB Wheels</span>
          </Link>
          <nav aria-label={t('On this page')} className="hidden gap-1 lg:flex">
            {parts.map(([href, name]) => <a key={href} href={href} className={`rounded-lg px-3 py-2.5 text-[15px] font-medium text-slate-700 hover:bg-slate-100 hover:text-sky-700 ${focus}`}>{t(name)}</a>)}
          </nav>
          <div className="flex items-center gap-2">
            <select aria-label={t('Language')} value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={`min-h-11 rounded-xl border border-slate-300 bg-white px-2 text-sm font-semibold text-slate-700 ${focus}`}>
              {languageNames.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
            </select>
            <button type="button" onClick={() => setLogin('industry')} className={`min-h-11 whitespace-nowrap rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white hover:bg-sky-700 ${focus}`}>{t('Log in')}</button>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden bg-slate-900 text-white">
        <div className={`${wide} relative z-10 pt-12 lg:min-h-160 lg:pt-20 xl:min-h-172`}>
          <div className="max-w-xl">
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-6xl">{t('One big load. Many transporters.').split(/(?<=[.।]) /).map((line) => <span key={line} className="block">{line} </span>)}</h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-sky-100">{t('Post a load of any size. Each transporter books the tonnes they can carry, until nothing is left.')}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={() => setLogin('industry')} className={`${big} bg-white text-sky-700 hover:bg-sky-100`}><Package aria-hidden="true" className="h-5 w-5" /> {t('Post a load')}</button>
              <button type="button" onClick={() => setLogin('vendor')} className={`${big} border border-white/50 bg-slate-900/60 text-white hover:bg-white/10`}><Truck aria-hidden="true" className="h-5 w-5" /> {t('Find loads')}</button>
            </div>
          </div>
        </div>
        <HomeScene />
      </section>

      <section id="how" className="scroll-mt-16 bg-white">
        <div className={`${wide} py-16 lg:py-20`}>
          <h2 className={`${title} text-slate-900`}>{t('How BB Wheels works')}</h2>
          <div className="mt-10 grid gap-12 lg:grid-cols-2">
            <Steps icon={Package} heading="For load owners" steps={OWNER_STEPS} role="industry" cta="Register as a load owner" />
            <Steps icon={Truck} heading="For transporters" steps={TRANSPORTER_STEPS} role="vendor" cta="Register as a transporter" />
          </div>
          <div className="mt-14 grid items-center gap-8 rounded-2xl bg-slate-100 p-5 sm:p-8 lg:grid-cols-[1fr_1.6fr]">
            <div>
              <h3 className="text-xl font-bold text-slate-900">{t('Both sides see the same trip')}</h3>
              <p className="mt-2 text-slate-600">{t('Every step has its time. The driver can share a live location until delivery.')}</p>
            </div>
            <div className="rounded-xl bg-white p-4 sm:p-6">
              <p className="mb-5 flex flex-wrap items-center gap-x-2 text-sm text-slate-600"><MapPin aria-hidden="true" className="h-4 w-4 text-sky-600" /><strong className="text-base text-slate-900">Paradip</strong> <ArrowRight aria-label={t('to')} className="h-4 w-4" /> <strong className="text-base text-slate-900">Jajpur</strong> <span>{t('Example')}</span></p>
              <StepLine steps={STEPS.map((s) => t(STATUS[s]))} current={3} />
            </div>
          </div>
        </div>
      </section>

      {loads.length > 0 && (
        <section id="loads" className="scroll-mt-16">
          <div className={`${wide} py-16 lg:py-20`}>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div><h2 className={`${title} text-slate-900`}>{t('Open loads')}</h2><p className="mt-3 text-slate-600">{t('{count} loads are open for booking now.', { count: info!.open_loads })}</p></div>
              <button type="button" onClick={() => setLogin('vendor')} className={`inline-flex min-h-11 items-center gap-1.5 font-semibold text-sky-700 hover:text-sky-900 ${focus}`}>{t('Log in to see all')} <ArrowRight aria-hidden="true" className="h-4 w-4" /></button>
            </div>
            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {loads.map((l) => (
                <LoadCard key={l.id} load={{ ...l, trip_rules: l.uses_passes ? {} : null } as unknown as FreightLoad}>
                  <button type="button" onClick={() => setLogin('vendor')} className={`${secondary} mt-4 min-h-11 w-full`}>{t('Log in to book')}</button>
                </LoadCard>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="bg-slate-900 text-white">
        <div className={`${wide} grid gap-10 py-16 lg:grid-cols-[1fr_1.7fr] lg:py-20`}>
          <div><h2 className={title}>{t('No verified trip, no payment')}</h2><p className="mt-4 leading-relaxed text-sky-200">{t('The payment follows the records of the trip, not a typed bill.')}</p></div>
          <ul className="grid gap-8 sm:grid-cols-3">
            {CHECKS.map(([CheckIcon, name, text]) => (
              <li key={name} className="border-t-2 border-sky-400 pt-5"><CheckIcon aria-hidden="true" className="h-7 w-7 text-sky-300" /><h3 className="mt-4 text-lg font-semibold">{t(name)}</h3><p className="mt-2 text-[15px] leading-relaxed text-sky-200">{t(text)}</p></li>
            ))}
          </ul>
        </div>
      </section>

      <section id="fee" className="scroll-mt-16 bg-white">
        <div className={`${wide} py-16 lg:py-20`}>
          <h2 className={`${title} text-slate-900`}>{t('One simple fee')}</h2>
          <dl className="mt-8 grid divide-y divide-slate-200 border-y border-slate-200 md:grid-cols-2 md:divide-x md:divide-y-0">
            <Price who={t('Load owners')} price={`₹${fee}`} unit={t('for each delivered tonne')}>{t('Plus 18% GST. You pay it online after you confirm the delivery.')}</Price>
            <Price who={t('Transporters')} price={t('Free')} unit={t('to register and book')}>{t('BB Wheels takes nothing from your freight. The load owner pays you directly.')}</Price>
          </dl>
        </div>
      </section>

      <section id="questions" className="scroll-mt-16">
        <div className={`${wide} grid gap-8 py-16 lg:grid-cols-[1fr_1.7fr] lg:py-20`}>
          <h2 className={`${title} text-slate-900`}>{t('Common questions')}</h2>
          <div className="divide-y divide-slate-200 border-y border-slate-200">
            {QUESTIONS.map(([question, answer]) => (
              <details key={question} className="group">
                <summary className={`flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold text-slate-900 [&::-webkit-details-marker]:hidden ${focus}`}>{t(question)}<ChevronDown aria-hidden="true" className="h-5 w-5 shrink-0 text-sky-600 transition-transform group-open:rotate-180" /></summary>
                <p className="max-w-2xl pb-6 leading-relaxed text-slate-600">{t(answer)}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-sky-600 text-white">
        <div className={`${wide} flex flex-col gap-6 py-12 md:flex-row md:items-center md:justify-between`}>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('Have a load to move, or trucks to fill?')}</h2>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link href="/register" className={`${big} bg-white text-sky-700 hover:bg-sky-100`}><UserPlus aria-hidden="true" className="h-5 w-5" /> {t('Create an account')}</Link>
            <button type="button" onClick={() => setLogin('industry')} className={`${big} border border-white/60 text-white hover:bg-white/10`}><LogIn aria-hidden="true" className="h-5 w-5" /> {t('Log in')}</button>
          </div>
        </div>
      </section>

      <DialogRoot open={login !== null} onOpenChange={(open) => !open && setLogin(null)}>
        <DialogPortal>
          <DialogBackdrop />
          <DialogPopup aria-label={t('Log in')} lang={language} className="max-h-[92dvh] max-w-md overflow-y-auto border-0 p-0">
            <DialogClose aria-label={t('Close')} className="absolute right-2 top-2 z-10 flex h-11 w-11 items-center justify-center" />
            {login && <Login key={login} startAs={login} />}
          </DialogPopup>
        </DialogPortal>
      </DialogRoot>
    </div>
  );
}

function Price({ who, price, unit, children }: { who: string; price: string; unit: string; children: ReactNode }) {
  return (
    <div className="py-7 md:px-8 md:first:pl-0">
      <dt className="text-[15px] font-semibold text-slate-600">{who}</dt>
      <dd><p className="mt-2 text-slate-600"><span className="text-4xl font-bold tracking-tight text-sky-600">{price}</span> {unit}</p><p className="mt-3 text-[15px] leading-relaxed text-slate-600">{children}</p></dd>
    </div>
  );
}
