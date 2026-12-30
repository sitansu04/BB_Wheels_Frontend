'use client';

import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { ApiError, driverApi, errorMessage, type DriverTrip } from '@/lib/api';
import { followPhone } from './driver-location';
import { languageNames, setLanguage, useLanguage, type Language } from './i18n';
import { card, danger, ErrorText, field, primary, Route, secondary } from './shared';

const KEY = 'bb-wheels-driver', AGREED = 'bb-wheels-driver-agreed';
const CHECK_MS = 15_000;

/** The driver's screen. It needs no login, only the private link. Nothing is sent before the driver agrees. */
export default function DriverPhone() {
  const { language, t, time } = useLanguage();
  const [key, setKey] = useState<string | null>(null);
  const [trip, setTrip] = useState<DriverTrip | null>(null);
  const [sharing, setSharing] = useState(false);
  const [sentAt, setSentAt] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    // The secret is after the #, so it never reaches a server log. It is kept on this phone, so the page can be opened again.
    const fromLink = window.location.hash.slice(1), saved = localStorage.getItem(KEY);
    if (fromLink) {
      localStorage.setItem(KEY, fromLink);
      window.history.replaceState(null, '', window.location.pathname);
    }
    const now = fromLink || saved;
    setKey(now);
    setSharing(Boolean(now) && localStorage.getItem(AGREED) === now);
    if (!now) setError('Open the link that your transporter sent you.');
  }, []);

  const over = trip?.status === 'ENDED';
  useEffect(() => {
    if (!key || over) return;
    const load = () => driverApi.trip(key).then((next) => { setTrip(next); setError(''); }, (e) => {
      setError(errorMessage(e));
      if (e instanceof ApiError && e.status === 401) { localStorage.removeItem(KEY); setKey(null); setTrip(null); setSharing(false); }
    });
    void load();
    const timer = setInterval(load, CHECK_MS);
    return () => clearInterval(timer);
  }, [key, over]);

  const moving = trip?.status === 'ON_THE_WAY';
  // The phone is read only while the trip is on the way.
  useEffect(() => {
    if (!key || !sharing || !moving) return;
    return followPhone(async (at) => {
      const { status } = await driverApi.position(key, at);
      setTrip((old) => old && { ...old, status });
      if (status === 'ON_THE_WAY') { setSentAt(new Date().toISOString()); setError(''); }
    }, (e) => setError(errorMessage(e)));
  }, [key, sharing, moving]);

  const agree = () => { if (key) localStorage.setItem(AGREED, key); setError(''); setSharing(true); };
  const stop = async () => {
    if (!key) return;
    setSharing(false); setSentAt(null); localStorage.removeItem(AGREED);
    try { await driverApi.stop(key); } catch (e) { setError(errorMessage(e)); }
  };
  const pretend = async () => {
    if (!key) return;
    try { await driverApi.pretend(key); setSentAt(new Date().toISOString()); setError(''); } catch (e) { setError(errorMessage(e)); }
  };

  return (
    <div lang={language} className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">BB Wheels</h1>
        <select aria-label={t('Language')} value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={`${field} w-auto`}>{languageNames.map(([k, name]) => <option key={k} value={k}>{name}</option>)}</select>
      </div>
      {!trip ? (error ? <div className={card}><ErrorText>{error}</ErrorText></div> : <p className="text-slate-600">{t('Loading…')}</p>) : (
        <section className={`${card} space-y-4`}>
          <div>
            <p className="text-lg font-bold text-slate-900">{t('Hello {name}', { name: trip.name })}</p>
            <p className="text-sm text-slate-600">{[trip.truck_number, trip.material, trip.transporter].filter(Boolean).join(' · ')}</p>
          </div>
          <Route from={trip.pickup} to={trip.dropoff} />
          {over ? <p role="status" className="rounded-xl bg-emerald-50 p-4 font-semibold text-emerald-900">{t('This trip is finished. Your location is not shared any more, and the last position was deleted.')}</p>
            : !sharing ? (
              <>
                <div className="space-y-2 rounded-xl bg-sky-50 p-3 text-sm text-slate-700">
                  <p className="font-semibold text-slate-900">{t('Share your location for this trip?')}</p>
                  <ul className="list-disc space-y-1 pl-5">
                    <li>{t('Only {transporter} and {owner} can see it.', { transporter: trip.transporter, owner: trip.load_owner })}</li>
                    <li>{t('It is shared only while the trip is on the way, and stops at delivery.')}</li>
                    <li>{t('Only your last position is kept. It is deleted at delivery.')}</li>
                    <li>{t('You can stop at any time.')}</li>
                  </ul>
                </div>
                <button type="button" onClick={agree} className={primary}><MapPin aria-hidden="true" className="h-5 w-5" /> {t('Agree and share my location')}</button>
              </>
            ) : (
              <>
                <div role="status" className={`rounded-xl p-4 ${moving ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-950'}`}>
                  <p className="font-bold">{t(moving ? 'You are sharing your location' : 'Ready. Sharing starts when the trip is on the way.')}</p>
                  {moving && <p className="text-sm">{sentAt ? t('Last sent {time}', { time: time(sentAt) }) : t('Finding your location…')}</p>}
                </div>
                <p className="text-sm text-slate-700">{t('Keep this page open and the screen on. Sharing pauses when the page is closed or the phone is locked.')}</p>
                <button type="button" onClick={stop} className={`${danger} w-full`}>{t('Stop sharing')}</button>
              </>
            )}
          <ErrorText>{error}</ErrorText>
          {process.env.NEXT_PUBLIC_DEMO === '1' && moving && !over && (
            <div className="space-y-2 rounded-xl border border-dashed border-slate-300 p-3 text-sm text-slate-700">
              <p>{t('Demo: this computer does not move, so you can pretend to drive.')}</p>
              <button type="button" onClick={pretend} className={`${secondary} w-full`}>{t('Pretend to drive ahead')}</button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
