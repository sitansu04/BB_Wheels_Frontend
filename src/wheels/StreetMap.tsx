'use client';

import { useEffect, useRef } from 'react';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { viewOf, type MapPin, type MapProps } from './LoadMap';
import { decodePath } from './places';

// OpenStreetMap's public tiles suit a demo. Launch needs a paid map service.
const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const INDIA: [number, number] = [22.5, 80];

/** The map without a Google key: OpenStreetMap drawn by Leaflet. */
export default function StreetMap({ pins, label, path = null, maxZoom = 13, onPick }: MapProps) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<{ map: LeafletMap; layer: LayerGroup; draw: (json: string) => void } | null>(null);
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });
  // The board reloads every few seconds. Only a real change should move the map.
  const drawing = JSON.stringify({ pins, path, maxZoom });
  const latest = useRef(drawing);
  useEffect(() => { latest.current = drawing; map.current?.draw(drawing); }, [drawing]);

  useEffect(() => {
    let stopped = false;
    // Leaflet needs a browser, so it is loaded here and not on the server.
    void import('leaflet').then(({ default: L }) => {
      if (stopped || !box.current) return;
      const m = L.map(box.current, { scrollWheelZoom: false }).setView(INDIA, 4);
      L.tileLayer(TILES, { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
      const layer = L.layerGroup().addTo(m);
      let tapped = false, view = '';
      m.on('click', (e) => {
        if (!pick.current) return;
        tapped = true; // Keep the zoom level the person chose.
        const p = e.latlng.wrap();
        pick.current({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) });
      });
      const draw = (json: string) => {
        const next = JSON.parse(json) as { pins: MapPin[]; path: string | null; maxZoom: number };
        layer.clearLayers();
        const spots = next.pins.map((p) => [p.at.lat, p.at.lng] as [number, number]);
        const road = next.path ? decodePath(next.path) : [];
        if (road.length) L.polyline(road, { color: '#0245b8', weight: 5, opacity: 0.8 }).addTo(layer);
        next.pins.forEach((p, i) => {
          const tooltip = document.createElement('span');
          tooltip.textContent = p.label; // As text, because people type these names.
          L.circleMarker(spots[i], { radius: 9, color: '#fff', weight: 3, fillColor: p.color, fillOpacity: 1 })
            .bindTooltip(tooltip, { permanent: true, direction: 'top', offset: [0, -8] }).addTo(layer);
        });
        if (spots.length && !tapped && viewOf(next) !== view) m.fitBounds(L.latLngBounds([...spots, ...road]), { padding: [45, 45], maxZoom: next.maxZoom, animate: false });
        tapped = false;
        view = viewOf(next);
      };
      map.current = { map: m, layer, draw };
      draw(latest.current);
    });
    return () => { stopped = true; map.current?.map.remove(); map.current = null; };
  }, []);

  return <div ref={box} role="region" aria-label={label} className="isolate h-64 w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-100" />;
}
