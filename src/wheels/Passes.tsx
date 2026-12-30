'use client';

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AlertTriangle, Camera } from 'lucide-react';
import { api, errorMessage, type FreightBooking, type FreightControl, type FreightLogLine, type FreightPass, type TripPayment, type TripProblem } from '@/lib/api';
import { DriverTracking } from './Drivers';
import { inr, useLanguage, type Translate } from './i18n';
import { danger, ErrorText, field, findTrucks, Fold, hasEnded, Label, NoAccount, openLater, plain, primary, secondary, StepLine, useAction } from './shared';

type Refresh = () => Promise<void>;
type Side = 'owner' | 'transporter';

/** Trucks, machines, trips and payments of this company. Kept current by the main screen. */
export const ControlContext = createContext<FreightControl | null>(null);
export const useControl = () => useContext(ControlContext);

const PASS_STEPS: FreightPass['status'][] = ['ISSUED', 'ENTERED', 'WEIGHED_EMPTY', 'ON_THE_WAY', 'DELIVERED'];
const PASS_STATUS: Record<FreightPass['status'], string> = {
  ISSUED: 'Pass issued', ENTERED: 'Entered', WEIGHED_EMPTY: 'Weighed empty', ON_THE_WAY: 'Loaded', DELIVERED: 'Delivered', CANCELLED: 'Cancelled',
};
const RESULT: Record<NonNullable<FreightPass['result']>, string> = { CLEAN: 'Approved', HOLD: 'On hold', RELEASED: 'Approved by people', REJECTED: 'Not paid' };
const PAYMENT_STATUS: Record<TripPayment['status'], string> = { WAITING: 'To be paid by {day}', SENT: 'Sent to the bank', PAID: 'Paid', FAILED: 'Transfer failed' };
const PAYEE: Record<TripPayment['payee_kind'], string> = { TRANSPORTER: 'Transporter', LOADER: 'Loading contractor', WORKER: 'Worker' };
const LOG: Record<string, string> = {
  PASS_ISSUED: 'Pass issued', PASS_CANCELLED: 'Pass cancelled', REFUSED: 'Refused', ENTERED: 'Entered', WEIGHED_EMPTY: 'Weighed empty', LOADED: 'Loaded', REWEIGHED: 'Weighed again',
  DELIVERED: 'Delivered', SAMPLE: 'Sample checked', LONG_STOP: 'Long stop', OFF_ROAD: 'Off the planned road', LOCK_OPENED: 'Lock opened', CLEAN: 'All records match', ON_HOLD: 'Put on hold',
  CHANGE_ASKED: 'Change asked', CHANGE_APPROVED: 'Change approved', CHANGE_DECLINED: 'Change declined', PAYMENT_WORKED_OUT: 'Payment worked out', PAID: 'Paid', PAYMENT_FAILED: 'Transfer failed',
};
const tone = (p: FreightPass) => (p.result === 'HOLD' ? 'bg-amber-100 text-amber-900' : p.status === 'CANCELLED' || p.result === 'REJECTED' ? 'bg-rose-50 text-rose-700' : p.result ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700');

export function Problems({ problems }: { problems: TripProblem[] }) {
  const { t } = useLanguage();
  return <ul className="list-disc space-y-1 pl-5">{problems.map((p) => <li key={p.code}>{t(p.text, p.params)}</li>)}</ul>;
}

/** All truck trips of one booking. Nobody types a status, a weight or a bill here. */
export function PassSection({ trip, side, refresh }: { trip: FreightBooking; side: Side; refresh: Refresh }) {
  const { t } = useLanguage();
  const control = useControl();
  const { busy, error, run } = useAction(refresh);
  const [all, setAll] = useState(false);
  if (!control || hasEnded(trip.status)) return null;
  const passes = control.passes.filter((p) => p.booking_id === trip.id && (all || p.status !== 'CANCELLED'));
  const total = control.totals.find((x) => x.booking_id === trip.id) ?? { trips: 0, open_trips: 0, on_hold: 0, used_tonnes: 0, delivered_tonnes: 0 };
  const left = Math.round((trip.tonnes - total.used_tonnes) * 1000) / 1000;
  const shown = all ? passes : passes.slice(0, 3);
  const canFinish = side === 'transporter' && total.trips > 0 && total.open_trips === 0 && total.on_hold === 0 && trip.status === 'ON_THE_WAY';
  return (
    <section className="mt-3 space-y-3 border-t border-slate-200 pt-3">
      <div>
        <h3 className="font-semibold text-slate-900">{t('Truck trips')}</h3>
        <p className="text-sm text-slate-600">{trip.status === 'DELIVERED' ? t('{tonnes} tonnes delivered', { tonnes: total.delivered_tonnes }) : t('{done} tonnes delivered and checked, {left} tonnes still without a pass', { done: total.delivered_tonnes, left: Math.max(0, left) })}</p>
        {total.on_hold > 0 && <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-amber-800"><AlertTriangle aria-hidden="true" className="h-4 w-4" />{t('Trips on hold: {count}', { count: total.on_hold })}</p>}
      </div>
      {side === 'transporter' && trip.status !== 'DELIVERED' && left > 0 && <IssuePass trip={trip} left={left} control={control} refresh={refresh} />}
      {!passes.length && side === 'owner' && <p className="text-sm text-slate-600">{t('The transporter has not issued a truck pass yet.')}</p>}
      <ul className="space-y-3">{shown.map((p) => <PassCard key={p.id} trip={trip} pass={p} side={side} rate={trip.rate_per_tonne} automatic={control.automatic_payouts} crews={control.crews} refresh={refresh} />)}</ul>
      {!all && passes.length > 3 && <button type="button" onClick={() => setAll(true)} className={`${plain} w-full`}>{t('Show all {count} trips', { count: passes.length })}</button>}
      {canFinish && (
        <div className="space-y-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
          <p>{t('Finish this booking when no more trucks will go. No new pass can be issued after that.')}</p>
          <button type="button" disabled={busy} onClick={() => run(() => api.finishBooking(trip.id))} className={`${secondary} w-full`}>{t('Finish booking')}</button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}

const LISTED = 50;
function IssuePass({ trip, left, control, refresh }: { trip: FreightBooking; left: number; control: FreightControl; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const onTrip = new Set(control.passes.filter((p) => ['ISSUED', 'ENTERED', 'WEIGHED_EMPTY', 'ON_THE_WAY'].includes(p.status)).map((p) => p.truck_number));
  const free = control.trucks.filter((k) => !onTrip.has(k.number));
  const [search, setSearch] = useState('');
  const found = findTrucks(free, search);
  const [picked, setPicked] = useState('');
  const [tonnes, setTonnes] = useState('');
  const truck = found.find((k) => k.id === picked) ?? found[0];
  if (!control.trucks.length) return <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t('Add your trucks under My trucks. Then you can issue a pass for each trip.')}</p>;
  if (!free.length) return <p className="text-sm text-slate-600">{t('All your trucks are on a trip. A truck can get a new pass after it delivers.')}</p>;
  const most = truck ? Math.min(left, truck.max_load_tonnes) : 0;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (truck && await run(() => api.issuePass(trip.id, truck.id, Number(tonnes || most)))) { setPicked(''); setTonnes(''); setSearch(''); }
  };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
      {free.length > LISTED && (
        <Label text={t('Find a truck by number or driver')}>
          <input className={field} type="search" autoComplete="off" value={search} onChange={(e) => { setSearch(e.target.value); setPicked(''); setTonnes(''); }} />
          <span role="status" className="mt-1 block text-sm font-normal text-slate-600">{!found.length ? t('No truck found.') : found.length > LISTED ? t('{count} trucks are free. The list shows the first {listed}.', { count: found.length.toLocaleString('en-IN'), listed: LISTED }) : t('Trucks found: {count}', { count: found.length })}</span>
        </Label>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Label text={t('Truck')}><select className={field} disabled={!truck} value={truck?.id ?? ''} onChange={(e) => { setPicked(e.target.value); setTonnes(''); }}>{found.slice(0, LISTED).map((k) => <option key={k.id} value={k.id}>{k.number} · {k.driver_name} · {t('{tonnes} t', { tonnes: k.max_load_tonnes })}</option>)}</select></Label>
        <Label text={t('Tonnes on this trip')}><input className={field} type="number" inputMode="decimal" min="0.01" max={most} step="0.01" required disabled={!truck} value={tonnes || (truck ? String(most) : '')} onChange={(e) => setTonnes(e.target.value)} /></Label>
      </div>
      <button type="submit" disabled={busy || !truck} className={primary}>{t(busy ? 'Please wait…' : 'Issue truck pass')}</button>
      <p className="text-sm text-slate-600">{t('One pass is for one truck and one trip.')}</p>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

function PassCard({ trip, pass: p, side, rate, automatic, crews, refresh }: { trip: FreightBooking; pass: FreightPass; side: Side; rate: number; automatic: boolean; crews: FreightControl['crews']; refresh: Refresh }) {
  const { t, time } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const moving = p.status !== 'DELIVERED' && p.status !== 'CANCELLED';
  const weights: [string, number | null][] = [['Empty truck', p.empty_tonnes], ['Loaded', p.loaded_tonnes], ['Second weighing', p.reweighed_tonnes], ['Delivered', p.delivered_tonnes]];
  const known = weights.filter((w): w is [string, number] => w[1] !== null);
  return (
    <li className="space-y-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
      <div className="flex items-start justify-between gap-3">
        <div><p className="text-base font-bold text-slate-900">{p.truck_number}</p><p>{p.driver_name} · {p.code}</p></div>
        <span className={`rounded-lg px-2.5 py-1 text-right font-semibold ${tone(p)}`}>{t(p.result ? RESULT[p.result] : PASS_STATUS[p.status])}</span>
      </div>
      {p.status !== 'CANCELLED' && <StepLine steps={PASS_STEPS.map((s) => t(PASS_STATUS[s]))} current={PASS_STEPS.indexOf(p.status)} />}
      {p.status === 'ISSUED' && <p>{t('For {tonnes} tonnes. The truck must enter before {time}.', { tonnes: p.planned_tonnes, time: time(p.expires_at) })}</p>}
      {p.reweigh_needed && p.reweighed_tonnes === null && moving && <p className="rounded-lg bg-amber-50 p-2 font-semibold text-amber-900">{t('Picked for a second weighing. Go back to the weighbridge before leaving.')}</p>}
      {known.length > 0 && <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">{known.map(([label, tonnes]) => <div key={label}><dt className="text-slate-600">{t(label)}</dt><dd className="font-semibold tabular-nums text-slate-900">{t('{tonnes} t', { tonnes })}</dd></div>)}</dl>}
      {(p.crew || p.samples.PICKUP || p.samples.DROPOFF) && (
        <p>
          {p.crew && t('Loaded by {name}.', { name: p.crew })}{' '}
          {p.samples.PICKUP && t('Sample at loading: moisture {moisture}%, ash {ash}%.', { ...p.samples.PICKUP })}{' '}
          {p.samples.DROPOFF && t('Sample at delivery: moisture {moisture}%, ash {ash}%.', { ...p.samples.DROPOFF })}
        </p>
      )}
      {p.gps && (moving || p.gps.long_stops > 0 || p.gps.diversions > 0 || p.gps.lock_opened) && (
        <p>
          {moving && <>{t('Last GPS position {time}.', { time: time(p.gps.at) })} <a href={`https://www.google.com/maps/search/?api=1&query=${p.gps.lat},${p.gps.lng}`} target="_blank" rel="noreferrer" className="font-semibold text-sky-700 underline">{t('Show on map')}</a></>}
          {p.gps.long_stops > 0 && <span className="block font-semibold text-amber-800">{t('Long stops: {count}', { count: p.gps.long_stops })}</span>}
          {p.gps.diversions > 0 && <span className="block font-semibold text-amber-800">{t('Left the planned road: {count}', { count: p.gps.diversions })}</span>}
          {p.gps.lock_opened && <span className="block font-semibold text-rose-700">{t('The lock was opened on the way')}</span>}
        </p>
      )}
      {moving && <DriverTracking trip={trip} pass={p} side={side} refresh={refresh} />}
      {p.status === 'DELIVERED' && !p.result && <p className="text-slate-600">{t('Waiting for the remaining records before the check.')}</p>}
      {p.result === 'HOLD' && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-950"><p className="mb-1 font-semibold">{t('Not paid until this is settled:')}</p><Problems problems={p.problems} /></div>}
      {p.payments.length > 0 && <TripPayments payments={p.payments} side={side} rate={rate} automatic={automatic} refresh={refresh} />}
      {p.result && !p.payments.length && (p.result === 'CLEAN' || p.result === 'RELEASED') && <p>{t('The payment is being worked out.')}</p>}
      <Correction pass={p} refresh={refresh} />
      {side === 'transporter' && ['ISSUED', 'ENTERED', 'WEIGHED_EMPTY'].includes(p.status) && <button type="button" disabled={busy} onClick={() => run(() => api.cancelPass(p.id))} className={`${danger} w-full`}>{t('Cancel this pass')}</button>}
      <ErrorText>{error}</ErrorText>
      {process.env.NEXT_PUBLIC_DEMO === '1' && p.status !== 'CANCELLED' && <PretendMachines pass={p} crews={crews} refresh={refresh} />}
      <Photos pass={p} />
      <Fold title={t('History')}><History passId={p.id} version={`${p.status}${p.result}${p.payments.map((x) => x.status)}${p.correction?.approvals}`} /></Fold>
    </li>
  );
}

function Photos({ pass }: { pass: FreightPass }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction();
  const kinds = ([['loaded', 'Photo at loading'], ['delivered', 'Photo at delivery']] as const).filter(([kind]) => pass.photos[kind]);
  if (!kinds.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {kinds.map(([kind, label]) => <button key={kind} type="button" disabled={busy} onClick={() => run(() => openLater(() => api.getPassPhoto(pass.id, kind)))} className={secondary}><Camera aria-hidden="true" className="h-4 w-4" /> {t(label)}</button>)}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function TripPayments({ payments, side, rate, automatic, refresh }: { payments: TripPayment[]; side: Side; rate: number; automatic: boolean; refresh: Refresh }) {
  const { t, day } = useLanguage();
  const control = useControl();
  const row = (label: string, amount: number, minus = false) => amount > 0 && <div className="flex justify-between gap-3"><dt>{label}</dt><dd className="tabular-nums">{minus && '− '}{inr(amount)}</dd></div>;
  return (
    <ul className="divide-y divide-slate-200 rounded-lg bg-slate-50 px-3">
      {payments.map((p) => {
        // A load owner cannot see whether the transporter has added its own account.
        const noAccount = automatic && p.status !== 'PAID' && (side === 'transporter' || p.payee_kind !== 'TRANSPORTER') && !control?.paid_to_bank.includes(p.payee_id);
        return (
          <li key={p.id} className="space-y-1 py-3">
            {p.payee_kind === 'TRANSPORTER' && (
              <dl className="space-y-1">
                {row(t('{tonnes} tonnes at ₹{rate}', { tonnes: p.tonnes, rate }), p.gross)}
                {row(t('Missing tonnes'), p.shortage, true)}{row(t('Late delivery'), p.penalty, true)}{row(t('Tax (TDS)'), p.tds, true)}{row(t('Advance already paid'), p.advance, true)}
              </dl>
            )}
            <p className="flex justify-between gap-3 text-base font-bold text-slate-900"><span>{p.payee_kind === 'TRANSPORTER' ? t(side === 'owner' ? 'To the transporter' : 'You receive') : `${p.payee_name} (${t(PAYEE[p.payee_kind])})`}</span><span className="tabular-nums">{inr(p.net)}</span></p>
            <p className={p.status === 'PAID' ? 'font-semibold text-emerald-700' : p.status === 'FAILED' ? 'font-semibold text-rose-700' : 'text-slate-600'}>
              {t(PAYMENT_STATUS[p.status], { day: day(p.due_on) })}{p.reference && ` · ${t('Bank reference')} ${p.reference}`}
            </p>
            {noAccount && <NoAccount />}
            {side === 'owner' && !automatic && p.status !== 'PAID' && <PayByBank payment={p} refresh={refresh} />}
          </li>
        );
      })}
    </ul>
  );
}

function PayByBank({ payment, refresh }: { payment: TripPayment; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [reference, setReference] = useState('');
  return (
    <form onSubmit={(e) => { e.preventDefault(); void run(() => api.markTripPaid(payment.id, reference)); }} className="space-y-2 pt-1">
      <Label text={t('Pay by bank transfer, then enter the bank reference (UTR)')}><input className={field} required maxLength={40} value={reference} onChange={(e) => setReference(e.target.value)} /></Label>
      <button type="submit" disabled={busy} className={`${secondary} w-full`}>{t('Mark as paid')}</button>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

/** A manual change: one side asks with a reason, the two others approve. */
function Correction({ pass: p, refresh }: { pass: FreightPass; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [asking, setAsking] = useState(false);
  const [f, setF] = useState({ action: 'RELEASE', delivered_tonnes: '', reason: '' });
  const possible = p.result === 'HOLD' || (!p.result && (p.status === 'ON_THE_WAY' || p.status === 'DELIVERED'));
  if (p.correction) {
    const c = p.correction;
    return (
      <div className="space-y-2 rounded-lg border border-sky-200 bg-sky-50 p-3">
        <CorrectionText correction={c} t={t} />
        {c.can_answer ? <Answer onAnswer={(answer) => run(() => api.answerCorrection(c.id, answer))} busy={busy} /> : <p>{t('Waiting for the others to answer.')}</p>}
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }
  if (!possible) return null;
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={p.result === 'HOLD' ? `${secondary} w-full` : `min-h-11 text-sm font-medium text-slate-600 underline`}>{t(p.result === 'HOLD' ? 'Ask for a manual change' : 'A machine did not work? Ask for a manual change')}</button>;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api.askCorrection(p.id, f))) setAsking(false);
  };
  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-sky-200 bg-sky-50 p-3">
      <Label text={t('What should happen?')}><select className={field} value={f.action} onChange={(e) => setF({ ...f, action: e.target.value })}><option value="RELEASE">{t('Pay this trip')}</option><option value="REJECT">{t('Do not pay this trip')}</option></select></Label>
      {f.action === 'RELEASE' && (
        <Label text={t(p.delivered_tonnes === null ? 'Correct delivered weight (tonnes)' : 'Correct delivered weight in tonnes (only if the machine was wrong)')}>
          <input className={field} type="number" inputMode="decimal" min="0.01" step="0.01" max={p.loaded_tonnes ?? undefined} required={p.delivered_tonnes === null} value={f.delivered_tonnes} onChange={(e) => setF({ ...f, delivered_tonnes: e.target.value })} />
        </Label>
      )}
      <Label text={t('Reason')}><textarea required minLength={10} maxLength={500} rows={3} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900" /></Label>
      <p>{t('The other company and BB Wheels must both approve. The request stays in the history for good.')}</p>
      <div className="grid grid-cols-2 gap-2"><button type="submit" disabled={busy} className={`${primary} text-sm`}>{t('Send request')}</button><button type="button" onClick={() => setAsking(false)} className={plain}>{t('Back')}</button></div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
export function CorrectionText({ correction: c, t }: { correction: NonNullable<FreightPass['correction']>; t: Translate }): ReactNode {
  return (
    <div className="space-y-1">
      <p className="font-semibold text-slate-900">{t(c.action === 'RELEASE' ? '{name} asks to pay this trip' : '{name} asks not to pay this trip', { name: c.asked_name })}</p>
      {c.delivered_tonnes !== null && <p>{t('Delivered weight to use: {tonnes} tonnes', { tonnes: c.delivered_tonnes })}</p>}
      <p>{t('Reason')}: {c.reason}</p>
      <p>{t('{count} of 2 approvals', { count: c.approvals })}</p>
    </div>
  );
}
export function Answer({ onAnswer, busy }: { onAnswer: (answer: 'approve' | 'decline') => void; busy: boolean }) {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-2 gap-2">
      <button type="button" disabled={busy} onClick={() => onAnswer('approve')} className={`${primary} text-sm`}>{t('Approve')}</button>
      <button type="button" disabled={busy} onClick={() => onAnswer('decline')} className={danger}>{t('Decline')}</button>
    </div>
  );
}

/** Loaded when opened, and again when the trip changes. */
function History({ passId, version }: { passId: string; version: string }) {
  const { t, time } = useLanguage();
  const [lines, setLines] = useState<FreightLogLine[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let stopped = false;
    api.getPassLog(passId).then((all) => { if (!stopped) { setLines(all); setError(''); } }, (e) => { if (!stopped) setError(errorMessage(e)); });
    return () => { stopped = true; };
  }, [passId, version]);
  const about = ({ details: d }: FreightLogLine) => {
    const parts: string[] = [];
    if (typeof d.tonnes === 'number') parts.push(t('{tonnes} t', { tonnes: d.tonnes }));
    if (typeof d.reason === 'string') parts.push(t(d.reason));
    if (typeof d.minutes === 'number') parts.push(t('{minutes} minutes', { minutes: d.minutes }));
    if (typeof d.km === 'number') parts.push(t('{km} km', { km: d.km }));
    if (typeof d.to === 'string' && typeof d.amount === 'number') parts.push(`${d.to}, ${inr(d.amount)}`);
    return parts.join(' · ');
  };
  return (
    <div className="space-y-2">
      {!lines && !error && <p>{t('Loading…')}</p>}
      <ol className="space-y-2 border-l-2 border-slate-200 pl-3">
        {lines?.map((l, i) => <li key={i}><p className="font-semibold text-slate-900">{t(LOG[l.action] ?? l.action)}{about(l) && <span className="font-normal text-slate-700">: {about(l)}</span>}</p><p className="text-slate-600">{l.actor}, {time(l.at)}</p></li>)}
      </ol>
      <p className="text-slate-600">{t('Nobody can change or remove these lines.')}</p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

const PROBLEMS = [['wrong_truck', 'Wrong number plate'], ['stop', 'Long stop'], ['lock', 'Open the lock'], ['short', 'Deliver with 6% missing']] as const;
/** Demo only. Real gates, weighbridges, labs and GPS units send these records by themselves. */
function PretendMachines({ pass: p, crews, refresh }: { pass: FreightPass; crews: FreightControl['crews']; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [crew, setCrew] = useState('');
  const send = (action: string) => run(() => api.demoMachine(p.id, action, crew));
  const next = p.status === 'ISSUED' ? 'Truck arrives at the gate' : p.status === 'ENTERED' ? 'Weigh the empty truck' : p.status === 'WEIGHED_EMPTY' ? 'Load and weigh the truck'
    : p.status === 'ON_THE_WAY' ? (p.reweigh_needed && p.reweighed_tonnes === null ? 'Weigh it a second time' : p.gps ? 'Arrive and weigh at delivery' : 'Send a GPS position')
    : !p.result ? 'Send the next sample result' : p.payments.some((x) => x.status === 'WAITING') ? 'Jump to the payment day' : null;
  const problems = PROBLEMS.filter(([a]) => (a === 'wrong_truck' ? p.status === 'ISSUED' : p.status === 'ON_THE_WAY'));
  if (!next) return null;
  return (
    <div className="space-y-2 rounded-lg border border-dashed border-slate-400 p-3">
      <p className="font-semibold text-slate-900">{t('Demo: pretend machines')}</p>
      {p.status === 'WEIGHED_EMPTY' && crews.length > 1 && <Label text={t('Loaded by')}><select className={field} value={crew} onChange={(e) => setCrew(e.target.value)}>{crews.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Label>}
      <button type="button" disabled={busy} onClick={() => send(next === 'Jump to the payment day' ? 'pay_day' : 'next')} className={`${secondary} w-full`}>{t(next)}</button>
      {problems.length > 0 && <div className="flex flex-wrap gap-2">{problems.map(([action, label]) => <button key={action} type="button" disabled={busy} onClick={() => send(action)} className={plain}>{t(label)}</button>)}</div>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}
