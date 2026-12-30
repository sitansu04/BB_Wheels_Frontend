'use client';

import { useEffect, useState } from 'react';
import { Copy, MapPin, Trash2 } from 'lucide-react';
import { api, type FreightBooking, type FreightDriver, type FreightPass, type FreightRoad } from '@/lib/api';
import { useLanguage } from './i18n';
import LoadMap, { type MapPin as Pin } from './LoadMap';
import { directionsUrl } from './places';
import { danger, DROP_COLOR, dropPoint, ErrorText, field, Label, ME_COLOR, PICKUP_COLOR, pickupPoint, plain, secondary, useAction } from './shared';

type Refresh = () => Promise<void>;
/** After this long without a new position, the phone is probably off or without signal. */
const QUIET_MS = 10 * 60_000;

function LiveMap({ trip, drivers }: { trip: FreightBooking; drivers: FreightDriver[] }) {
  const { t } = useLanguage();
  const [road, setRoad] = useState<FreightRoad | null>(null);
  useEffect(() => {
    let stopped = false;
    api.getLoadRoad(trip.load_id).then((next) => { if (!stopped) setRoad(next); }, () => {});
    return () => { stopped = true; };
  }, [trip.load_id]);
  const from = pickupPoint(trip), to = dropPoint(trip);
  const pins: Pin[] = [
    ...(from ? [{ at: from, label: t('Pickup'), color: PICKUP_COLOR }] : []), ...(to ? [{ at: to, label: t('Deliver here'), color: DROP_COLOR }] : []),
    ...drivers.map((d) => ({ at: { lat: d.lat!, lng: d.lng! }, label: d.truck_number ?? d.name, color: ME_COLOR, moving: true })),
  ];
  return <LoadMap pins={pins} path={road?.path} label={t('Live map of the drivers')} />;
}

/** The new private link of a driver. The server keeps only a fingerprint of it, so it is shown once. */
function NewLink({ name, link, onClose }: { name: string; link: string; onClose: () => void }) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const message = `${t('BB Wheels: open this link on your phone and tap Agree to share your location for this trip.')} ${link}`;
  return (
    <div role="status" className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-amber-950">
      <p className="font-semibold">{t('Link for {name}', { name })}</p>
      <p>{t('Send it only to this driver. It is shown only once.')}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={secondary}>{t('Send on WhatsApp')}</a>
        <button type="button" onClick={() => navigator.clipboard?.writeText(link).then(() => setCopied(true), () => {})} className={secondary}><Copy aria-hidden="true" className="h-4 w-4" /> {t(copied ? 'Copied' : 'Copy link')}</button>
        <a href={link} target="_blank" rel="noreferrer" className={secondary}>{t('I am the driver: use this phone')}</a>
        <button type="button" onClick={onClose} className={plain}>{t('Done')}</button>
      </div>
    </div>
  );
}

/** Where the drivers of a booking are, or with `pass`, the driver of one truck trip. The transporter also makes their links here. */
export function DriverTracking({ trip, pass, side, refresh }: { trip: FreightBooking; pass?: FreightPass; side: 'owner' | 'transporter'; refresh: Refresh }) {
  const { t, time } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [name, setName] = useState('');
  const [made, setMade] = useState<{ name: string; link: string } | null>(null);
  const [open, setOpen] = useState(false);
  const drivers = trip.drivers.filter((d) => d.pass_id === (pass?.id ?? null));
  const placed = drivers.filter((d) => d.lat !== null && d.lng !== null);
  const moving = (pass ?? trip).status === 'ON_THE_WAY';
  const mine = side === 'transporter';
  if (!mine && !moving && !drivers.length) return null;
  const add = async (who: string) => {
    if (await run(async () => {
      const driver = await api.addDriver(trip.id, pass ? { pass_id: pass.id } : { name: who });
      setMade({ name: driver.name, link: `${window.location.origin}/drive#${driver.key}` });
    })) setName('');
  };
  return (
    <section className="mt-3 space-y-3 rounded-xl border border-slate-200 p-3 text-sm text-slate-700">
      <h3 className="flex items-center gap-2 font-semibold text-slate-900"><MapPin aria-hidden="true" className="h-4 w-4 text-sky-600" />{t('Driver location')}</h3>
      {!drivers.length && <p>{t(mine ? 'Send the driver a link. After the driver agrees, you and the load owner can see the truck while it is on the way.' : 'The transporter has not connected the driver\'s phone yet.')}</p>}
      <ul className="space-y-2">
        {drivers.map((d) => {
          const quiet = d.seen_at !== null && Date.now() - Date.parse(d.seen_at) > QUIET_MS;
          return (
            <li key={d.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-900">{d.truck_number ? `${d.name} · ${d.truck_number}` : d.name}</p>
                <p className={quiet ? 'font-medium text-amber-800' : d.seen_at ? 'text-emerald-800' : ''}>
                  {!d.seen_at ? t(moving ? 'Not sharing yet' : 'Sharing starts when the trip is on the way') : quiet ? t('No new position since {time}. The phone may be off or without signal.', { time: time(d.seen_at) }) : t('Updated {time}', { time: time(d.seen_at) })}
                </p>
                {d.lat !== null && d.lng !== null && <a href={directionsUrl({ lat: d.lat, lng: d.lng })} target="_blank" rel="noreferrer" className="font-semibold text-sky-700 underline">{t('Open in Google Maps')}</a>}
              </div>
              {mine && <button type="button" disabled={busy} aria-label={t('Remove {name}', { name: d.name })} onClick={() => run(() => api.removeDriver(d.id))} className={`${danger} w-11 shrink-0 px-0`}><Trash2 className="h-4 w-4" /></button>}
            </li>
          );
        })}
      </ul>
      {placed.length > 0 && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${secondary} w-full`}>{t(open ? 'Hide the map' : 'Show on the map')}</button>}
      {open && placed.length > 0 && <LiveMap trip={trip} drivers={placed} />}
      {made && <NewLink {...made} onClose={() => setMade(null)} />}
      {mine && !made && (pass
        ? <button type="button" disabled={busy} onClick={() => add('')} className={`${secondary} w-full`}>{t(drivers.length ? 'Make a new link' : 'Connect the driver\'s phone')}</button>
        : (
          <form onSubmit={(e) => { e.preventDefault(); void add(name); }} className="flex flex-wrap items-end gap-2">
            <div className="min-w-40 flex-1"><Label text={t('Driver name')}><input className={field} required maxLength={100} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /></Label></div>
            <button type="submit" disabled={busy} className={`${secondary} min-h-12`}>{t('Make a link')}</button>
          </form>
        ))}
      <ErrorText>{error}</ErrorText>
    </section>
  );
}
