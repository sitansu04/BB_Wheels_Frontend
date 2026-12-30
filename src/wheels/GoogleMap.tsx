'use client';

import { useEffect, useRef } from 'react';
import { viewOf, type MapPin, type MapProps } from './LoadMap';
import { decodePath } from './places';

declare global { interface Window { bbMapReady?: () => void; gm_authFailure?: () => void } }

const INDIA = { lat: 22.5, lng: 80 };
let loading: Promise<void> | null = null;
let refused = false;
const onRefused = new Set<() => void>();

/** Loads Google's map program once for the whole page. */
function loadGoogle(key: string): Promise<void> {
  loading ??= new Promise<void>((resolve, reject) => {
    window.bbMapReady = resolve;
    // Google calls this when the key is wrong, not allowed for this address, or has no billing account.
    window.gm_authFailure = () => { refused = true; onRefused.forEach((tell) => tell()); };
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?${new URLSearchParams({ key, v: 'weekly', loading: 'async', callback: 'bbMapReady', region: 'IN', language: document.querySelector('[lang="hi"]') ? 'hi' : 'en' })}`;
    script.async = true;
    script.onerror = () => { script.remove(); loading = null; reject(new Error('Google Maps did not load.')); };
    document.head.append(script);
  });
  return loading;
}

export default function GoogleMap({ apiKey, onFail, pins, label, path = null, maxZoom = 13, onPick }: MapProps & { apiKey: string; onFail: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const draw = useRef<((json: string) => void) | null>(null);
  const calls = useRef({ onPick, onFail });
  useEffect(() => { calls.current = { onPick, onFail }; });
  // The board reloads every few seconds. Only a real change should move the map.
  const drawing = JSON.stringify({ pins, path, maxZoom });
  const latest = useRef(drawing);
  useEffect(() => { latest.current = drawing; draw.current?.(drawing); }, [drawing]);

  useEffect(() => {
    let stopped = false;
    const fail = () => { if (!stopped) calls.current.onFail(); };
    if (refused) { fail(); return; }
    onRefused.add(fail);
    void (async () => {
      await loadGoogle(apiKey);
      const [{ Map, Polyline }, { Marker }, { LatLngBounds, Point, SymbolPath }] = await Promise.all([
        google.maps.importLibrary('maps') as Promise<google.maps.MapsLibrary>,
        google.maps.importLibrary('marker') as Promise<google.maps.MarkerLibrary>,
        google.maps.importLibrary('core') as Promise<google.maps.CoreLibrary>,
      ]);
      if (stopped || !box.current) return;
      const map = new Map(box.current, { center: INDIA, zoom: 4, gestureHandling: 'cooperative', streetViewControl: false, clickableIcons: false });
      let shown: (google.maps.Marker | google.maps.Polyline)[] = [];
      let tapped = false, view = '';
      map.addListener('click', (e: google.maps.MapMouseEvent) => {
        if (!calls.current.onPick || !e.latLng) return;
        tapped = true; // Keep the zoom level the person chose.
        calls.current.onPick({ lat: Number(e.latLng.lat().toFixed(6)), lng: Number(e.latLng.lng().toFixed(6)) });
      });
      draw.current = (json) => {
        const next = JSON.parse(json) as { pins: MapPin[]; path: string | null; maxZoom: number };
        shown.forEach((s) => s.setMap(null));
        const road = next.path ? decodePath(next.path).map(([lat, lng]) => ({ lat, lng })) : [];
        shown = next.pins.map((p) => new Marker({
          map, position: p.at, title: p.label, clickable: false,
          icon: { path: SymbolPath.CIRCLE, scale: 9, fillColor: p.color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 3, labelOrigin: new Point(0, -2.6) },
          label: { text: p.label, fontSize: '13px', fontWeight: '600', color: '#081c41', className: 'rounded bg-white px-1.5 py-0.5 shadow' },
        }));
        if (road.length) shown.push(new Polyline({ map, path: road, strokeColor: '#0245b8', strokeWeight: 5, strokeOpacity: 0.8, clickable: false }));
        const spots = [...next.pins.map((p) => p.at), ...road];
        if (spots.length && !tapped && viewOf(next) !== view) {
          const bounds = new LatLngBounds();
          spots.forEach((s) => bounds.extend(s));
          // One pin alone would zoom in as far as possible.
          if (spots.length === 1) { map.setCenter(spots[0]!); map.setZoom(next.maxZoom); } else {
            map.setOptions({ maxZoom: next.maxZoom });
            map.fitBounds(bounds, 45);
            google.maps.event.addListenerOnce(map, 'idle', () => map.setOptions({ maxZoom: null }));
          }
        }
        tapped = false;
        view = viewOf(next);
      };
      draw.current(latest.current);
    })().catch((e) => { console.warn('Google Maps is not available:', e); fail(); });
    return () => { stopped = true; onRefused.delete(fail); draw.current = null; };
  }, [apiKey]);

  return <div ref={box} role="region" aria-label={label} className="isolate h-64 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100" />;
}
