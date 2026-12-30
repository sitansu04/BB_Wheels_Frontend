'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowDown, Check, ChevronDown, Phone, Star } from 'lucide-react';
import { API_URL, errorMessage, type FreightLoad, type FreightRating, type FreightRoute, type FreightStatus } from '@/lib/api';
import type { Point } from './places';
import { num, useLanguage } from './i18n';

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
export const left = (l: FreightLoad) => Math.round((l.total_tonnes - l.booked_tonnes) * 100) / 100;
const point = (lat: number | null, lng: number | null): Point | null => (lat === null || lng === null ? null : { lat, lng });
export const pickupPoint = (r: FreightRoute) => point(r.pickup_lat, r.pickup_lng);
export const dropPoint = (r: FreightRoute) => point(r.dropoff_lat, r.dropoff_lng);
export const PICKUP_COLOR = '#0245b8', DROP_COLOR = '#be123c', ME_COLOR = '#047857';

export const STATUS: Record<FreightStatus, string> = {
  BOOKED: 'Booked', READY: 'Ready for pickup', PICKED_UP: 'Picked up', ON_THE_WAY: 'On the way', DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled', RELEASED: 'Released by load owner',
};
export const STEPS: FreightStatus[] = ['BOOKED', 'READY', 'PICKED_UP', 'ON_THE_WAY', 'DELIVERED'];
export const hasEnded = (s: FreightStatus) => s === 'CANCELLED' || s === 'RELEASED';

export const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2';
export const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgb(8_28_65/0.05),0_8px_24px_-16px_rgb(8_28_65/0.25)] sm:p-5';
const button = `flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-center font-semibold transition-colors disabled:opacity-50 ${focus}`;
export const primary = `${button} min-h-12 w-full bg-sky-600 text-base text-white hover:bg-sky-700`;
export const secondary = `${button} border border-slate-300 bg-white text-sm text-sky-700 hover:border-sky-400 hover:bg-sky-50`;
export const plain = `${button} border border-slate-300 bg-white text-sm text-slate-700 hover:bg-slate-50`;
export const danger = `${button} border border-rose-300 bg-white text-sm text-rose-700 hover:bg-rose-50`;
export const field = `h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 ${focus}`;

/** Runs one action at a time and keeps its error. `after` runs whether it worked or not. */
export function useAction(after?: () => Promise<void>) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true); setError('');
    let worked = true;
    try { await action(); } catch (e) { worked = false; setError(errorMessage(e)); }
    await after?.();
    setBusy(false);
    return worked;
  };
  return { busy, error, setError, run };
}

export const FILE_TYPES = 'image/jpeg,image/png,application/pdf';
/** Phone photos are often too big to upload, so they are made smaller first. This also drops the location saved in the photo. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return file; // The server decides what to do with it.
  const scale = Math.min(1, 2000 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
  const pen = canvas.getContext('2d');
  if (!pen) return file;
  pen.fillStyle = '#fff'; pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file;
}

/** Opens a file whose address must be asked for first. */
export async function openLater(find: () => Promise<{ url: string }>) {
  // Opened before the request, because browsers block windows that open later.
  const page = window.open('', '_blank');
  try {
    const { url } = await find();
    if (page) { page.opener = null; page.location.href = API_URL + url; } else window.location.href = API_URL + url;
  } catch (e) { page?.close(); throw e; }
}

/** Steps joined by a line that fills up. It turns green at the last one. */
export function StepLine({ steps, current }: { steps: string[]; current: number }) {
  const { t } = useLanguage();
  const done = current === steps.length - 1;
  return (
    <ol className="grid" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((step, i) => {
        const reached = i <= current;
        return (
          <li key={step} aria-current={i === current ? 'step' : undefined} className="relative px-0.5 text-center">
            {/* Joins this step to the one before it. */}
            {i > 0 && <span aria-hidden="true" className={`absolute left-[calc(-50%+12px)] right-[calc(50%+12px)] top-[11px] h-0.5 ${reached ? (done ? 'bg-emerald-700' : 'bg-sky-600') : 'bg-slate-300'}`} />}
            <span className={`relative mx-auto flex h-6 w-6 items-center justify-center rounded-full ${reached ? (done ? 'bg-emerald-700 text-white' : 'bg-sky-600 text-white') : 'border-2 border-slate-300 bg-white'}`}>
              {reached && <Check aria-hidden="true" className="h-3.5 w-3.5" />}
            </span>
            <span className={`mt-1 block text-xs leading-tight ${i !== current ? 'text-slate-600' : done ? 'font-semibold text-emerald-700' : 'font-semibold text-slate-900'}`}>{step}</span>
            {reached && <span className="sr-only">{t('done')}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** Seconds until `end`, counting down live. */
export function useSecondsLeft(end: number) {
  const [now, setNow] = useState(() => Date.now());
  const running = end > now;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now()); // The last reading may be old.
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return Math.max(0, Math.ceil((end - now) / 1000));
}

export function ErrorText({ children }: { children: string }) {
  const { t } = useLanguage();
  return children ? <p role="alert" className="text-sm text-rose-700">{t(children)}</p> : null;
}

export function Label({ text, children }: { text: string; children: ReactNode }) {
  return <label className="block text-sm font-medium text-slate-700">{text}<span className="mt-1 block">{children}</span></label>;
}

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-12 text-center">
    <p className="font-semibold text-slate-900">{title}</p>
    {children && <p className="mt-1 text-sm text-slate-600">{children}</p>}
  </div>
);

/** Says that somebody cannot be paid yet, and where to fix it. */
export function NoAccount() {
  const { t } = useLanguage();
  return <p className="text-sm font-medium text-amber-800">{t('No verified bank account yet, so payments wait.')} <Link href="/profile/payments" className={`rounded underline ${focus}`}>{t('Open payment details')}</Link></p>;
}

export function Call({ phone, name }: { phone: string | null; name: string }) {
  const { t } = useLanguage();
  if (!phone) return null;
  return (
    <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} aria-label={t('Call {name}', { name })} className={`${secondary} shrink-0`}>
      <Phone className="h-4 w-4" /> {t('Call')}
    </a>
  );
}

export function Route({ from, to }: { from: string; to: string }) {
  const { t } = useLanguage();
  return (
    <div className="min-w-0 text-lg font-bold leading-snug text-slate-900">
      <p>{from}</p>
      <ArrowDown aria-label={t('to')} className="my-0.5 h-4 w-4 text-sky-600" />
      <p>{to}</p>
    </div>
  );
}

export function RatingBadge({ rating }: { rating?: FreightRating | null }) {
  const { t } = useLanguage();
  if (!rating) return null;
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-slate-900">
      <Star aria-hidden="true" className="h-4 w-4 fill-amber-400 text-amber-500" />
      <span className="sr-only">{t('Rating')}</span>{num(rating.average)} <span className="font-normal text-slate-600">({rating.count})</span>
    </span>
  );
}

/** Trucks whose number or driver contains the text. Spaces and dashes in a number do not matter. */
export function findTrucks<T extends { number: string; driver_name: string }>(trucks: T[], text: string): T[] {
  const name = text.trim().toLowerCase(), number = name.replace(/[\s-]/g, '');
  return number ? trucks.filter((k) => k.number.toLowerCase().includes(number) || k.driver_name.toLowerCase().includes(name)) : trucks;
}

/** A titled part of a card that opens and closes. */
export function Fold({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-t border-slate-200">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-lg text-left text-sm font-semibold text-slate-900 ${focus}`}>
        <span>{title}</span>
        <span className="flex items-center gap-2 text-right font-normal text-slate-600">{note}<ChevronDown aria-hidden="true" className={`h-4 w-4 shrink-0 text-sky-600 transition-transform ${open ? 'rotate-180' : ''}`} /></span>
      </button>
      {open && <div className="pb-4">{children}</div>}
    </div>
  );
}
