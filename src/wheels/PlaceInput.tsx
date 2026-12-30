'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { MapPin } from 'lucide-react';
import { api, type PlaceSuggestion } from '@/lib/api';
import { useLanguage } from './i18n';
import { commonPlaces, commonTown, type Point } from './places';
import { field } from './shared';

/** Finds the centre of a town that was typed and not chosen from the list. */
async function findTown(town: string): Promise<Point | null> {
  const known = commonTown(town);
  if (known || town.trim().length < 3) return known;
  const name = town.split(',')[0]!.trim().toLowerCase();
  const found = await api.searchPlaces(town.trim(), 'town', null).catch(() => []);
  return found.find((p) => p.title.toLowerCase() === name) ?? null;
}

/** A text box that suggests places in India. People can still type a place that is not in the list.
 * With `town`, only places in and around it are suggested. `townAt` is its centre, when known. */
export function PlaceInput({ label, kind, value, town = '', townAt = null, required = false, maxLength, placeholder, onText, onPick }: {
  label: string; kind: 'town' | 'address'; value: string; town?: string; townAt?: Point | null; required?: boolean; maxLength: number; placeholder?: string;
  onText: (text: string) => void; onPick: (place: PlaceSuggestion) => void;
}) {
  const { t } = useLanguage();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [active, setActive] = useState(-1);
  const latest = useRef(0);
  // Only typing searches, so choosing a place or opening a saved load does not.
  const [typed, setTyped] = useState('');
  /** The town the last search was limited to. */
  const [area, setArea] = useState('');
  const centre = useRef<{ town: string; at: Point } | null>(null);

  useEffect(() => {
    const call = ++latest.current;
    const text = typed.trim();
    const known = kind === 'town' ? commonPlaces(text) : [];
    setPlaces(known); setActive(-1); setSearching(text.length >= 3);
    if (text.length < 3) return;
    // Waits for a pause in typing.
    const timer = setTimeout(async () => {
      // If the search is down, the common places still show and any place can be typed.
      let near = townAt;
      if (!near && town.trim()) {
        near = centre.current?.town === town ? centre.current.at : await findTown(town);
        if (near) centre.current = { town, at: near };
        if (call !== latest.current) return;
      }
      const found = await api.searchPlaces(text, kind, near && `${near.lat},${near.lng}`).catch(() => []);
      if (call !== latest.current) return;
      setPlaces([...known, ...found.filter((f) => !known.some((k) => k.town === f.town))].slice(0, 7));
      setArea(near ? town.split(',')[0]!.trim() : '');
      setSearching(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [typed, kind, town, townAt]);

  const pick = (place: PlaceSuggestion) => { latest.current++; setOpen(false); setTyped(''); onPick(place); };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (!showing || !places.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((active + (e.key === 'ArrowDown' ? 1 : active < 0 ? 0 : -1) + places.length) % places.length);
    }
    if (e.key === 'Enter' && places[active]) { e.preventDefault(); pick(places[active]); }
  };
  const showing = open && typed.trim().length > 0;
  return (
    <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-700">{label}</label>
      <input id={id} className={field} role="combobox" aria-expanded={showing} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={showing && active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off" required={required} maxLength={maxLength} placeholder={placeholder} value={value} onKeyDown={keys}
        onChange={(e) => { onText(e.target.value); setTyped(e.target.value); setOpen(true); }} />
      {showing && (places.length > 0 || typed.trim().length >= 3) && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
          <ul id={`${id}-list`} role="listbox" aria-label={label}>
            {places.map((p, i) => (
              // Mouse down would take the focus and close the list before the click.
              <li key={`${p.title}|${p.detail}|${p.lat}`} id={`${id}-${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onMouseEnter={() => setActive(i)} onClick={() => pick(p)}
                className={`flex min-h-11 cursor-pointer items-start gap-2 rounded-lg px-3 py-2 text-sm ${i === active ? 'bg-sky-50' : ''}`}>
                <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                <span className="min-w-0"><span className="block font-semibold text-slate-900">{p.title}</span><span className="block text-slate-600">{p.detail}</span></span>
              </li>
            ))}
          </ul>
          {(searching || !places.length) && <p role="status" className="px-3 py-2 text-sm text-slate-600">{searching ? t('Searching…') : area ? t('No place found in or near {town}. You can type it yourself and mark it on the map.', { town: area }) : t('No place found. You can type it yourself and mark it on the map.')}</p>}
        </div>
      )}
    </div>
  );
}
