'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, Bell, LocateFixed, Plus, Trash2, UserRound } from 'lucide-react';
import { api, errorMessage, type FreightBoard, type FreightControl, type FreightLoad, type FreightSettings } from '@/lib/api';
import { useAuth } from '@/lib/auth/AuthContext';
import { currentPosition, distanceKm, type Point } from './places';
import type { NotificationItem } from '@/lib/types';
import { AccountChecks } from './AccountChecks';
import { Approvals } from './Approvals';
import { CompanyChecks } from './CompanyChecks';
import Hero from './Hero';
import { inr, languageNames, setLanguage, useLanguage, type Language } from './i18n';
import { BookForm, LoadCard, OwnerLoad, PostLoad } from './Loads';
import { PlaceInput } from './PlaceInput';
import { Login, ROLES, TransporterDetails, type AppRole } from './Login';
import { card, danger, Empty, ErrorText, field, focus, Fold, hasEnded, Label, left, pickupPoint, plain, primary, secondary, useAction } from './shared';
import { ControlContext } from './Passes';
import { SiteSetup, TruckSetup } from './Setup';
import { MyOffer, RouteDetails, TripCard } from './Trips';

const REFRESH_MS = 4000, ALERTS_MS = 12000;
const onDark = `flex min-h-11 items-center gap-2 rounded-xl border border-white/25 px-3 text-sm font-semibold text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`;

export default function FreightApp() {
  const { user, isLoading, logout } = useAuth();
  const { language, t } = useLanguage();
  const role = user && user.role !== 'admin' ? user.role : null;
  const picker = (
    <select aria-label={t('Language')} value={language} onChange={(e) => setLanguage(e.target.value as Language)} className={`${onDark} bg-slate-900`}>
      {languageNames.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
    </select>
  );
  if (!user) {
    return (
      <div lang={language} className="bg-slate-900">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-6 sm:px-6">
          <div className="flex items-center justify-between gap-3"><p className="text-xl font-bold text-white">BB Wheels</p>{picker}</div>
          <div className="mt-8 grid items-start gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-14">
            {/* On phones the login comes first, so nobody has to scroll to it. */}
            <div className="order-2 lg:order-1 lg:pt-4"><Hero /></div>
            <div className="order-1 lg:order-2">{isLoading ? <p className="text-sky-100">{t('Loading…')}</p> : <Login />}</div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div lang={language}>
      <header className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 sm:px-6">
          <div>
            <h1 className="text-xl font-bold text-white">BB Wheels</h1>
            <p className="text-sm text-sky-100">{role ? `${t(ROLES[role].label)} · ` : ''}{user.company}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {role && <Alerts />}
            {picker}
            <Link href="/profile" className={onDark}><UserRound aria-hidden="true" className="h-4 w-4" /> {t('Profile')}</Link>
            <button type="button" className={onDark} onClick={async () => { await logout(); }}>{t('Log out')}</button>
          </div>
        </div>
      </header>
      {!role ? <Page><CompanyChecks /><Approvals /><AccountChecks /><Settings /></Page>
        : role === 'vendor' && user.needsDetails ? <Page><TransporterDetails /></Page>
        : <Board key={user.id} role={role} approved={user.kycStatus === 'approved'} />}
    </div>
  );
}
const Page = ({ children }: { children: ReactNode }) => <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</div>;

function Alerts() {
  const { t, time } = useLanguage();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const load = useCallback(() => api.getNotifications().then((all) => setItems(all.filter((n) => n.type === 'freight'))).catch(console.warn), []);
  useEffect(() => {
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, ALERTS_MS);
    return () => clearInterval(timer);
  }, [load]);
  const unread = items.filter((n) => !n.is_read).length;
  const toggle = () => {
    setOpen(!open);
    // Marked as read when closed, so new ones stay highlighted while the list is open.
    if (open && unread) void api.readNotifications().then(load).catch(console.warn);
  };
  return (
    <div className="relative">
      <button type="button" aria-expanded={open} onClick={toggle} className={onDark}>
        <Bell aria-hidden="true" className="h-4 w-4" /> {t('Alerts')}{unread > 0 && <span className="rounded-full bg-amber-400 px-2 text-sm font-bold text-slate-900">{unread}</span>}
      </button>
      {open && (
        <div className="absolute left-0 top-13 z-30 max-h-96 w-80 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 text-slate-900 shadow-xl sm:left-auto sm:right-0">
          {items.length ? (
            <ul className="divide-y divide-slate-100">
              {items.map((n) => (
                <li key={n.id} className={`rounded-lg p-3 text-sm ${n.is_read ? 'text-slate-600' : 'bg-sky-50 font-medium'}`}>
                  <p>{n.template ? t(n.template, n.params) : n.message}</p>
                  {n.created_at && <p className="mt-1 font-normal text-slate-600">{time(n.created_at)}</p>}
                </li>
              ))}
            </ul>
          ) : <p className="p-3 text-sm text-slate-600">{t('No alerts yet.')}</p>}
        </div>
      )}
    </div>
  );
}

const SWITCHES: ['allow_edit' | 'allow_offers', string, string][] = [
  ['allow_edit', 'Load owners can edit or remove a load', 'Only until the first booking. When this is off, a load cannot be changed after posting.'],
  ['allow_offers', 'Transporters can offer a different price', 'The load owner accepts or declines each offer. When this is off, the price is fixed. Switching it off closes offers that are still waiting.'],
];
/** For administrators, who set the rules but do not post or book. */
function Settings() {
  const { t } = useLanguage();
  const [settings, setSettings] = useState<FreightSettings | null>(null);
  const [fee, setFee] = useState('');
  const [totals, setTotals] = useState<{ collected: number; unpaid: number } | null>(null);
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, run } = useAction();
  useEffect(() => { 
    Promise.all([api.getFreightSettings(), api.getFreightFees()])
      .then(([s, f]) => { setSettings(s); setFee(String(s.fee_per_tonne)); setTotals(f); }, (e) => setError(errorMessage(e)));
  }, [setError]);
  const change = async (next: Partial<FreightSettings>) => {
    if (!settings) return;
    setSaved(false);
    setSaved(await run(async () => setSettings(await api.setFreightSettings({ ...settings, ...next }))));
  };
  return (
    <section className={`${card} mx-auto max-w-2xl`}>
      <h2 className="text-xl font-bold text-slate-900">{t('Settings')}</h2>
      {!settings && !error && <p className="mt-2 text-slate-600">{t('Loading…')}</p>}
      {settings && (
        <ul className="divide-y divide-slate-200">
          {SWITCHES.map(([key, label, help]) => (
            <li key={key} className="flex items-start justify-between gap-4 py-4">
              <div><p id={`switch-${key}`} className="font-medium text-slate-900">{t(label)}</p><p className="mt-1 text-sm text-slate-600">{t(help)}</p></div>
              <button type="button" role="switch" aria-checked={settings[key]} aria-labelledby={`switch-${key}`} disabled={busy} onClick={() => change({ [key]: !settings[key] })}
                className={`flex h-11 shrink-0 items-center gap-2 rounded-lg text-sm font-semibold text-slate-700 disabled:opacity-50 ${focus}`}>
                <span>{t(settings[key] ? 'On' : 'Off')}</span>
                <span className={`flex h-7 w-12 items-center rounded-full p-1 ${settings[key] ? 'justify-end bg-sky-600' : 'justify-start bg-slate-400'}`}><span className="h-5 w-5 rounded-full bg-white" /></span>
              </button>
            </li>
          ))}
          <li className="flex items-start justify-between gap-4 py-4">
            <div><label htmlFor="release-days" className="font-medium text-slate-900">{t('Release a booking that was not picked up')}</label><p className="mt-1 text-sm text-slate-600">{t('The load owner can take it back this many days after the ready date.')}</p></div>
            <select id="release-days" disabled={busy} value={settings.release_days} onChange={(e) => change({ release_days: Number(e.target.value) })} className={`h-11 shrink-0 rounded-xl border border-slate-300 bg-white px-3 ${focus}`}>
              {[...new Set([1, 2, 3, 5, 7, 14, settings.release_days])].sort((a, b) => a - b).map((d) => <option key={d} value={d}>{d === 1 ? t('1 day') : t('{days} days', { days: d })}</option>)}
            </select>
          </li>
          {([['pay_days', 'Pay checked trips', 'Clean trips are paid this many days after delivery. 7 days is the most.', [0, 1, 2, 3, 5, 7]],
            ['reweigh_percent', 'Surprise second weighing', 'The share of loaded trucks picked at random to be weighed again before they leave.', [0, 5, 10, 20, 50, 100]]] as const).map(([key, label, help, options]) => (
            <li key={key} className="flex items-start justify-between gap-4 py-4">
              <div><label htmlFor={key} className="font-medium text-slate-900">{t(label)}</label><p className="mt-1 text-sm text-slate-600">{t(help)}</p></div>
              <select id={key} disabled={busy} value={settings[key]} onChange={(e) => change({ [key]: Number(e.target.value) })} className={`h-11 shrink-0 rounded-xl border border-slate-300 bg-white px-3 ${focus}`}>
                {[...new Set<number>([...options, settings[key]])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{key === 'reweigh_percent' ? `${n}%` : n === 0 ? t('Same day') : n === 1 ? t('1 day') : t('{days} days', { days: n })}</option>)}
              </select>
            </li>
          ))}
          <li className="space-y-3 py-4">
            <form onSubmit={(e) => { e.preventDefault(); void change({ fee_per_tonne: Number(fee) }); }} className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-52 flex-1"><label htmlFor="fee-rate" className="font-medium text-slate-900">{t('BB Wheels fee per delivered tonne (₹, before GST)')}</label><p className="mt-1 text-sm text-slate-600">{t('The load owner pays it online after confirming a delivery. A change applies to new loads only. 0 means no fee.')}</p></div>
              <div className="flex gap-2">
                <input id="fee-rate" type="number" inputMode="decimal" min="0" max="1000" step="0.01" required value={fee} onChange={(e) => { setFee(e.target.value); setSaved(false); }} className={`h-11 w-28 rounded-xl border border-slate-300 bg-white px-3 ${focus}`} />
                <button type="submit" disabled={busy || fee === '' || Number(fee) === settings.fee_per_tonne} className={secondary}>{t('Save')}</button>
              </div>
            </form>
            {totals && (
              <dl className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                <div><dt>{t('Fees collected, before GST')}</dt><dd className="text-lg font-bold text-slate-900">{inr(totals.collected)}</dd></div>
                <div><dt>{t('Fees not paid yet, before GST')}</dt><dd className="text-lg font-bold text-slate-900">{inr(totals.unpaid)}</dd></div>
              </dl>
            )}
          </li>
        </ul>
      )}
      <ErrorText>{error}</ErrorText>
      {saved && <p role="status" className="text-sm text-emerald-700">{t('Saved. It applies to everyone now.')}</p>}
    </section>
  );
}

type Tab = 'find' | 'loads' | 'trips' | 'setup';
function Board({ role, approved }: { role: AppRole; approved: boolean }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const isOwner = role === 'industry';
  const [tab, setTab] = useState<Tab>(isOwner ? 'loads' : 'find');
  const [board, setBoard] = useState<FreightBoard | null>(null);
  const [control, setControl] = useState<FreightControl | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [unpaid, setUnpaid] = useState('');
  // The load being edited, or 'new'.
  const [posting, setPosting] = useState<FreightLoad | 'new' | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>({ search: '', sort: 'newest', fits: false, within: 0 });
  const [me, setMe] = useState<Point | null>(null);
  // Truck road distance from here to each pickup. Null means it could not be worked out.
  const [roads, setRoads] = useState<Record<string, number | null>>({});
  const asked = useRef(new Set<string>());
  const latest = useRef(0);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(''), 10_000);
    return () => clearTimeout(timer);
  }, [message]);

  const refresh = useCallback(async () => {
    const call = ++latest.current;
    try {
      const [next, trucks] = await Promise.all([api.getFreight(), api.getControl()]);
      if (call === latest.current) { setBoard(next); setControl(trucks); setLoadedAt(Date.now()); setError(''); }
    } catch (e) {
      if (call === latest.current) setError(errorMessage(e));
    }
  }, []);
  // Other companies book at the same time, so keep the balance current.
  useEffect(() => {
    void refresh();
    const timer = setInterval(() => { if (!document.hidden) void refresh(); }, REFRESH_MS);
    return () => { clearInterval(timer); latest.current++; };
  }, [refresh]);

  // Back from the payment page. The backend asks the gateway what really happened.
  useEffect(() => {
    const booking = new URLSearchParams(window.location.search).get('fee');
    if (!isOwner || !booking) return;
    window.history.replaceState(null, '', window.location.pathname);
    api.checkFee(booking).then(({ paid }) => {
      if (paid) setMessage(t('Payment received. Thank you.'));
      else setUnpaid('The payment is not complete, so the fee is still open. If money left your account, wait a few minutes and check here again before paying.');
      return refresh();
    }).catch((e) => setUnpaid(errorMessage(e)));
    // Runs once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A road is never shorter than a straight line, so loads beyond that need no road check.
  const inReach = (l: FreightLoad) => {
    const p = pickupPoint(l);
    return Boolean(me && p && (!filter.within || distanceKm(me, p) <= filter.within + 10)); // Positions here are up to 10 km off.
  };
  const toCheck = (board?.open ?? []).filter((l) => !(l.id in roads) && (inReach(l) || (l.id === viewing && pickupPoint(l)))).map((l) => l.id);
  const checkKey = me ? toCheck.join() : '';
  useEffect(() => {
    if (!me || !checkKey) return;
    const batch = checkKey.split(',').filter((id) => !asked.current.has(id)).slice(0, 10);
    if (!batch.length) return;
    batch.forEach((id) => asked.current.add(id));
    api.getRoadDistances(me, batch)
      .catch(() => Object.fromEntries(batch.map((id) => [id, null])))
      .then((found) => setRoads((old) => ({ ...old, ...found })));
  }, [me, checkKey]);

  const go = (next: Tab, note = '') => { setTab(next); setMessage(note); setViewing(null); setPosting(null); window.scrollTo({ top: 0 }); };
  const view = (id: string | null) => { setViewing(id); setMessage(''); window.scrollTo({ top: 0 }); };
  const edit = (load: FreightLoad | 'new') => { setMessage(''); setPosting(load); window.scrollTo({ top: 0 }); };

  if (!board) return <Page><p role={error ? 'alert' : undefined} className="text-slate-600">{t(error || 'Loading loads…')}</p></Page>;
  if (posting) {
    return <Page><PostLoad load={posting === 'new' ? null : posting} currentFee={board.settings.fee_per_tonne} onClose={() => setPosting(null)}
      onPosted={async () => { await refresh(); go('loads', t(posting === 'new' ? 'Your load is live. Transporters can book it now.' : 'Your changes are live.')); }} /></Page>;
  }
  const free = Math.max(0, Math.round(((board.capacity.max ?? 0) - board.capacity.in_use) * 100) / 100);
  const kyc = (action: string) => <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><Link href="/verification" className="font-semibold underline">{t('Complete your business verification')}</Link> {t(action)}</p>;
  if (viewing) {
    const load = board.open.find((l) => l.id === viewing);
    const waiting = board.offers.find((o) => o.load_id === viewing && o.status === 'PENDING');
    return (
      <Page>
        <button type="button" onClick={() => view(null)} className={`mb-3 flex h-11 items-center gap-2 rounded-lg text-sm font-semibold text-sky-700 ${focus}`}><ArrowLeft className="h-4 w-4" /> {t('All loads')}</button>
        <ErrorText>{error}</ErrorText>
        {load ? (
          <div className="grid items-start gap-5 lg:grid-cols-[1.3fr_1fr]">
            <LoadCard load={load} rating={load.rating} away={me ? roads[load.id] : null}><div className="mt-5"><RouteDetails loadId={load.id} route={load} me={me} exact={false} /></div></LoadCard>
            <div className="space-y-4 lg:sticky lg:top-20">
              {!approved ? kyc('to book this load.')
                : board.capacity.max === null ? <Capacity capacity={board.capacity} refresh={refresh} />
                : free <= 0 ? <p className={`${card} text-sm text-amber-900`}>{t('You have no free capacity. Deliver a trip or change your maximum capacity to book.')}</p>
                : <>
                    {waiting && <MyOffer offer={waiting} refresh={refresh} />}
                    {/* A changed load gets a fresh form, so nobody books on old terms. */}
                    <div className={card}><BookForm key={load.version} load={load} capacityFree={free} undoMinutes={board.undo_minutes} canOffer={board.settings.allow_offers && !waiting} refresh={refresh}
                      onDone={async (note) => { await refresh(); go('trips', note); }} /></div>
                  </>}
            </div>
          </div>
        ) : <Empty title={t('This load is no longer open.')} />}
      </Page>
    );
  }
  const words = filter.search.toLowerCase().split(/\s+/).filter(Boolean);
  const found = board.open.filter((l) => {
    const about = `${l.pickup} ${l.dropoff} ${l.material} ${l.shipper_name}`.toLowerCase();
    const km = roads[l.id];
    // If the road distance is unavailable, keep the load instead of hiding it.
    const near = !me || !filter.within || (inReach(l) && km !== undefined && (km === null || km <= filter.within));
    return near && words.every((w) => about.includes(w)) && (!filter.fits || left(l) <= free);
  });
  if (filter.sort === 'near') found.sort((a, b) => (roads[a.id] ?? 1e9) - (roads[b.id] ?? 1e9));
  if (filter.sort === 'price') found.sort((a, b) => b.rate_per_tonne - a.rate_per_tonne);
  if (filter.sort === 'date') found.sort((a, b) => a.ready_date.localeCompare(b.ready_date));

  const trips = isOwner ? board.my_loads.flatMap((l) => l.bookings) : board.my_trips;
  const moving = trips.filter((b) => b.status !== 'DELIVERED' && !hasEnded(b.status));
  const delivered = trips.filter((b) => b.status === 'DELIVERED');
  const owed = delivered.reduce((sum, b) => sum + Math.max(0, b.balance), 0);
  const unconfirmed = delivered.filter((b) => !b.confirmed_at).length;
  const figures: [string, string][] = isOwner ? [
    [t('Open for booking'), t('{tonnes} tonnes', { tonnes: board.my_loads.filter((l) => !l.expired).reduce((sum, l) => sum + left(l), 0) })],
    [t('Active bookings'), String(moving.length)], [t('Deliveries to confirm'), String(unconfirmed)], [t('To pay for deliveries'), inr(owed)],
  ] : [
    [t('Open loads'), String(board.open.length)], [t('Active trips'), String(moving.length)],
    [t('Waiting for confirmation'), String(unconfirmed)], [t('To receive for deliveries'), inr(owed)],
  ];
  const grid = 'grid items-start gap-4 lg:grid-cols-2';
  const offers = board.offers.filter((o) => o.status === 'PENDING' || o.status === 'DECLINED' || o.status === 'CLOSED');
  const tabs: [Tab, string][] = isOwner ? [['loads', 'My loads'], ['setup', 'Machines and workers']] : [['find', 'Find loads'], ['trips', 'My trips'], ['setup', 'My trucks']];
  return (
    <ControlContext value={control}>
      <div className="bg-slate-900 pb-6">
        <dl className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-4 border-t border-white/15 px-4 pt-5 text-white sm:px-6 lg:grid-cols-4">
          {figures.map(([label, value]) => <div key={label} className="flex flex-col-reverse justify-end"><dt className="text-sm text-sky-100">{label}</dt><dd className="text-2xl font-extrabold tracking-tight tabular-nums">{value}</dd></div>)}
        </dl>
      </div>
      <Page>
        <div className="space-y-5">
          {!approved && kyc(isOwner ? 'to post loads.' : 'to book loads.')}
          {message && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-medium text-emerald-800">{message}</p>}
          <ErrorText>{unpaid}</ErrorText>
          <ErrorText>{error}</ErrorText>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="BB Wheels" className={`grid w-full rounded-xl bg-slate-200 p-1 sm:max-w-lg ${isOwner ? 'grid-cols-2' : 'grid-cols-3'}`}>
              {tabs.map(([key, label]) => (
                <button key={key} type="button" aria-current={tab === key ? 'page' : undefined} onClick={() => go(key)} className={`min-h-11 rounded-lg px-1 text-sm font-semibold sm:text-base ${focus} ${tab === key ? 'bg-white text-sky-700 shadow-sm' : 'text-slate-600'}`}>{t(label)}</button>
              ))}
            </nav>
            {tab === 'loads' && <button type="button" className={`${primary} sm:w-auto sm:px-6`} disabled={!approved} onClick={() => edit('new')}><Plus className="h-5 w-5" /> {t('Post a load')}</button>}
          </div>
          {tab === 'setup' && control && user && (isOwner ? <SiteSetup control={control} refresh={refresh} /> : <TruckSetup control={control} userId={user.id} refresh={refresh} />)}

          {tab === 'loads' && (board.my_loads.length ? <div className={grid}>{board.my_loads.map((l) => <OwnerLoad key={l.id} load={l} board={board} onEdit={() => edit(l)} refresh={refresh} />)}</div>
            : <Empty title={t('You have not posted a load yet.')}>{t('Post one and transporters can book it straight away.')}</Empty>)}

          {tab === 'find' && (
            <div className="grid items-start gap-5 lg:grid-cols-[20rem_1fr]">
              <aside className="space-y-4">
                <Capacity capacity={board.capacity} refresh={refresh} />
                <div className={card}><Filters value={filter} onChange={setFilter} located={me !== null} onLocated={setMe} checking={me !== null && toCheck.length > 0} shown={found.length} total={board.open.length} /></div>
                <div className={`${card} py-0 sm:py-0 [&>div]:border-t-0`}><Fold title={t('Alerts for my routes')} note={board.routes.length ? String(board.routes.length) : undefined}><SavedRoutes routes={board.routes} refresh={refresh} /></Fold></div>
              </aside>
              {found.length ? (
                <div className="grid items-start gap-4 xl:grid-cols-2">
                  {found.map((l) => (
                    <LoadCard key={l.id} load={l} rating={l.rating} away={me && pickupPoint(l) ? roads[l.id] : null}>
                      {/* The button covers the whole card, so a tap anywhere opens it. */}
                      <button type="button" className={`${primary} mt-4 after:absolute after:inset-0 after:rounded-2xl`} onClick={() => view(l.id)}>{t('View details')}</button>
                    </LoadCard>
                  ))}
                </div>
              ) : <Empty title={t(me && toCheck.length ? 'Checking road distances…' : board.open.length ? 'No loads match your filters.' : 'No loads are open right now.')} />}
            </div>
          )}

          {tab === 'trips' && (offers.length || board.my_trips.length ? (
            <div className={grid}>
              {offers.map((o) => <MyOffer key={o.id} offer={o} refresh={refresh} />)}
              {board.my_trips.map((b) => <TripCard key={b.id} trip={b} undoEnds={loadedAt + b.undo_seconds * 1000} me={me} refresh={refresh} />)}
            </div>
          ) : <Empty title={t('You have not booked a load yet.')}>{t('Open Find loads and pick one.')}</Empty>)}
        </div>
      </Page>
    </ControlContext>
  );
}

/** `within` is in km from the transporter's position. 0 means any distance. */
interface Filter { search: string; sort: string; fits: boolean; within: number }
function Filters({ value: v, onChange, located, onLocated, checking, shown, total }: {
  value: Filter; onChange: (f: Filter) => void; located: boolean; onLocated: (p: Point) => void; checking: boolean; shown: number; total: number;
}) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction();
  const locate = () => run(async () => {
    onLocated(await currentPosition());
    onChange({ ...v, within: 200, sort: 'near' });
  });
  return (
    <div className="space-y-3">
      {located ? (
        <Label text={t('Road distance to pickup, for trucks')}>
          <select className={field} value={v.within} onChange={(e) => onChange({ ...v, within: Number(e.target.value) })}>
            {[50, 100, 200, 500].map((km) => <option key={km} value={km}>{t('Within {km} km', { km })}</option>)}
            <option value={0}>{t('Any distance')}</option>
          </select>
        </Label>
      ) : (
        <div>
          <button type="button" disabled={busy} onClick={locate} className={`${secondary} min-h-12 w-full`}><LocateFixed className="h-5 w-5" /> {t(busy ? 'Finding you…' : 'Show loads near me')}</button>
          <p className="mt-1 text-sm text-slate-600">{t('Your browser will ask for your location. We use it to work out road distances and do not save it.')}</p>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
      <Label text={t('Search by place or material')}><input type="search" className={field} value={v.search} onChange={(e) => onChange({ ...v, search: e.target.value })} /></Label>
      <Label text={t('Show first')}>
        <select className={field} value={v.sort} onChange={(e) => onChange({ ...v, sort: e.target.value })}>
          {located && <option value="near">{t('Nearest')}</option>}
          <option value="newest">{t('Newest')}</option><option value="price">{t('Highest price')}</option><option value="date">{t('Ready soonest')}</option>
        </select>
      </Label>
      <label className="flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700">
        <input type="checkbox" className="h-5 w-5 accent-sky-600" checked={v.fits} onChange={(e) => onChange({ ...v, fits: e.target.checked })} />{t('I can carry all of it')}
      </label>
      <p role="status" className="text-sm text-slate-600">{t('Showing {shown} of {total} open loads', { shown, total })}{checking && `. ${t('Checking road distances…')}`}</p>
    </div>
  );
}

/** Routes the transporter wants to hear about. */
function SavedRoutes({ routes, refresh }: { routes: FreightBoard['routes']; refresh: () => Promise<void> }) {
  const { t } = useLanguage();
  const { busy, error, run } = useAction(refresh);
  const [f, setF] = useState({ pickup: '', dropoff: '' });
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => api.saveRoute(f))) setF({ pickup: '', dropoff: '' });
  };
  return (
    <div className="space-y-3 text-sm">
      <p className="text-slate-600">{t('Get an alert when a load is posted on a route you use. Leave one side empty for anywhere.')}</p>
      {routes.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {routes.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-2 py-1.5 font-medium text-slate-900">{r.pickup || t('Anywhere')} → {r.dropoff || t('Anywhere')}
              <button type="button" disabled={busy} aria-label={t('Remove route {pickup} to {dropoff}', { pickup: r.pickup || t('Anywhere'), dropoff: r.dropoff || t('Anywhere') })} onClick={() => run(() => api.removeRoute(r.id))} className={`${danger} w-11 shrink-0 px-0`}><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} className="space-y-3">
        <PlaceInput label={t('Pickup town')} kind="town" maxLength={150} value={f.pickup} onText={(pickup) => setF({ ...f, pickup })} onPick={(p) => setF({ ...f, pickup: p.town })} />
        <PlaceInput label={t('Delivery town')} kind="town" maxLength={150} value={f.dropoff} onText={(dropoff) => setF({ ...f, dropoff })} onPick={(p) => setF({ ...f, dropoff: p.town })} />
        <button type="submit" disabled={busy || !(f.pickup.trim() || f.dropoff.trim())} className={`${secondary} w-full`}>{t('Save route')}</button>
      </form>
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

function Capacity({ capacity: c, refresh }: { capacity: FreightBoard['capacity']; refresh: () => Promise<void> }) {
  const { t } = useLanguage();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState('');
  const { busy, error, run } = useAction(refresh);
  if (editing || c.max === null) {
    return (
      <form onSubmit={async (e) => { e.preventDefault(); if (await run(() => api.setCapacity(Number(value)))) setEditing(false); }} className={`${card} space-y-3`}>
        <Label text={t('Maximum capacity you can carry at one time (tonnes)')}><input className={field} type="number" inputMode="decimal" min="0.01" step="0.01" required value={value} onChange={(e) => setValue(e.target.value)} /></Label>
        {c.max === null && <p className="text-sm text-slate-600">{t('Add this before you book your first load.')}</p>}
        <ErrorText>{error}</ErrorText>
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={primary}>{t(busy ? 'Saving…' : 'Save capacity')}</button>
          {c.max !== null && <button type="button" onClick={() => setEditing(false)} className={plain}>{t('Back')}</button>}
        </div>
      </form>
    );
  }
  const free = Math.max(0, c.max - c.in_use);
  return (
    <div className={card}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-slate-600">{t('Your free capacity')}</p>
          <p className="text-slate-900"><strong className="text-2xl font-extrabold tracking-tight">{t('{tonnes} tonnes', { tonnes: free })}</strong><span className="block text-sm text-slate-600">{t('of {tonnes}', { tonnes: c.max })}</span></p>
        </div>
        <button type="button" onClick={() => { setValue(String(c.max)); setEditing(true); }} className={secondary}>{t('Change')}</button>
      </div>
      {free <= 0 && <p className="mt-2 text-sm text-amber-800">{t('You are full. Deliver a trip to book more.')}</p>}
    </div>
  );
}
