'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { FileText, Navigation, Star } from 'lucide-react';
import { api, type FreightBoard, type FreightBooking, type FreightDocumentKind, type FreightOffer, type FreightRoad, type FreightRoute } from '@/lib/api';
import { directionsUrl, type Point } from './places';
import { DriverTracking } from './Drivers';
import { FeeBox } from './Fee';
import LoadMap, { type MapPin } from './LoadMap';
import { inr, useLanguage } from './i18n';
import { PassSection } from './Passes';
import {
  Call, card, danger, DROP_COLOR, dropPoint, ErrorText, field, FILE_TYPES, focus, Fold, hasEnded, Label, ME_COLOR, PICKUP_COLOR, pickupPoint, plain, openLater, primary,
  RatingBadge, Route, secondary, shrinkPhoto, STATUS, StepLine, STEPS, today, useAction, useSecondsLeft,
} from './shared';

type Refresh = () => Promise<void>;
type Side = 'owner' | 'transporter';

/** The five steps of a trip, seen by both the load owner and the transporter. */
export function Progress({ trip }: { trip: FreightBooking }) {
  const { t, time } = useLanguage();
  const since = trip.status === 'BOOKED' ? trip.created_at : trip.status_times[trip.status];
  const current = STEPS.indexOf(trip.status);
  const done = trip.status === 'DELIVERED';
  return (
    <div className="py-1">
      {current >= 0 && <StepLine steps={STEPS.map((step) => t(STATUS[step]))} current={current} />}
      <p className="mt-2 text-sm text-slate-600"><strong className={done ? 'text-emerald-700' : hasEnded(trip.status) ? 'text-rose-700' : 'text-slate-900'}>{t(STATUS[trip.status])}</strong>{since && `, ${time(since)}`}</p>
    </div>
  );
}

/** Map, addresses and directions for one route. Before booking (`exact` false) the server sends only the area. */
export function RouteDetails({ loadId, route: r, me = null, exact = true }: { loadId: string; route: FreightRoute; me?: Point | null; exact?: boolean }) {
  const { t } = useLanguage();
  const [road, setRoad] = useState<FreightRoad | null>(null);
  useEffect(() => {
    let stopped = false;
    api.getLoadRoad(loadId).catch(() => ({ km: null, minutes: null, path: null })).then((next) => { if (!stopped) setRoad(next); });
    return () => { stopped = true; };
  }, [loadId]);
  const from = pickupPoint(r), to = dropPoint(r);
  const pins: MapPin[] = [];
  if (from) pins.push({ at: from, label: t(exact ? 'Pickup' : 'Pickup area'), color: PICKUP_COLOR });
  if (to) pins.push({ at: to, label: t(exact ? 'Deliver here' : 'Delivery area'), color: DROP_COLOR });
  if (me) pins.push({ at: me, label: t('You'), color: ME_COLOR });
  const minutes = road?.minutes ?? 0;
  return (
    <div className="space-y-4">
      {from && to && <LoadMap pins={pins} path={road?.path} maxZoom={exact ? 13 : 9} label={t('Map from {pickup} to {dropoff}', { pickup: r.pickup, dropoff: r.dropoff })} />}
      {from && to && (
        <p className="text-slate-900">
          {!road ? t('Finding the truck route…') : road.km === null ? t('The road distance is not available right now.')
            : <><strong className="text-lg">{t('{km} km by road', { km: Math.round(road.km) })}</strong>, {t('about {hours} h {minutes} min driving by truck', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })}</>}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {([['Pickup from', r.pickup, r.pickup_address, from, 'Directions to pickup', undefined], ['Deliver to', r.dropoff, r.dropoff_address, to, 'Directions to delivery', from ?? undefined]] as const).map(([title, place, address, spot, action, start]) => (
          <div key={title}>
            <h3 className="text-sm text-slate-600">{t(title)}</h3>
            <p className="font-semibold text-slate-900">{address ?? place}</p>
            {address && <p className="text-sm text-slate-600">{place}</p>}
            {exact && spot && <a href={directionsUrl(spot, start)} target="_blank" rel="noreferrer" className={`${secondary} mt-2`}><Navigation className="h-4 w-4" /> {t(action)}</a>}
          </div>
        ))}
      </div>
      {!exact && <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">{t('The map shows the area only. You get the full address, exact pin and truck route after you book.')}</p>}
      {exact && from && to && <p className="text-sm text-slate-600">{t('Directions open in Google Maps, which plans for cars. Check height and weight limits for your truck.')}</p>}
      {(!from || !to) && <p className="text-sm text-slate-600">{t('The exact spot was not marked for this load. Check it with the load owner.')}</p>}
    </div>
  );
}

const openDocument = (tripId: string, kind: FreightDocumentKind) => openLater(() => api.getTripDocument(tripId, kind));

const DOCUMENTS: Record<FreightDocumentKind, string> = { lorry_receipt: 'Lorry receipt (LR)', eway_bill: 'E-way bill', invoice: 'Invoice', receipt: 'Signed delivery receipt' };
function Documents({ trip, refresh }: { trip: FreightBooking; refresh: Refresh }) {
  const { t, day } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  return (
    <div className="space-y-1">
      <ul className="divide-y divide-slate-100">
        {(Object.keys(DOCUMENTS) as FreightDocumentKind[]).map((kind) => {
          const doc = trip.documents.find((d) => d.kind === kind);
          const canAdd = kind !== 'receipt' && !hasEnded(trip.status) && (!doc || doc.mine);
          return (
            <li key={kind} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
              <FileText aria-hidden="true" className={`h-5 w-5 shrink-0 ${doc ? 'text-emerald-700' : 'text-slate-400'}`} />
              <span className="min-w-32 flex-1">
                <span className="block font-medium text-slate-900">{t(DOCUMENTS[kind])}</span>
                <span className="block text-slate-600">{doc ? t(doc.mine ? 'Added by you, {day}' : 'Added by the other company, {day}', { day: day(doc.uploaded_at.slice(0, 10)) }) : t(kind === 'receipt' ? 'Added at delivery' : 'Not added yet')}</span>
              </span>
              {doc && <button type="button" disabled={busy} onClick={() => run(() => openDocument(trip.id, kind))} className={secondary}>{t('Open')}</button>}
              {canAdd && (
                <label className={`${plain} cursor-pointer focus-within:ring-2 focus-within:ring-sky-500 ${busy ? 'opacity-50' : ''}`}>
                  {t(doc ? 'Replace' : 'Add')}<span className="sr-only"> {t(DOCUMENTS[kind])}</span>
                  <input type="file" accept={FILE_TYPES} disabled={busy} className="sr-only" onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void run(async () => api.uploadTripDocument(trip.id, kind, await shrinkPhoto(file)));
                  }} />
                </label>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-slate-600">{t('PDF, JPG or PNG. Both companies can see these.')}</p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function Payments({ trip, side, refresh }: { trip: FreightBooking; side: Side; refresh: Refresh }) {
  const { t, day } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [f, setF] = useState({ amount: '', paid_on: today(), reference: '' });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api.recordPayment(trip.id, f))) setF({ amount: '', paid_on: today(), reference: '' });
  };
  const line = (label: string, amount: number, strong = false) => (
    <div className={`flex justify-between gap-3 ${strong ? 'border-t border-slate-200 pt-2 text-base font-bold text-slate-900' : 'text-slate-700'}`}><dt>{label}</dt><dd className="tabular-nums">{inr(amount)}</dd></div>
  );
  return (
    <div className="space-y-3 text-sm">
      <dl className="space-y-1.5">
        {line(t('{tonnes} tonnes at ₹{rate}', { tonnes: trip.delivered_tonnes ?? trip.tonnes, rate: trip.rate_per_tonne }), trip.amount_due)}
        {line(t('Paid so far'), trip.paid)}
        {line(t(trip.balance < 0 ? 'To give back to the load owner' : 'Balance'), Math.abs(trip.balance), true)}
      </dl>
      {trip.delivered_tonnes === null && !hasEnded(trip.status) && <p className="text-slate-600">{t('The amount follows the delivered weight once it is known.')}</p>}
      {trip.payments.length > 0 && (
        <ul className="divide-y divide-slate-100 border-y border-slate-100">
          {trip.payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>
                <span className="block font-medium text-slate-900">{t(p.kind === 'ADVANCE' ? 'Advance' : 'Balance payment')} {inr(p.amount)}</span>
                <span className="block text-slate-600">{day(p.paid_on)}{p.reference && ` · ${p.reference}`}</span>
              </span>
              {p.received_at ? <span className="font-semibold text-emerald-700">{t('Received')}</span>
                : side === 'transporter' ? <button type="button" disabled={busy} onClick={() => run(() => api.receivedPayment(p.id))} className={secondary}>{t('Mark as received')}</button>
                : <span className="flex items-center gap-2 text-slate-600">{t('Waiting for the transporter')}<button type="button" disabled={busy} onClick={() => run(() => api.removePayment(p.id))} className={danger}>{t('Remove')}</button></span>}
            </li>
          ))}
        </ul>
      )}
      {trip.uses_passes && <p className="text-slate-700">{t(trip.status === 'DELIVERED' ? 'This is the total after deductions. Each truck trip shows its own payment.' : 'Each truck trip is paid by itself after its check. Enter only advances here.')}</p>}
      {side === 'owner' && !hasEnded(trip.status) && trip.balance > 0 && !(trip.uses_passes && trip.status === 'DELIVERED') && (
        <form onSubmit={submit} className="space-y-3 rounded-xl bg-slate-50 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Label text={t('Amount paid (₹)')}><input className={field} type="number" inputMode="decimal" min="0.01" step="0.01" max={trip.balance} required value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Label>
            <Label text={t('Paid on')}><input className={field} type="date" max={today()} required value={f.paid_on} onChange={(e) => setF({ ...f, paid_on: e.target.value })} /></Label>
          </div>
          <Label text={t(trip.uses_passes ? 'Bank reference' : 'Bank reference (optional)')}><input className={field} required={trip.uses_passes} maxLength={100} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Label>
          <button type="submit" disabled={busy} className={`${secondary} w-full`}>{t('Record payment')}</button>
        </form>
      )}
      <p className="text-slate-600">{t(trip.uses_passes ? 'Pay advances from bank to bank. BB Wheels does not hold the money.' : 'This is a record only. Pay each other directly. BB Wheels does not move the money.')}</p>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function Rate({ trip, name, refresh }: { trip: FreightBooking; name: string; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [hover, setHover] = useState(0);
  const shown = trip.my_stars ?? hover;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 py-3 text-sm">
      <p className="font-medium text-slate-900">{trip.my_stars ? t('You rated {name}', { name }) : t('How was {name}?', { name })}</p>
      <div className="flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((stars) => {
          const icon = <Star aria-hidden="true" className={`h-6 w-6 ${stars <= shown ? 'fill-amber-400 text-amber-500' : 'text-slate-400'}`} />;
          return trip.my_stars ? <span key={stars}>{icon}</span> : (
            <button key={stars} type="button" disabled={busy} aria-label={t('{stars} out of 5 stars', { stars })} onMouseEnter={() => setHover(stars)} onClick={() => run(() => api.rateBooking(trip.id, stars))} className={`flex h-11 w-11 items-center justify-center rounded-lg ${focus}`}>{icon}</button>
          );
        })}
        {trip.my_stars && <span className="sr-only">{t('{stars} out of 5 stars', { stars: trip.my_stars })}</span>}
      </div>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** Documents, payments and the rating, the same for both sides. */
function Extras({ trip, side, refresh, map }: { trip: FreightBooking; side: Side; refresh: Refresh; map?: ReactNode }) {
  const { t } = useLanguage();
  const added = trip.documents.length;
  return (
    <div className="mt-3 border-b border-slate-200">
      {map && <Fold title={t('Map and addresses')}>{map}</Fold>}
      <Fold title={t('Documents')} note={added ? t('{count} added', { count: added }) : t('None yet')}><Documents trip={trip} refresh={refresh} /></Fold>
      {(!hasEnded(trip.status) || trip.paid > 0) && (
        <Fold title={t('Payments')} note={trip.balance === 0 ? t('Fully paid') : trip.balance < 0 ? t('{amount} to give back', { amount: inr(-trip.balance) }) : t('{amount} left', { amount: inr(trip.balance) })}><Payments trip={trip} side={side} refresh={refresh} /></Fold>
      )}
      {trip.status === 'DELIVERED' && <Rate trip={trip} name={side === 'owner' ? trip.carrier_name : trip.shipper_name} refresh={refresh} />}
    </div>
  );
}

/** Receipt photo and weight. Used to deliver, and to correct a delivery until it is confirmed. */
function DeliverForm({ trip, refresh, onDone }: { trip: FreightBooking; refresh: Refresh; onDone?: () => void }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const has = trip.documents.some((d) => d.kind === 'receipt');
  const [file, setFile] = useState<File | null>(null);
  const [weight, setWeight] = useState(String(trip.delivered_tonnes ?? ''));
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const worked = await run(async () => {
      if (file) await api.uploadTripDocument(trip.id, 'receipt', await shrinkPhoto(file));
      await api.deliverTrip(trip.id, Number(weight));
    });
    if (worked) onDone?.();
  };
  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
      <h3 className="font-semibold text-slate-900">{t('Proof of delivery')}</h3>
      <Label text={t(has ? 'New photo of the signed receipt (optional)' : 'Photo of the signed receipt')}>
        <input type="file" accept={FILE_TYPES} required={!has} onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className={`w-full rounded-xl border border-slate-300 bg-white p-2 text-sm text-slate-700 file:mr-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-sky-600 file:px-3 file:font-semibold file:text-white ${focus}`} />
      </Label>
      <Label text={t('Weight delivered (tonnes)')}>
        <input className={field} type="number" inputMode="decimal" min="0.01" max={trip.tonnes} step="0.01" required value={weight} onChange={(e) => setWeight(e.target.value)} />
      </Label>
      <p className="text-sm text-slate-600">{t('You booked {tonnes} tonnes. Payment follows the delivered weight.', { tonnes: trip.tonnes })}</p>
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy} className={primary}>{busy ? t('Sending…') : t(trip.status === 'DELIVERED' ? 'Send correction' : 'Mark as delivered')}</button>
    </form>
  );
}

/** What was delivered, for both sides. The load owner confirms it or reports a problem. */
function Delivery({ trip, side, refresh }: { trip: FreightBooking; side: Side; refresh: Refresh }) {
  const { t, time } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [writing, setWriting] = useState(false);
  const [problem, setProblem] = useState('');
  if (trip.status !== 'DELIVERED') return null;
  const weight = trip.delivered_tonnes;
  const short = weight === null ? 0 : Math.round((trip.tonnes - weight) * 100) / 100;
  const report = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api.reportProblem(trip.id, problem))) { setWriting(false); setProblem(''); }
  };
  return (
    <div className={`mt-3 space-y-2 rounded-xl border p-3 text-sm ${trip.confirmed_at ? 'border-emerald-200 bg-emerald-50' : 'border-sky-200 bg-sky-50'}`}>
      <p className="text-slate-900"><strong className="text-base">{t('{tonnes} tonnes delivered', { tonnes: weight ?? trip.tonnes })}</strong>{short > 0 && `, ${t('{tonnes} less than booked', { tonnes: short })}`}</p>
      {trip.confirmed_at ? <p className="font-semibold text-emerald-800">{t(trip.uses_passes ? 'Total of the checked truck trips, {time}' : 'Confirmed by the load owner, {time}', { time: time(trip.confirmed_at) })}</p>
        : trip.problem ? <p className="text-rose-800"><strong>{t('Problem reported:')}</strong> {trip.problem}</p>
        : side === 'transporter' && <p className="text-slate-600">{t('Waiting for the load owner to confirm.')}</p>}
      {trip.documents.some((d) => d.kind === 'receipt') && <button type="button" disabled={busy} onClick={() => run(() => openDocument(trip.id, 'receipt'))} className={secondary}><FileText className="h-4 w-4" /> {t('Open signed receipt')}</button>}
      {!trip.confirmed_at && side === 'owner' && weight !== null && (writing ? (
        <form onSubmit={report} className="space-y-2">
          <Label text={t('What is wrong?')}><textarea required maxLength={500} rows={3} value={problem} onChange={(e) => setProblem(e.target.value)} className={`w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 ${focus}`} /></Label>
          <div className="grid grid-cols-2 gap-2">
            <button type="submit" disabled={busy} className={danger}>{t('Send to transporter')}</button>
            <button type="button" onClick={() => setWriting(false)} className={plain}>{t('Back')}</button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={busy} onClick={() => run(() => api.confirmDelivery(trip.id, weight))} className={`${primary} text-sm`}>{t('Confirm delivery')}</button>
          <button type="button" disabled={busy} onClick={() => setWriting(true)} className={danger}>{t('Report a problem')}</button>
        </div>
      ))}
      {!trip.confirmed_at && side === 'transporter' && (writing
        ? <DeliverForm trip={trip} refresh={refresh} onDone={() => setWriting(false)} />
        : <button type="button" onClick={() => setWriting(true)} className={plain}>{t('Correct the weight or receipt')}</button>)}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/** One booking on the load owner's side. */
export function OwnerBooking({ trip, listPrice, payOnline, refresh }: { trip: FreightBoard['my_loads'][number]['bookings'][number]; listPrice: number; payOnline: boolean; refresh: Refresh }) {
  const { t, day } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [asking, setAsking] = useState(false);
  const waiting = trip.status === 'BOOKED' || trip.status === 'READY';
  const late = waiting && trip.ready_date < today();
  const canRelease = waiting && trip.release_from <= today();
  return (
    <li className="py-4">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="text-sm">
          <p className="text-base font-semibold text-slate-900">{trip.carrier_name}</p>
          <p className="text-slate-600">{t('{tonnes} tonnes', { tonnes: trip.tonnes })}{trip.rate_per_tonne !== listPrice && ` ${t('at ₹{rate} per tonne', { rate: trip.rate_per_tonne })}`}</p>
          <RatingBadge rating={trip.rating} />
        </div>
        <Call phone={trip.carrier_phone} name={trip.carrier_name} />
      </div>
      <Progress trip={trip} />
      {late && (
        <div className="mt-2 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <p>{canRelease ? t('Not picked up. The load was ready on {day}.', { day: day(trip.ready_date) }) : t('Not picked up yet. You can release this booking from {day}.', { day: day(trip.release_from) })}</p>
          {canRelease && (asking ? (
            <>
              <p>{t('Release it? The transporter loses this booking and the {tonnes} tonnes return to your load.', { tonnes: trip.tonnes })}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => run(() => api.releaseBooking(trip.id))} className={danger}>{t('Yes, release it')}</button>
                <button type="button" disabled={busy} onClick={() => setAsking(false)} className={plain}>{t('Keep booking')}</button>
              </div>
            </>
          ) : <button type="button" onClick={() => setAsking(true)} className={danger}>{t('Release booking')}</button>)}
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      {trip.uses_passes && <PassSection trip={trip} side="owner" refresh={refresh} />}
      {['READY', 'PICKED_UP', 'ON_THE_WAY'].includes(trip.status) && !trip.uses_passes && <DriverTracking trip={trip} side="owner" refresh={refresh} />}
      <Delivery trip={trip} side="owner" refresh={refresh} />
      {trip.fee?.status === 'LATER' && !trip.uses_passes && <p className="mt-2 text-sm text-slate-600">{t('After you confirm, the BB Wheels fee of {amount} including GST is due.', { amount: inr(trip.fee.total) })}</p>}
      {trip.fee && <FeeBox bookingId={trip.id} fee={trip.fee} payOnline={payOnline} refresh={refresh} />}
      <Extras trip={trip} side="owner" refresh={refresh} />
    </li>
  );
}

const NEXT = { READY: 'Mark as ready for pickup', PICKED_UP: 'Mark as picked up', ON_THE_WAY: 'Mark as on the way' } as const;
/** One booking on the transporter's side. `undoEnds` is when the time to undo a mistake runs out, on this device's clock. */
export function TripCard({ trip, undoEnds, me, refresh }: { trip: FreightBoard['my_trips'][number]; undoEnds: number; me: Point | null; refresh: Refresh }) {
  const { t, day } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [cancelling, setCancelling] = useState(false);
  const next = ({ BOOKED: 'READY', READY: 'PICKED_UP', PICKED_UP: 'ON_THE_WAY' } as const)[trip.status as 'BOOKED' | 'READY' | 'PICKED_UP'] as keyof typeof NEXT | undefined;
  const beforePickup = trip.status === 'BOOKED' || trip.status === 'READY';
  const canCancel = beforePickup && trip.cancel_until >= today();
  const undoLeft = useSecondsLeft(undoEnds);
  const canUndo = trip.status === 'BOOKED' && undoLeft > 0;
  const confirm = (
    <div className="mt-3 space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
      <p className="text-sm text-rose-900">{t('Cancel this booking? The {tonnes} tonnes will open up for other transporters.', { tonnes: trip.tonnes })}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={busy} onClick={() => run(() => api.cancelTrip(trip.id)).then(() => setCancelling(false))} className={danger}>{busy ? t('Cancelling…') : t('Yes, cancel it')}</button>
        <button type="button" disabled={busy} onClick={() => setCancelling(false)} className={plain}>{t('Keep booking')}</button>
      </div>
    </div>
  );
  return (
    <article className={card}>
      <div className="flex items-start justify-between gap-3">
        <Route from={trip.pickup} to={trip.dropoff} />
        <span className={`rounded-lg px-2.5 py-1 text-right text-sm font-semibold ${trip.status === 'DELIVERED' ? 'bg-emerald-50 text-emerald-700' : hasEnded(trip.status) ? 'bg-rose-50 text-rose-700' : 'bg-sky-50 text-sky-700'}`}>{t(STATUS[trip.status])}</span>
      </div>
      <p className="mt-2 text-sm text-slate-600">{trip.material} · {t('ready {day}', { day: day(trip.ready_date) })}</p>
      <p className="mt-3 text-base text-slate-900"><strong>{t('{tonnes} tonnes', { tonnes: trip.tonnes })}</strong>{!hasEnded(trip.status) && <> · {t('you earn')} <strong>{inr(trip.amount_due)}</strong></>}</p>
      {/* Near the top, so a mistaken booking is noticed in time. */}
      {canUndo && !cancelling && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold">{t('Booked by mistake?')}</p>
            <p role="timer" className="text-lg font-bold tabular-nums">{Math.floor(undoLeft / 60)}:{String(undoLeft % 60).padStart(2, '0')}</p>
          </div>
          <p>{canCancel ? t('Cancel now, or any time until {day}.', { day: day(trip.cancel_until) }) : t('After this time, the booking cannot be cancelled.')}</p>
          <button type="button" onClick={() => setCancelling(true)} className={`${danger} mt-2 w-full`}>{t('Cancel booking')}</button>
        </div>
      )}
      {cancelling && canUndo && confirm}
      <div className="my-3 flex items-center justify-between gap-3 text-sm text-slate-600"><span>{trip.shipper_name}<br /><RatingBadge rating={trip.rating} /></span><Call phone={trip.shipper_phone} name={trip.shipper_name} /></div>
      <Progress trip={trip} />
      <ErrorText>{error}</ErrorText>
      {cancelling && !canUndo && confirm}
      {trip.uses_passes && !cancelling && <PassSection trip={trip} side="transporter" refresh={refresh} />}
      {next && !trip.uses_passes && !cancelling && <button type="button" disabled={busy} onClick={() => run(() => api.setTripStatus(trip.id, next))} className={`${primary} mt-3`}>{t(NEXT[next])}</button>}
      {['READY', 'PICKED_UP', 'ON_THE_WAY'].includes(trip.status) && !trip.uses_passes && !cancelling && <DriverTracking trip={trip} side="transporter" refresh={refresh} />}
      {trip.status === 'ON_THE_WAY' && !trip.uses_passes && <DeliverForm trip={trip} refresh={refresh} />}
      <Delivery trip={trip} side="transporter" refresh={refresh} />
      {canCancel && !canUndo && !cancelling && <button type="button" onClick={() => setCancelling(true)} className={`mt-2 min-h-11 w-full rounded-xl text-sm font-medium text-rose-700 ${focus}`}>{t('Cancel booking (until {day})', { day: day(trip.cancel_until) })}</button>}
      {beforePickup && !canCancel && !canUndo && <p className="mt-2 text-sm text-slate-600">{t('Too close to the ready date to cancel. Call the load owner if there is a problem.')}</p>}
      <Extras trip={trip} side="transporter" refresh={refresh} map={hasEnded(trip.status) ? undefined : <RouteDetails loadId={trip.load_id} route={trip} me={me} />} />
    </article>
  );
}

const OFFER_STATUS: Record<FreightOffer['status'], string> = {
  PENDING: 'Price offer: waiting for the load owner', ACCEPTED: 'Price offer: accepted', DECLINED: 'Price offer: declined', WITHDRAWN: 'Price offer: withdrawn', CLOSED: 'Price offer: no longer open',
};
/** The transporter's own offer. */
export function MyOffer({ offer: o, refresh }: { offer: FreightOffer; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  return (
    <div className="space-y-1 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
      <p className="text-base font-semibold text-slate-900">{t(OFFER_STATUS[o.status])}</p>
      <p>{t('{tonnes} tonnes at ₹{rate}', { tonnes: o.tonnes, rate: o.rate_per_tonne })}</p>
      <p>{o.material}, {o.pickup} → {o.dropoff}</p>
      {o.status === 'PENDING' && <button type="button" disabled={busy} onClick={() => run(() => api.answerOffer(o.id, 'withdraw'))} className={`${danger} w-full`}>{t('Withdraw offer')}</button>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function OffersReceived({ offers, listPrice, refresh }: { offers: FreightOffer[]; listPrice: number; refresh: Refresh }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  if (!offers.length && !error) return null;
  return (
    <section className="mt-4 border-t border-slate-200 pt-3">
      <h3 className="font-semibold text-slate-900">{t('Price offers')}</h3>
      <ul className="divide-y divide-slate-100">
        {offers.map((o) => {
          const gap = Math.round((o.rate_per_tonne - listPrice) * 100) / 100;
          return (
            <li key={o.id} className="space-y-2 py-3 text-sm text-slate-600">
              <p className="flex items-center justify-between gap-2 font-medium text-slate-900">{o.carrier_name}<RatingBadge rating={o.rating} /></p>
              <p><strong className="text-base text-slate-900">{t('{tonnes} tonnes at ₹{rate}', { tonnes: o.tonnes, rate: o.rate_per_tonne })}</strong>{gap !== 0 && ` (${t(gap > 0 ? '₹{gap} above your price' : '₹{gap} below your price', { gap: Math.abs(gap) })})`}</p>
              <p>{t('You pay {amount}', { amount: inr(o.tonnes * o.rate_per_tonne) })}</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => run(() => api.answerOffer(o.id, 'accept'))} className={`${primary} text-sm`}>{t('Accept and book')}</button>
                <button type="button" disabled={busy} onClick={() => run(() => api.answerOffer(o.id, 'decline'))} className={plain}>{t('Decline')}</button>
              </div>
            </li>
          );
        })}
      </ul>
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
