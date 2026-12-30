'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { LocateFixed, ScanLine, X } from 'lucide-react';
import { api, errorMessage, type FreightBoard, type FreightLoad, type FreightRating, type PlaceSuggestion, type TripRules } from '@/lib/api';
import { currentPosition, distanceKm, type Point } from './places';
import { PlaceInput } from './PlaceInput';
import LoadMap from './LoadMap';
import { inr, useLanguage } from './i18n';
import { card, danger, DROP_COLOR, dropPoint, ErrorText, field, focus, Fold, hasEnded, Label, left, PICKUP_COLOR, pickupPoint, plain, primary, RatingBadge, Route, secondary, today, useAction } from './shared';
import { OffersReceived, OwnerBooking, RouteDetails } from './Trips';

type Refresh = () => Promise<void>;

const PART_COLORS = ['bg-sky-600', 'bg-sky-400', 'bg-sky-800', 'bg-sky-300'];
/** `away` is the road distance from the transporter to pickup, in km. `parts` are the booked shares, when known. */
export function LoadCard({ load: l, away = null, rating, parts, children }: { load: FreightLoad; away?: number | null; rating?: FreightRating | null; parts?: number[]; children: ReactNode }) {
  const { t, day } = useLanguage();
  const free = left(l);
  return (
    <article className={`${card} relative`}>
      <div className="flex items-start justify-between gap-3">
        <Route from={l.pickup} to={l.dropoff} />
        <p className="shrink-0 text-right"><span className="text-2xl font-extrabold tracking-tight text-slate-900">{inr(l.rate_per_tonne)}</span><span className="block text-sm text-slate-600">{t('per tonne')}</span></p>
      </div>
      <p className="mt-2 text-sm text-slate-600">{l.material} · {t('ready {day}', { day: day(l.ready_date) })}{l.road_km !== null && ` · ${t('{km} km by road', { km: Math.round(l.road_km) })}`}{l.road_km !== null && l.road_km >= 1 && ` · ${t('{amount} per tonne per km', { amount: inr(l.rate_per_tonne / l.road_km) })}`}</p>
      {l.trip_rules && <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-sky-700"><ScanLine aria-hidden="true" className="h-4 w-4" />{t('Truck passes and automatic payment')}</p>}
      {rating !== undefined && <p className="mt-1 flex items-center gap-2 text-sm text-slate-600">{l.shipper_name} <RatingBadge rating={rating} /></p>}
      {away !== null && <p className="mt-1 text-sm font-semibold text-emerald-700">{t('Pickup is about {km} km from you by road', { km: away })}</p>}
      {/* One coloured piece for each booking, so the load is seen filling up. */}
      <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-md bg-slate-200" aria-hidden="true">
        {(parts ?? [l.booked_tonnes]).map((part, i) => <div key={i} className={`h-full transition-[width] ${PART_COLORS[i % PART_COLORS.length]}`} style={{ width: `${(part / l.total_tonnes) * 100}%` }} />)}
      </div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm text-slate-600">
        <span>{free > 0 ? <><strong className="text-base text-slate-900">{t('{tonnes} tonnes left', { tonnes: free })}</strong> {t('of {tonnes}', { tonnes: l.total_tonnes })}</> : <strong className="text-base text-emerald-700">{t('Fully booked, {tonnes} tonnes', { tonnes: l.total_tonnes })}</strong>}</span>
        {l.min_tonnes !== null && free > 0 && <span>{t('Smallest booking {tonnes} tonnes', { tonnes: Math.min(l.min_tonnes, free) })}</span>}
      </p>
      {children}
    </article>
  );
}

export function OwnerLoad({ load: l, board, onEdit, refresh }: { load: FreightBoard['my_loads'][number]; board: FreightBoard; onEdit: () => void; refresh: Refresh }) {
  const { t } = useLanguage();
  const [date, setDate] = useState(today());
  const { busy, error, run } = useAction(refresh);
  const active = l.bookings.filter((b) => !hasEnded(b.status));
  return (
    <LoadCard load={l} parts={active.map((b) => b.tonnes)}>
      {l.expired && (
        <form onSubmit={(e) => { e.preventDefault(); void run(() => api.setReadyDate(l.id, date)); }} className="mt-3 space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <p><strong>{t('Closed for booking.')}</strong> {t('The ready date has passed. Set a new date to open the remaining tonnes again.')}</p>
          <div className="flex flex-wrap items-end gap-2">
            <Label text={t('New ready date')}><input className={field} type="date" min={today()} required value={date} onChange={(e) => setDate(e.target.value)} /></Label>
            <button type="submit" disabled={busy} className={`${secondary} min-h-12`}>{t('Open again')}</button>
          </div>
          <ErrorText>{error}</ErrorText>
        </form>
      )}
      {board.settings.allow_edit && !l.bookings.length && <ChangeLoad load={l} onEdit={onEdit} refresh={refresh} />}
      <div className="mt-3 border-b border-slate-200"><Fold key={l.version} title={t('Map and addresses')}><RouteDetails loadId={l.id} route={l} /></Fold></div>
      <OffersReceived offers={board.offers.filter((o) => o.load_id === l.id)} listPrice={l.rate_per_tonne} refresh={refresh} />
      <h3 className="mt-4 font-semibold text-slate-900">{t(l.bookings.length ? 'Booked by' : 'No bookings yet')}</h3>
      <ul className="divide-y divide-slate-200">{l.bookings.map((b) => <OwnerBooking key={b.id} trip={b} listPrice={l.rate_per_tonne} payOnline={board.pay_online} refresh={refresh} />)}</ul>
    </LoadCard>
  );
}

/** Edit and remove, until the first booking. */
function ChangeLoad({ load, onEdit, refresh }: { load: FreightLoad; onEdit: () => void; refresh: Refresh }) {
  const { t } = useLanguage();
  const [asking, setAsking] = useState(false);
  const { busy, error, run } = useAction(refresh);
  return (
    <div className="mt-3 space-y-2">
      {asking ? (
        <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3">
          <p className="text-sm text-rose-900">{t('Remove this load? Transporters will no longer see it. This cannot be undone.')}</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => run(() => api.removeLoad(load.id)).then(() => setAsking(false))} className={danger}>{t('Yes, remove it')}</button>
            <button type="button" disabled={busy} onClick={() => setAsking(false)} className={plain}>{t('Keep load')}</button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onEdit} className={secondary}>{t('Edit load')}</button>
          <button type="button" onClick={() => setAsking(true)} className={danger}>{t('Remove load')}</button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

export function BookForm({ load, capacityFree, undoMinutes, canOffer, refresh, onDone }: {
  load: FreightBoard['open'][number]; capacityFree: number; undoMinutes: number; canOffer: boolean; refresh: Refresh; onDone: (note: string) => Promise<void>;
}) {
  const { t, day } = useLanguage();
  const [value, setValue] = useState('');
  const [offering, setOffering] = useState(false);
  const [price, setPrice] = useState('');
  const { busy, error, run } = useAction(refresh);
  // Offers can be switched off while this form is open.
  const isOffer = canOffer && offering;
  const rate = isOffer ? Number(price) || 0 : load.rate_per_tonne;
  const free = left(load);
  const tonnes = Number(value) || 0;
  const limit = Math.min(free, capacityFree);
  const least = Math.min(load.min_tonnes ?? 0.01, free);
  if (limit < least) return <p className="text-sm text-amber-900">{t('The smallest booking is {tonnes} tonnes, but your free capacity is {free} tonnes.', { tonnes: least, free: capacityFree })}</p>;
  const problem = tonnes > free ? t('Only {tonnes} tonnes are left.', { tonnes: free })
    : tonnes > capacityFree ? t('Your free capacity is {tonnes} tonnes.', { tonnes: capacityFree })
    : tonnes > 0 && tonnes < least ? t('The smallest booking is {tonnes} tonnes.', { tonnes: least }) : '';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const worked = await run(() => (isOffer ? api.offerPrice(load, tonnes, rate) : api.bookLoad(load, tonnes)));
    if (worked) await onDone(isOffer ? t('Your offer was sent. It is booked only if the load owner accepts.') : t('You booked {tonnes} tonnes.', { tonnes }));
  };
  const quick = ([['One third', limit / 3], ['Half', limit / 2], ['Maximum', limit]] as const).map(([label, amount]) => [label, Math.floor(amount * 100) / 100] as const).filter(([, amount]) => amount >= least);
  return (
    <form onSubmit={submit} className="space-y-3">
      <Label text={t('How many tonnes will you carry?')}><input className={`${field} text-lg font-semibold`} type="number" inputMode="decimal" min="0.01" step="0.01" required value={value} onChange={(e) => setValue(e.target.value)} /></Label>
      <div className="grid grid-cols-3 gap-2">
        {quick.map(([label, amount]) => <button key={label} type="button" onClick={() => setValue(String(amount))} className={plain}>{t(label)}</button>)}
      </div>
      {canOffer && (
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" className="h-5 w-5 accent-sky-600" checked={offering} onChange={(e) => setOffering(e.target.checked)} />{t('Offer a different price')}
        </label>
      )}
      {isOffer && <Label text={t('Your price per tonne (₹)')}><input className={field} type="number" inputMode="decimal" min="0.01" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} /></Label>}
      <ErrorText>{problem || error}</ErrorText>
      {tonnes > 0 && rate > 0 && !problem && (
        <p className="rounded-xl bg-sky-50 p-3 text-sm text-slate-700"><strong className="block text-2xl font-extrabold tracking-tight text-slate-900">{inr(tonnes * rate)}</strong>{t(isOffer ? 'you earn if accepted, paid by {name}' : 'you earn, paid by {name}', { name: load.shipper_name })}</p>
      )}
      <p className="text-sm text-slate-600">{load.cancel_until >= today() ? t('You can cancel until {day}.', { day: day(load.cancel_until) }) : t('This load is ready in less than 2 days, so you can cancel only in the first {minutes} minutes after booking.', { minutes: undoMinutes })}</p>
      <button type="submit" className={primary} disabled={busy || tonnes <= 0 || rate <= 0 || Boolean(problem)}>{busy ? t('Please wait…') : isOffer ? t('Send offer') : tonnes > 0 ? t('Book {tonnes} tonnes', { tonnes }) : t('Book this load')}</button>
    </form>
  );
}

interface Spot { place: string; address: string; at: Point | null }
/** Town, full address and an exact pin. */
function SpotField({ title, addressLabel, mapLabel, color, value: v, onChange }: { title: string; addressLabel: string; mapLabel: string; color: string; value: Spot; onChange: (s: Spot) => void }) {
  const { t } = useLanguage();
  const [error, setError] = useState('');
  /** The centre of the town, when it was chosen from the list. */
  const [townAt, setTownAt] = useState<Point | null>(null);
  const pickTown = (p: PlaceSuggestion) => {
    const at = { lat: p.lat, lng: p.lng };
    setTownAt(at);
    // An address in another town no longer fits.
    const moved = v.at && distanceKm(v.at, at) > 60;
    onChange({ place: p.town, address: moved ? '' : v.address, at });
  };
  const useMine = async () => {
    setError('');
    try { const { lat, lng } = await currentPosition(); onChange({ ...v, at: { lat, lng } }); } catch (e) { setError(errorMessage(e)); }
  };
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
      <legend className="px-1 text-base font-semibold text-slate-900">{title}</legend>
      <PlaceInput label={t('Town or port')} kind="town" required maxLength={150} value={v.place} onText={(place) => { setTownAt(null); onChange({ ...v, place }); }} onPick={pickTown} />
      <PlaceInput label={addressLabel} kind="address" required maxLength={300} placeholder={t('Plot, gate number, landmark')} town={v.place} townAt={townAt} value={v.address} onText={(address) => onChange({ ...v, address })}
        onPick={(p) => onChange({ place: v.place || p.town, address: p.address, at: { lat: p.lat, lng: p.lng } })} />
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-700">{t(v.at ? 'Zoom in and tap the exact spot' : 'Tap the exact spot on the map')}</p>
        <button type="button" onClick={useMine} className={`flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-sky-700 ${focus}`}><LocateFixed className="h-4 w-4" /> {t('I am here')}</button>
      </div>
      <LoadMap label={mapLabel} pins={v.at ? [{ at: v.at, label: title, color }] : []} onPick={(at) => onChange({ ...v, at })} />
      <ErrorText>{error}</ErrorText>
    </fieldset>
  );
}

/** Posts a new load, or edits `load`. */
type RuleInputs = Omit<Record<keyof TripRules, string>, 'check_sample'> & { check_sample: boolean };
const ruleInputs = (r?: TripRules | null): RuleInputs => ({
  expiry_hours: String(r?.expiry_hours ?? 48), material_value: String(r?.material_value ?? ''), shortage_percent: String(r?.shortage_percent ?? 0.5),
  late_penalty: String(r?.late_penalty ?? 0), tds_percent: String(r?.tds_percent ?? 2), check_sample: r?.check_sample ?? false,
});
/** Whether machines record each truck trip, and what is taken off its payment. */
function RulesForm({ on, onToggle, value: v, onChange }: { on: boolean; onToggle: (on: boolean) => void; value: RuleInputs; onChange: (v: RuleInputs) => void }) {
  const { t } = useLanguage();
  const input = (key: Exclude<keyof RuleInputs, 'check_sample'>, label: string, max: number, step: string, min = '0') => (
    <Label text={label}><input className={field} type="number" inputMode="decimal" min={min} max={max} step={step} required value={v[key]} onChange={(e) => onChange({ ...v, [key]: e.target.value })} /></Label>
  );
  const box = 'mt-0.5 h-5 w-5 shrink-0 accent-sky-600';
  return (
    <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3 sm:p-4">
      <legend className="sr-only">{t('Truck passes and automatic payment')}</legend>
      <label className="flex min-h-11 items-start gap-3 text-sm text-slate-600">
        <input type="checkbox" className={box} checked={on} onChange={(e) => onToggle(e.target.checked)} />
        <span><span className="block text-base font-semibold text-slate-900">{t('Truck passes and automatic payment')}</span>{t(on ? 'Every truck needs a pass. Your gate reader and weighbridges record the trip, and only trips whose records match are paid.' : 'The transporter enters each step and the delivered weight, and you confirm it.')}</span>
      </label>
      {on && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {input('material_value', t('Value of the material per tonne (₹), charged for missing tonnes'), 1e7, '0.01')}
            {input('shortage_percent', t('Shortage allowed without a charge (%)'), 10, '0.1')}
            {input('expiry_hours', t('Hours to finish a trip after the pass is issued'), 240, '1', '1')}
            {input('late_penalty', t('Penalty for a late trip (₹)'), 1e6, '1')}
            {input('tds_percent', t('Tax deducted, TDS (%)'), 30, '0.1')}
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium text-slate-700"><input type="checkbox" className={box} checked={v.check_sample} onChange={(e) => onChange({ ...v, check_sample: e.target.checked })} />{t('Check a sample at both ends (moisture and ash)')}</label>
          <p className="text-sm text-slate-600">{t('Ask your accountant which TDS rate applies.')}</p>
        </>
      )}
    </fieldset>
  );
}
export function PostLoad({ load, currentFee, onClose, onPosted }: { load: FreightLoad | null; currentFee: number; onClose: () => void; onPosted: () => Promise<void> }) {
  const { t } = useLanguage();
  const [f, setF] = useState({
    material: load?.material ?? '', total_tonnes: String(load?.total_tonnes ?? ''), min_tonnes: String(load?.min_tonnes ?? ''),
    rate_per_tonne: String(load?.rate_per_tonne ?? ''), ready_date: load && load.ready_date >= today() ? load.ready_date : today(),
  });
  const { busy, error, setError, run } = useAction();
  const [passes, setPasses] = useState(load ? load.trip_rules !== null : true);
  const [rules, setRules] = useState<RuleInputs>(ruleInputs(load?.trip_rules));
  const [pickup, setPickup] = useState<Spot>({ place: load?.pickup ?? '', address: load?.pickup_address ?? '', at: load && pickupPoint(load) });
  const [drop, setDrop] = useState<Spot>({ place: load?.dropoff ?? '', address: load?.dropoff_address ?? '', at: load && dropPoint(load) });
  const input = (key: keyof typeof f, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <Label text={label}><input className={field} required value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} {...props} /></Label>
  );
  const number = { type: 'number', inputMode: 'decimal', min: '0.01', step: '0.01' } as const;
  const total = Number(f.total_tonnes) * Number(f.rate_per_tonne);
  // A load keeps the fee it was posted with.
  const fee = load ? load.fee_per_tonne ?? 0 : currentFee;
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const [from, to] = [pickup.at, drop.at];
    if (!from || !to) { setError(from ? 'Mark the delivery spot on the map.' : 'Mark the pickup spot on the map.'); return; }
    const form = {
      ...f, pickup: pickup.place, pickup_address: pickup.address, pickup_lat: from.lat, pickup_lng: from.lng,
      dropoff: drop.place, dropoff_address: drop.address, dropoff_lat: to.lat, dropoff_lng: to.lng,
      ...(!load && { fee_per_tonne: fee }),
      trip_rules: passes ? rules : null,
    };
    if (await run(() => (load ? api.editLoad(load.id, form) : api.postLoad(form)))) await onPosted();
  };
  return (
    <form onSubmit={submit} className={`${card} mx-auto max-w-4xl space-y-4`}>
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">{t(load ? 'Edit load' : 'Post a load')}</h2>
        <button type="button" aria-label={t('Close')} onClick={onClose} className={`rounded-lg p-3 text-slate-600 ${focus}`}><X className="h-5 w-5" /></button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <SpotField title={t('Pickup')} addressLabel={t('Full pickup address')} mapLabel={t('Choose the pickup spot')} color={PICKUP_COLOR} value={pickup} onChange={(s) => { setPickup(s); setError(''); }} />
        <SpotField title={t('Delivery')} addressLabel={t('Full delivery address')} mapLabel={t('Choose the delivery spot')} color={DROP_COLOR} value={drop} onChange={(s) => { setDrop(s); setError(''); }} />
      </div>
      {input('material', t('What needs to move?'), { maxLength: 100 })}
      <div className="grid gap-4 sm:grid-cols-2">
        {input('total_tonnes', t('Total tonnes'), number)}
        {input('rate_per_tonne', t('You pay per tonne (₹)'), number)}
        {input('min_tonnes', t('Smallest booking in tonnes (optional)'), { ...number, required: false, max: f.total_tonnes || undefined })}
        {input('ready_date', t('Ready from'), { type: 'date', min: today() })}
      </div>
      <RulesForm on={passes} onToggle={setPasses} value={rules} onChange={setRules} />
      {total > 0 && <p className="text-sm text-slate-700">{t('Total freight if fully booked:')} <strong className="text-base">{inr(total)}</strong></p>}
      {fee > 0 && <p className="rounded-xl bg-sky-50 p-3 text-sm text-slate-700">{t('BB Wheels fee: ₹{rate} per delivered tonne plus GST. You pay it online after you confirm each delivery. Freight is paid directly to the transporter.', { rate: fee })}</p>}
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy} className={primary}>{busy ? t('Please wait…') : t(load ? 'Save changes' : 'Post load')}</button>
    </form>
  );
}
